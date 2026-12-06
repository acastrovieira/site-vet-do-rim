# LAB-FIX-003 — Exportação avisa o laudo descartado, exame manual falha fechado sem o tutor e testes que matam M5/M6 do cartão IRIS

**Status:** Done
**Tipo:** correção de defeito de requisito e de teste (SDC) · **Data:** 2026-12-06
**Origem:** item B-05 de `docs/plano-conclusao-2026-12.md:65` ("REQ-001, REQ-002, TEST-005 (medium da ITER-004/005) | `@dev` | 1 d | Itens fechados no gate"). Achados, todos `status: open`, `blocking: false`:
- **REQ-001** (medium, requisitos) em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:256-269` (contexto: `lab_export_drop_malformed`, `:209-213`, e AC11).
- **REQ-002** (medium, requisitos; é o ACHADO-2, pré-existente) em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:270-279`.
- **TEST-005** (medium, testes) em `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:698-712` (mutações M5 e M6 descritas em `:367-368`).

**Executor:** @dev · **Gate:** @qa · **Estimativa:** 1 dia (a do plano) a 1,25 dia com a extensão do @po na Parte B (`results-local`, ver "Decisões do @po"), em três partes independentes (A, B, C). **Sem banco, sem migration, sem mudança de conteúdo clínico.**

## Problema

Três defeitos medium abertos, de natureza parecida (o sistema faz algo errado sem dizer):

1. **REQ-001, exportação.** `GET /api/lab/export` descarta sem aviso o laudo concluído cujo `resultado_ia` não passa em `isStoredResultadoIA` (`web/src/app/api/lab/export/route.ts:128-129`, `if (!isStoredResultadoIA(result)) continue`). Antes da ITER-004/AC11 a exportação inteira dava 500; agora o laudo some do arquivo sem log, sem cabeçalho e sem aviso no arquivo. Num arquivo clínico, valor ausente pode ser lido como "exame inexistente". O descarte de laudo não-objeto já existia antes; o que a ITER-004 mudou foi trocar o 500 por exportação parcial muda.
2. **REQ-002, lançamento manual.** `POST /api/lab/pacientes/[petId]/exames-manuais` lê o tutor sem olhar o `error` (`web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:91-96`) e monta o resultado com `tutor: tutor?.nome ?? ''` (`:104`). Se a leitura falhar, o exame é gravado como concluído com `paciente.tutor = ''` (RPC `create_manual_lab_exam`, `:107-115`), sem log. O teste `web/tests/unit/api-handlers-lab.test.ts:586-595` (`[ACHADO-2]`) **afirma esse comportamento errado** (`201`, `tutor === ''`, `logs.length === 0`). É dado clínico persistido incompleto, em silêncio. A leitura do paciente na mesma rota já falha fechado (`:83-86`, 503 `LOOKUP_FAILED`); a do tutor ficou de fora.
   **Mesmo defeito em outra rota (achado do @po na validação, não registrado no gate):** `POST /api/laudos/[id]/results-local` (gravação dos valores revisados de um PDF) lê o tutor do mesmo jeito, sem olhar o `error` (`web/src/app/api/laudos/[id]/results-local/route.ts:123-128`), e grava com `tutor: tutor?.nome ?? ''` (`:148`) pelo RPC `save_local_laudo_result` (`:150-156`). Entra nesta story (D8).
3. **TEST-005, cartão IRIS.** As mutações M5 (recomendações ignoram a linguagem tutor/veterinário) e M6 (cartão de resultado com o `STAGE_META` do estágio 1 para qualquer estágio) sobrevivem a todos os testes unitários e aos 24 E2E de IRIS. O teste "renderiza os campos do motor diretamente" (`web/tests/unit/iter005-iris-unificada.test.ts:265-276`) só lê o código-fonte com regex, e o caso puro recalcula o esperado com a mesma fórmula do código (`legacyTfgInput`, `:82-90`, `parseFloat(...) || undefined`).

## Valor

- REQ-001: quem exporta sabe que o arquivo está incompleto e por quê; o incidente deixa rastro operacional (contagem, sem PII).
- REQ-002: nenhum exame concluído nasce sem o nome do tutor por falha transitória do banco; a pessoa tenta de novo e o dado sai completo.
- TEST-005: o cartão do estágio é a parte que o tutor e o veterinário leem; hoje ele pode mostrar o estágio errado (texto, sinais, recomendações) sem que nenhum teste reclame.

## Comportamento esperado

**A. Exportação (REQ-001)**
- Laudo concluído que não passa em `isStoredResultadoIA` continua fora do arquivo (não volta a derrubar a exportação), mas é **contado**. Descarte por filtro de período (`route.ts:131-132`) **não** entra na contagem: é filtro pedido pela pessoa.
- A contagem vira (1) cabeçalho `X-Export-Skipped: <n>` (no molde de `X-Export-Truncated`, `route.ts:189-191`), só quando `n > 0`; (2) aviso dentro do arquivo CSV e XLSX; (3) sufixo `_parcial` no nome; (4) um `console.error` só com contagem e código.
- **Texto do aviso no arquivo** (texto final decidido pelo @po, D6; `n` = 1 usa o singular; literal, sem variação):
  - plural: `AVISO: arquivo incompleto. {n} laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esses laudos na ficha do paciente antes de usar este arquivo.`
  - singular: `AVISO: arquivo incompleto. 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esse laudo na ficha do paciente antes de usar este arquivo.`
  - Se também houver truncamento por limite de 200, os dois avisos vão juntos na mesma linha/célula, separados por um espaço, truncamento primeiro (sem mudar a assinatura de `buildCsv`/`buildXlsx`).
  - A contagem **não depende do período pedido** (`from`/`to`): a data de coleta de um laudo ilegível não pode ser lida, então ele é contado sempre. Por isso o texto diz "deste paciente", não "deste período" (D2).
- Se **todos** os laudos lidos forem descartados (`items.length === 0` com `n > 0`), o status continua 404 (contrato do teste atual, `api-handlers-lab.test.ts:365-367`), mas a mensagem passa a dizer o motivo (em vez de "Nenhum resultado encontrado para este pet no período.", que seria falso). Texto final (D3), sem "(s)":
  - plural: `Nenhum resultado pôde ser exportado: {n} laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.`
  - singular: `Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.`

**B. Exame manual (REQ-002)**
- Se a consulta do tutor (`tutores`, `:91-96`) devolver `error`, a rota responde **503** `{ ok: false, error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.', code: 'LOOKUP_FAILED' }` **antes** de chamar o RPC, e registra `console.error('[POST /api/lab/pacientes/:petId/exames-manuais] tutor lookup failed', { code })`, o mesmo padrão e o mesmo código de erro já usados para o paciente (`:84-85`) e nas rotas `laudos/[id]/*` (`LOOKUP_FAILED` em `results-local/route.ts:84`, `review/route.ts:85`, `review/reject/route.ts:65`, `status/route.ts:41`).
- Sem `error` e sem linha (`tutor` nulo), nada muda neste story: `pets.tutor_id` é `NOT NULL` com FK (`supabase/migrations/20260531000000_full_schema_setup.sql:89`) e a consulta já filtra por `clinic_id` (`:95`); esse caso só ocorreria com drift de schema e fica **fora de escopo** (ver "Fora de escopo").
- A consulta mantém `.eq('clinic_id', authorization.clinicId)` e a autorização de `authorizeClinicalRoute` (`:52`) como está (invariante 2).
- **Mesma regra em `results-local` (D8):** se a consulta do tutor (`results-local/route.ts:123-128`) devolver `error`, a rota responde 503 com o **mesmo** corpo (mesma mensagem, `code: 'LOOKUP_FAILED'`) **antes** de criar o cliente de serviço (`:130`), de listar o storage e de chamar `save_local_laudo_result`, e registra `console.error('[POST /api/laudos/:id/results-local] tutor lookup failed', { code })`. A mensagem tem acento porque, nesta rota, o cliente **mostra** o `error` do servidor (`LocalExtractionReview.tsx:160-167`); o formulário volta para a revisão (`setPhase('review')`) com o rascunho e a chave de idempotência mantidos (`createIdempotentSubmitter`, `:55`). A leitura do pet nessa rota (`:113-121`, erro vira 404) **não** muda aqui (REL-002, fora de escopo).

