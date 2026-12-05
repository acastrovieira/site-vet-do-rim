# REL-FIX-001 — Planilha pública: a aba perdedora nunca perde o rascunho em silêncio

**Status:** Done
**Tipo:** correção de defeito de confiabilidade (SDC) · **Data:** 2026-12-05
**Origem:** achado REL-005 (high, `status: open`) e bloco `flaky_test` de `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml` (`:452-464` e `:533-550`). No plano: tarefa B-02 de `docs/plano-conclusao-2026-12.md:62` ("REL-005 (high): perda silenciosa de rascunho entre abas na planilha. Pronto quando: teste estável 10/10; smoke pode virar obrigatório"). Convenção de ID: a mesma de `LAB-FIX-00N` e `AUTH-FIX-001` (`{área}-FIX-{nº}`); não existia `REL-FIX-*`.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P a M (até 1 dia, a mesma da B-02; a maior parte é achar a causa raiz), sem banco, API nem servidor.

## Problema

A planilha laboratorial **pública** (`/ferramentas/planilha-laboratorial`) guarda tudo só no `localStorage` do navegador (chave `vetdorim_free_state_v2`, `web/src/lib/lab-free/storage.ts:18`; texto na tela "Seus dados ficam salvos neste navegador (localStorage)", `web/src/components/ferramentas/lab-free/FreeLabApp.tsx:248`), sem servidor nem banco. A gravação passa por um lock Web Locks de nome `vetdorim:free-lab:state` (`storage.ts:19`, `withMutationLock` em `:472-494`) e exige a revisão que a pessoa estava vendo (`savePatient(patient, expectedRevision)`, `:500-519`; `assertExpectedRevision`, `:418`). Quem perde a corrida recebe `FreeLabStorageError('CONFLICT')`, e o formulário mostra o texto "Os dados foram alterados em outra aba. Seu rascunho foi preservado; revise os dados atualizados e confirme novamente." (`storage.ts:67-69`; tratado em `FreePatientForm.tsx:117-120`).

O teste `web/tests/e2e/cross-browser-smoke.spec.ts:49-133` (`free lab prevents silent loss when two tabs save the same revision`) protege exatamente isso e é **intermitente**: 3/10 falhas no HEAD da época (build de produção `df056b8`) e 2/10 na base `a67c640`; também visto no Firefox (run `46971935232`, timeout de 60 s na 1ª tentativa, verde só pelo `retries: 2` do CI, `web/playwright.config.ts:41`).

Medição do @qa (gate, `flaky_test.root_cause_probe`): numa cópia temporária do teste com diagnóstico, em **6 de 10** repetições os dois diálogos fecharam, o armazenamento ficou com `revision 1` e 1 paciente, as duas abas mostraram só um paciente e **nenhuma mostrou o alerta de conflito**. O rascunho da aba perdedora some em silêncio. Nas outras 4, o fluxo foi o esperado. Para o @qa não é corrida do teste: é defeito de produto em `storage.ts` e/ou `FreeLabApp.tsx` (o gate cita só esses dois; o formulário `FreePatientForm.tsx` também está no caminho, ver Dev Notes).

## Valor

Dado clínico local (nome do pet e do tutor, depois exames) digitado e dado como salvo some sem aviso. É a promessa central da planilha: nada se perde sem a pessoa saber. Além disso, o smoke "E2E Smoke (chromium-tablet-smoke)" é candidato a check obrigatório da `main` e hoje sai verde com "flaky", escondendo o defeito (REL-005, `finding`). Corrigir o produto, sem enfraquecer o teste, é o que permite ao dono decidir sobre o check (A-09).

## Comportamento esperado (só o que o achado e o spec já definem)

- Quando duas abas tentam salvar sobre a mesma revisão, **uma** grava (revisão 1, 1 paciente) e a outra **não perde o rascunho em silêncio**: o diálogo dela **não fecha** como se tivesse salvo e mostra o alerta com o texto que o spec espera: `alterados em outra aba` (`cross-browser-smoke.spec.ts:119`; texto completo em `storage.ts:68`).
- O rascunho continua no formulário; ao confirmar de novo, o spec espera revisão 2 com 2 pacientes e o diálogo fechado (`:120-128`). Isso já é o comportamento do spec; nada novo.
- Sem fluxo novo de mesclagem. As dúvidas de produto foram decididas pelo @po (ver "Decisões do @po").
- Sem mudança de banco, API, migration nem de formato do armazenamento v2.

## Critérios de aceite

- [x] AC1. **Reprodução mensurável antes de mexer.** O @dev gera o build de produção do HEAD (`npm --prefix web run build`; o `.next` existente pode estar defasado) e roda o teste existente **sem alteração** com o comando de referência abaixo, no mínimo 10 repetições, e registra em "Medições" a contagem de falhas e o hash do HEAD. Sem aumentar timeout, sem retry, sem alterar o teste.
  ```bash
  cd web && PORT=3312 PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 PLAYWRIGHT_USE_PRODUCTION_SERVER=1 \
    npx playwright test tests/e2e/cross-browser-smoke.spec.ts --project=chromium-tablet-smoke \
    -g "free lab prevents silent loss" --repeat-each=10 --retries=0 --workers=1
  ```
  `--workers=1` e build de produção são as mesmas condições do job "E2E Smoke" do CI (`.github/workflows/ci.yml:417`). Firefox e webkit **não estão instalados neste ambiente** (`/opt/pw-browsers` só tem chromium e `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`): não rodar `playwright install`; registrar "não executado localmente" e seguir o AC5.
