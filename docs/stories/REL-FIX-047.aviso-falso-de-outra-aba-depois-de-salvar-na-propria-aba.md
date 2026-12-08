# REL-FIX-047 — Planilha pública: salvar na própria aba não pode mostrar "Dados atualizados em outra aba"

**Status:** Draft
**Tipo:** correção de comportamento visível (SDC) · **Data:** 2026-12-08
**Origem:** item **B-50** de `docs/plano-conclusao-2026-12.md:110` (achado do `@qa` na B-23, relatório da B-23, seção 4; o relatório não está em `docs/` e não foi lido: a base da story é a linha B-50, o gate `docs/qa/gates/REL-FIX-015-dialogo-de-cadastro-da-planilha-publica-fica-preso-quando-a-releitura-e-ultrapassada.yml` e a execução desta story). Opcional, decisão do `@po` (D3): o resíduo **TEST-RF15-02** do mesmo gate (`:379-398`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,25 d; o `@sm` propõe **0,5 d** (0,6 d com o TEST-RF15-02), porque o defeito é mais largo que a linha descreve (ver "Divergências").
**Dependência:** `REL-FIX-015` (B-23, Done, `9567778`, mesmo arquivo `FreeLabApp.tsx`). Árvore do levantamento: `main` em `6e867d3`, worktree `wt-b50`, branch `local/b50`.
**Numeração:** `REL-FIX-047` indicada pelo orquestrador. Linha nova no plano: **só se o `@po` aceitar a D5** (B-102, o aviso que nunca some). A B-50 muda de texto no fechamento (ver "Texto proposto para o plano").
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
6. **O aviso nunca some** (`:55`, `:94`, `:214`): não é o defeito da B-50, mas amplia o efeito (o falso fica até recarregar). Fora de escopo (D5).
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
- O conjunto é limitado (sugestão: 64 tokens, o mais antigo sai primeiro; D2). Uma releitura que **aplique** um token próprio já esquecido voltaria a avisar; com 64 gravações de folga e a ultrapassagem de `refreshRequestRef` isso não é alcançável em uso, e fica declarado.
- O aviso verdadeiro continua dependendo de o navegador entregar `storage`/`focus`/`visibilitychange`: não se muda.

## Critérios de Aceitação

Regra comum: `@dev` não edita nenhum dos 10 casos da `REL-FIX-015` nem os testes de `lab-free-cache-entre-abas.test.ts`; os casos novos entram como bloco novo (`REL-FIX-047 ...`) e reaproveitam `installRereadHold`, `fireTrigger`, `fillSondaPatient`, `fillUreiaExam`, `createFreePatient` de `tools-functional.spec.ts` e `a11y-scenarios.ts`. Dados fictícios.

1. **AC1 (janela 1, paciente; vermelho hoje):** gancho em `Storage.prototype.setItem`, armado só para a gravação da chave v2 do botão "Salvar Paciente", dispara em microtarefa `focus`; e, em casos separados, `focus` em `setTimeout(0)`, `visibilitychange` e `storage` sintético. Nos quatro, depois de o diálogo fechar e o dashboard do paciente abrir, `getByRole('status').filter({ hasText: 'Dados atualizados em outra aba' })` tem **contagem 0**. Hoje cada um dá aviso (20/20).
2. **AC2 (janela 2, retenção da `REL-FIX-015`; vermelho hoje):** (as asserções de contagem 0 dos AC1 a AC3 vêm depois do estado final, diálogo fechado e dashboard ou lista visível, sem `waitForTimeout` fixo; o aviso é definido na mesma aplicação que abre o dashboard, `FreeLabApp.tsx:74-99`.) com `armOnCommit`, `expectHeld(2)`, `fireTrigger` e `releaseAll` (o roteiro do AC2 a AC4 da `REL-FIX-015`), mesma asserção de contagem 0, para `focus`, `storage` e `visibilitychange`, paciente e exame (`focus`). Hoje **4/4 vermelhos** (cópia sem correção); verdes com o desenho B.
3. **AC3 (as outras gravações):** o gancho do AC1 (`focus` em microtarefa) com **salvar exame**, **excluir paciente** (lista, confirmar "Excluir") e **excluir exame** (tabela, confirmar "Excluir"): contagem 0 do aviso. Hoje 10/10 cada com aviso falso.
4. **AC4 (aviso real entre abas, cross-tab verdadeiro):** duas páginas do mesmo contexto do Playwright; a página B cadastra um paciente; a página A mostra `Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM.` em `role="status"` (casar com `/Dados atualizados em outra aba\. Esta tela foi recarregada às \d{2}:\d{2}\./`) e a página B tem contagem 0. Sem `dispatchEvent` do teste: o evento é o do navegador. Verde hoje e depois (é o que impede a "cura" que apaga o aviso).
5. **AC5 (misto, aba própria e outra aba na mesma releitura):** teste unitário com duas instâncias do módulo: A grava a revisão N+1 (token próprio em A), B grava N+2; a leitura de A devolve N+2, que **não** é próprio em A (`isOwn... === false`), e o token de B é próprio em B e não em A.
6. **AC6 (registro, teste unitário em `web/tests/unit`):** depois de `savePatient`, `saveExam`, `deletePatient` e `deleteExam` que gravam, `isOwnFreeLabWriteToken(snapshot.storageToken)` é `true`; para uma leitura sem gravação própria é `false`; uma exclusão que não grava (item inexistente, `snapshotFromState` sem `commitState`) **não** registra; gravação que falha (`WRITE_FAILED`, `OUTCOME_UNKNOWN`) **não** registra; o limite do conjunto (D2) é afirmado se o `@po` o mantiver.
7. **AC7 (token registrado antes do primeiro `await`):** teste unitário em que `publishCommitMarker` fica pendente (trava fake que não concede): com a promessa de `savePatient` ainda pendente, `isOwnFreeLabWriteToken` do token gravado já é `true`. É o que mata o registro tardio (mutante M2).
8. **AC8 (assinaturas e arquivos):** `git diff --stat` do `@dev` mostra só `web/src/lib/lab-free/storage.ts` (+ ~10 linhas), `FreeLabApp.tsx` (+2 linhas e um `import`), os testes novos e esta story; `onSave`, `onSaved`, `onRefresh`, `onExamsChange` e as props de `FreePatientForm`, `FreeExamForm`, `FreeDashboard`, `FreePatientList`, `FreeEvolutionTable` ficam **idênticas**.
9. **AC9 (nada existente quebra, sem edição):** os 10 casos da `REL-FIX-015` e o teste das duas abas de `cross-browser-smoke.spec.ts` verdes e inalterados; `lab-free-cache-entre-abas.test.ts` verde e inalterado; texto do aviso e `role="status"` iguais (`FreeLabApp.tsx:92-99` e `:214-222` só ganham a condição).
10. **AC10 (TEST-RF15-02, só se a D3 for "sim"):** caso novo no mesmo bloco: o roteiro do AC16 da `REL-FIX-015` com `failNewest(4)` no lugar de `failNewest(2)` (as quatro leituras rejeitam), depois de "Tentar carregar novamente" o teste afirma a **lista** com "Abrir paciente Pet Sonda" e **nenhum** dashboard do paciente, 1 registro depois de recarregar, sem erro de console. Verde em `HEAD`; vermelho contra a mutação Q7 (o retorno de ultrapassada do `catch` de `readAndApplySnapshot` devolve `true`). Medido em cópia: o caso passa em `HEAD` (1/1) e cai contra a Q7 (3/3, na asserção "Abrir paciente Pet Sonda" visível, porque o dashboard abre no lugar da lista).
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
| M3 | `isOwnFreeLabWriteToken` sempre `true` (apaga o aviso de qualquer jeito) | AC4, AC5 |
| M4 | `changedSinceLastRead` sempre `false` ou `setSyncNotice` removido | AC4 |
| M5 | registrar o token **antes** da conferência do `setItem` (também em `OUTCOME_UNKNOWN`/`WRITE_FAILED`) | AC6 |
| M6 | registrar o token também na exclusão que não grava (`snapshotFromState`) | AC6 |
| M7 | registrar `revision - 1` ou `revision + 1` em vez de `revision` | AC1 a AC3 e AC6 |
| M8 | registrar só em `savePatient` (esquecer `saveExam`, `deletePatient`, `deleteExam`) | AC3 e AC6 |
| M9 | a aba B passa a consultar o conjunto de A (módulo compartilhado em vez de por aba) | AC5 |
| Q7 | (só com D3 "sim") o retorno de ultrapassada do `catch` de `readAndApplySnapshot` devolve `true` | AC10 |

Equivalentes declarados: trocar o conjunto por uma lista ou limitar a 32 ou 128 em vez de 64 não muda comportamento observável; o limite só é afirmado se o `@po` o mantiver (D2).

## Tarefas

TDD, nesta ordem:

- [ ] 1. Escrever o gancho de `setItem` e os casos AC1 a AC3 em `tools-functional.spec.ts` (bloco `REL-FIX-047`); rodar contra `HEAD` e **guardar o vermelho** (contagem do aviso 1, não 0), com o controle sem gatilho verde.
- [ ] 2. Escrever o AC4 (duas abas, aviso verdadeiro) e rodar contra `HEAD`: **verde** (é a rede que o desenho precisa não romper).
- [ ] 3. Testes unitários AC5 a AC7 em `web/tests/unit/lab-free-cache-entre-abas.test.ts` (ou arquivo novo ao lado, mesmo padrão `FakeTab`); vermelhos porque a função ainda não existe.
- [ ] 4. Implementar `storage.ts` (registro depois da conferência, antes do primeiro `await`; consulta exportada) e `FreeLabApp.tsx` (condição de `:70-71` e `import`). Nada nos formulários.
- [ ] 5. Verde: AC1 a AC7 e AC9; `--repeat-each=20 --retries=0` com 1 e com 2 workers (AC11).
- [ ] 6. Mutantes M1 a M9 em cópia, um por vez; registrar quem mata cada um; qualquer sobrevivente vira teste ou fica declarado.
- [ ] 7. (D3 "sim") AC10 e a mutação Q7.
- [ ] 8. Gate da raiz (AC12), caracteres invisíveis (AC13), File List e Change Log.

## Riscos

- **Esconder aviso verdadeiro.** Mitigado pelo argumento da revisão esperada (só se registra o que a própria aba gravou em cima do que ela mostrava) e pelo AC4/AC5. Risco residual: um erro futuro em `assertExpectedRevision` quebraria também esta garantia.
- **Registro depois do primeiro `await`** parece correto e não é (janela 1, medido 20/20 com a direção A). O AC7 e o M2 prendem isso.
- **Teste instável por tempo.** O gancho do AC1 dispara por microtarefa/`setTimeout(0)` depois do `setItem`, sem esperar por relógio; o AC2 usa a retenção por sinal da `REL-FIX-015`. Nenhum caso depende de "a janela de 4 ms": ele a força.
- **Direção A e parâmetro extra.** `refreshPatients(source)` já tem um parâmetro e é passado como `onRefresh`/`onExamsChange` (`FreeLabApp.tsx:231`, `:243`, `:254`); um segundo parâmetro de token em quatro componentes é o tipo de mudança que o desenho B evita.
- **Firefox/WebKit** não rodam o bloco `tools-functional` (só Chromium); o comportamento `storage`/`focus` verdadeiro dos outros navegadores não é conferido (ver "Não conferido").

## Fora de escopo

- O aviso **nunca some** hoje (`:55`, `:94`, `:214`): fechar com tempo ou botão é decisão de produto (D5, B-102).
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

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (escopo):** quatro gravações (recomendado: o defeito é do mesmo ponto) ou só o cadastro de paciente como diz a linha. Com o desenho B o custo de cobrir as quatro é zero (um ponto só).
- **D2 (limite do conjunto):** 64 tokens com o mais antigo saindo (recomendado) ou sem limite (a lista cresce uma string por gravação até recarregar). O limite exige um teste de 65 gravações; sem limite não há teste e o risco é só memória, desprezível.
- **D3 (TEST-RF15-02):** levar na mesma story (**recomendado**: mesmo arquivo, mesmo bloco, só teste, um caso de ~25 linhas, +0,1 d) ou deixar aceito como no gate. Medido: o caso do gate (AC16 com `failNewest(4)`) passa em `HEAD` e mata a Q7 3/3; cabe sem helper novo. O número da linha da Q7 (`FreeLabApp.tsx:102` hoje) muda quando esta story editar o arquivo; o `@dev` mira o `return` do `catch`, não a linha.
- **D4 (texto do aviso):** manter (recomendado) ou reescrever em português mais simples (por exemplo "Os dados foram atualizados por outra aba aberta. A tela foi recarregada às HH:MM."). Se mudar, atualizar o AC4 e conferir os guardrails de texto.
- **D5 (B-102, o aviso nunca some):** abrir linha **B-102** (baixa prioridade, `@sm`/`@po`/`@dev`/`@qa`, 0,2 d): "Planilha pública: o aviso 'Dados atualizados em outra aba' fica na tela até recarregar; definir quando some (por exemplo, ao navegar ou com botão Fechar) e testar". Não abrir se o `@po` considerar o aviso persistente desejado.
- **D6 (desenho):** B (recomendado) ou A (a direção da linha, medida insuficiente).

## Estimativa

0,5 d (0,6 d com D3 "sim"): `storage.ts` e `FreeLabApp.tsx` ~0,05 d; testes unitários AC5 a AC7 ~0,1 d; casos E2E AC1 a AC4 ~0,2 d; mutantes e repetição ~0,1 d; gate e File List ~0,05 d. O plano diz 0,25 d para a direção A, que não fecha a janela 1.

## Texto proposto para o plano

Substituir o final da linha **B-50** (depois da correção) por: `Concluída em <data> (story REL-FIX-047 Done, GO <n>/10 do @po; PR #<n>, <sha>)`. Cumprido: salvar paciente, salvar exame, excluir paciente e excluir exame na própria aba nunca mostram "Dados atualizados em outra aba" (vermelho antes 20/20 com `focus` em microtarefa, `setTimeout(0)`, `visibilitychange` e `storage` sintético; verde 20/20 com 1 e 2 workers); o aviso real entre duas abas continua aparecendo (teste novo, antes inexistente); `storage.ts` +~10 linhas e `FreeLabApp.tsx` +3 linhas, assinaturas intactas. Se D5 for aceita, linha nova: `| B-102 | Planilha pública: o aviso "Dados atualizados em outra aba" nunca some (FreeLabApp.tsx:55,94,214); definir quando some e testar | @sm @po @dev @qa | REL-FIX-047 | 0,2 d | O aviso some pela regra decidida, com teste, e continua aparecendo quando outra aba grava |`.

## File List (prevista)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab-free/storage.ts` | Modificar: conjunto de tokens próprios, registro em `commitState`, consulta exportada |
| `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` | Modificar: `import` e condição de `:70-71` |
| `web/tests/e2e/tools-functional.spec.ts` | Modificar: bloco novo `REL-FIX-047` (AC1 a AC4 e, se D3, AC10), sem editar caso existente |
| `web/tests/unit/lab-free-cache-entre-abas.test.ts` (ou arquivo novo ao lado) | Modificar/criar: AC5 a AC7 |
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

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada em Draft a partir da linha B-50, com o aviso falso reproduzido por execução (20/20 em quatro gatilhos, também em salvar exame e nas duas exclusões), o aviso real entre abas confirmado, dois desenhos prototipados e medidos em cópias | `@sm` (River) |