**C. Cartão IRIS (TEST-005)**
- Só teste. Nenhuma linha de `web/src/` muda nesta parte.

## Critérios de aceite

### Parte A, exportação (REQ-001)

- [x] AC1. Em `web/src/app/api/lab/export/route.ts`, laudo que falha em `isStoredResultadoIA` (`:129`) incrementa um contador `skippedLaudos`; descarte por período (`:131-132`) **não** incrementa. O contador conta apenas laudos dentre os até 200 lidos (`EXPORT_LAUDO_LIMIT`).
- [x] AC2. Resposta 200 (CSV e XLSX) com `n > 0` leva o cabeçalho `X-Export-Skipped: <n>` (inteiro decimal, sem texto); com `n = 0` o cabeçalho **não** existe. Convive com `X-Export-Truncated` e `X-RateLimit-Policy` sem sobrescrever.
- [x] AC3. Com `n > 0`, o arquivo CSV (última linha, como o aviso de truncamento, `web/src/lib/lab/export-csv.ts:50-52`) e o XLSX (linha extra, `web/src/lib/lab/export-xlsx.ts:66`) trazem o texto de aviso fixado em "Comportamento esperado" e o nome do arquivo ganha `_parcial` (`route.ts:188`). O texto vem de uma função pura nova `exportSkippedNotice(n)` em `web/src/lib/lab/export-selection.ts` (ao lado de `exportTruncationNotice`, `:29-32`), testada em `web/tests/unit/lab-export-selection.test.ts` com valor literal para `n = 1` e `n = 3`, e `null` para `n = 0`.
- [x] AC4. Com `n > 0`, a rota registra **uma** linha `console.error('[Export] skipped_laudos', { count: n, code: 'RESULT_MALFORMED' })` por requisição (padrão do `[Export] query_error`, `route.ts:118`). Nenhum id de laudo, de pet, nome de arquivo, nome do paciente ou valor clínico no log; o teste usa `assertLogsClean` com os ids e nomes sintéticos (`web/tests/unit/support/route-test-harness.ts:306`) e confere que o registro tem exatamente `{ count, code }`.
- [x] AC5. `items.length === 0` com `n > 0`: status 404 mantido, mensagem nova da seção "Comportamento esperado" (singular e plural), vinda de uma função pura `exportSkippedEmptyMessage(n)` no mesmo `export-selection.ts`, testada com valor literal para `n = 1` e `n = 3`; com `n = 0` a mensagem atual (`route.ts:181`) fica intacta. Corpo continua `{ error }`, sem `ok`/`code` (formato da rota).
- [x] AC6. Testes: (a) o teste `GET /api/lab/export [ITER-004 AC11]` (`api-handlers-lab.test.ts:349-368`) passa a afirmar cabeçalho `x-export-skipped` = `'2'` (um laudo malformado e um não-objeto), o aviso no CSV e o `_parcial`, o log com `{count: 2, code}`, e continua afirmando que `9,9` e `7,7` não entram no arquivo; (b) variante XLSX (com o `createRequire` já usado em `:370-384`) que abre o ZIP e confere o aviso na planilha; (c) caso com truncamento (`tableCounts: { laudos_pdf: 250 }`) **e** descarte: os dois avisos presentes; (d) o teste sem descarte (`:300-333`) passa a afirmar `x-export-skipped === null`, que o CSV **não** contém `arquivo incompleto` e que o nome do arquivo **não** tem `_parcial` (quando também não há truncamento); (e) o 404 com só malformado afirma a mensagem nova (singular, `n = 1`); (f) laudo malformado com filtro `from=`/`to=` continua contado (D2), e laudo válido fora do período **não** é contado (R4).
- [x] AC7. As saídas de referência de `web/tests/unit/lab-export-output.test.ts` (sha256 de CSV e XLSX de fixtures **sem** descarte) continuam iguais, sem atualizar hash. Atenção: esse teste chama `buildCsv`/`buildXlsx` direto (`:27-28`), não a rota; ele prova que os geradores não mudaram. A prova de que a **rota** não altera o arquivo quando `n = 0` é o AC6(d).

### Parte B, exame manual falha fechado (REQ-002)

- [x] AC8. Em `exames-manuais/route.ts`, a consulta do tutor lê o `error`; quando existe, devolve 503 `LOOKUP_FAILED` (corpo e texto da seção "Comportamento esperado"), **antes** de montar o resultado e de criar o cliente de serviço (`createServiceClient`, `:107`); o RPC não é chamado.
- [x] AC8b (D8). Em `results-local/route.ts`, a consulta do tutor (`:123-128`) lê o `error`; quando existe, devolve 503 `LOOKUP_FAILED` com a mesma mensagem do AC8, **antes** de `createServiceClient()` (`:130`), da listagem do storage e do RPC `save_local_laudo_result`; nada é gravado. Novo teste em `web/tests/unit/api-handlers-laudos.test.ts`, no molde do teste de falha de leitura do laudo (`:715`): `tableErrors: { tutores: sentinelError() }` → status 503; `code === 'LOOKUP_FAILED'`; `assertNoInternalDetail(texto)`; zero RPC de serviço; `assertLogsClean` com os nomes sintéticos; exatamente uma linha de log, só com o código. O caminho feliz (`:642`) e o `[ACHADO-3]` (`:745`) seguem intactos.
- [x] AC9. O log da falha (nas duas rotas) tem só `{ code: <código do erro do banco> }` (padrão `:84`); sem `message`, `details`, `hint`, nome do tutor ou do paciente, id.
- [x] AC10. O teste `[ACHADO-2]` (`api-handlers-lab.test.ts:586-595`) é reescrito (título sem "esperado: falhar ou registrar") e passa a afirmar: status 503; `code === 'LOOKUP_FAILED'`; `assertNoInternalDetail(texto)`; `assertNothingWritten(ctx)` (zero RPC de serviço); `assertLogsClean(['Pet Sintetico', 'Tutor Sintetico'])`; exatamente uma linha de log, só com o código. O teste de falha do pet (`:556-584`) e o de sucesso (`:540-554`, que mantém `tutor: 'Tutor Sintetico'`) seguem intactos.
- [x] AC11. Contrato do cliente provado por teste (a ser conferido antes pelo @dev se já existe em `frontend-safety.test.ts` ou `guardrails/ui-e-textos.test.ts`; se não existir, escrever): resposta `{ ok: false, code: 'LOOKUP_FAILED', status: 503 }` em `isMutationOutcomeAmbiguous` (`web/src/lib/client-mutation.ts:100-107`) é `true` (mensagem de reenvio seguro, `ManualExamForm.tsx:192-194`); `createIdempotentSubmitter` mantém a chave depois de falha e só a troca depois de sucesso (`web/src/lib/lab/lab-submission.ts:78-79,109`); e `ManualExamForm.tsx` só chama `resetForm()` no ramo de sucesso (`:199`, depois do `return` do ramo de erro em `:196`). Isto prova que "falhar fechado" **não faz a pessoa perder o que digitou**. Conferido pelo @po: a parte de `isMutationOutcomeAmbiguous` com 503 já existe (`frontend-safety.test.ts:342-350`, `REQUEST_FAILED`/503) e o submitter tem teste em `iter002-laudo-ia-flow.test.ts:223`; o @dev acrescenta o caso com `code: 'LOOKUP_FAILED'` e reaproveita o resto, citando o teste. A ordem `resetForm()` só depois do ramo de erro é conferida por leitura do fonte (não há harness de DOM, D7): é verificação textual, aceita aqui só porque a mutação R14 tem de derrubá-la.

### Parte C, cartão IRIS (TEST-005)