- [x] AC2. **Causa raiz com evidência, registrada antes da correção.** A story passa a ter, na seção "Causa raiz", o caminho de código exato (arquivo:linha) que fecha o diálogo sem persistir nem alertar, a evidência (log ou asserção de diagnóstico, em cópia descartável fora do repositório, sem conteúdo clínico), a sequência de eventos que leva à perda e por que ela é intermitente (o que decide qual ordem acontece em cada execução). Também registra as hipóteses descartadas e por quê. Nenhum código de produção é alterado antes deste registro.
- [x] AC3. **Teste determinístico da causa raiz.** Um teste novo, versionado no repositório, que reproduz a sequência de eventos descrita no AC2 e cumpre **todos** os pontos:
  1. **Ordem forçada, não esperada.** A ordem dos eventos é imposta por mecanismo explícito (por exemplo, promessa controlada, lock segurado e liberado pelo teste, `localStorage`/`navigator.locks` simulados, evento `storage`/`focus` disparado em ponto definido). É proibido depender de tempo para obter a ordem: nada de `waitForTimeout`, `setTimeout`/sleep, timeout maior ou repetição até "pegar" a corrida. A seção "Medições" descreve em uma ou duas frases como a ordem é forçada.
  2. **Falha sempre antes.** Rodado contra o código de produção **sem** a correção (HEAD do AC1, ou a correção revertida localmente), falha em **10/10** execuções (`--repeat-each=10 --retries=0` no E2E; 10 execuções do arquivo no unitário), e falha **pela asserção do comportamento** (diálogo da aba perdedora fechado sem gravar e/ou sem alerta), não por timeout, erro de seletor ou erro de montagem. A saída da falha (mensagem da asserção) fica registrada.
  3. **Passa sempre depois.** Com a correção, passa em 10/10.
  4. **Asserta o comportamento visível ou o contrato público**, não um detalhe interno da correção: perdedora com diálogo aberto, alerta `alterados em outra aba` e rascunho preservado no formulário (E2E ou teste de componente), ou o contrato equivalente da função envolvida (unitário).
  
  Pode ser unitário (estilo de `web/tests/unit/frontend-safety.test.ts:883`) se a sequência puder ser forçada sem navegador; senão E2E novo em `web/tests/e2e/` (num grupo de `web/tests/e2e-groups.json` que rode no CI). O teste intermitente existente sozinho não atende este AC. Um teste que passe antes da correção em qualquer das 10 execuções **não** atende este AC.
- [x] AC4. **Correção do defeito.** Na corrida de duas abas sobre a mesma revisão, a aba que não grava não fecha o diálogo sem persistir e mostra o alerta `alterados em outra aba`, com o rascunho preservado. Nenhum caminho de código fecha o diálogo de "Novo Paciente" sem que `savePatient` tenha resolvido com sucesso (a conferir pelo @dev em `FreePatientForm.tsx:99-121` e `FreeLabApp.tsx:153-160`). As outras mutações com revisão esperada (`saveExam` em `FreeExamForm.tsx:168`, `deletePatient` em `FreePatientList.tsx:91`, `deleteExam` em `FreeEvolutionTable.tsx:74`; `storage.ts:521-585`) seguem a decisão 2 do @po: se a causa raiz for a mesma e a correção estiver no ponto comum, entram aqui, com teste determinístico por operação afetada; se exigirem mudança separada por operação, ficam fora e o @dev registra em "Causa raiz" quais operações são afetadas e o risco, para virar item de backlog.
- [x] AC5. **Estabilidade 10/10, com o teste existente intacto.** Depois da correção, `cross-browser-smoke.spec.ts › free lab prevents silent loss when two tabs save the same revision` passa **10/10** com o comando de referência do AC1 (`--retries=0`, `chromium-tablet-smoke`, build de produção da correção). Contagem registrada ao lado da contagem "antes" do AC1.
  - O corpo do teste existente **não muda**: `git diff` de `web/tests/e2e/cross-browser-smoke.spec.ts` contra o commit da story fica vazio. Também não mudam `timeout`, `expect.timeout` nem `retries` em `web/playwright.config.ts`.
  - Se o @dev concluir que o próprio teste tem um defeito real (além do defeito de produto), ele **não corrige**: para, registra a evidência (asserção, execução, por que o teste está errado) e devolve ao @po. Só segue com nova versão da story.
  - Firefox e webkit não rodam neste ambiente (AC1). Ficam como verificação do @qa no CI: no run da branch, o teste deve passar **na primeira tentativa** nos três jobs "E2E Smoke" (sem marcação "flaky"). Se não for possível conferir, o @qa registra como pendência no gate.
- [x] AC6. **Sem regressão.** Os demais testes da planilha pública continuam verdes: unitários `web/tests/unit/lab-free-integrity.test.ts`, `web/tests/unit/frontend-safety.test.ts`, `web/tests/unit/iter005-planilha-a11y.test.ts` (já cobertos pelo `npm test`); E2E `web/tests/e2e/tools-functional.spec.ts` (casos da planilha, `:166`, `:214`, `:233`, `:285`), `planilha-pdf-download.spec.ts`, `public-flows.spec.ts`, `mobile-layout.spec.ts`, `accessibility-keyboard.spec.ts` e o resto de `cross-browser-smoke.spec.ts`. Lista conferida pelo @po com `grep -rln "lab-free\|planilha-laboratorial" web/tests` em 2026-12-05; o @dev reconfere e registra os arquivos efetivamente rodados.
- [x] AC7. Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes (na raiz).
- [ ] AC8. **Critério de parada (sem paliativo).** Se, depois de investigação sistemática (hipóteses registradas, uma variável por vez) dentro do orçamento da estimativa (até 1 dia de trabalho), o @dev não conseguir reproduzir a falha (AC1 com 0/10 em duas rodadas) ou não chegar a uma causa raiz demonstrada (AC2), ele **para**: não altera código de produção, não entrega correção especulativa nem mudança "defensiva" sem prova, registra em "Causa raiz" o que foi medido, as hipóteses descartadas com a evidência de cada uma e o que falta para avançar, e devolve ao @po. Uma correção cujo teste do AC3 não falhe 10/10 antes é tratada como paliativo e também aciona este critério.

## Definição de pronto

AC1 a AC7 marcados com evidência registrada na story: contagem antes (AC1), causa raiz (AC2), teste determinístico com 10/10 falhas antes e 10/10 aprovações depois e o mecanismo que força a ordem (AC3), contagem 10/10 depois com o teste existente intacto (AC5) e gates verdes (AC7). "Coberto" ou "estável" sem execução real e sem contagem não conta. Se o AC8 for acionado, a story **não** fica pronta: volta ao @po com o relatório de investigação.

**Proibições explícitas** (qualquer uma reprova o gate): alterar o corpo de `cross-browser-smoke.spec.ts`; aumentar `timeout`, `expect.timeout` ou `retries`; adicionar retry, espera fixa ou repetição em código de produção ou de teste para "ganhar" a corrida; aumentar `LOCK_TIMEOUT_MS` sem que a causa raiz o aponte.

## Dependências

- Nenhuma story bloqueante.
- Ambiente (conferido pelo @po em 2026-12-05): Playwright instalado (`web/node_modules/.bin/playwright`); fora do CI o projeto `chromium-tablet-smoke` usa o canal `chrome` (`web/playwright.config.ts:7`), atendido por `/usr/bin/google-chrome` (Chrome for Testing). Firefox e webkit ausentes (`/opt/pw-browsers` só com chromium). Sem sessão, banco nem Docker: a planilha pública não precisa. O servidor de produção local registra `NEXT_PUBLIC_SUPABASE_URL is not configured` no log do WebServer; é ruído de outras rotas e não impede a planilha. Uma execução de sondagem do @po com o comando do AC1 sobre um `.next` defasado (build de 2026-12-04) deu **1 falha em 3**, ou seja, o defeito é reproduzível aqui; não substitui a medição do AC1.
- Depois da correção, o @devops pode avaliar `retries` do job "E2E Smoke" e a política "flaky conta como falha" (A-09, fora desta story).

