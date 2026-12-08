# REL-FIX-059 — Planilha pública: testes do aviso verdadeiro "Dados atualizados em outra aba" e do segundo retorno à aba

**Status:** Done (2026-12-08; mesclada pelo PR #124, merge `d7c7290`; gate do `@qa` PASS; CI do PR: run `48165371069` (`pull_request`, cabeça `afcfd81`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2210 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Origem:** item **B-111** de `docs/plano-conclusao-2026-12.md:161` (achados **TEST-RF57-01**, **TEST-RF57-02** e **TEST-RF57-03**, low, do gate `docs/qa/gates/REL-FIX-057-testes-do-aviso-de-outra-aba-travam-a-comparacao-de-token-e-a-revisao-10.yml`, e o mutante **M18** da story `docs/stories/REL-FIX-057.testes-do-aviso-de-outra-aba-travam-a-comparacao-de-token-e-a-revisao-10.md`; o mecanismo vem da `REL-FIX-015`, da `REL-FIX-047` e da `REL-FIX-057`, todas mescladas).
**Executor:** `@dev` (os casos novos) e `@qa` (mutantes próprios, gate) · **Estimativa:** **0,15 d** (a da linha B-111; os quatro roteiros já foram escritos e medidos em cópia pelo `@sm`, ver "Reprodução por execução").
**Dependência:** B-108 (`REL-FIX-057`), mesclada (PR #122, `main` `e93a42b`). Os blocos `REL-FIX-047`, `REL-FIX-052` e `REL-FIX-057` já estão no fim de `tools-functional.spec.ts`; o bloco novo convive com eles **sem editá-los**.
**Árvore do levantamento:** `main` em `e93a42b`, Node 22.23.5, Chromium 1243 do Playwright (`/opt/pw-browsers`), `next dev`, `--retries=0`. A medição do `@qa` da B-108 que originou a linha foi feita em cópia de `1c63132` (mesmo código de `web/src` para o que importa aqui).
**Numeração:** `REL-FIX-059` indicada pelo orquestrador. Linha nova no plano: **nenhuma**; se o `@po` quiser separar algo (por exemplo o caso unitário da D4, que exigiria mexer em `web/src`), o número livre é **B-113** (correção do `@po`: a B-112 já existe, guardrail de espécie do `/lab` aberto pelo gate da `REL-FIX-058`). Decisão do `@po` (D4): nenhuma linha nova.
**Sem banco, sem migration, sem rota, sem dado novo, sem texto novo na tela.** O código de hoje está certo nos quatro pontos; falta teste que o prove.

## Problema

### Em linguagem simples (para o dono)

Quando a planilha pública está aberta em duas abas do navegador e uma delas grava um paciente ou um exame, a outra mostra, ao ser retomada, "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." As duas stories anteriores (`REL-FIX-047` e `REL-FIX-057`) prenderam por teste o aviso **falso**: gravar na própria aba, ou voltar para a aba sem que ninguém tenha gravado, não pode mostrar o aviso. Falta o outro lado: **o aviso verdadeiro precisa continuar aparecendo** quando a outra aba grava, e o aviso falso não pode voltar no **segundo** retorno à aba. Hoje alguém pode estragar o código de quatro jeitos e a suíte inteira (`lint`, `typecheck`, `npm test`, E2E) continua verde; só uma pessoa, olhando as duas abas, veria:

1. **Passagem da revisão 9 para a 10 (TEST-RF57-01).** Se a planilha comparasse o que leu com o que já tinha na tela "por ordem de texto" ("o token avançou"), a revisão 9 viria depois da 10 (porque "9" vem depois de "1"), e a aba A, que gravou até a revisão 9, **não veria o aviso** quando a aba B gravasse a 10 (e o mesmo de 99 para 100).
2. **Cadastrar paciente e a outra aba cadastrar (TEST-RF57-02).** Se, depois de cadastrar um paciente, a planilha esquecesse o que já tinha lido, a aba A (ainda no dashboard do paciente que cadastrou) **não veria o aviso** da primeira gravação da aba B.
3. **Segundo retorno à aba (TEST-RF57-03).** Se a conferência "nada mudou desde a última leitura" deixasse de valer a partir do **segundo** `focus`, o aviso **falso** voltaria no segundo retorno à aba. O teste de hoje (`REL-FIX-057`) dispara um gatilho por carga e não vê.
4. **Aviso verdadeiro só pelo `focus` (M18 da `REL-FIX-057`).** Aba suspensa pelo navegador pode perder os eventos de gravação (`storage`) e só reler quando a pessoa volta. Se o `focus` (ou a troca de aba) lesse como se fosse a própria aba, o aviso verdadeiro **nunca viria por esse caminho**, e nenhum teste de hoje percebe.

Esta story só acrescenta os casos que prendem esses quatro pontos. Nada do produto muda.

### No código (conferido em `e93a42b`)

- `web/src/components/ferramentas/lab-free/FreeLabApp.tsx:71-73`:
  ```ts
  const changedSinceLastRead = appliedStorageTokenRef.current !== ''
    && appliedStorageTokenRef.current !== snapshot.storageToken
    && !isOwnFreeLabWriteToken(snapshot.storageToken)
  ```
  O token aplicado é atualizado em `:74`. O aviso sai em `:94-101` quando `source === 'remote'` e `changedSinceLastRead`. Os gatilhos `'remote'` são `storage` (`:139`), `focus` (`:142`) e `visibilitychange` com a aba visível (`:143-145`); as releituras `'local'` (padrão de `refreshPatients`) vêm da carga (`:130`), de `handleSavePatient` (`:168`), de `handleBack` (`:182`) e do botão "Tentar carregar novamente" (`:208`). Uma vez mostrado, o aviso fica até recarregar (decisão D5 da `REL-FIX-047`, fora de escopo).
- `web/src/lib/lab-free/storage.ts:431-445`: registro de tokens próprios (limite de 64, variável de módulo: **vazio depois de recarregar**). O token é `v2:<documentId>:<revision>` (`:384`, `:486`); estado sem documento tem token `v1:...` (`:369`).
- Testes de hoje que tocam o aviso verdadeiro: `tools-functional.spec.ts`, bloco `REL-FIX-047`, AC4 (`:914-945`), duas abas com revisões 1 e 2 (a aba A só abriu, ou gravou e voltou à lista antes); bloco `REL-FIX-057` (`:1066-1132`), um gatilho por carga e sem outra aba; `lab-free-cache-entre-abas.test.ts`, só o contrato de `isOwnFreeLabWriteToken` (storage, não a tela). **Nenhum** usa revisão de dois dígitos na aba A, cadastra na aba A e fica no dashboard antes de a outra gravar, dispara dois gatilhos na mesma carga, nem entrega o aviso só pelo `focus`.

## Reprodução por execução (2026-12-08) — a régua da linha B-111

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b111/` (rascunho não versionado: `mkcopy.sh`, `mkt.sh`, `mut.py`, `e2e.sh`, `loop-*.sh`, `draft/e2e-append.ts`, `r-*.log`). **Árvore do worktree sem alteração**: todas as mutações em cópias `git archive HEAD` (`e93a42b`) com `web/node_modules` por hardlink, uma cópia por laço, apagadas ao fim; o Chromium 1243 só por variável de ambiente (`SM_CHROME`) na `playwright.config.ts` **da cópia**; `PLAYWRIGHT_CHANNEL` vazio, `--retries=0`, `next dev` em portas altas (3971 a 3973, livres antes e depois). Máquina de 4 CPUs **compartilhada** (carga de 10 a 16 durante as medições; os tempos abaixo são de pior caso).

### 1. As três reescritas e o M18 passam tudo (o achado, reproduzido)

Código de `e93a42b` com **uma** reescrita por cópia e **sem** os casos novos:

| Reescrita (uma por cópia, só em `FreeLabApp.tsx`) | `lint` | `typecheck` | `npm test` | blocos E2E `REL-FIX-047` e `057` (17 casos, 2 workers) |
|---|---|---|---|---|
| N1 (1): `&& appliedStorageTokenRef.current.localeCompare(snapshot.storageToken) < 0` no lugar de `!==` ("o token avançou") | exit 0 | exit 0 | 2200/2200, "Piso de cobertura: OK." | **17/17** |
| N2 (2): `appliedStorageTokenRef.current = ''` logo depois de `const applied = await refreshPatients()` em `handleSavePatient` | exit 0 | exit 0 | 2200/2200, "Piso de cobertura: OK." | **17/17** |
| N3 (3): `useRef` contador incrementado em `handleFocus` e `\|\| contador >= 2` na regra (a) | exit 0 | exit 0 | 2200/2200, "Piso de cobertura: OK." | **17/17** |
| N4 (M18): `handleFocus` chama `refreshPatients()` (padrão `'local'`) | exit 0 | exit 0 | 2200/2200, "Piso de cobertura: OK." | **17/17** |

Base (`e93a42b` sem reescrita): `npm test` 2200/2200. As três reescritas são exatamente as Q1b, Q5 e Q3L do gate; o M18 é o da story `REL-FIX-057` (e do gate: "o `focus` relê como `local`").

### 2. O efeito de cada uma no navegador

Com os **casos novos** (bloco `REL-FIX-059`, desenho abaixo) rodando sobre cada cópia mutada (`--repeat-each=3`, 2 workers, `--retries=0`; 6 casos × 3 = 18 execuções por cópia):

| Cópia | Caso que cai (3 de 3 repetições) | O que se vê no navegador | Passam |
|---|---|---|---|
| N1 | AC1 (A grava 1 a 9, B grava a 10) | `Expected: visible`, `Error: element(s) not found` (10 s): **o aviso verdadeiro some** na passagem da revisão 9 para a 10 | 15 de 18 |
| N2 | AC2 (A cadastra e fica no dashboard, B cadastra) | o mesmo: **o aviso verdadeiro da primeira gravação de B some** | 15 de 18 |
| N3 | AC3 `focus` (dois disparos) | `Expected: 0`, `Received: 1`: **o aviso falso volta no segundo retorno** (a falha vem depois do segundo disparo, já com a pré-condição de releitura satisfeita) | 15 de 18 |
| N4 | AC4 `focus` (storage de A engolido) | `element(s) not found` **depois** de a pré-condição de releitura (`digest` +2) passar: o `focus` releu, mas como `'local'`, e **o aviso verdadeiro não vem** | 15 de 18 |

Em todas, o caso que cai é só o do roteiro, e as outras 15 execuções de 18 passam, ou seja, **os casos não derrubam por acaso**. O código de hoje (sem mutação): o bloco novo passa **60/60** (`--repeat-each=10`) com 1 worker e **60/60** com 2 workers (ver AC5); na primeira medição do rascunho, 18/18 (`--repeat-each=3`, 2 workers).

### 3. Mutantes próprios do `@sm` (em cópia, um por vez, com os casos novos)

| # | Mutação | Resultado (`--repeat-each=3`, 18 execuções) |
|---|---|---|
| N5 | `handleVisibility` relê como `'local'` | cai **só** o AC4 `visibilitychange` (3/3); o AC4 `focus` passa. É o motivo de o AC4 ter os dois gatilhos (D3) |
| N6 | contador de retorno só no `visibilitychange` | cai **só** o AC3 `visibilitychange` (3/3) |
| N7 | contador de retorno incrementado nos dois ouvintes | caem os **dois** casos do AC3 (6/6) |
| N8 | contador de retorno `>= 3` no `focus` | **sobrevive**, 18/18: com dois disparos o terceiro retorno não existe. Três disparos custam o mesmo e o matam (D1; não medido) |
| N9 | tirar a comparação com o token aplicado (M1 da `REL-FIX-057`) | caem os dois casos do AC3 (6/6); o AC1 e o AC2 passam (o aviso verdadeiro continua) |
| N10 | `isOwnFreeLabWriteToken` por prefixo (`[...ownWriteTokens].some((own) => token.startsWith(own))`, M6 da `REL-FIX-057`, em `storage.ts`) | cai **só** o AC1 (3/3), **no navegador**: o aviso verdadeiro da revisão 10 some porque o token da revisão 1 é prefixo. Era o caso unitário da `REL-FIX-057`; agora também há prova na tela |

### 4. Variantes dos casos que NÃO podem ser o desenho final

| Variante | Mutante | Resultado | Por que o desenho é o que é |
|---|---|---|---|
| V1: A grava só até a revisão 8 e B grava a 9 (sem cruzar de um para dois dígitos) | N1 | **sobrevive** (3/3 passam): "8" vem antes de "9" na ordem de texto | **A grava até a 9 e B a 10** |
| V2: A cadastra e volta à lista ("Voltar para pacientes") antes de B cadastrar (o roteiro do AC4 do bloco `047`) | N2 | **sobrevive** (3/3 passam): a releitura local de `handleBack` recompõe o token aplicado e cura a limpeza | **A fica no dashboard** até B gravar |
| V3: um disparo por carga (o bloco `REL-FIX-057` de hoje) | N3 | **sobrevive**: blocos `047` e `057` 17/17 (tabela 1) | **dois disparos**, com a pré-condição em cada um |
| V4: aviso pelo `storage` natural, sem engolir (o bloco `047` AC4 de hoje) | N4 e N5 | **sobrevivem**: blocos `047` e `057` 17/17 com N4 e 17/17 com N5 | **engolir os eventos `storage` de A** (o `focus` só aparece quando o `storage` não chega) |

### 5. Custo e unitário

- **Tempo (pior caso, carga 10 a 16):** o bloco novo inteiro, 1 worker, `--reporter=list`: AC1 **18,0 s**, AC2 6,0 s, AC3 `focus` 3,3 s, AC3 `visibilitychange` 3,4 s, AC4 `focus` 3,8 s, AC4 `visibilitychange` 3,9 s, total 45,6 s (6/6); `--repeat-each=10` (60 execuções): 6,0 min com 1 worker e 3,7 min com 2 workers; CI (sem a carga de aqui) deve ficar bem abaixo. O AC1 sozinho é ~40% do tempo do bloco.
- **Nenhum caso cabe como unitário.** As quatro reescritas estão em `FreeLabApp.tsx` (`readAndApplySnapshot` e os três ouvintes do `useEffect`), um componente `'use client'` cujo comportamento só existe depois de montar e de receber eventos. O harness de unitários de componente do repositório (`tests/unit/support/render/render.ts`) usa `renderToStaticMarkup` (só o primeiro render no servidor: não executa `useEffect`, não recebe `focus` nem `storage`; o próprio `controle-peso-limpar-componente.test.ts` registra que "o harness de render não clica"), e `jsdom`, `happy-dom` e `@testing-library` **não estão** em `web/node_modules`. A regra de decisão (`changedSinceLastRead`) está embutida num `useCallback`, não é função pura exportada; extraí-la seria mexer em `web/src`, o que a linha proíbe. Um teste "por fonte" (AST de `FreeLabApp.tsx`, como o de `ControlePesoTool.tsx`) travaria **uma forma** do código (`!==`) em vez do comportamento e deixaria passar reescritas equivalentes às medidas aqui (contador, `localeCompare`, limpeza do token). O que **é** contrato do `storage.ts` (token próprio por igualdade, revisões de um e de dois dígitos) já tem o caso unitário da `REL-FIX-057` (AC2). Conclusão: os quatro roteiros ficam no E2E; `npm test` não ganha caso (contagem da base, 2200 em `e93a42b`). Alternativa para o `@po` (D4): extrair a decisão para uma função pura em outra story (seria a B-113; a B-112 já existe), com unitário barato. Recusada pelo `@po` (D4).

## Valor

Fecha as lacunas que o `@qa` mediu depois do bloco `REL-FIX-057`: sem os casos, uma edição inocente em `FreeLabApp.tsx` (trocar `!==` por uma comparação "de ordem", "limpar o estado ao salvar", "ignorar leituras repetidas" ou "ler o `focus` como local") passa o CI inteiro e esconde o aviso verdadeiro ou traz de volta o aviso falso, que só uma pessoa com duas abas notaria. Custo: quatro roteiros, seis execuções, cerca de 46 s sequenciais (o de nove gravações pela tela leva 18 s e é o mais lento).

## Desenho (proposta do `@sm`; decisão do `@po`, D1 a D6)

Um **`test.describe('REL-FIX-059 aviso verdadeiro de outra aba e segundo retorno à aba', ...)` novo, depois do bloco `REL-FIX-057`** (último do arquivo), em `web/tests/e2e/tools-functional.spec.ts`, **sem tocar nas linhas existentes** (nem no bloco `REL-FIX-047`, nem no `057`, nem na linha de `import`: tudo que o bloco precisa já está no arquivo). Seis execuções em quatro roteiros (os roteiros 3 e 4 rodam uma vez por gatilho: `focus` e `visibilitychange`):

1. **AC1 (TEST-RF57-01).** A cadastra um paciente e grava 8 exames pela tela (revisões 1 a 9, conferidas no armazenamento a cada gravação), sem aviso em A; B abre a planilha e cadastra um paciente (revisão 10, conferida); A mostra o aviso verdadeiro (texto completo, com a hora); ao voltar para a lista, A mostra o paciente de B; B não mostra aviso. `test.slow()` (nove gravações pela tela, cerca de 2 s cada na máquina carregada).
2. **AC2 (TEST-RF57-02).** A cadastra um paciente e **fica no dashboard** (não volta à lista: uma releitura local posterior, como a de "Voltar para pacientes", recompõe o token aplicado e esconderia a limpeza); B cadastra outro (revisão 2); A mostra o aviso verdadeiro; ao voltar para a lista, A mostra o paciente de B.
3. **AC3 (TEST-RF57-03).** Cadastrar, **recarregar**, disparar o gatilho **três vezes** (D1 do `@po`; o `@sm` propôs duas) sem gravar; em **cada** disparo, a pré-condição de que a releitura terminou (`digest` resolvido pelo menos duas vezes a mais) e a contagem 0 do aviso depois de duas voltas de quadro e um `setTimeout(0)`. Reaproveita `installDigestCounter`, `settledDigests` e `expectNoNoticeWithoutWrite` do bloco `REL-FIX-057` (sem editá-los).
4. **AC4 (M18).** A, aba suspensa simulada: um ouvinte de captura em `window` conta e **engole** todo evento `storage` antes do ouvinte da planilha; B cadastra; pré-condições: o evento chegou a A (contagem >= 1), nenhuma releitura em A e o paciente de B ainda não está na lista de A; dispara-se o gatilho (`focus`, depois `visibilitychange`, um por caso) **só em A**; pré-condição de releitura (`digest` +2); A mostra o aviso verdadeiro e o paciente de B. Sem engolir os eventos o caso não distinguiria o `focus` do `storage` (o bloco `REL-FIX-047` AC4 já é esse caso e o M18 sobrevive a ele).

Reaproveita sem editar: `openFreeLab`, `createFreePatient` (já importado), `fillSondaPatient`, `fillUreiaExam`, `openSondaPatientWithExam`, `collectPageErrors`, `fireTrigger`, `RereadTrigger`, `OTHER_TAB_NOTICE_FULL`, `expectNoOtherTabNotice`, `FREE_LAB_STATE_KEY`, `installDigestCounter`, `settledDigests`, `expectNoNoticeWithoutWrite`. Auxiliares novos, só no bloco: `storedRevision`, `declineAnalyticsConsent`, `swallowStorageEvents`, `swallowedStorageEvents`, `expectOtherTabNotice`, tipo `StorageSeenWindow` (contador próprio `__relFix059StorageSeen`, sem conflito com `__relFix015Hold`, `__relFix047CommitTrigger` nem `__relFix057Digests`). `storedRevision` lê o campo `revision` do documento v2 em `localStorage`; se o formato mudar, a pré-condição **falha alto**.

Código medido (cópia do `@sm`, `/tmp/claude-0/s/933048846366/scratchpad/sm-b111/draft/e2e-append.ts`, 168 linhas; o `@dev` pode ajustar nomes e comentários mantendo o comportamento dos ACs):

```ts
// ---------------------------------------------------------------------------
// REL-FIX-059 (B-111, TEST-RF57-01 a 03 e M18 da REL-FIX-057): o aviso VERDADEIRO "Dados
// atualizados em outra aba" e o segundo retorno à aba. Quatro roteiros: (1) A grava as revisões
// 1 a 9 e B grava a 10 (a revisão passa de um para dois dígitos); (2) A cadastra e fica no
// dashboard, B cadastra (o token aplicado de A não pode ser limpo ao cadastrar); (3) três
// gatilhos seguidos depois de recarregar, cada um com a pré-condição de que a releitura terminou;
// (4) aviso verdadeiro só pelo `focus` ou `visibilitychange`, com os eventos `storage` de A
// engolidos (aba suspensa). Dados fictícios.
// ---------------------------------------------------------------------------

type StorageSeenWindow = Window & { __relFix059StorageSeen: { count: number } }

const storedRevision = (page: import('@playwright/test').Page) =>
  page.evaluate((stateKey) => {
    const raw = localStorage.getItem(stateKey)
    return raw ? (JSON.parse(raw) as { revision: number }).revision : 0
  }, FREE_LAB_STATE_KEY)

async function declineAnalyticsConsent(context: import('@playwright/test').BrowserContext) {
  await context.addInitScript(() => {
    localStorage.setItem('vetdorim_analytics_consent', 'declined')
  })
}

// Aba suspensa simulada: o ouvinte de captura engole todo evento `storage` antes do ouvinte da
// planilha (registrado depois, na fase de bolha) e conta quantos chegaram.
async function swallowStorageEvents(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const seen = { count: 0 }
    ;(window as unknown as StorageSeenWindow).__relFix059StorageSeen = seen
    window.addEventListener('storage', (event) => {
      seen.count += 1
      event.stopImmediatePropagation()
    }, true)
  })
}