- [x] AC12. **E2E por estágio** em `web/tests/e2e/iris-unificada.spec.ts` (grupo `public` de `web/tests/e2e-groups.json`, roda no job "E2E Public" do CI, ativo, e no Chromium local, sem sessão): para cada estágio 1 a 4 (cão; creatinina `1.0`, `2.0`, `3.5`, `6.0`, os mesmos valores já usados em `:50-52` e `iter005-iris-unificada.test.ts:53-58`), **dentro do cartão de resultado** (escopo no contêiner do `resultHeading`, nunca na página inteira, porque a seção "Progressão" mostra o `sub`, a descrição e a faixa dos quatro estágios o tempo todo, `IRISStagingModel.tsx:570-625`), conferir com texto **literal digitado no teste**: o subtítulo (`sub`: `Não Azotêmico`, `Azotemia Leve`, `Azotemia Moderada`, `Azotemia Grave`, `:103,119,136,153`), a descrição para tutor (`tutorDesc`), os sinais para tutor (`signs.tutor`) e a primeira recomendação para tutor (`tutorRecs[0]`) do **próprio** estágio; e que o cartão **não** contém o `sub` dos outros três estágios. A verificação de ausência é **sensível a maiúsculas e exata** (string, nunca regex com `i`): a descrição do motor dentro do cartão usa "Azotemia leve/moderada/grave" em minúscula (`tfg-calculator.ts:64,70,76`) e o `signs.vet` do estágio 1 diz "Não azotêmico". Os literais ficam num único bloco constante no topo do spec, com comentário apontando `IRISStagingModel.tsx` `STAGE_META` (D9).
- [x] AC13. **E2E da linguagem** no mesmo arquivo: no estágio 3 (gato, `3.5`, SDMA `30`, como `:51`), com "Tutor" ativo, o cartão mostra o título `Próximos passos`, a recomendação `Procure avaliação veterinária em curto prazo` e **não** mostra `Avaliar complicações e tendência dos marcadores`; ao clicar "Veterinário" sem reenviar (o resultado permanece, `:139-141`), o título vira `Pontos de avaliação`, a recomendação do veterinário aparece, a do tutor some, e `vetDesc` e `signs.vet` substituem os do tutor; clicar "Tutor" volta ao estado anterior.
- [x] AC14. **Unitário com esperado literal** em `web/tests/unit/iter005-iris-unificada.test.ts`: (a) cada item de `CASES` (`:51-69`) ganha o `TFGInput` esperado **escrito à mão** (por exemplo `{ species: 'cao', creatininaMgDl: 1, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined }`) e `legacyTfgInput` (`:82-90`) deixa de ser a fonte do esperado (some ou vira só caracterização marcada como tal); (b) tabela literal de limites para a leitura do formulário: creatinina `'0'`, `'-2'`, `'30.1'` → erro `Creatinina inválida (0–30 mg/dL)`; `'30'` → aceita 30; SDMA, UPC e pressão com `'0'`, `'-1'`, `'-0.2'` → `input === null` e erro `Resultado não é válido`; em branco → `undefined` (não avaliado). (c) Um caso que fixa **por que** o guarda importa, com valor literal do motor: `calcularTFG` com `upcRatio: 0` devolve `proteinuriaSubstage === 'nao-proteinurico'` e com `pressaoSistolicaMmhg: 0` devolve `'normotenso'` (`tfg-calculator.ts:101-116`); a tela não pode chegar a esses valores com 0 digitado.
- [x] AC15. **Prova por mutação**, registrada na story (mutação aplicada, resultado antes e depois, desfeita com `git checkout`, árvore limpa conferida): M5 e M6 do gate e as variantes da seção "Testing". Cada mutação que **sobrevivia** antes tem de ser **morta** agora; se alguma continuar viva, o @dev registra por quê e o @qa decide.

### Gates e limites

- [x] AC16. **Prova por mutação das Partes A e B** (mesmo formato do AC15), com as mutações da seção "Testing".
- [x] AC17. Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz; o E2E `iris-unificada.spec.ts` executado no Chromium local (build de produção, como o job "E2E Public"; o @dev registra o comando exato usado) com todos os casos verdes.
- [ ] AC18 [Dono, A-09]. Prova **com sessão e banco** das Partes A e B (baixar de fato o CSV/XLSX de um paciente com laudo malformado e ver o aviso; provocar 503 no tutor e ver o formulário manter os dados e permitir reenvio) no job "E2E Authenticated (local)" do CI, dormente até `E2E_AUTH_LOCAL_ENABLED=true` (runbook `docs/runbooks/iter-004-ativacao-ci-staging.md`). **Não bloqueia o Done** (precedente: AC8c da LAB-FIX-002); pendência nomeada até a A-09. Nenhum agente marca este item sem execução real no CI.
- [x] AC19. Sem migration, sem alteração em `supabase/` nem no manifesto `supabase/migration-integrity.json`; sem alteração em `.github/`, em `web/src/lib/tfg-calculator.ts`, em `web/src/lib/iris-staging.ts` nem em qualquer texto clínico.

## Definição de pronto

AC1 a AC17 e AC19 marcados com evidência na story (inclusive o antes/depois por mutação); AC18 pode ficar aberto como pendência do dono. "Coberto" sem execução real não conta.

## Decisões para o @po (cada uma com a recomendação do @sm)

1. **D1, onde o aviso do REQ-001 aparece (a ação do gate diz "mostrar o aviso na UI").** Conferido: **nenhum componente lê `X-Export-Truncated`** (`grep` em `web/`: só a rota e testes). Os botões são links diretos, `<a href="/api/lab/export?...">` (`web/src/app/lab/pacientes/[petId]/page.tsx:370-383`), então o navegador baixa o arquivo sem JavaScript e nenhum cabeçalho chega à tela. O padrão existente de aviso de arquivo parcial é: **linha no arquivo + sufixo `_parcial` + cabeçalho** (ITER-001/AC8, `docs/stories/ITER-001.integridade-dado-clinico.md:81`). Opções: **(A, recomendada)** seguir esse padrão (esta story): o aviso está onde o veterinário olha, o arquivo; **(B)** trocar os links por um botão cliente que faz `fetch`, lê `X-Export-Skipped` e `X-Export-Truncated`, mostra um aviso na tela e então salva o blob. B resolve o aviso na tela, mas é um componente cliente novo, muda o download nativo (nome, cancelamento, CSP/`connect-src` não conferidos) e não cabe nesta fatia de 1 dia; se o dono quiser, é story própria que consumiria os dois cabeçalhos. Esta story entrega A e deixa o cabeçalho pronto para B.
2. **D2, o que conta como "descartado".** Recomendação: todo laudo `concluido` lido que falha em `isStoredResultadoIA`, inclusive `resultado_ia` ausente ou não-objeto (`route.ts:126-129`). Motivo: para quem lê o arquivo, é igual (o exame sumiu). Alternativa: contar só o objeto malformado (o que o gate chama de "malformado"). Não conferido: se existe laudo `concluido` legítimo sem `resultado_ia`; se existir, a contagem o incluiria como descarte.
3. **D3, 404 quando tudo foi descartado.** Recomendação: manter 404 e trocar a mensagem (AC5). Alternativa: 200 com arquivo só com o aviso (muda o contrato do teste `:365-367`).
4. **D4, REQ-002: falhar fechado ou registrar evento.** **Recomendação: falhar fechado** (503 `LOOKUP_FAILED`). Consequência prática para quem lança o exame (conferida no código):
   - **Falhar fechado (recomendada).** A rota não grava nada. O formulário não é limpo (`resetForm()` só roda no sucesso, `ManualExamForm.tsx:199`), fica aberto com o que a pessoa digitou, e mostra a mensagem de reenvio (`:192-194`: "Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado."; 503 cai em `isMutationOutcomeAmbiguous`, `client-mutation.ts:106`). A chave de idempotência é mantida depois de falha (`lab-submission.ts:78-79`), então reenviar é seguro e, quando o banco responder, o exame sai completo. Custo: a pessoa clica de novo. Imprecisão conhecida: o texto sugere dúvida sobre ter salvado, quando aqui se sabe que não salvou; é só texto, ver "Fora de escopo".
   - **Registrar evento e gravar com `tutor=''`.** O exame é gravado como concluído e o registro fica sem o tutor **para sempre**: o reenvio com a mesma chave devolve o mesmo exame (`disposition: 'replayed'`, `:124`), então a pessoa nem tem como corrigir pelo mesmo caminho. É exatamente o "dado clínico persistido incompleto, em silêncio" do gate, só que com um log. Não recomendada. (Não conferido: onde `paciente.tutor` do resultado é lido depois, por exemplo em PDF ou tela; o campo é gravado em `web/src/lib/lab/local-extraction/reviewed-result.ts:187`.)