## Tarefas

1. Gerar o build de produção do HEAD e medir a taxa de falha com o comando do AC1 (`--retries=0`, 10 repetições ou mais) — AC1.
2. Depurar de forma sistemática em cópia descartável (hipóteses, uma variável por vez), achar a causa raiz e registrá-la com as hipóteses descartadas — AC2. Se não houver reprodução ou causa demonstrada dentro do orçamento, parar e devolver — AC8.
3. Escrever o teste determinístico e vê-lo falhar 10/10 contra o código sem correção, pela asserção de comportamento — AC3.
4. Corrigir o caminho de código identificado (e as operações do AC4 que compartilham a causa) — AC4.
5. Rodar o teste determinístico (10/10 passa), o teste existente 10/10 sem alteração e a regressão da planilha — AC3, AC5, AC6.
6. Gates e registro na story — AC7.

## Riscos

- **Correção que só mascara:** esperar mais, repetir ou aliviar o teste deixa o smoke verde e a perda real. Mitigação: AC2, AC3 e a proibição explícita.
- **Corrida difícil de forçar sem navegador:** se não der no unitário, o E2E precisa controlar a ordem dos eventos, não depender de tempo. Mitigação: AC3 aceita as duas formas, exigindo falha determinística antes.
- **Mexer no lock (3 s, `storage.ts:23`) por reflexo:** pode trocar perda silenciosa por `BUSY`. Mitigação: causa raiz primeiro (AC2).
- **Corrigir só chromium:** o defeito também apareceu no Firefox. Mitigação: firefox e webkit não rodam neste ambiente; o AC5 manda o @qa conferir no CI que o teste passa na primeira tentativa nos três jobs "E2E Smoke".

## Fora de escopo

- Tornar o check de smoke obrigatório na `main` e a política "flaky conta como falha" (@devops e dono, tarefa A-09).
- A planilha do `/lab` autenticado (outro armazenamento, com banco).
- TEST-005.
- Fluxo novo de mesclagem ou de recuperação do rascunho além do que o spec já espera.
- Qualquer mudança em produção, banco, API ou migration.
- Mudar o formato do armazenamento v2 ou as chaves v1.

## Dev Notes (conferido por leitura rápida, 2026-12-05; a causa raiz é trabalho do @dev)

- Confirmado: planilha pública só com `localStorage`; chaves em `storage.ts:16-18`; lock em `:19`, `:472-494`; conflito em `:67-69` e `:418`; gravação com revisão esperada em `:500-519`.
- Caminho do diálogo "Novo Paciente": `FreePatientForm.tsx:85-122` chama `savePatient(patient, revision)` (`:108`) e depois `onSave` (`:109`); em erro `CONFLICT` mostra o alerta e chama `onRefresh()` (`:117-120`). O pai fecha o diálogo em `FreeLabApp.tsx:153-160` (`handleSavePatient`: só fecha se `refreshPatients()` devolver `true`).
- `refreshPatients` (`FreeLabApp.tsx:62-104`) é chamado também por eventos `storage`, `focus` e `visibilitychange` (`:115-141`), com descarte de respostas antigas por `refreshRequestRef` (`:63-66`) e `setRevision` a cada leitura (`:73`). Não se sabe se a atualização de `revision` ou o fechamento do diálogo por esses eventos participa da falha. **A confirmar pelo @dev**; isto é pista de leitura, não conclusão. O @qa só afirma "storage.ts e/ou FreeLabApp.tsx".
- Teste unitário de corrida já existente (`frontend-safety.test.ts:883`) passa com `Promise.allSettled` de dois `savePatient` na mesma revisão: a camada `storage.ts` isolada, num único contexto, já se comporta como esperado. Isso sugere (a confirmar) que a falha depende de dois contextos reais ou da camada React; por isso o AC3 admite E2E controlado.
- Padrão do teste existente: a terceira aba segura o lock (`cross-browser-smoke.spec.ts:82-92`), as duas abas enviam o formulário (`:96-103`) e o lock é liberado (`:104-107`); o desfecho esperado é revisão 1 com 1 paciente (`:109-114`), alerta na perdedora (`:119`) e revisão 2 com 2 pacientes após reenviar (`:120-128`).
- Sem PII: pacientes e tutores sintéticos ("Paciente Aba A", "Tutor A"); nenhum log com conteúdo clínico na depuração.

## Decisões do @po (2026-12-05)

As três dúvidas do @sm, com a decisão tomada na validação:

1. **Depois do alerta de conflito, reenviar o mesmo rascunho basta?** Sim. "Não perder o rascunho" é: diálogo aberto, alerta visível, campos preenchidos e reenvio que grava (o que `cross-browser-smoke.spec.ts:119-128` já define). Mostrar os dados atualizados ao lado, mesclar ou desfazer é fluxo novo, fica fora e, se o dono quiser, vira story própria.
2. **A correção vale para `saveExam`, `deletePatient` e `deleteExam`?** Sim, **se** a causa raiz for a mesma e a correção estiver no ponto comum (por exemplo, `storage.ts` ou o padrão de fechar diálogo em `FreeLabApp.tsx`), com teste determinístico por operação afetada. Se cada operação exigir mudança própria, corrige-se aqui só o cadastro de paciente e o @dev registra em "Causa raiz" as operações afetadas e o risco; o @po abre o item de backlog. Acréscimo ao texto do @sm: `deleteExam` (`FreeEvolutionTable.tsx:74`) usa o mesmo padrão e entra na mesma regra.
3. **Se a causa for uma decisão de projeto, quem decide?** O @dev pode mudar a ordem interna (por exemplo, só fechar o diálogo depois de a gravação ser confirmada, ou ignorar uma leitura que chegue fora de ordem) sem nova decisão, **desde que** o comportamento visível siga o que o teste existente espera: a vencedora fecha o diálogo com revisão 1 e 1 paciente; a perdedora fica com o diálogo aberto, alerta e rascunho, e o reenvio grava revisão 2 com 2 pacientes. Qualquer mudança de comportamento visível além disso (texto novo na tela, botão novo, diálogo de escolha, fechamento ou reabertura de diálogo em outro momento) ou do próprio teste: parar e devolver ao @po.

## File List

