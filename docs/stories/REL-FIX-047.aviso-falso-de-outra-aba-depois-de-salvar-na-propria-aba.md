# REL-FIX-047 — Planilha pública: salvar na própria aba não pode mostrar "Dados atualizados em outra aba"

**Status:** Done (2026-12-08; mesclada pelo PR #117, merge `adfaf79`; gate do `@qa` CONCERNS; CI do PR: run `48037456070` (`pull_request`, cabeça `6b86faa`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2169 testes, `src/lib/**` 94.99%, 94.39% e 94.98% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 208 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de comportamento visível (SDC) · **Data:** 2026-12-08
**Origem:** item **B-50** de `docs/plano-conclusao-2026-12.md:110` (achado do `@qa` na B-23, relatório da B-23, seção 4; o relatório não está em `docs/` e não foi lido: a base da story é a linha B-50, o gate `docs/qa/gates/REL-FIX-015-dialogo-de-cadastro-da-planilha-publica-fica-preso-quando-a-releitura-e-ultrapassada.yml` e a execução desta story). Opcional, decisão do `@po` (D3): o resíduo **TEST-RF15-02** do mesmo gate (`:379-398`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,25 d; o `@sm` propôs 0,5 d (0,6 d com o TEST-RF15-02); **decidido 0,6 d** (D3 "sim"; ver "Decisões do `@po`").
**Dependência:** `REL-FIX-015` (B-23, Done, `9567778`, mesmo arquivo `FreeLabApp.tsx`). Árvore do levantamento: `main` em `6e867d3`, worktree `wt-b50`, branch `local/b50`. **Nota do `@po`:** o `main` remoto está em `47b1831`; entre `6e867d3` e `47b1831` nenhum arquivo desta story mudou (`web/src/lib/lab-free`, `web/src/components/ferramentas/lab-free`, `tools-functional.spec.ts`, `lab-free-cache-entre-abas.test.ts`; a linha B-50 do plano continua igual, em `:110`). O `@dev` rebaseia sobre `origin/main` e usa como base a contagem de `npm test` da cabeça rebaseada.
**Numeração:** `REL-FIX-047` indicada pelo orquestrador. Linha nova no plano: **nenhuma** (D5 do `@po`: a B-102 não é aberta). A B-50 muda de texto (ver "Texto proposto para o plano").
**Sem banco, sem migration, sem rota, sem dado novo.** Muda comportamento visível da planilha pública `/ferramentas/planilha-laboratorial`: um aviso que aparece por engano deixa de aparecer. O texto do aviso e o aviso real entre abas **não mudam**.
**Como foi conferido:** leitura e **execução** em cópias `git archive HEAD` de `6e867d3` fora da árvore (`web/node_modules` por hardlink; Chrome estável com Playwright 1.61, servidor de desenvolvimento do Next 16; evidências no rascunho `sm-b50/` da sessão, não versionado): sonda E2E com 12 casos por 20 repetições na árvore de hoje, mais dois desenhos prototipados em cópias separadas (A, a direção da linha; B, a recomendada) rodados com as mesmas sondas.

## Problema

### Em linguagem simples

A planilha gratuita guarda os dados no navegador. Se o veterinário abre a planilha em duas abas e muda os dados em uma, a outra, ao voltar para ela, se atualiza sozinha e mostra um aviso azul: "Dados atualizados em outra aba. Esta tela foi recarregada às 14:32." Isso é útil e é para continuar.

O defeito é que o mesmo aviso aparece **depois de salvar na própria aba**, sem nenhuma outra aba envolvida: cadastrar um paciente, salvar um exame, excluir um paciente ou excluir um exame. Acontece quando, nos poucos milissegundos entre gravar e a tela se atualizar, o navegador avisa que a janela ganhou foco, ficou visível ou que o armazenamento mudou. A planilha então lê a gravação que ela mesma acabou de fazer e conclui "outra aba mexeu". O aviso fica na tela, **não some** até recarregar (não há como fechar), e diz uma coisa falsa a quem trabalha com dados clínicos: quem lê pode achar que um colega ou outra janela alterou o cadastro e desconfiar do que acabou de salvar. Nada se perde nem duplica: é só um aviso falso.

Na prática é raro (janela de poucos milissegundos, medida abaixo), mas, quando coincide, é certo e permanente na sessão.

### No código (conferido nesta árvore, `main` em `6e867d3`)

`web/src/components/ferramentas/lab-free/FreeLabApp.tsx`:

- `:59` `appliedStorageTokenRef`: o último `storageToken` aplicado à tela. `:66-107` `readAndApplySnapshot`: `:68` lê o armazenamento; `:70-71` `changedSinceLastRead = appliedStorageTokenRef.current !== '' && appliedStorageTokenRef.current !== snapshot.storageToken`; `:72` guarda o token novo; `:92-99` com `source === 'remote' && changedSinceLastRead` mostra o aviso (`setSyncNotice`, `role="status"`, `:214-222`). `setSyncNotice` só é chamado em `:94`: **nenhum caminho limpa o aviso** (`:55`, `:94`, `:214`).
- `:109-116` `refreshPatients(source = 'local')`: `'remote'` é passado só pelos três ouvintes de `:127-153` (`storage` em `:129-139`, `focus` em `:140`, `visibilitychange` em `:141-143`). As releituras dos formulários e das listas são `'local'` e nunca avisam.
- `:165-175` `handleSavePatient` chama `refreshPatients()` (`'local'`) **depois** de `savePatient` resolver. Em `:70-72` o token só é atualizado quando alguma releitura **aplica**.

`web/src/lib/lab-free/storage.ts`:

- `:426-480` `commitState`: grava com `localStorage.setItem` (`:452`), confere (`:456-465`), `await publishCommitMarker` (`:465`, trava assíncrona), e só então devolve o `FreeLabSnapshot` com `storageToken: v2:<documentId>:<revision>` (`:468-473`; as outras origens do token: `:369` legado `v1:`, `:384` lido do armazenamento). O token é **igual** para quem lê depois da gravação e para o snapshot devolvido por `savePatient`/`saveExam`/`deletePatient`/`deleteExam`.
- Os formulários **descartam** o snapshot devolvido: `FreePatientForm.tsx:108-109` (`await savePatient(patient, revision)` e `await onSave(patient)`), `FreeExamForm.tsx:168-169` (`await saveExam(...)`, `await onSaved()`), `FreePatientList.tsx:91-92` (`await deletePatient(...)`, `await onRefresh()`), `FreeEvolutionTable.tsx:74-75` (`await deleteExam(...)`, `await onExamsChange()`); `FreeDashboard.tsx:248-250` liga `onSaved` a `refreshExams()` (`:60-62`), que é o `refreshPatients` do app.

**Como o aviso falso nasce (duas janelas, as duas medidas).** O token anterior à gravação continua em `appliedStorageTokenRef` até alguma releitura aplicar. Se um `focus`, `visibilitychange` ou `storage` dispara releitura `'remote'`:

1. **Janela 1, antes de a gravação resolver** (entre o `setItem` de `storage.ts:452` e o retorno de `savePatient`, enquanto `publishCommitMarker` espera a trava): a releitura do gatilho lê o token novo e **aplica**, porque a releitura do salvamento (`'local'`) ainda nem começou, então a do gatilho não é ultrapassada. Aviso falso.
2. **Janela 2, depois de a gravação resolver e antes de a releitura do salvamento aplicar** (a da `REL-FIX-015`): a releitura do gatilho é a mais nova, ultrapassa a do salvamento, aplica como `'remote'`, vê token novo contra token antigo e avisa.

Nos dois casos o token que a releitura vê é o da gravação **da própria aba**.

### Estado de hoje, medido

**Método.** Cópia de `6e867d3` (sem nenhuma edição de `web/src`); `web/tests/e2e/sm-b50-probe.spec.ts` (fora da árvore) abre a planilha em contexto novo (armazenamento limpo, consentimento de cookies gravado), cadastra um paciente fictício ("Pet Sonda") e, com um gancho em `Storage.prototype.setItem` armado só para a gravação do estado v2, dispara o gatilho logo depois do `setItem`; conta quantas vezes o `role="status"` com "Dados atualizados em outra aba" aparece em 300 ms. 20 repetições por linha, servidor de desenvolvimento, Chrome estável.

| Gatilho depois do `setItem` | Aviso falso (cadastro de paciente) |
|---|---|
| nenhum (controle) | **0/20** |
| `focus` em microtarefa | **20/20** |
| `focus` em `setTimeout(0)` | **20/20** |
| `visibilitychange` em microtarefa | **20/20** |
| `storage` sintético em microtarefa (`dispatchEvent` do próprio teste) | **20/20** |
| `focus` a +2 ms | **15/20** |
| `focus` a +4 ms | **2/20** |
| `focus` a +8 ms | **0/20** |
| `focus` a +12 ms | **1/20** |
| `focus` a +16 ms | **0/20** |
| `focus` a +24 ms | **0/20** |

Leitura: a janela é de **cerca de 4 ms depois do `setItem`** neste ambiente (a linha B-50 mediu 12/60 para 0 a 16 ms; o resultado é compatível). Fora dela, 0. O `storage` só é disparável pelo teste: o navegador **não entrega `storage` à aba que gravou**; em uso real a releitura por `storage` só acontece quando **outra aba** grava, e aí o aviso é verdadeiro. Os gatilhos reais de uso humano são `focus` e `visibilitychange`.

**Outros caminhos, mesmo gancho, `focus` em microtarefa, 10 repetições:** salvar exame **10/10**; excluir paciente **10/10**; excluir exame **10/10**. Ou seja, o defeito **não é só do cadastro**: toda gravação da planilha tem a janela (ver "Divergências").

**Janela 2, por retenção (`REL-FIX-015`).** Gancho de `SubtleCrypto.prototype.digest` da própria `tools-functional.spec.ts` (retenção por sinal da `REL-FIX-015`), roteiro do AC2 a AC5 daquela story mais a contagem do aviso, em cópia sem edição de `web/src`: **4/4 vermelhos** (paciente com `focus`, `storage` e `visibilitychange`; exame com `focus`): o aviso aparece nos quatro, sem depender de tempo.

**Ruído do ambiente.** As linhas `+2 ms` e `+4 ms` dependem da carga da máquina: uma segunda rodada isolada deu **3/20** e **3/20** (a primeira, 15/20 e 2/20); a janela é de **2 a 4 ms**. Só as linhas em microtarefa e `setTimeout(0)` e a retenção são determinísticas, e são elas que as ACs usam.

**Aviso real entre abas.** Duas abas no mesmo contexto; a aba B cadastra um paciente; a aba A, que não fez nada, mostra "Dados atualizados em outra aba. Esta tela foi recarregada às 03:48." e a aba B, que gravou, **não** mostra. É o comportamento a preservar. **Nenhum teste do repositório afirma esse aviso hoje**: `rg "recarregada|Dados atualizados em outra aba" web/tests` não acha nada, e o comentário de `tools-functional.spec.ts:336` diz que os casos da `REL-FIX-015` "não afirmam nada sobre o aviso (B-50, AC9)". Hoje alguém poderia apagar o aviso inteiro e nenhum teste cairia.

### Divergências entre a linha B-50 do plano e o código desta árvore

1. **Escopo.** A linha fala só de salvar. Medido: salvar exame, excluir paciente e excluir exame têm o mesmo defeito (10/10 cada). A story cobre as quatro gravações (D1 permite o `@po` reduzir).
2. **A direção sugerida na linha não fecha o defeito.** "O formulário passa o snapshot da gravação ao app e `appliedStorageTokenRef` é atualizado antes da releitura" só age **depois de `savePatient` resolver**, ou seja, cobre a janela 2 e **não a janela 1** (o token novo ainda não chegou ao app quando a releitura do gatilho aplica). Prototipada (desenho A, abaixo): **janela 1 continua 20/20** com aviso falso (microtarefa, `setTimeout(0)`, `visibilitychange` e `storage` sintético, só no cadastro de paciente, que foi o que se prototipou); a janela 2 fecha (retenção: 3/3 verdes no paciente; o exame, não prototipado, segue vermelho). O desenho A precisaria mudar `onSave`/`onSaved`/`onRefresh`/`onExamsChange` e quatro componentes e ainda deixaria a janela 1.
3. **"Entre o `setItem` e a aplicação da releitura do salvamento"**: o intervalo real começa no `setItem` de `storage.ts:452`, antes de `savePatient` resolver (janela 1), e não só depois.
4. **Número de linhas:** `:70-72` e `:92-98` da linha B-50 batem com a árvore (`:70-72` e `:92-99`).
5. **`storage` como gatilho:** a linha o lista; em uso real ele não nasce na aba que gravou (ver acima). Para a reprodução, só sintético.
6. **O aviso nunca some** (`:55`, `:94`, `:214`): não é o defeito da B-50, mas amplia o efeito (o falso fica até recarregar). Fora de escopo, sem linha nova (D5 do `@po`).
7. **O relatório do `@qa` da B-23 (seção 4) não está em `docs/`**: não foi lido. O texto da linha e do gate da `REL-FIX-015` foram a fonte.

## Valor

O aviso passa a ser **verdadeiro**: aparece quando outra aba mudou os dados e nunca depois de uma gravação feita nesta aba. Quem usa a planilha para dados clínicos deixa de ver uma mensagem que contradiz o que acabou de fazer. Fecha a B-50 e a última parte visível da `REL-FIX-015`.

## Comportamento esperado

1. Salvar paciente, salvar exame, excluir paciente e excluir exame na própria aba **nunca** mostram "Dados atualizados em outra aba", com ou sem `focus`, `visibilitychange` ou `storage` na janela entre gravar e aplicar.
2. Quando **outra aba** grava, a aba que não gravou continua mostrando o aviso, com o mesmo texto e o mesmo `role="status"`; a aba que gravou não mostra.
3. Nada mais muda: diálogos que fecham (`REL-FIX-015`), tela bloqueante, "Tentar carregar novamente", `CONFLICT`, `revision`.

**Texto visível:** nenhum texto muda. O aviso continua exatamente `Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM.` (e a variante do paciente excluído, `FreeLabApp.tsx:96`). Se o `@po` quiser outro texto, é decisão separada (D4). **Conferência em navegador:** o `@qa` roda os casos novos no Chromium do CI; a conferência em produção (Vercel) é só abrir duas abas e ver o aviso uma vez (ver "Não conferido").

## Desenho

### Desenho recomendado (B): a própria aba registra o token de cada gravação sua, no instante da gravação

Em `web/src/lib/lab-free/storage.ts`, em `commitState`, logo depois de confirmar que o valor lido é o gravado (`:456-463`) e **antes** de `await publishCommitMarker` (`:465`), registrar o token `v2:<documentId>:<revision>` num conjunto em memória do módulo (por aba, perdido ao recarregar), e exportar uma função de consulta (nome sugerido: `isOwnFreeLabWriteToken(token: string): boolean`). Em `FreeLabApp.tsx:70-71` acrescentar `&& !isOwnFreeLabWriteToken(snapshot.storageToken)` ao `changedSinceLastRead`.

- **Onde o token passa a ser conhecido:** no módulo que grava, no mesmo trecho síncrono do `setItem`, antes de qualquer `await`. Qualquer releitura que **aplique** depois dele já encontra o token registrado, nas duas janelas.
- **Assinaturas:** `onSave`, `onSaved`, `onRefresh`, `onExamsChange` **não mudam**. Nenhum formulário, lista ou dashboard muda. Efeito em quem mais chama: nenhum (quatro gravações cobertas por um ponto só, `commitState`).
- **Por que não esconde aviso verdadeiro:** uma gravação própria só é aceita se a revisão esperada (a da tela) for a do armazenamento (`assertExpectedRevision`, `CONFLICT` se não); logo, quando a aba grava a revisão N+1, **ninguém** gravou entre a tela e ela. Uma gravação de outra aba depois da nossa gera N+2, que **não** está no conjunto, e o aviso aparece.
- **Cross-tab real, como provar:** E2E de duas abas no mesmo contexto (`storage` e `focus` verdadeiros do navegador) e teste unitário com duas instâncias do módulo e `FakeTab`s, no padrão de `web/tests/unit/lab-free-cache-entre-abas.test.ts`: o token da gravação da aba A é próprio em A e **não** é próprio em B.
- **Piso de cobertura:** `storage.ts` está em `src/lib/**` (piso 93/92/92 de `web/tests/coverage-floor.json`); o código novo (registro e consulta, ~8 linhas) é coberto pelo teste unitário novo, então o piso não cai. `FreeLabApp.tsx` fica fora do piso (`src/components`).
- **Medido (cópia B, só as ~10 linhas acima):** microtarefa, `setTimeout(0)`, `visibilitychange` e `storage` sintético **0/20** cada (hoje 20/20); `focus` a +2 ms e +4 ms **0/20** (hoje 3/20 em rodada isolada); salvar exame, excluir paciente e excluir exame **0/20** cada (hoje 10/10); controle 0/20; retenção (janela 2) **4/4 verdes** (hoje 4/4 vermelhos); aviso real entre duas abas **continua aparecendo** em A, com o mesmo texto, e a aba B não mostra. Variante com o registro **depois** de `await publishCommitMarker` (M2): microtarefa 10/10 e `setTimeout(0)` 10/10 com aviso falso, ou seja, o registro tardio perde a janela 1.

### Alternativas avaliadas

| | Ideia | Resultado |
|---|---|---|
| **A** (a direção da linha) | `savePatient` já devolve o snapshot; o formulário passa `snapshot.storageToken` a `onSave` e `handleSavePatient` grava o token em `appliedStorageTokenRef` antes de `refreshPatients()`. Mudaria `onSave`/`onSaved`/`onRefresh` e quatro componentes. | Medida: janela 1 **20/20** com aviso falso nos quatro gatilhos (não fecha o defeito); janela 2 fecha só no paciente. Mais invasiva (cinco assinaturas e quatro componentes para cobrir as quatro gravações). Descartada como solução única. |
| **C** | Silenciar o aviso `'remote'` enquanto houver gravação própria em andamento (um flag). | Não medido. Esconde também o aviso verdadeiro de outra aba que grava na mesma janela, o que o critério da linha proíbe. Descartada por leitura. |
| **D** | Mostrar o aviso só para o evento `storage` (que o navegador nunca entrega à aba que gravou) e reler em silêncio por `focus`/`visibilitychange`. | Não medido. Tira o aviso de quem volta a uma aba que ficou congelada ou em segundo plano e não recebeu `storage` (comportamento de navegador não conferido aqui). Muda o produto, não só o defeito. Descartada. |

### Limites declarados

- O registro vale por **aba e por carga da página**: depois de recarregar, o conjunto começa vazio (não há aviso na primeira leitura de qualquer jeito: `appliedStorageTokenRef` começa em `''`, `:70`).
- Uma aba **antiga** (sem esta correção) em uso ao mesmo tempo continua com o defeito dela; não há como o código novo corrigir outra aba.
- Se `OUTCOME_UNKNOWN` (`:455-465`: a gravação não pôde ser confirmada), o token **não** é registrado (só depois da confirmação), e a tela bloqueante já assume.
- O conjunto é limitado a **64 tokens, o mais antigo sai primeiro** (D2 do `@po`, afirmado no AC6). Uma releitura que **aplique** um token próprio já esquecido voltaria a avisar; com 64 gravações de folga e a ultrapassagem de `refreshRequestRef` isso não é alcançável em uso, e fica declarado.
- O aviso verdadeiro continua dependendo de o navegador entregar `storage`/`focus`/`visibilitychange`: não se muda.
- **(`@po`) Revisão anterior restaurada por fora.** O token é `v2:<documentId>:<revision>` e não olha o conteúdo. Se o armazenamento voltar a uma revisão anterior do **mesmo** documento (caso previsto em `lab-free-cache-entre-abas.test.ts`, "dados trocados por uma revisão anterior do mesmo documento") e outra aba gravar de novo uma revisão que esta aba já gravou, o token coincide com um próprio e esta aba não avisa. É o mesmo ponto cego que o token já tem hoje (duas gravações diferentes com o mesmo token não avisam nem sem esta story); declarado, sem teste.

## Critérios de Aceitação

Regra comum: `@dev` não edita nenhum dos 10 casos da `REL-FIX-015` nem os testes de `lab-free-cache-entre-abas.test.ts`; os casos novos entram como bloco novo (`REL-FIX-047 ...`) e reaproveitam `installRereadHold`, `fireTrigger`, `fillSondaPatient`, `fillUreiaExam`, `createFreePatient` de `tools-functional.spec.ts` e `a11y-scenarios.ts`. Dados fictícios.

1. **AC1 (janela 1, paciente; vermelho hoje):** gancho em `Storage.prototype.setItem`, armado só para a gravação da chave v2 do botão "Salvar Paciente", dispara em microtarefa `focus`; e, em casos separados, `focus` em `setTimeout(0)`, `visibilitychange` e `storage` sintético. Nos quatro, depois de o diálogo fechar e o dashboard do paciente abrir, `getByRole('status').filter({ hasText: 'Dados atualizados em outra aba' })` tem **contagem 0**. Hoje cada um dá aviso (20/20).
2. **AC2 (janela 2, retenção da `REL-FIX-015`; vermelho hoje):** (as asserções de contagem 0 dos AC1 a AC3 vêm depois do estado final, diálogo fechado e dashboard ou lista visível, sem `waitForTimeout` fixo; o aviso é definido na mesma aplicação que abre o dashboard, `FreeLabApp.tsx:74-99`. Conferido pelo `@po`: a contagem imediata e a contagem 300 ms depois deram o mesmo número em todos os 90 ensaios da janela 1 na árvore de hoje, e a asserção imediata da retenção cai 4/4 hoje.) com `armOnCommit`, `expectHeld(2)`, `fireTrigger` e `releaseAll` (o roteiro do AC2 a AC4 da `REL-FIX-015`), mesma asserção de contagem 0, para `focus`, `storage` e `visibilitychange`, paciente e exame (`focus`). Hoje **4/4 vermelhos** (cópia sem correção); verdes com o desenho B.
3. **AC3 (as outras gravações):** o gancho do AC1 (`focus` em microtarefa) com **salvar exame**, **excluir paciente** (lista, confirmar "Excluir") e **excluir exame** (tabela, confirmar "Excluir"): contagem 0 do aviso. Hoje 10/10 cada com aviso falso.
4. **AC4 (aviso real entre abas, cross-tab verdadeiro; dois casos, ajustado pelo `@po`):** duas páginas do mesmo contexto do Playwright, sem `dispatchEvent` do teste (o evento é o do navegador). **(a)** A só abre a planilha; B cadastra um paciente. **(b)** A **cadastra antes** um paciente e volta para a lista (A passa a ter um token próprio do mesmo documento, revisão 1); B, aberta depois disso, cadastra outro (revisão 2). Nos dois, a página A mostra `Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM.` em `role="status"` (casar com `/Dados atualizados em outra aba\. Esta tela foi recarregada às \d{2}:\d{2}\./`) e lista o paciente de B, e a página B tem contagem 0. Verdes hoje e depois (é o que impede a "cura" que apaga o aviso). O caso (b) é o único E2E que pega um registro que aceita outra revisão do mesmo documento (Mc1): medido pelo `@po`, o (a) passa 3/3 com o Mc1 e o (b) cai 3/3.
5. **AC5 (misto, aba própria e outra aba na mesma releitura):** teste unitário com duas instâncias do módulo (`loadTabModule`), duas `FakeTab` e um `FakeLockManager`: A grava a revisão 1 (token próprio em A); B, com a cópia em dia, grava a revisão 2; A recebe a entrega (`deliver()`) e lê: o token lido é o de B e **não** é próprio em A (`isOwnFreeLabWriteToken === false`); o token de A é próprio em A e **não** em B; o de B é próprio em B.
6. **AC6 (registro, teste unitário em `web/tests/unit`; detalhado pelo `@po`):** (i) depois de `savePatient`, `saveExam`, `deleteExam` e `deletePatient` que gravam, `isOwnFreeLabWriteToken(snapshot.storageToken)` é `true` e o token é o do armazenamento; a leitura inicial, sem gravação, é `false`; o token da revisão seguinte e o de outro documento são `false`. (ii) **Exclusão que não grava** (`deletePatient` e `deleteExam` de id inexistente, `snapshotFromState` sem `commitState`) feita **numa instância do módulo que não gravou a revisão atual** (gravada por outra instância): o token devolvido **não** é próprio nela. Na mesma aba que gravou, o token já seria próprio e o teste não distinguiria o M6. (iii) `setItem` que lança (`WRITE_FAILED`) não registra o token da revisão seguinte; `OUTCOME_UNKNOWN` com o valor **de fato gravado** (pré-condição afirmada: o armazenamento tem o token da revisão seguinte) e a conferência lendo outro valor também não registra. (iv) **Limite (D2):** 65 gravações próprias seguidas: o token da 1ª é `false`; o da 2ª e o da 65ª, `true`.
7. **AC7 (token registrado antes do primeiro `await`):** teste unitário em que `publishCommitMarker` fica pendente: o `FakeLockManager` concede o lock exclusivo da mutação e **nunca** concede o pedido `shared` do marcador. Com a gravação já no armazenamento e a promessa de `savePatient` ainda pendente (pré-condição afirmada), `isOwnFreeLabWriteToken` do token gravado já é `true`. É o teste que mata o registro tardio (M2) sem depender de corrida; o AC1 também o mata no navegador (medido 10/10).
8. **AC8 (assinaturas e arquivos):** `git diff --stat` do `@dev` mostra só `web/src/lib/lab-free/storage.ts` (+ ~10 linhas), `FreeLabApp.tsx` (+2 linhas e um `import`), os testes novos e esta story; `onSave`, `onSaved`, `onRefresh`, `onExamsChange` e as props de `FreePatientForm`, `FreeExamForm`, `FreeDashboard`, `FreePatientList`, `FreeEvolutionTable` ficam **idênticas**.
9. **AC9 (nada existente quebra, sem edição):** os 10 casos da `REL-FIX-015` e o teste das duas abas de `cross-browser-smoke.spec.ts` verdes e inalterados; `lab-free-cache-entre-abas.test.ts` verde, **nenhum teste nem auxiliar existente editado** (os testes novos do AC5 ao AC7 entram no fim desse arquivo, bloco `REL-FIX-047`, reaproveitando `FakeTab`, `BrowserStorage`, `FakeLockManager`, `installTab`, `saveGlobals` e `loadTabModule`; `git diff -U0` do arquivo só com linhas acrescentadas); texto do aviso e `role="status"` iguais (`FreeLabApp.tsx:92-99` e `:214-222` só ganham a condição).
10. **AC10 (TEST-RF15-02; D3 do `@po`: "sim"):** caso novo no mesmo bloco: o roteiro do AC16 da `REL-FIX-015` com `failNewest(4)` no lugar de `failNewest(2)` (as quatro leituras rejeitam), depois de "Tentar carregar novamente" o teste afirma a **lista** com "Abrir paciente Pet Sonda" e **nenhum** dashboard do paciente, 1 registro depois de recarregar, sem erro de console. Verde em `HEAD`; vermelho contra a mutação Q7 (o retorno de ultrapassada do `catch` de `readAndApplySnapshot` devolve `true`). Medido em cópia: o caso passa em `HEAD` (1/1) e cai contra a Q7 (3/3, na asserção "Abrir paciente Pet Sonda" visível, porque o dashboard abre no lugar da lista). Conferido pelo `@po` com caso próprio (lista visível e nenhum título "Pet Sonda" de dashboard): `HEAD` 3/3 verde, Q7 3/3 vermelho na mesma asserção.
11. **AC11 (vermelho antes, verde depois, e repetição):** AC1 a AC3 vermelhos contra a árvore de hoje (`web/src` do `main`) e verdes com a correção; verdes **20/20** com 1 worker e com 2 workers (`--repeat-each=20 --retries=0`); controle sem gatilho verde nos dois lados.
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, "Piso de cobertura: OK." na saída, contagem de `npm test` igual à da base da cabeça rebaseada mais os testes novos; "E2E Public" com os casos novos executados (não pulados); `git status --porcelain` limpo. `npm run check:predeploy` recomendado.
13. **AC13 (PII e invisíveis):** nenhum `console.*`, log ou texto novo; nomes fictícios; nenhum caractere invisível literal nos arquivos tocados (`rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'`).
14. **AC14 (CI do PR):** CI do PR verde na primeira tentativa nos testes que o PR toca (regra da COND-RF15-01 da `REL-FIX-015`): "E2E Public" sem repetição dos casos novos; teste das duas abas no Firefox registrado na B-26 se repetir.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Aplicados **um por vez** à cópia `git archive HEAD` com a correção (fora da árvore), cada um tem de deixar vermelho o teste indicado.

| Id | Mutação | Quem mata |
|---|---|---|
| M1 | tirar `&& !isOwnFreeLabWriteToken(...)` de `FreeLabApp.tsx:70-71` (volta o defeito) | AC1, AC2, AC3 |
| M2 | registrar o token **depois** de `await publishCommitMarker` (registro tardio, equivale à direção A) | AC1 (microtarefa, `setTimeout(0)`), AC7 ; medido: 10/10 e 10/10 com aviso falso |
| M3 | `isOwnFreeLabWriteToken` sempre `true` (apaga o aviso de qualquer jeito) | AC4, AC5, AC6 |
| M4 | `changedSinceLastRead` sempre `false` ou `setSyncNotice` removido | AC4 |
| M5 | registrar o token **antes** do `setItem` (registra também em `WRITE_FAILED`) | AC6 (iii) |
| M5b | registrar entre o `setItem` e a conferência (registra também em `OUTCOME_UNKNOWN`) | AC6 (iii), com a pré-condição do valor gravado |
| M6 | registrar o token também na exclusão que não grava (`snapshotFromState`) | AC6 (ii), AC5 |
| M7 | registrar `revision - 1` ou `revision + 1` em vez de `revision` | AC1 a AC3 e AC6 |
| M8 | registrar só em `savePatient` (esquecer `saveExam`, `deletePatient`, `deleteExam`) | AC3 e AC6 |
| M9 | a aba B passa a consultar o conjunto de A (módulo compartilhado em vez de por aba) | AC5, AC6 (ii) |
| Mc1 | (`@po`) `isOwnFreeLabWriteToken` aceita qualquer revisão do mesmo documento (aceita o token de outra aba) | AC4 (b), AC5, AC6 |
| Mc2 | (`@po`) registrar o token de toda leitura (`getFreeLabSnapshot`), inclusive a gravação de outra aba | AC4 (a) e (b), AC5, AC6 |
| Md | (`@po`) conjunto nunca consultado (a consulta olha outro conjunto, sempre vazio) | AC1 a AC3, AC6, AC7 |
| Me1 | (`@po`) no limite, descartar o token recém-registrado em vez do mais antigo | AC6 (iv) |
| Me2 | (`@po`) no limite, esvaziar o conjunto | AC6 (iv) |
| Me3 | (`@po`) sem limite | AC6 (iv) |
| Me4 | (`@po`) limite com `>=` (guarda 63) | AC6 (iv), pela 2ª gravação |
| Q7 | (D3 "sim") o retorno de ultrapassada do `catch` de `readAndApplySnapshot` devolve `true` | AC10 |

Equivalentes declarados: trocar o `Set` por lista ou `Map` com a mesma ordem de saída. O limite é **64** por decisão (D2) e o AC6 (iv) o afirma; 32 ou 128 deixam de ser equivalentes (o Me4 mostra que o teste distingue). Medição do `@po` em protótipo, por mutante: ver "Validação do `@po`".

## Tarefas

TDD, nesta ordem:

- [x] 1. Escrever o gancho de `setItem` e os casos AC1 a AC3 em `tools-functional.spec.ts` (bloco `REL-FIX-047`); rodar contra `HEAD` e **guardar o vermelho** (contagem do aviso 1, não 0), com o controle sem gatilho verde.
- [x] 2. Escrever o AC4 (duas abas, aviso verdadeiro) e rodar contra `HEAD`: **verde** (é a rede que o desenho precisa não romper).
- [x] 3. Testes unitários AC5 a AC7 no **fim** de `web/tests/unit/lab-free-cache-entre-abas.test.ts` (bloco `REL-FIX-047`, sem editar teste nem auxiliar existente; decisão do `@po`, AC9); vermelhos porque a função ainda não existe.
- [x] 4. Implementar `storage.ts` (registro depois da conferência, antes do primeiro `await`; consulta exportada) e `FreeLabApp.tsx` (condição de `:70-71` e `import`). Nada nos formulários.
- [x] 5. Verde: AC1 a AC7 e AC9; `--repeat-each=20 --retries=0` com 1 e com 2 workers (AC11).
- [x] 6. Mutantes M1 a M9, M5b, Mc1, Mc2, Md e Me1 a Me4 em cópia, um por vez; registrar quem mata cada um; qualquer sobrevivente vira teste ou fica declarado.
- [x] 7. AC10 e a mutação Q7 (D3 "sim").
- [x] 8. Gate da raiz (AC12), caracteres invisíveis (AC13), File List e Change Log.

## Riscos

- **Esconder aviso verdadeiro.** Mitigado pelo argumento da revisão esperada (só se registra o que a própria aba gravou em cima do que ela mostrava) e pelo AC4/AC5. Risco residual: um erro futuro em `assertExpectedRevision` quebraria também esta garantia. (`@po`) Uma consulta "mais esperta" que compare só o documento (Mc1) passa no AC4 do `@sm` e só cai no AC4 (b) e no AC5; por isso os dois são obrigatórios. Revisão anterior restaurada por fora: limite declarado.
- **Registro depois do primeiro `await`** parece correto e não é (janela 1, medido 20/20 com a direção A). O AC7 e o M2 prendem isso.
- **Teste instável por tempo.** O gancho do AC1 dispara por microtarefa/`setTimeout(0)` depois do `setItem`, sem esperar por relógio; o AC2 usa a retenção por sinal da `REL-FIX-015`. Nenhum caso depende de "a janela de 4 ms": ele a força.
- **Direção A e parâmetro extra.** `refreshPatients(source)` já tem um parâmetro e é passado como `onRefresh`/`onExamsChange` (`FreeLabApp.tsx:231`, `:243`, `:254`); um segundo parâmetro de token em quatro componentes é o tipo de mudança que o desenho B evita.
- **Firefox/WebKit** não rodam o bloco `tools-functional` (só Chromium); o comportamento `storage`/`focus` verdadeiro dos outros navegadores não é conferido (ver "Não conferido").

## Fora de escopo

- O aviso **nunca some** hoje (`:55`, `:94`, `:214`): fechar com tempo ou botão é decisão de produto; sem linha nova (D5 do `@po`: depois da correção o aviso só aparece quando é verdadeiro e traz a hora).
- Texto do aviso, estilo, ordem na tela.
- `readAndApplySnapshot`, `refreshPatients`, ouvintes e a lógica de `REL-FIX-015` além da condição do `:70-71`.
- Mudar `storageToken`, o formato do documento v2, locks, marcadores de gravação (`REL-FIX-001`, `REL-FIX-008`).
- Backup em nuvem, laboratório profissional (`/lab`), PDF.

## Não conferido (registro do `@sm`)

- Relatório do `@qa` da B-23, seção 4 (não está em `docs/`).
- Frequência em **uso humano real**: só a janela de ~4 ms foi medida com gatilho forçado; ninguém contou ocorrências espontâneas.
- Servidor de produção: as medidas são em servidor de desenvolvimento (a janela pode ser mais curta em produção).
- Firefox e WebKit: sondas só em Chrome estável; entrega de `storage` a abas em segundo plano ou congeladas por esses navegadores não foi conferida.
- Contagem de `npm test`, `lint` e `typecheck` da base: não rodados (story não toca código).
- Desempenho: o registro é um `Set.add` por gravação; não medido, desprezível.
- Conferência em navegador de produção depois do merge: duas abas, cadastrar em uma, ver o aviso na outra uma vez e **não** na que gravou.

## Invariantes respeitados

Sem banco, RLS, migration, rota, service role, cron ou dado clínico real; nada em produção; sem log nem PII (nomes fictícios, nenhum `console.*`); calculadoras não homologadas continuam contidas (esta planilha é a gratuita, sem cálculo clínico novo); `.aiox-core/` e `docs/` fora da lista de edição do `@dev` além desta story e do gate do `@qa`.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalece)

- **D1 (escopo):** quatro gravações (recomendado: o defeito é do mesmo ponto) ou só o cadastro de paciente como diz a linha. Com o desenho B o custo de cobrir as quatro é zero (um ponto só).
- **D2 (limite do conjunto):** 64 tokens com o mais antigo saindo (recomendado) ou sem limite (a lista cresce uma string por gravação até recarregar). O limite exige um teste de 65 gravações; sem limite não há teste e o risco é só memória, desprezível.
- **D3 (TEST-RF15-02):** levar na mesma story (**recomendado**: mesmo arquivo, mesmo bloco, só teste, um caso de ~25 linhas, +0,1 d) ou deixar aceito como no gate. Medido: o caso do gate (AC16 com `failNewest(4)`) passa em `HEAD` e mata a Q7 3/3; cabe sem helper novo. O número da linha da Q7 (`FreeLabApp.tsx:102` hoje) muda quando esta story editar o arquivo; o `@dev` mira o `return` do `catch`, não a linha.
- **D4 (texto do aviso):** manter (recomendado) ou reescrever em português mais simples (por exemplo "Os dados foram atualizados por outra aba aberta. A tela foi recarregada às HH:MM."). Se mudar, atualizar o AC4 e conferir os guardrails de texto.
- **D5 (B-102, o aviso nunca some):** abrir linha **B-102** (baixa prioridade, `@sm`/`@po`/`@dev`/`@qa`, 0,2 d): "Planilha pública: o aviso 'Dados atualizados em outra aba' fica na tela até recarregar; definir quando some (por exemplo, ao navegar ou com botão Fechar) e testar". Não abrir se o `@po` considerar o aviso persistente desejado.
- **D6 (desenho):** B (recomendado) ou A (a direção da linha, medida insuficiente).

## Validação do `@po`

**Veredito: GO, 9/10** (2026-12-08, Pax). Story bem levantada e medida: o defeito, as duas janelas, a insuficiência da direção da linha e o desenho B conferem por execução. O `@po` achou um furo nos testes propostos (o AC4 como escrito não pega um registro que aceita outra revisão do mesmo documento, Mc1, medido) e três ambiguidades que deixariam mutantes vivos (exclusão no-op na mesma aba, `OUTCOME_UNKNOWN` sem o valor gravado, contradição entre a Tarefa 3 e o AC9 sobre o arquivo de teste unitário); ACs, mutantes, tarefas, limites, File List e estimativa ajustados.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que não pode acontecer, onde, e o texto do aviso |
| 2 | Descrição completa | PASS | Linguagem simples e código com arquivo:linha conferidos (`FreeLabApp.tsx:59`, `:66-107`, `:109-116`, `:127-153`, `:165-175`; `storage.ts:426-480`, `:452`, `:456-465`) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | Testáveis e determinísticos (microtarefa, `setTimeout(0)`, retenção por sinal, unidade sem relógio); faltavam o AC4 (b), a exclusão no-op em outra instância e a pré-condição do `OUTCOME_UNKNOWN` no AC6, o mecanismo do AC7 e a regra do arquivo no AC9 |
| 4 | Escopo (dentro e fora) | PASS | Quatro gravações por um ponto só (D1); aviso que não some fora, sem linha nova (D5) |
| 5 | Dependências | PASS | REL-FIX-015 Done; `main` remoto `47b1831` sem mudança nos arquivos da story |
| 6 | Estimativa | PASS (ajustada) | 0,6 d (D3) |
| 7 | Valor | PASS | Aviso falso a quem trabalha com dado clínico, permanente na sessão |
| 8 | Riscos | PASS (ampliados) | Mc1 e revisão restaurada por fora acrescentados |
| 9 | Critério de pronto | PASS | AC11 a AC14: vermelho antes, 20/20 com 1 e 2 workers, gate da raiz, piso, CI na primeira tentativa |
| 10 | Alinhamento com o plano | PARCIAL (corrigido) | Divergências 1 a 7 do `@sm` confirmadas; a linha B-50 precisa de texto novo (escopo, desenho, estimativa): ver "Texto proposto para o plano" |

Executor `@dev`, gate `@qa`. Sem banco, rota, segurança nova ou PII; texto visível igual. CodeRabbit: não se aplica.

### Conferido por execução

Cópias `git archive HEAD` de `1ac29dc` (`web/src` igual a `6e867d3`) fora da árvore, `web/node_modules` por link, Node 22.23.5, Playwright 1.61.1 com o Chromium pré-instalado (`/opt/pw-browsers`, apontado na `playwright.config.ts` das cópias), servidor de desenvolvimento em porta própria, 1 worker, `--retries=0`; sondas próprias do `@po` (não as do `@sm`) no rascunho `po-b50/` da sessão, não versionado. Desenho B prototipado pelo `@po` como a story descreve (registro depois da conferência e antes do `await publishCommitMarker`, 64 tokens, consulta exportada, condição em `FreeLabApp.tsx:70-71`); `tsc --noEmit` limpo na cópia.

1. **Janela 1, gancho em `Storage.prototype.setItem` armado só para a gravação da chave v2, 10 repetições por linha, contagem do aviso imediata e 300 ms depois:**

| Caso | Hoje | Desenho B | M2 (registro depois do `await`) | Direção A da linha (só paciente) |
|---|---|---|---|---|
| paciente, controle sem gatilho | 0/10 | 0/10 | 0/10 | 0/10 |
| paciente, `focus` em microtarefa | **10/10** | 0/10 | **10/10** | **10/10** |
| paciente, `focus` em `setTimeout(0)` | **10/10** | 0/10 | **10/10** | **10/10** |
| paciente, `visibilitychange` em microtarefa | **10/10** | 0/10 | **10/10** | **10/10** |
| paciente, `storage` sintético em microtarefa | **10/10** | 0/10 | **10/10** | **10/10** |
| salvar exame, `focus` em microtarefa | **10/10** | 0/10 | **10/10** | não medido |
| salvar exame, `visibilitychange` em microtarefa | **10/10** | 0/10 | **10/10** | não medido |
| excluir paciente, `focus` em microtarefa | **10/10** | 0/10 | **10/10** | não medido |
| excluir exame, `focus` em microtarefa | **10/10** | 0/10 | **10/10** | não medido |

Contagem imediata igual à de 300 ms em todos os ensaios: a asserção logo depois do estado final é suficiente.

2. **Janela 2, retenção da `REL-FIX-015`** (`armOnCommit`, `expectHeld(2)`, `fireTrigger`, `expectHeld(4)`, `releaseAll`, contagem 0 imediata): hoje **4/4 vermelhos** (paciente com `focus`, `storage` e `visibilitychange`; exame com `focus`), na asserção do aviso; desenho B 4/4 verdes; M2 4/4 verdes (a retenção não pega o registro tardio: quem o pega é o AC1 e o AC7); direção A 3/3 verdes no paciente.
3. **Aviso verdadeiro entre duas abas** (mesmo contexto, eventos do navegador, 3 repetições): hoje e com B, A avisa e B não, 3/3 no caso (a) e 3/3 no caso (b). **Mc1** (consulta aceita qualquer revisão do mesmo documento): (a) **3/3 verde** (sobrevive ao AC4 do `@sm`), (b) **0/3** (cai). **Mc2** (registra toda leitura): (a) e (b) 0/3 (cai).
4. **Testes unitários do `@po`** (protótipo do AC5 ao AC7 e do limite, 6 testes com `FakeTab`, `FakeLockManager` e duas instâncias do módulo; 65 gravações em ~80 ms): 6/6 verdes com B, 6/6 vermelhos hoje (a função não existe). Mutantes, um por vez, cada um morto por: M2, pelo AC7; M5 (antes do `setItem`) e M5b (antes da conferência), pelo AC6 (iii); M6, pelo AC6 (i), AC6 (ii) e AC5; M7 (`revision + 1`), por todos menos o AC6 (ii); M8 (só `savePatient`), pelo AC6 (i); M9 (conjunto em `globalThis`), pelo AC6 (ii) e AC5; Mc1, pelo AC5, AC6 (i) e (iii) e limite; Mc2, pelo AC6 (i) e AC5; Md (conjunto nunca consultado), pelo AC6 (i), AC5, AC7 e limite; M3 (sempre `true`), por todos menos o AC7; Me1 (descarta o mais novo), Me2 (esvazia), Me3 (sem limite) e Me4 (`>=`), só pelo teste do limite. **Nenhum sobrevivente.**
5. **TEST-RF15-02** (caso próprio: AC16 com `failNewest(4)`, lista com "Abrir paciente Pet Sonda", nenhum título "Pet Sonda" de dashboard, 1 registro depois de recarregar, sem erro de console), `--repeat-each=3`: `HEAD` 3/3 verde; Q7 (o `return` do `catch` para ultrapassada devolve `true`) 3/3 vermelho em "Abrir paciente Pet Sonda" visível. Confere com o `@sm`.
6. **Divergências da linha B-50 com o código** (seção "Divergências"): 1 (escopo: quatro gravações) e 2 (a direção da linha não fecha a janela 1) confirmadas por execução (itens 1 e 2); 3 confirmada pela leitura de `commitState` (`setItem` em `:452`, `await publishCommitMarker` em `:465`, antes do retorno); 4 (linhas `:70-72` e `:92-98`) confere (o bloco vai até `:99`); 5 confere (o navegador não entrega `storage` à aba que gravou: no item 3, B nunca avisou); 6 confere (`setSyncNotice` só em `:94`, nenhum caminho limpa); 7 (relatório do `@qa` da B-23 fora de `docs/`) não reconferido.

### Não conferido pelo `@po`

- A implementação: só protótipos descartáveis; nomes, comentários e posição exata das linhas são do `@dev`.
- Repetição 20/20 e 2 workers (AC11): o `@po` rodou 10 por linha com 1 worker; o desenho B com o AC10 (só `HEAD` e Q7).
- Sondas de tempo fixo (`focus` a +2 ms ou mais): não refeitas (o `@sm` as mediu; não entram nos ACs).
- `npm run lint`, `npm test` e piso de cobertura com a mudança; CI; Firefox e WebKit; servidor de produção.
- Direção A em exame e exclusões (só paciente).

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` e sobre o texto antigo da story onde houver conflito.

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Quatro gravações** (salvar paciente, salvar exame, excluir paciente, excluir exame) | Medido: as quatro têm o defeito (10/10 cada) e o desenho B as cobre por um ponto só (`commitState`), sem custo a mais; a linha pede "salvar na própria aba nunca mostra o aviso", e excluir também é gravar da própria aba |
| D2 | **Limite de 64 tokens, o mais antigo sai primeiro, afirmado no AC6 (iv)** | Sem limite, o conjunto cresce uma string por gravação até recarregar; o limite custa ~5 linhas e um teste de 65 gravações (~80 ms medido) que mata os quatro jeitos errados de limitar (Me1 a Me4); 64 de folga é bem mais que as gravações que podem estar entre uma releitura e a aplicação dela |
| D3 | **Sim: o TEST-RF15-02 vai nesta story (AC10)** | Mesmo arquivo e mesmo bloco, só teste, sem auxiliar novo; reconferido pelo `@po` (verde em `HEAD` 3/3, mata a Q7 3/3); o `@qa` aceita as duas opções e esta fecha o resíduo sem linha própria |
| D4 | **Manter o texto do aviso** | A story corrige quando o aviso aparece, não o que ele diz; mudar texto exigiria rever o AC4 e os guardrails de texto sem pedido do dono |
| D5 | **Não abrir a B-102** | Depois da correção o aviso só aparece quando outra aba gravou de fato e traz a hora da releitura ("Esta tela foi recarregada às HH:MM"), então continua verdadeiro enquanto fica na tela; não há relato nem medição de dano pelo aviso persistente; decidir quando ele some é produto, não defeito. Fica registrado em "Divergências" (6) e "Fora de escopo" |
| D6 | **Desenho B**, com o AC4 (b) e o AC6 detalhado obrigatórios | Medido: B fecha as duas janelas nas quatro gravações e preserva o aviso verdadeiro (incluindo depois de a aba que recebe ter gravado); a direção A da linha deixa a janela 1 aberta (10/10 nos quatro gatilhos) e mexeria em cinco assinaturas. C e D descartados como o `@sm` argumentou |

**Arquivos que o `@dev` toca:** `web/src/lib/lab-free/storage.ts`, `web/src/components/ferramentas/lab-free/FreeLabApp.tsx`, `web/tests/e2e/tools-functional.spec.ts` (bloco novo), `web/tests/unit/lab-free-cache-entre-abas.test.ts` (só acréscimo no fim) e esta story (caixas, File List, Dev Agent Record).

## Estimativa

0,5 d (0,6 d com D3 "sim"): `storage.ts` e `FreeLabApp.tsx` ~0,05 d; testes unitários AC5 a AC7 ~0,1 d; casos E2E AC1 a AC4 ~0,2 d; mutantes e repetição ~0,1 d; gate e File List ~0,05 d. O plano diz 0,25 d para a direção A, que não fecha a janela 1. **Decidido pelo `@po`: 0,6 d** (D3 "sim"; os testes a mais do AC4 (b) e do AC6 são pequenos e cabem na margem dos mutantes).

## Texto proposto para o plano

**Decisão do `@po`:** a linha B-50 precisa de correção (escopo das quatro gravações, desenho B, TEST-RF15-02 incluído, estimativa 0,6 d). **Nenhuma linha nova** (D5: sem B-102).

**Linha B-50 corrigida** (substitui a de `docs/plano-conclusao-2026-12.md:110`, igual no `main` em `47b1831`; 6 colunas e 7 barras, nenhuma barra dentro de célula):

```
| B-50 | Planilha pública, aviso falso "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." depois de gravar na **própria** aba (story `REL-FIX-047`, GO 9/10 do `@po`): uma releitura `'remote'` disparada por `focus`, `visibilitychange` ou `storage` (este, na aba que gravou, só sintético) compara o `storageToken` da gravação da própria aba com o último aplicado (`FreeLabApp.tsx:70-72` e `:92-99`) e mostra o aviso, que fica até recarregar. Vale para salvar paciente, salvar exame, excluir paciente e excluir exame (medido pelo `@sm` e pelo `@po`: 10/10 cada com gatilho em microtarefa, também com `setTimeout` de 0 ms e na retenção da `REL-FIX-015`). Duas janelas: antes de a gravação resolver (entre o `setItem` e o fim de `publishCommitMarker` em `commitState`) e depois, antes de a releitura do salvamento aplicar; a direção anterior desta linha (o formulário passa o snapshot ao app) fecha só a segunda (medido: a primeira continua 10/10). Desenho decidido: `commitState` registra o token `v2:<documentId>:<revision>` num conjunto por aba (64, o mais antigo sai) logo depois de conferir a gravação e antes do primeiro `await`, e o app não avisa para token próprio; assinaturas de formulários e listas intactas. A mesma story leva o TEST-RF15-02 da REL-FIX-015 (só teste). Sem linha nova para o aviso que não some (decisão do `@po`) | `@dev`, `@qa` | REL-FIX-015 (mesmo arquivo) | 0,6 d | As quatro gravações na própria aba nunca mostram o aviso, com testes que falham antes e passam depois (gatilho em microtarefa, `setTimeout` de 0 ms, `visibilitychange` e `storage` sintético, e a retenção); o aviso continua aparecendo quando outra aba grava de fato, também depois de a aba que recebe ter gravado no mesmo documento (E2E de duas abas, eventos do navegador); testes unitários do registro (quatro gravações, falha e exclusão sem gravação não registram, registro antes do primeiro `await`, duas abas, limite); mutantes da story mortos; `lint`, `typecheck` e `test` verdes |
```

**Quando implementada:** o `@qa` e o orquestrador preenchem no início da primeira célula o veredito, o PR e o `N/N` do `npm test`, como nas demais linhas; as outras colunas ficam como acima.

O texto que o `@sm` propôs para a B-102 **não foi aceito** (D5 do `@po`) e saiu desta seção; está na versão 0.1 da story (commit `1ac29dc`), só como histórico.

## File List (prevista)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab-free/storage.ts` | Modificar: conjunto de tokens próprios, registro em `commitState`, consulta exportada |
| `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` | Modificar: `import` e condição de `:70-71` |
| `web/tests/e2e/tools-functional.spec.ts` | Modificar: bloco novo `REL-FIX-047` (AC1 a AC4, com AC4 (a) e (b), e AC10), sem editar caso existente |
| `web/tests/unit/lab-free-cache-entre-abas.test.ts` | Modificar: só acrescentar, no fim, o bloco `REL-FIX-047` (AC5 a AC7); nenhum teste nem auxiliar existente editado |
| `docs/stories/REL-FIX-047.aviso-falso-de-outra-aba-depois-de-salvar-na-propria-aba.md` | Esta story |
| `docs/qa/gates/REL-FIX-047-....yml` e `docs/plano-conclusao-2026-12.md` | `@qa` e orquestrador, no fechamento |

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com arquivo:linha; valor; dependência B-23; 7 divergências com a linha |
| 2. Orientação técnica | OK | Desenho B com pontos exatos de `storage.ts` e `FreeLabApp.tsx`; alternativas A, C e D; limites |
| 3. Referências | OK | Plano `:110`, gate `:379-398`, linhas dos componentes; relatório da B-23 declarado como não encontrado |
| 4. Autocontida | OK | Duas janelas explicadas, tabela medida, riscos, não conferido |
| 5. Testes | OK | AC1 a AC14; mutantes M1 a M9 e Q7; ordem TDD; medições em cópia |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto |

Resultado: **GO para o `@po`**, com D1 a D6 abertas. Olhar primeiro a divergência 2 (a direção da linha, medida, não fecha o defeito) e a D3.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO com TDD, 2026-12-08. Branch `local/b50` sobre `main` `1b88d06` (o `origin/main` andou para `cea530f` durante o trabalho; nenhum arquivo desta story mudou lá, sem rebase pelo `@dev`). E2E local em cópias `git archive HEAD` fora da árvore (`web/node_modules` por hardlink), servidor de desenvolvimento em porta própria, Chromium `/opt/pw-browsers/chromium-1243` apontado só na `playwright.config.ts` das cópias (a do repositório não mudou), `--retries=0`. Evidências no rascunho `dev-b50/` da sessão, não versionado.

### Commits

| Commit | Conteúdo |
|---|---|
| `9aaa0a7` | `test(lab-free)`: bloco `REL-FIX-047` em `tools-functional.spec.ts` (AC1 a AC4 e AC10) e acréscimo no fim de `lab-free-cache-entre-abas.test.ts` (AC5, AC6 (i) a (iv), AC7). Vermelho registrado antes da correção |
| `a9b3d4e` | `fix(lab-free)`: `storage.ts` (conjunto por aba de 64 tokens, registro em `commitState` depois da conferência e antes de `await publishCommitMarker`, `isOwnFreeLabWriteToken` exportada) e `FreeLabApp.tsx` (`import` e `&& !isOwnFreeLabWriteToken(snapshot.storageToken)` no `changedSinceLastRead`) |
| este | `docs(story)`: tarefas, Dev Agent Record, File List, status |

### Vermelho antes, verde depois (AC11)

| Conjunto | `web/src` do `main` (`1b88d06`) | Com a correção |
|---|---|---|
| E2E bloco `REL-FIX-047`, `--repeat-each=10`, 1 worker | **110 falhas / 150**: os 11 casos AC1 (4 gatilhos), AC2 (4) e AC3 (3) caem 10/10 cada, todos em `toHaveCount(0)` do aviso com `Received: 1`; controle sem gatilho, AC4 (a), AC4 (b) e AC10 verdes 10/10 | `--repeat-each=20`: **300/300** com 1 worker e **300/300** com 2 workers |
| Unitários `lab-free-cache-entre-abas.test.ts` | 24/30: os 6 novos caem (`isOwnFreeLabWriteToken is not a function`) | 30/30 |
| `tools-functional.spec.ts` inteiro (chromium) e `cross-browser-smoke.spec.ts` (chromium-tablet-smoke), 1x | não rodado | **51/51**, incluindo os 10 casos da `REL-FIX-015` e o teste das duas abas (AC9) |

Antes de gravar o aviso, cada caso do AC1 e do AC3 afirma que o gatilho disparou uma vez depois da gravação armada (zero no controle), para o verde não vir de um gatilho que não disparou.

### Mutantes (um por vez, em cópia, restaurando)

Unitários: `lab-free-cache-entre-abas.test.ts` (30 testes) com cada mutante em `storage.ts`. E2E: bloco `REL-FIX-047` (filtro indicado), 1 worker.

| Id | Mutação | Unitários (falhas/30) | E2E (falhas/executados) | Morto por |
|---|---|---|---|---|
| M1 | sem `&& !isOwnFreeLabWriteToken(...)` | n/a (app) | 11/12 (AC1 a AC3; o controle passa) | AC1, AC2, AC3 |
| M2 | registro depois de `await publishCommitMarker` | 1/30 | 4/5 (AC1, os 4 gatilhos; o controle passa) | AC7, AC1 |
| M3 | consulta sempre `true` | 5/30 | 2/2 (AC4) | AC5, AC6 (i) a (iv), AC4 |
| M4 | `changedSinceLastRead` sempre `false`; e, à parte, `setSyncNotice` removido | n/a (app) | 2/2 e 2/2 (AC4) | AC4 (a) e (b) |
| M5 | registro antes do `setItem` | 1/30 | não rodado | AC6 (iii) |
| M5b | registro entre o `setItem` e a conferência | 1/30 | não rodado | AC6 (iii) |
| M6 | registro também em `snapshotFromState` (exclusão sem gravação) | 3/30 | não rodado | AC6 (i), AC6 (ii), AC5 |
| M7 | `revision + 1` / `revision - 1` | 5/30 / 4/30 | `+1`: 7/12 (AC1 e AC2 do paciente) | AC6 (i), AC5, AC7, AC6 (iv), AC1, AC2 |
| M8 | registro só em `savePatient` | 1/30 | 3/3 (AC3) | AC6 (i), AC3 |
| M9 | conjunto compartilhado entre instâncias (`globalThis`) | 2/30 | n/a (no navegador cada aba tem o seu módulo) | AC6 (ii), AC5 |
| Mc1 | consulta aceita qualquer revisão do mesmo documento | 4/30 | 1/2 (AC4 (b) cai, (a) passa, como medido pelo `@po`) | AC6 (i), AC6 (iii), AC5, AC6 (iv), AC4 (b) |
| Mc2 | registra o token de toda leitura | 2/30 | 2/2 (AC4) | AC6 (i), AC5, AC4 (a) e (b) |
| Md | consulta um conjunto sempre vazio | 4/30 | 11/12 (AC1 a AC3) | AC6 (i), AC5, AC7, AC6 (iv), AC1 a AC3 |
| Me1 | no limite, descarta o recém-registrado | 1/30 | não rodado | AC6 (iv) |
| Me2 | no limite, esvazia o conjunto | 1/30 | não rodado | AC6 (iv) |
| Me3 | sem limite | 1/30 | não rodado | AC6 (iv) |
| Me4 | limite com `>=` (guarda 63) | 1/30 | não rodado | AC6 (iv) |
| (extra) | limite 32 / limite 128 | 1/30 / 1/30 | não rodado | AC6 (iv) |
| Q7 | `return` de ultrapassada do `catch` de `readAndApplySnapshot` devolve `true` | n/a (app) | 1/1 (AC10, em "Abrir paciente Pet Sonda" visível) | AC10 |

**Nenhum sobrevivente.** Observação do M7 (`+1`) no E2E: AC3 e AC2 do exame passam com ele, porque a gravação anterior da mesma aba (cadastro do paciente, revisão 1) registra por engano o token da revisão 2, que é justamente o da gravação seguinte; o AC1, o AC2 do paciente e os unitários o matam.

### Gate local (raiz do worktree)

- `npm run lint`: limpo. `npm run typecheck`: limpo (na cabeça; no commit `9aaa0a7`, só de testes, o `tsc` acusa `isOwnFreeLabWriteToken` inexistente, que é o vermelho do TDD).
- `npm test`: base `1b88d06` **2047/2047**; com a story **2053/2053** (+6, os unitários novos), "Piso de cobertura: OK.". `src/lib/**` linhas 94,95% (base 94,93%), branches 94,34% (base 94,37%), funções 94,95% (base 95,03%); `src/app/api/**` 93,92% / 91,64% / 95,12% (igual à base). As linhas novas de `storage.ts` (conjunto, registro, os dois lados do limite, consulta e o registro em `commitState`) aparecem executadas no `lcov`. `web/tests/coverage-floor.json` não mudou.
- `npm run check:migrations`: PASS (45 arquivos). `git diff 1b88d06 -- web/src` só toca `storage.ts` e `FreeLabApp.tsx`; `.github` e `supabase` vazios; `git diff -U0` dos dois arquivos de teste sem linha removida.
- Caracteres invisíveis (faixa do AC13) nos cinco arquivos tocados: 0. Nenhum `console.*`, log nem texto visível novo; nomes fictícios ("Pet Sonda", "Rex E2E", "Paciente Aba A/B").

### Decisões e desvios

- `[AUTO-DECISION]` Nome da consulta: `isOwnFreeLabWriteToken(token: string): boolean`, o sugerido pela story. O registro reaproveita o token já calculado para o retorno de `commitState` (uma variável `storageToken`), em vez de montar a string duas vezes.
- `[AUTO-DECISION]` Saída do mais antigo por desestruturação do `Set` (`const [oldest] = ownWriteTokens`), sem ramo `undefined` inalcançável (o conjunto tem 65 itens nesse ponto).
- AC1 e AC3 usam um gancho próprio do bloco (`installCommitTrigger`, armado por `armCommitTrigger`, com contador de disparos), porque `installRereadHold` arma a retenção e não o gatilho; os auxiliares existentes (`installRereadHold`, `fireTrigger`, `armOnCommit`, `expectHeld`, `releaseAll`, `fillSondaPatient`, `fillUreiaExam`, `createFreePatient`, `collectPageErrors`, `expectSingleRecordAfterReload`) são só chamados, nenhum editado.
- AC7: a primeira versão esperava a gravação com até 50 voltas de `setImmediate` e falhou sob `npm test` (cobertura deixa o `digest` mais lento; a promessa pendente vazou para o teste seguinte e deu `CONFLICT` no do limite). Trocada antes do commit por um sinal no `setItem` da chave v2 do próprio teste (sem relógio, sem voltas); depois disso, 2053/2053.
- AC4 usa os nomes "Rex E2E" (A, caso (b), via `createFreePatient`) e "Pet Sonda" (B); o aviso de A é casado pela expressão completa do AC4 e B tem contagem 0.
- Não rodados localmente: `npm run check:predeploy` (recomendado no AC12, fica para o `@qa`), Firefox e WebKit (o bloco `tools-functional` só roda em Chromium), servidor de produção.

### File List

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab-free/storage.ts` | Modificado: conjunto de tokens próprios (64), `registerOwnWriteToken` em `commitState`, `isOwnFreeLabWriteToken` exportada |
| `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` | Modificado: `import` e condição do `changedSinceLastRead` |
| `web/tests/e2e/tools-functional.spec.ts` | Modificado: só acréscimo, bloco `REL-FIX-047` (AC1 a AC4 e AC10) |
| `web/tests/unit/lab-free-cache-entre-abas.test.ts` | Modificado: só acréscimo no fim, bloco `REL-FIX-047` (AC5, AC6, AC7) |
| `docs/stories/REL-FIX-047.aviso-falso-de-outra-aba-depois-de-salvar-na-propria-aba.md` | Esta story (status, tarefas, Dev Agent Record) |

## QA Results

**Gate do `@qa` (Quinn), 2026-12-08: CONCERNS, não bloqueante.** Arquivo: `docs/qa/gates/REL-FIX-047-aviso-falso-de-outra-aba-depois-de-salvar-na-propria-aba.yml`. Cabeça revisada `4e32598`, base `3215a69` (sobre o `main` `0d697c7`). Tudo refeito em cópias `git archive` fora da árvore (rascunho da sessão, `qa-b50/`, não versionado); a árvore do worktree não foi mutada.

| Verificação | Resultado |
|---|---|
| Escopo | Em `web/src` só `storage.ts` (+25/−1) e `FreeLabApp.tsx` (+2); `.github`, `supabase`, `.aiox-core`, `coverage-floor.json`, rotas e os cinco componentes de formulário e lista sem diff; testes só com acréscimo (0 linhas removidas); nenhum texto visível novo |
| Segurança e privacidade | Conjunto em memória do módulo, por aba e por carga da página, no máximo 64 tokens; nada gravado no armazenamento, não vaza entre abas; sem PII, sem `console.*`, 0 caracteres invisíveis |
| Vermelho | `web/src` da base com os testes da cabeça: E2E 33 falhas em 45 (`--repeat-each=3`; os 11 casos AC1 a AC3, todos "Received: 1"; controle, AC4 e AC10 verdes); unitários 24/30 (os 6 novos) |
| Verde | Bloco 150/150 com 1 worker e 150/150 com 2 workers (`--repeat-each=10 --retries=0`); `tools-functional` inteiro e smoke das duas abas 51/51; unitários 30/30 |
| Mutantes da story | Os 20 (M4 e M7 em duas variantes) refeitos: todos mortos, pelos testes que a tabela indica; sob M7 +1, AC3 e AC2 do exame passam, como o `@dev` declarou |
| Ataques próprios | 18: 14 mortos, 2 equivalentes (registro numa microtarefa ou depois de `await Promise.resolve()`: toda releitura espera `crypto.subtle.digest`) e **2 burlas (Q12 e Q08a)** |
| Gate local | `lint` 0, `typecheck` 0, `npm test` 2100/2100 (base 2094 + 6), `src/lib/**` 94.97/94.38/94.97, `src/app/api/**` 93.92/91.64/95.12, "Piso de cobertura: OK.", `check:migrations` PASS |

Achados (nenhum bloqueia):

- **TEST-RF47-01 (low), burla Q12:** tirar a comparação `appliedStorageTokenRef.current !== snapshot.storageToken` (condição anterior, vizinha da nova) passa a suíte inteira, o `lint` e o `typecheck` e faz o aviso falso aparecer a cada volta para a aba depois de recarregar. Uma sonda E2E (recarregar e disparar `focus`/`visibilitychange` sem gravação) a mata 6/6 e passa 6/6 na cabeça.
- **TEST-RF47-02 (low), burla Q08a:** consulta de token próprio por prefixo passa tudo e esconderia o aviso verdadeiro quando outra aba grava as revisões 10 a 19 depois de esta gravar a 1. Um unitário (A grava 1, B grava até 10) a mata.
- Linha nova **B-108** proposta no gate para os dois casos (só teste, 0,1 d). INFO-RF47-01 a 03: o vazamento entre abas via `localStorage` só é pego pelo AC5 unitário; oscilação de funções/branches de `src/lib/**` sem efeito no piso; hashes de antes do rebase no Dev Agent Record.

Desvios do `@dev` aceitos: AC7 com sinal no `setItem` (sem voltas), auxiliares novos só no bloco novo, M7 +1 parcial no E2E. AC1 a AC13: PASS (AC12 local). AC14: CI. Condições: **COND-RF47-01** (bloqueante), CI do PR verde na cabeça mesclada, com o "E2E Public" executando os 15 casos do bloco sem repetição; **COND-RF47-02** (opcional, com o dono), duas abas abertas: gravar na aba B e ver o aviso com a hora na aba A e nenhum na B; depois gravar na A e trocar de aba algumas vezes sem aviso novo. Status mantido em Ready for Review: o orquestrador põe Done depois do merge.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada em Draft a partir da linha B-50, com o aviso falso reproduzido por execução (20/20 em quatro gatilhos, também em salvar exame e nas duas exclusões), o aviso real entre abas confirmado, dois desenhos prototipados e medidos em cópias | `@sm` (River) |
| 2026-12-08 | 0.2 | Validada: GO 9/10, status Ready. Reconferido por execução (janela 1 nas quatro gravações, janela 2, aviso real entre abas, direção A, TEST-RF15-02 e Q7); desenho B prototipado e atacado com 15 mutantes (unidade e E2E), nenhum sobrevivente com os ACs ajustados; D1 a D6 decididas (quatro gravações, limite 64 afirmado, TEST-RF15-02 incluído, texto mantido, sem B-102, desenho B); AC4 (b), AC5, AC6, AC7, AC9 e AC10 ajustados; mutantes M5b, Mc1, Mc2, Md e Me1 a Me4 novos; limite da revisão restaurada declarado; estimativa 0,6 d; texto da linha B-50 corrigida | `@po` (Pax) |
| 2026-12-08 | 0.3 | Implementada (TDD): testes vermelhos em `9aaa0a7` (E2E 110/150 na árvore do `main`, unitários 6 novos), correção em `a9b3d4e` (desenho B); verde 300/300 com 1 e com 2 workers; os 17 mutantes da story (M4 e M7 em duas variantes) e dois extras mortos, nenhum sobrevivente; `npm test` 2053/2053 com piso OK; status Ready for Review | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #117 mesclado (`adfaf79`); CI do PR: run `48037456070` (`pull_request`, cabeça `6b86faa`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2169 testes, `src/lib/**` 94.99%, 94.39% e 94.98% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 208 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48043705534` (`push`, `adfaf79`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2169 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8376006271`, 2026-12-08 10:50 UTC) e em Preview. Plano atualizado (B-50 Concluída; linha nova B-108); anotação de fechamento no gate da REL-FIX-015. Status: Done | orquestrador (@devops) |