5. **D5, REQ-001 é "decisão de produto do dono"** (`owner` no gate). O dono autorizou seguir a fila sem parar; o @sm adotou a ação sugerida do gate. O @po confirma na validação (ou pede ajuste de texto/limite).
6. **D6, texto do aviso** (acima). Ajuste de redação é do @po/dono; o contrato de teste usa o texto literal, então mudança de texto muda só a constante e o teste.
7. **D7, nível dos testes do TEST-005.** Recomendação: **E2E público** para o cartão (AC12, AC13) e unitário literal para a leitura (AC14). Motivo conferido: o harness de componente do projeto (`web/tests/unit/support/render/render.ts`) usa `renderToStaticMarkup` e devolve só o HTML do **primeiro render**; o cartão de resultado só existe depois de enviar o formulário (`view` começa nulo, `IRISStagingModel.tsx:184,424`), então o harness atual não o alcança; não há jsdom nem Testing Library (`react-dom` só em `render.ts` e dois testes). Criar infraestrutura de DOM seria escopo novo sem justificativa, e o E2E público já roda no CI ativo (grupo `public`) e neste ambiente (Chromium). Alternativa: extrair o cartão para um componente de apresentação puro e testá-lo com o harness (muda `web/src/`, contra "só teste"); só se o @po preferir.

## Decisões do @po (validação de 2026-12-06)

Todas **decididas pelo @po por delegação do dono; reversíveis** (instrução permanente do dono nesta sessão: seguir a fila da Sprint B sem parar). Nenhuma muda regra clínica nem é irreversível; nada foi marcado "[Dono]" além do AC18, que já era.

1. **D1, onde o aviso aparece: opção A (arquivo + `_parcial` + `X-Export-Skipped`).** Conferido: nenhum código em `web/src` lê `X-Export-Truncated` (só a rota, `route.ts:190`, e testes); os botões são `<a href>` (`page.tsx:370-383`). É no arquivo que a omissão vira risco (ele é lido depois e repassado). O pedido do gate "mostrar o aviso na UI" **fica para outra story**; o @po aceita por escrito que o REQ-001 seja fechado no gate com o aviso no arquivo, e o @qa deve registrar isso. Observação para a story futura: há uma opção mais barata que a B do @sm, a página do paciente é componente de servidor e já carrega `resultado_ia` dos 50 laudos mais recentes (`page.tsx:156-160`), então pode contar os ilegíveis com `isStoredResultadoIA` e mostrar um aviso fixo junto dos botões, sem componente cliente nem `fetch` (janela de 50, não 200: o texto teria de dizer isso).
2. **D2, o que conta: todo laudo `concluido` lido que falha em `isStoredResultadoIA`, inclusive `resultado_ia` nulo ou não-objeto, independente do período.** Para quem lê o arquivo o efeito é o mesmo (o exame some); um aviso a mais é mais seguro que um sumiço calado. Laudo legível sem nenhum valor extraível **não** conta (não é descarte). Continua não conferido se existe laudo `concluido` legítimo sem `resultado_ia` (não há CHECK que ligue os dois; só a lista de status em `20260718120000_laudo_upload_reservation.sql:121`).
3. **D3, tudo descartado: mantém 404, com mensagem nova em singular e plural** (texto em "Comportamento esperado"). Preserva o contrato do teste e não entrega um arquivo sem dado nenhum; a mensagem deixa de ser falsa.
4. **D4, REQ-002: falhar fechado (503 `LOOKUP_FAILED`, nada gravado).** Conferido em `ManualExamForm.tsx:190-199` (`resetForm()` só no sucesso), `client-mutation.ts:100-107` (503 é ambíguo) e `lab-submission.ts:79,109` (chave mantida na falha). Gravar com `tutor=''` deixaria o registro incompleto para sempre (reenvio devolve o mesmo exame). **Mensagem específica para `LOOKUP_FAILED` no `ManualExamForm`: não nesta story.** A mensagem atual ("Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.") é imprecisa, mas leva à ação certa e segura (reenviar); trocá-la mexe no componente cliente e nos guardrails de texto, fora da fatia. Vira linha de backlog (abaixo). Em `results-local` o cliente mostra o `error` do servidor, por isso a mensagem nova tem acento e diz "Nada foi salvo".
5. **D5, ação do gate adotada** (contagem, `X-Export-Skipped`, log só com contagem e código), com o desvio do D1 (aviso no arquivo, não na tela).
6. **D6, texto final do aviso** (fixado em "Comportamento esperado"): o do @sm, com "pelo sistema" acrescentado, para não parecer que a pessoa é que não conseguiu ler. Diz o que aconteceu (laudos ficaram fora), o risco (ausência não é exame inexistente) e o que fazer (conferir na ficha). Sem PII: só a contagem.
7. **D7, testes do TEST-005: E2E público + unitário literal, sem infraestrutura nova de DOM.** Conferido que o cartão só existe depois do envio (`IRISStagingModel.tsx:184,188,424`) e que o grupo `public` inclui `iris-unificada.spec.ts` (`web/tests/e2e-groups.json`). Extrair componente de apresentação mudaria `web/src/` sem necessidade.
8. **D8 (nova), `results-local` entra na Parte B (AC8b).** Mesmo defeito do REQ-002, mesmo efeito (resultado revisado gravado com `tutor=''` em silêncio), mesma correção de poucas linhas e o cliente já mantém rascunho e chave na falha. Para dado clínico persistido incompleto, a opção conservadora é corrigir junto. A leitura do **pet** nessa rota (REL-002, erro vira 404) continua fora: não grava dado errado, só dá a mensagem errada.
9. **D9 (nova), literais clínicos no teste: trava desejada.** O E2E copia o texto do `STAGE_META`; mudar o texto clínico no futuro quebra o teste de propósito, porque texto clínico só muda com revisão consciente (invariante 5, homologação). Para não ficar frágil: literais num único bloco constante no topo do spec, com comentário de origem, de modo que a atualização seja num lugar só.

**Linhas de backlog propostas** (redigidas pelo @po; **não** editadas no plano, cabe a quem mantém o plano incluir):

- `B-15 | Aviso na tela do paciente quando há laudo concluído que não pôde ser lido (resto do REQ-001, D1 da LAB-FIX-003). Opção sugerida: a página do paciente (componente de servidor) conta com isStoredResultadoIA os laudos já carregados e mostra um aviso fixo junto de "Baixar CSV/Excel"; alternativa: botão cliente que lê X-Export-Skipped e X-Export-Truncated | @sm @po @dev @qa | LAB-FIX-003 | 0,5 d | Paciente com laudo ilegível mostra o aviso na tela; sem laudo ilegível, nada aparece; teste que falha antes e passa depois`
- `B-16 | Mensagem do lançamento manual quando o servidor afirma que nada foi gravado (LOOKUP_FAILED, 503): hoje aparece "Não foi possível confirmar o salvamento", que sugere dúvida; trocar por texto que diga que nada foi salvo e peça novo envio, sem afetar os outros casos ambíguos (rede, tempo esgotado) (D4 da LAB-FIX-003) | @dev @qa | LAB-FIX-003 | 0,25 d | Teste do texto por código de erro; casos ambíguos mantêm a mensagem atual`
- `B-17 | REL-002 (low, ITER-004): falha do banco ao ler o pet vira 404 em lab/export (route.ts:95-104) e em results-local (PET_NOT_FOUND, :113-121); mapear para 503 LOOKUP_FAILED com log só do código e atualizar os testes [ACHADO-1]/[ACHADO-3] | @dev @qa | — | 0,5 d | Achado fechado no gate` (ou incluir no lote do B-10).

## Dependências

- Nenhuma story bloqueante. As três partes são independentes e podem ir em commits separados.
- AC18 depende da A-09 (dono, `docs/plano-conclusao-2026-12.md`): ativação do E2E autenticado no CI.
- Ambiente de desenvolvimento: só Chromium (`/usr/bin/google-chrome` para provas de navegador); **sem Supabase local** (sem Docker). As rotas são testadas por unidade com os dublês de `api-handlers-lab.test.ts` (`setupClinical`, `setupManual`, `tableErrors`, `tableCounts`, `logs`).

## Tarefas