- `web/src/lib/lab-free/storage.ts` (modificado: marcador de gravação no Web Locks; leitura dentro do lock que espera a cópia local alcançar a última gravação publicada; a aba solta o próprio marcador quando os dados são apagados ou trocados por fora; as quatro mutações usam `readStateForMutation`). `FreeLabApp.tsx` e `FreePatientForm.tsx` **não** mudaram: a causa não está na camada React.
- `web/tests/unit/lab-free-cache-entre-abas.test.ts` (novo: teste determinístico do AC3, um caso por operação `savePatient`, `saveExam`, `deletePatient`, `deleteExam`, mais teto, liberação do marcador e dados apagados ou trocados por fora; roda no `npm test` pelo glob `tests/unit/**/*.test.ts`)
- `docs/stories/REL-FIX-001.perda-silenciosa-de-rascunho-entre-abas-na-planilha.md` (status, checkboxes, Causa raiz, Medições, File List, Dev Agent Record, Change Log)

## Causa raiz

Registrada pelo @dev em 2026-12-05, antes de qualquer alteração em código de produção (HEAD `89b32d2`).

**Resumo.** O defeito está na camada de armazenamento (`web/src/lib/lab-free/storage.ts`), não na camada React. O lock Web Locks serializa as gravações, mas **não garante que a aba que recebe o lock já enxergue no seu `localStorage` a gravação feita pela aba anterior**. No Chromium cada aba (processo de renderização) lê o `localStorage` de uma cópia local; a gravação de outra aba chega a essa cópia por uma mensagem assíncrona do processo do navegador, num canal independente do que concede o lock. Quando a concessão do lock chega antes da atualização da cópia, a segunda aba lê a revisão antiga dentro do lock, passa em todas as verificações de revisão e grava por cima da primeira. As duas abas recebem sucesso, as duas fecham o diálogo e nenhuma mostra o alerta: é uma atualização perdida (*lost update*), não só um rascunho perdido.

**Caminho de código (HEAD `89b32d2`).**
1. Aba A ganha o lock (`withMutationLock`, `storage.ts:472-494`), lê revisão 0 (`readFreeLabState`, `storage.ts:356-398`, leitura em `:358`), grava revisão 1 (`commitState`, `localStorage.setItem` em `storage.ts:451`) e libera o lock.
2. Aba B recebe o lock **antes** de a cópia local dela receber a gravação de A. `readFreeLabState` (`storage.ts:358`) devolve o valor antigo (`null`, revisão 0).
3. `assertExpectedRevision(0, 0)` passa (`storage.ts:418-423`); a guarda de `commitState` compara a leitura antiga com ela mesma e passa (`storage.ts:432-436`); a conferência pós-gravação lê a própria escrita de B e passa (`storage.ts:456-462`). B grava revisão 1 com só o paciente dela.
4. `savePatient` resolve com sucesso em B (`FreePatientForm.tsx:108`), `onSave` chama `handleSavePatient`, que fecha o diálogo (`FreeLabApp.tsx:153-160`, `setShowForm(false)` em `:155`). O mesmo acontece em A. No processo do navegador vale a última escrita: fica revisão 1 com 1 paciente, e o paciente da outra aba some sem aviso.

**Por que é intermitente.** O que decide é a ordem de chegada, na aba B, de duas mensagens assíncronas do processo do navegador que não têm ordem entre si: (a) a concessão do lock `vetdorim:free-lab:state` e (b) a notificação de mudança do `localStorage` feita por A (a mesma que dispara o evento `storage`). Se (b) chega antes de (a), B lê revisão 1 e recebe `CONFLICT` (fluxo correto); se (a) chega antes de (b), B lê revisão 0 e sobrescreve. A diferença é de poucos milissegundos (ver evidência), por isso depende de carga e escalonamento.

**Evidência (cópia descartável, fora do commit).** Cópia do teste existente com instrumentação injetada por `context.addInitScript` (envolve `navigator.locks.request` e `Storage.prototype.setItem`, escuta `storage`; registra só revisão, nome do evento e instante, sem conteúdo clínico), arquivo de diagnóstico em `/tmp/claude-0/s/414586641564/scratchpad/dev-relfix001/diag-v1.spec.ts`, rodada `--repeat-each=10 --retries=0 --workers=1` no projeto `chromium`, build de produção do HEAD. Em **4 de 10** repetições a segunda aba recebeu o lock lendo `revSeen: 0` 0 a 1 ms depois de a primeira gravar a revisão 1; o evento `storage` com a revisão 1 só chegou a ela de 5 a 14 ms depois; as duas gravaram revisão 1, `dialogs: {A: false, B: false}`, armazenamento final `{revision: 1, patients: 1}` e o teste falhou na asserção do alerta (`cross-browser-smoke.spec.ts:119`). Nas outras 6 o evento `storage` chegou antes do lock (`revSeen: 1`), a segunda aba recebeu `CONFLICT` e o fluxo esperado aconteceu. Correlação 10/10 entre leitura antiga dentro do lock e falha. Exemplo de linha (repetição 3, tempos relativos em ms): `A lock-granted revSeen 0 (t0) → A setItem rev 1 (t1) → A lock-done-ok (t1) → B lock-granted revSeen 0 (t1) → B setItem rev 1 (t2) → B lock-done-ok (t2) → B storage-event rev 1 (t7) → A storage-event rev 1 (t12)`.

**Hipóteses descartadas.**
- *H1, `refreshPatients` (eventos `storage`/`focus`/`visibilitychange`) muda `revision` ou fecha o diálogo* (pista do @sm): descartada. Nas falhas a aba B enviou `expectedRevision` 0, que era o valor correto para o que ela via; o diálogo fechou porque `savePatient` resolveu com sucesso, não por refresh. `refreshPatients` só é chamado por `handleSavePatient` depois do sucesso, e nenhum caminho de refresh fecha o diálogo (`showForm` só muda em `FreeLabApp.tsx:155`, `:215` e `:238`).
- *H2, o lock não serializa (as duas operações dentro do lock ao mesmo tempo)*: descartada. A instrumentação mostra `lock-done-ok` de A antes de `lock-granted` de B em todas as repetições.
- *H3, lock expira (`LOCK_TIMEOUT_MS`, 3 s) e vira `BUSY`*: descartada. Nenhum `BUSY` registrado; a espera no lock foi de milissegundos depois da liberação.
- *H4, erro de corrida na camada `storage.ts` num único contexto*: descartada como causa isolada. O unitário existente (`frontend-safety.test.ts:883`) passa porque num único contexto a leitura é sempre coerente; o defeito só aparece com duas cópias do `localStorage` (dois processos).
- *H5, defeito do próprio teste*: descartada. O teste espera exatamente o contrato da story; a falha é de produto (dois sucessos para a mesma revisão).

