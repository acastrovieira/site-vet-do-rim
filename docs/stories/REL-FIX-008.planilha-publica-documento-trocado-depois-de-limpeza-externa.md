# REL-FIX-008 — Planilha pública: aba com cópia anterior à limpeza não grava por cima do documento novo (REL-RF1-06)

**Status:** Draft
**Tipo:** correção de resíduo de confiabilidade (SDC), `low`, pré-existente · **Data:** 2026-12-06
**Origem:** achado **REL-RF1-06** (`severity: low`, `status: open`) do gate da `REL-FIX-001` (`docs/qa/gates/REL-FIX-001-perda-silenciosa-de-rascunho-entre-abas-na-planilha.yml:426-432`; descrição do resíduo (iii) em `:392-398`), e item **B-12** de `docs/plano-conclusao-2026-12.md:72`. Convenção de ID: `{área}-FIX-{nº}`; `ls docs/stories | grep REL-FIX` lista 001 a 007 (conferido em `local/b12`, base `d524b4f`); `008` está livre.
**Executor:** @dev (TDD) · **Gate:** @qa (mutações e prova no Chrome) · **Validação:** @po · **Estimativa:** 0,5 d é a do plano e é realista (a correção é de poucas linhas; o custo está nos casos de teste, nas mutações e na prova de que o `BUSY` permanente não volta). Passou de 1 d: parar e devolver ao @po.
**Escopo:** `web/src/lib/lab-free/storage.ts` (só a regra de "atrás" e o comentário do bloco REL-FIX-001) e `web/tests/unit/lab-free-cache-entre-abas.test.ts` (casos acrescentados). Nenhum componente React, E2E, config do Playwright, CI, banco, API ou migration.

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
> Os ACs valem para a Opção A (recomendada). Se o @po escolher outra, o @sm reescreve AC3 a AC5 antes de Ready.

- [ ] **AC1. Caso determinístico que falha antes (vermelho primeiro).** Um commit só de teste acrescenta ao arquivo existente o caso **T1** (cenário da seção "Sequência exata": A grava X; D nasce com a cópia de X; a chave é apagada por C; A recebe o evento de limpeza e solta o marcador; C grava Y; D grava com a revisão 1 e só recebe a gravação de C depois de ter lido dentro do lock e consultado os marcadores). Contra o `storage.ts` **sem** correção: falha em **10/10** execuções do arquivo, **pela asserção de comportamento** (o paciente de C ausente do armazenamento final, mensagem do tipo "gravação do documento novo perdida em silêncio"), não por erro de montagem, timeout nem exceção. A mensagem da falha fica registrada em "Medições".
- [ ] **AC2. Ordem forçada, sem tempo.** T1 e os demais casos novos impõem a ordem pelo dublê (`deliver()`, `deliverClear()`, `settleAfterStall`, `nextMacrotask` que é ordenação do laço de eventos, como nos casos existentes); o teto usa `t.mock.timers`, como `:370-388`. Proibido: `setTimeout`/sleep real, `waitForTimeout`, repetição até "pegar" a corrida, aumento de `LOCK_TIMEOUT_MS`.
- [ ] **AC3. Correção.** Com a Opção A, a leitura de uma aba cujo documento **não tem marcador**, havendo marcador de **outro** documento, passa a ser tratada como atrás: a operação espera o evento `storage` e, se ele não chegar, termina em `BUSY` no teto **sem gravar** (comportamento já existente em `:601-612`). Mudança restrita a `isBehindPublishedCommit` (`storage.ts:574-577`) e ao comentário do bloco (`:475-493`, acrescentar o caso). Com a correção, T1 passa em **10/10** e o paciente de C continua no armazenamento final.
- [ ] **AC4. Casos de contrato acrescentados (todos passam depois; os que dependem da regra nova falham antes).**
  1. **T1** (AC1): paciente de C preservado; D conclui (grava sobre Y revisão 2) **ou** recebe `CONFLICT`, sem sobrescrever Y (asserção no invariante "o documento de C não foi perdido", não no código exato; ver D2).
  2. **T2** (Y na revisão 2): C grava duas vezes antes de D; D recebe `CONFLICT` e o armazenamento final é exatamente o que C gravou.
  3. **T3** (teto): a gravação de C nunca chega à cópia de D; com o relógio simulado em 3 000 ms, D termina em `BUSY` e **nada** é gravado depois da última gravação de C.
  4. **T4** (sem marcador algum): documento X escrito por aba sem marcador (como o caso de `:663-699`, aba de versão anterior, ou aba que gravou e já fechou) e nenhum outro marcador no gerenciador: uma aba em dia grava **de primeira**, sem espera e sem `BUSY`.
  5. **T5** (limpeza com todos em dia): A grava X; os dados são apagados; **todas** as abas recebem o evento; C grava Y; A e D, já atualizadas, gravam de primeira (nenhuma em `BUSY`, relógio simulado nunca avançado).