1. Reproduzir os três estados atuais: rodar o teste `[ACHADO-2]` (passa afirmando `201`); exportar via teste com laudo malformado (200 sem aviso); registrar M5 e M6 vivas contra o E2E atual — AC1, AC8, AC15.
2. **Parte A:** escrever primeiro os testes do AC6 e do AC3 (função pura) e vê-los falhar; implementar contador, cabeçalho, aviso, log, 404 — AC1 a AC7.
3. **Parte B:** reescrever o teste do ACHADO-2 (AC10) e vê-lo falhar; implementar o `if (tutorError)` — AC8, AC9; teste do contrato do cliente — AC11. Depois o mesmo em `results-local`: teste novo falhando, `if (tutorError)` antes do cliente de serviço — AC8b, AC9.
4. **Parte C:** escrever os E2E (AC12, AC13) e a tabela literal (AC14); rodar o E2E local; aplicar M5/M6 e variantes e registrar — AC12 a AC15.
5. Prova por mutação das Partes A e B — AC16.
6. Gates e registro na story — AC17, AC19.

## Testing (prova por mutação obrigatória)

Cada mutação é aplicada uma a uma, o teste novo deve falhar, e a mutação é desfeita (`git checkout`, árvore limpa conferida). Registrar na story: mutação, resultado antes (viva ou morta), resultado depois.

**Parte A (REQ-001)**
- R1: contador nunca incrementa (descarte volta a ser silencioso) → AC2/AC3/AC6 falham.
- R2: aviso e `_parcial` sem enviar o cabeçalho `X-Export-Skipped`.
- R3: cabeçalho enviado também com `n = 0` → `x-export-skipped === null` falha.
- R4: contar também o descarte por período (`:131-132`) → teste com `from=` falha.
- R5: aviso só no CSV, não no XLSX (e o inverso).
- R6: aviso do descarte substitui o do truncamento (ou o inverso) → teste combinado (AC6 c) falha.
- R7: log com `laudo.id` ou `nome_arquivo` → `assertLogsClean` falha.
- R8: sem `_parcial` no nome.
- R9: 404 com a mensagem antiga quando `n > 0`.

**Parte B (REQ-002)**
- R10: remover o `if (tutorError)` (volta ao `201` com `tutor=''`) → teste do ACHADO-2 falha.
- R11: responder 503 mas **depois** do RPC (`rpcCalls().length > 0`) → `assertNothingWritten` falha.
- R12: log com `error.message` → `assertLogsClean` falha.
- R13: código diferente de `LOOKUP_FAILED` ou status 500 → falha.
- R14 (cliente): `resetForm()` movido para antes do `await submit` em `ManualExamForm.tsx`, ou `isMutationOutcomeAmbiguous` sem o `status >= 500` → o teste do AC11 falha.
- R15 (`results-local`, AC8b): remover o `if (tutorError)` → o teste novo falha (RPC chamado, 201/200).
- R16: o 503 do tutor em `results-local` depois de `createServiceClient()`/RPC → zero RPC falha.
- R17: log com `error.message` em `results-local` → `assertLogsClean` falha.
- R18 (Parte A, AC5): mensagem do 404 sempre no plural (ou com "(s)") → teste literal de `n = 1` falha.

**Parte C (TEST-005)**
- M5: recomendações sempre `tutorRecs` (o gate a descreve; hoje `IRISStagingModel.tsx:490`) → AC13 falha.
- M5b: só `signs` ignora o modo (`:479`).
- M5c: só a descrição ignora o modo (`:453`).
- M5d: o título "Próximos passos"/"Pontos de avaliação" ignora o modo (`:487`).
- M6: `STAGE_META[1]` fixo no cartão (`:188`: `STAGE_META[1]` em vez de `STAGE_META[view.result.stage]`) → AC12 falha.
- M6a: só `meta.sub` fixo no estágio 1 (`:439`).
- M6b: só `meta.tutorDesc` fixo (`:453`).
- M6c: só `meta.signs` fixo (`:479`).
- M6d: só as recomendações fixas (`:490`).
- M7 (unitário, AC14): trocar o literal de `CASES` de um estágio ou aceitar `'0'` em `upc` na leitura (`iris-staging.ts`) → a tabela de limites falha. Alteração só durante a prova, desfeita.

Os esperados do E2E são **literais digitados no teste**, copiados do `STAGE_META` de hoje; o teste não importa o componente (`STAGE_META` não é exportado e o arquivo é `'use client'`) e não recalcula nada com a fórmula do código. Tocar um texto clínico no futuro exige atualizar o literal: é o efeito desejado.

## Limites de verificação (declarados)

- **Sem Supabase local.** As Partes A e B têm prova por unidade com dublês; **nenhuma prova de navegador com sessão** (download real do arquivo, reenvio real do formulário após 503). Fica no AC18, pendência do dono pela A-09.
- **E2E da Parte C roda sem sessão** (rota pública, build de produção no Chromium). Cross-browser (Firefox, WebKit) não faz parte do grupo `public`; só o smoke de `cross-browser-smoke.spec.ts` roda lá.
- Leitor de tela e celular reais não verificados (sem mudança de marcação nesta story).
- CodeRabbit só no WSL do dono: não executado aqui.

## Riscos

- **Aviso lido como erro grave:** o texto precisa dizer o que fazer (conferir na ficha). Mitigação: texto fixado e decidido pelo @po (D6).
- **Cartão escopado errado no E2E:** um seletor de página inteira passaria mesmo com M6, porque a "Progressão" renderiza os textos de todos os estágios. Mitigação: AC12 exige escopo no cartão e a verificação de ausência do `sub` dos outros estágios; M6a a M6d provam o seletor.
- **Hash de referência da exportação** (`lab-export-output.test.ts`) quebrar por mudança em `buildCsv`/`buildXlsx`. Mitigação: AC7 e a decisão de compor os avisos na rota, sem mexer na assinatura.
- **Mensagem do cliente após o 503** diz "não foi possível confirmar o salvamento" (genérica). Segura, mas imprecisa. Fora de escopo.
- **Contagem inclui laudo legítimo sem `resultado_ia`** (D2): não conferido. Decidido contar mesmo assim (aviso a mais é preferível a sumiço calado).
- **Cota de lançamento gasta no 503:** nas duas rotas da Parte B o contador (`consumeClinicalRateLimit`) é consumido antes da leitura do tutor (`exames-manuais/route.ts:57`, `results-local/route.ts:58`); reenvios seguidos durante uma falha do banco podem chegar a 429. Aceito: comportamento já existente para a falha do paciente; não muda aqui.
- **Seletor do cartão largo demais no E2E:** `div` filtrado por "contém o título" casa também os contêineres de fora, que incluem a "Progressão". As mutações M6a a M6d são o critério: se alguma sobreviver, o seletor está errado.

## Fora de escopo

- Botão cliente com `fetch` que lê cabeçalhos e mostra aviso na tela (D1, opção B): story própria, se o dono quiser.
- REL-002 (ACHADO-1 e ACHADO-3): falha do banco ao ler o pet vira 404 em `lab/export` (`route.ts:102-104`, a consulta nem lê o `error`) e em `results-local` (`PET_NOT_FOUND`). Mesmo tipo de defeito, outro achado (low); não mexer aqui, para a Parte A não crescer.
- Tutor nulo **sem** erro em `exames-manuais` e `results-local` (drift de schema) e o texto da mensagem de reenvio do `ManualExamForm` (D4; linha de backlog proposta em "Decisões do @po").
- Aviso de laudo descartado **na tela** do paciente (D1; linha de backlog proposta em "Decisões do @po").
- Qualquer mudança de conteúdo clínico, de `tfg-calculator.ts` ou de `iris-staging.ts`; qualquer alteração em produção, banco, migration, `.github/` ou gates.
- Janela de 50 laudos da tela vs. 200 da exportação (`page.tsx:367`, `EXPORT_LAUDO_LIMIT`): diferença existente, sem achado aberto.
- Invariante 5 (IRIS): **conferido, sem ação.** A ferramenta IRIS **não** tem `ClinicalReviewNotice` (só dieta renal, fluidoterapia e reposição eletrolítica o têm: `web/src/app/ferramentas/*/page.tsx`) e a página não tem `noindex` (`web/src/app/ferramentas/estadiamento-iris/page.tsx`, `grep` vazio). O resultado é aberto com o aviso "O resultado precisa ser confirmado pelo médico-veterinário." pela decisão #3 do dono (`docs/STATUS.md:155`, ramo A da ITER-005). **Não conferido:** registro de homologação clínica formal do IRIS em `docs/clinical/` (só há as fontes, `fontes-faixas-referencia-2026-12.md:25`). Esta story não altera conteúdo clínico, então não reabre nem fecha essa questão.

