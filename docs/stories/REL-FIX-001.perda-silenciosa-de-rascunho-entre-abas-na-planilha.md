# REL-FIX-001 — Planilha pública: a aba perdedora nunca perde o rascunho em silêncio

**Status:** Draft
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
- Sem fluxo novo de mesclagem. Decisões de produto abertas estão em "Dúvidas para o @po".
- Sem mudança de banco, API, migration nem de formato do armazenamento v2.

## Critérios de aceite

- [ ] AC1. **Reprodução mensurável antes de mexer.** O @dev roda o teste existente no HEAD com `--retries=0` em chromium (projeto `chromium-tablet-smoke`) por no mínimo 10 repetições e registra na story a contagem de falhas (sem aumentar timeout, sem retry, sem alterar o teste). Se viável no ambiente, repete em firefox e webkit (Playwright e navegadores já instalados; não rodar `playwright install`).
- [ ] AC2. **Causa raiz com evidência, registrada antes da correção.** A story passa a ter, na seção "Causa raiz", o caminho de código exato (arquivo:linha) que fecha o diálogo sem persistir nem alertar, a evidência (log ou asserção de diagnóstico, em cópia descartável fora do repositório) e por que é intermitente. Nenhum código de produção é alterado antes deste registro.
- [ ] AC3. **Teste determinístico da causa raiz.** Um teste que **falha sempre** antes da correção e passa depois: unitário de `storage.ts` (estilo de `web/tests/unit/frontend-safety.test.ts:883`, "two tabs starting from one revision produce one commit and one explicit conflict") se a corrida puder ser forçada sem navegador; senão E2E com a ordem dos eventos controlada. A evidência "antes" (falha em N/N) e "depois" fica registrada. O teste intermitente existente sozinho não atende este AC.
- [ ] AC4. **Correção do defeito.** Na corrida de duas abas sobre a mesma revisão, a aba que não grava não fecha o diálogo sem persistir e mostra o alerta `alterados em outra aba`, com o rascunho preservado. Nenhum caminho de código fecha o diálogo de "Novo Paciente" sem que `savePatient` tenha resolvido com sucesso (a conferir pelo @dev em `FreePatientForm.tsx:99-121` e `FreeLabApp.tsx:153-160`); vale também para os outros diálogos de gravação da planilha que usem o mesmo padrão (`saveExam` e `deletePatient`, `storage.ts:521-559`), **se** a causa raiz estiver no padrão comum; senão, só registrar.
- [ ] AC5. **Estabilidade 10/10.** Depois da correção, `cross-browser-smoke.spec.ts › free lab prevents silent loss when two tabs save the same revision` passa **10/10** com `--retries=0` em chromium, sem alterar o corpo do teste (só se o @dev provar que uma asserção está errada, e então com a justificativa e a aprovação do @qa). Contagem registrada; firefox e webkit também, se viável. Registrar a taxa de falha medida no HEAD antes (AC1).
- [ ] AC6. **Sem regressão.** Os demais testes da planilha pública continuam verdes: unitários `web/tests/unit/lab-free-integrity.test.ts`, `web/tests/unit/frontend-safety.test.ts`, `web/tests/unit/iter005-planilha-a11y.test.ts`; E2E `web/tests/e2e/tools-functional.spec.ts` (casos da planilha, `:166`, `:214`, `:233`, `:285`), `planilha-pdf-download.spec.ts`, `public-flows.spec.ts`, `weight-history-safety.spec.ts` e o resto de `cross-browser-smoke.spec.ts` (lista a confirmar pelo @dev com `grep -rln "lab-free\|planilha-laboratorial" web/tests`).
- [ ] AC7. Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes (na raiz).

## Definição de pronto

AC1 a AC7 marcados com evidência registrada na story: contagem antes (AC1), causa raiz (AC2), teste determinístico com antes/depois (AC3), contagem 10/10 depois (AC5) e gates verdes (AC7). "Coberto" ou "estável" sem execução real e sem contagem não conta.

## Dependências

- Nenhuma story bloqueante.
- Ambiente: Playwright e navegadores já instalados; o teste roda em build de produção (a confirmar pelo @dev o comando exato do projeto `chromium-tablet-smoke` em `web/playwright.config.ts:70`).
- Depois da correção, o @devops pode avaliar `retries` do job "E2E Smoke" e a política "flaky conta como falha" (A-09, fora desta story).

## Tarefas

1. Medir a taxa de falha no HEAD, `--retries=0`, 10 repetições ou mais — AC1.
2. Depurar de forma sistemática em cópia descartável (hipóteses, uma variável por vez), achar a causa raiz e registrá-la — AC2.
3. Escrever o teste determinístico e vê-lo falhar N/N — AC3.
4. Corrigir o caminho de código identificado — AC4.
5. Rodar o teste determinístico (passa), o teste existente 10/10 e a regressão da planilha — AC3, AC5, AC6.
6. Gates e registro na story — AC7.

## Riscos

- **Correção que só mascara:** esperar mais, repetir ou aliviar o teste deixa o smoke verde e a perda real. Mitigação: AC2, AC3 e a proibição explícita.
- **Corrida difícil de forçar sem navegador:** se não der no unitário, o E2E precisa controlar a ordem dos eventos, não depender de tempo. Mitigação: AC3 aceita as duas formas, exigindo falha determinística antes.
- **Mexer no lock (3 s, `storage.ts:23`) por reflexo:** pode trocar perda silenciosa por `BUSY`. Mitigação: causa raiz primeiro (AC2).
- **Corrigir só chromium:** o defeito também apareceu no Firefox. Mitigação: AC1 e AC5 pedem firefox e webkit se viável.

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

## Dúvidas para o @po

1. Depois do alerta de conflito, o que a pessoa faz hoje é reenviar o mesmo rascunho (`:120`). Isso basta como "não perde o rascunho", ou o produto quer algo a mais (por exemplo, mostrar os dados atualizados ao lado)? Esta story assume que basta (é o que o spec define).
2. Se a causa raiz também afetar `saveExam` e `deletePatient`, a correção vale para os três nesta story (proposta do AC4) ou só para o cadastro de paciente, deixando os outros como story própria?
3. Se a causa raiz estiver numa decisão de projeto (por exemplo, fechar o diálogo antes de confirmar a gravação), alguém decide se muda o comportamento ou só o teste de duas abas passa a refletir outro fluxo? A story proíbe enfraquecer o teste; uma mudança de fluxo precisaria de decisão do @po.

## File List

- `web/src/lib/lab-free/storage.ts` e/ou `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` e/ou `web/src/components/ferramentas/lab-free/FreePatientForm.tsx` (a confirmar pelo @dev conforme a causa raiz)
- Teste determinístico novo ou ampliado (`web/tests/unit/` ou `web/tests/e2e/`; a definir no AC3)
- `docs/stories/REL-FIX-001.perda-silenciosa-de-rascunho-entre-abas-na-planilha.md` (checkboxes, Causa raiz, medições, File List, Dev Agent Record, Change Log)
- `docs/STATUS.md` (REL-005 e B-02; feito pelo orquestrador)

## Causa raiz

*(a preencher pelo @dev no AC2, antes de qualquer correção)*

## Medições

*(a preencher pelo @dev: taxa de falha antes, no HEAD, por navegador; teste determinístico antes/depois; 10/10 depois)*

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do REL-005 (ITER-005) e da tarefa B-02 do plano de conclusão. Status: Draft | @sm (River) |