**Operações afetadas (decisão 2 do @po).** As quatro mutações com revisão esperada leem o estado dentro do lock pelo mesmo ponto (`readFreeLabState` dentro de `withMutationLock`) e gravam pelo mesmo `commitState`: `savePatient` (`storage.ts:500-519`), `deletePatient` (`:521-535`), `saveExam` (`:547-569`) e `deleteExam` (`:571-585`). Com leitura antiga, cada uma pode sobrescrever a gravação da outra aba (exame salvo em outra aba some; exclusão apaga também o que a outra aba acabou de gravar). A correção fica no ponto comum (`storage.ts`) e vale para as quatro, com teste determinístico por operação.

## Medições

**AC1, antes (HEAD `89b32d2`, build de produção refeito com `npm --prefix web run build` às 2026-12-05, Chrome em `/usr/bin/google-chrome`, projeto `chromium-tablet-smoke`, comando de referência do AC1 com `--trace off`).**

| Rodada | Repetições | Falhas | Asserção que falhou |
|---|---|---|---|
| 1 | 10 | 1 | `cross-browser-smoke.spec.ts:119`, `Expected substring: "alterados em outra aba"`, `element(s) not found` (diálogo da perdedora já fechado) |
| 2 | 10 | 1 | idem |
| **Total** | **20** | **2 (10%)** | |

Firefox e webkit: não executados localmente (navegadores ausentes neste ambiente); ficam para o @qa no CI (AC5).

**AC3, teste determinístico (`web/tests/unit/lab-free-cache-entre-abas.test.ts`).** Como a ordem é forçada: o teste simula o processo do navegador com um armazenamento de verdade, uma cópia do `localStorage` por aba (cada aba com sua instância do módulo `storage.ts`) e um gerenciador de Web Locks único com `request` e `query`; a aba A conclui a gravação inteira, e a cópia da aba B só recebe essa gravação (com o evento `storage`) quando o teste chama `deliver()`, o que ele faz só depois de B ler o estado dentro do lock e, além disso, ter terminado a operação ou passado a escutar `storage`. Sem `setTimeout`, espera fixa nem repetição.

| Execução | Código | Comando | Resultado |
|---|---|---|---|
| Antes | commit `1f67ceb` (teste sobre o código sem correção) | `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/lab-free-cache-entre-abas.test.ts`, 10 vezes | **10/10 execuções falharam**, 4/4 casos em cada (40/40), todas pela asserção de comportamento: `savePatient: a aba com cópia antiga gravou com sucesso sobre a revisão confirmada pela outra aba (gravação perdida em silêncio)` (idem para `saveExam`, `deletePatient`, `deleteExam`) |
| Depois | commit `94ac09c` (correção) | o mesmo, 10 vezes | **10/10 execuções passaram**, 4/4 casos em cada |

Uma primeira tentativa do teste quebrou por sintaxe (propriedade de parâmetro TypeScript não suportada pelo `--experimental-strip-types`), não por comportamento; foi corrigida antes do commit e a contagem acima é a da versão versionada.

**AC5, depois (commit `94ac09c`, build de produção refeito, mesmo comando de referência do AC1 com `--trace off`).**

| Rodada | Repetições | Falhas |
|---|---|---|
| 1 | 10 | 0 |
| 2 | 10 | 0 |
| **Total** | **20** | **0 (antes: 2/20)** |

`git diff 89b32d2 -- web/tests/e2e/cross-browser-smoke.spec.ts web/playwright.config.ts` vazio. Firefox e webkit: não executados localmente; conferência no CI fica com o @qa (primeira tentativa, sem "flaky").

Diagnóstico depois (mesma cópia descartável instrumentada, 10 repetições, projeto `chromium`): 10/10 com uma aba gravando revisão 1, a outra com `CONFLICT`, alerta e reenvio com revisão 2. Nessas 10 a aba perdedora já recebeu o lock com a cópia em dia (`revSeen: 1`): a publicação do marcador acrescenta uma ida ao gerenciador de locks antes de liberar o lock, o que nesta máquina deu tempo de a notificação chegar. Portanto o E2E sozinho não exercitou o caminho de espera; quem prova que a cópia antiga não grava é o teste do AC3.

**AC6, regressão (build de produção com a correção, `--retries=0 --workers=1`).** Lista reconferida com `grep -rln "lab-free\|planilha-laboratorial" web/tests` (acrescenta `iris-unificada.spec.ts` e o auxiliar `a11y-scenarios.ts`, usado por `accessibility-axe.spec.ts`).

| Arquivos | Projeto | Resultado |
|---|---|---|
| `tools-functional`, `planilha-pdf-download`, `public-flows`, `mobile-layout`, `accessibility-keyboard` | `chromium` | 57 passaram, 4 falharam. As 4 falham igual no código sem correção (conferido com `git stash` + build de `1f67ceb`): `mobile-layout:116` (`/lab` sem redirecionar), `public-flows:45` em `/portal`, `public-flows:95` (`/lab` responde 500) e `tools-functional:244` (o único erro de console é `500` do prefetch de `/lab?_rsc=...`). Causa comum: o servidor local não tem `NEXT_PUBLIC_SUPABASE_URL`, então `/lab` e `/portal` respondem 500; nada da planilha. |
| `iris-unificada`, `accessibility-axe` | `chromium` | 71 passaram |
| `cross-browser-smoke` inteiro | `chromium-tablet-smoke` | 3 passaram |
| `lab-free-integrity`, `frontend-safety`, `iter005-planilha-a11y`, `lab-free-cache-entre-abas` (unitários) | `npm test` | verdes (ver AC7) |

**AC7, gates (raiz).** `npm run lint`: verde. `npm run typecheck`: verde. `npm test`: 933 testes, 933 passaram, piso de cobertura OK. `npm --prefix web run check:audit`: produção 0 vulnerabilidades, árvore completa sem vulnerabilidade não permitida (nenhum aviso novo).

### Iteração 2 (QA loop, gate FAIL de `8ffdfb1`)

**TEST-RF1-01, novo ponto de entrega do dublê (`lab-free-cache-entre-abas.test.ts:208-258`).** `FakeLockManager.query` avisa o teste (`:81`). A gravação de A só é entregue à cópia de B depois que B leu o estado antigo dentro do lock **e** consultou os marcadores, e depois de o laço de eventos esvaziar as microtarefas (`queriedByB.then(nextMacrotask)`, `:245`), ou quando B termina. Nesse ponto B já decidiu: ou gravou, ou está esperando o evento. A leitura dupla de `readFreeLabState` e a guarda de `commitState` já passaram, então só a lógica nova pode produzir o CONFLICT. `setImmediate` aqui é ordenação do laço de eventos, não espera por tempo. O teto usa o relógio simulado do `node:test` (`t.mock.timers`), sem tempo real.