## Dev Notes (conferido no código, 2026-12-06)

**Padrões já usados**
- Erro de rota: `privateApiJson({ ok: false, error, code }, { status })` (`web/src/lib/server-api-response.ts`), com `code: 'LOOKUP_FAILED'` e status 503 em seis pontos (`exames-manuais/route.ts:85` e as quatro rotas de `laudos/[id]/...` listadas acima). A rota de export responde `{ error }` sem `ok`/`code` nos erros 400/404/500 (`route.ts:60,103,119,181`); manter esse formato nela.
- Log sem PII: `console.error('[Rota] motivo', { code })`, só código (`export/route.ts:118`; `exames-manuais/route.ts:84,119`; `safeErrorSummary` para erros inesperados, `:140`). Não há helper de evento para o export: `recordSecurityEvent` (`web/src/lib/security-telemetry.ts`) é usado só no CSRF (`route.ts:43-49`); não usar para esta contagem (não conferido se um tipo de evento novo é aceito; não é necessário).
- Autorização: `authorizeClinicalRoute(supabase, { mutation })` (`export/route.ts:75`, `exames-manuais/route.ts:52`); filtros `.eq('clinic_id', authorization.clinicId)` nas consultas. Nada disso muda.
- Cabeçalhos do export: `truncationHeaders` (`route.ts:189-191`) espalhado em CSV (`:201`) e XLSX (`:216`); o `X-Export-Skipped` segue o mesmo desenho, via um `skippedHeaders` análogo. Há indentação irregular nesses blocos (`:200-203`, `:215-217`); não é objetivo arrumar.
- Aviso no arquivo: segundo argumento `truncationNotice: string | null` de `buildCsv` (`export-csv.ts:21`) e `buildXlsx` (`export-xlsx.ts:23`). Compor `[truncationNotice, skippedNotice].filter(Boolean).join(' ') || null` na rota.
- Contagem e guarda: `isStoredResultadoIA` (`web/src/lib/lab/transform-laudo-data.ts`, importada em `route.ts:11`). Os testes de referência: `api-handlers-lab.test.ts:300-347` (CSV, truncamento), `:349-368` (malformado), `:370-384` (XLSX); fábricas `laudoRow`, `exportPet`, `exportTables`, `IDS` e o harness `web/tests/unit/support/route-test-harness.ts` (`logs`, `assertLogsClean` `:306`, `assertNoInternalDetail` `:299`, `sentinelError` `:38`). Outros que citam a rota: `guardrails/rotas-e-autorizacao.test.ts:927-937` (exige `exportTruncationNotice(`, `_parcial`, `'X-Export-Truncated'` no fonte; não pode quebrar), `lab-export-output.test.ts`.
- Cliente do lançamento manual: `ManualExamForm.tsx:181-197` (envio e mensagem de erro; `result.error` só aparece quando o status é < 500 e o código não é ambíguo), `:199` (`resetForm()` só no sucesso), `:121-126` (estado), `requestJsonMutation` (`client-mutation.ts:27-93`).
- IRIS: `STAGE_META` em `IRISStagingModel.tsx:93-162`; cartão em `:424-542` (escolha por modo em `:453`, `:479`, `:487-490`); progressão com os quatro estágios em `:550-627`; região viva em `:419`. E2E existente: helpers `speciesButton`, `creatinine`, `submit`, `liveRegion`, `resultHeading`, `stage(...)` em `iris-unificada.spec.ts:19-32`; o teste de linguagem em `:114-146` já alterna Tutor/Veterinário mas só confere o título "Pontos de avaliação" (`:134`), por isso M5 sobrevive.
- Para a "mutação M6 vs seção Progressão": o cartão é o `div` com `border-2 ${meta.border}` (`:425`); o @dev escolhe o seletor mais estável (por exemplo, o contêiner do `h2` do `resultHeading`), sem depender de classe CSS se houver alternativa.

**Restrições**
- Migrations append-only: **esta story não precisa de migration**. Se a implementação parecer pedir uma (por exemplo, mudar o RPC), parar e escalar ao @architect/@data-engineer.
- Sem PII em logs, eventos ou relatórios (invariante 7): contagem e código apenas; testes com dados sintéticos (`Pet Sintetico`, `Tutor Sintetico`).
- Nada em produção; nenhum agente recebe credenciais.

## Registro do @sm

- Rascunho redigido pelo agente @sm (AIOX) em 2026-12-06 a partir de `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml`, `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml`, `docs/plano-conclusao-2026-12.md:65` e do código citado. Modelos de formato: `LAB-FIX-002` e `REL-FIX-001`.
- `[AUTO-DECISION]` Aviso do export no arquivo e nome, não na tela → o único consumidor existente é um link direto, sem JavaScript; o padrão de truncamento já é arquivo + nome + cabeçalho (reason: evita componente cliente novo; D1 deixa a opção B ao @po).
- `[AUTO-DECISION]` REQ-002 falhar fechado → único caminho em que a pessoa mantém o dado digitado e o exame sai completo no reenvio (reason: conferido em `ManualExamForm.tsx` e `lab-submission.ts`; D4).
- `[AUTO-DECISION]` TEST-005 em E2E público + unitário literal → o harness de componente só vê o primeiro render, e o cartão exige envio (reason: D7).
- Não conferido: execução de qualquer teste (story em rascunho); homologação clínica formal do IRIS; legitimidade de laudo `concluido` sem `resultado_ia`; leitura posterior de `paciente.tutor` do resultado.

## File List

| Arquivo | Parte | Mudança |
|---|---|---|
| `web/src/lib/lab/export-selection.ts` | A | `exportSkippedNotice(n)` e `exportSkippedEmptyMessage(n)` (puras, singular/plural literais) |
| `web/src/app/api/lab/export/route.ts` | A | contador `skippedLaudos`, `X-Export-Skipped`, aviso composto no arquivo, `_parcial`, log `{ count, code }`, 404 com mensagem nova |
| `web/tests/unit/lab-export-selection.test.ts` | A | literais de `n = 0, 1, 3` das duas funções |
| `web/tests/unit/api-handlers-lab.test.ts` | A, B | AC6 (a) a (f); `[ACHADO-2]` reescrito (AC10) |
| `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` | B | `if (tutorError)` → 503 `LOOKUP_FAILED` antes do cliente de serviço |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | B | idem, antes de `createServiceClient()`, storage e RPC (D8) |
| `web/tests/unit/api-handlers-laudos.test.ts` | B | teste novo do AC8b |
| `web/tests/unit/frontend-safety.test.ts` | B | AC11: cadeia `requestJsonMutation` → `isMutationOutcomeAmbiguous` → `createIdempotentSubmitter` com o 503 `LOOKUP_FAILED` |
| `web/tests/unit/guardrails/ui-e-textos.test.ts` | B | AC11: `resetForm()` só depois do `return` do ramo de erro em `handleSubmit` (textual, D7) |
| `web/tests/e2e/iris-unificada.spec.ts` | C | bloco `STAGE_TEXT` (literais, D9), `resultCard`, 4 testes AC12 e 1 teste AC13; nenhum teste existente alterado |
| `web/tests/unit/iter005-iris-unificada.test.ts` | C | `CASES` com `input` literal, `legacyTfgInput` removida; AC14b e AC14c |

## Dev Agent Record

**Executor:** @dev (Dex), modo YOLO, 2026-12-06. Commits locais (sem push): `ceca5a0` (Parte A), `e1e1e31` (Parte B), `b09bee1` (Parte C).

### Estados antes (Tarefa 1) e TDD