const swallowedStorageEvents = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as StorageSeenWindow).__relFix059StorageSeen.count)

async function expectOtherTabNotice(page: import('@playwright/test').Page) {
  await expect(
    page.getByRole('status').filter({ hasText: OTHER_TAB_NOTICE_FULL }),
    'aviso verdadeiro "Dados atualizados em outra aba" depois de a outra aba gravar',
  ).toBeVisible()
}

test.describe('REL-FIX-059 aviso verdadeiro de outra aba e segundo retorno à aba', () => {
  test('AC1: A grava as revisões 1 a 9 e B grava a 10; A mostra o aviso', async ({ context, page: pageA }) => {
    test.slow() // nove gravações pela tela (cerca de 2 s cada); o limite de 30 s do arquivo não basta
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await openSondaPatientWithExam(pageA)
    for (let revision = 3; revision <= 9; revision += 1) {
      const dialog = await fillUreiaExam(pageA)
      await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
      await expect(dialog).toBeHidden()
      await expect.poll(() => storedRevision(pageA), { message: `pré-condição: A gravou a revisão ${revision}` }).toBe(revision)
    }
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    await expect(pageB.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await createFreePatient(pageB)
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 10').toBe(10)

    await expectOtherTabNotice(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  test('AC2: A cadastra e fica no dashboard, B cadastra; A mostra o aviso', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    expect(await storedRevision(pageA), 'pré-condição: A gravou a revisão 1').toBe(1)
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    await expect(pageB.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    const dialog = await fillSondaPatient(pageB)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(dialog).toBeHidden()
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 2').toBe(2)

    await expectOtherTabNotice(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  const returnTriggers: RereadTrigger[] = ['focus', 'visibilitychange']

  for (const trigger of returnTriggers) {
    test(`AC3: cadastrar, recarregar e disparar ${trigger} três vezes sem gravar não mostra o aviso`, async ({ page }) => {
      const errors = collectPageErrors(page)
      await installDigestCounter(page)
      await openFreeLab(page)
      await createFreePatient(page)
      await page.reload()
      await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      await expectNoNoticeWithoutWrite(page)

      for (const returnNumber of [1, 2, 3]) {
        const settledBefore = await settledDigests(page)
        await fireTrigger(page, trigger)
        await expect.poll(() => settledDigests(page), {
          message: `pré-condição: o ${returnNumber}º ${trigger} provocou uma releitura`,
        }).toBeGreaterThanOrEqual(settledBefore + 2)
        await page.evaluate(() => new Promise<void>((done) => {
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))
        }))
        await expectNoNoticeWithoutWrite(page)
      }
      await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      expect(errors).toEqual([])
    })
  }

  for (const trigger of returnTriggers) {
    test(`AC4: com os eventos storage de A engolidos, só o ${trigger} traz o aviso verdadeiro`, async ({ context, page: pageA }) => {
      const errors = collectPageErrors(pageA)
      await declineAnalyticsConsent(context)
      await swallowStorageEvents(pageA)
      await installDigestCounter(pageA)
      await openFreeLab(pageA)

      const pageB = await context.newPage()
      const errorsB = collectPageErrors(pageB)
      await openFreeLab(pageB)
      const dialog = await fillSondaPatient(pageB)
      await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
      await expect(dialog).toBeHidden()
      expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 1').toBe(1)

      await expect.poll(() => swallowedStorageEvents(pageA), {
        message: 'pré-condição: o evento storage da gravação de B chegou a A e foi engolido',
      }).toBeGreaterThanOrEqual(1)
      const settledBefore = await settledDigests(pageA)
      await expectNoNoticeWithoutWrite(pageA)
      await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toHaveCount(0)

      await fireTrigger(pageA, trigger)

      await expect.poll(() => settledDigests(pageA), {
        message: `pré-condição: ${trigger} provocou uma releitura em A`,
      }).toBeGreaterThanOrEqual(settledBefore + 2)
      await expectOtherTabNotice(pageA)
      await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
      await expectNoOtherTabNotice(pageB)
      expect(errors).toEqual([])
      expect(errorsB).toEqual([])
    })
  }
})
```

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Numeração própria desta story (**N**, para não colidir com os M1 a M18 da `REL-FIX-057`):

| # | Mutação (em `FreeLabApp.tsx`, em cópia) | Deve morrer em |
|---|---|---|
| N1 (Q1b, TEST-RF57-01) | `&& appliedStorageTokenRef.current.localeCompare(snapshot.storageToken) < 0` no lugar de `!==` | **só** AC1 |
| N2 (Q5, TEST-RF57-02) | `appliedStorageTokenRef.current = ''` logo depois de `const applied = await refreshPatients()` em `handleSavePatient` | **só** AC2 |
| N3 (Q3L, TEST-RF57-03) | `useRef` contador incrementado em `handleFocus` e `\|\| contador >= 2` na regra (a) | AC3 `focus` (só ele) |
| N4 (M18) | `handleFocus` chama `refreshPatients()` (local) | AC4 `focus` (só ele), com a pré-condição de releitura satisfeita |
| N5 | `handleVisibility` chama `refreshPatients()` (local) | AC4 `visibilitychange` (só ele) |
| N6 | N3 com o contador em `handleVisibility` | AC3 `visibilitychange` (só ele) |
| N7 | N3 com o contador incrementado nos dois ouvintes | AC3, os dois gatilhos |
| N8 | N3 com `>= 3` (aviso falso só a partir do terceiro retorno) | AC3 `focus` (só ele), com **três** disparos (D1 do `@po`; com dois, sobrevive 18/18) |
| N8v (`@po`) | N6 com `>= 3` (contador só no `visibilitychange`) | AC3 `visibilitychange` (só ele), com três disparos (com dois, sobrevive 6/6) |
| P1 (`@po`) | `handleFocus` só relê se `document.hasFocus()` | **sobrevive** (equivalente no navegador: quando o `focus` chega, o documento tem o foco); registrar |
| P2 (`@po`) | limpar o token aplicado depois de cada releitura pedida pelo dashboard (`onRefresh` de `FreeDashboard`, a que segue gravar exame) | **só** AC1 (é o motivo de o AC1 gravar os exames pela tela, D2) |
| P3 (`@po`) | aviso genérico só com a lista na tela (`currentPatientIdRef.current === null`), sem aviso no dashboard | AC1 e AC2 (sobrevive aos blocos `REL-FIX-015`, `047` e `057`, 27/27) |
| P4 (`@po`) | contador de **toda** releitura `'remote'` (em `refreshPatients`) e `>= 2` na regra (a) | AC3, os dois gatilhos |
| P5 (`@po`) | regra (a) pelo último caractere do token (`Number(...slice(-1)) <`) | AC1 e os dois do AC4 (e já o bloco `REL-FIX-047` AC4 (a)) |
| P6 (`@po`) | `appliedStorageTokenRef.current = ''` no fim de `handleBack` | **sobrevive** (equivalente: a releitura local de `handleBack` termina depois e grava o token); registrar |
| N9 (M1 da `REL-FIX-057`) | tirar a comparação com o token aplicado | AC3, os dois gatilhos (e o bloco `REL-FIX-057`) |
| N10 (M6 da `REL-FIX-057`, `storage.ts`) | `isOwnFreeLabWriteToken` por prefixo (`startsWith`) | AC1 (no navegador) e o caso unitário da `REL-FIX-057` |

**Variantes dos casos que NÃO podem ser o desenho final** (documentar o motivo no Dev Agent Record): V1, A grava só até a revisão 8 e B a 9, deixa N1 vivo; V2, A volta à lista antes de B cadastrar, deixa N2 vivo; V3, um disparo por carga (o bloco `REL-FIX-057` de hoje), deixa N3 vivo; V4, AC4 sem engolir os eventos `storage` (o bloco `REL-FIX-047` AC4 de hoje), deixa N4 e N5 vivos.

O `@dev` e o `@qa` refazem a tabela com os testes commitados (o rascunho do `@sm` fica fora da árvore). Mutantes são **sempre em cópia `git archive`**, nunca no worktree.

## Critérios de Aceitação

1. **AC1 (E2E; TEST-RF57-01).** Em `tools-functional.spec.ts`, bloco novo `REL-FIX-059`: A grava as revisões 1 a 9 **pela tela** (com a pré-condição de que a revisão no armazenamento é 9 e de que A não mostra aviso), B grava **uma** vez (pré-condição: revisão 10) e A mostra o aviso "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." e, ao voltar para a lista, o paciente de B; B não mostra aviso.
2. **AC2 (E2E; TEST-RF57-02).** A cadastra e **permanece no dashboard** (pré-condição: revisão 1, sem aviso), B cadastra (pré-condição: revisão 2) e A mostra o aviso verdadeiro e, na lista, o paciente de B; B não mostra aviso.
3. **AC3 (E2E; TEST-RF57-03).** Cadastrar, recarregar e disparar `focus` **três vezes** (um caso) e `visibilitychange` **três vezes** (outro caso; D1 do `@po`), sem gravar: contagem 0 do aviso depois de cada disparo, com a **pré-condição de releitura em cada um** (`digest` resolvido pelo menos duas vezes a mais), e o paciente ainda na lista.
4. **AC4 (E2E; M18).** Com os eventos `storage` de A engolidos (pré-condições: o evento chegou a A e foi engolido; A não releu; o paciente de B não está na lista de A), disparar só em A `focus` (um caso) e `visibilitychange` (outro caso): pré-condição de releitura (`digest` +2); A mostra o aviso verdadeiro e o paciente de B; B não mostra aviso.
5. **AC5 (código de hoje verde).** Os seis casos passam no código de hoje: `--repeat-each=10 --retries=0` do bloco novo (60 execuções) **60/60 com 1 worker e 60/60 com 2 workers**; blocos `REL-FIX-015`, `047`, `052`, `057` e `059` juntos 76/76 (`--repeat-each=2`, 2 workers); `tools-functional.spec.ts` inteiro 61/61 (55 de hoje + 6); smoke das duas abas (`cross-browser-smoke.spec.ts`, projeto `chromium-tablet-smoke`) 3/3.
6. **AC6 (as reescritas caem).** Em cópia, um por vez: N1 derruba só o AC1; N2 só o AC2; N3 só o AC3 `focus`; N4 só o AC4 `focus`; N5 só o AC4 `visibilitychange`; N6 só o AC3 `visibilitychange`; N7 os dois do AC3; N9 os dois do AC3; N10 o AC1; N8 só o AC3 `focus` e N8v só o AC3 `visibilitychange` (três disparos, D1); P2 só o AC1; P3 o AC1 e o AC2; P4 os dois do AC3; P1 e P6 registrados como equivalentes. Tudo em todas as repetições (`--repeat-each=3` ou mais, `--retries=0`), cada falha com a mensagem do roteiro, e `lint`, `typecheck` e `npm test` verdes **antes** dos casos (a régua: as reescritas passam tudo hoje).
7. **AC7 (testes anteriores intactos).** `git diff -U0` de `tools-functional.spec.ts`: **0 linhas removidas**, só acréscimo no fim (nenhuma linha de `import` alterada); os blocos `REL-FIX-015`, `047`, `052` e `057` passam sem edição; nenhum arquivo de teste unitário muda.
8. **AC8 (gate).** `lint`, `typecheck` e `npm test` verdes na raiz; `npm test` com a **mesma contagem da base do dia** (2210 no `main` `47905b7`, medida pelo `@po`; a story não acrescenta caso unitário) e "Piso de cobertura: OK."; `tools-functional.spec.ts` inteiro verde (Chromium) e o smoke das duas abas (`cross-browser-smoke.spec.ts`, projeto `chromium-tablet-smoke`) verde.
9. **AC9 (só teste).** `git diff --stat` do PR: só `web/tests/e2e/tools-functional.spec.ts` e esta story (e a linha do plano, pelo `@po` ou `@devops`); **nenhum** arquivo de `web/src`, de `supabase/`, de `.aiox-core/` nem o `playwright.config.ts`; `executablePath` do Chromium nunca num arquivo commitado.
10. **AC10 (CI).** CI do PR verde na cabeça mesclada, com os seis casos novos em "E2E Public" e sem repetição (`retries` ligado no CI: um caso que só passa na segunda tentativa é achado, não ruído).

## Tarefas (TDD; o "vermelho" é contra mutantes, porque o código de hoje já está certo)

- [x] T1 (verde de partida). Escrever o bloco `REL-FIX-059` (AC1 a AC4) e rodá-lo contra o código de hoje: verde (`--repeat-each=3` primeiro). Registrar.
- [x] T2 (vermelho, as três reescritas e o M18). Em cópia `git archive`, aplicar N1, N2, N3 e N4 um por vez em `FreeLabApp.tsx` e rodar o bloco novo (`--repeat-each=3 --retries=0`): cada um cai só no caso da tabela, com a mensagem do roteiro (N1 e N2: aviso verdadeiro "element(s) not found"; N3: contagem `Received: 1`; N4: aviso verdadeiro ausente **depois** da pré-condição de releitura). Antes, confirmar que cada uma passa `lint`, `typecheck`, `npm test` e os blocos `047` e `057` (a régua).
- [x] T3 (mutantes próprios). N5 a N10, N8v e P1 a P6 como na tabela (três disparos no AC3: N8 e N8v morrem; P1 e P6 equivalentes).
- [x] T4 (variantes inválidas). V1 a V4: todas **sobrevivem** ao mutante correspondente; registrar que é o motivo de A gravar até a 9 e B a 10, de A ficar no dashboard, de dois disparos e de engolir os eventos.
- [x] T5 (estabilidade). `--repeat-each=10 --retries=0` do bloco novo com 1 worker e com 2 workers; depois `-g "REL-FIX-0(15|47|52|57|59)"` junto.
- [x] T6 (regressão). `tools-functional.spec.ts` inteiro (Chromium), o smoke das duas abas e `git diff -U0` (0 linhas removidas).
- [x] T7 (gate local). `lint`, `typecheck`, `npm test` (mesma contagem), `check:migrations`, na raiz.
- [x] T8. File List e Dev Agent Record (inclusive o `executablePath` do Chromium só por variável de ambiente numa cópia, nunca em arquivo commitado).
- [ ] T9 (`@qa`). Mutantes próprios do `@qa` (por exemplo: aviso atrasado por relógio, `focus` que só relê com `document.hasFocus()`, token aplicado limpo depois de excluir paciente ou exame, 99 para 100), gate, CI (AC10).

## Riscos

1. **Duração do AC1.** Nove gravações pela tela (paciente e 8 exames, ~2 s cada na máquina carregada, ~20 s no total) ultrapassam o limite de 30 s do arquivo; por isso o caso usa `test.slow()` (90 s). Não há atalho fiel: a linha pede que **A grave** as revisões 1 a 9 (escrever a revisão 9 à mão em `localStorage` e recarregar A deixaria A sem token próprio e acoplaria o teste ao formato interno do documento; **não medido**, D2). Se o CI repetir o caso por lentidão, é achado.
2. **Estabilidade das asserções negativas (AC3).** Contagem 0 pode passar "à toa" se for lida antes de a releitura ser aplicada. Mitigação (a mesma da `REL-FIX-057`, agora **por disparo**): espera o `digest` terminar (`>= antes + 2`) e duas voltas de quadro mais `setTimeout(0)`; a prova de que basta é N3, N6 e N9 caírem em todas as repetições. O limite (aviso atrasado por relógio sobrevive, M17 da `REL-FIX-057`, D3 do `@po`) continua aceito.
3. **Acoplamento ao `digest` e ao campo `revision`.** A pré-condição conta chamadas de `crypto.subtle.digest` (detalhe de `storage.ts:328-339`) e `storedRevision` lê `revision` do documento v2. Se qualquer dos dois mudar, os casos **falham alto**, não passam em silêncio.
4. **Aba suspensa simulada (AC4).** O ouvinte de captura em `window` engole o `storage` antes do da planilha (ordem de registro e de fase, comportamento do Chromium atual: captura antes de bolha no próprio alvo). A pré-condição de contagem >= 1 e a de "A não releu" garantem que o caso não passa por engano se a ordem mudar; ainda assim é simulação de uma aba suspensa, não a suspensão real do navegador.
5. **Firefox e repetição no CI (B-26).** O bloco novo roda só no projeto `chromium` de `tools-functional.spec.ts` (esse arquivo não faz parte do grupo `cross-browser`): não soma ao timeout de 60 s do teste das duas abas no Firefox que a B-26 acompanha. **Não** mover os casos para o smoke.
6. **Tempo do arquivo.** `tools-functional.spec.ts` inteiro, 2 workers, carga de 10 a 16: 1,9 min para 61 casos (os 6 novos somam ~46 s sequenciais com 1 worker). Aceito (baixa prioridade; o AC1 usa `test.slow()`).
7. **Paralelismo.** Cada caso usa o `context` próprio do Playwright (o `localStorage` é por contexto), então `fullyParallel` não mistura casos; duas abas do mesmo caso compartilham o `localStorage` de propósito.
8. **Contagem de testes.** `npm test` não muda (2210 no `main` `47905b7`, medida pelo `@po`; era 2200 em `e93a42b`; base do dia + 0); se o `main` andar até o PR, usar a base do dia.

## Fora de escopo

Qualquer arquivo de `web/src` (o código está certo), inclusive extrair a regra de decisão para uma função pura (D4: recusada pelo `@po`; seria a B-113); fechar o aviso sem recarregar (D5 da `REL-FIX-047`); aviso atrasado por relógio (M17 da `REL-FIX-057`, D3); o `storage` sintético sem gravação (D1 da `REL-FIX-057`); mover ou editar os blocos `047` e `057`; Firefox e WebKit; tornar o smoke obrigatório (B-02); eventos reais de foco e de suspensão de aba do sistema (só sintéticos e os do navegador entre páginas); a conferência do dono da `REL-FIX-047` (COND-RF47-02).

## Não conferido

- Firefox e WebKit (não há local; o bloco só roda em Chromium); build de produção (`next dev` apenas); CI; eventos reais de foco, de visibilidade e de suspensão (só `dispatchEvent` sintético e a simulação de aba suspensa por captura de evento).
- O roteiro do AC1 com o atalho de escrever a revisão 9 à mão (R1 de Riscos): medido pelo `@po` (D2) e recusado.
- Revisões 99 para 100 (mesmo mecanismo do N1): não medido; o caso de 9 para 10 basta para o mutante de ordem de texto.
- N8 (contador `>= 3`) morre com três disparos (D1 do `@po`, medido); contador `>= 4` ou maior sobrevive: família infinita, só o limite escolhido.
- Que as contagens se repitam em outra máquina e com a carga normal do CI (as daqui foram com carga de 10 a 16 em 4 CPUs).
- `npm run check:migrations` e `check:predeploy`: `check:migrations` PASS na cópia (45 arquivos ativos; a story não toca migration); `check:predeploy` **não rodado** (o `@dev` roda no gate local).
- Cobertura (`coverage-floor.json`): nenhum arquivo de `src` muda; o relatório por arquivo oscila entre execuções (INFO-RF47-02), só vale o do CI.

## Invariantes respeitados

Sem migration e sem manifesto; sem service role e sem `NEXT_PUBLIC_*`; sem cron; calculadoras não homologadas continuam contidas; nada em produção e nada contra produção (tudo em `127.0.0.1`, cópia local); **sem PII** (dados fictícios: "Rex E2E", "Tutor E2E", "Pet Sonda", "Tutor Sonda"; nenhum nome, e-mail, CPF ou conteúdo clínico real; nenhum log com dado); nenhum arquivo de `.aiox-core/` tocado; `executablePath` do Chromium só em `playwright.config.ts` **de cópia** fora da árvore; nenhum arquivo de `web/src`, do plano, de gate ou de teste editado pelo `@sm` (as 168 linhas de teste estão só na cópia e dentro desta story como texto).

## File List (prevista)

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: comentário, tipo `StorageSeenWindow`, auxiliares `storedRevision`, `declineAnalyticsConsent`, `swallowStorageEvents`, `swallowedStorageEvents`, `expectOtherTabNotice` e o `describe` `REL-FIX-059` com 6 execuções; ~168 linhas; 0 linhas removidas)
- `docs/stories/REL-FIX-059.aviso-verdadeiro-de-outra-aba-e-segundo-retorno-a-aba.md` (esta story)
- `docs/plano-conclusao-2026-12.md` (linha B-111, pelo `@po`/`@devops`; **não** editado pelo `@sm`)
- Nenhum arquivo de `web/src`, `web/tests/unit` nem `playwright.config.ts`.

## File List (real, `@dev`)

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: comentário, tipo `StorageSeenWindow`, auxiliares `storedRevision`, `declineAnalyticsConsent`, `swallowStorageEvents`, `swallowedStorageEvents`, `expectOtherTabNotice` e o `describe` `REL-FIX-059` com 6 execuções; **167 linhas, 0 removidas**; linha de `import` intacta)
- `docs/stories/REL-FIX-059.aviso-verdadeiro-de-outra-aba-e-segundo-retorno-a-aba.md` (esta story: status, tarefas, File List, Dev Agent Record, Change Log)
- `docs/plano-conclusao-2026-12.md`: **não** editado pelo `@dev` (fica com o orquestrador).
- Nenhum arquivo de `web/src`, `web/tests/unit`, `supabase/`, `.github/`, `.aiox-core/`, `tests/coverage-floor.json` nem `playwright.config.ts`.

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Modo:** YOLO, TDD (vermelho contra reescritas e mutantes, porque o código de hoje está certo) · **Base:** `main` em `47905b7` (story validada em `9e0def8`, branch `local/b111`) · Node 22, Chromium 1243 do Playwright só por variável de ambiente (`DEV_CHROME`) na `playwright.config.ts` de cópias `git archive HEAD` fora da árvore (nada commitado), `PLAYWRIGHT_CHANNEL` vazio, `next dev` em `127.0.0.1` nas portas 3991 a 3993 (livres antes e depois), `--retries=0`. Cópias: `mr` (laço de mutantes), `ms` (código de hoje: estabilidade, regressão e tempo) e `mv` (variantes inválidas), uma por laço, restauradas (`FreeLabApp.tsx`, `storage.ts` e o spec) a cada mutante; apagadas ao terminar. Máquina de 4 CPUs compartilhada, carga de 3 a 28 durante as medições. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b111/` (`loopR.sh`, `loopS.sh`, `loopV.sh`, `loopT.sh`, `mut.py`, `r*.log`).

### Base (antes de mexer)

`npm test` no `main` `47905b7`: **2210/2210**, "Piso de cobertura: OK." (a mesma contagem do `@po`; a story não acrescenta unitário).

### Testes (commit `21da7ba`, `test(lab-free)`)

- O código da story (seção "Desenho", já com os três disparos da D1) foi aplicado **como está**, depois do bloco `REL-FIX-057` (D5). `git diff -U0`: 167 linhas acrescentadas, **0 removidas**. Sem `only`, `skip`, `fixme`, `waitForTimeout`, caractere invisível literal nem emoji (conferido por script).
- **Verde no código de hoje** (antes do commit): ver "Estabilidade e regressão".
- **Vermelho (antes do commit), um por vez na cópia `mr`, `--repeat-each=3`, 2 workers, 18 execuções cada:**

| # | Régua sem o bloco novo (`lint`, `typecheck`, `npm test`, blocos `REL-FIX-047` e `057`) | Com o bloco novo | Onde e como caiu |
|---|---|---|---|
| N1 (`localeCompare`) | exit 0, exit 0, 2210/2210 "Piso de cobertura: OK.", 17/17 | 3 falhas, 15 passam | **só** AC1, 3/3, `expectOtherTabNotice` ("aviso verdadeiro ... depois de a outra aba gravar", 10 s) |
| N2 (limpar o token ao cadastrar) | exit 0, exit 0, 2210/2210, 17/17 | 3 falhas, 15 passam | **só** AC2, 3/3, mesma mensagem |
| N3 (contador no `focus`, `>= 2`) | exit 0, exit 0, 2210/2210, 17/17 | 3 falhas, 15 passam | **só** AC3 `focus`, 3/3, no laço de disparos (`Expected: 0`, `Received: 1`), depois da pré-condição de releitura |
| N4 (`focus` relê como `'local'`) | exit 0, exit 0, 2210/2210, 17/17 | 3 falhas, 15 passam | **só** AC4 `focus`, 3/3, `expectOtherTabNotice` **depois** da pré-condição de releitura (`digest` +2) |
| N8 (contador no `focus`, `>= 3`) | (não refeita: mesma família de N3) | 3 falhas, 15 passam | **só** AC3 `focus`, 3/3, `Received: 1` |
| N8v (contador no `visibilitychange`, `>= 3`) | (idem) | 3 falhas, 15 passam | **só** AC3 `visibilitychange`, 3/3, `Received: 1` |

### Mutantes (um por vez, na cópia `mr`, com o bloco commitado; `--repeat-each=3`, 2 workers)

| # | Resultado | Onde caiu |
|---|---|---|
| N5 (`visibilitychange` relê como `'local'`) | morto | **só** AC4 `visibilitychange`, 3/3 |
| N6 (contador no `visibilitychange`, `>= 2`) | morto | **só** AC3 `visibilitychange`, 3/3 |
| N7 (contador nos dois ouvintes) | morto | os dois do AC3, 6/6 |
| N9 (sem a comparação com o token aplicado) | morto | os dois do AC3, 6/6 |
| N10 (`startsWith` em `storage.ts`) | morto | **só** AC1, 3/3 (no navegador) |
| P1 (`focus` só relê com `document.hasFocus()`) | **equivalente**, registrado | 18/18 verdes |
| P2 (limpar o token depois da releitura do dashboard) | morto | **só** AC1, 3/3 |
| P3 (aviso só com a lista na tela) | morto | AC1 e AC2, 6/6 |
| P4 (contador de toda releitura `'remote'`, `>= 2`) | morto | os dois do AC3, 6/6 |
| P5 (regra pelo último caractere do token) | morto | AC1 e os dois do AC4, 9/9 |
| P6 (limpar o token no fim de `handleBack`) | **equivalente**, registrado | 18/18 verdes |

A régua dos P (passam os blocos `REL-FIX-015`, `047` e `057`) é a do `@po` e não foi refeita.

### Variantes inválidas (T4, cópia `mv`, `--repeat-each=3`, 2 workers)

- **V1** (A grava até a revisão 8 e B a 9), com N1: **sobrevive** 3/3. Por isso A grava até a 9 e B a 10 (cruzar de um para dois dígitos).
- **V2** (A volta à lista antes de B cadastrar), com N2: **sobrevive** 3/3. Por isso A fica no dashboard.
- **V3** (um disparo por carga), com N3: **sobrevive** 3/3. Por isso há vários disparos (três, D1).
- **V4** (sem engolir os eventos `storage` de A): verde no código de hoje 6/6 e **sobrevive** a N4 6/6 e a N5 6/6. Por isso os eventos de A são engolidos.

### Estabilidade e regressão (T5, T6, código de hoje, cópia `ms`)

- Bloco `REL-FIX-059` `--repeat-each=10 --retries=0`: **60/60 com 1 worker** (13,2 min, carga ~19) e **60/60 com 2 workers** (6,3 min); AC1 e AC3 rodaram juntos nas duas medições.
- Blocos `REL-FIX-015`, `047`, `052`, `057` e `059` juntos (`--repeat-each=2`, 2 workers): **76/76**.
- `tools-functional.spec.ts` inteiro: **61/61** com 2 workers e **61/61** com 1 worker (duas vezes). Smoke das duas abas (`cross-browser-smoke.spec.ts`, `chromium-tablet-smoke`): **3/3**.

### Tempo (1 worker, como o "E2E Public"; `next dev`, mesma cópia, medições em seguida)

| Medição | Sem o bloco (`--grep-invert "REL-FIX-059"`) | Com o bloco | Diferença | Soma dos 6 casos |
|---|---|---|---|---|
| 1 (carga 16 a 18) | 3,9 min (236 s), 55/55 | 4,6 min (275 s), 61/61 | +39 s | 50,0 s (AC1 23,5 s) |
| 2 (carga 3 a 7) | 2,8 min (168 s), 55/55 | 3,1 min (185 s), 61/61 | +17 s | 36,1 s (AC1 16,0 s; AC2 6,0; AC3 3,1 e 3,4; AC4 3,9 e 3,7) |

Bloco sozinho, 1 worker: 52,8 s (AC1 20,5 s). O custo real é a soma dos casos (36 a 50 s conforme a carga); a diferença de parede oscila com a carga. Redução: nenhuma aplicada. As esperas do bloco já são todas por condição (`expect.poll`, `toBeVisible`, `toBeHidden`); o único atraso fixo é o de duas voltas de quadro e um `setTimeout(0)` (milissegundos). Metade do custo é o AC1, que grava nove vezes pela tela por decisão do `@po` (D2: as formas mais curtas deixam vivo N10 ou P2); cada um dos outros casos é uma navegação ou recarga mais uma gravação, sem passo removível sem perder uma pré-condição.

### Gate local (T7, na raiz do worktree, com o bloco)

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: **2210/2210** (base + 0), "**Piso de cobertura: OK.**" (`tests/coverage-floor.json` sem mudança).
- `npm run check:migrations`: PASS (45 arquivos ativos), inalterado.
- `git diff origin/main -- web/src .github supabase`: vazio; `.aiox-core`, `playwright.config.ts` e `coverage-floor.json` sem diferença.

### Decisões

- `[AUTO-DECISION]` Encurtar o bloco para reduzir o custo no CI → não (motivo: nenhuma espera por tempo fixo para trocar por condição; os passos restantes são as gravações e as navegações que os ACs e a D2 exigem; tirar qualquer um deixa vivo um mutante medido).
- `[AUTO-DECISION]` Régua (`lint`, `typecheck`, `npm test`, blocos `047` e `057`) refeita só para N1 a N4, as reescritas do AC6; para os mutantes próprios vale a do `@po`.

### Desvios

- Nenhum no código: o bloco é o da story, sem ajuste.
- Sem Firefox, WebKit, build de produção nem CI (não há local); o AC10 fica para o `@qa` e o `@devops`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1.** Disparos do AC3: **dois** por caso (a linha pede dois). N8 (contador `>= 3`) sobrevive a dois. Alternativa: **três** disparos, mesmo custo (~50 ms cada), mata N3 e N8; não medida. Recomendação do `@sm`: dois, como a linha, e registrar N8 como família aceita.
- **D2.** AC1 pela tela (proposta, fiel à linha, ~20 s e `test.slow()`). Alternativa: preparar a revisão 9 escrevendo o documento direto em `localStorage` e recarregar A (rápido, mas fabrica estado interno e A fica sem token próprio; **não medida**). Recomendação: pela tela.
- **D3.** AC4 com os **dois** gatilhos (`focus` e `visibilitychange`; proposta). A linha cita só o `focus`; o `visibilitychange` custa um caso a mais e mata N5, que o `focus` não mata. Alternativa: só `focus`.
- **D4.** Sem caso unitário (proposta; nenhum cabe sem mexer em `web/src`, ver "Custo e unitário"). Alternativa: linha nova (seria a **B-113**; a B-112 já existe) para extrair a decisão `changedSinceLastRead` para função pura e testá-la como unitário, fora desta linha.
- **D5.** Bloco novo **no fim**, depois do `057` (proposta; a linha pede "sem editar os blocos `REL-FIX-047` e `REL-FIX-057`"). Alternativa: dentro do `describe` do `057`, o que edita o bloco.
- **D6.** Estimativa: manter **0,15 d** da linha (os roteiros já estão escritos e medidos; falta o `@dev` aplicar e repetir e o `@qa` atacar). Prioridade: baixa, como a linha.
- **D7.** `storedRevision` por `JSON.parse` do documento v2 (proposta; a pré-condição é o que dá sentido às revisões 9 e 10). Alternativa: nenhuma pré-condição de revisão (o caso perderia a prova de que A estava na revisão 9 e B na 10).

## Decisões do `@po` (2026-12-08; prevalecem sobre o resto da story)

### Checklist de 10 pontos

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título | 1 | Claro e fiel: aviso verdadeiro e segundo retorno à aba, só teste. |
| 2 | Descrição | 1 | Linguagem simples para o dono e código conferido; as linhas de `FreeLabApp.tsx` (`:71-74`, `:94-101`, `:139-145`, `:168`, `:182`) e de `storage.ts` (`:369`, `:384`, `:431-445`, `:486`) conferem no `main` `47905b7` (nenhum arquivo de `web/src` mudou desde `e93a42b`). |
| 3 | ACs testáveis | 0,5 | AC8 e Risco 8 citavam a contagem 2200 de `e93a42b`; no `main` `47905b7` (depois da `REL-FIX-058`) é **2210** (medido). AC3 com dois disparos deixava N8 vivo (D1). AC6 sem os mutantes do `@po`. Ajustados. |
| 4 | Escopo | 1 | Só `tools-functional.spec.ts` (acréscimo no fim) e a story; nenhum arquivo de `web/src`; fora de escopo explícito. |
| 5 | Dependências | 1 | B-108 mesclada (`e93a42b`); a B-106 (`REL-FIX-058`), que entrou depois, não toca os arquivos da story. |
| 6 | Estimativa | 1 | 0,15 d (D6). |
| 7 | Valor | 1 | Fecha TEST-RF57-01 a 03 e o M18; o `@po` achou mais uma reescrita natural que só o AC1 e o AC2 matam (P3, aviso suprimido no dashboard). |
| 8 | Riscos | 1 | Duração, asserção negativa, acoplamento ao `digest` e ao `revision`, simulação da aba suspensa, Firefox, tempo do arquivo, paralelismo e contagem. O custo no CI (1 worker) fica registrado na D2. |
| 9 | Critério de pronto | 1 | ACs 1 a 10, mutantes, estabilidade, regressão, CI. |
| 10 | Alinhamento com o plano | 0,5 | Cumpre a linha B-111 (os quatro roteiros pedidos, sem editar os blocos `047` e `057`), mas indicava a **B-112** como número livre; a B-112 já existe (guardrail de espécie do `/lab`, gate da `REL-FIX-058`). Corrigido para B-113, que não será usada (D4). |

**Nota: 9/10. GO.** Status: Ready.

### Conferência por execução do `@po`

Cópias `git archive HEAD` (`73acf11`, sobre o `main` `47905b7`) em `/tmp/claude-0/s/933048846366/scratchpad/po-b111/` (`mkcopy.sh`, `mkt.sh`, `mut.py`, `e2e.sh`, `loopA.sh` a `loopD.sh`, `r*.log`), uma por laço e apagadas ao fim, com `web/node_modules` por hardlink; o bloco é o rascunho do `@sm` (`draft/e2e-append.ts`, idêntico ao código desta story) acrescentado no fim do arquivo da cópia. Chromium 1243 só por variável de ambiente (`PO_CHROME`) na `playwright.config.ts` **da cópia**; `PLAYWRIGHT_CHANNEL` vazio, `--retries=0`, `next dev` em `127.0.0.1` nas portas 3981 a 3983 (livres antes e depois). Máquina de 4 CPUs compartilhada, carga de 4 a 20 durante as medições.

- **As quatro reescritas passam tudo hoje** (cópia sem o bloco novo, uma por vez): N1, N2, N3 e N4, cada uma: `lint` exit 0, `typecheck` exit 0, `npm test` **2210/2210** com "Piso de cobertura: OK.", blocos `REL-FIX-047` e `057` **17/17** (2 workers).
- **Com o bloco novo, cada uma cai só no caso dela** (mesma cópia, `--repeat-each=3`, 2 workers): N1 só o AC1 (3/3, 15/18 passam), N2 só o AC2 (3/3), N3 só o AC3 `focus` (3/3, `Expected: 0`, `Received: 1`), N4 só o AC4 `focus` (3/3, `element(s) not found` no `expectOtherTabNotice`, que vem **depois** da pré-condição de releitura). N1, N2, N4 e N10 caem na mensagem "aviso verdadeiro ... depois de a outra aba gravar".
- **Mutantes do `@sm`** (bloco da story): N5 só o AC4 `visibilitychange` (3/3); N6 só o AC3 `visibilitychange` (3/3); N7 e N9 os dois do AC3 (6/6); N10 (`startsWith` em `storage.ts`) só o AC1 (3/3); N8 **sobrevive** 18/18 com dois disparos, como a story dizia.
- **D1, três disparos** (variante na cópia): o código de hoje passa (6/6 e 60/60 com `--repeat-each=10`, 2 workers); N8 cai no AC3 `focus` 3/3; N8v (`>= 3` só no `visibilitychange`) cai no AC3 `visibilitychange` 3/3 e **sobrevive** 6/6 com dois disparos; N3 e N6 continuam caindo 3/3. Custo: AC3 de 4,6 a 5,8 s por caso com três disparos, contra 3,1 a 5,1 s com dois (mesma máquina, cargas diferentes; diferença dentro do ruído, menos de 1 s por caso).
- **D2, revisão 9 escrita à mão** (duas variantes medidas no AC1, 3 repetições cada): (a) a da story, escrever `revision: 9` no documento e **recarregar** A: hoje 3/3; N1 cai 3/3, mas **N10 sobrevive** 3/3 (A fica sem token próprio). (b) a do `@po`, A cadastra e grava um exame pela tela (tokens próprios 1 e 2), escreve `revision: 9` e relê como `'local'` (voltar e abrir o paciente), sem recarregar: hoje 3/3 e 60/60 (com D1, 2 workers); N1, N10, P3 e P5 caem 3/3, mas **P2 sobrevive** 3/3. Tempo do AC1 com (b): 10,9 a 12,7 s, contra 15,8 a 26,4 s pela tela (`next dev`) e 18,2 a 23,4 s pela tela no build de produção.
- **Mutantes próprios do `@po`** (bloco da story, `--repeat-each=3`; régua: blocos `REL-FIX-015`, `047` e `057`, 27 casos): P2 (limpar o token aplicado depois de cada releitura pedida pelo dashboard, a que segue gravar exame) passa a régua 27/27 e cai **só** no AC1 3/3. P3 (aviso genérico só com a lista na tela) passa a régua 27/27 e cai no AC1 e no AC2 (6/6). P4 (contador de toda releitura `'remote'`, `>= 2`) passa a régua 27/27 e cai nos dois do AC3 (6/6). P5 (regra (a) pelo último caractere) já cai no bloco `047` AC4 (a) e no AC1 e nos dois do AC4. P1 (`focus` só relê com `document.hasFocus()`) e P6 (limpar o token no fim de `handleBack`) sobrevivem 18/18: equivalentes (P1 porque, quando o `focus` chega, o documento tem o foco; P6 porque a releitura local de `handleBack` termina depois e grava o token).
- **Código de hoje com o bloco** (cópia `base`): bloco **60/60** com 1 worker (7,3 min) e **60/60** com 2 workers (5,3 min), `--repeat-each=10`; blocos `REL-FIX-015`, `047`, `052`, `057` e `059` juntos **76/76** (`--repeat-each=2`, 2 workers); `tools-functional.spec.ts` inteiro **61/61** com 1 e com 2 workers (55 de hoje + 6); smoke das duas abas (`chromium-tablet-smoke`) **3/3**; `lint` e `typecheck` exit 0; `npm test` **2210/2210** (base + 0), "Piso de cobertura: OK."; `check:migrations` exit 0; `npm run build` exit 0.
- **Tempo** (1 worker, como o job "E2E Public" do CI, `--workers=1`): bloco sozinho em `next dev` 47,5 s e 59,8 s (AC1 19,0 s e 26,4 s; AC2 6,8 a 7,4 s; AC3 3,1 a 5,1 s; AC4 4,5 a 5,3 s). No arquivo inteiro: **218 s com o bloco contra 159 s sem ele** (`--grep-invert "REL-FIX-059"`, mesma cópia, em seguida): **+59 s (+37%)**, AC1 15,8 s. No build de produção (como o CI): AC1 18,2 s e 23,4 s, bloco 43,6 s. Ressalva: sem `NEXT_PUBLIC_SUPABASE_URL` local, o build de produção responde 500 a um recurso e todos os casos da planilha (os de hoje inclusive) caem só na asserção final `errors` vazia; as asserções funcionais passaram, então os tempos valem, os veredictos não. O CI tem a variável.
- Não refeito: V1 a V4 do `@sm` (os mutantes que elas deixam vivos foram refeitos contra o desenho final); 99 para 100; Firefox e WebKit.

### Decisões

- **D1 — três disparos por caso no AC3** (o `@sm` propôs dois). Motivo: medido, três matam N8 e N8v (contador `>= 3`), que sobrevivem a dois, e o custo fica dentro do ruído (menos de 1 s por caso). Cumpre a linha (que pede "duas vezes", no mínimo). Contador `>= 4` ou maior continua vivo; família infinita, limite aceito. O código desta story já está com `[1, 2, 3]` e o título "três vezes".
- **D2 — AC1 pela tela (nove gravações), com `test.slow()`.** Motivo: medido, as duas formas de escrever a revisão 9 à mão deixam vivo um mutante que a tela mata: a da story (recarregar) perde N10; a do `@po` (sem recarregar) perde P2, a reescrita natural "limpar o estado depois de gravar exame". É fiel à linha ("A gravando as revisões 1 a 9") e não fabrica estado interno. Custo aceito: cerca de 7 s a mais por execução que a forma (b) e cerca de 16 a 26 s no total do AC1 com 1 worker; o arquivo inteiro sobe cerca de 59 s com 1 worker (+37%, máquina carregada). Prioridade baixa da linha mantida; se o "E2E Public" ficar perto do limite do job, a troca vira assunto do `@devops` com estes números.
- **D3 — aceita: AC4 com os dois gatilhos.** Motivo: N5 só morre pelo AC4 `visibilitychange` (medido); o custo é um caso de cerca de 5 s.
- **D4 — aceita: sem caso unitário e sem linha nova.** Motivo: as quatro reescritas e P2 a P4 morrem no E2E; extrair `changedSinceLastRead` para função pura mudaria `web/src` só para testar e não mataria P2, P3 nem N4 (que dependem do componente montado). O próximo número livre é **B-113** (a B-112 já existe), e não será usado.
- **D5 — aceita: bloco novo no fim do arquivo, depois do `REL-FIX-057`.** Motivo: a linha pede os blocos `047` e `057` sem edição; os auxiliares reaproveitados são do módulo.
- **D6 — aceita: 0,15 d.** Motivo: os roteiros existem e foram medidos duas vezes; ao `@dev` somam-se só a troca para três disparos e os mutantes N8v e P1 a P6 (minutos cada).
- **D7 — aceita: `storedRevision` por `JSON.parse` do documento v2.** Motivo: é a pré-condição que prova as revisões 9 e 10 (e 1 e 2); se o formato mudar, falha alto. O AC1 confere as revisões 3 a 9 no laço e a 10 em B; as revisões 1 e 2 vêm de `openSondaPatientWithExam` (paciente e exame visíveis) e ficam implícitas na 3.
- **Contagem:** AC8 e Risco 8 passam a 2210 (`main` `47905b7`); vale "base do dia + 0" se o `main` andar.
- **AC6 e T3:** acrescentados N8v e P1 a P6 (tabela de mutantes).
- **File List:** confirmada (`tools-functional.spec.ts` e a story); `docs/plano-conclusao-2026-12.md` só pelo orquestrador.
- **Linha nova:** nenhuma (B-113 não usada; B-112 é a do guardrail de espécie).

## Texto proposto para o plano

Substituir a linha **B-111** (`docs/plano-conclusao-2026-12.md:161`) inteira (texto do `@po`, substitui o do `@sm`; 6 colunas, 7 barras):

> | B-111 | **Story `REL-FIX-059` validada em 2026-12-08 (Ready, GO 9/10 do `@po`).** Planilha pública, testes do aviso **verdadeiro** "Dados atualizados em outra aba" e do segundo retorno à aba (achados TEST-RF57-01 a 03, low, do gate da `REL-FIX-057`, e o M18 da mesma story; `web/tests/e2e/tools-functional.spec.ts`, bloco novo `REL-FIX-059` no fim do arquivo, sem editar os blocos `REL-FIX-047` e `REL-FIX-057`). Quatro reescritas de `FreeLabApp.tsx` passam `lint`, `typecheck`, `npm test` 2210/2210 ("Piso de cobertura: OK.") e os blocos `REL-FIX-047` e `057` 17/17 (medido pelo `@po` em cópia sobre o `main` `47905b7`, Chromium 1243, `next dev`, `--retries=0`): (1) a comparação com o último token aplicado por ordem de texto (`localeCompare(...) < 0`) esconde o aviso verdadeiro na passagem da revisão 9 para a 10; (2) limpar o token aplicado depois de cadastrar paciente esconde o aviso da primeira gravação da outra aba (A cadastra e fica no dashboard, B cadastra); (3) a comparação sumir a partir do segundo `focus` (contador) traz de volta o aviso falso; (4) M18: o `focus` relê como `'local'` e o aviso verdadeiro que só chega pelo `focus` fica sem teste. O código de hoje está certo nos quatro pontos. Seis casos E2E novos (A grava as revisões 1 a 9 pela tela e B a 10; A cadastra e fica no dashboard, B cadastra; `focus` e `visibilitychange` três vezes depois de recarregar, com a pré-condição de releitura em cada disparo; aviso verdadeiro só pelo `focus` e só pelo `visibilitychange` com os eventos `storage` de A engolidos): verdes no código de hoje (60/60 com 1 e com 2 workers, `--repeat-each=10`; `tools-functional.spec.ts` inteiro 61/61) e cada reescrita cai só no caso dela (3 de 3). Também caem o contador `>= 3` (três disparos), o aviso suprimido no dashboard e a limpeza do token depois de gravar exame, que hoje passam. Sem caso unitário e sem linha nova. Custo medido com 1 worker (como o CI): o arquivo sobe cerca de 59 s (o caso das nove gravações leva de 16 a 26 s, com `test.slow()`). Só teste, nenhum arquivo de `web/src`. Baixa prioridade | `@dev` `@qa` | B-108 | 0,15 d | Os casos novos verdes no código de hoje e vermelhos contra as quatro reescritas, cada uma no caso dela, e contra os mutantes da story; testes anteriores verdes sem edição (0 linhas removidas); `lint`, `typecheck` e `test` verdes (mesma contagem da base: o `npm test` não ganha caso) |

Linha nova: **nenhuma** (B-113 não usada; a B-112 é a do guardrail de espécie do `/lab`).

## Checklist do `@sm` (`story-draft-checklist.md`, 2026-12-08)

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo em linguagem simples (quatro lacunas), relação com B-50, B-108 e o gate da `REL-FIX-057`, dependência (mesclada), valor. |
| 2. Orientação técnica | PASS | Arquivos e linhas (`FreeLabApp.tsx:71-74`, `:94-101`, `:139-145`, `:168`, `:182`; `storage.ts:431-445`), auxiliares reaproveitados e novos, código dos seis casos. Sem variável de ambiente nova no código; `SM_CHROME` é só da cópia do `@sm`. |
| 3. Referências | PASS | Gate, story, plano e testes por caminho e linha; o que importa do gate está resumido no texto. |
| 4. Autocontida | PASS | Cada roteiro explica por que é assim (9 e 10; ficar no dashboard; dois disparos; engolir o `storage`), com as variantes inválidas medidas. |
| 5. Testes | PASS | ACs 1 a 10, tabela de mutantes N1 a N10, tarefas em ordem TDD (vermelho contra mutantes), estabilidade, tempo, CI, avaliação do unitário. |
| 6. CodeRabbit | N/A | A CLI só existe no WSL do dono; as stories vizinhas (`REL-FIX-047`, `REL-FIX-052`, `REL-FIX-057`) não têm a seção. Story só de teste. |

Pendências do `@sm`: nenhuma bloqueante. Decisões D1 a D7 são do `@po`.

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS** (sem bloqueio; achados low fora dos ACs). Arquivo: `docs/qa/gates/REL-FIX-059-aviso-verdadeiro-de-outra-aba-e-segundo-retorno-a-aba.yml`. Revisado `9e0def8..b34ddc3` (branch `local/b111`, sobre o `main` `47905b7`) em cópias `git archive` fora da árvore (rascunho `qa-b111/`, não versionado; uma cópia por laço, conferidas com `cmp` e apagadas no fim); o worktree não recebeu mutação. Máquina compartilhada com outro agente: carga de 14 a 30 durante as rodadas.

- **Escopo:** `git diff 9e0def8..HEAD` só com o spec (+167, 0 removidas, um hunk no fim, `import` intacto) e esta story; `web/src`, `web/tests/unit`, `.github`, `supabase`, `.aiox-core`, `playwright.config.ts` e `coverage-floor.json` sem diff. As 167 linhas são o código da seção "Desenho" (diff por script). Nenhum `only`, `skip`, `fixme`, `waitForTimeout`, caractere invisível nem emoji.
- **Reescritas e mutantes da story** (bloco commitado, `--repeat-each=3`, 2 workers, `--retries=0`): N1 só AC1, N2 só AC2, N3 só AC3 `focus` (dentro do laço, depois da pré-condição), N4 só AC4 `focus` (depois da pré-condição), N5 só AC4 `visibilitychange`, N8 só AC3 `focus`, N8v só AC3 `visibilitychange`, P2 só AC1, P3 AC1 e AC2: todos 3 de 3, com a mensagem do roteiro. P1 e P6 equivalentes confirmados (18/18).
- **Mutantes próprios (7):** mortos Q2 (aviso suprimido até 1 s depois de voltar à aba: os dois do AC4), Q4 (revisão numérica extraída do token: os dois do AC4) e Q7 (token próprio conferido no token aplicado: AC1 e AC2); Q3 (releitura remota não atualiza o token aplicado) vivo e sem efeito visível além da hora do aviso (INFO-RF59-01). **Três burlas** passam `lint`, `typecheck`, `npm test` 2210/2210 com piso OK, `tools-functional.spec.ts` inteiro 61/61 e o smoke das duas abas 3/3: Q1 aviso só quando a outra aba acrescenta paciente (TEST-RF59-01), Q6 token limpo depois de excluir paciente na lista (TEST-RF59-02), Q5 aviso apagado ao trocar de tela, contra a D5 da `REL-FIX-047` (TEST-RF59-03). Sondas só na cópia: código de hoje 9/9, cada burla cai só na sonda dela, 3 de 3. Proposta: linha nova **B-113** (só teste, baixa, 0,1 d).
- **Estabilidade (Chromium 1243, `next dev`):** bloco `REL-FIX-059` 60/60 com 1 worker (14,1 min) e 60/60 com 2 workers (8,0 min), `--repeat-each=10`; blocos `015`, `047`, `052`, `057` e `059` juntos 76/76 (`--repeat-each=2`); `tools-functional.spec.ts` inteiro 61/61 com 1 worker (duas rodadas); smoke das duas abas 3/3.
- **Custo (1 worker, como o "E2E Public"):** com carga 14 a 17, arquivo sem o bloco 204 s e com o bloco 244 s (+40 s, +20%); o bloco soma 44 s (AC1 17,3 s). Com carga 20 a 23, a diferença de parede ficou no ruído (366 s e 367 s; bloco 66 s). Proporcional: 10% dos casos e cerca de 18% do tempo, quase todo o excedente no AC1 (D2).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2210/2210 (base + 0), `src/lib/**` 95,05 / 94,40 / 94,87, `src/app/api/**` 93,95 / 91,94 / 95,12, "Piso de cobertura: OK.", `check:migrations` PASS (45 arquivos).
- **Condição:** COND-RF59-01 (CI do PR verde na cabeça mesclada, "E2E Public" com os 6 casos novos na primeira tentativa). T9 fica sem marca (o `@qa` só edita esta seção; DOC-RF59-01). Propostas no gate: linha B-111 implementada, linha nova B-113 e o bloco `closure_rel_fix_059` para o fim do gate da `REL-FIX-057` (fecha TEST-RF57-01 a 03 e o M18).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada (Draft) a partir da linha B-111: as três reescritas e o M18 reproduzidos por execução (passam `lint`, `typecheck`, `npm test` e os blocos `REL-FIX-047` e `057`), seis casos E2E novos escritos e medidos em cópia (verdes no código de hoje; cada reescrita cai só no caso dela), mutantes próprios N5 a N10 e variantes inválidas V1 a V4 medidas, avaliação do unitário (nenhum cabe sem mexer em `web/src`), ACs, tarefas, riscos e decisões D1 a D7. | `@sm` (River) |
| 2026-12-08 | 0.2 | Validada pelo `@po` (GO 9/10, Status: Draft → Ready): decisões D1 a D7 (três disparos no AC3; AC1 pela tela; dois gatilhos no AC4; sem unitário e sem linha nova, B-113 não usada; bloco no fim; 0,15 d; `storedRevision`); conferência por execução sobre o `main` `47905b7` (as quatro reescritas passam tudo hoje com `npm test` 2210/2210; cada uma cai só no caso dela; mutantes próprios P1 a P6 e N8v; tempos com 1 worker e no build de produção); base do `npm test` corrigida para 2210; número livre corrigido de B-112 para B-113; texto da linha B-111. | `@po` (Pax) |
| 2026-12-08 | 0.3 | Implementada (Status: Ready → Ready for Review): bloco `REL-FIX-059` com seis execuções no fim de `tools-functional.spec.ts` (commit `21da7ba`, 167 linhas, 0 removidas); vermelho contra N1 a N4, N8 e N8v, cada um só no caso dele; tabela de mutantes N5 a N10 e P1 a P6 (P1 e P6 equivalentes); variantes V1 a V4; estabilidade 60/60 com 1 e 2 workers, 76/76 nos blocos juntos, arquivo inteiro 61/61; tempo com 1 worker; gate local verde (2210/2210). | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #124 mesclado (`d7c7290`); CI do PR: run `48165371069` (`pull_request`, cabeça `afcfd81`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2210 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48167064914` (`push`, `d7c7290`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2210 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8392119084`, 2026-12-08 21:36 UTC) e em Preview. Plano atualizado (B-111 Concluída; linha B-113 aberta pelo gate); anotação de fechamento no gate da REL-FIX-057. Status: Done | orquestrador (@devops) |
