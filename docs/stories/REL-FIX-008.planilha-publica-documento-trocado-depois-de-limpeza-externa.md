# REL-FIX-008 — Planilha pública: aba com cópia anterior à limpeza não grava por cima do documento novo (REL-RF1-06)

**Status:** Done (2026-12-06: mesclada pelo PR #51, merge `0c9d192`; gate do @qa PASS na iteração 2; AC5.5 no CI do PR, run `47654389393`)
**Tipo:** correção de resíduo de confiabilidade (SDC), `low`, pré-existente · **Data:** 2026-12-06
**Origem:** achado **REL-RF1-06** (`severity: low`, `status: open`) do gate da `REL-FIX-001` (`docs/qa/gates/REL-FIX-001-perda-silenciosa-de-rascunho-entre-abas-na-planilha.yml:426-432`; descrição do resíduo (iii) em `:392-398`), e item **B-12** de `docs/plano-conclusao-2026-12.md:72`. Convenção de ID: `{área}-FIX-{nº}`; `ls docs/stories | grep REL-FIX` lista 001 a 007 (conferido em `local/b12`, base `d524b4f`); `008` está livre.
**Executor:** @dev (TDD) · **Gate:** @qa (mutações e prova no Chrome) · **Validação:** @po · **Estimativa:** 0,5 d é a do plano e é realista (a correção é de poucas linhas; o custo está nos casos de teste, nas mutações e na prova de que o `BUSY` permanente não volta). Passou de 1 d: parar e devolver ao @po.
**Escopo (ajustado pelo @po, D1):** `web/src/lib/lab-free/storage.ts` (só a regra de "atrás", `:574-577`; a condição do ouvinte de limpeza, `:528-532`; e o comentário do bloco REL-FIX-001, `:475-493`) e `web/tests/unit/lab-free-cache-entre-abas.test.ts` (casos acrescentados). Nenhum componente React, E2E, config do Playwright, CI, banco, API ou migration.

## Problema

A planilha pública guarda tudo no `localStorage` (`web/src/lib/lab-free/storage.ts:18`). A `REL-FIX-001` fechou a perda silenciosa entre abas com um **marcador no Web Locks**: quem grava publica, antes de soltar o lock, o marcador `vetdorim:free-lab:state:commit:<documento>:<revisão>` (`storage.ts:535-550`, prefixo em `:20`). Quem recebe o lock lê o estado e compara com os marcadores (`readStateForMutation`, `:587-618`); se a cópia local está "atrás", espera o evento `storage` ou o teto de 3 s (`LOCK_TIMEOUT_MS`, `:24`; `BUSY`) e não grava.

A regra de "atrás" é esta (`storage.ts:574-577`):

```ts
function isBehindPublishedCommit(state, latest) {
  if (state.documentId === null) return latest.size > 0
  return (latest.get(state.documentId) ?? 0) > state.revision
}
```

Ela só compara revisões **dentro do mesmo documento**. Quando os dados somem por fora (DevTools, configurações do navegador) a aba que gravou solta o próprio marcador ao receber o evento `storage` de limpeza (`installExternalClearListener`, `:519-533`; `releaseOwnCommit`, `:511-516`). Essa soltura é o que corrige o `BUSY` permanente da `REG-RF1-02` (a aba ficava presa ao marcador de dados que já não existem). Efeito colateral: o documento antigo X fica **sem marcador nenhum**, e a regra acima passa a ver uma aba com cópia de X como "em dia".

### Sequência exata (conferida por leitura e por simulação)

Abas A, C e D, mesmo navegador. Chave v2 `vetdorim_free_state_v2`.

1. **A** grava o documento X, revisão 1 (`savePatient`, `:648-667` → `commitState`, `:426-473`) e publica o marcador `X:1` (`:465`, `:535-550`). **D** abre ou recarrega e tem na cópia local X, revisão 1.
2. Os dados são apagados por fora. **A** recebe o evento `storage` com `newValue === null` e solta `X:1` (`:528-532`). O marcador some do `locks.query()` quando a soltura (assíncrona) termina.
3. **C**, que vê o armazenamento vazio, lê `documentId === null` (`readFreeLabState`, `:364-374`). Como já não há marcador, `isBehindPublishedCommit` dá `false` (`:575`: `latest.size > 0` é falso). C cria o documento **Y**, revisão 1, e publica `Y:1`.
4. **D**, ainda com a cópia anterior à limpeza (o evento `storage` da limpeza e o da gravação de C ainda não chegaram a ela), manda gravar com a revisão que via, 1. Dentro do lock: lê X revisão 1 (`:359`, cópia local); `latest` = `{Y: 1}`; `isBehindPublishedCommit`: `state.documentId` = X, `latest.get(X) ?? 0` = 0, `0 > 1` é falso (`:576`), então **não está atrás** e não espera.
5. `assertExpectedRevision(1, 1)` passa (`:419-424`); a guarda de `commitState` compara a cópia antiga com ela mesma e passa (`:433-437`); a leitura de volta é a da própria escrita (`:457-463`). D grava **X revisão 2** (`:439-452`) por cima de Y. O paciente de C some e a aba de C já tinha fechado o diálogo como se tivesse salvo.

Nenhuma das travas existentes pega isso: o marcador de Y diz "documento Y", e a regra só olha o documento de D.

### Reprodução feita por este @sm (cópia descartável, não versionada)

Cópia do cabeçalho do dublê de `web/tests/unit/lab-free-cache-entre-abas.test.ts` (FakeLockManager, FakeTab, `settleAfterStall`) mais um caso novo com a sequência acima (A grava X; D nasce com cópia de X; C remove a chave; A recebe o evento; C grava Y; D grava com revisão 1 e recebe a entrega da gravação de C só depois de ter decidido). Resultado no `HEAD` `d524b4f`, uma execução: marcadores presentes ao fim do passo 3 = só `…:commit:<Y>:1`; D **cumpriu com sucesso**; armazenamento final = revisão 2 com os pacientes de A e de D; **o paciente de C não existe mais**. O arquivo de rascunho foi apagado; `git status` do worktree vazio. Contagem de repetições: **1** (o dublê é determinístico, mas o AC2 exige as 10 repetições do @dev).

O arquivo de teste existente, rodado duas vezes neste worktree, passa 15/15 nas duas.

### O gate descreve o mesmo cenário?

Sim, e a leitura confirma. O gate diz: "limpeza externa, A solta o marcador pelo evento, C cria documento Y, D com cópia anterior à limpeza grava X:2 por cima de Y" (`gate.yml:393-396`). Duas precisões vindas da leitura:

- **Só D é um ator possível.** Variante em que a própria A (que ainda tem X:1 e não recebeu o evento de limpeza) grava depois de C ter criado Y: pela leitura, C não consegue criar Y enquanto o marcador `X:1` de A está de pé, porque C lê `documentId === null` e `latest.size > 0` o faz esperar (`:575`). Rodei um rascunho dessa variante; ele terminou em erro genérico que **não inspecionei** (suponho `BUSY` de C pelo teto, por `:575` e `:602`). Não está provado por execução.
- **Por que a perda é "pré-existente".** Na base `89b32d2` (antes da `REL-FIX-001`) D gravava com cópia antiga do mesmo jeito; é o defeito original, não uma regressão (`gate.yml:394-396`). A iteração 1 da correção não deixava isso acontecer só porque C ficava em `BUSY` (a `REG-RF1-02`).

### O que a janela exige

(1) Dados apagados por fora: **não existe ação de limpar na aplicação** (nenhum `removeItem`/`clear` da chave v2 em `web/src/`; `grep` no `storage.ts` e nos componentes só acha `removeItem` em `peso-controller.ts:184` e `analytics-consent.ts`, de outras chaves). (2) Uma aba criar o documento novo. (3) Uma terceira aba, com a cópia anterior à limpeza, gravar **antes** de receber os dois eventos `storage`, ou seja, na janela de milissegundos entre a notificação de A e a de D (o `gate` mediu 5 a 14 ms entre gravação e evento na `REL-FIX-001`, `story:127`; para este cenário **não foi medido**).

## Valor / impacto real

- **Quem usa:** ferramenta pública, dados só no navegador da pessoa. A perda possível é o **cadastro que C acabou de salvar** (nome do pet e do tutor, ou o exame), somada ao fato de que D mostra sucesso e C também. Os dados antigos já estavam apagados por quem limpou. Nada de servidor, banco ou outra pessoa é afetado.
- **Probabilidade:** muito baixa, **não medida**. Exige limpeza deliberada do navegador (sem botão no produto), três abas abertas e gravações no mesmo intervalo de milissegundos. Nunca foi visto no Chrome; só no dublê (`gate.yml:444`).
- **Gravidade se acontecer:** baixa a média para quem perde (um cadastro recém-digitado, silencioso). Sem efeito em dado clínico de outras clínicas, tenancy, LGPD ou regra clínica.
- **Por que vale tratar:** o gate classificou como `low`/backlog, o plano pediu o item e a correção sugerida é pequena. O ponto de atenção real não é a perda: é **não reabrir o `BUSY` permanente** (ver opções).
- **Sem nova regra clínica.** Nenhuma calculadora, texto clínico ou fluxo de tela muda.

## O que é o `BUSY` permanente e por que importa aqui

`BUSY` é o código de `FreeLabStorageError` que a tela mostra como "Outra aba ainda está concluindo uma alteração. Aguarde alguns segundos e tente novamente." (`storage.ts:71-73`). Sai quando o lock demora mais que 3 s (`:626-637`) ou quando a espera pelo evento `storage` bate no teto (`:601-603`).

Na iteração 1 da `REL-FIX-001` (`94ac09c`) o marcador de uma aba **nunca** era solto depois de os dados serem apagados por fora. Toda aba que lia "atrás" desse marcador esperava um evento que não vinha e respondia `BUSY` a cada gravação, em todas as abas, até fechar a aba que gravou (`REG-RF1-02`, `story REL-FIX-001:285`; medido no Chrome: `BUSY` de ~5 s e ~3 s, `story:222`). Foi o motivo do FAIL da iteração 1. Qualquer regra nova que faça uma aba "em dia" esperar por um marcador que não vai desaparecer reabre isso. É o critério de aceite mais importante desta story.

## Opções de correção

A tabela resume; os detalhes e a recomendação estão em "Decisões para o @po".

| Opção | O que muda | Resolve D? | Risco de `BUSY` permanente |
|---|---|---|---|
| **A** (regra do gate) | `isBehindPublishedCommit`: se o documento da aba não tem marcador mas existe marcador de **outro** documento, a leitura está atrás (espera o `storage`, teto 3 s, nunca grava) | Sim | Baixo, mas **existe**: ver abaixo |
| **B** | Como A, mas o marcador carrega a hora da gravação e só conta se for mais novo que o `updatedAt` do documento lido | Sim | Menor que A; complexidade e dependência do relógio |
| **C** | A API de gravação passa a exigir o documento além da revisão (`storageToken`) | Sim | Nenhum novo; muda assinaturas em 5 componentes |
| **D** | Não corrigir; aceitar o resíduo por escrito | Não | Nenhum |
| **E** | Não soltar o marcador na limpeza | Sim | **É o `BUSY` permanente** (`REG-RF1-02`). Rejeitada |

**Opção A, o que é e o risco real.** No lugar das linhas `:574-577`, cerca de três linhas: documento nulo continua como hoje (`latest.size > 0`); documento com marcador continua comparando revisão; **documento sem marcador e `latest.size > 0` passa a ser "atrás"**. É a mesma ideia que o gate escreveu ("tratar como atrasada a leitura cujo documento não tem marcador quando existe marcador de outro documento", `gate.yml:397-398`) e é simétrica ao tratamento do documento nulo que já existe em `:575`. Efeito no cenário: D espera o `storage`; quando a cópia dela passa a ter Y, relê, `latest.get(Y)` não passa da revisão lida e ela segue; `assertExpectedRevision(1, 1)` **passa** porque a revisão numérica de Y também é 1 (`:419-424`), e D grava Y revisão 2 com os pacientes de C **e** de D, sem perda. Se C tivesse gravado duas vezes (Y revisão 2), D receberia `CONFLICT` (esperada 1, atual 2). A causa de o resultado depender do número é que a API só carrega a revisão, não o documento (ver opção C).

Onde A pode dar `BUSY` a quem está em dia (só nestes casos, nenhum medido): o documento atual W não tem marcador (a aba que o gravou foi fechada ou recarregada, ou W foi escrito por aba de versão anterior sem marcador) **e** existe um marcador de outro documento Z de aba viva que não soltou. Pela leitura, Z só sobrevive se a aba dona não processou o evento de limpeza (aba congelada; chave trocada por edição direta no DevTools, que gera `newValue` não nulo e não solta: `:529`) e W foi criado sem passar por `documentId === null` com Z de pé (que já faz C esperar, `:575`). Mesmo nesses casos: o teto de 3 s limita cada tentativa, nada é gravado, e o marcador some quando a aba dona grava, recarrega ou fecha. É a mesma classe do resíduo (i) do gate (`gate.yml:384-388`). **Não verificado no Chrome real.**

Um segundo custo de A, menor: se o marcador estrangeiro some sem que chegue evento `storage` à aba em espera (soltura assíncrona em milissegundos, resíduo (ii) do gate, `:389-391`), a espera só termina no teto e responde `BUSY` uma vez; a tentativa seguinte grava. Como o código espera só por evento ou teto (`:612`), não por soltura de marcador.

**Opção B** reduz o primeiro risco (marcador de documento mais antigo que o atual não bloqueia), mas muda o nome do marcador (efêmero, no Web Locks; não o formato do `localStorage`), depende do relógio da máquina e convive com abas de build anterior. Mais código do que o item `low` justifica. **Opção C** é a correção completa do "mesmo número de revisão, outro documento", mas mexe nas assinaturas de `savePatient`, `saveExam`, `deletePatient`, `deleteExam` e em cinco componentes (`FreeLabApp.tsx`, `FreePatientForm.tsx`, `FreeExamForm.tsx`, `FreePatientList.tsx`, `FreeEvolutionTable.tsx`); fora do escopo de um `low`.

## Critérios de aceite

> "Dublê" = o conjunto `FakeLockManager`/`FakeTab`/`BrowserStorage` de `web/tests/unit/lab-free-cache-entre-abas.test.ts:41-183`. Comandos a partir de `web/` (o `npm test` da raiz roda o mesmo glob `tests/unit/**/*.test.ts`):
> `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/lab-free-cache-entre-abas.test.ts`
> ACs reescritos pelo @po para a decisão D1 (Opção A **com** a soltura do marcador próprio quando outro documento é gravado por fora, chamada aqui de **A2**). Ver "Decisões do @po".

- [x] **AC1. Caso determinístico que falha antes (vermelho reproduzível com o arquivo da base).** O arquivo existente ganha o caso **T1**; o vermelho se prova rodando o arquivo de teste da entrega com o `storage.ts` da base (`git show 0883953:web/src/lib/lab-free/storage.ts`), não pela forma do commit (texto ajustado pelo @po em 2026-12-06, PROC-RF8-03). T1 segue esta ordem e só com o dublê: (1) a aba A grava o paciente A (documento X, revisão 1); (2) as abas D e C nascem (`new FakeTab(browser)`) com a cópia de X revisão 1; (3) C remove a chave v2 (`tabC.storage.removeItem`); (4) `tabA.deliver()` (A recebe o evento com `newValue === null` e solta `X:1`) e `nextMacrotask()`; (5) C grava o paciente C com revisão 0 (documento Y, revisão 1); **pré-condição** afirmada: os marcadores do gerenciador são só os de Y; (6) D grava o paciente D com revisão 1 por `settleAfterStall`, e a gravação de C só chega a D (`tabD.deliver()`) depois de D ter lido dentro do lock e consultado os marcadores. Asserção principal, com a mensagem literal `gravação do documento novo perdida em silêncio`: o paciente C está no armazenamento final. Contra o `storage.ts` **sem** correção: falha em **10/10** execuções do arquivo **por essa asserção** (não pela pré-condição, montagem, timeout ou exceção). Mensagem registrada em "Medições". Sondagem do @po (cópia descartável fora do repositório, apagada): no `HEAD` `9d231d7`, 3/3 execuções falham por essa asserção; armazenamento final na revisão 2 com os pacientes A e D, sem o C.
- [x] **AC2. Ordem forçada, sem tempo.** T1 e os demais casos novos impõem a ordem pelo dublê (`deliver()`, `deliverClear()`, `settleAfterStall`, `settleOrHitCeiling`, `nextMacrotask`, que é ordenação do laço de eventos, como nos casos existentes); o teto usa `t.mock.timers`, como `:370-388`. Proibido: `setTimeout`/sleep real, `waitForTimeout`, repetição até "pegar" a corrida, aumento de `LOCK_TIMEOUT_MS`.
- [x] **AC3. Correção (D1 = A + A2).** Só estas mudanças em `storage.ts`:
  1. **Regra de "atrás"** (`isBehindPublishedCommit`, `:574-577`): documento nulo **ou** documento sem marcador em `latest` é atrás quando `latest.size > 0`; documento com marcador compara a revisão como hoje. `latest` continua sendo o de `latestPublishedRevisions` (marcador já solto pela própria aba não conta, `:560`).
  2. **A2, no ouvinte de `installExternalClearListener`** (`:528-532`): além dos dois casos de hoje, a aba solta o próprio marcador ao receber evento `storage` da chave v2 com `newValue` não nulo cujo `documentId` (lido do JSON sem deixar exceção escapar) é **diferente** do documento do marcador próprio. Mesmo documento, `newValue` ilegível ou sem `documentId` em texto: mantém o marcador (o caso `:663` segue valendo sem alteração).
  3. Comentário do bloco (`:475-493`): uma ou duas frases para os dois casos.
  Com a correção, T1 passa **10/10** com D **concluindo** (D2): revisão final 2, pacientes C e D presentes, paciente A ausente (D não regravou a cópia de X). A espera, quando não recebe o evento, termina em `BUSY` no teto **sem gravar** (comportamento já existente em `:601-612`). Nenhum texto visível muda (`getFreeLabMutationErrorCopy`, `:64-81`, intacta). Sondagem do @po (cópia descartável de `storage.ts` fora do repositório, apagada): com 1 e 2, os 15 casos existentes e os casos T1, T1b, T2, T3, T4 e T6 desta story passaram em 3/3 execuções; com só a regra 1, T6 terminou em `BUSY` em 3/3.
- [x] **AC4. Casos de contrato acrescentados.** Todos passam depois. A coluna "Antes" é o esperado contra o `storage.ts` sem correção; o observado vai para "Medições".

  | Caso | Cenário | Depois | Antes |
  |---|---|---|---|
  | T1 | AC1 | D conclui; C e D presentes, A ausente, revisão 2 | falha (AC1) |
  | T1b | igual ao T1, mas a entrega a D vem em dois eventos: `tabD.deliverClear()` e, na macrotarefa seguinte, `tabD.deliver()` (D primeiro vê o vazio, depois Y) | igual ao T1 | falha |
  | T2 | C grava duas vezes antes de D (Y revisão 2) | D recebe `CONFLICT`; armazenamento igual, byte a byte, ao que C gravou | falha |
  | T3 | a gravação de C nunca chega a D; relógio simulado em 3 000 ms | D termina em `BUSY`; armazenamento igual ao que C gravou | falha |
  | T4 | documento X escrito por aba sem marcador (versão anterior ou aba já fechada) e gerenciador sem nenhum marcador | aba em dia grava de primeira (`settleOrHitCeiling` + `assertSavedFirstTry`) | passa |
  | T5 | limpeza com todas as abas notificadas; C grava Y; A e D, já com Y, gravam | as duas de primeira, sem `BUSY` (`settleOrHitCeiling` + `assertSavedFirstTry`) | passa |
  | T6 | **guarda da A2**: A grava X e fica parada com `X:1`; outra aba troca a chave v2 por cópia válida de X com `documentId` diferente (W); `tabA.deliver()`; `nextMacrotask()`; aba B nova (cópia W) grava com revisão 1 | grava de primeira (`settleOrHitCeiling` + `assertSavedFirstTry`) | passa |

- [x] **AC5. O `BUSY` permanente não volta.**
  1. Os **15** casos existentes (`:313`, `:335`, `:345`, `:357`, `:370`, `:392`, `:438`, `:463`, `:492`, `:522`, `:573`, `:606`, `:637`, `:663`, `:701`) ficam sem alteração e verdes. Verificação: `git diff --numstat origin/main...HEAD -- web/tests/unit/lab-free-cache-entre-abas.test.ts` com **0** linhas removidas (o cabeçalho e os auxiliares só podem ganhar linhas).
  2. T4, T5 e T6 provam por execução que documento sem marcador, limpeza com eventos entregues e troca do documento por outra aba seguem gravando de primeira.
  3. **Prova no Chrome real (@qa, D4).** Cópia temporária de spec **fora do repositório**, projeto `chromium`, build de produção do `HEAD`, `--retries=0 --workers=1`, como o @qa fez na `REL-FIX-001` (`story REL-FIX-001:218-223`). Vias: (a) `removeItem` da chave v2 na própria aba; (b) `removeItem` em outra aba; (c) `clear()` na própria aba; (d) `clear()` em outra aba; (e) **nova (A2):** outra aba troca a chave v2 por cópia com `documentId` diferente. Em cada via: cadastrar na aba que gravou antes e numa aba nova. **2 execuções por via, 10/10** gravam de primeira (diálogo fechado, sem alerta, sem `BUSY`). Medição informativa, que não reprova: (f) a mesma troca da via (e) feita **na própria** aba que gravou (sem evento para ela): registrar o que a outra aba recebe e se a aba dona grava de primeira (resíduo (iv), ver "Riscos"). Se (a) a (e) derem `BUSY`, vale o AC9.
  4. O teste existente `cross-browser-smoke.spec.ts › free lab prevents silent loss when two tabs save the same revision` passa **10/10** com o comando de referência da `REL-FIX-001` (AC1 daquela story: `chromium-tablet-smoke`, `--retries=0`, build de produção do `HEAD`), com `git diff` do spec e de `web/playwright.config.ts` vazio.
  5. Firefox e WebKit: os jobs de smoke do CI (`firefox-smoke` e `webkit-smoke`, `web/playwright.config.ts:82` e `:90`) verdes **na 1ª tentativa** no run do PR; o @devops registra o run. Falha neles volta ao @dev; não é dispensável.
- [x] **AC6. Mutações obrigatórias** (script fora do repositório, uma por vez em `storage.ts` do `HEAD`, uma execução do arquivo de teste, `storage.ts` restaurado ao fim; tabela com id, caso que matou e primeira linha da mensagem em "Medições"):

  | Id | Mutação | Deve morrer em |
  |---|---|---|
  | M1 | voltar `isBehindPublishedCommit` ao do `HEAD` (sem a regra 1) | T1, T1b, T2, T3 |
  | M2 | a regra 1 devolve `true` mesmo com `latest.size === 0` | T4 |
  | M3 | documento **com** marcador também passa a usar `latest.size > 0` | casos existentes (sondagem do @po: vários falham, entre eles `:392`; a execução foi cortada pelo limite de 120 s, então o @qa registra a lista exata) |
  | M4 | a regra 1 com `latest.size > 1` | T1, T1b, T2, T3 |
  | M5 | a espera de `:612` só pelo teto (ignora `storageChanged`) | T1, T1b, T2 |
  | M6 | no teto, gravar em vez de `BUSY` | T3 (e `:370`) |
  | M7 | remover a A2 (ouvinte igual ao do `HEAD`) | T6 |
  | M8 | A2 sem comparar o documento (solta com qualquer `newValue` não nulo) | `:663` (sondagem do @po: morreu) |

  Mutação viva exige caso novo ou justificativa escrita de equivalência (como a M4 da `REL-FIX-001`). Controle: os 15 casos existentes passam sem alteração antes e depois.
- [x] **AC7. Gates na raiz:** `npm run lint`, `npm run typecheck` e `npm test` verdes; contagem de testes antes e depois registrada em "Medições" (depois = antes + 9, os casos T1, T1b, T2 a T6, T7 e T8: 1024 → **1033**). Ajustado pelo @po em 2026-12-06 (TEST-RF8-01); a medição anterior, 1031 (+7), vale para `493b02b` e é refeita depois do AC10.
- [x] **AC8. Escopo fechado e sem paliativo.** `git diff --name-only origin/main...HEAD` lista **só** `web/src/lib/lab-free/storage.ts`, `web/tests/unit/lab-free-cache-entre-abas.test.ts` e esta story. Em `storage.ts`, os trechos alterados ficam dentro de `:475-493`, `:528-533` e `:574-577` (numeração do `HEAD`; conferir pelos cabeçalhos dos trechos do `git diff`). Diff vazio em `web/src` fora de `storage.ts`, `web/tests/e2e/`, `web/playwright.config.ts`, `.github/`, `supabase/`, `docs/STATUS.md` e `docs/plano-conclusao-2026-12.md`. Nenhuma migration, API ou mudança de banco; nenhum texto visível novo ou alterado. `grep -nE "\.(skip|only)\(|fixme|todo:" web/tests/unit/lab-free-cache-entre-abas.test.ts` vazio (hoje vazio). Sem aumento de `LOCK_TIMEOUT_MS`, sem retry e sem espera fixa para "ganhar" a corrida.
- [x] **AC9. Critérios de parada.** O @dev (ou o @qa, no gate) **para**, não entrega a correção, registra em "Medições" o que mediu e devolve ao @po se: (a) qualquer via (a) a (e) do AC5.3 der `BUSY`; (b) T4, T5 ou T6 falharem com a correção e só passarem afrouxando a regra (tempo, retry, tirar a comparação de documento da A2); (c) T1 não falhar 10/10 antes pela asserção principal; (d) o trabalho passar de 1 d. **Proibido entregar só a regra 1 sem a A2**: é o `BUSY` permanente do T6. A story não fica pronta se o AC5 não passar.
- [x] **AC10. Guardas da A2 com teste (TEST-RF8-01, acrescentado pelo @po em 2026-12-06).** Só `web/tests/unit/lab-free-cache-entre-abas.test.ts` muda; `git diff 493b02b -- web/src/lib/lab-free/storage.ts` vazio. Dois casos novos, no formato das sondas S1 e S2 do @qa, cada um um único `test(...)` (sem laço que gere vários casos):
  - **T7.** Aba A com marcador `X:1`. Outra aba grava na chave v2, em sequência, `'{nao-e-json'`, `{"kind":"x","revision":3}` (sem `documentId`), `{"documentId":42,"revision":3}`, `{"documentId":null,"revision":3}`, `'null'`, `'5'` e `'[]'`; a cada valor, `tabA.deliver()` não lança exceção (`assert.doesNotThrow`), `nextMacrotask()`, e o marcador `X:1` continua de pé.
  - **T8.** Mesma montagem; outra aba grava `{"documentId":"outro"}` em `vetdorim_free_patients`, em `vetdorim_free_state_v1` e numa chave alheia; a cada uma, `tabA.deliver()` e `nextMacrotask()`; o marcador `X:1` continua de pé.
  - **Aceite.** (1) T7 e T8 passam 10/10 com o `storage.ts` da `HEAD` e também com o da base (são guardas, não vermelho). (2) Mutações, uma por vez, uma execução do arquivo, `storage.ts` restaurado ao fim: **Q3** (sem `try`), **Q4** (não texto conta como diferente) e **Q5** (ilegível solta) morrem em T7; **Q8** (A2 para qualquer chave) morre em T8. Q2 segue viva e equivalente (justificativa do gate). M1 a M8, Q1, Q6, Q7 e Q9 continuam mortas. (3) Arquivo: 24 casos, todos verdes; 0 linhas removidas (AC5.1). (4) `npm test` na raiz: **1033/1033** (AC7). Resultado em "Medições".

## Definição de pronto

AC1 a AC8 e AC10 marcados com evidência registrada (AC10 e a nova contagem do AC7 acrescentados pelo @po em 2026-12-06): T1 falhando 10/10 antes pela asserção e passando 10/10 depois (AC1, AC3), T1b e T2 a T6 (AC4), os 15 casos existentes sem alteração (AC5.1), 10/10 nas vias (a) a (e) no Chrome, (f) registrada, 10/10 do teste existente e os smokes de Firefox e WebKit verdes na 1ª tentativa no CI (AC5.3 a AC5.5), mutações M1 a M8 mortas ou equivalência justificada (AC6) e gates verdes (AC7). "Coberto" sem execução e contagem não conta.

## Decisões para o @po

> Cada uma com a recomendação do @sm. O que o @po não responder fica como recomendado.

### D1. Corrigir (opção A), corrigir de forma mais completa (B ou C) ou aceitar o resíduo (D)

- **A (recomendada).** Menor mudança, é a sugestão do gate e do plano, simétrica à regra do documento nulo já existente (`storage.ts:575`), com prova determinística. Contra: abre um caminho pequeno para `BUSY` (descrito acima) que o AC5 tenta fechar com testes e prova no Chrome; **não elimina o risco por construção**.
- **B.** Reduz o risco de `BUSY` com um relógio no marcador; custa mais código, mistura versões de abas e depende do relógio. Contra para um item `low`.
- **C.** Resolve também o "mesmo número de revisão, documento diferente"; muda 4 assinaturas e 5 componentes. Contra: fora de escopo e de risco maior que o defeito.
- **D (não corrigir).** Probabilidade muito baixa e sem botão de limpar no produto; zero risco novo. Contra: o plano e o gate pedem; "aceito por escrito" precisaria do @po e do dono.
- **E.** Rejeitada: é a `REG-RF1-02`.

### D2. Quando D alcança Y com a mesma revisão numérica: gravar sobre Y ou exigir `CONFLICT`

- **A (recomendada).** Aceitar que, com a revisão numericamente igual, D grava sobre Y (nenhum dado de C se perde; o rascunho de D é salvo). O teste afirma o invariante "o documento de C não foi perdido", não o código exato. Contra: D não vê o aviso de conflito num caso em que a tela dela mostrava outro documento.
- **B.** Exigir `CONFLICT` sempre: só com a opção C (documento na API). Fora de escopo.

### D3. `BUSY` espúrio quando o marcador estrangeiro some sem evento para a aba que espera

- **A (recomendada).** Aceitar: a aba responde `BUSY` uma vez no teto e a tentativa seguinte grava (mesma classe do resíduo (ii) do gate, `gate.yml:389-391`). Sem código extra.
- **B.** Esperar também a soltura do marcador estrangeiro (por exemplo, pedir o lock desse nome e aguardar). Mais código e mais superfície no Web Locks; só se a prova do AC5.3 mostrar o problema.

### D4. Prova no Chrome real é obrigatória?

- **A (recomendada).** Sim (AC5.3 e AC5.4). O `BUSY` permanente da iteração 1 passou nos testes do repositório e só apareceu no Chrome, por medição do @qa. Contra: não exercita o cenário D (exige milissegundos entre três abas); só prova que as vias de limpeza seguem gravando. Firefox e WebKit não rodam neste ambiente (ficam para o CI).
- **B.** Só unitário. Mais barato; repete o buraco que a iteração 1 teve.

### D5. Fechamento do achado no gate de origem

- **Recomendado:** o @qa registra no gate da própria story que o `REL-RF1-06` está fechado; o @po (ou o orquestrador) ajusta o `status` do achado no gate da `REL-FIX-001` depois do merge, como já foi feito para outros achados (`d524b4f`). Esta story não edita o gate antigo.

## Decisões do @po (2026-12-06, Pax)

> Respondem às perguntas acima e valem sobre elas. Nenhuma exige nova rodada de validação; os critérios de parada estão no AC9.

- **D1 = A + A2.** A regra 1 (Opção A) fecha a perda do T1. Sozinha, ela **reabre um `BUSY` permanente**: se outra aba troca a chave v2 por um documento diferente (DevTools, extensão, cópia colada), a aba que gravou recebe o evento, não solta o marcador (o ouvinte de `:529` só solta com `newValue === null`) e todas as outras abas leem um documento sem marcador ao lado de um marcador estrangeiro: `BUSY` a cada tentativa até a aba dona gravar, recarregar ou fechar. Sondagem do @po no dublê (T6, 3/3): `HEAD` grava; só a regra 1 dá `BUSY`; regra 1 + A2 grava. A A2 é uma condição no ouvinte que já existe, simétrica à soltura por limpeza, e não afrouxa o `:663` (gravação comum do mesmo documento continua sem soltar; a mutação M8 morre nele). B, C e D rejeitadas pelos motivos do @sm; E rejeitada (é a `REG-RF1-02`).
- **D2 = A.** Com a revisão numericamente igual, D grava sobre Y; nenhum dado de C se perde e o que D digitou é salvo. É o mesmo desfecho que D já tem hoje quando os eventos chegam antes do clique. T1 afirma o desfecho exato (D conclui; C e D presentes; A ausente; revisão 2).
- **D3 = A.** Aceito `BUSY` uma vez quando a espera não recebe evento; a tentativa seguinte grava. Sem código extra. No cenário do T1 o evento sempre vem, porque C gravou.
- **D4 = A (obrigatória), com o ambiente definido.** Exigido: AC5.3 (vias (a) a (e), 2 execuções cada, 10/10; (f) só registrada) e AC5.4 (10/10). "Chrome real" = navegador Blink de verdade, com abas em processos separados, não o dublê. Neste ambiente o @po viu `/usr/bin/google-chrome` = "Google Chrome for Testing 158.0.8127.88", que é o canal padrão fora do CI (`web/playwright.config.ts:7`; projetos em `:66` e `:74`). Se no ambiente do @qa houver só o Chromium do Playwright: rodar com `PLAYWRIGHT_CHANNEL` vazio (por leitura de `:7`, `''` não é nulo para o `??` e o `...(localChromiumChannel ? … : {})` o ignora, então o Playwright usa o Chromium instalado; **não executado pelo @po**) ou `CI=1`, e registrar `browser.version()` e o caminho do executável. Vale como prova; não vale trocar por dublê. Firefox e WebKit só no CI (AC5.5).
- **D5 = recomendado.** O @qa registra no gate desta story que o `REL-RF1-06` está resolvido e acrescenta o resíduo (iv) como aceito (low). Depois do merge, o @po (ou o orquestrador) muda o `status` do `REL-RF1-06` para `closed` no gate da `REL-FIX-001`, com `resolution` citando esta story e o hash do merge, num commit só de docs, como em `d524b4f`. Esta story não edita o gate antigo.
- **Estimativa.** Fica 0,5 d do plano (a A2 acrescenta uma condição, um caso e uma via); teto 1 d (AC9(d)).

### Casos em que a correção poderia fazer uma aba esperar à toa (analisados pelo @po)

| Caso | Com A + A2 | Fonte |
|---|---|---|
| Marcador estrangeiro de aba viva, documento trocado **em outra aba** | A dona recebe o evento e solta (A2); as outras gravam de primeira | T6; via (e) |
| Marcador estrangeiro, documento trocado **na própria aba dona** (sem evento para ela) | As outras abas recebem `BUSY` até a dona gravar (ela grava de primeira: `releaseOwnCommitIfStale`, `:579-584`), recarregar ou fechar. Sem perda. **Resíduo (iv), aceito**: exige editar o armazenamento à mão na aba que gravou; mesma classe do resíduo (i) do gate da `REL-FIX-001` | sondagem do @po (3/3); via (f) |
| Aba congelada ou sem evento de limpeza | Igual a hoje (resíduo (i)). A regra 1 não piora: um documento novo não nasce com marcador estrangeiro de pé, porque quem cria lê documento nulo e já espera (`:575`) | leitura |
| Aba única depois da limpeza | Nunca espera: sem outra aba não há marcador estrangeiro; o próprio marcador obsoleto é solto (`:579-584`) e marcador solto não conta (`:560`) | leitura; `:438`, `:492` |
| Importação ou restauração de arquivo | Não existe na aplicação: a única escrita da chave v2 é `storage.ts:452`; os componentes só leem e escutam (`FreeLabApp.tsx:117-126`). Restauração manual = troca por fora (linhas 1 e 2) | `grep` em `web/src/lib/lab-free/` e `web/src/components/ferramentas/lab-free/` |
| Duas planilhas legítimas | Não existe: uma chave por origem (`:18`). Outro perfil ou janela anônima tem armazenamento e gerenciador de locks próprios (modelo do navegador; não verificado em navegador) | leitura |
| Aba de versão anterior (sem marcador) | Documento sem marcador e sem marcador nenhum grava de primeira | T4; `:663` |

### Experiência final da pessoa na aba D

- **Caso comum (Y na revisão 1, D enviou revisão 1):** o salvar demora alguns milissegundos a mais (até a cópia de D receber Y) e conclui. O cadastro de D entra **junto** com o de C; o de C não some. A lista de D passa a mostrar o documento Y (os dados antigos de X já tinham sido apagados por quem limpou). A tela de D tende a mostrar o aviso que já existe, "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." (`FreeLabApp.tsx:89-95`, disparado pelo evento `storage`, `:117-126`; por leitura, **não visto em navegador**). Se D editava um paciente de X, ele volta a existir em Y com a edição de D (`savePatient` acrescenta quando não acha o id, `storage.ts:657-664`): nada se perde.
- **Y já em outra revisão:** `CONFLICT` com a mensagem existente "Os dados foram alterados em outra aba. Seu rascunho foi preservado; revise os dados atualizados e confirme novamente." (`storage.ts:69`). O reenvio grava em Y.
- **Exame de um paciente de X:** `PARENT_NOT_FOUND`, mensagem existente "Este paciente foi excluído em outra aba. O exame não foi salvo; copie o rascunho antes de fechar." (`storage.ts:75`).
- **Evento não chega em 3 s:** `BUSY`, mensagem existente (`storage.ts:72`); a tentativa seguinte cai num dos casos acima.

Em nenhum caso a pessoa perde em silêncio o que digitou em D ou o que C salvou. Aceitável. **Nenhuma mensagem nova ou alterada.**

## Validação do @po (2026-12-06)

**Checklist de 10 pontos** (`.claude/rules/story-lifecycle.md:41-54`):

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa | OK. Sequência e linhas citadas conferidas por leitura (`storage.ts:18-24`, `:357-399`, `:419-473`, `:511-618`); cenário reproduzido no dublê pelo @po (3/3) |
| 3 | ACs testáveis | Parcial no rascunho: desfecho do T1 indefinido (D2 aberta); AC5.1 listava 10 dos 15 casos e o `--numstat` não distingue "fora do comentário"; nenhum caso para o `BUSY` novo da troca de documento; M3 com expectativa não conferida. Corrigidos (AC1, AC3, AC4, AC5, AC6) |
| 4 | Escopo IN/OUT | OK, ampliado em uma condição do ouvinte (D1), com trechos de `storage.ts` fixados no AC8 |
| 5 | Dependências | OK (`REL-FIX-001` Done; nada pendente) |
| 6 | Estimativa | OK (0,5 d, teto 1 d) |
| 7 | Valor | OK (perda silenciosa rara, correção pequena) |
| 8 | Riscos | Parcial no rascunho: o `BUSY` permanente da troca de documento por outra aba (o risco real da Opção A) não estava descrito; faltava o resíduo (iv). Escritos |
| 9 | Definição de pronto | OK, atualizada (T1b, T6, via (e), M7, M8, smokes do CI) |
| 10 | Alinhamento com o plano | OK: B-12 "caso determinístico que falha antes e passa depois, sem voltar o `BUSY` permanente" |

**Nota: 8/10. GO.** Status: Draft → Ready.

**Ajustes feitos pelo @po:** AC1 com ordem passo a passo, pré-condição e mensagem literal; AC3 reescrito para A + A2, com desfecho exato do T1; AC4 em tabela, com T1b e T6; AC5.1 com os 15 casos e 0 linhas removidas; AC5.3 com a via (e) e a medição (f), 10/10; AC5.5 novo (Firefox e WebKit no CI); AC6 com M7 e M8 e M3 corrigida; AC7 com "antes + 7"; AC8 com trechos de `storage.ts` e "nenhum texto visível"; AC9 com quatro critérios de parada e a proibição de entregar só a regra 1; escopo, riscos, tarefas, File List e texto do plano.

**Não verificado pelo @po:** nada no Chrome real, Firefox ou WebKit; `npm test`, `lint` e `typecheck` não rodados; sondagens com 3 execuções, não 10; contagem exata da M3 (execução cortada); se limpar dados pelo DevTools ou pelas configurações dispara `storage`; locks de abas congeladas ou em cache de navegação; o aviso de "Dados atualizados" na aba D e a preservação do rascunho em `CONFLICT` em navegador; o efeito de `PLAYWRIGHT_CHANNEL` vazio (só leitura).

## Riscos

- **`BUSY` permanente** (o principal): ver seções acima; mitigado por AC5 e AC9; não eliminado por construção na Opção A.
- **`BUSY` permanente pela troca de documento (achado do @po):** só com a regra 1, uma troca da chave v2 por outro documento feita em outra aba deixa todas as abas em `BUSY` até a aba dona gravar, recarregar ou fechar (T6, sondagem 3/3). Fechado pela A2 (D1), guardado por T6, M7 e a via (e).
- **Resíduo (iv), aceito pelo @po (low):** a mesma troca feita **na própria** aba que gravou (sem evento para ela) deixa as outras abas em `BUSY` até a dona gravar (ela grava de primeira), recarregar ou fechar. Sem perda. Exige editar o armazenamento à mão; mesma classe do resíduo (i). Medido como informação na via (f).
- **Resíduo (v), aceito pelo @po (low, REL-RF8-02):** outra aba troca a chave v2 por um documento W e depois devolve X:2 à mão; a A2 solta o marcador no evento de W, e uma aba atrasada com a cópia X:1 grava por cima de X:2 (na base, `CONFLICT`). Exige duas escritas manuais do armazenamento; só reproduzido no dublê (sonda S8). Ver "Decisões do @po sobre os achados do gate".
- **A2 solta um marcador que ainda protegia alguém:** só se a troca por outro documento vier de quem não publica marcador (DevTools ou aba de versão anterior); nesse caso a gravação por fora já não tem proteção hoje. A A2 não age com o mesmo documento (`:663`, M8).
- **Teste que não depende da correção** (o que reprovou a iteração 1 da `REL-FIX-001`, `TEST-RF1-01`): mitigado pelo AC1 (10/10 antes), pelo ponto de entrega do dublê (a entrega só depois de a aba D ter lido e consultado os marcadores) e pelas mutações do AC6.
- **Dublê diferente do navegador:** o caso foi reproduzido só no dublê (como o gate registra, `gate.yml:444`). Não há como exercitar três abas em milissegundos no Chrome com segurança; a prova real cobre as vias de limpeza, não o cenário D.
- **Regra de "atrás" mais larga que o necessário:** M3 e `:392`/`:573` guardam contra um ramo que valha para documentos com marcador.
- **Abas de build anterior** (sem marcador) convivendo: já tratado pela `REL-FIX-001` (`story REL-FIX-001:245`); o T4 cobre o documento sem marcador.

## Fora de escopo

- Botão ou fluxo de limpar dados na planilha pública; qualquer texto ou fluxo novo na tela.
- Mudar a assinatura das funções de gravação ou os componentes React (opção C).
- Mudar o formato do armazenamento v2, as chaves v1, o teto de 3 s ou o nome do lock.
- A planilha autenticada do `/lab`, banco, API, migration, CI.
- Resíduos (i) e (ii) do gate da `REL-FIX-001` (aceitos pelo @qa) e `TEST-RF1-05` (tratado na `REL-FIX-001`, `story:253`; **nota do @po:** o gate ainda o lista com `status: open`, `gate.yml:412-416`; acertar junto com a D5, fora desta story).
- Firefox e WebKit locais (ausentes neste ambiente); a conferência é do CI.

## Tarefas

1. @dev: T1 no arquivo de teste (o vermelho vale pelo `storage.ts` da base, AC1); rodar 10 vezes contra o `storage.ts` atual e registrar a falha pela asserção (AC1, AC2).
2. @dev: acrescentar T1b e T2 a T6; T4, T5 e T6 devem **passar** já antes da correção (são o guarda do `BUSY`); T1b, T2 e T3 devem falhar antes; registrar o observado.
3. @dev: regra 1, A2 e comentário do bloco (AC3); os 7 casos novos verdes 10/10; os 15 casos antigos intactos (AC5.1).
4. @dev: `npm run lint`, `npm run typecheck`, `npm test` (AC7); conferir escopo (AC8); registrar em "Medições" e no Dev Agent Record.
5. @qa: mutações M1 a M8 (AC6); prova no Chrome real, vias (a) a (f) (AC5.3) e AC5.4; conferir escopo e ausência de `skip`/`only`; gate com o resíduo (iv).
6. @devops: smokes de Firefox e WebKit verdes na 1ª tentativa no CI do PR (AC5.5).
7. @po: feito (validação e D1 a D5). Pós-merge, fechar o achado no gate de origem (D5).

## Texto proposto para o plano e o STATUS (não editados por este @sm)

- `docs/plano-conclusao-2026-12.md`, linha B-12 (texto final, decidido pelo @po): acrescentar ao fim da descrição "Story `REL-FIX-008` (Ready, GO 8/10). Corrige `isBehindPublishedCommit` (`web/src/lib/lab-free/storage.ts:574-577`) para tratar como atrás a leitura de um documento sem marcador quando existe marcador de outro documento, e faz a aba soltar o próprio marcador quando outra aba grava um documento diferente (sem isso a regra reabriria o `BUSY` permanente)" e, em "Pronto quando", "Caso determinístico que falha antes e passa depois, sem voltar o `BUSY` permanente: os 15 casos existentes do arquivo sem alteração, 10/10 nas cinco vias de limpeza e troca de documento no Chrome e smokes de Firefox e WebKit verdes no CI".
- `docs/STATUS.md`: nenhuma linha antes do merge (o @po não edita o STATUS). Depois do merge: "Planilha pública: REL-RF1-06 (documento trocado depois de limpeza externa) fechado pela `REL-FIX-008`", com o hash do merge e o run do CI, sem inventar números antes da execução.

## Testing

- Unidade: `npm test` na raiz; para iterar, o comando por arquivo no cabeçalho dos ACs. Mutações por substituição exata, uma por vez, desfeitas com `git checkout --`.
- Real: AC5.3 e AC5.4 no Chrome (`/usr/bin/google-chrome`, projeto `chromium` e `chromium-tablet-smoke`; build de produção do `HEAD`). Sem Chrome, ver D4. Firefox e WebKit: AC5.5, no CI.

## Não verificado (por este @sm)

- Que o cenário (iii) ocorre em navegador real: só reproduzido no dublê, por mim (1 execução) e pelo @qa da `REL-FIX-001` (gate `:393`, `:444`).
- Se limpar dados pelo DevTools ou pelas configurações do Chrome dispara `storage` nas abas abertas (o gate também não verificou, `:385-387`); isso decide quão estreita é a janela e se o resíduo (i) acontece junto.
- A variante em que a própria aba A é a que grava com cópia antiga: concluída só por leitura (`:575`); a execução do rascunho terminou em erro que não inspecionei.
- Que a opção A provoca (ou não) `BUSY` em algum caso real; os casos citados são raciocínio sobre `:529`, `:575` e `:612`, não medição.
- A contagem atual de `npm test` e o estado de `lint`/`typecheck` no `HEAD`: **não rodei** (só o arquivo de teste da planilha, 15/15 duas vezes).
- Firefox e WebKit; CI; `LOCK_TIMEOUT_MS` sob carga; o comportamento de `navigator.locks.query` com abas congeladas ou descartadas pelo navegador.
- Não rodei nenhum E2E e não toquei no plano, no STATUS nem no gate da `REL-FIX-001`.

## File List

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab-free/storage.ts` | Modificado (`493b02b`): `isBehindPublishedCommit`, ouvinte de `installExternalClearListener` (A2) e comentário do bloco REL-FIX-001; +17/-2 |
| `web/tests/unit/lab-free-cache-entre-abas.test.ts` | Modificado (`493b02b`): T1, T1b e T2 a T6 e helpers acrescentados; +207/-0. Modificado (`f210497`, AC10): T7 e T8 acrescentados; +63/-0 |
| `docs/stories/REL-FIX-008.planilha-publica-documento-trocado-depois-de-limpeza-externa.md` | Modificado: Status, checkboxes, Medições, Dev Agent Record, File List e Change Log |

### File List (prevista pelo @sm)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab-free/storage.ts` | Modificado: `isBehindPublishedCommit` (`:574-577`), condição do ouvinte de limpeza (`:528-532`, A2) e comentário do bloco REL-FIX-001 (`:475-493`) |
| `web/tests/unit/lab-free-cache-entre-abas.test.ts` | Modificado: casos T1, T1b e T2 a T6 acrescentados; nenhum caso existente alterado |
| `docs/stories/REL-FIX-008.planilha-publica-documento-trocado-depois-de-limpeza-externa.md` | Criado (este arquivo); Status, checkboxes, Medições, Dev Agent Record e QA Results atualizados por @dev e @qa |

## Medições

> Registradas pelo @dev em 2026-12-06, no worktree `local/b12`, base `0883953`. Logs brutos ficaram fora do repositório (scratchpad da sessão), não versionados.

**Antes (base `0883953`, sem nenhuma mudança).** `npm test` na raiz: `ℹ tests 1024`, `ℹ pass 1024`, `ℹ fail 0`. Arquivo de teste sozinho (comando do cabeçalho dos ACs): 15/15.

**Vermelho (AC1, AC4 "Antes").** Os 7 casos novos acrescentados, `storage.ts` ainda igual ao da base. 10 execuções do arquivo: **10/10** com `# tests 22`, `# pass 18`, `# fail 4`. Falharam sempre os mesmos quatro: T1, T1b, T2 e T3; os quatro **pela asserção principal** (`failureType: 'testCodeFailure'`, `AssertionError`), 40/40 com a mesma mensagem. Saída do T1 (execução 1):

```text
not ok 16 - REL-FIX-008 T1: aba com cópia anterior à limpeza não grava por cima do documento novo de outra aba
  failureType: 'testCodeFailure'
  error: 'gravação do documento novo perdida em silêncio'
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  stack: assertNewDocumentKept (…/lab-free-cache-entre-abas.test.ts:777:10)
```

A pré-condição (só marcadores de Y) passou em todas: o erro sai de `assertNewDocumentKept`, chamada depois dela. T4, T5 e T6 passaram antes, como a tabela do AC4 prevê. O conteúdo final do armazenamento no vermelho (revisão e pacientes) **não foi registrado** por mim; só a ausência do paciente C, pela asserção.

**Verde (AC3, AC4).** Com a correção: 10 execuções do arquivo, **10/10** com `# tests 22`, `# pass 22`, `# fail 0`. Os 15 casos existentes sem alteração (`git diff --numstat origin/main...HEAD -- web/tests/unit/lab-free-cache-entre-abas.test.ts` = `207 0`).

**Mutações (AC6).** Script fora do repositório, uma mutação por vez por substituição exata no `storage.ts` corrigido, uma execução do arquivo, `storage.ts` restaurado ao fim (`cmp` com a cópia corrigida: igual). Todas mortas.

| Id | Mutação aplicada | Resultado do arquivo | Casos que mataram | Primeira linha da mensagem |
|---|---|---|---|---|
| M1 | `isBehindPublishedCommit` igual à da base | 18 pass, 4 fail | T1, T1b, T2, T3 | `gravação do documento novo perdida em silêncio` (os quatro) |
| M2 | `if (published === undefined) return state.documentId !== null \|\| latest.size > 0` | 18 pass, 4 fail | T4, T6, `:522` (dados trocados por revisão anterior), `:313` | T4: `documento sem marcador: a aba não voltou a gravar de primeira (BUSY)` |
| M3 | documento com marcador: `return latest.size > 0` | 4 pass, 5 fail, 13 cancelados | fail: `:313`, `:335`, `:345`, `:357`, `:392`; cancelados: `:522`, `:573`, `:606`, `:637`, `:663`, `:701` e os 7 novos | `:313`: `savePatient: esperado CONFLICT, recebido BUSY`; `:392`: `Free laboratory storage operation failed` (BUSY); cancelados: `Promise resolution is still pending but the event loop has already resolved` |
| M4 | regra 1 com `latest.size > 1` (documento nulo mantido em `> 0`) | 18 pass, 4 fail | T1, T1b, T2, T3 | `gravação do documento novo perdida em silêncio` |
| M5 | espera de `:612` só pelo teto (`Promise.race([expired])`) | 11 pass, 11 fail | T1, T1b, T2 e oito existentes (`:313`, `:335`, `:345`, `:357`, `:573`, `:606`, `:663`, `:701`) | T1: `D não concluiu (BUSY)` |
| M6 | no teto, devolve o estado lido (grava) em vez de `BUSY` | 20 pass, 2 fail | T3 e `:370` | T3: `gravação do documento novo perdida em silêncio`; `:370`: `a aba com cópia antiga gravou sem nunca receber a gravação da outra aba` |
| M7 | sem a A2 (ouvinte com o comportamento da base) | 21 pass, 1 fail | T6 | `documento trocado por outra aba: a aba não voltou a gravar de primeira (BUSY)` |
| M8 | A2 sem comparar o documento (solta com qualquer `newValue` legível com `documentId`) | 21 pass, 1 fail | `:663` | `a aba com cópia antiga gravou: o evento de uma gravação comum fez a aba A soltar o marcador` |

Nota da M8: a primeira versão do meu script inseria `releaseOwnCommit()` antes da comparação e derrubava o teste por `TypeError` (marcador já nulo); não conta. A versão registrada acima troca só a linha da comparação por `releaseOwnCommit()`.

**Gates (AC7), depois.** `npm run lint`: saída 0, sem aviso. `npm run typecheck`: saída 0. `npm test`: `ℹ tests 1031`, `ℹ pass 1031`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0`, `ℹ todo 0`. Antes 1024, depois 1031 (+7). `grep -nE "\.(skip|only)\(|fixme|todo:"` no arquivo de teste: vazio.

**Escopo (AC8).** `git diff --name-only 0883953..493b02b`: só `web/src/lib/lab-free/storage.ts` e o arquivo de teste (mais esta story no commit de docs). Trechos de `storage.ts` (cabeçalhos do `git diff -U0`): `-492,0 +493,5` (comentário do bloco, dentro de `:475-493`), `-530,0 +536,8` e `-531,0 +545` (ouvinte, dentro de `:528-533`), `-575,2 +589,3` (regra, dentro de `:574-577`); 17 linhas acrescentadas, 2 removidas. Observação: neste worktree, `git diff --name-only origin/main...HEAD` lista também arquivos de `d524b4f`, `098a59f` e `b167966` (commits locais de docs anteriores a esta story, ainda fora do `origin/main` local). Não são desta entrega.

**Prova no navegador real (AC5.3).** Navegador: `/usr/bin/google-chrome` (script que executa `/opt/pw-browsers/chromium`), "Google Chrome for Testing 158.0.8127.88"; `browser.version()` = `158.0.8127.88`. Playwright 1.61.1, canal `chrome`, projeto `chromium` (`devices['Desktop Chrome']`). Build de produção (`npm run build`) do `storage.ts` desta entrega, servido por `npm run start` na porta 3100 pelo `webServer` de uma config descartável fora do repositório (spec e config apagáveis, fora do diff). Comando: `npx playwright test -c <config descartável> --retries=0 --workers=1 --trace off`. "Grava de primeira" = depois do clique em "Salvar Paciente", o diálogo fecha sem nenhum `role="alert"` com texto. Ordem: nas vias na própria aba (a, c), a aba que gravou cadastra antes e a aba nova depois (como na `REL-FIX-001`); nas vias em outra aba (b, d, e), a **aba nova cadastra primeiro**, enquanto a aba que gravou ainda está aberta (é a ordem que pega um marcador que não foi solto), e a aba que gravou depois. Nas vias (a) e (c) disparo `focus` na aba (como na volta do DevTools) para a tela reler a revisão.

| Via | Execução 1 (aba que gravou / aba nova) | Execução 2 | Marcadores depois da via |
|---|---|---|---|
| (a) `removeItem` na própria aba | grava (0,95 s) / grava (1,24 s) | grava (2,95 s) / grava (1,23 s) | `X:1` continua (sem evento na própria aba; solto na gravação seguinte) |
| (b) `removeItem` em outra aba | grava (1,87 s) / grava (0,73 s) | grava (1,76 s) / grava (1,14 s) | nenhum |
| (c) `clear()` na própria aba | grava (0,70 s) / grava (0,68 s) | grava (0,73 s) / grava (1,19 s) | `X:1` continua |
| (d) `clear()` em outra aba | grava (1,95 s) / grava (1,28 s) | grava (1,95 s) / grava (1,19 s) | nenhum |
| (e) outra aba troca a chave v2 por cópia com `documentId` diferente | grava (1,97 s) / grava (0,64 s) | grava (1,84 s) / grava (1,17 s) | nenhum (A2 soltou) |

Resultado: **10/10 execuções de via, 20/20 cadastros gravados de primeira**, nenhum `BUSY`. Tempos medidos do clique até o diálogo fechar (incluem a tela); outro worktree desta máquina rodava carga de E2E ao mesmo tempo, então os tempos não são referência de desempenho. Uma execução anterior (descartada) teve (a) a (d) verdes e (e) e (f) com erro **do meu spec** (a tela ficou no detalhe do paciente e o botão "Novo Paciente" não existia ali); corrigi o spec para voltar à lista e repeti as duas execuções completas acima.

Controle de sensibilidade (extra, não exigido): build de produção com a A2 desligada (só a regra 1), via (e), 1 execução: a aba nova recebeu `BUSY` ("Outra aba ainda está concluindo uma alteração…", 4,1 s) e o marcador `X:1` continuou de pé. A sonda pega o `BUSY` que a A2 fecha. `storage.ts` restaurado depois (`cmp` igual) e a build apagada.

**Medição (f), informativa.** Troca da chave v2 por cópia com outro `documentId` feita **na própria** aba que gravou. 2 execuções, mesmo resultado: a outra aba recebeu 1 evento `storage` (chave v2, `newValue` não nulo); uma aba nova que tenta cadastrar **antes** de a dona gravar recebe `BUSY` (3,7 s e 4,2 s); a aba dona grava de primeira (1,9 s e 2,9 s); uma aba nova depois disso grava de primeira (1,2 s e 0,7 s). É o resíduo (iv) descrito em "Riscos".

**AC5.4.** Build de produção do mesmo código, `PLAYWRIGHT_USE_PRODUCTION_SERVER=1 npx playwright test tests/e2e/cross-browser-smoke.spec.ts --project=chromium-tablet-smoke -g "free lab prevents silent loss when two tabs save the same revision" --repeat-each=10 --retries=0 --workers=1 --trace off`: **10 passed** (59,9 s). `git diff` do spec e de `web/playwright.config.ts`: vazio.

**AC5.5 (registro do @devops, 2026-12-06).** Run `47654389393` (`pull_request`, PR #51, cabeça `ed3a899`, `success`, tentativa 1): 12 checks `success` e 1 `skipped` (E2E Authenticated (hosted)), contando o da Vercel. "E2E Smoke (firefox-smoke)", "E2E Smoke (webkit-smoke)" e "E2E Smoke (chromium-tablet-smoke)": `success` na tentativa 1, **3 passed** cada, nenhum `flaky`, sem a seção "Tentativas que falharam" no log, passo de upload do rastro `skipped`. "E2E Public": 174 passed, 4 skipped, nenhum `flaky`, upload `skipped`. Artefatos do run: só `coverage` e `web-build` (nenhum `playwright-*`). O teste das duas abas é um dos 3 de cada job de smoke; com 3 passed e 0 flaky, passou sem repetição nos três navegadores. Conferido por `gh api` (check-runs, jobs, logs dos 4 jobs e artefatos).

**AC10 (TEST-RF8-01), em 2026-12-06, `HEAD` `0cfebd2` + T7 e T8 (commit `f210497`).** Só o arquivo de teste mudou: `git diff --numstat` = `63 0`; `git diff 493b02b -- web/src/lib/lab-free/storage.ts` vazio. T7 e T8 são um `test(...)` cada; os valores e as chaves são percorridos dentro do caso, com asserção a cada passo. `grep -nE "\.(skip|only)\(|fixme|todo:"` no arquivo: vazio. Arquivo: **24 casos**.

- **`HEAD`:** 10 execuções do arquivo, **10/10** com `# tests 24`, `# pass 24`, `# fail 0`.
- **Base (`git show 0883953:web/src/lib/lab-free/storage.ts`):** 10 execuções, **10/10** com `# pass 20`, `# fail 4`; T7 e T8 passam nas 10; as quatro falhas são sempre T1, T1b, T2 e T3 (o vermelho do AC1). `storage.ts` restaurado com `git checkout --`; `git status` só com o arquivo de teste.

**Mutações (AC10).** Script do @qa (`qa-b12/mut/run.mjs`, mesmas substituições exatas), copiado para o scratchpad com saída própria. Uma mutação por vez, uma execução do arquivo, `storage.ts` restaurado ao fim de cada lote (`git status` sem `storage.ts`; diff contra `493b02b` vazio).

| Id | Resultado do arquivo | Casos que mataram | Primeira linha da mensagem |
|---|---|---|---|
| Q3 (sem `try`) | 23 pass, 1 fail | T7 | `Got unwanted exception: o ouvinte de storage lançou exceção com newValue ilegível` |
| Q4 (não texto conta como diferente) | 23 pass, 1 fail | T7 | `marcador próprio solto com newValue sem documentId na chave v2` |
| Q5 (ilegível solta) | 23 pass, 1 fail | T7 | `marcador próprio solto com newValue ilegível na chave v2` |
| Q8 (A2 para qualquer chave) | 23 pass, 1 fail | T8 | `marcador próprio solto por evento da chave vetdorim_free_patients` |
| Q2 (sem `return` na limpeza) | 24 pass | nenhum: **viva**, equivalente (justificativa do gate) | — |
| M1 | 20 pass, 4 fail | T1, T1b, T2, T3 | `gravação do documento novo perdida em silêncio` |
| M2 | 20 pass, 4 fail | `:313`, `:522`, T4, T6 | T4: `documento sem marcador: a aba não voltou a gravar de primeira (BUSY)` |
| M3 | 4 pass, 5 fail, 15 cancelados | fail: `:313`, `:335`, `:345`, `:357`, `:392`; cancelados: os mesmos 13 de antes mais T7 e T8 | `:313`: `savePatient: esperado CONFLICT, recebido BUSY` |
| M4 | 20 pass, 4 fail | T1, T1b, T2, T3 | `gravação do documento novo perdida em silêncio` |
| M5 | 13 pass, 11 fail | T1, T1b, T2 e `:313`, `:335`, `:345`, `:357`, `:573`, `:606`, `:663`, `:701` | `:313`: `savePatient: esperado CONFLICT, recebido BUSY` |
| M6 | 22 pass, 2 fail | `:370`, T3 | `:370`: `a aba com cópia antiga gravou sem nunca receber a gravação da outra aba` |
| M7 | 23 pass, 1 fail | T6 | `documento trocado por outra aba: a aba não voltou a gravar de primeira (BUSY)` |
| M8 | 23 pass, 1 fail | `:663` | `a aba com cópia antiga gravou: o evento de uma gravação comum fez a aba A soltar o marcador` |
| M8b | 22 pass, 2 fail | `:663`, T7 | `:663`: mesma da M8; T7: `marcador próprio solto com newValue sem documentId na chave v2` |
| Q1 (A2 invertida) | 22 pass, 2 fail | `:663`, T6 | `:663`: mesma da M8 |
| Q6 (sem guarda de `ownCommit` nulo) | 23 pass, 1 fail | T5 | `Cannot read properties of null (reading 'documentId')` |
| Q7 (regra com `>=`) | 4 pass, 5 fail, 15 cancelados | igual à M3 | `:313`: igual à M3 |
| Q9 (sem marcador nunca atrás) | 20 pass, 4 fail | T1, T1b, T2, T3 | `gravação do documento novo perdida em silêncio` |

Q3, Q4, Q5 e Q8, vivas no gate, agora morrem no caso previsto. Q2 segue viva e equivalente. M1 a M8, Q1, Q6, Q7 e Q9 seguem mortas.

**Gates (AC7), depois do AC10.** `npm run lint`: saída 0, sem aviso. `npm run typecheck`: saída 0. `npm test`: `ℹ tests 1033`, `ℹ pass 1033`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0`, `ℹ todo 0`. Antes 1024, depois 1033 (+9), como o AC7 prevê.

## Dev Agent Record

**Agente:** @dev (Dex), modo YOLO. **Data:** 2026-12-06. **Branch:** `local/b12` (commits locais, sem push).

**Commits:**
1. `493b02b` fix(lab-free): correção (regra 1, A2, comentário) e os 7 casos novos, no mesmo commit.
2. docs(stories): Medições, File List, Dev Agent Record e Change Log.
3. `f210497` test(lab-free): T7 e T8 (AC10, TEST-RF8-01); só o arquivo de teste.
4. (este) docs(stories): AC10 e AC7 marcados, Medições do AC10, File List, Dev Agent Record e Change Log.

**AC10 (2026-12-06).** Acrescentei T7 e T8 no formato das sondas S1 e S2 do @qa, sem helper novo (usam `commitMarkers`, `FakeTab`, `nextMacrotask`). Diferença das sondas: a S1 era um caso por valor, numa aba nova; o T7 percorre os sete valores na mesma aba A, em sequência, como o AC10 pede, e afirma a cada valor. O T8 afirma o marcador depois de cada chave (a S2 afirmava só no fim). Medições no bloco "AC10". Status mantido em InProgress: falta o AC5.5 (CI) e a confirmação do @qa sobre o AC10.

**O que fiz.** Escrevi T1, T1b e T2 a T6 com o dublê existente (helpers novos só acrescentados: `commitMarkers`, `clearThenNewDocument`, `assertNewDocumentKept`, `assertDConcludedOverY`, `patientC`, `patientD`); vi T1, T1b, T2 e T3 falharem 10/10 pela asserção principal e T4 a T6 passarem; implementei a regra 1 (documento nulo ou sem marcador é atrás quando `latest.size > 0`), a A2 no ouvinte de `installExternalClearListener` (solta o próprio marcador quando a chave v2 recebe `newValue` legível com `documentId` em texto diferente do marcador próprio; ilegível, sem `documentId` ou mesmo documento mantém) e duas frases no comentário do bloco. Rodei M1 a M8, gates, vias (a) a (e) e (f) no Chrome for Testing e o E2E das duas abas 10/10.

**Desvios.**
1. **AC1 pede um commit só de teste antes da correção.** Por instrução do orquestrador ("não commite teste vermelho sozinho"), teste e correção saíram no mesmo commit (`493b02b`); o vermelho está registrado em "Medições". Para reproduzir: restaurar o `storage.ts` da base (`git show 0883953:web/src/lib/lab-free/storage.ts`) e rodar o arquivo. Por isso deixei o AC1 **sem marcar**: o comportamento (10/10 pela asserção) foi cumprido; a forma (commit separado) não. Decisão do @qa/@po.
2. **Mutações e prova no Chrome eram tarefa do @qa** (Tarefa 5); fiz por instrução do orquestrador. O @qa pode repetir.
3. **Ordem das abas nas vias (b), (d), (e):** a aba nova cadastra antes da aba que gravou (mais exigente que a da `REL-FIX-001`; ver "Medições").
4. **Vias (a) e (c):** disparo de `focus` na aba antes de cadastrar, para a tela reler a revisão; sem isso a tela da própria aba ainda mostra a revisão 1 e a primeira tentativa dá `CONFLICT` (comportamento existente, caso `:492`). Não medi essa variante no navegador.

**Não verificado.**
- AC5.5 (Firefox e WebKit no CI): fica para o @devops.
- O cenário D (três abas em milissegundos) no navegador real: só no dublê, como a story prevê.
- Se limpar dados pelo DevTools ou pelas configurações do Chrome dispara `storage` (usei `removeItem`/`clear()` por script, não a interface do navegador).
- O aviso "Dados atualizados em outra aba" na aba D e o rascunho preservado em `CONFLICT` no navegador, para este cenário.
- A M3 terminou com 13 casos cancelados pelo próprio executor (promessas pendentes), não por timeout externo; não investiguei cada um.
- O comentário JSDoc de uma linha acima de `installExternalClearListener` (`:518`, fora dos trechos permitidos) fala só de "dados apagados"; não alterei por causa do AC8.
- AC10: as mutações rodaram uma execução cada (não 10). Não rodei o CI nem Firefox/WebKit. Não repeti as vias do Chrome (o `storage.ts` não mudou).

## QA Results

**Gate: CONCERNS** (2026-12-06, @qa Quinn). Arquivo: `docs/qa/gates/REL-FIX-008-planilha-publica-documento-trocado-depois-de-limpeza-externa.yml`. Revisado `0883953..198ccb8` (código em `493b02b`).

- **Reproduzido pelo @qa.** Com o `storage.ts` da base, T1, T1b, T2 e T3 falham 10/10 pela asserção `gravação do documento novo perdida em silêncio`. Com a correção, o arquivo passa 22/22 em 20/20 execuções. M1 a M8 morrem no caso previsto, e a lista exata da M3 está no gate. lint 0, typecheck 0, `npm test` 1031/1031.
- **Chrome for Testing 158.0.8127.88, build de produção da HEAD.** Vias (a) a (e): 2 execuções cada, 10/10 de via e 20/20 cadastros de primeira. O spec do @qa confere a tela e também o nome no `localStorage`. E2E das duas abas (`chromium-tablet-smoke`, `--repeat-each=10`): 10/10.
- **Sondas próprias** (11, no dublê, fora do repositório). Nenhum `BUSY` permanente e nenhuma perda em cenário realista. Eventos ilegíveis ou sem `documentId` mantêm o marcador. O evento que chega durante o `locks.query` não se perde. Sem `locks.query`, o comportamento é igual ao da base.
- **Achados (todos low, não bloqueantes):**
  - `TEST-RF8-01`: as guardas da A2 do AC3.2 não têm teste. 4 mutações sobrevivem; as sondas S1 e S2 matam todas.
  - `REL-RF8-02`: resíduo novo (v). Duas trocas manuais do armazenamento em outra aba fazem a A2 soltar o marcador e uma aba atrasada grava por cima.
  - `PROC-RF8-03`: AC1 sem commit só de teste. O vermelho foi reproduzido pelo @qa; recomendo marcar o AC1.
  - `REQ-RF8-04`: o literal do `name-only` do AC8 lista também commits de docs anteriores.
- **Condição de merge:** AC5.5, smokes de Firefox e WebKit verdes na 1ª tentativa no CI do PR, sem repetição do teste das duas abas. O texto para fechar `REL-RF1-06` no gate da REL-FIX-001 depois do merge está no gate.
- **Não verificado:** Firefox e WebKit; a medição (f) refeita; cenário T1 no navegador; limpeza pela interface do Chrome; bfcache ativo.

**Gate, iteração 2: PASS** (2026-12-06, @qa Quinn, `HEAD` `adddb47`). Era CONCERNS só por `TEST-RF8-01` e `REL-RF8-02`; os dois saíram.
- **AC10 conferido.** `0cfebd2..adddb47` muda só o arquivo de teste (+63/-0) e a story; `storage.ts` sem diff contra `493b02b`; sem `skip`/`only`/`todo`/`fixme`. Reaplicadas pelo @qa: Q3, Q4 e Q5 morrem em T7 e Q8 em T8 (23/24 cada); controles M1, M7 e M8 mortos nos mesmos casos de antes. `TEST-RF8-01` fechado.
- **Medições do @qa.** Arquivo 24/24 em 10/10 execuções; com o `storage.ts` da base, 10/10 com só T1, T1b, T2 e T3 falhando (T7 e T8 passam). `npm test` 1033/1033, lint 0, typecheck 0.
- **Decisões do @po registradas no gate:** `REL-RF8-02` aceito como resíduo (v), `PROC-RF8-03` aceito. Seguem com o orquestrador `REQ-RF8-04` e a condição de merge do AC5.5 (CI do PR). Não refeitos: M2 a M6, M8b, Q1, Q2, Q6, Q7, Q9, vias no Chrome e E2E (`storage.ts` sem mudança).

### Decisões do @po sobre os achados do gate (2026-12-06)

> @po (Pax). Conferido por leitura de `web/src/lib/lab-free/storage.ts` na `HEAD` `6d6fbc7` e pela execução das sondas do @qa (cópia fora do repositório): S1, S2 e S8 contra o `storage.ts` da `HEAD` (igual, por `cmp`) e contra o da base; e o script de mutações das guardas.

1. **REL-RF8-02 (low): aceito como resíduo (v) (opção A).**
   - O cenário exige escrita manual do armazenamento. A única escrita da chave v2 pela aplicação é `storage.ts:452`. Ela usa `base.documentId ?? createOpaqueId()` e sobe a revisão a partir do que leu (`:433-445`, com `CONFLICT` se o armazenamento mudou). Então a aplicação nunca devolve X:2 depois de W. A sonda S8 faz as duas trocas com `setItem` direto. Não há importação nem restauração de arquivo em `web/src/lib/lab-free/` e `web/src/components/ferramentas/lab-free/`.
   - Reproduzi: S8 falha na `HEAD` (D grava por cima de X:2) e passa na base (`CONFLICT`).
   - Corrigir neste PR (B) exigiria manter o marcador quando o documento muda. Isso reabre o `BUSY` permanente do T6, que a A2 existe para evitar. Fechar por construção só com a opção C (documento na API), fora de escopo. Um item novo no plano (C) não se justifica para um caso só de manipulação manual.
   - **Reabre se:** a aplicação ganhar importação ou restauração de arquivo, sincronização, ou qualquer outra escrita da chave v2 além de `storage.ts:452`; ou se o cenário for reproduzido pelo uso normal da interface.
2. **PROC-RF8-03 (low): AC1 cumprido; texto ajustado e checkbox marcado.**
   - O que o AC1 protege é o teste falhar sem a correção. O @qa reproduziu isso sem os registros do @dev: `storage.ts` da base, T1, T1b, T2 e T3 falham 10/10 pela mensagem literal (`red_before` do gate).
   - O commit separado só provaria a ordem de escrita. A regra do orquestrador proíbe commit vermelho sozinho. O AC1 agora pede "vermelho reproduzível com o arquivo da base", e qualquer revisor repete com um comando.
3. **TEST-RF8-01 (low): confirmado neste PR, só no arquivo de teste (AC10 novo).**
   - O AC3.2 promete as guardas, e hoje 4 mutações (Q3, Q4, Q5, Q8) sobrevivem aos 22 casos. Reproduzi: as quatro morrem nas sondas S1 e S2.
   - O custo é pequeno e não toca `storage.ts`, então não há risco para o `BUSY` permanente.
   - **Aceite (AC10):** T7 e T8 como um `test(...)` cada; Q3, Q4 e Q5 morrem em T7 e Q8 morre em T8; Q2 segue equivalente; arquivo com 24 casos, `npm test` 1033/1033. AC7 ajustado (+9, 1033) e desmarcado até a nova medição. AC8 não muda: o arquivo de teste já está na lista.

**Efeito no Status:** continua InProgress. Faltam AC7 e AC10 (@dev), o AC5.5 (CI do PR) e a confirmação do @qa sobre o AC10. O `REQ-RF8-04` (literal do AC8) é do orquestrador e não foi decidido aqui.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do item B-12 do plano e do achado REL-RF1-06 do gate da `REL-FIX-001`. Cenário reproduzido em dublê (1 execução), opções A a E e decisões D1 a D5 para o @po. Status: Draft | @sm (River) |
| 2026-12-06 | 0.2 | Validada: GO 8/10. Decisões do @po: D1 = A + A2 (a aba solta o próprio marcador quando outra aba grava um documento diferente; sem isso a Opção A reabre o `BUSY` permanente, visto no dublê); D2 = A (D grava sobre Y, desfecho exato no T1); D3 = A; D4 = A, com ambiente e alternativa ao Chrome definidos e Firefox/WebKit no CI; D5 como recomendado. Ajustes: AC1, AC3, AC4 (T1b, T6), AC5 (15 casos, via (e), medição (f), AC5.5), AC6 (M7, M8, M3), AC7, AC8, AC9; escopo, riscos (resíduo (iv)), tarefas, File List e texto do plano. Status: Draft → Ready | @po (Pax) |
| 2026-12-06 | 0.3 | Implementada com TDD (`493b02b`): regra 1 + A2 + comentário. Vermelho 10/10 (T1, T1b, T2, T3 pela asserção principal); verde 10/10; M1 a M8 mortas; `npm test` 1024 → 1031; vias (a) a (e) no Chrome for Testing 158 com 2 execuções cada, 20/20 cadastros de primeira; (f) registrada (resíduo (iv)); E2E das duas abas 10/10. AC1 sem marcar (teste e correção no mesmo commit, por instrução do orquestrador) e AC5 sem marcar (AC5.5 depende do CI). Status: Ready → InProgress | @dev (Dex) |
| 2026-12-06 | 0.4 | Decisões do @po sobre os achados do gate: REL-RF8-02 aceito como resíduo (v), low, com condição de reabertura; PROC-RF8-03: AC1 com texto ajustado ("vermelho reproduzível com o arquivo da base") e marcado; TEST-RF8-01: AC10 novo (T7 e T8, só no arquivo de teste; Q3, Q4, Q5 e Q8 devem morrer), AC7 ajustado para +9 (1033) e desmarcado até a nova medição. Riscos, Tarefas e Definição de pronto alinhados. Status: InProgress (sem mudança) | @po (Pax) |
| 2026-12-06 | 0.5 | AC10 cumprido (`f210497`): T7 e T8 acrescentados só no arquivo de teste (+63/-0; `storage.ts` sem diff contra `493b02b`). T7 e T8 10/10 com o `storage.ts` da `HEAD` e da base. Q3, Q4 e Q5 morrem em T7; Q8 morre em T8; Q2 viva (equivalente); M1 a M8, M8b, Q1, Q6, Q7 e Q9 mortas. Arquivo com 24 casos. AC7: lint 0, typecheck 0, `npm test` 1033/1033 (+9). AC7 e AC10 marcados. Status: InProgress (sem mudança; falta AC5.5) | @dev (Dex) |
| 2026-12-06 | 0.6 | Gate do @qa na iteração 2: PASS (TEST-RF8-01 fechado pelo AC10). AC5.5 cumprido no CI do PR #51 (run `47654389393`: os três smoke verdes na 1ª tentativa, 3 passed cada, sem teste repetido, nenhum artefato de rastro); AC5 marcado. PR #51 mesclado em `0c9d192`. `REQ-RF8-04` aceito; `REL-RF1-06` fechado no gate da `REL-FIX-001`. Status: InReview → Done | @devops (orquestrador) |
