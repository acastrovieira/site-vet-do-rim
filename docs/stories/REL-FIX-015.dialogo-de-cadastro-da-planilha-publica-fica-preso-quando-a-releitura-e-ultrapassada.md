# REL-FIX-015 — Planilha pública: o diálogo de cadastro (paciente e exame) fica preso em "Salvando com proteção…" quando a releitura do salvamento é ultrapassada por outra

**Status:** Done (2026-12-07; mesclada pelo PR #80, merge `9567778`; gate do `@qa` PASS na iteração 2; CI do PR: run `47730513494` (`pull_request`, cabeça `4a6c42c`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1269 testes, `src/lib/**` 94.10%, 93.34% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped (os 10 casos novos incluídos); "E2E Smoke" 3 passed em cada um dos três navegadores. Teste das duas abas no Firefox: passou de primeira no PR e no `main` (sem estouro; nada a registrar na B-26).)
**Tipo:** correção de defeito de confiabilidade em componente público (SDC, com TDD) · **Data:** 2026-12-06
**Origem:** item **B-23** de `docs/plano-conclusao-2026-12.md:83` (primeiro passo do item: "**reproduzir** ... só corrigir se reproduzir"; critério de saída: "se confirmada, o diálogo fecha (ou volta a permitir fechar) pelo resultado da gravação, não pelo resultado de uma leitura, com teste que falha antes e passa depois e sem reabrir a perda silenciosa da REL-FIX-001"). A suspeita nasceu como observação do @sm e foi conferida por leitura pelo @po na validação da `REL-FIX-005`. Convenção de ID: série `REL-FIX`; `REL-FIX-014` já existe em `docs/stories/`, 015 conferido livre no worktree de base `b4c675f`.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** 0,5 d para o @dev (teto do plano), sem contar o gate do @qa.
**Escopo:** `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` (único arquivo de produção: `refreshPatients` e `handleSavePatient`; decisão D1) e casos novos em `web/tests/e2e/tools-functional.spec.ts`. **Nenhum banco, API, migration, produção, formato de armazenamento ou regra clínica.** Nenhuma calculadora contida é reativada (invariante 5 do `.claude/CLAUDE.md`).

## Problema

### O que o código faz (lido em `b4c675f`, 2026-12-06)

`web/src/components/ferramentas/lab-free/FreeLabApp.tsx`:

- `:62-104` — `refreshPatients(source)`. Em `:63` faz `requestId = ++refreshRequestRef.current` (síncrono, antes do primeiro `await`); em `:65` espera `getFreeLabSnapshot()`; em `:66` **devolve `false` sem aplicar nada** se outra chamada incrementou o contador no meio-tempo ("ultrapassada"). Aplica o estado e devolve `true` em `:97`. No `catch` (`:98-103`), se não foi ultrapassada, põe `storageStatus = 'error'` (tela bloqueante) e devolve `false`; se foi ultrapassada, também devolve `false` em silêncio (`:99`).
- `:115-141` — quem ultrapassa: os ouvintes `storage` (chaves da planilha ou `key` nula, `:117-127`), `focus` (`:128`) e `visibilitychange` com aba visível (`:129-131`). Os três chamam `refreshPatients('remote')`.
- `:153-160` — `handleSavePatient`: só fecha o diálogo (`setShowForm(false)`), seleciona o paciente e abre o dashboard `if (await refreshPatients())`. Com `false`, não faz nada.
- `:234-242` — `FreePatientForm` só é montado com `storageStatus === 'ready'` e `showForm`.

`web/src/components/ferramentas/lab-free/FreePatientForm.tsx`:

- `:95-97` — o envio liga `saveInFlightRef` e `saving`. `:108-109` — `await savePatient(patient, revision)` e `await onSave(patient)`. **`saving` só volta a `false` no `catch` (`:110-112`)**: se `onSave` resolver sem lançar e o diálogo não for desmontado, o formulário fica em "salvando" para sempre.
- Efeito de `saving` ligado: botão de envio desabilitado com o texto "Salvando com proteção…" (`:230-231`), "Cancelar" desabilitado (`:233`), "X" ("Fechar cadastro de paciente") desabilitado (`:142`), `Esc` ignorado (`closeDisabled: saving`, `:75`; `useAccessibleDialog.ts`, handler de `Escape`: só fecha com `!closeDisabledRef.current`), novo envio barrado por `saveInFlightRef` (`:95`).

**Exame, mesmo padrão:** `FreeDashboard.tsx:60-62` (`refreshExams` é só `return onRefresh()`) e `:248-250` (`onSaved={async () => { if (await refreshExams()) closeExamForm() }}`); `FreeExamForm.tsx:149` (liga `saving`), `:168-169` (`await saveExam(...)`, `await onSaved()`), `:170-172` (`saving` só zera no `catch`), `:85` (`closeDisabled: saving`), `:202` (X "Fechar cadastro de exame").

**Excluir paciente não tem o padrão:** `FreePatientList.tsx:87-112` ignora o retorno de `onRefresh` (`:92`) e zera `deleting` no `finally` (`:111`).

**Onde fica a janela:** `storage.ts:452` faz o `localStorage.setItem` da chave v2; depois só há `publishCommitMarker` (`:465`) e o retorno. Nenhum `crypto.subtle.digest` roda depois do `setItem` na gravação. O único ponto de espera da releitura é `fingerprintLegacy` (`storage.ts:357-399`, `:361`) → `sha256` (`:328-339`, `digest` em `:334`; dois em `Promise.all`, `:342-345`, por isso a fila retida tem 2 chamadas por releitura). A janela vai de `FreeLabApp.tsx:63` até o `digest` da releitura do salvamento resolver.

### O que o @qa reproduziu (2026-12-06, por execução; relatório e sondas **fora do repositório**)

Relatório: `/tmp/claude-0/s/414586641564/scratchpad/qa-b23/relatorio.md`. Sondas: `.../qa-b23/probe/qa-b23.spec.ts` e `qa-b23-janela.spec.ts`; resultados brutos `.../qa-b23/probe-results.jsonl` e `probe-results-janela.jsonl`. Chrome headless (build 1243) com Playwright 1.61.1, build de produção; dados fictícios. A sonda retém `SubtleCrypto.prototype.digest` por **sinal** (não por tempo), armado no `setItem` da chave v2 (`Storage.prototype.setItem`), de modo que o que fica retido é exatamente a releitura do `handleSavePatient`. Conferido nas repetições: a fila tinha 2 chamadas antes do gatilho e 4 depois.

| Cenário | n | Resultado |
|---|---|---|
| Paciente: `focus`, `visibilitychange`, `storage` sintético, `storage` real (2ª aba do mesmo contexto grava pela interface) ou os três juntos, **durante** a releitura retida | 50 | diálogo **preso 50/50** (botão "Salvando com proteção…", Cancelar e X desabilitados, `Esc` sem efeito, mesmo 2 s depois) |
| Exame: `focus` durante a releitura retida | 10 | preso 10/10 |
| Controles (com e sem retenção, sem gatilho; paciente e exame) | 20 | fecha 20/20 |
| Gatilho **antes** da releitura do salvamento (durante o `savePatient`) | 30 | fecha 30/30 (a releitura do salvamento é a mais nova e vence) |
| **Sem atraso artificial** (gatilho em microtarefa, `setTimeout` de 0 a 16 ms, `MessageChannel` na 1ª chamada de `digest`; 1 paciente e backup legado de 4.000 pacientes) | 170 | **0 de 170** presos |
| Duplicata: preso, recarrega, cadastra os mesmos dados de novo | 3 | 3/3 ficam com 2 registros (cada envio gera id novo, `FreePatientForm.tsx:101`) |

Conclusão do @qa, que esta story adota: **defeito real, determinístico quando a ordem acontece, raro em uso humano** (a janela é de poucos milissegundos, menor que o intervalo entre tarefas do navegador nesta máquina). O dado fica gravado em 100% dos casos presos; a única saída é recarregar; recadastrar duplica. Nenhum erro de console. Limites: sem Firefox/WebKit, sem aparelho lento, `focus`/`visibilitychange` sintéticos, `storage` sintético e real (2ª aba).

## Valor

Em uso humano é raro, mas o efeito é desproporcional: a tela trava sem mensagem em cima de um dado já gravado, e a saída "natural" (recarregar e cadastrar de novo, porque a pessoa acha que não salvou) **duplica o paciente ou o exame** em uma planilha clínica local, sem aviso. Aparelho lento (celular de baixo custo) alarga a janela; não foi medido. A correção é pequena e fica toda no componente.

## O que a pessoa vê depois de fechar quando a releitura foi ultrapassada

**A releitura que ultrapassou traz o dado**, por construção, mas só **depois** de aplicada. Conferido no código, não por execução:

1. Quem ultrapassa só pode ser uma releitura **iniciada depois** do `requestId` da releitura do salvamento (o contador só cresce). Essa começa depois de `savePatient`/`saveExam` terem resolvido, isto é, depois do `setItem` (`storage.ts:452`) e do `publishCommitMarker`. Logo ela lê o documento já com o registro novo, a menos que outra aba tenha excluído o registro nesse meio-tempo (aí a lista mostra a exclusão, que é o correto, e vale o caminho já existente do aviso de "excluído em outra aba").
2. Se uma terceira releitura ultrapassar a segunda, vale o mesmo: toda releitura que sobrevive foi iniciada depois da gravação.
3. **Mas o estado só entra na tela quando a releitura mais nova resolve** (`FreeLabApp.tsx:71-73`). Se o diálogo fechasse **antes** disso (opções A e B abaixo), `handleSavePatient` já teria feito `setCurrentPatient(p)` e `setView('dashboard')` com o `patients` e o `revision` **antigos**: `patientAvailable` (`FreeLabApp.tsx:226`) seria `false` por alguns milissegundos e o dashboard mostraria o alerta `role="alert"` "Este paciente foi excluído em outra aba..." (`FreeDashboard.tsx:162`) com "Adicionar Exame" desabilitado (`:136`); o `revision` antigo também geraria um `CONFLICT` num salvamento de exame nesse intervalo. No exame, a lista de exames ficaria sem o exame novo até a releitura aplicar. Leitura de código do @sm (medida depois pelo @po, item 4) e a razão de a opção C esperar a releitura mais nova em vez de fechar de imediato.
4. **Conferido por execução pelo @po (2026-12-06, protótipos descartáveis fora do repositório; ver "Validação do @po"):** o argumento vale, mas **só quando a releitura mais nova termina depois** da ultrapassada. Com a opção A e as 4 chamadas de `digest` liberadas juntas, o alerta falso **não** apareceu (0/10 com `focus`, 0/10 com três gatilhos): o React aplicou tudo no mesmo ciclo. Com a liberação em duas etapas (primeiro só a releitura do salvamento, depois a mais nova), a opção A mostrou o alerta "Este paciente foi excluído em outra aba" e "Adicionar Exame" desabilitado em **10/10**, até a releitura mais nova aplicar; a opção C, no mesmo roteiro, 0/10 (o diálogo continua aberto até a mais nova aplicar e então fecha). No exame, com liberação conjunta, as duas opções mostraram o exame na lista no instante em que o diálogo sumiu (10/10).

## Opções de correção (o @sm recomendou C; decisão do @po no fim desta seção)

| Opção | O que muda | Vantagem | Risco |
|---|---|---|---|
| **A. Fechar pelo resultado da gravação** (direção do @qa) | `handleSavePatient` e `onSaved` do dashboard passam a fechar quando `savePatient`/`saveExam` resolveram, sem olhar o booleano da releitura (que continua disparada). | Mínima; é o critério literal do plano. | Mostra o estado antigo até a releitura aplicar (item 3 acima): alerta falso de "excluído em outra aba" e `revision` velho. Para evitar isso seria preciso aplicar o snapshot devolvido por `savePatient` na mão, o que pode sobrescrever o de uma releitura mais nova (precisa comparar revisões) e duplica a lógica de `refreshPatients`. |
| **B. `refreshPatients` distingue "ultrapassada" de "erro"** (alternativa do @qa) | Devolve `'applied' \| 'superseded' \| 'error'`; fecha em `applied` e `superseded`. | Mantém a releitura como fonte do estado e deixa o erro explícito. | Muda o contrato de todos os chamadores (`onRefresh` em `FreePatientList`, `FreeDashboard`, `FreePatientForm`, `FreeExamForm`); em `superseded` tem o mesmo problema de estado antigo da opção A. |
| **C. Ultrapassada segue a mais nova** (recomendada) | Quando uma releitura é ultrapassada, em vez de devolver `false` ela devolve o resultado da releitura **mais nova** (guardar a promessa da última releitura num `useRef` e devolvê-la). `true` quer dizer "o estado com a gravação já foi aplicado"; `false` quer dizer "erro". `handleSavePatient`, `onSaved` e `FreePatientForm`/`FreeExamForm` não mudam. | Fecha só quando o estado novo já está na tela (sem alerta falso, sem `revision` velho); não muda contrato nem formulários; a lista mostra o registro novo por construção. A perda silenciosa da REL-FIX-001 não é tocada (o `catch` dos formulários fica idêntico). O erro continua tendo o mesmo destino: se a releitura mais nova falha, `storageStatus` vira `'error'` e o formulário é desmontado pela tela bloqueante (`:234`). | Quem chamava `await onRefresh()` e era ultrapassado passa a esperar a releitura mais nova (exclusão em `FreePatientList.tsx:92`, caminho de `CONFLICT`): espera de milissegundos, sem mudança visível. Guardar a promessa no `ref` exige cuidado de tipos e de lint (a cadeia termina na mais nova, que não pode ser ultrapassada por si mesma). |
| D. Rede de segurança no formulário (complemento, não alternativa) | `FreePatientForm`/`FreeExamForm` saem de "salvando" quando `onSave`/`onSaved` resolvem sem desmontar o diálogo: libera Cancelar, X e `Esc`, **mantendo o envio desabilitado** (reabilitar o envio permitiria gravar em duplicata, o que o @qa já avisou). | Garante que nenhum caminho futuro prenda o diálogo. | Estado novo e texto novo no formulário (acessibilidade, guardrails de texto); com a opção C não há caminho conhecido que precise dele (ver "Casos"). |

**Escolhida pelo @po (D1): C, com um ajuste em `handleSavePatient` ("C + fechamento").** Duas mudanças, as duas em `FreeLabApp.tsx`:

1. **`refreshPatients` (opção C).** A promessa de cada releitura é guardada num `useRef` **no momento da chamada** (antes de qualquer `await`). Nos dois pontos em que hoje a releitura ultrapassada devolve `false` (`:66`, depois do snapshot, e `:99`, no `catch`), ela passa a devolver a promessa da releitura mais recente guardada no `ref`. Contrato: `true` = o estado lido depois da gravação já foi aplicado na tela; `false` = erro, e então `storageStatus` já é `'error'`. A assinatura (`(source?) => Promise<boolean>`) não muda, nem os chamadores. Forma conferida por protótipo (lint e typecheck verdes): uma função interna `async` faz o trabalho; a externa incrementa o contador, chama a interna, guarda a promessa no `ref` e a devolve.
2. **`handleSavePatient` fecha o formulário pelo resultado da gravação.** Quando `onSave` é chamado, `savePatient` já gravou e confirmou. Por isso `setShowForm(false)` passa a acontecer **sempre** depois de `await refreshPatients()`; selecionar o paciente e abrir o dashboard continuam só quando a releitura devolve `true`. Motivo, provado por execução: hoje, se a releitura do salvamento (ou a mais nova) falha, a tela "Dados locais protegidos" desmonta o formulário, mas `showForm` continua `true`; ao clicar em "Tentar carregar novamente", o diálogo "Novo Paciente" **volta vazio** por cima da lista que já tem o paciente (3/3 na `main`, 10/10 no protótipo só com C). A pessoa entende que não salvou e recadastra: é a mesma duplicata desta story por outro caminho. Com o ajuste: 0/10. O exame não precisa disso: na tela de erro o `FreeDashboard` é desmontado e o estado `showExamForm` morre com ele (por leitura, `FreeLabApp.tsx:221`).

`FreeDashboard.tsx` (`onSaved`), `FreePatientForm.tsx`, `FreeExamForm.tsx` e `FreePatientList.tsx` **não mudam**.

Rejeitadas: **remover o contador de geração** (leituras assíncronas poderiam voltar fora de ordem e a mais antiga sobrescreveria a mais nova); **reabilitar o envio quando preso** (duplica o registro, 3/3 na sonda).

## Casos × comportamento

"Hoje" vem do código, da sonda do @qa e da sonda do @po; "esperado" vale para a opção escolhida (C + fechamento).

| # | Caso | Hoje | Esperado |
|---|---|---|---|
| 1 | Gravação ok + releitura ok (sem gatilho) | fecha; dashboard do paciente novo (paciente) / lista com o exame novo (exame). Controle 20/20 | igual |
| 2 | Gravação ok + releitura **ultrapassada** por releitura que aplica | **preso** (50/50 paciente, 10/10 exame); dado gravado | fecha **depois** que a releitura mais nova aplica; paciente: dashboard com o paciente e sem o alerta de "excluído"; exame: exame na lista; 1 registro depois de recarregar |
| 2b | Igual ao 2, com **cadeia**: a releitura do salvamento termina antes da mais nova, e um novo gatilho ultrapassa a mais nova (sonda do @po) | **preso** (3/3) | o diálogo continua aberto, sem alerta de "excluído", até a mais recente aplicar; então fecha (protótipo: 10/10; com cinco gatilhos seguidos, 10/10) |
| 3 | Gravação ok + releitura ultrapassada por releitura que **falha** (`BUSY`, `CORRUPT`, `LEGACY_CONFLICT`, `UNAVAILABLE`...) | `storageStatus = 'error'`, tela "Dados locais protegidos"; formulário desmontado; **depois de "Tentar carregar novamente", o diálogo "Novo Paciente" reaparece vazio** sobre a lista que já tem o paciente (sonda do @po: 3/3) | mesma tela bloqueante (não fecha como sucesso); depois de "Tentar carregar novamente", a lista com o paciente e **sem** o diálogo (protótipo: 10/10). Exame: o dashboard volta sem o diálogo (por leitura) |
| 4 | Gravação ok + a **própria** releitura falha | igual ao caso 3 | igual ao caso 3 |
| 5 | Gravação com `CONFLICT` (REL-FIX-001) | `catch`: `saving` volta a `false`, alerta "alterados em outra aba" no diálogo, `onRefresh()`; rascunho preservado (`FreePatientForm.tsx:110-121`, `FreeExamForm.tsx:170-181`) | **inalterado**; o `catch` dos dois formulários não muda |
| 6 | Gravação com erro bloqueante (`CORRUPT`, `PARTIAL_WRITE`, `OUTCOME_UNKNOWN`, `LOCK_UNAVAILABLE`...) | `onStorageError`; tela bloqueante | inalterado |
| 7 | Gravação com erro não bloqueante (`WRITE_FAILED`, cota) | diálogo fica aberto com a mensagem; `saving` volta a `false` (teste `free lab keeps the form open when local storage is unavailable`) | inalterado |
| 8 | Gatilho **antes** da releitura do salvamento | fecha (30/30) | igual |
| 9 | Excluir paciente com releitura ultrapassada | não trava (`finally`, `FreePatientList.tsx:111`) | não trava; espera a releitura mais nova (milissegundos) antes de fechar a confirmação |
| 10 | Registro excluído por outra aba entre a gravação e a releitura mais nova | lista reflete a exclusão; dashboard com o alerta de excluído | igual (não é regressão; não se tenta esconder) |

## Critérios de aceite

> Todos testáveis. Dados fictícios ("Pet Sonda", "Tutor Sonda"; no exame, o paciente do helper `createFreePatient`, "Rex E2E"/"Tutor E2E", e o parâmetro "Ureia" `45`). Os casos novos ficam em `web/tests/e2e/tools-functional.spec.ts`, num bloco `test.describe('REL-FIX-015 ...')` (grupo `public`, Chromium; não cria spec novo, então `tests/e2e-groups.json` e `tests/unit/e2e-groups.test.ts` não mudam). Testes localizados **pelo nome**, não pela linha. A frequência real é menor que a do teste: o teste prova o caminho de código, não a taxa em uso humano.

- [x] AC1. **TDD: falha registrada antes da correção, pela razão certa e de forma repetível.** Os casos novos (AC2 a AC6, AC15 e AC16, com as verificações do AC8) são escritos e executados **antes** de qualquer mudança em `web/src/`, sobre a `main` de partida, com `--retries=0 --repeat-each=10`. Os casos **com gatilho** (AC2, AC3, AC4, AC5, AC15) falham em **10 de 10**, e a falha registrada é a asserção de que o diálogo some (`toBeHidden`), com o diálogo ainda visível; a evidência colada em "Medições" inclui o botão em "Salvando com proteção…". O AC16 falha em **10 de 10** na asserção de que o diálogo "Novo Paciente" não reaparece depois de "Tentar carregar novamente". Falha em outro ponto (seletor, fila de `digest` com contagem diferente, tempo de teste, navegação) não conta e volta ao @dev; menos de 10 de 10 volta ao @po. Os controles (AC6) **passam** antes e depois.
- [x] AC2. **Paciente, `focus` durante a releitura.** Dado o diálogo "Novo Paciente" aberto, **esperado o foco inicial** em "Nome do Pet (obrigatório)" antes de digitar e conferidos os valores digitados (`toHaveValue`), como em `createFreePatient` (`a11y-scenarios.ts`; lição da B-32), preenchido com "Pet Sonda"/"Tutor Sonda", a retenção pedida (AC7) e o clique em "Salvar Paciente": a fila de `digest` retidos chega a **exatamente 2** (a releitura do salvamento, e não outra); dispara-se `focus` em `window`; a fila chega a **exatamente 4** (a releitura nova começou, o que prova a ultrapassagem); libera-se a fila. Então o diálogo "Novo Paciente" fica oculto, o título "Pet Sonda" do dashboard aparece, e o texto "Este paciente foi excluído em outra aba" **não** está na página.
- [x] AC3. **Paciente, `storage` durante a releitura.** Igual ao AC2, com `new StorageEvent('storage', { key: 'vetdorim_free_state_v2', storageArea: localStorage })` em `window` no lugar do `focus`.
- [x] AC4. **Paciente, `visibilitychange` durante a releitura.** Igual ao AC2, com `new Event('visibilitychange')` disparado em `document`. **Pré-condição afirmada no próprio caso**, antes do disparo: `document.visibilityState === 'visible'` (o ouvinte só relê com a aba visível, `FreeLabApp.tsx:129-131`); se no CI a aba não estiver visível, o caso falha nessa pré-condição, com mensagem clara, e não por um falso "não prendeu". Pode ser o mesmo laço parametrizado dos AC2 e AC3.
- [x] AC5. **Exame, `focus` durante a releitura.** Com um paciente criado **sem retenção** por `createFreePatient` e o diálogo "Adicionar Exame Laboratorial" preenchido com a mesma espera de foco e conferência de valores de `createFreeExam` (data `2025-01-10`, "Ureia", `45`; o helper não serve inteiro porque já clica em salvar e espera fechar), o mesmo roteiro (fila 2, `focus`, fila 4, liberar): o diálogo some e o exame aparece no dashboard do paciente (por exemplo, o texto "Ureia" na tabela evolutiva).
- [x] AC6. **Controles sem gatilho.** Com a mesma retenção armada e **sem** gatilho, depois de a fila chegar a exatamente 2 e ser liberada, o diálogo fecha (paciente e exame). Prova que a instrumentação entrega o caminho normal.
- [x] AC7. **Mecanismo de retenção por sinal, sem tempo.** `page.addInitScript` **dentro dos casos novos** (não no `beforeEach` do arquivo): `SubtleCrypto.prototype.digest` retém as chamadas numa fila enquanto `armed`; expõe a contagem da fila, a contagem de chamadas liberadas que já resolveram e três comandos: `release()` (desarma e libera tudo), `releaseN(n)` (libera só as `n` mais antigas, para o AC15) e `failNewest(n)` (desarma, libera as mais antigas e **rejeita** as `n` mais novas, para o AC16). `Storage.prototype.setItem` arma a retenção apenas quando a chave é `vetdorim_free_state_v2` e a retenção por gravação foi pedida pelo teste. Nenhum `waitForTimeout` nem espera fixa como sincronização; as esperas são `expect.poll` sobre a fila e `expect(...)` com condição. O `digest` real é chamado ao liberar (a leitura segue o caminho de produção). As chamadas retidas morrem com a página no fim do caso (contexto novo por teste), mesmo se o caso falhar.
- [x] AC8. **Um registro só, sem erro de console.** Em todos os casos novos, depois de fechar e **recarregar** a página, a chave `vetdorim_free_state_v2` tem `patients.length === 1` (e `exams.length === 1` nos casos de exame), lida como o smoke existente lê (`cross-browser-smoke.spec.ts:118-123`), e a lista mostra um só paciente com o nome do caso. Durante todo o caso, nenhum `console.error` nem `pageerror` (padrão de `tools-functional.spec.ts:252-258`). **Armadilha:** o `addInitScript` **do próprio teste** `free lab spreadsheet creates a patient dashboard` (não é `beforeEach`) apaga as chaves a cada navegação e apagaria o dado no recarregamento; os casos novos não o copiam (o contexto do Playwright já é novo por teste). O `beforeEach` do arquivo só grava o consentimento e pode continuar valendo.
- [x] AC9. **O que os casos novos não afirmam.** Nenhuma asserção sobre o aviso "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." (comportamento à parte, B-50): ele pode ou não aparecer nos casos com gatilho, e o teste não pode depender de nenhum dos dois. (No protótipo do @po ele apareceu em todos os casos com gatilho, antes e depois da correção.)
- [x] AC10. **REL-FIX-001 e REL-FIX-008 não regridem (a perda silenciosa continua barrada).** Continuam verdes **sem edição** (`git diff` não toca o corpo deles), no Chromium local e, o do smoke, nos três navegadores do CI (nomes conferidos pelo @po em `b4c675f`):
  - `cross-browser-smoke.spec.ts`: `free lab prevents silent loss when two tabs save the same revision` (a aba perdedora recebe o alerta de conflito, mantém o rascunho e regrava em revisão 2; exatamente uma aba com alerta). É o único E2E que exercita o `CONFLICT` da REL-FIX-001;
  - `tools-functional.spec.ts`: `free lab keeps the form open when local storage is unavailable` (caso 7), `free lab preserves corrupt local data and blocks unsafe mutations` (tela bloqueante), `free lab spreadsheet creates a patient dashboard` (caminho normal);
  - `accessibility-keyboard.spec.ts`: `K4/K6: diálogo de paciente — foco inicial, erro no primeiro inválido, Tab preso, Escape devolve o foco` e `K4/K6: diálogo de exame — data vazia foca o campo; Escape devolve o foco ao acionador`;
  - `planilha-pdf-download.spec.ts`: `gera e baixa o PDF da tabela evolutiva` (cria paciente e dois exames pelos helpers);
  - unitário `tests/unit/lab-free-cache-entre-abas.test.ts` inteiro (casos `REL-FIX-001 ...` de `savePatient`/`saveExam`/`deletePatient`/`deleteExam` com cópia antiga, marcador e teto em `BUSY`; `REL-FIX-008 T1` a `T8`). Como `storage.ts` não muda (AC11), este arquivo protege por construção; os E2E acima protegem o componente.
- [x] AC11. **O `catch` dos formulários e o armazenamento ficam como estão.** Leitura do diff registrada em "Medições": (i) `FreePatientForm.tsx`, `FreeExamForm.tsx`, `FreeDashboard.tsx` e `FreePatientList.tsx` não mudam (portanto os blocos `catch` de `FreePatientForm.tsx:110-121` e `FreeExamForm.tsx:170-181` ficam idênticos); (ii) nenhum arquivo de `web/src/lib/lab-free/**` muda (`storage.ts`, `types.ts`), portanto REL-FIX-001 e REL-FIX-008 ficam intactas por construção; (iii) nenhum texto visível muda ("Salvando com proteção…", `syncNotice`, `storageErrorCopy`, alertas); (iv) em `FreeLabApp.tsx` só mudam `refreshPatients` (promessa da releitura mais recente num `useRef`; os dois retornos de "ultrapassada", `:66` e `:99`, devolvem essa promessa) e `handleSavePatient` (`setShowForm(false)` sempre depois de `await refreshPatients()`; dashboard só com `true`), com a assinatura de `refreshPatients` igual.
- [x] AC12. **Escopo.** `git diff --name-only` contra a base lista só os arquivos da File List (mais o gate do @qa e a própria story); nada em `supabase/`, `web/src/app/api/`, `web/src/lib/`, `docs/clinical/`; nenhuma dependência nova.
- [x] AC13. **Gate.** Na raiz: `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes. E2E da planilha no Chromium local, contra o build de produção: `tools-functional.spec.ts`, `accessibility-keyboard.spec.ts` e `planilha-pdf-download.spec.ts` verdes, e os casos novos **10 de 10** com `--repeat-each=10 --retries=0 --workers=1` depois da correção, mais uma rodada de 10 com `--workers=2` (o "E2E Public" roda com `--workers=1`, mas a rodada paralela expõe dependência de tempo); tempo de cada caso novo registrado em "Medições" (no protótipo, 3 a 8 s). Smoke local `chromium-tablet-smoke` do teste das duas abas com `--repeat-each=5` verde. No CI do PR: "E2E Public" sem teste instável nem repetido, e os três "E2E Smoke" (Chromium tablet, Firefox, WebKit; não há Firefox nem WebKit locais) passando sem repetição. Se o estouro conhecido do Firefox no smoke das duas abas (B-26) aparecer, registra-se o run e o rastro e o @po decide; não se atribui à correção sem leitura do rastro.
- [x] AC14. **Cobertura.** O piso (`src/lib/**` 93/92/92 com folga de 42 branches e 14 funções; `src/app/api/**` 91/84/94) não muda. A correção fica em `src/components/**`, sem teste unitário novo; se o @dev extrair lógica para `src/lib/**`, todo ramo novo (aplicada, ultrapassada com a mais nova aplicando, ultrapassada com a mais nova falhando, erro) tem teste unitário e `npm run check:coverage` (em `web/`) fica verde sem baixar o piso.
- [x] AC15. **Paciente, cadeia de releituras (é o caso que distingue a opção C da A).** Mesmo início do AC2 (fila 2, `focus`, fila 4). Então `releaseN(2)` libera só a releitura do salvamento e o teste espera, por `expect.poll`, que as 2 chamadas liberadas tenham **resolvido** (a retenção expõe a contagem de liberadas resolvidas; o resto da releitura roda em microtarefas logo depois); com isso: o diálogo "Novo Paciente" **continua visível** e o texto "Este paciente foi excluído em outra aba" **não** está na página. Dispara-se outro `focus` (fila de novo em 4: a releitura anterior e a nova), libera-se tudo: o diálogo some, o título "Pet Sonda" aparece, e em **nenhum** momento do caso apareceu o alerta de "excluído" nem "Adicionar Exame" desabilitado (registrado por um `MutationObserver` no `addInitScript`, consultado no fim). No protótipo do @po: C 10/10; A mostrou o alerta 10/10; a `main` fica presa.
- [x] AC16. **Paciente, a releitura mais nova falha: tela bloqueante e o formulário não volta.** Mesmo início do AC2 (fila 2, `focus`, fila 4); `failNewest(2)` libera a releitura do salvamento e rejeita os 2 `digest` da mais nova (o `sha256` converte em `UNAVAILABLE`, `storage.ts:335-336`). Então aparece o alerta "Dados locais protegidos" e o diálogo some; ao clicar em "Tentar carregar novamente", o alerta some, "Pet Sonda" está na lista e o diálogo "Novo Paciente" **não** está na página (hoje ele reaparece vazio: 3/3 na `main` pela sonda do @po). Depois de recarregar, 1 paciente (AC8). Sem `console.error` nem `pageerror`.

## Decisões do @po (2026-12-06)

Recomendações do @sm na versão 0.1: D1 = C, D2 = não, D3 = não, D4 = AC2 a AC6, D5 = opcional, D6 = `tools-functional.spec.ts`. O @po seguiu as recomendações em D3, D5 e D6, ajustou D1 e D4 pelo que a execução mostrou e fechou D2 sem linha nova.

- **D1. Opção de correção → C + fechamento do formulário de paciente pelo resultado da gravação** (descrita em "Opções de correção"). Decidido **por execução** em protótipos descartáveis e por leitura. (a) **A espera termina:** cada releitura ultrapassada passa a esperar uma releitura **iniciada depois** dela (o contador só cresce), e a mais recente nunca espera a si mesma; com número finito de gatilhos, a cadeia termina quando a última termina. Protótipo: cadeia em duas etapas 10/10 e cinco `focus` seguidos 10/10 fecharam. Sob uma rajada contínua de eventos a espera dura o que a rajada durar, o que já é melhor que hoje (preso para sempre). (b) **Mais nova falha:** devolve `false` com `storageStatus = 'error'`, a tela bloqueante desmonta o formulário (10/10); o protótipo revelou que, só com C, o formulário **reaparece vazio** depois de "Tentar carregar novamente" (10/10, e 3/3 na `main`), daí o ajuste em `handleSavePatient` (0/10). (c) **Desmontagem:** a cadeia não cria timer nem ouvinte; as promessas pendentes são as leituras do armazenamento, que terminam sozinhas, e um `setState` em componente desmontado não tem efeito no React 19; **por leitura**, não executado. (d) **`CONFLICT` da REL-FIX-001:** os `catch` dos formulários não mudam; o único efeito é que o `await onRefresh()` do `catch` passa a esperar a releitura mais nova quando a sua é ultrapassada (milissegundos, retorno ignorado). Por execução no protótipo: o smoke das duas abas 5/5 no `chromium-tablet-smoke`, e `tools-functional`, `accessibility-keyboard` e `planilha-pdf-download` 33/33 no Chromium. **Contra A:** o estado antigo visível que o @sm previu por leitura existe, mas só quando a releitura mais nova termina depois da ultrapassada (A: alerta falso 10/10 no roteiro em duas etapas, 0/10 com liberação conjunta); C não mostra nos dois. B tem o mesmo defeito de A em `superseded` e muda o contrato de quatro componentes.
- **D2. Rede de segurança (opção D) → não, nem nesta story nem como linha nova (B-51 não é criada).** Motivos: (1) com C + fechamento, todo caminho em que `onSave`/`onSaved` resolve termina em diálogo fechado ou em formulário desmontado pela tela bloqueante, e os dois finais estão cobertos por teste (AC2 a AC6, AC15, AC16); (2) a rede exigiria um estado novo e texto novo no formulário, que ainda teria de dizer à pessoa que o dado **foi** gravado (senão "Cancelar" vira "não salvou" e a duplicata volta); (3) o caminho que de fato duplicava depois de um erro era outro (formulário reaparecendo vazio), e está tratado no D1. Reabre se aparecer um caminho novo de diálogo preso.
- **D3. Aviso falso "Dados atualizados em outra aba" → fora, linha própria B-50** (como recomendado). Não causa o travamento, muda a assinatura de `onSave`/`onSaved` e envolve texto e `role="status"`. AC9 garante que os casos novos não dependem dele.
- **D4. Casos do teste → AC2 a AC6 (paciente com `focus`, `storage` e `visibilitychange`; exame com `focus`; dois controles), mais AC15 (cadeia) e AC16 (mais nova falha).** O AC15 é o único que distingue C de A no protótipo; o AC16 trava o ajuste de `handleSavePatient`. `storage` real de outra aba fica fora (duas páginas, o mesmo tipo de sincronização da B-26). Total: 8 casos, de 3 a 8 s cada no protótipo.
- **D5. Guardrail de leitura de fonte → não.** Um teste que lê o fonte procurando "devolve a promessa da mais nova" quebra com qualquer reescrita equivalente e não prova comportamento; o AC15 e o AC16 são a defesa real.
- **D6. Onde ficam os testes → `tools-functional.spec.ts`**, num bloco `REL-FIX-015`, sem tocar em `e2e-groups`.

## Tarefas

1. ~~Resolver D1 a D6 com o @po~~ (feito na validação; ver "Decisões do @po").
2. ~~Escrever os casos novos (AC2 a AC6, AC15, AC16, com as verificações do AC8), com a retenção por sinal só neles (AC7) e `expect.poll` na fila — AC2 a AC9, AC15, AC16.~~ (feito pelo @dev; ver "Medições")
3. ~~Rodar os casos novos **antes** da correção (`--repeat-each=10 --retries=0`, Chromium, servidor de produção) e colar em "Medições" a falha 10 de 10 dos casos com gatilho e do AC16, pela razão certa, e a passagem dos controles — AC1.~~ (feito pelo @dev; ver "Medições")
4. ~~Corrigir `FreeLabApp.tsx`: `refreshPatients` (promessa da releitura mais recente num `useRef`, devolvida nos dois retornos de "ultrapassada") e `handleSavePatient` (`setShowForm(false)` sempre depois de `await refreshPatients()`) — AC11, AC12.~~ (feito pelo @dev; ver "Medições")
5. ~~Rodar os casos novos depois (10 de 10 com `--workers=1` e 10 de 10 com `--workers=2`) e os testes de não regressão do AC10; registrar a leitura do diff do AC11 — AC8, AC10, AC11, AC13.~~ (feito pelo @dev; ver "Medições")
6. ~~`npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations` na raiz; E2E da planilha local — AC13, AC14.~~ (feito pelo @dev; ver "Medições")
7. PR via @devops; ler "E2E Public" e os três "E2E Smoke" (contagens e repetições) — AC13.
8. Entregar ao orquestrador os textos da B-23 e da B-50 (ajustados ao resultado real).

## Testing

- Playwright (Chromium), servidor de produção como o `check:predeploy`; sem Firefox/WebKit locais (CI cobre os smokes). No ambiente dos agentes não há Chrome estável: o Chromium local é o headless shell em `/opt/pw-browsers/chromium_headless_shell-1243/...`, usado por `executablePath` numa config descartável fora do repositório (como fizeram o @qa e o @po); sem `npx playwright install`.
- Comando dos casos novos (de `web/`): `npx playwright test tests/e2e/tools-functional.spec.ts -g "REL-FIX-015" --project=chromium --workers=1 --repeat-each=10 --retries=0`; o nome do bloco `describe` com o prefixo `REL-FIX-015` é o que permite filtrar.
- Smoke local só no Chromium tablet (de `web/`): `npx playwright test tests/e2e/cross-browser-smoke.spec.ts --project=chromium-tablet-smoke -g "free lab prevents silent loss" --repeat-each=5 --retries=0`. Não usar `npm run test:e2e:cross-browser` para isso: o script já fixa os três projetos (`web/package.json:30`).
- Dados e consentimento: `vetdorim_analytics_consent = declined` já vem do `beforeEach` do arquivo; sem dado pessoal ou clínico real.
- Base de partida para o @dev (opcional): a sonda do @po em `/tmp/claude-0/s/414586641564/scratchpad/po-b23/probe/po-b23.spec.ts` já tem `releaseN`, `failLast` (o `failNewest` do AC7) e o `MutationObserver`; fica fora do repositório e pode sumir com a limpeza do ambiente.

## Riscos

- **Teste que passa antes da correção por fila errada.** Se a retenção pegar outro `digest` que não o da releitura do salvamento, o gatilho não prende nada e o teste não detecta o defeito. Mitigação: AC2 exige fila exatamente 2 antes e 4 depois, e AC1 exige 10 de 10 de falha pela razão certa.
- **Teste instável por sincronização.** Sem `waitForTimeout`; `expect.poll` sobre a fila. As contagens exatas (2 e 4) quebrariam se um `focus` ou `visibilitychange` **real** chegasse no meio do caso; no headless isso não ocorreu em nenhuma das 227 execuções da sonda do @po nem nas do @qa, mas, se ocorrer no CI, aparece como falha da contagem (com mensagem), não como falso verde. O `visibilitychange` sintético depende de `document.visibilityState === 'visible'`: AC4 afirma isso antes do disparo. Rodada com `--workers=2` no AC13 para expor dependência de tempo.
- **Reabrir a perda silenciosa da REL-FIX-001.** A correção não pode fechar o diálogo quando a gravação falhou (casos 5 a 7). Mitigação: os `catch` dos formulários não mudam e `handleSavePatient` só é chamado depois de `savePatient` resolver (AC10, AC11). Conferido no protótipo: smoke das duas abas 5/5.
- **Cadeia de releituras.** A promessa devolvida tem de ser a da releitura mais recente no momento em que a ultrapassagem é detectada, guardada no `ref` **antes** de qualquer `await`; nunca a própria. AC15 testa a cadeia; no protótipo, lint e typecheck passaram com a promessa em `useRef`.
- **Formulário fechado na tela de erro.** Com o ajuste de `handleSavePatient`, se a releitura falha depois de gravar, a pessoa vê a tela bloqueante e, ao recarregar os dados, a lista com o paciente, sem o diálogo. É o comportamento correto (o dado está gravado), mas não há mensagem dizendo "o paciente foi salvo"; a lista é a confirmação. AC16.
- **Estado antigo visível nas opções A e B**: medido pelo @po (A: 10/10 no roteiro em duas etapas). Afastado pela escolha de C; AC15 trava.
- **Aviso falso "outra aba" continua** nos casos ultrapassados depois da correção (a releitura que ultrapassa é `remote` e lê a gravação da própria aba como mudança). Não é regressão (já ocorre hoje, também sem diálogo preso); é a B-50.
- **Recarregar apaga o dado no teste** se o caso copiar o `addInitScript` que limpa as chaves (AC8).
- **Duplicatas já gravadas** (por quem já recadastrou depois de ficar preso) permanecem; fora de escopo.
- **Frequência real não medida** em aparelho lento: a janela é de milissegundos nesta máquina; a prioridade da story é a gravidade do efeito (duplicar dado clínico), não a frequência.
- **Firefox e WebKit** não foram medidos com a correção (só no CI, pelos smokes). Se o smoke das duas abas do Firefox estourar (B-26), vale o AC13.

## Fora de escopo

- **B-26**: estouro de 60 s do Firefox no smoke das duas abas (`cross-browser-smoke.spec.ts`). Esta story não o corrige nem o ignora (AC13).
- **B-27**: foco inicial do diálogo (`useAccessibleDialog.ts`); os helpers dos testes novos esperam o foco como os de hoje.
- Mudança do formato de armazenamento (`web/src/lib/lab-free/**`) e do lock, do marcador e da revisão (REL-FIX-001/008).
- Deduplicação de pacientes ou exames já duplicados por causa do travamento.
- O aviso "Dados atualizados em outra aba" lido na própria gravação (B-50, proposta abaixo).
- Troca do contador de geração por outro mecanismo; qualquer mudança em `FreePatientList.tsx` (excluir não tem o padrão), `FreeDashboard.tsx`, `FreePatientForm.tsx` e `FreeExamForm.tsx`.
- Rede de segurança no formulário (opção D; decisão D2).
- Medição em aparelho lento, Firefox ou WebKit.

## Limites de verificação (o que o @sm **não** executou)

- Nada foi executado: nem a sonda do @qa, nem testes, nem o app. O que está acima vem de leitura do código em `b4c675f` (as linhas de `FreeLabApp.tsx`, `FreePatientForm.tsx`, `FreeExamForm.tsx`, `FreeDashboard.tsx`, `FreePatientList.tsx` e `storage.ts` citadas pelo @qa para `4666861` coincidem com as de `b4c675f`) e do relatório e dos números do @qa, que o @sm leu mas **não** reconferiu nos `jsonl`.
- "O que a pessoa vê depois de fechar" (estado antigo visível nas opções A e B; lista com o registro novo na C) é raciocínio sobre o código, **não** observado por execução.
- Não se sabe se `visibilitychange` sintético com `document.visibilityState` visível se comporta igual no headless do CI; a sonda do @qa usou o mesmo disparo e funcionou localmente.
- Não se mediu o efeito da correção nos smokes de Firefox e WebKit (o componente alterado roda neles no teste das duas abas).
- Não se verificou se a opção C passa nos lints do projeto (regras de hooks do React 19) com uma promessa em `useRef`.

## Validação do @po (2026-12-06)

**Veredito: GO, 9/10.** Executado em cópias descartáveis de `web/` fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/po-b23/`), build de produção, `next start` na porta 3325 (derrubado ao fim, nenhum processo de pé), Chromium headless shell 1243 por `executablePath`, dados fictícios. Nada alterado em `web/` do worktree.

**Conferência por leitura (`b4c675f`).** As linhas citadas de `FreeLabApp.tsx`, `FreePatientForm.tsx`, `FreeExamForm.tsx`, `FreeDashboard.tsx`, `FreePatientList.tsx`, `storage.ts` e `useAccessibleDialog.ts` conferem. Corrigido: `FreeDashboard.tsx:60-62` (era `:60-61`), `sha256` em `storage.ts:328-339` (era `:328-336`), o `catch` de `FreeExamForm.tsx` vai até `:181` (era `:177`), as linhas do smoke são `:118-123`, e o `addInitScript` que apaga as chaves é do próprio teste `free lab spreadsheet creates a patient dashboard`, não um `beforeEach`. Os testes de não regressão do AC10 existem com esses nomes; o único E2E do `CONFLICT` (REL-FIX-001) é o smoke das duas abas; a REL-FIX-008 só tem cobertura unitária, que esta story não toca (`storage.ts` fica igual).

**Sonda do @po** (`/tmp/claude-0/s/414586641564/scratchpad/po-b23/probe/po-b23.spec.ts`; resultados em `results.jsonl` e agregação em `agg.py`, mesmo diretório). Três builds: `main` (`.next` do @qa, sem diferença em `lab-free` entre `4666861` e `b4c675f`), A (fecha ignorando o booleano) e C; mais C + fechamento, a versão decidida.

| Cenário (paciente, salvo indicação) | `main` | A | C | C + fechamento |
|---|---|---|---|---|
| Controle, retenção sem gatilho | fecha 3/3 | 10/10 | 10/10 | 10/10 |
| `focus` durante a releitura | preso 3/3 | fecha 10/10, alerta falso 0/10 | fecha 10/10 | fecha 10/10 |
| `focus` + `visibilitychange` + `storage` | preso 3/3 | fecha 10/10, alerta falso 0/10 | fecha 10/10 | — |
| Cinco `focus` seguidos | preso 3/3 | — | fecha 10/10 | — |
| Cadeia (salvamento liberado antes da mais nova; novo `focus`) | preso 3/3 | fecha antes da hora; **alerta "excluído" e "Adicionar Exame" desabilitado 10/10** | fecha 10/10, alerta 0/10 | fecha 10/10, alerta 0/10 |
| Mais nova falha (`digest` rejeitado) | tela de erro 3/3; **formulário volta vazio** depois de "Tentar carregar novamente" 3/3 | — | tela de erro 10/10; formulário volta 10/10 | tela de erro 10/10; formulário volta **0/10** |
| Exame, `focus` durante a releitura | preso 3/3 | fecha 10/10, exame na tela ao fechar | fecha 10/10, idem | fecha 10/10 |
| Exame, cadeia | preso 3/3 | — | fecha 10/10 | — |

Em todos: 1 paciente (e 1 exame) depois de recarregar, nenhum `console.error` nem `pageerror`. O aviso "Dados atualizados em outra aba" apareceu em todos os casos com gatilho, em todas as versões (B-50). Não regressão sobre C + fechamento: `tools-functional.spec.ts`, `accessibility-keyboard.spec.ts` e `planilha-pdf-download.spec.ts` 33/33 (Chromium); smoke das duas abas 5/5 (`chromium-tablet-smoke`). `eslint` do arquivo e `tsc --noEmit` verdes no protótipo. O protótipo não é a implementação: o @dev escreve a sua e os testes.

**Checklist de 10 pontos:** título claro (1/1); problema descrito com evidência (1/1); ACs testáveis (1/1, depois dos ajustes); escopo dentro e fora (1/1); dependências REL-FIX-001/008, B-22, B-26, B-27, B-32 (1/1); estimativa 0,5 d (1/1); valor (1/1); riscos (0,5/1: Firefox, WebKit e aparelho lento só serão vistos no CI ou não serão medidos); critério de pronto (AC13, gate) (1/1); alinhamento com o B-23 do plano (0,5/1: o critério literal é "pelo resultado da gravação"; a decisão atende ao objetivo, fechar sem depender de **qual** releitura aplicou e sem estado antigo na tela, e o formulário de paciente passa a fechar pela gravação mesmo quando a releitura falha, mas o diálogo ainda espera a releitura mais nova aplicar). **9/10.**

**Texto e acessibilidade:** a correção não muda nenhum texto visível nem atributo de acessibilidade; o diálogo continua fechando pelos mesmos caminhos (`setShowForm(false)` e `closeExamForm`), e a devolução de foco é a de hoje (por leitura: o desmonte do diálogo é o mesmo; os casos `K4/K6` do AC10 conferem o foco nos caminhos de fechar).

## Medições (o @dev preenche)

Ambiente (@dev, 2026-12-06): worktree `local/b23`, build de produção (`next build` + `next start` na porta 3327, variáveis públicas de Supabase fictícias), Chromium headless shell 1243 por `executablePath` numa config descartável fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/dev-b23/pw.dev-b23.config.ts`), Playwright do `web/node_modules`, `--trace off`, dados fictícios. **Não há Firefox nem WebKit locais**: os smokes desses navegadores só no CI. Saídas brutas (JSON do Playwright, resumos `*.sum`, `error-context.md` das falhas) em `/tmp/claude-0/s/414586641564/scratchpad/dev-b23/` (fora do repositório; podem sumir com a limpeza do ambiente). Servidor derrubado no fim; nenhum processo de pé na 3327.

### AC1 — antes da correção (commit de teste `7e99fb2` sobre `538127a`, `web/src` igual a `567a51c`)

`npx playwright test tests/e2e/tools-functional.spec.ts -g "REL-FIX-015" --project=chromium --workers=1 --repeat-each=10 --retries=0` (config descartável): 60 falhas, 20 passagens, 0 instáveis.

| Caso | Antes | Asserção que falhou (10 de 10 no mesmo ponto) |
|---|---|---|
| AC2 paciente, `focus` | falhou 10/10 | `expect(dialog "Novo Paciente").toBeHidden()` — recebido `visible` |
| AC3 paciente, `storage` | falhou 10/10 | idem |
| AC4 paciente, `visibilitychange` | falhou 10/10 | idem (a pré-condição `visibilityState === 'visible'` passou nas 10) |
| AC5 exame, `focus` | falhou 10/10 | `expect(dialog "Adicionar Exame Laboratorial").toBeHidden()` — recebido `visible` |
| AC15 paciente, cadeia | falhou 10/10 | `toBeHidden()` final (o meio do caso, "diálogo continua visível", passou) |
| AC16 paciente, mais nova falha | falhou 10/10 | `expect(dialog "Novo Paciente").toHaveCount(0)` depois de "Tentar carregar novamente" — recebido 1 (o diálogo voltou vazio) |
| AC6 controle paciente | passou 10/10 | — |
| AC6 controle exame | passou 10/10 | — |

Em todas as falhas as filas chegaram a 2 e a 4 antes da asserção (as esperas de fila vêm antes no caso). Evidência do botão preso, do instantâneo de acessibilidade que o Playwright grava na falha (`error-context.md`), presente nas **50 de 50** falhas dos casos com gatilho:

```
- dialog "Novo Paciente":
  - button "Fechar cadastro de paciente" [disabled]
  ...
  - button "Salvando com proteção…" [disabled]
  - button "Cancelar" [disabled]
```

No AC16, o instantâneo mostra `dialog "Novo Paciente"` de novo aberto, com `textbox "Nome do Pet (obrigatório)" [active]` vazio, sobre a lista.

### AC13 — depois da correção (commit `4b4ab6e`)

| Caso | `--workers=1`, 10 rep. | tempo (s) | `--workers=2`, 10 rep. | tempo (s) |
|---|---|---|---|---|
| AC2 paciente, `focus` | 10/10 | 2,3–3,0 | 10/10 | 1,9–3,0 |
| AC3 paciente, `storage` | 10/10 | 2,3–3,0 | 10/10 | 2,3–2,9 |
| AC4 paciente, `visibilitychange` | 10/10 | 2,5–2,8 | 10/10 | 2,4–2,9 |
| AC5 exame, `focus` | 10/10 | 3,3–4,8 | 10/10 | 3,6–5,1 |
| AC6 controle paciente | 10/10 | 2,5–2,9 | 10/10 | 2,4–2,8 |
| AC6 controle exame | 10/10 | 3,5–5,1 | 10/10 | 3,8–4,9 |
| AC15 cadeia | 10/10 | 2,3–2,9 | 10/10 | 2,6–2,9 |
| AC16 mais nova falha | 10/10 | 2,4–3,0 | 10/10 | 2,4–2,9 |

80/80 e 80/80, 0 instáveis, 0 repetições (`--retries=0`).

- **Smoke das duas abas** (`cross-browser-smoke.spec.ts`, `chromium-tablet-smoke`, `-g "free lab prevents silent loss" --repeat-each=5 --retries=0`): **5/5** (2,1–2,6 s). Firefox e WebKit: só no CI.
- **Não regressão (AC10)**, `tools-functional.spec.ts` + `accessibility-keyboard.spec.ts` + `planilha-pdf-download.spec.ts`, Chromium, `--workers=1 --retries=0`: **41/41** (33 existentes + 8 novos), entre eles `free lab spreadsheet creates a patient dashboard`, `free lab keeps the form open when local storage is unavailable`, `free lab preserves corrupt local data and blocks unsafe mutations`, os dois `K4/K6` e `gera e baixa o PDF da tabela evolutiva`. Nenhum teste existente editado: `git diff --numstat 538127a -- web/tests/e2e/tools-functional.spec.ts` = 348 inserções, 0 remoções (uma linha de `import` de `createFreePatient` no topo e o bloco novo no fim).
- **Gate local da raiz:** `npm run lint` verde; `npm run typecheck` verde; `npm test` **1158/1158** (0 falhas, 0 pulados; inclui `tests/unit/lab-free-cache-entre-abas.test.ts` inteiro) com o piso de cobertura OK — `src/lib/**` 94,04% / 93,24% / 93,97% (piso 93/92/92) e `src/app/api/**` 91,86% / 86,25% / 95,12% (piso 91/84/94), números iguais aos de antes porque nada em `src/lib/**` nem `src/app/api/**` mudou; `npm run check:migrations` PASS (45 arquivos). `coverage-floor.json` não mudou.

### AC11 — leitura do diff de produção (`git diff 538127a -- web/src`)

Um arquivo só: `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` (+21/−6). (i) `FreePatientForm.tsx`, `FreeExamForm.tsx`, `FreeDashboard.tsx` e `FreePatientList.tsx` sem diferença; (ii) nada em `web/src/lib/**`; (iii) nenhum texto visível novo ou alterado (só comentários); (iv) mudanças: `latestRefreshRef = useRef<Promise<boolean> | null>(null)`; o corpo antigo de `refreshPatients` virou `readAndApplySnapshot(requestId, source)` (mesma lógica, mesmo recuo), com os dois retornos de "ultrapassada" (antes `:66` e `:99`) devolvendo `latestRefreshRef.current ?? false`; `refreshPatients(source = 'local'): Promise<boolean>` incrementa o contador, chama `readAndApplySnapshot` e guarda a promessa no `ref` **antes de qualquer `await`** (a função externa não é `async`); `handleSavePatient` chama `setShowForm(false)` sempre depois de `await refreshPatients()` e só seleciona o paciente e abre o dashboard com `true`. A assinatura vista pelos chamadores (`(source?) => Promise<boolean>`) não mudou (`typecheck` verde, chamadores intactos). O `?? false` só seria usado se a ultrapassagem fosse detectada antes de qualquer releitura registrar a promessa, o que não acontece (a detecção vem depois de um `await` e o registro é síncrono).

### Ensaio de mutação (`/tmp/claude-0/s/414586641564/scratchpad/dev-b23/mutacoes.txt`)

Cada mutação com build de produção, casos REL-FIX-015 `--workers=2 --repeat-each=3 --retries=0`, e reversão por `git checkout`.

| Mutação | Resultado | Quem morre |
|---|---|---|
| M1: ultrapassada volta a devolver `false` | morta | AC2, AC3, AC4 (dashboard não abre), AC5 (diálogo de exame preso), AC15 — 3/3 cada |
| M2a: promessa guardada depois de um `await` (1 microtarefa) | **sobreviveu** | nenhum; equivalente na prática: a ultrapassagem só é detectada depois do `await` de `getFreeLabSnapshot`, que sempre passa pelo `digest` assíncrono (`storage.ts:334`). Distinguir exigiria duas releituras no mesmo tick sem `digest`; sem teste (não pedido) |
| M2b: promessa guardada só quando a leitura resolve | morta | AC15 (fecha antes da hora), AC16 (abre o dashboard) — 3/3 cada |
| M3: não fecha o formulário quando a releitura falha | morta | AC16 — 3/3 (o diálogo volta depois de "Tentar carregar novamente") |
| M4: ultrapassada devolve `true` na hora (semântica da opção A) | morta | AC15, AC16 — 3/3 cada |

### TEST-RF15-01 — releitura ultrapassada do salvamento que falha (2026-12-07, commit de teste `b01e8b0`)

Mesmo ambiente, porta 3338, config e script de servidor em `/tmp/claude-0/s/414586641564/scratchpad/dev-b23/it2/` (`pw.it2.config.ts`, `srv.sh`, `q4.py`). Um build de produção por variante.

- **Vermelho contra a Q4** (só o retorno de ultrapassada do `catch` de `readAndApplySnapshot` devolvendo `false`; aplicada em cópia de trabalho depois do commit do teste, `q4.diff`), casos REL-FIX-015 `--workers=1 --repeat-each=10 --retries=0`: os 2 casos novos falham **10/10** cada; os 8 anteriores passam 80/80 (a Q4 sobrevive a eles, como no gate). Exame: `expect(dialog "Adicionar Exame Laboratorial").toBeHidden()` (diálogo preso); paciente: `expect(heading "Pet Sonda").toBeVisible()` em `expectPatientDashboardWithoutStaleState` (o diálogo fecha pelo `setShowForm(false)`, mas o dashboard não abre). Depois, `git checkout -- web/src`; `git diff c8ea1b5 -- web/src` idêntico a `git diff c8ea1b5 6464c58 -- web/src` (`cmp` sem diferença).
- **Verde em HEAD**, casos REL-FIX-015 (8 anteriores + 2 novos), `--repeat-each=10 --retries=0`: **100/100** com `--workers=1` e **100/100** com `--workers=2`, 0 instáveis. Casos novos: exame 3,7–5,1 s e 3,8–5,3 s; paciente 2,5–2,8 s e 2,4–3,1 s (1 e 2 workers).
- **Não regressão:** `tools-functional.spec.ts` inteiro, Chromium, `--workers=2 --retries=0`, uma vez: **33/33**. Smoke das duas abas (`cross-browser-smoke.spec.ts`, `chromium-tablet-smoke`, `-g "free lab prevents silent loss"`), uma vez: **1/1**.
- **Gate da raiz:** `lint` 0, `typecheck` 0, `npm test` 1210/1210 com o piso OK, `check:migrations` PASS (45).
- Servidor derrubado no fim; porta 3338 livre (`curl` devolve 000) e nenhum processo `next` de pé.

### O que não foi confirmado

- Firefox e WebKit (sem navegadores locais); "E2E Public" e os três "E2E Smoke" do CI ficam para o PR (parte de CI do AC13, por isso o AC13 continua aberto).
- `visibilitychange` sintético no headless do CI (localmente a pré-condição do AC4 passou em todas as execuções: 10 antes, 20 depois, mais as rodadas de não regressão).
- Comportamento em aparelho lento (fora de escopo).
- Desmontagem com releituras pendentes: só por leitura (a cadeia não cria timer nem ouvinte), como na validação do @po.

## Dev Agent Record

**Agente:** @dev (Dex) · **Data:** 2026-12-06 · **Modo:** YOLO, TDD · **Branch:** `local/b23` (worktree), base `567a51c`.

**Commits:** `7e99fb2` (testes, vermelhos de propósito), `4b4ab6e` (correção), e o commit de docs desta atualização.

**Hashes atuais depois dos rebases (2026-12-07, `local/b23` sobre `origin/main` em `c8ea1b5`, merge do PR #76):** os hashes citados em "Medições" e na File List são os da primeira rodada, sobre `538127a`/`567a51c`; o gate do @qa cita os da rodada seguinte, sobre `11df9b1`. Correspondência com a branch atual: testes `7e99fb2` = `f986f09` = **`e30de90`**; correção `4b4ab6e` = `e4bd7e4` = **`70148e3`**; docs do @dev `3a59650` = **`90e37d4`**; gate do @qa **`6464c58`**; validação do @po **`5a58153`**. `git diff c8ea1b5 -- web/src` continua com um só arquivo, `FreeLabApp.tsx` (+21/−6), idêntico byte a byte a `git diff c8ea1b5 6464c58 -- web/src` depois do TEST-RF15-01. Gate da raiz atual: `npm test` **1210/1210** (os 1158 e 1174 anteriores eram de bases mais antigas; a diferença vem de testes unitários que chegaram pela `main`, não desta story).

**TEST-RF15-01 (2026-12-07, depois do gate CONCERNS):** commit **`b01e8b0`**, só teste (`tools-functional.spec.ts` +51/−0; `web/src` intocado).
- `RereadHold` ganhou `failOldest(n)`: desarma, rejeita as `n` chamadas retidas mais antigas com a mesma `DOMException` de `failNewest` e libera as demais pelo `digest` real. Os 8 casos anteriores e os demais testes não mudaram.
- Dois casos novos, pelo roteiro da `instruction_for_dev` do gate: **exame** (`createFreePatient`, `fillUreiaExam`, `armOnCommit`, "Salvar Exame", fila 2, `focus`, fila 4, `failOldest(2)`; o diálogo "Adicionar Exame Laboratorial" fica oculto, "Ureia" na tabela, sem o alerta "Dados locais protegidos", `expectSingleRecordAfterReload('Rex E2E', 1)`, sem erro de console) e **paciente** (o mesmo roteiro com "Salvar Paciente"; diálogo oculto, sem o alerta, `expectPatientDashboardWithoutStaleState`, `expectSingleRecordAfterReload('Pet Sonda', 0)`, sem erro de console). Nenhum helper novo além de `failOldest`.
- `[AUTO-DECISION]` Fazer o caso de paciente, que o gate dava como opcional? → sim (razão: cabe com os helpers que já existem e a Q4 também impede o dashboard do paciente; é a outra metade do ramo).
- Provas e números em "Medições", subseção "TEST-RF15-01"; evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b23/it2/` (porta 3338).

**Decisões de implementação (IDS):**
- REUSE: `createFreePatient` de `tests/e2e/a11y-scenarios.ts` (AC5 e controle do exame); padrão de `console.error`/`pageerror` de `tools-functional.spec.ts`; leitura da chave v2 como no smoke das duas abas.
- ADAPT: técnica de retenção por sinal das sondas do @qa e do @po (lida, não copiada); a implementação definitiva tipa a retenção (`RereadHold`), expõe `settled` (liberadas resolvidas) para o AC15 e nomeia `failNewest(n)` como no AC7.
- CREATE (justificado): só o bloco `REL-FIX-015` em `tools-functional.spec.ts` (D6) e a função `readAndApplySnapshot` dentro de `FreeLabApp` (separar o trabalho `async` da função externa síncrona é o que garante guardar a promessa antes de qualquer `await`).
- A função interna é um `useCallback` próprio, no mesmo recuo do corpo antigo, para o diff de produção ficar pequeno e legível; não há regra de hooks violada (o `ref` só é lido e escrito fora do render; `lint` verde).
- Os casos de paciente (AC2 a AC4, AC6, AC15) conferem também o registro do `MutationObserver` (nenhum instante com o alerta de "excluído" nem "Adicionar Exame" desabilitado); o AC15 exige isso, e nos demais é uma verificação a mais, coerente com o AC2 ("não está na página"). Nenhuma asserção sobre o aviso "Dados atualizados em outra aba" (AC9).
- `[AUTO-DECISION]` Como provar "a lista mostra um só paciente" (AC8)? → `getByRole('button', { name: /^Abrir paciente / })` com contagem 1 e o nome exato do caso (razão: é o rótulo acessível de cada linha da lista, `FreePatientList.tsx`).
- `[AUTO-DECISION]` Evidência do botão "Salvando com proteção…" no AC1 sem asserção extra que mudaria o ponto de falha → instantâneo de acessibilidade que o Playwright grava na falha (`error-context.md`), 50/50 (razão: o AC1 exige que a falha seja o `toBeHidden`).

**Ferramentas e ambiente:** Playwright 1.61.1 do `web/node_modules`, Chromium headless shell 1243 por `executablePath`, config e script de servidor descartáveis fora do repositório (`dev-b23/`), porta 3327. Sem `npm install` nem `playwright install`.

**Desvios:** nenhum em relação aos ACs. Observação: a linha de `import { createFreePatient } from './a11y-scenarios'` foi inserida no topo de `tools-functional.spec.ts` (inserção; nenhum teste existente tocado).

**Não executado:** CodeRabbit (o CLI configurado roda em WSL de outra máquina e não existe neste ambiente); CI do PR (Tarefa 7, com o @devops).

## QA Results

**Gate: PASS** (@qa Quinn, 2026-12-07, iteração 2, reconferência) · mesmo arquivo de gate · base `33929ce`, cabeça revisada `da5faa1` (branch rebaseada; correspondência de hashes conferida por `git patch-id` no gate, `head_correspondencia`).

Refeito pelo @qa por execução (build de produção por variante, `next start` na 3348, Chromium headless shell 1243, `--retries=0`; evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b23/it2/`):

| Verificação | Resultado |
|---|---|
| Escopo da iteração 2 (`git diff 183ced4 da5faa1`) | só `tools-functional.spec.ts` (+51/−0, só acréscimos; os 8 casos anteriores e os demais testes intactos) e a story; `web/src` sem diff; `git diff 33929ce -- web/src` só `FreeLabApp.tsx`, idêntico ao diff de produção da iteração 1 |
| Casos novos (TEST-RF15-01) | exercitam o retorno de ultrapassada do `catch` (`FreeLabApp.tsx:102`): `failOldest(2)` rejeita as duas leituras da releitura do salvamento depois de o `focus` ultrapassá-la, e a mais nova aplica; asserções certas |
| Vermelho contra a Q4 | os 2 casos novos falham 10/10 (1 worker) e 5/5 (2 workers) cada: exame no `toBeHidden` do diálogo, paciente no heading "Pet Sonda"; os 8 anteriores passam; `web/src` restaurado, `git status` limpo |
| Verde em HEAD (10 casos, `--repeat-each=10`) | 100/100 com `--workers=1` e 100/100 com `--workers=2`, 0 instáveis |
| Não regressão (uma vez) | `tools-functional.spec.ts` 33/33; smoke `chromium-tablet-smoke` 3/3 (inclui o das duas abas) |
| Mutações (10 casos, 3 repetições) | M1, M2b, M3, M4, Q4 e Q8 (o `catch` devolve `true` sempre) mortas; **Q7** (o retorno de ultrapassada do `catch` devolve `true` na hora) sobrevive 30/30, não equivalente (sonda S4 do @qa a mata 3/3) |
| Gate da raiz | `lint` 0, `typecheck` 0, `npm test` 1240/1240 com "Piso de cobertura: OK.", `check:migrations` PASS (45) |

Achados: **TEST-RF15-01 resolvido**. **TEST-RF15-02** (baixo, não bloqueante, decisão do @po): a Q7 sobrevive; uma regressão desse tipo não prende diálogo nem perde ou duplica registro, só abre o dashboard em vez da lista quando a releitura do salvamento e a mais nova falham. INFO-RF15-04 (os casos novos não afirmam que a rejeição aconteceu) e DOC-RF15-01 (o Dev Agent Record cita hashes do rebase intermediário: `b01e8b0` = `44997b6`, `6464c58` = `183ced4`, base `c8ea1b5` → `33929ce`).

Condições: **COND-RF15-02 cumprida**. **COND-RF15-01** reescrita e aberta até o CI do PR: o merge para e volta ao @qa com qualquer falha ou repetição em `tools-functional.spec.ts` ou no teste das duas abas no Chromium tablet e no WebKit, ou, no Firefox, com falha nas duas tentativas, falha de asserção, estouro parado em `cross-browser-smoke.spec.ts:105` (envio dos formulários) ou depois, ou parada não determinável; segue pela regra do dono, com registro na B-26, se no Firefox o teste das duas abas só repetir por estouro parado antes da linha 105 (como a quinta ocorrência, em `pageA.reload()` na linha 60). As linhas B-23 e B-50 propostas abaixo precisam de ajuste; o texto corrigido está no gate (`closure_proposals.plano`).

**Iteração 1 — Gate: CONCERNS** (@qa Quinn, 2026-12-06, iteração 1) · arquivo: `docs/qa/gates/REL-FIX-015-dialogo-de-cadastro-da-planilha-publica-fica-preso-quando-a-releitura-e-ultrapassada.yml` · base `11df9b1`, cabeça revisada `3a59650`.

Refeito pelo @qa por execução (build de produção com as variáveis fictícias do CI, `next start` na 3328, Chromium headless shell 1243, `--retries=0`, `--trace off`; evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b23/gate/`):

| Verificação | Resultado |
|---|---|
| Escopo (`git diff 11df9b1 --stat`) | story, `FreeLabApp.tsx` (+21/−6), `tools-functional.spec.ts` (+348/−0, só o `import` e o bloco novo); nada em `lib/lab-free/**`, API, banco |
| Vermelho (`FreeLabApp.tsx` de `11df9b1`, spec novo, `--repeat-each=5 --workers=1`) | AC2, AC3, AC4, AC5, AC15 e AC16 falham 5/5 cada na asserção certa; botão "Salvando com proteção…" desabilitado nas 25 falhas com gatilho; controles do AC6 5/5 |
| Verde (HEAD, `--repeat-each=10`) | 80/80 com `--workers=1` e 80/80 com `--workers=2`, 0 instáveis; casos de 2,0 a 4,7 s |
| Não regressão (`tools-functional` inteiro, `accessibility-keyboard`, `planilha-pdf-download`, `--repeat-each=5`) | 205/205 (41 × 5), incluindo os testes da REL-FIX-001 citados no AC10 e os dois K4/K6 |
| Smoke das duas abas (`chromium-tablet-smoke`, `--repeat-each=5`) | 5/5 |
| Gate da raiz | `lint` 0, `typecheck` 0, `npm test` 1174/1174 com o piso OK, `check:migrations` PASS (45) |
| Mutações (build próprio cada, 3 repetições) | M1, M2b, M3, M4, Q1 (dashboard com `false`), Q2 (`ref` nunca atualizado), Q3 (fecha antes de esperar) e Q5 mortas; M2a equivalente por argumento; **Q4 (só o retorno de ultrapassada do `catch`, `:102`, volta a `false`) sobrevive 24/24** |

Revisão de código: sem ciclo nem autoespera (a promessa devolvida é sempre de uma releitura de id maior, registrada de forma síncrona; `readAndApplySnapshot` não rejeita); desmontagem com releituras pendentes conferida por execução (sonda S3, 5/5, sem erro de console); só `handleSavePatient` e o `onSaved` do `FreeDashboard` leem o booleano, e nenhum chamador usava o `false` de ultrapassada como sinal deliberado; perda silenciosa da REL-FIX-001 intacta (`catch` dos formulários sem diff, smoke 5/5); foco sem caminho novo (por leitura).

Achados: **TEST-RF15-01** (baixo, não bloqueante): o ramo "releitura do salvamento falha e a mais nova aplica" não tem teste; com a Q4 a sonda do @qa prende de novo o diálogo de exame (3/3) e impede o dashboard do paciente (3/3); HEAD passa 5/5. Instrução exata para o @dev no gate (`failOldest(n)` e um caso de exame, vermelho contra a Q4). INFO-RF15-01 (M2a equivalente), INFO-RF15-02 (rajada contínua espera a última releitura), INFO-RF15-03 (foco depois de "Tentar carregar novamente", anterior à story).

Condições: **COND-RF15-01** (CI do PR verde na primeira tentativa, sem teste instável nos testes que o PR toca; B-26 do Firefox registrado e avaliado pelo rastro) e **COND-RF15-02** (TEST-RF15-01 resolvido ou aceito por escrito pelo @po). Proposta de fechamento parcial do REL-RF5-03 (gate da REL-FIX-005): parte B-23 fechada, parte B-26 aberta.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B) depois da validação do @po e do merge, ajustando ao resultado real. Esta story não edita o plano. Os números B-48 e B-49 já estão em uso; a linha nova começa em **B-50**.

**Substituto da linha B-23:**

| B-23 | **Reproduzido em 2026-12-06** pelo `@qa` (sonda descartável, Chromium, retenção de `crypto.subtle.digest` por sinal: diálogo "Novo Paciente" preso 50/50 com `focus`, `visibilitychange` ou `storage` (sintético e real, de outra aba) durante a releitura do salvamento, e o de exame 10/10; controles 0/20; **sem atraso artificial 0/170**, janela de milissegundos: defeito real, raro em uso humano). Preso: botão em "Salvando com proteção…", Cancelar, X e `Esc` desabilitados; o dado está gravado e recadastrar duplica (3/3). Causa: `FreeLabApp.tsx:153-160` (`handleSavePatient`) e `FreeDashboard.tsx:248-250` (`onSaved`) só fecham se `refreshPatients()` devolve `true`, e `refreshPatients` (`:62-104`) devolve `false` quando é ultrapassada por outra releitura (`:66`); `FreePatientForm.tsx:110-112` e `FreeExamForm.tsx:170-172` só zeram `saving` no `catch`. Achado do `@po` na validação: se a releitura falha depois de gravar, o formulário de paciente reaparece vazio depois de "Tentar carregar novamente" (3/3). Story `REL-FIX-015` (Ready, GO 9/10; decisão: a releitura ultrapassada devolve o resultado da mais recente e o formulário de paciente fecha pela gravação; protótipos do `@po`: a opção A mostrava o alerta falso de "excluído em outra aba" 10/10 num roteiro em cadeia, a escolhida 0/10; sem mexer em `storage.ts` nem nos `catch` dos formulários; rede de segurança no formulário descartada) | `@dev` `@qa` | REL-FIX-001, REL-FIX-008; B-22 concluída | 0,5 d | Diálogo de paciente e de exame fecha com a releitura ultrapassada (`focus`, `storage`, `visibilitychange`, cadeia), sem alerta falso de "excluído"; com a releitura falhando, tela bloqueante e o formulário não volta; 1 registro depois de recarregar, sem erro de console; casos novos 10 de 10 depois e 10 de 10 de falha antes (`--repeat-each=10 --retries=0`), controles verdes; testes da REL-FIX-001 e da REL-FIX-008 verdes sem edição; "E2E Public" e os três smokes do CI sem repetição |

**Linha nova B-50:**

| B-50 | Planilha pública, aviso falso "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." depois de salvar na **própria** aba (`FreeLabApp.tsx:67-69` e `:89-95`, `refreshPatients('remote')`): uma releitura disparada por `focus`, `visibilitychange` ou `storage` entre o `setItem` e a aplicação da releitura do salvamento compara o `storageToken` com o último aplicado, lê a gravação da própria aba como mudança e mostra o aviso (`role="status"`). Reproduzido pelo `@qa` em 2026-12-06 (relatório B-23, seção 4): 10/10 com o diálogo preso e também sem ele (gatilho em microtarefa e em `setTimeout` de 0 ms; 12/60 com `focus` de 0 a 16 ms), sem erro de console; não causa o travamento da B-23 e continua depois da correção (protótipo do `@po`: em todos os casos com gatilho). Direção possível, a decidir: o formulário passa o snapshot da gravação ao app e `appliedStorageTokenRef` é atualizado antes da releitura (muda a assinatura de `onSave`/`onSaved`) | `@sm` (story), `@po`, `@dev`, `@qa` | REL-FIX-015 (mesmo arquivo) | 0,25 d | Salvar na própria aba nunca mostra o aviso, com teste que falha antes e passa depois; o aviso continua aparecendo quando outra aba grava de fato (cross-tab real) |

**B-51:** não criada (decisão D2). O número fica livre.

## File List

Prevista pelo @sm, atualizada pelo @dev em 2026-12-06:

| Arquivo | Ação |
|---|---|
| `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` | Modificado (@dev, `4b4ab6e`): `latestRefreshRef`; corpo de `refreshPatients` movido para `readAndApplySnapshot`, com a releitura ultrapassada devolvendo a promessa da mais recente (opção C); `refreshPatients` guarda a promessa antes de qualquer `await`; `handleSavePatient` fecha o formulário sempre depois de `await refreshPatients()` e só abre o dashboard com `true`; assinatura de `refreshPatients` igual |
| `web/tests/e2e/tools-functional.spec.ts` | Modificado (@dev, `7e99fb2`): `import` de `createFreePatient` e bloco `REL-FIX-015 diálogo de cadastro com a releitura ultrapassada` com 8 casos (AC2 a AC6, AC15, AC16, verificações do AC8) e a retenção por sinal só neles (AC7); 348 inserções, 0 remoções. Depois do gate (@dev, `b01e8b0`, TEST-RF15-01): `failOldest(n)` no `RereadHold` e 2 casos (exame e paciente); 51 inserções, 0 remoções |
| `docs/qa/gates/REL-FIX-015-dialogo-de-cadastro-da-planilha-publica-fica-preso-quando-a-releitura-e-ultrapassada.yml` | A criar (@qa) |
| `docs/stories/REL-FIX-015.dialogo-de-cadastro-da-planilha-publica-fica-preso-quando-a-releitura-e-ultrapassada.md` | Criado (@sm); validado (@po); atualizado pelo @dev (status InReview, checkboxes, Tarefas, Medições, Dev Agent Record, File List, Change Log); QA Results com o @qa |

Não previstos (conferir no AC11 e no AC12): `FreePatientForm.tsx`, `FreeExamForm.tsx`, `FreeDashboard.tsx`, `FreePatientList.tsx`, `web/src/lib/lab-free/**`, `web/tests/e2e-groups.json`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-23 do plano, da reprodução do @qa (50/50 e 10/10 com a releitura retida, 0/170 sem atraso) e da leitura do código em `b4c675f`. Opções A, B, C (e D como complemento), tabela de casos e linhas B-23, B-50 e B-51 propostas. Status: Draft. Decisões D1 a D6 para o @po | @sm (River) |
| 2026-12-06 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. Decisões: D1 = C + fechamento do formulário de paciente pela gravação (achado por execução: o formulário reaparecia vazio depois de "Tentar carregar novamente"); D2 = sem rede de segurança e sem B-51; D3 = B-50 à parte; D4 = AC2 a AC6 mais AC15 (cadeia) e AC16 (mais nova falha); D5 = sem guardrail de fonte; D6 = `tools-functional.spec.ts`. Corrigidas citações de linha (`FreeDashboard.tsx:60-62`, `storage.ts:328-339`, `FreeExamForm.tsx:170-181`, smoke `:118-123`) e a armadilha do AC8; AC2 e AC5 esperam o foco inicial (B-32); AC4 afirma `visibilityState`; AC13 com rodada `--workers=2` e comando de smoke corrigido; tabela de casos com 2b e casos 3/4 atualizados; seção "Validação do @po" com a sonda e os protótipos | @po (Pax) |
| 2026-12-06 | 0.3 | Implementada com TDD — Status: Ready → InReview. Testes `7e99fb2` (8 casos REL-FIX-015; antes: gatilhos e AC16 falham 10/10 pela asserção certa, controles 10/10), correção `4b4ab6e` em `FreeLabApp.tsx` (depois: 80/80 com `--workers=1` e 80/80 com `--workers=2`); smoke das duas abas 5/5; não regressão 41/41; gate local verde (1158 testes, piso OK); mutação 4 de 5 mortas, 1 equivalente na prática. AC13 aberto até o CI do PR | @dev (Dex) |
| 2026-12-06 | 0.4 | Gate do @qa: **CONCERNS**. Vermelho refeito (gatilhos e AC16 5/5, controles 5/5), verde 80/80 (1 worker) e 80/80 (2 workers), não regressão 205/205, smoke 5/5, gate da raiz verde (1174). Mutações: 8 de 9 mortas, M2a equivalente, Q4 sobrevive (TEST-RF15-01: ramo `catch` de ultrapassada sem teste). Condições COND-RF15-01 (CI do PR) e COND-RF15-02 (TEST-RF15-01). Status segue InReview | @qa (Quinn) |
| 2026-12-07 | 0.5 | TEST-RF15-01 corrigido, só teste (`b01e8b0`): `failOldest(n)` no `RereadHold` e 2 casos (exame e paciente) com a releitura ultrapassada do salvamento falhando e a mais nova aplicando. Vermelho contra a Q4 10/10 em cada caso novo (diálogo de exame preso; dashboard do paciente não abre), `web/src` restaurado e igual ao da correção; verde 100/100 com 1 e com 2 workers; `tools-functional` 33/33; smoke 1/1; gate da raiz verde (1210). Hashes atualizados no Dev Agent Record depois do rebase sobre `c8ea1b5`. Status segue InReview, aguardando a reconferência do @qa | @dev (Dex) |
| 2026-12-07 | 0.6 | Reconferência do @qa (iteração 2): **PASS**. TEST-RF15-01 resolvido (Q4 mata os 2 casos novos 10/10 e 5/5 cada; verde 100/100 com 1 e com 2 workers; `tools-functional` 33/33; smoke 3/3; gate da raiz verde, 1240). Novo: TEST-RF15-02 (baixo, Q7 sobrevive, decisão do @po), INFO-RF15-04, DOC-RF15-01. COND-RF15-02 cumprida; COND-RF15-01 reescrita com perfis objetivos para o Firefox (B-26) e aberta até o CI do PR. Textos de plano B-23 e B-50 corrigidos no gate. Status segue InReview | @qa (Quinn) |
| 2026-12-07 | 1.0 | PR #80 mesclado (`9567778`); CI do PR: run `47730513494` (`pull_request`, cabeça `4a6c42c`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1269 testes, `src/lib/**` 94.10%, 93.34% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped (os 10 casos novos incluídos); "E2E Smoke" 3 passed em cada um dos três navegadores. CI do `main`, run `47731288274` (`push`, `9567778`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1269 testes, "E2E Public" 188 passed, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. AC13 marcado pelo orquestrador (gate local 1269/1269 na branch do PR e CI do PR). Plano atualizado (B-23 Concluída; linha B-50 nova; decisão sobre o pré-requisito registrada na B-26); anotação de fechamento parcial do REL-RF5-03 no gate da REL-FIX-005. Os hashes citados acima são anteriores aos rebases e ficam como histórico (DOC-RF15-01); valem os do gate e do PR. Status: Done | orquestrador (@devops) |