- Parte A: com os testes novos e a rota antiga, `api-handlers-lab.test.ts` + `lab-export-selection.test.ts` deram 27 pass, 6 fail (AC6a: `x-export-skipped` `null` em vez de `'2'`; AC6b, AC6c, AC6f idem; AC6e: 404 com "Nenhum resultado encontrado para este pet no período."; `lab-export-selection` sem as funções novas). Depois da implementação: 75/75 (inclui `lab-export-output.test.ts` com os hashes intactos, AC7, e `guardrails/rotas-e-autorizacao.test.ts`).
- Parte B: com o teste `[ACHADO-2]` reescrito e o novo do AC8b, as rotas antigas deram 201 (exames-manuais) e 200 (results-local) em vez de 503: 67 pass, 2 fail. Depois: 0 fail.
- Parte C: M5 a M6d **vivas** contra o spec antigo (só M5d já morria, pelo teste AC11/AC16 que confere "Pontos de avaliação"); ver tabela.

### Decisões de implementação

- `[AUTO-DECISION]` Nome da variável passada a `buildCsv`/`buildXlsx` → continua `truncationNotice` (agora o aviso composto: truncamento + descarte), e o aviso só de limite virou `limitNotice` (reason: `guardrails/rotas-e-autorizacao.test.ts` exige o texto literal `buildCsv(items, truncationNotice)` e a story diz que esse guardrail não pode quebrar; o nome coincide com o parâmetro dos geradores, cuja assinatura não muda).
- `[AUTO-DECISION]` `exportSkippedNotice(0)` e `exportSkippedEmptyMessage(0)` devolvem `null`; a rota usa `?? 'Nenhum resultado encontrado para este pet no período.'` (reason: AC3 pede `null` para `n = 0`; AC5 pede a mensagem atual intacta com `n = 0`).
- `[AUTO-DECISION]` O log `[Export] skipped_laudos` é emitido antes do teste de `items.length === 0`, então também sai no 404 de tudo-descartado (reason: AC4 diz "com n > 0, uma linha por requisição", sem excluir o 404). `X-Export-Skipped` só vai nas respostas 200 (AC2).
- `[AUTO-DECISION]` Seletor do cartão no E2E: `main div` que contém o `h2` do resultado e **não** contém o `h2` "Progressão da Doença Renal Crônica", `.first()` (o mais externo nessa condição é o próprio cartão, irmão da seção Progressão) (reason: sem classe CSS, como pede a Dev Note; M6a a M6d mortas provam que o seletor não é largo demais).
- `[AUTO-DECISION]` AC11: a parte comportamental ficou em `frontend-safety.test.ts` (cadeia real com a resposta da rota: `requestJsonMutation` → `isMutationOutcomeAmbiguous` → `createIdempotentSubmitter`, chave mantida após o 503 e trocada só após o 201), reaproveitando o caso 503 genérico (`client mutation identifies outcomes...`) e o teste do submitter em `iter002-laudo-ia-flow.test.ts` (AC12); a verificação textual da ordem de `resetForm()` ficou em `guardrails/ui-e-textos.test.ts`, onde já vivem as leituras de fonte do `ManualExamForm` (reason: separar comportamento de leitura de fonte, padrão do repositório).
- AC14: `legacyTfgInput` foi **removida**; cada item de `CASES` tem o `TFGInput` esperado escrito à mão e o motor é chamado com esse literal.

### Prova por mutação (AC15, AC16)

Método: mutação aplicada por script, testes rodados, arquivo restaurado com `git checkout -- <arquivo>` e `git status --short` conferido vazio depois de cada uma (todas: árvore limpa). Unitário: `node --experimental-strip-types --test` nos arquivos citados. E2E: build de produção por mutação e o spec rodado no Chromium, junto com uma cópia temporária do spec antigo (`11a2568`) para o "antes"; a cópia foi apagada no fim.

**Parte A e B** (todas mortas; "antes" = a funcionalidade não existia: R1, R10 e R15 são exatamente o comportamento antigo, que a suíte antiga aceitava, como mostra o TDD acima)

| Mutação | Depois | Teste(s) que derrubam |
|---|---|---|
| R1 contador nunca incrementa | morta (5 fail) | AC6a, AC6b, AC6c, AC6e, AC6f |
| R2 sem `X-Export-Skipped` | morta (4) | AC6a, AC6b, AC6c, AC6f |
| R3 cabeçalho com `n = 0` | morta (2) | CSV sem descarte (AC6d), AC6b (parte limpa) |
| R4 conta descarte por período | morta (2) | AC6f; "mais de 200 laudos... período sem dados" |
| R5a aviso só no CSV | morta (1) | AC6b |
| R5b aviso só no XLSX | morta (3) | AC6a, AC6c, AC6f |
| R6a descarte substitui truncamento | morta (1) | AC6c |
| R6b truncamento substitui descarte | morta (1) | AC6c |
| R6c ordem invertida | morta (1) | AC6c |
| R7a log com `laudo.id` | morta (5) | AC6a/b/c/e (`assertLogsClean` e registro exato) |
| R7b log com `nome_arquivo` | morta (5) | idem |
| R7c uma linha de log por laudo | morta (5) | idem (exatamente uma linha) |
| R8 sem `_parcial` | morta (2) | AC6a, AC6b |
| R9 404 com a mensagem antiga | morta (1) | AC6e |
| R18 404 sempre no plural | morta (2) | AC5 literal (`n = 1`), AC6e |
| R18b aviso do arquivo sempre no plural | morta (3) | AC3 literal, AC6c, AC6f |
| R18c 404 com "(s)" | morta (1) | AC5 literal |
| R10 exames-manuais sem `if (tutorError)` | morta (1) | `[ACHADO-2, AC10]` |
| R11 503 depois do RPC | morta (1) | `[ACHADO-2, AC10]` (`assertNothingWritten`) |
| R12 log com `error.message` | morta (1) | `[ACHADO-2, AC10]` |
| R13a código diferente de `LOOKUP_FAILED` | morta (1) | `[ACHADO-2, AC10]` |
| R13b status 500 | morta (1) | `[ACHADO-2, AC10]` |
| R14a `isMutationOutcomeAmbiguous` sem `>= 500` | morta (2) | AC11 (novo) e o caso 503 genérico existente |
| R14b `resetForm()` antes do envio | morta (1) | AC11 (textual) |
| R14c `resetForm()` também no ramo de erro | morta (1) | AC11 (textual) |
| R14d submitter troca a chave após falha | morta (1) | AC11 (comportamental) |
| R15 results-local sem `if (tutorError)` | morta (1) | AC8b |
| R16 503 depois de `createServiceClient()` | morta (1) | AC8b |
| R16b 503 depois do storage e do RPC | morta (1) | AC8b |
| R17 log com `error.message` | morta (1) | AC8b |

**Parte C** (E2E, `IRISStagingModel.tsx`)

| Mutação | Antes (spec de `11a2568`) | Depois (spec novo) | Testes novos que falham |
|---|---|---|---|
| M5 recomendações sempre `tutorRecs` | viva | morta | AC13 |
| M5b sinais ignoram o modo | viva | morta | AC13 |
| M5c descrição ignora o modo | viva | morta | AC13 |
| M5d título ignora o modo | **morta** (AC11/AC16) | morta | AC11/AC16 e AC13 |
| M6 `STAGE_META[1]` fixo | viva | morta | AC12 estágios 2, 3, 4 e AC13 |
| M6a só `meta.sub` fixo | viva | morta | AC12 estágios 2, 3, 4 |
| M6b só `tutorDesc` fixo | viva | morta | AC12 estágios 2, 3, 4 e AC13 |
| M6c só `signs` fixo | viva | morta | AC12 estágios 2, 3, 4 e AC13 |
| M6d só recomendações fixas | viva | morta | AC12 estágios 2, 3, 4 e AC13 |

**M7** (unitário, AC14): `upc` aceitando `'0'` em `iris-staging.ts` → morta pelo AC14b, AC14c e "decisão do dono" (já morria antes pelo teste "decisão do dono"); literal de `CASES` trocado (`creatininaMgDl: 1.4` → `1.5`) → morta (AC21); leitura opcional com a fórmula antiga `parseFloat(...) || undefined` em `upc` → morta (5 testes; antes também morria, por CLIN-007/CLIN-008/"decisão do dono"). M7 não era sobrevivente; o AC14 tira a fórmula do código do papel de oráculo.

### Gate (AC17), da raiz, no commit `b09bee1`