**Contagens do arquivo de teste (10 execuções em cada código, `node --experimental-strip-types --test tests/unit/lab-free-cache-entre-abas.test.ts`).**

| Código de `storage.ts` | Execuções | Casos que falham em cada execução | Mensagem |
|---|---|---|---|
| `89b32d2` (sem correção) | 10/10 falham | 6 de 10: as quatro operações, teto e marcador | `<operação>: a aba com cópia antiga gravou com sucesso sobre a revisão confirmada pela outra aba (gravação perdida em silêncio)`; `a aba com cópia antiga gravou sem nunca receber a gravação da outra aba`; `marcadores da mesma aba acumulados: 0`. Os 4 casos de dados apagados ou trocados passam na base, que gravava nesses cenários. |
| `94ac09c` (correção da iteração 1, = commit `b23a48a`) | 10/10 falham | 4 de 10: os casos de dados apagados ou trocados | `apagado na própria aba: a aba não voltou a gravar de primeira (BUSY)`, idem `apagado em outra aba` e `revisão anterior restaurada`; no caso "tentativa com revisão antiga", recebe `BUSY` em vez de `CONFLICT` |
| `bc7e6ca` (correção da iteração 2) | **10/10 passam** | 0 de 10 | |

**Tabela de mutações** (script fora do repositório, `/tmp/claude-0/s/414586641564/scratchpad/dev-relfix001/mutate2.py`: cada mutação aplicada em `storage.ts` do HEAD, uma execução do arquivo, `storage.ts` restaurado ao fim). Rótulos M1 a M12 do gate; M13 a M17 cobrem o código novo do REG-RF1-02.

| Mutação | Resultado | Casos que a matam |
|---|---|---|
| M1 `isBehindPublishedCommit` sempre false | morta | as quatro operações e o teto |
| M2 não publica o marcador | morta | as quatro operações, teto e marcador |
| M3 espera só o teto (ignora `storage`) | morta | as quatro operações (BUSY em vez de CONFLICT) |
| M4 não relê depois do sinal | **equivalente** (confirma o @qa) | Depois do sinal a cópia local já tem a gravação de A, e a guarda de `commitState` (`storage.ts:432-436`) compara a leitura antiga com a cópia atual e dá CONFLICT. Nada é gravado sobre a outra aba. O único desvio possível seria a exclusão de um item ausente da cópia antiga virar no-op sem erro, e a tela não oferece excluir o que não mostra. |
| M5 `Math.max` vira `Math.min` | morta | `saveExam`, `deletePatient`, `deleteExam` |
| M6 teto ignorado | morta | teto |
| M7 `documentId` nulo nunca atrasado | morta | `savePatient` e teto |
| M8 filtro do `storage` errado na espera | morta | as quatro operações |
| M9 `deleteExam` com `readFreeLabState` | morta | `deleteExam` |
| M10 não solta o marcador anterior | morta | marcador |
| M11 comparação `>=` | morta | as quatro operações, marcador e dados trocados |
| M12 só registra ouvinte vazio (sem correção) | morta | as quatro operações e o teto |
| M13 não solta o próprio marcador obsoleto | morta | os dois casos de dados apagados na própria aba e dados trocados |
| M14 sem ouvinte permanente de limpeza | morta | dados apagados em outra aba |
| M15 ouvinte permanente ignora `newValue === null` | morta | dados apagados em outra aba |
| M16 marcadores já soltos continuam contando | morta | os dois casos de dados apagados na própria aba e dados trocados |
| M17 obsoleto só por documento (ignora revisão menor) | morta | dados trocados por uma revisão anterior |

Total: 16 mortas, 1 equivalente (M4).

**REG-RF1-02 no Chrome real** (`clear-spec.ts` do @qa, cópia temporária fora do commit, projeto `chromium`, build de produção, `--retries=0 --workers=1`). Cenário: cadastrar um paciente, apagar a chave v2 (na própria aba, ou com `removeItem` em outra aba), cadastrar de novo, depois cadastrar numa aba nova.

| Código | Execuções | Resultado |
|---|---|---|
| `94ac09c` (antes) | 2 (uma por via) | As duas vias: tentativa 1 `BUSY` (~5,0 s), tentativa 2 `BUSY` (~3,1 s), aba nova `BUSY` (~4,6 a 5,0 s). Só grava depois de fechar a aba que gravou. |
| `bc7e6ca` (depois) | 6 (3 por via) | 6/6: tentativa 1 grava de primeira (diálogo fechado, sem alerta, ~1,1 a 1,3 s); aba nova grava de primeira; final revisão 2 com 2 pacientes. |

**AC5, depois (iteração 2).** Build de produção de `bc7e6ca`, comando de referência com `--repeat-each=30 --retries=0 --workers=1 --trace off`: **30/30 passaram**. `git diff 89b32d2..HEAD -- web/tests/e2e/cross-browser-smoke.spec.ts web/playwright.config.ts` vazio.

**AC7, gates (iteração 2).** `npm run lint`, `npm run typecheck`: verdes. `npm test`: 939 testes, 939 passaram, piso de cobertura OK. `npm --prefix web run check:audit`: produção 0 vulnerabilidades, árvore completa sem vulnerabilidade não permitida.

## Dev Agent Record

**Agente/modelo:** @dev (Dex), modo YOLO. **Data:** 2026-12-05. **Branch:** `claude/modest-dijkstra-56jew1` (commits locais, sem push).

**Commits (nesta ordem, para o @qa conferir o "antes falha"):**
1. `774b906` docs(story): medição antes e causa raiz (AC1, AC2), antes de qualquer código de produção.
2. `1f67ceb` test(lab-free): teste determinístico (AC3), falhando 10/10 sobre o código sem correção.
3. `94ac09c` fix(lab-free): correção em `storage.ts` (AC4).
4. `bd8c021` registro na story.
5. Iteração 2 (gate FAIL `8ffdfb1`): `b23a48a` test(lab-free), com novo ponto de entrega do dublê, teto, marcador e dados apagados (falha sobre `94ac09c`); `bc7e6ca` fix(lab-free), marcador próprio obsoleto (REG-RF1-02) e comentário (DOC-RF1-04); depois, este registro.