- [ ] **AC5. O `BUSY` permanente não volta.**
  1. Os casos existentes ficam **sem nenhuma alteração** e verdes: `:392` (marcador da mesma aba solto), `:438` (limpeza na própria aba), `:463` (limpeza em outra aba), `:492` (tentativa com revisão antiga), `:522` (revisão anterior restaurada), `:573`, `:606`, `:637` (`clear()`), `:663`, `:701`. Verificação: `git diff --numstat origin/main...HEAD -- web/tests/unit/lab-free-cache-entre-abas.test.ts` mostra **0 linhas removidas** (só acréscimos) fora do bloco de comentário inicial, se este mudar.
  2. T4 e T5 (AC4) provam por execução que o documento sem marcador e a limpeza com eventos entregues continuam gravando de primeira.
  3. **Prova no Chrome real (@qa), 4 vias da `REG-RF1-02`** (`removeItem` e `clear()`, na própria aba e em outra; cópia temporária de spec **fora do repositório**, projeto `chromium`, build de produção, `--retries=0 --workers=1`, como o gate da `REL-FIX-001` fez, `story REL-FIX-001:218-223`): **8/8** gravam de primeira (diálogo fechado, sem alerta, sem `BUSY`). Se qualquer via der `BUSY`, vale o AC9.
  4. O teste existente `cross-browser-smoke.spec.ts › free lab prevents silent loss when two tabs save the same revision` passa **10/10** com o comando de referência da `REL-FIX-001` (AC1 daquela story), com `git diff` do spec e de `web/playwright.config.ts` vazio.
- [ ] **AC6. Mutações obrigatórias** (script fora do repositório, uma por vez em `storage.ts` do `HEAD`, uma execução do arquivo de teste, `storage.ts` restaurado ao fim; tabela com id, caso que matou e primeira linha da mensagem em "Medições"):

  | Id | Mutação | Deve morrer em |
  |---|---|---|
  | M1 | remover o ramo novo (voltar a `return (latest.get(state.documentId) ?? 0) > state.revision` sem o caso "sem marcador") | T1, T2, T3 |
  | M2 | o ramo novo devolve `true` mesmo com `latest.size === 0` (aba em dia sem nenhum marcador espera, `BUSY` permanente) | T4 |
  | M3 | o ramo novo vale para qualquer documento, inclusive os que têm marcador próprio (`latest.size > 0` em todo caso) | `:392` e `:573` (esperado; o @qa confirma e registra) |
  | M4 | o ramo novo usa `latest.size > 1` no lugar de `> 0` | T1, T2, T3 |
  | M5 | o ramo novo ignora o evento `storage` (não espera, só teto) | T1, T2 |
  | M6 | o ramo novo grava no teto em vez de `BUSY` | T3 |

  Mutação viva exige caso novo ou justificativa escrita de equivalência (como a M4 da `REL-FIX-001`). Controle: os 15 casos existentes passam sem alteração antes e depois.