- `npm run lint`: verde (eslint sem saída de erro).
- `npm run typecheck`: verde (`tsc --noEmit` sem saída).
- `npm test`: 89 arquivos, **965 testes, 965 pass, 0 fail**, 0 skipped, 0 todo; "Piso de cobertura: OK." (12 testes novos nesta story; o `[ACHADO-2]` foi reescrito, não somado).
- E2E, em `web/`: `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build` e depois `PORT=3107 PLAYWRIGHT_USE_PRODUCTION_SERVER=1 NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npx playwright test tests/e2e/iris-unificada.spec.ts --project=chromium --trace off` → **14 passed** (9 existentes, inclusive o CLIN-007 sem alteração, + 5 novos). O servidor imprime `[WebServer] Error: NEXT_PUBLIC_SUPABASE_ANON_KEY is not configured` em requisições de servidor (chave de placeholder recusada); não afeta a página pública da IRIS e não derrubou nenhum caso.
- AC19: `git diff 11a2568 --name-only` sem `supabase/`, `.github/`, `tfg-calculator.ts`, `iris-staging.ts` nem `IRISStagingModel.tsx`; nenhum texto clínico alterado.

### Não feito / não conferido

- **AC18** (dono, A-09): prova com sessão e banco não executada; aberto.
- Sem Supabase local: Partes A e B provadas só por unidade com dublês; download real do arquivo e reenvio real do formulário após 503 não verificados (AC18).
- E2E só no Chromium local; Firefox/WebKit fora do grupo `public` (não rodados). Não rodado no CI.
- CodeRabbit não executado (só existe no WSL do dono).
- `npm run check:predeploy` não executado (fora do gate pedido).
- Não conferido se existe laudo `concluido` legítimo sem `resultado_ia` (D2): se existir, entra na contagem.
- `graphify update .` não executado.

## QA Results

**Gate:** CONCERNS, sem bloqueio · **Revisor:** Quinn (@qa) · **Data:** 2026-12-06 · **Delta:** `11a2568..3182fb4` · **Arquivo:** `docs/qa/gates/LAB-FIX-003-exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.yml`

- **ACs:** AC1 a AC17 e AC19 atendidos e conferidos no código e nos testes (rastreio em `ac_trace` no gate). AC18 é do dono (A-09), sem verificação.
- **Código de produção:** autorização e `clinic_id` não mudaram. O cliente de serviço só é criado depois de autorizar e depois da nova checagem do tutor nas duas rotas. Os logs novos levam só contagem e código. O 404 continua `{ error }` sem `ok`/`code`. `_parcial` aparece com qualquer um dos dois avisos. Os avisos vão juntos na mesma linha, truncamento primeiro. A contagem não depende do período (D2).
- **Gates reexecutados pelo @qa:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 965 testes, 965 pass, 0 fail, 0 skipped, piso OK. E2E `iris-unificada.spec.ts` no Chromium com build de produção: 14 passed, antes e depois das mutações (build refeita com o fonte restaurado).
- **Mutações refeitas pelo @qa** (todas desfeitas com `git checkout`, árvore limpa conferida): QA-A1 contagem removida (5 fail), QA-A2 aviso fora do arquivo (4 fail), QA-A3 período contado (2 fail), QA-A4 log com `petId` (5 fail), QA-B1 exames-manuais grava com erro do tutor (1 fail), QA-B2 results-local grava com erro do tutor (1 fail), QA-B3 results-local com 503 depois do storage (1 fail), QA-C1 texto do `sub` do estágio 2 trocado (E2E: 1 failed), QA-C2 M6a (E2E: 3 failed), QA-C3 M5 (E2E: 1 failed). Nenhuma sobreviveu.
- **Conferido:** o teste "CLIN-007: vírgula decimal..." não mudou (nenhuma linha removida do spec). Não há `skip`/`only`/`fixme` novo. Nenhum caminho proibido no diff (AC19).
- **Achados (nenhum bloqueia):**
  - REQ-LF3-01 (low): se o período pedido não tem laudo legível e há um laudo ilegível, o 404 põe a culpa só no ilegível. Reproduzido pelo @qa. Cumpre o AC5 ao pé da letra.
  - TEST-LF3-02 (low): a convivência de `X-Export-Skipped` com `X-RateLimit-Policy` foi conferida só pela leitura do código, sem teste.
  - REQ-001-UI (low, accepted): o aviso na tela foi para o backlog (B-15), pela decisão D1.
- **Achados de origem:** REQ-001 fechado no gate da ITER-004, com o aviso no arquivo (D1 do @po; o aviso na tela vai para o B-15). REQ-002 fechado no gate da ITER-004 (exames-manuais e results-local). TEST-005 fechado no gate da ITER-005. Cada um tem um bloco `closed_2026_12_06`.
- **Status:** `[AUTO-DECISION]` CONCERNS permite InReview → Done. O @qa não mudou a linha de Status porque o pedido limitou a edição da story a esta seção e ao Change Log (motivo: a instrução explícita é mais restrita que a regra geral). O orquestrador muda para Done depois de conferir o CI de `3182fb4`.
- **Não executado:** AC18 (sessão e banco), CI da branch, Firefox/WebKit, CodeRabbit (só no WSL do dono), diagnóstico SYNAPSE e checklist-runner. O @qa não refez as demais mutações R e M; a amostra refeita bate com a tabela do @dev.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir de REQ-001, REQ-002 (ITER-004) e TEST-005 (ITER-005), item B-05 do plano. Status: Draft. Decisões D1 a D7 para o @po | @sm (River) |
| 2026-12-06 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Decisões D1 a D9 do @po (por delegação do dono, reversíveis): aviso no arquivo, tela vira backlog; contagem inclui `resultado_ia` ausente e independe do período; 404 com mensagem nova em singular e plural (`exportSkippedEmptyMessage`); falhar fechado com mensagem acentuada; texto final do aviso ("pelo sistema"); E2E público + unitário literal; `results-local` incluída na Parte B (AC8b, mesmo defeito do REQ-002, achado na validação); literais clínicos como trava. AC6(d) e (f) reforçados, AC7 esclarecido (testa os geradores, não a rota), AC11 com o que já existe, AC12 com ausência sensível a maiúsculas, mutações R15 a R18, riscos de cota e de seletor, caminho de `reviewed-result.ts` corrigido; três linhas de backlog propostas | @po (Pax) |
| 2026-12-06 | 0.3.0 | Development started (YOLO mode) — Status: Ready → InProgress | @dev (Dex) |
| 2026-12-06 | 0.4.0 | Partes A, B e C implementadas com TDD (commits `ceca5a0`, `e1e1e31`, `b09bee1`); AC1 a AC17 e AC19 marcados com evidência no Dev Agent Record; prova por mutação: R1 a R18 (30 variantes) mortas, M5 a M6d mortas pelo spec novo (8 vivas antes, M5d já morta), M7 morta; gate: lint e typecheck verdes, `npm test` 965/965, piso OK; E2E `iris-unificada.spec.ts` 14 passed no Chromium (build de produção). AC18 aberto (dono, A-09). Status: InProgress → InReview | @dev (Dex) |
| 2026-12-06 | 0.5.0 | QA gate CONCERNS, sem bloqueio (`docs/qa/gates/LAB-FIX-003-...yml`). Gates reexecutados: lint e typecheck verdes; test 965/965 com piso; E2E 14/14. 10 mutações refeitas pelo @qa, todas mortas. Achados low: REQ-LF3-01, TEST-LF3-02, REQ-001-UI (accepted). REQ-001 (aviso no arquivo, D1), REQ-002 e TEST-005 fechados nos gates da ITER-004 e da ITER-005. Linha de Status não alterada por instrução do orquestrador: o gate permite Done | @qa (Quinn) |
| 2026-12-06 | 0.6.0 | Mesclada pelo PR #43 (`48db8b5`). CI do PR no commit `3506657`: 12 checks success, 1 skipped, na primeira tentativa; nos jobs "E2E Public" e nos três "E2E Smoke" nenhum teste instável nem repetido. Vercel no commit do merge: *Deployment has completed*. Status: InReview → Done (gate CONCERNS sem bloqueio). AC18 segue pendente do dono (A-09) | orquestrador |