**Decisões.**
- A causa é de armazenamento entre processos, não de React; por isso a correção ficou só em `storage.ts`, no ponto comum das quatro mutações (decisão 2 do @po), sem tocar em `FreeLabApp.tsx` nem `FreePatientForm.tsx`. Comportamento visível inalterado: a aba com cópia antiga passa a receber o mesmo `CONFLICT` que a aba com cópia em dia já recebia (mesmo texto, mesmo diálogo aberto, mesmo reenvio).
- Por que um marcador no Web Locks: não há API para forçar a cópia local do `localStorage` a se atualizar, e o `localStorage` não dá ordem entre abas. O Web Locks é o mesmo gerenciador que concede o lock, então o que a aba anterior registrou antes de liberar o lock já está visível para quem o recebe (`navigator.locks.query()`). Não muda o formato v2, não cria chave nova no `localStorage`, não usa IndexedDB.
- A espera da aba com cópia antiga é pelo evento `storage` que atualiza a cópia (sinal, não tempo); o `setTimeout` com `LOCK_TIMEOUT_MS` (3 s, inalterado) é só o limite de segurança: se a atualização não chegar, a operação termina em `BUSY` (texto já existente), nunca em gravação. Não é retry para ganhar a corrida: sem a atualização, nada é gravado.
- Sem `navigator.locks.query` (navegador sem o método) o comportamento é o anterior; Chrome, Firefox e Safari atuais têm `query`.
- Regra de "atrás": mesmo `documentId` com revisão publicada maior que a lida, ou leitura sem documento v2 com marcador publicado. Uma aba de build antigo (sem marcador) que grave só aumenta a revisão e não bloqueia ninguém.

**Decisões da iteração 2.**
- REG-RF1-02 (`storage.ts:475-614`). A aba sempre vê a própria gravação. Se a leitura dentro do lock fica atrás do próprio marcador (documento diferente ou revisão menor), os dados foram apagados ou trocados por fora, e a aba solta o próprio marcador (`releaseOwnCommitIfStale`, `:579-585`, chamado em `:610`). A aba também solta o marcador ao receber `storage` com `key === null` ou com `newValue === null` na chave v2 (`installExternalClearListener`, `:519-533`). Marcadores soltos e ainda listados pelo `query` não contam (`releasedCommitNames`, `:560`). Sem texto novo nem mudança visível: os cenários voltam a gravar como na base.
- Ouvinte permanente: um único ouvinte `storage` por aba, instalado na primeira gravação com marcador (abas que só leem não instalam) e nunca removido. O custo é uma comparação de chave por evento `storage` da origem. Ele é necessário porque a aba que gravou pode não fazer outra mutação, e o marcador dela bloquearia as outras abas.
- Removida a exclusão do próprio marcador na consulta (versão intermediária desta iteração): ficou redundante com a liberação do marcador obsoleto, e a mutação M16 da versão anterior mostrou que uma das duas era código morto.
- DOC-RF1-04: o comentário do bloco (`storage.ts:475-493`) diz quando o marcador é mantido e solto e que, sem `locks.query`, volta o comportamento anterior. `docs/STATUS.md` saiu da File List.

**TEST-RF1-05 (depois do gate da iteração 2, só teste).** Acrescentados a `lab-free-cache-entre-abas.test.ts`: marcador mantido quando a aba lê em dia sem gravar (cenário S1 do @qa, `:573`); marcador antigo já solto não faz ignorar o marcador vigente de outra aba (`:606`); `clear()` em outra aba, evento com `key === null` (`:637`); gravação comum de outra aba, com `newValue` não nulo, não solta o marcador próprio (`:663`, escrita de uma aba sem marcador, de versão anterior); exclusão repetida com cópia antiga fixa o comportamento atual, sucesso sem gravar (`:701`). O dublê ganhou `deliverClear()`, e `clear()` passa a apagar também o armazenamento do navegador. `storage.ts` não mudou. Script com os rótulos do @qa (M1 a M12, Q1 a Q9) mais M15 e M17: 23 de 23 mutações mortas, incluindo Q2, Q3, Q4, Q5, Q9 e M4. Arquivo 10/10 no HEAD (15/15 casos); `npm test` 944/944.

**Riscos residuais (para o @qa/@po).**
- **Marcador de uma aba que não recebeu o evento de limpeza.** Cenário: os dados são apagados por um caminho que não dispara `storage` nas outras abas, ou uma aba que já gravou está congelada e não processa o evento. As abas que gravaram se recuperam sozinhas na próxima mutação (marcador próprio obsoleto). Uma aba que ainda não gravou responde `BUSY` ("Outra aba ainda está concluindo uma alteração. Aguarde alguns segundos e tente novamente.") enquanto existir marcador de outra aba. Isso se resolve quando a aba que gravou tenta qualquer gravação, é recarregada ou é fechada. Sem perda de dados. Não verificado: se "limpar dados do site" pelo DevTools ou pelas configurações do Chrome dispara `storage` nas abas abertas (o @qa e eu reproduzimos com `removeItem`, que dispara).
- **Janela curta depois da limpeza.** Soltar um lock é assíncrono. Uma aba que grave no mesmo instante em que a outra solta o marcador pode ainda vê-lo e, como nenhum evento vai chegar, responde `BUSY` uma vez; a tentativa seguinte grava. Não reproduzido.
- **Documento trocado (anterior a esta iteração).** A regra de "atrás" compara revisões só dentro do mesmo documento. Uma perda continuaria possível só se, ao mesmo tempo, os dados fossem apagados por fora, outra aba criasse um documento novo e uma terceira aba, com cópia ainda anterior à limpeza, gravasse em milissegundos. Exige limpeza externa; não tratado para não bloquear abas com marcador de documento antigo.
- Firefox e webkit não foram executados aqui; o defeito foi visto no Firefox no CI. A correção não depende de motor (Web Locks e evento `storage` são padrão), mas a confirmação é do @qa no CI (AC5).

**Não executado.** Firefox e webkit (ausentes; `playwright install` proibido). CodeRabbit (CLI configurado para WSL, indisponível neste ambiente Linux). `check:predeploy` completo (fora do pedido; os gates do AC7 e a regressão do AC6 foram rodados à parte). Na iteração 2, a regressão E2E do AC6 não foi refeita (só mudou `storage.ts`; o teste existente rodou 30 vezes e o cenário de limpeza 6 vezes), nem a limpeza real pelo DevTools ou pelas configurações do navegador. AC8 não foi acionado (houve reprodução e causa demonstrada).

## QA Results

### Iteração 2: **CONCERNS**, Status → Done (Quinn, @qa, HEAD `92a16c0`)

Gate atualizado no mesmo arquivo (bloco `iteration_2`; a iteração 1 foi mantida).