- [ ] **AC7. Gates na raiz:** `npm run lint`, `npm run typecheck` e `npm test` verdes; contagem de testes antes e depois registrada em "Medições" (antes = N, depois = N + os casos novos).
- [ ] **AC8. Escopo fechado e sem paliativo.** `git diff --name-only origin/main...HEAD` lista **só** `web/src/lib/lab-free/storage.ts`, `web/tests/unit/lab-free-cache-entre-abas.test.ts` e esta story. Diff vazio em `web/src` fora de `storage.ts`, `web/tests/e2e/`, `web/playwright.config.ts`, `.github/`, `supabase/`, `docs/STATUS.md` e `docs/plano-conclusao-2026-12.md`. Nenhuma migration, API ou mudança de banco. `grep -nE "\.(skip|only)\(|fixme|todo:" web/tests/unit/lab-free-cache-entre-abas.test.ts` vazio (hoje vazio, conferido). Sem aumento de `LOCK_TIMEOUT_MS`, sem retry e sem espera fixa para "ganhar" a corrida.
- [ ] **AC9. Critério de parada.** Se a prova do AC5.3 mostrar `BUSY` em qualquer via, ou o teste T4/T5 falhar com a regra nova e a correção só passar afrouxando a regra, o @dev **para**: não entrega a correção, registra em "Medições" o que mediu e devolve ao @po com as opções B, C e D reavaliadas. A story não fica pronta se o AC5 não passar.

## Definição de pronto

AC1 a AC8 marcados com evidência registrada: T1 falhando 10/10 antes pela asserção e passando 10/10 depois (AC1, AC3), casos T2 a T5 (AC4), os 15 casos existentes sem alteração (AC5.1), 8/8 no Chrome real e 10/10 do teste existente (AC5.3, AC5.4), mutações M1 a M6 mortas ou equivalência justificada (AC6) e gates verdes (AC7). "Coberto" sem execução e contagem não conta.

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

## Riscos

- **`BUSY` permanente** (o principal): ver seções acima; mitigado por AC5 e AC9; não eliminado por construção na Opção A.
- **Teste que não depende da correção** (o que reprovou a iteração 1 da `REL-FIX-001`, `TEST-RF1-01`): mitigado pelo AC1 (10/10 antes), pelo ponto de entrega do dublê (a entrega só depois de a aba D ter lido e consultado os marcadores) e pelas mutações do AC6.
- **Dublê diferente do navegador:** o caso foi reproduzido só no dublê (como o gate registra, `gate.yml:444`). Não há como exercitar três abas em milissegundos no Chrome com segurança; a prova real cobre as vias de limpeza, não o cenário D.
- **Regra de "atrás" mais larga que o necessário:** M3 e `:392`/`:573` guardam contra um ramo que valha para documentos com marcador.
- **Abas de build anterior** (sem marcador) convivendo: já tratado pela `REL-FIX-001` (`story REL-FIX-001:245`); o T4 cobre o documento sem marcador.

## Fora de escopo

- Botão ou fluxo de limpar dados na planilha pública; qualquer texto ou fluxo novo na tela.
- Mudar a assinatura das funções de gravação ou os componentes React (opção C).
- Mudar o formato do armazenamento v2, as chaves v1, o teto de 3 s ou o nome do lock.
- A planilha autenticada do `/lab`, banco, API, migration, CI.
- Resíduos (i) e (ii) do gate da `REL-FIX-001` (aceitos pelo @qa) e `TEST-RF1-05` (fechado na `REL-FIX-001`, `story:253`).
- Firefox e WebKit locais (ausentes neste ambiente); a conferência é do CI.

## Tarefas

1. @dev: commit só de teste com T1; rodar 10 vezes contra o `storage.ts` atual e registrar a falha pela asserção (AC1, AC2).
2. @dev: acrescentar T2 a T5; T4 e T5 devem **passar** já antes da correção (são o guarda do `BUSY`); T2 e T3 conforme o que a regra nova exigir; registrar quais falham antes.
3. @dev: corrigir `isBehindPublishedCommit` e o comentário do bloco (AC3); T1 a T5 verdes 10/10; os 15 casos antigos intactos (AC5.1).
4. @dev: `npm run lint`, `npm run typecheck`, `npm test` (AC7); conferir escopo (AC8); registrar em "Medições" e no Dev Agent Record.
5. @qa: mutações M1 a M6 (AC6); prova no Chrome real (AC5.3 e AC5.4); conferir escopo e ausência de `skip`/`only`; gate.
6. @po: validar o rascunho (10 pontos), responder D1 a D5; pós-merge, fechar o achado no gate de origem (D5).