- **TEST-RF1-01, REG-RF1-02, TEST-RF1-03 e DOC-RF1-04: fechados.** O teste novo falha 10/10 na base e em `94ac09c` e passa 10/10 no HEAD. Com o script do próprio @qa (21 mutações: as 12 da iteração 1 e 9 novas sobre o código novo), 15 morrem. M4 é segura quanto a dados: a guarda de `commitState` dá CONFLICT. Não é equivalente em sentido estrito, porque o código devolvido pode mudar.
- **A correção da limpeza não reabre o defeito original.** Só o marcador da própria aba é solto (`releasedCommitNames` só recebe o `ownCommit`), e só quando a leitura fica atrás dele, o que sem limpeza externa não acontece. Ataques S1 a S3 no dublê: CONFLICT nos três. Chrome, build de produção: 238 execuções de diagnóstico com 2 a 5 abas (com lock e em rajada), 25 esperas provocadas, 0 perdas, 0 BUSY. O teste de duas abas passou 40/40 e o spec inteiro 3/3. Dados apagados por fora em 4 vias (`removeItem` e `clear()`, na própria aba e em outra): 8/8 gravam de primeira.
- **Regressão e gates.** AC6: 128 pass e as mesmas 4 falhas da base. `lint`, `typecheck`, `npm test` (939/939, piso OK) e `check:audit` verdes. Mudaram só os arquivos da File List e o gate.
- **Concerns.** TEST-RF1-05 (medium, não bloqueia): as mutações Q2 e Q3, que soltariam o marcador com a leitura em dia e reabririam o defeito, passam no teste do repositório; acrescentar o caso S1. REL-RF1-06 (low, backlog): resíduo (iii), perda teórica com documento trocado depois de limpeza externa. É pré-existente: a base perde do mesmo jeito. Resíduos (i) e (ii): aceitáveis.
- **Pendente:** Firefox e WebKit verdes na 1ª tentativa no CI (AC5).

### Iteração 1

**Gate: FAIL** (Quinn, @qa, 2026-12-05). Arquivo: `docs/qa/gates/REL-FIX-001-perda-silenciosa-de-rascunho-entre-abas-na-planilha.yml`. Status mantido em "Ready for Review" a pedido do coordenador; volta ao @dev.

**A causa raiz procede.** Medição própria em worktree descartável com build de produção de `89b32d2` (Chrome 158, `chromium-tablet-smoke`, instrumentação própria fora do repositório): 5 perdas silenciosas em 40 execuções, as 5 com exatamente uma concessão do lock com cópia antiga do `localStorage`; 0 concessões antigas nas 35 que passaram (correlação 40/40).

**A correção funciona no Chrome.** HEAD `4633f96`: teste existente 40/40 com `--retries=0`; spec e config sem diff. Com 5 abas (60 execuções) o caminho de espera foi provocado 7 vezes; nas 7, CONFLICT para quem perdeu e nada sobrescrito. 0 perdas em 100 execuções do HEAD.

**Por que reprova.**
- **TEST-RF1-01 (high).** O teste do AC3 não depende da correção: 10 de 12 mutações sobrevivem, entre elas `isBehindPublishedCommit` sempre false, não publicar o marcador e uma versão sem correção que só registra um ouvinte de `storage` vazio (4/4 pass). A entrega da gravação à aba B é disparada quando B registra o ouvinte; na correção isso acontece antes da leitura, e a leitura dupla que já existia em `readFreeLabState` (`storage.ts:392-397`) dá o CONFLICT sozinha. Uma variante do @qa (entrega depois de B consultar os marcadores e de uma macrotarefa) falha 0/10 na base, passa 10/10 no HEAD e mata essas mutações. Corrigir o ponto de entrega e cobrir o teto e a liberação do marcador.
- **REG-RF1-02 (medium).** Com os dados do site apagados por fora e a planilha aberta, todo cadastro em todas as abas responde BUSY ("aguarde alguns segundos") indefinidamente, até fechar as abas que gravaram; a própria aba se bloqueia. Na base gravava. Reproduzido no Chrome. Sugestão: a aba que se vê atrás do próprio marcador solta o marcador (uma aba sempre vê a própria gravação).
- Low: TEST-RF1-03 (teto e liberação do marcador sem teste), DOC-RF1-04.

**Gates refeitos.** `npm run lint`, `npm run typecheck`, `npm test` (933/933, piso OK) e `check:audit` verdes. Regressão E2E da planilha (7 arquivos, `chromium`): 128 pass e as mesmas 4 falhas da base (`/lab` e `/portal` sem Supabase). Latência numa aba só: +1,6 ms de mediana por gravação.

**Não executado.** Firefox e WebKit (ausentes): AC5 no CI segue pendente. Limpeza real pelo DevTools (cenário reproduzido com `removeItem`). CodeRabbit.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do REL-005 (ITER-005) e da tarefa B-02 do plano de conclusão. Status: Draft | @sm (River) |
| 2026-12-05 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Ajustes do @po: comando de referência e ambiente no AC1 (firefox/webkit ausentes aqui, verificação deles no CI pelo @qa); AC3 exige ordem forçada sem tempo, falha 10/10 antes pela asserção e passa 10/10 depois; AC4 inclui `deleteExam`; AC5 trava o corpo do teste e a config e manda devolver ao @po se o teste tiver defeito; AC6 com a lista do grep (sem `weight-history-safety`, com `mobile-layout` e `accessibility-keyboard`); AC8 novo (critério de parada); proibições explícitas; "Decisões do @po" substitui as dúvidas; seções Dev Agent Record e QA Results. | @po (Pax) |
| 2026-12-05 | 0.3.0 | Status: Ready → InProgress. AC1 medido (2/20 falhas no HEAD `89b32d2`) e causa raiz registrada antes do código (cópia local do `localStorage` atrás da concessão do Web Lock). | @dev (Dex) |
| 2026-12-05 | 0.4.0 | Teste determinístico (10/10 falha antes, 10/10 passa depois, 4 operações), correção em `storage.ts`, 20/20 no teste existente, regressão e gates verdes. Status: InProgress → Ready for Review. | @dev (Dex) |
| 2026-12-05 | 0.5.0 | QA loop, iteração 2 (gate FAIL `8ffdfb1`). TEST-RF1-01/03: o dublê entrega a gravação depois da consulta aos marcadores; casos de teto, marcador e dados apagados ou trocados; 16 de 17 mutações mortas, M4 equivalente. REG-RF1-02: a aba solta o próprio marcador obsoleto e, ao receber evento de limpeza, volta a gravar de primeira (Chrome 6/6). DOC-RF1-04. Teste existente 30/30; gates verdes. Status: Ready for Review. | @dev (Dex) |
| 2026-12-06 | 0.5.1 | TEST-RF1-05 (gate iteração 2, CONCERNS): 5 casos de teste novos (S1, marcador solto de outra aba, `clear()`, gravação comum sem soltar marcador, exclusão repetida), 23/23 mutações mortas; só teste, `storage.ts` inalterado. | @dev (Dex) |