## Texto proposto para o plano e o STATUS (não editados por este @sm)

- `docs/plano-conclusao-2026-12.md`, linha B-12: acrescentar ao fim do texto "Story `REL-FIX-008`. Corrige `isBehindPublishedCommit` (`web/src/lib/lab-free/storage.ts:574-577`) para tratar como atrás a leitura de um documento sem marcador quando existe marcador de outro documento; prova determinística no dublê de `lab-free-cache-entre-abas.test.ts` e prova no Chrome real de que a limpeza externa segue gravando de primeira" e, em "Pronto quando", "…; os 15 casos existentes do arquivo sem alteração; 8/8 nas quatro vias de limpeza no Chrome".
- `docs/STATUS.md`: nenhuma linha até a story sair de Draft. Depois do merge: "Planilha pública: REL-RF1-06 (documento trocado depois de limpeza externa) fechado pela `REL-FIX-008`", com o hash do merge e o run do CI, sem inventar números antes da execução.

## Testing

- Unidade: `npm test` na raiz; para iterar, o comando por arquivo no cabeçalho dos ACs. Mutações por substituição exata, uma por vez, desfeitas com `git checkout --`.
- Real: AC5.3 e AC5.4 no Chrome (`/usr/bin/google-chrome`, projeto `chromium` e `chromium-tablet-smoke`; build de produção do `HEAD`).

## Não verificado (por este @sm)

- Que o cenário (iii) ocorre em navegador real: só reproduzido no dublê, por mim (1 execução) e pelo @qa da `REL-FIX-001` (gate `:393`, `:444`).
- Se limpar dados pelo DevTools ou pelas configurações do Chrome dispara `storage` nas abas abertas (o gate também não verificou, `:385-387`); isso decide quão estreita é a janela e se o resíduo (i) acontece junto.
- A variante em que a própria aba A é a que grava com cópia antiga: concluída só por leitura (`:575`); a execução do rascunho terminou em erro que não inspecionei.
- Que a opção A provoca (ou não) `BUSY` em algum caso real; os casos citados são raciocínio sobre `:529`, `:575` e `:612`, não medição.
- A contagem atual de `npm test` e o estado de `lint`/`typecheck` no `HEAD`: **não rodei** (só o arquivo de teste da planilha, 15/15 duas vezes).
- Firefox e WebKit; CI; `LOCK_TIMEOUT_MS` sob carga; o comportamento de `navigator.locks.query` com abas congeladas ou descartadas pelo navegador.
- Não rodei nenhum E2E e não toquei no plano, no STATUS nem no gate da `REL-FIX-001`.

## File List (prevista)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab-free/storage.ts` | Modificado: `isBehindPublishedCommit` (`:574-577`) e comentário do bloco REL-FIX-001 (`:475-493`) |
| `web/tests/unit/lab-free-cache-entre-abas.test.ts` | Modificado: casos T1 a T5 acrescentados; nenhum caso existente alterado |
| `docs/stories/REL-FIX-008.planilha-publica-documento-trocado-depois-de-limpeza-externa.md` | Criado (este arquivo); Status, checkboxes, Medições, Dev Agent Record e QA Results atualizados por @dev e @qa |

## Medições

(a preencher pelo @dev e pelo @qa)

## Dev Agent Record

(a preencher pelo @dev)

## QA Results

(a preencher pelo @qa)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do item B-12 do plano e do achado REL-RF1-06 do gate da `REL-FIX-001`. Cenário reproduzido em dublê (1 execução), opções A a E e decisões D1 a D5 para o @po. Status: Draft | @sm (River) |
