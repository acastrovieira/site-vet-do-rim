# REL-FIX-057 — Planilha pública: testes do aviso "Dados atualizados em outra aba" travam a comparação de token e a revisão 10

**Status:** Done (2026-12-08; mesclada pelo PR #122, merge `e93a42b`; gate do `@qa` PASS; CI do PR: run `48092902196` (`pull_request`, cabeça `754316a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2200 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 215 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Origem:** item **B-108** de `docs/plano-conclusao-2026-12.md:159` (achados **TEST-RF47-01** e **TEST-RF47-02**, low, do gate `docs/qa/gates/REL-FIX-047-aviso-falso-de-outra-aba-depois-de-salvar-na-propria-aba.yml`; o mecanismo vem da `REL-FIX-015` e da `REL-FIX-047`, ambas Done).
**Executor:** `@dev` (os dois testes) e `@qa` (mutantes próprios, gate) · **Estimativa:** **0,1 d** (a da linha B-108; os dois testes já foram escritos e medidos em cópia pelo `@sm`, ver "Reprodução por execução").
**Dependência:** B-50 (`REL-FIX-047`), mesclada (PR #117, `adfaf79`). O bloco `REL-FIX-052` (B-27) já está no fim de `tools-functional.spec.ts`; o bloco novo convive com os da B-50 e da B-27 sem editá-los.
**Árvore do levantamento:** `main` em `2d7aea8`, Node 22.23.5, Chromium 1243 do Playwright (`/opt/pw-browsers`), `next dev`. **Conferência do `@po`:** branch rebaseada sobre o `main` `aa03d5a` (entrou a `REL-FIX-054`, B-110, que não toca `FreeLabApp.tsx`, `storage.ts` nem os dois arquivos de teste; linhas citadas conferem); `npm test` da base agora é **2197** (não 2180).
**Numeração:** `REL-FIX-057` indicada pelo orquestrador. Linha nova no plano: **nenhuma**; se o `@po` quiser separar algo (por exemplo o terceiro gatilho, D1), o número reservado é **B-111**.
**Sem banco, sem migration, sem rota, sem dado novo, sem texto novo na tela.** O código de hoje está certo nos dois pontos; falta teste que o prove.

## Problema

### Em linguagem simples (para o dono)

Quando a planilha pública está aberta em duas abas do navegador e uma delas grava um paciente ou um exame, a outra mostra, ao ser retomada, "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." Isso é certo. O que a `REL-FIX-047` consertou foi o contrário: gravar na **própria** aba não pode mostrar esse aviso. Para isso a planilha usa duas regras: (a) se o que foi lido é igual ao que já está na tela, não há mudança nenhuma; (b) se o que foi lido é uma gravação feita por esta mesma aba, também não.

As duas regras estão no código e funcionam, mas **nenhum teste prende nenhuma das duas de verdade**. Dá para apagar a regra (a) ou estragar a regra (b) e a suíte inteira continua verde; o aviso falso, ou o aviso verdadeiro perdido, só seria visto por uma pessoa:

1. **Regra (a) sem teste (TEST-RF47-01).** Se a regra (a) sumisse, depois de **recarregar** a página qualquer volta para a aba (trocar de aba e voltar, clicar na janela) mostraria o aviso, sem que ninguém tivesse gravado nada.
2. **Regra (b) sem teste (TEST-RF47-02).** Se a conferência de "esta gravação é minha" olhasse só o começo do texto, uma gravação de outra aba na revisão 10 seria tomada por minha (a minha foi a revisão 1, e "...:10" começa com "...:1"), e o aviso verdadeiro seria escondido.

Esta story só acrescenta os dois testes. Nada do produto muda.

### No código (conferido em `2d7aea8`)

- `web/src/components/ferramentas/lab-free/FreeLabApp.tsx:71-73`:
  ```ts
  const changedSinceLastRead = appliedStorageTokenRef.current !== ''
    && appliedStorageTokenRef.current !== snapshot.storageToken
    && !isOwnFreeLabWriteToken(snapshot.storageToken)
  ```
  A linha do meio é a regra (a) (TEST-RF47-01); a última é a regra (b) (`REL-FIX-047`). O aviso sai em `:94-101` quando `source === 'remote'` e `changedSinceLastRead`; os gatilhos `'remote'` são `storage`, `focus` e `visibilitychange` (`:131-148`). Uma vez mostrado, o aviso fica até recarregar (`setSyncNotice` nunca é limpo; decisão D5 do `@po` da `REL-FIX-047`, fora de escopo aqui).
- `web/src/lib/lab-free/storage.ts:431-445`: conjunto `ownWriteTokens` (módulo, por aba e por carga da página, limite de 64), `registerOwnWriteToken` e `isOwnFreeLabWriteToken(token) = ownWriteTokens.has(token)`. O token é `v2:<documentId>:<revision>` (`:384`, `:486`). **Depois de recarregar o conjunto está vazio** (é variável de módulo; nada vai ao `localStorage` nem ao `sessionStorage`). É por isso que, depois de recarregar, só a regra (a) impede o aviso.
- Testes de hoje: `web/tests/e2e/tools-functional.spec.ts`, bloco `REL-FIX-047` (`:797-976`, 15 casos), e `web/tests/unit/lab-free-cache-entre-abas.test.ts` (`:1005-1197`, 6 casos `REL-FIX-047`). Nenhum dispara `focus` ou `visibilitychange` sem gravação depois de recarregar; os testes unitários só usam revisões de 1 a 4 entre abas, e o do limite (`AC6 (iv)`) cruza 65 gravações de uma só aba, nunca duas abas na revisão 10.

## Reprodução por execução (2026-12-08) — a régua da linha B-108

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b108/` (rascunho não versionado: `mut.py`, `e2e.sh`, `unit1.sh`, `draft/`, `probe-b108*.spec.ts`, `out-*.log`). **Árvore do worktree sem alteração**: cópias `git archive HEAD` (`2d7aea8`) com `web/node_modules` por hardlink; o Chromium 1243 só por variável de ambiente (`SM_CHROME`) na `playwright.config.ts` **da cópia**; `PLAYWRIGHT_CHANNEL` vazio, `--retries=0`, servidor `next dev` em portas altas (3871 a 3878, conferidas livres antes e depois). Máquina de 4 CPUs compartilhada. As cópias foram apagadas ao fim.

### 1. As duas reescritas passam tudo (o achado, reproduzido)

Código de `2d7aea8` com **uma** reescrita por cópia e **sem** os testes novos:

| Reescrita | `lint` | `typecheck` | `npm test` | bloco E2E `REL-FIX-047` (15 casos, `--repeat-each=3`, 2 workers) |
|---|---|---|---|---|
| (1) tirar `&& appliedStorageTokenRef.current !== snapshot.storageToken` de `FreeLabApp.tsx` | exit 0 | exit 0 | 2180/2180, "Piso de cobertura: OK." | **45/45** |
| (2) `isOwnFreeLabWriteToken` por prefixo: `[...ownWriteTokens].some((own) => token.startsWith(own))` | exit 0 | exit 0 | 2180/2180, "Piso de cobertura: OK." | **45/45** |

Base (`2d7aea8` sem reescrita): `npm test` 2180/2180. As duas reescritas são exatamente as Q12 e Q08a do gate.

### 2. O efeito de cada uma

- **Aviso falso (1).** Com a reescrita (1) e os testes novos: cadastrar "Rex E2E", recarregar, disparar `focus` ou `visibilitychange` sem gravar → o `status` "Dados atualizados em outra aba..." aparece (`Expected: 0`, `Received: 1`) em **20 de 20** execuções (`--repeat-each=10`, os dois gatilhos) e em 10 de 10 numa segunda cópia. No código de hoje, 20 de 20 sem aviso.
- **Aviso verdadeiro escondido (2), no nível do token.** Teste unitário: A grava a revisão 1; B (outra instância do módulo, outra aba simulada) grava as revisões 2 a 10; A lê o token da revisão 10. Código de hoje: não é próprio em A. Reescrita (2): **é próprio em A** (`...:10 é própria em A`, `true !== false`); as revisões 2 a 9 continuam não próprias (nenhuma começa com `...:1`).
- **Aviso verdadeiro escondido (2), no navegador (sonda; ressalva).** Duas páginas do mesmo contexto: A cadastra (revisão 1) e volta à lista; B cadastra e salva mais 8 exames (revisão 10, conferida no `localStorage`); A recebe só um `focus`. Para a leitura de A cair direto na revisão 10, a sonda **engole os eventos `storage` em A** (simula aba suspensa). Código de hoje: aviso visível, **4 de 4**; reescrita (2): contagem 0 em **4 de 4** execuções com leitura impressa (6 execuções no total; 2 foram reprovadas pelo próprio teste da sonda, que tem limite de 30 s, uma delas depois de imprimir a leitura; causa não investigada). **Sem engolir os eventos**, com a reescrita (2), A mostra o aviso **3 de 3**: lê as revisões intermediárias (2 a 9, fora do conjunto), o aviso aparece e fica. Ou seja, a reescrita (2) só esconde o aviso se a **primeira** leitura depois das gravações de B cair na revisão 10 ou mais (aba suspensa, eventos agrupados, leituras ultrapassadas). O gate descreve o caso no nível do token; no navegador a exposição é mais estreita. Isso torna o TEST-RF47-02 um teste de **contrato da função** (unitário), não de comportamento visível, e justifica o custo baixo (D5). **Corrigido pelo `@po` (D5):** a exposição é mais larga que isso; se a aba A gravou as revisões 1 a 9 e a aba B grava uma vez (revisão 10), a reescrita (2) esconde o aviso **sem** engolir eventos (3 de 3; código de hoje mostra o aviso 3 de 3).

### 3. Os dois testes novos (rascunho do `@sm`, em cópia) contra as reescritas

| Cópia | `npm test` unit. do arquivo de abas | E2E `REL-FIX-057` (`--repeat-each=10`, 2 workers) |
|---|---|---|
| código de hoje | 31/31 | **20/20 verde** (e 44/44 com os blocos `REL-FIX-047`, `052` e `057` juntos, `--repeat-each=2`) |
| reescrita (1) | 31/31 (a regra (a) não é da função) | **0/20** (aviso visível, `Received: 1`) |
| reescrita (2) | **30/31** (só o caso novo cai) | não se aplica |

Gate local do código de hoje **com** os dois testes: `lint` exit 0, `typecheck` exit 0, `npm test` **2181/2181** (base 2180 + 1), "Piso de cobertura: OK.". O caso E2E novo tem 2 execuções (`focus` e `visibilitychange`); duram ~4 a 5 s cada.

### 4. Mutantes próprios e o que cada teste mata (em cópia, um por vez)

| # | Reescrita | Quem mata (medido) |
|---|---|---|
| Q12 | tirar a comparação com o token aplicado (a regra (a)) | E2E: os dois casos, 10/10 (`--repeat-each=5`) e 20/20 |
| P1 | aviso extra só no `focus` (um mutante que mostra o aviso quando o último gatilho foi `focus`) | E2E: **só** o caso `focus` (5/5; o `visibilitychange` passa) |
| P2 | aviso extra só no `visibilitychange` | E2E: **só** o caso `visibilitychange` (5/5) |
| P3 | `handleFocus` não relê (gatilho morto) | E2E caso `focus`, 5/5, **na pré-condição** ("`focus` provocou uma releitura", `Expected: >= 4`), não na contagem; sem a pré-condição o caso passaria à toa |
| P4 | `handleVisibility` não relê | E2E caso `visibilitychange`, 5/5, na pré-condição |
| Q08a | `startsWith` | unitário novo (só ele cai; 30/31) |
| Q08c | `includes` | unitário novo (só ele cai; 30/31) |
| Q08d | comparar só a revisão (o contador) | já morto pelo `AC6 (i)` de hoje ("outro documento"); o novo não é necessário |
| Q08e | comparar só o documento | 5 casos caem (`AC6 (i)`, `(iii)`, `(iv)`, `AC5` e o novo) |
| Q08b | prefixo invertido (`own.startsWith(token)`) | já morto pelo `AC6 (iv)` de hoje |
| Q08f | `endsWith` | **sobrevive e é equivalente**: um token `v2:<uuid>:<n>` só termina com outro token inteiro se for igual a ele (o texto `v2:` não aparece no meio de um token), então `endsWith` e `has` dão a mesma resposta para tokens gerados pelo código |
| V1 | **variante do teste** sem recarregar (volta à lista e dispara), com a reescrita (1) | **sobrevive** (10/10 passam): o token da gravação própria esconde a falta da regra (a). **Por isso o caso recarrega**: o conjunto de tokens próprios começa vazio |
| V2 | **variante do teste** com B gravando só até a revisão 9, com a reescrita (2) | **sobrevive** (31/31): as revisões 2 a 9 não começam com `...:1`. **Por isso o caso vai até a revisão 10** |

Todas as reescritas foram aplicadas só em cópia `git archive` fora da árvore (restauradas e conferidas com `diff -rq` contra a cópia limpa depois de cada lote); nenhum arquivo do worktree foi tocado.

## Valor

Fecha as duas únicas brechas que o `@qa` mediu no aviso da planilha pública: sem os testes, uma edição inocente em `FreeLabApp.tsx` (tirar uma comparação "redundante") ou em `storage.ts` (trocar `has` por uma consulta "mais flexível") passa o CI e reintroduz o aviso falso a cada volta à aba, ou perde o aviso verdadeiro. Custo: dois testes, ~1 minuto de CI.

## Desenho (proposta do `@sm`; decisão do `@po`, D1 a D6)

### E2E (TEST-RF47-01): `web/tests/e2e/tools-functional.spec.ts`, **bloco novo no fim do arquivo**

Um `test.describe('REL-FIX-057 voltar para a aba sem gravação não mostra aviso de outra aba', ...)` **depois** do bloco `REL-FIX-052`, sem tocar nas linhas existentes. Dois casos, `focus` e `visibilitychange` (o `storage` sintético é D1). Cada caso:

1. instala um contador de `SubtleCrypto.prototype.digest` por `addInitScript` (cada leitura do armazenamento chama `digest` duas vezes; ver `storage.ts:328-339` e `:361`);
2. abre a planilha, cadastra "Rex E2E" (`createFreePatient`), **recarrega** (`page.reload()`), espera o botão "Abrir paciente Rex E2E" e afirma que ainda não há aviso (leitura inicial: o ref aplicado estava vazio);
3. anota `settled` (digests resolvidos), dispara o gatilho com o `fireTrigger` que já existe (que também confere `visibilityState === 'visible'`);
4. **pré-condição:** `expect.poll` até `settled >= antes + 2` (a releitura do gatilho terminou), depois duas voltas de `requestAnimationFrame` e um `setTimeout(0)` na página (o React aplicou o que a releitura decidiu);
5. afirma **contagem 0** do `status` com "Dados atualizados em outra aba", com mensagem própria ("ao voltar para a aba sem nenhuma gravação"), o paciente ainda na lista e `errors` vazio (`collectPageErrors`).

Reaproveita sem editar: `openFreeLab`, `createFreePatient` (importado de `a11y-scenarios.ts`), `collectPageErrors`, `fireTrigger`, `RereadTrigger`, `OTHER_TAB_NOTICE`. **Não** reaproveita `expectNoOtherTabNotice` porque a mensagem dele ("depois de gravar na própria aba") seria enganosa aqui. Auxiliares novos, só no bloco: `installDigestCounter`, `settledDigests`, `expectNoNoticeWithoutWrite`, tipo `DigestWindow`. O nome do contador é próprio (`__relFix057Digests`) e não conflita com o `__relFix015Hold` da `REL-FIX-015`.

Código medido (cópia do `@sm`, `/tmp/claude-0/s/933048846366/scratchpad/sm-b108/draft/e2e-append.ts`, 70 linhas; o `@dev` pode ajustar nomes e comentários mantendo o comportamento dos ACs):

```ts
type DigestWindow = Window & { __relFix057Digests: { started: number; settled: number } }

async function installDigestCounter(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const scope = window as unknown as DigestWindow
    const counter = { started: 0, settled: 0 }
    scope.__relFix057Digests = counter
    const originalDigest = SubtleCrypto.prototype.digest
    SubtleCrypto.prototype.digest = function digest(
      this: SubtleCrypto,
      ...args: Parameters<SubtleCrypto['digest']>
    ): Promise<ArrayBuffer> {
      counter.started += 1
      return originalDigest.apply(this, args).finally(() => { counter.settled += 1 })
    }
  })
}

// ... settledDigests(page) e expectNoNoticeWithoutWrite(page) como no arquivo medido

for (const trigger of ['focus', 'visibilitychange'] as RereadTrigger[]) {
  test(`AC1: cadastrar, recarregar e disparar ${trigger} sem gravar não mostra o aviso`, async ({ page }) => {
    const errors = collectPageErrors(page)
    await installDigestCounter(page)
    await openFreeLab(page)
    await createFreePatient(page)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expectNoNoticeWithoutWrite(page)
    const settledBefore = await settledDigests(page)

    await fireTrigger(page, trigger)

    await expect.poll(() => settledDigests(page), {
      message: `pré-condição: ${trigger} provocou uma releitura`,
    }).toBeGreaterThanOrEqual(settledBefore + 2)
    await page.evaluate(() => new Promise<void>((done) => {
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))
    }))
    await expectNoNoticeWithoutWrite(page)
    await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    expect(errors).toEqual([])
  })
}
```

(`started` não é lido; o `@dev` pode tirá-lo.)

### Unitário (TEST-RF47-02): `web/tests/unit/lab-free-cache-entre-abas.test.ts`, **teste novo no fim do arquivo**

Reaproveita `saveGlobals`, `loadTabModule`, `installTab`, `FakeTab`, `FakeLockManager`, `BrowserStorage`, `patientA`, `patientB` e `tokenParts`; nenhum auxiliar novo. Roteiro (medido em cópia, `draft/unit-append.ts`, 48 linhas):

1. A (`moduleA`, `tabA`) grava o paciente A na revisão esperada 0 → revisão 1 (pré-condição: `revision === 1`);
2. B (`moduleB`, outra `FakeTab` criada depois, vê a revisão 1) grava as revisões 2 a 10 (nove `savePatient` do mesmo paciente com `petName` diferente), guardando cada token (pré-condição: `revisionOfB === 10`);
3. `installTab(tabA, locks)`, `tabA.deliver()`, A lê (`getFreeLabSnapshot`);
4. pré-condições: a revisão lida é 10; mesmo documento (`tokenParts(...).prefix`); **o token da revisão 1 é prefixo do da revisão 10** (`startsWith`, é o que dá sentido ao caso);
5. afirmações: a revisão 1 **é** própria em A; cada token de B (2 a 10) **não** é própria em A, em especial o da revisão 10.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

| # | Mutação | Deve morrer em |
|---|---|---|
| M1 | tirar `&& appliedStorageTokenRef.current !== snapshot.storageToken` (Q12) | E2E AC1, os dois casos |
| M2 | aviso extra só no `focus` (P1) | E2E AC1, caso `focus` |
| M3 | aviso extra só no `visibilitychange` (P2) | E2E AC1, caso `visibilitychange` |
| M4 | `handleFocus` não relê (P3) | E2E AC1, caso `focus`, pela **pré-condição** (não pode passar) |
| M5 | `handleVisibility` não relê (P4) | E2E AC1, caso `visibilitychange`, pela pré-condição |
| M6 | `startsWith` (Q08a) | unitário AC2 |
| M7 | `includes` | unitário AC2 |
| M8 | comparar só a revisão (o contador) | `AC6 (i)` de hoje (já morto) |
| M9 | comparar só o documento | `AC6 (i)`, `(iii)`, `(iv)`, `AC5` e AC2 |
| M10 | `own.startsWith(token)` (Q08b) | `AC6 (iv)` de hoje (já morto) |
| M11 | `endsWith` | **equivalente** (ver a tabela de "Reprodução", Q08f); `@dev` e `@qa` registram como equivalente, não tentam matar |
| M12 (`@po`) | `ownWriteTokens.has(token) \|\| ownWriteTokens.has(token.slice(0, -1))` (último caractere ignorado) | unitário AC2 (só ele; 30/31) |
| M13 (`@po`) | `startsWith` limitado a um caractere a mais (`token.length <= own.length + 1`) | unitário AC2 (só ele; 30/31) |
| M14 (`@po`) | mesmo documento e revisão **menor ou igual** a uma própria é própria | `AC5` e `AC6 (iv)` de hoje (29/31) |
| M15 (`@po`) | mesmo documento e revisão comparada por `parseInt` | **equivalente** para tokens gerados pelo código (31/31) |
| M16 (`@po`) | `appliedStorageTokenRef` só atualizado em releitura `'remote'` | E2E `REL-FIX-047` AC4 (a) e (b) de hoje |
| M17 (`@po`) | M1 com o aviso atrasado 600 ms (`setTimeout`) | **sobrevive** (6/6): limite aceito da asserção negativa sem relógio (D3); `@qa` registra, não exige mudança |
| M18 (`@po`) | `handleFocus` relê como `'local'` (aviso verdadeiro nunca vem pelo `focus`) | **sobrevive** a `REL-FIX-047` e `REL-FIX-057` (17/17): fora do escopo da B-108 (aviso verdadeiro só pelo `focus`, sem evento `storage`); `@qa` registra como observação (D1) |

**Variantes do teste que NÃO podem ser o desenho final** (documentar o motivo no Dev Agent Record): V1, sem recarregar, deixa M1 vivo; V2, B só até a revisão 9, deixa M6 vivo.

O `@dev` e o `@qa` refazem a tabela com os testes commitados (o rascunho do `@sm` fica fora da árvore). Mutantes são **sempre em cópia `git archive`**, nunca no worktree.

## Critérios de Aceitação

1. **AC1 (E2E; TEST-RF47-01).** Em `tools-functional.spec.ts`, bloco novo `REL-FIX-057`, dois casos (`focus` e `visibilitychange`): cadastrar, **recarregar**, disparar o gatilho **sem gravação** e afirmar contagem 0 do aviso "Dados atualizados em outra aba", com a **pré-condição** de que o gatilho provocou uma releitura que terminou (`digest` resolvido pelo menos duas vezes a mais) antes da contagem, e a lista ainda com o paciente.
2. **AC2 (unitário; TEST-RF47-02).** Em `lab-free-cache-entre-abas.test.ts`, caso novo: A grava a revisão 1, B grava as revisões 2 a 10, A lê; com as pré-condições do desenho (revisão 1, revisão 10, mesmo documento, token da revisão 1 prefixo do da revisão 10), a revisão 1 é própria em A e **as revisões 2 a 10, em especial a 10, não são próprias em A**.
3. **AC3 (código de hoje verde).** Os dois casos novos passam no código de hoje: E2E 20/20 (`--repeat-each=10`, `--retries=0`) com 1 worker e com 2 workers; unitário 31/31 no arquivo.
4. **AC4 (as reescritas caem).** Em cópia: a reescrita (1) (M1) derruba os **dois** casos E2E em todas as repetições; a reescrita (2) (M6) e `includes` (M7) derrubam o caso unitário novo e **só ele**. M2 a M5, M9, M12 e M13 mortos como na tabela; M8, M10, M14 e M16 já mortos pelos testes de hoje (conferir que continuam); M11 e M15 equivalentes registrados; M17 e M18 registrados como sobreviventes aceitos (D3, D1).
5. **AC5 (testes anteriores intactos).** `git diff -U0` dos dois arquivos de teste: **0 linhas removidas**, só acréscimo no fim de cada arquivo; nenhum auxiliar existente editado; os blocos `REL-FIX-047` (15), `REL-FIX-052` (5) e `REL-FIX-015` passam sem edição, e os testes anteriores do arquivo unitário também.
6. **AC6 (escopo).** Só `web/tests/e2e/tools-functional.spec.ts`, `web/tests/unit/lab-free-cache-entre-abas.test.ts` e a story mudam; **nenhum arquivo de `web/src`**, nenhuma linha em `.github`, `supabase`, `.aiox-core` ou `web/tests/coverage-floor.json`.
7. **AC7 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz; `npm test` com a contagem da base **+ 1** (2197 → 2198 no `main` `aa03d5a`, medido pelo `@po`); "Piso de cobertura: OK."; `npm run check:migrations` inalterado.
8. **AC8 (higiene).** Sem `only`, `skip`, `fixme`; sem aumentar `timeout`; sem `waitForTimeout` nem relógio fixo no caso novo (a espera é por sinal: `digest` resolvido, mais voltas de quadro); sem `console.` novo (o `console.error` da página é só **lido** por `collectPageErrors`); sem caractere invisível literal; sem PII (dados fictícios: "Rex E2E", "Tutor E2E", "Paciente Aba A", "Paciente Aba B").
9. **AC9 (estabilidade).** O caso E2E novo passa 20/20 em `--repeat-each=10 --retries=0`, com 1 e com 2 workers, e junto com os blocos `REL-FIX-047` e `REL-FIX-052` no mesmo `-g` (44/44 com `--repeat-each=2` na medição do `@sm`).
10. **AC10 (CI; condição do gate, do `@qa` e `@devops`).** CI do PR verde na cabeça mesclada: "Quality Gates" com a contagem da base + 1 e "Piso de cobertura: OK."; "E2E Public" executando os **2** casos novos (nenhum pulado) sem repetição de teste; "E2E Smoke" intocado. Se o teste das duas abas repetir no Firefox, registrar na B-26 (ver Riscos).

## Tarefas (TDD; o "vermelho" é contra mutantes, porque o código de hoje já está certo)

- [x] T1 (verde de partida). Escrever o caso unitário (AC2) e o E2E (AC1) e rodá-los contra o código de hoje: verdes. Registrar (unitário do arquivo 31/31; E2E 20/20).
- [x] T2 (vermelho unitário). Em cópia, aplicar M6, M7, M9, M10, M8, M12 a M15 um por vez (`storage.ts`, só a linha de `isOwnFreeLabWriteToken`): M6 e M7 caem só no caso novo; M9 cai nos cinco; M8 e M10 caem nos casos de hoje; M11 (`endsWith`) sobrevive, registrar como equivalente com o argumento.
- [x] T3 (vermelho E2E). Em cópia, aplicar M1 a M5 um por vez em `FreeLabApp.tsx` (M2 e M3 com um marcador de último gatilho; M4 e M5 desligando o gatilho) e rodar o bloco novo com `--repeat-each=5 --retries=0`: cada um cai onde a tabela diz; M4 e M5 pela pré-condição. Registrar a mensagem de falha.
- [x] T4 (variantes inválidas). Rodar V1 (sem recarregar, com M1) e V2 (B só até a 9, com M6): ambas **sobrevivem**; registrar que é o motivo de recarregar e de ir até a revisão 10.
- [x] T5 (estabilidade). `--repeat-each=10 --retries=0` do bloco novo, 1 worker e 2 workers; depois o `-g "REL-FIX-(047|052|057)"` junto.
- [x] T6 (regressão). `tools-functional.spec.ts` inteiro (Chromium) e o arquivo unitário inteiro, sem edição dos testes anteriores (`git diff -U0`: 0 linhas removidas).
- [x] T7 (gate local). `lint`, `typecheck`, `npm test` (base + 1), `check:migrations`, na raiz.
- [x] T8. File List e Dev Agent Record (inclusive o `executablePath` do Chromium só por variável de ambiente numa cópia, nunca em arquivo commitado).
- [ ] T9 (`@qa`). Mutantes próprios do `@qa` (por exemplo: gatilho `storage`, relógio no lugar do sinal, `settled` contando só um `digest`), gate, CI (AC10).

## Riscos

1. **Estabilidade do E2E (assertiva negativa).** Contagem 0 pode passar "à toa" se for lida antes de a releitura ser aplicada. Mitigação medida: a pré-condição espera o `digest` da releitura terminar (`>= antes + 2`) e duas voltas de quadro mais `setTimeout(0)` deixam o React aplicar; a prova de que a espera basta é a reescrita (1) cair 20/20 (e 10/10 em segunda cópia). Máquina compartilhada e `next dev`, não o build de produção; medido: 20/20 em `--repeat-each=10` com 2 workers (duas rodadas, a primeira com a pré-condição menos estrita, `> antes`), sem falha no código de hoje; 1 worker ainda não foi medido (T5).
2. **Acoplamento ao `digest`.** A pré-condição conta chamadas de `crypto.subtle.digest`, detalhe de `storage.ts:328-339`. Se a leitura deixar de usar `digest`, a pré-condição **falha alto** (não passa em silêncio). Aceito (D3); a alternativa por relógio é pior.
3. **Firefox e repetição no CI (B-26).** O bloco novo roda só no projeto `chromium` de `tools-functional.spec.ts` (esse arquivo não faz parte do grupo `cross-browser`), então **não** soma ao timeout de 60 s do teste das duas abas no Firefox que a B-26 acompanha. Não mover o caso para o smoke. Se o CI repetir o teste novo, é achado, não ruído; se o das duas abas repetir no Firefox, registrar na B-26.
4. **O E2E não prova a regra (b).** O caso novo é sobre a regra (a); a regra (b) no navegador já tem o bloco da B-50 (AC1 a AC4) e o contrato da função tem o caso unitário. A sonda do `@sm` sugeria que a reescrita (2) é pouco visível no navegador; a do `@po` mostra o contrário num uso comum (A grava 1 a 9, B grava a 10: aviso escondido 3 de 3, sem engolir eventos). O unitário mata a reescrita nos dois roteiros; nenhum E2E novo para isso (D5).
5. **Equivalente (`endsWith`).** Se alguém quiser matá-lo, a única via seria um token de forma diferente da atual; fora de escopo.
6. **Contagem de testes.** `npm test` passa de 2197 para 2198 sobre o `main` `aa03d5a` (`@po`; o `@sm` mediu 2180 → 2181 em `2d7aea8`); se o `main` andar até o PR, usar a base do dia + 1.

## Fora de escopo

Qualquer arquivo de `web/src` (o código está certo); fechar o aviso sem recarregar (D5 da `REL-FIX-047`); mudar a regra do limite de 64 tokens; mover testes da B-50 ou editar o bloco `REL-FIX-047`; Firefox e WebKit; tornar o smoke obrigatório (B-02); eventos reais de foco e de troca de aba do sistema (só sintéticos e os do navegador entre páginas); a conferência do dono da `REL-FIX-047` (COND-RF47-02, continua com ela).

## Não conferido

- Firefox e WebKit (não há local; o bloco só roda em Chromium); build de produção; CI; eventos reais de foco e de visibilidade do sistema (só `dispatchEvent` sintético).
- O terceiro gatilho, `storage` sintético sem gravação, **não foi medido** (D1).
- A reescrita (2) no navegador **sem** engolir eventos `storage`: medida em 3 execuções, o aviso aparece (por leituras intermediárias); com eventos engolidos, escondida em 4 de 4 (6 execuções, 2 reprovadas pelo limite de 30 s da própria sonda). Amostra pequena, máquina compartilhada. (`@po`: com A gravando 1 a 9 e B a 10, escondida 3 de 3 sem engolir eventos; ver D5.)
- `npm run check:migrations` e `check:predeploy` (a story não toca migration nem `web/src`; não rodados pelo `@sm`).
- Cobertura (`coverage-floor.json`): `npm test` com os dois casos novos deu "Piso de cobertura: OK." (sem mudança em `src`), mas o relatório por arquivo oscila entre execuções (INFO-RF47-02 do gate); só vale o do CI.
- Que as contagens se repitam em outra máquina.

## Invariantes respeitados

Sem migration e sem manifesto; sem service role e sem `NEXT_PUBLIC_*`; sem cron; calculadoras não homologadas continuam contidas; nada em produção e nada contra produção (a sonda rodou só em `127.0.0.1`, cópia local); **sem PII** (dados fictícios: "Rex E2E", "Tutor E2E", "Paciente Aba A" e "Paciente Aba B"; nenhum nome, e-mail, CPF ou conteúdo clínico real; nenhum log com dado); nenhum arquivo de `.aiox-core/` tocado; `executablePath` do Chromium só em `playwright.config.ts` **de cópia** fora da árvore; nenhum arquivo de `web/src` nem do plano editado pelo `@sm`.

## File List (prevista)

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: bloco `REL-FIX-057`, ~70 linhas; 0 linhas removidas)
- `web/tests/unit/lab-free-cache-entre-abas.test.ts` (acréscimo no fim: 1 caso, ~48 linhas; 0 linhas removidas)
- `docs/stories/REL-FIX-057.testes-do-aviso-de-outra-aba-travam-a-comparacao-de-token-e-a-revisao-10.md` (esta story)
- `docs/plano-conclusao-2026-12.md` (linha B-108, pelo `@po`/`@devops`; **não** editado pelo `@sm`)

## File List (real, `@dev`)

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: comentário, tipo `DigestWindow`, auxiliares `installDigestCounter`, `settledDigests`, `expectNoNoticeWithoutWrite` e o `describe` `REL-FIX-057` com 2 casos; 70 linhas, 0 removidas)
- `web/tests/unit/lab-free-cache-entre-abas.test.ts` (acréscimo no fim: comentário e 1 caso `REL-FIX-057 AC2`; 48 linhas, 0 removidas)
- `docs/stories/REL-FIX-057.testes-do-aviso-de-outra-aba-travam-a-comparacao-de-token-e-a-revisao-10.md` (esta story: status, tarefas, File List, Dev Agent Record, Change Log)
- `docs/plano-conclusao-2026-12.md`: **não** editado pelo `@dev` (fica com o orquestrador).

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Modo:** YOLO, TDD (vermelho contra reescritas e mutantes) · **Base:** `main` em `490e3af` (branch `local/b108`) · Node 22, Chromium 1243 do Playwright só por variável de ambiente (`DEV_CHROME`) na `playwright.config.ts` de cópias `git archive HEAD` fora da árvore (nada commitado), `PLAYWRIGHT_CHANNEL` vazio, `next dev` nas portas 3951 e 3952 (livres antes e depois), `--retries=0`. Cópias: `head` (código de hoje com os testes), `mue2e` (laço E2E de mutantes) e `muunit` (laço unitário), uma por laço, restauradas a cada mutante e conferidas com `cmp` no fim; apagadas ao terminar. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b108/`.

### Base (antes de mexer)

`npm test` no `main` `490e3af`: **2199/2199**, "Piso de cobertura: OK." (`npmtest-base.log`). **Nota de contagem:** o AC7 cita 2197 → 2198 (medido pelo `@po` em `aa03d5a`); na base de hoje a régua "base + 1" dá **2199 → 2200**. ACs não alterados.

### Testes (commit `b5911e2`, `test(lab-free)`)

- O código do rascunho do `@sm` foi aplicado como está, com um ajuste: o campo `started` do contador de `digest`, que não era lido, saiu (a story permitia). Bloco E2E novo depois do `REL-FIX-052` (D2) e caso unitário novo no fim (D4); `git diff -U0`: 0 linhas removidas nos dois arquivos.
- **Verde no código de hoje:** arquivo de abas **31/31** (`unit-head.log`); E2E `REL-FIX-057` **20/20** com 2 workers (`--repeat-each=10`) e **20/20** com 1 worker (`e2e-head-057-w1.log`).
- **Vermelho (antes do commit):** reescrita (1)/M1 derruba os **dois** casos E2E **20/20** (`--repeat-each=10`, 2 workers), todos na contagem depois do gatilho (`tools-functional.spec.ts:1127`, `Expected: 0`, `Received: 1`), nenhum antes dele (`e2e-mu-M1.log`). Reescrita (2)/M6 e `includes`/M7 derrubam **só** o caso unitário novo (30/31; mensagem `v2:<uuid>:10 é própria em A`).

### Mutantes (um por vez, em cópia; só a linha citada)

| # | Resultado | Onde caiu |
|---|---|---|
| M1 (reescrita (1)) | morto | E2E `focus` e `visibilitychange`, 20/20, na contagem |
| M2 (aviso extra só no `focus`) | morto | E2E só o caso `focus`, 5/5 (`--repeat-each=5`); `visibilitychange` 5/5 verde |
| M3 (aviso extra só no `visibilitychange`) | morto | E2E só o caso `visibilitychange`, 5/5 |
| M4 (`handleFocus` não relê) | morto | E2E caso `focus`, 5/5, **pela pré-condição** (`pré-condição: focus provocou uma releitura`, linha 1123) |
| M5 (`handleVisibility` não relê) | morto | E2E caso `visibilitychange`, 5/5, pela pré-condição |
| M6 (reescrita (2), `startsWith`) | morto | unitário: só o caso novo (30/31) |
| M7 (`includes`) | morto | unitário: só o caso novo (30/31) |
| M8 (só a revisão) | morto (já hoje) | `REL-FIX-047 AC6 (i)` (30/31) |
| M9 (só o documento) | morto | `AC6 (i)`, `AC6 (iii)`, `AC5`, `AC6 (iv)` e o novo (26/31) |
| M10 (`own.startsWith(token)`) | morto (já hoje) | `AC6 (iv)` (30/31) |
| M11 (`endsWith`) | **equivalente** | 31/31: um token `v2:<uuid>:<n>` só termina com outro token inteiro se for igual a ele |
| M12 (último caractere ignorado) | morto | unitário: só o caso novo (30/31) |
| M13 (prefixo de um caractere a mais) | morto | unitário: só o caso novo (30/31) |
| M14 (mesmo documento, revisão menor ou igual) | morto (já hoje) | `AC5` e `AC6 (iv)` (29/31) |
| M15 (revisão por `parseInt`) | **equivalente** | 31/31 para tokens gerados pelo código |
| M16 (ref só atualizado em `'remote'`) | morto (já hoje) | E2E `REL-FIX-047` AC4 (a) e (b) (2 de 17 nos blocos 047 e 057) |
| M17 (M1 com aviso atrasado 600 ms) | **sobrevive, aceito** (D3) | 6/6 verdes (`--repeat-each=3`) |
| M18 (`focus` relê como `'local'`) | **sobrevive, aceito** (D1) | 17/17 verdes nos blocos 047 e 057 |

Reescrita (1) sem os testes novos continua passando o bloco `REL-FIX-047` (15/15) e a (2) passa os 30 casos anteriores do arquivo de abas: o achado se mantém na base nova.

### Variantes inválidas (T4)

- **V1** (sem recarregar, volta à lista por "Voltar para pacientes", com M1): **sobrevive** 10/10. O token da gravação própria esconde a falta da regra (a); por isso o caso recarrega.
- **V2** (B só até a revisão 9, com M6): **sobrevive** 31/31. As revisões 2 a 9 não começam com `...:1`; por isso o caso vai até a revisão 10.

### Estabilidade e regressão (T5, T6, código de hoje)

- `REL-FIX-057` `--repeat-each=10 --retries=0`: **20/20** com 2 workers e **20/20** com 1 worker.
- Blocos `REL-FIX-015`, `047`, `052` e `057` juntos (`--repeat-each=2`, 2 workers): **64/64** (`e2e-head-blocks.log`).
- `tools-functional.spec.ts` inteiro (Chromium, 2 workers): **55/55** (`e2e-head-full.log`). Arquivo unitário de abas inteiro: 31/31.

### Gate local (T7, na raiz do worktree, depois de `b5911e2`)

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: **2200/2200** (base 2199 + 1); `src/lib/**` 95,05 % linhas / 94,40 % branches / 94,87 % funções; `src/app/api/**` 93,95 % / 91,94 % / 95,12 %; "**Piso de cobertura: OK.**" (`tests/coverage-floor.json` sem mudança).
- `npm run check:migrations`: PASS (45 arquivos ativos), inalterado.
- `git diff origin/main -- web/src .github supabase`: vazio. `.aiox-core` e `coverage-floor.json`: sem diferença. Nenhum caractere invisível literal nem emoji (conferido por script). Sem `only`, `skip`, `fixme`, `timeout` novo, `waitForTimeout`, `console.` novo ou PII (dados fictícios: "Rex E2E", "Tutor E2E", "Paciente Aba A", "Paciente Aba B").

### Decisões

- `[AUTO-DECISION]` Tirar `started` do contador de `digest` → sim (motivo: não era lido; a story autorizava; nenhum comportamento muda).
- `[AUTO-DECISION]` M2 e M3 com marcador do último gatilho em `window` (o mesmo desenho do `@sm`, P1 e P2) → a condição do aviso vira `(regras de hoje) || último gatilho === X`.

### Desvios

- Contagem do `npm test`: 2199 → 2200 em vez de 2197 → 2198 (o `main` andou; ver "Base"). Registrado aqui, AC7 inalterado.
- Sem Firefox, WebKit, build de produção nem CI (não há local); o AC10 fica para o `@qa` e o `@devops`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1.** Gatilhos do E2E: só `focus` e `visibilitychange` (proposta, é o que a linha pede). Alternativa: acrescentar o `storage` sintético sem gravação como terceiro caso (mesmo código, uma entrada a mais em `returnTriggers`; **não medido**).
- **D2.** Onde fica o E2E: **bloco novo no fim** (proposta; a linha B-108 cita "bloco `REL-FIX-047`", mas a própria linha pede "testes anteriores verdes sem edição", e inserir dentro do `describe` edita o bloco da B-50). Alternativa: dentro do `describe` da B-50, com revisão de diff mais difícil.
- **D3.** Pré-condição do E2E por contador de `digest` (proposta, medida). Alternativas descartadas: espera fixa (relógio), contar eventos disparados (o gatilho é do próprio teste e dispararia sempre, sem provar que o app releu).
- **D4.** O unitário como **caso novo no fim** do arquivo de abas (proposta), sem alterar o `AC5` nem o `AC6 (iv)` de hoje.
- **D5.** Registrar no plano a ressalva medida da reescrita (2) (no navegador só esconde se a primeira leitura cair na revisão 10 ou mais) e **manter** a prioridade baixa da linha. Alternativa: fechar só o item (1) e deixar o (2) como "aceito por escrito" (custo do unitário é de ~20 linhas; o `@sm` recomenda fazer).
- **D6.** Estimativa: manter **0,1 d** da linha (os dois testes e as medições já existem; falta o `@dev` aplicar, repetir e o `@qa` atacar). Se o `@po` quiser incluir o terceiro gatilho e a repetição em Firefox via workflow, 0,15 d.

## Decisões do `@po` (2026-12-08; prevalecem sobre o resto da story)

### Checklist de 10 pontos

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título | 1 | Claro e fiel: dois testes, duas reescritas. |
| 2 | Descrição | 1 | Linguagem simples para o dono e código conferido; linhas de `FreeLabApp.tsx` e `storage.ts` conferem no `main` `aa03d5a`. |
| 3 | ACs testáveis | 0,5 | AC7 citava a contagem 2180 → 2181, de antes da `REL-FIX-054` (hoje 2197 → 2198); AC4 sem os mutantes do `@po`. Ajustados. |
| 4 | Escopo | 1 | Só dois arquivos de teste e a story; nenhum arquivo de `web/src`. |
| 5 | Dependências | 1 | B-50 mesclada; a B-110 (`REL-FIX-054`), que entrou depois, não toca os arquivos da story. |
| 6 | Estimativa | 1 | 0,1 d (D6). |
| 7 | Valor | 1 | Fecha as duas burlas medidas pelo `@qa`; a (2) tem efeito visível maior que o descrito (D5). |
| 8 | Riscos | 0,5 | A ressalva da reescrita (2) subestimava a exposição no navegador (D5); risco 4 corrigido. Faltavam os limites da asserção negativa (M17) e do aviso só pelo `focus` (M18); registrados. |
| 9 | Critério de pronto | 1 | ACs 1 a 10, mutantes, estabilidade, CI. |
| 10 | Alinhamento com o plano | 1 | Cumpre a linha B-108; o único desvio (bloco novo no fim, não dentro do `REL-FIX-047`) é decidido em D2. |

**Nota: 9/10. GO.** Status: Ready.

### Conferência por execução do `@po`

Cópias `git archive HEAD` (`8b9fc8d`, sobre o `main` `aa03d5a`) em `/tmp/claude-0/s/933048846366/scratchpad/po-b108/` com `web/node_modules` por hardlink: `base` (sem os testes novos), `head` (com o rascunho do `@sm`, `draft/e2e-append.ts` e `draft/unit-append.ts`, acrescentados no fim dos dois arquivos), `mu` (mutantes, um por vez, restaurados do `head` a cada rodada), `rw` (as duas reescritas sem os testes novos) e `pr` (sonda). Chromium 1243 só por variável de ambiente (`PO_CHROME`) na `playwright.config.ts` das cópias; `PLAYWRIGHT_CHANNEL` vazio, `--retries=0`, `next dev` em 3941 a 3943 (livres antes e depois). Nada mudou na árvore além desta story; as cópias foram apagadas.

- **As duas reescritas passam hoje** (`rw`, sem os testes novos): reescrita (1) e reescrita (2), cada uma: `npm test` **2197/2197**, "Piso de cobertura: OK.", `lint` exit 0, `typecheck` exit 0, bloco `REL-FIX-047` **15/15**.
- **Código de hoje com os testes novos** (`head`): `npm test` **2198/2198** (base 2197 + 1), "Piso de cobertura: OK.", `lint` e `typecheck` exit 0; arquivo de abas 31/31 (base 30/30); E2E `REL-FIX-057` **20/20** com 2 workers e **20/20** com 1 worker (`--repeat-each=10`); blocos `REL-FIX-015`, `047`, `052` e `057` juntos **64/64** (`--repeat-each=2`, 2 workers).
- **Os testes novos derrubam as reescritas** (`mu`): M1 derruba os dois casos E2E **6/6** (`--repeat-each=3`) na contagem depois do gatilho (`Expected: 0`), não antes dele; M6 e M7 derrubam só o caso unitário novo (30/31).
- **Mutantes** (`mu`, um por vez): M4 e M5 caem 3/3 cada, só no caso do gatilho desligado e **pela pré-condição** (`Expected: >= 4`); M8 e M10 caem nos casos de hoje (`AC6 (i)`, `AC6 (iv)`); M9 cai em 5; M11 sobrevive (equivalente). Próprios: M12 e M13 caem só no caso novo; M14 cai em `AC5` e `AC6 (iv)`; M15 sobrevive (equivalente); M16 cai no E2E `REL-FIX-047` AC4 (a) e (b); M17 e M18 sobrevivem (ver D3 e D1). Variante V2 (B só até a 9, com M6) refeita: sobrevive 31/31, o que confirma a revisão 10. Variantes do E2E com M1: sem as voltas de quadro, 6/6 caem; sem a pré-condição **e** sem as voltas, 6/6 caem. Ou seja, aqui a pré-condição não é o que mata M1; o papel dela é matar M4 e M5 (gatilho morto não pode passar à toa) e dar margem em máquina lenta. Fica.
- **Sonda da reescrita (2) no navegador** (`pr`, `probe-po-b108.spec.ts`, fora da árvore): duas páginas do mesmo contexto; A cadastra "Rex E2E" e salva 8 exames (revisões 1 a 9, conferidas no `localStorage`); B cadastra "Pet Sonda" (revisão 10); A volta à lista e vê "Pet Sonda". **Sem engolir eventos `storage`.** Código de hoje: aviso visível **3 de 3**. Reescrita (2): aviso **0 de 3**.
- Não refeito: M2 e M3 (marcador de último gatilho), V1 (sem recarregar) e a sonda do `@sm` com eventos engolidos. Limites: `next dev`, só Chromium, máquina de 4 CPUs compartilhada.

### Decisões

- **D1 — aceita: só `focus` e `visibilitychange`.** Motivo: é o que a linha pede e o que acontece de verdade ao voltar para a aba; um evento `storage` sem gravação de outra aba não ocorre no navegador (só sintético). Sem B-111. **M18** (o `focus` relê como `'local'`, então o aviso verdadeiro nunca viria só pelo `focus`) sobrevive aos blocos `REL-FIX-047` e `REL-FIX-057`: é falta de teste do aviso **verdadeiro** pelo `focus`, fora da B-108 (que trata de aviso falso e da consulta de token). O `@qa` registra no gate como observação de severidade baixa; sem linha nova agora.
- **D2 — aceita: bloco novo no fim do arquivo, depois do `REL-FIX-052`.** Motivo: a linha pede "testes anteriores verdes sem edição". Inserir dentro do `describe` da B-50 não removeria linhas, mas mudaria o bloco `REL-FIX-047` (15 casos no gate, no plano e no CI do PR #117) e misturaria a auditoria da B-50 com a da B-108; os auxiliares usados (`fireTrigger`, `OTHER_TAB_NOTICE`, `collectPageErrors`, `openFreeLab`) são do módulo e não exigem o `describe`. O gate da `REL-FIX-047` sugeria "no bloco `REL-FIX-047`": desvio aceito por esta decisão, e o texto do plano passa a dizer "bloco novo no fim". O AC5 (`git diff -U0`: 0 linhas removidas, só acréscimo no fim) prende a decisão.
- **D3 — aceita: pré-condição pelo contador de `digest`.** Motivo: M4 e M5 só morrem por ela (medido). Limite aceito: a asserção negativa vale no instante depois da releitura e de duas voltas de quadro; um aviso atrasado por relógio (M17, M1 com `setTimeout` de 600 ms) sobrevive 6/6. Matar M17 exigiria esperar um tempo fixo, que o AC8 proíbe; o produto de hoje mostra o aviso na mesma aplicação da releitura. O `@qa` registra M17, sem exigir mudança.
- **D4 — aceita: caso unitário novo no fim do arquivo de abas,** sem mexer em `AC5` nem `AC6 (iv)`. Motivo: mata M6, M7, M12 e M13, que nada mais mata.
- **D5 — fazer os dois testes; corrigir a ressalva; prioridade baixa mantida.** A sonda do `@po` mostra que a reescrita (2) esconde o aviso verdadeiro num uso comum: a aba A gravou as revisões 1 a 9 e a aba B grava **uma** vez (revisão 10), sem aba suspensa e sem eventos engolidos (3 de 3; código de hoje 3 de 3 com aviso). Com a reescrita, qualquer gravação de outra aba cuja revisão comece com os dígitos de uma revisão própria (1 a 9 → 10 a 99; 10 a 19 → 100 a 199; até o limite de 64) some se for a primeira aplicada depois. Logo o TEST-RF47-02 não é só contrato da função: protege um aviso visível. O caso unitário do desenho (A grava 1, B grava 2 a 10) já mata a reescrita; não é preciso E2E novo nem trocar o roteiro. A prioridade fica baixa porque o código de hoje está certo.
- **D6 — aceita: 0,1 d.** Motivo: os dois testes e as medições existem; falta o `@dev` aplicar e repetir e o `@qa` atacar. Nada foi acrescentado ao trabalho do `@dev` além de rodar M12 a M18 (minutos).
- **Contagem:** AC7 e Risco 6 passam a 2197 → 2198 (`main` `aa03d5a`); vale "base do dia + 1" se o `main` andar.
- **File List:** confirmada (dois arquivos de teste e a story); `docs/plano-conclusao-2026-12.md` só pelo orquestrador.
- **Linha nova:** nenhuma (B-111 não usada).

## Texto proposto para o plano

Substituir a linha **B-108** (`docs/plano-conclusao-2026-12.md:159`) inteira (texto do `@po`, substitui o do `@sm`; 6 colunas, 7 barras):

> | B-108 | **Story `REL-FIX-057` validada em 2026-12-08 (Ready, GO 9/10 do `@po`).** Planilha pública, testes do aviso "Dados atualizados em outra aba" (`web/tests/e2e/tools-functional.spec.ts`, bloco novo `REL-FIX-057` no fim do arquivo, sem editar o bloco `REL-FIX-047`, e `web/tests/unit/lab-free-cache-entre-abas.test.ts`, caso novo no fim), achados TEST-RF47-01 e TEST-RF47-02 (low) do gate da `REL-FIX-047`. (1) Nenhum teste afirma que voltar para a aba sem nenhuma gravação não mostra o aviso: tirar a comparação `appliedStorageTokenRef.current !== snapshot.storageToken` de `FreeLabApp.tsx` faz o aviso falso aparecer a cada `focus` ou `visibilitychange` depois de recarregar. (2) Uma consulta de token próprio por prefixo (`startsWith`) esconde o aviso verdadeiro quando outra aba grava uma revisão que começa com os dígitos de uma revisão própria; no navegador basta a aba A ter gravado as revisões 1 a 9 e a aba B gravar uma vez (revisão 10), sem eventos perdidos (`@po`: aviso 0 de 3 com a reescrita, 3 de 3 no código de hoje). O código de hoje está certo nos dois pontos. **Medido em cópia do `main` `aa03d5a` (Chromium 1243, `next dev`):** as duas reescritas passam `lint`, `typecheck`, `npm test` 2197/2197 ("Piso de cobertura: OK.") e o bloco `REL-FIX-047` 15/15; com os dois casos novos, código de hoje `npm test` 2198/2198, E2E 20/20 com 1 e com 2 workers (`--repeat-each=10`) e blocos `REL-FIX-015`, `047`, `052` e `057` juntos 64/64; a reescrita (1) derruba o E2E 6/6 e a (2) derruba só o caso unitário novo. Acrescentar um caso E2E (cadastrar, **recarregar**, `focus` e `visibilitychange` sem gravação, contagem 0 do aviso, com a pré-condição de que a releitura do gatilho terminou) e um unitário (A grava a revisão 1, B grava até a 10, a 10 não é própria em A); o recarregamento e a revisão 10 são necessários (sem eles, as reescritas sobrevivem). Limites registrados para o gate: aviso atrasado por relógio sobrevive à asserção negativa (sem espera fixa, decisão do `@po`); aviso verdadeiro só pelo `focus` sem teste (fora desta linha). Só teste, nenhum arquivo de `web/src`. Baixa prioridade | `@dev` `@qa` | B-50 | 0,1 d | Os dois casos novos verdes (E2E 20/20 em `--repeat-each=10` com 1 e 2 workers; unitário no arquivo de abas); as duas reescritas caem (e `includes`, o aviso só no `focus` e só no `visibilitychange`, o gatilho morto pela pré-condição, o último caractere ignorado e o prefixo de um caractere); testes anteriores verdes sem edição (0 linhas removidas); `lint`, `typecheck` e `test` verdes (base + 1) |

Linha nova: **nenhuma** (B-111 não usada).

## Checklist do `@sm` (`story-draft-checklist.md`, 2026-12-08)

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo em linguagem simples, relação com B-50/B-108, dependência (B-50 mesclada), valor. |
| 2. Orientação técnica | PASS | Arquivos e linhas (`FreeLabApp.tsx:71-73`, `storage.ts:431-445`), auxiliares reaproveitados e novos, código dos dois casos. Sem variável de ambiente nova; `SM_CHROME` é só da cópia do `@sm`. |
| 3. Referências | PASS | Gate, plano e story de origem por caminho e linha; o que importa do gate está resumido no texto, não só referenciado. |
| 4. Autocontida | PASS | A regra (a) e a regra (b), por que recarregar e por que a revisão 10, e o equivalente `endsWith` estão explicados; bordas e variantes inválidas tratadas. |
| 5. Testes | PASS | ACs 1 a 10, tabela de mutantes, tarefas em ordem TDD (vermelho contra mutantes), estabilidade e CI. |
| 6. CodeRabbit | N/A | A CLI só existe no WSL do dono; as stories vizinhas (`REL-FIX-047`, `REL-FIX-052`) não têm a seção. Story só de teste. |

Pendências do `@sm`: nenhuma bloqueante. Decisões D1 a D6 são do `@po`.

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-057-testes-do-aviso-de-outra-aba-travam-a-comparacao-de-token-e-a-revisao-10.yml`. Revisado `2480715..1c63132` (branch `local/b108`, sobre o `main` `490e3af`) em cópias `git archive` fora da árvore (rascunho `qa-b108/`, não versionado; uma cópia por laço, apagadas no fim); o worktree não recebeu mutação.

- **Escopo:** `git diff 2480715..HEAD` só com os dois arquivos de teste e esta story; `web/src`, `.github`, `supabase`, `.aiox-core` e `coverage-floor.json` sem diff; 0 linhas removidas nos testes (um hunk no fim de cada arquivo); bloco E2E fora do `describe` da B-50 (D2, profundidade de chaves 0); 0 caractere invisível ou emoji; nenhum `only`, `skip`, `fixme`, `waitForTimeout`, `timeout` ou `console.` novo.
- **Reescritas:** (1) derruba os dois casos E2E 20/20 (contagem depois do gatilho, `Received: 1`) e passa `lint`, `typecheck` e `npm test` 2200/2200 (o unitário não a vê); sem os testes novos, o bloco `REL-FIX-047` passa 15/15. (2) passa `lint` e `typecheck` e derruba só o caso unitário novo (`npm test` 2199/2200).
- **Mutantes da story:** M1 a M18 refeitos, como a tabela: 14 mortos (M4 e M5 pela pré-condição; M8, M10, M14 e M16 pelos testes de hoje), M11 e M15 equivalentes, M17 e M18 vivos (aceitos, D3 e D1). V1 e V2 sobrevivem, o que confirma o recarregamento e a revisão 10.
- **Mutantes próprios (11):** 6 mortos (revisão como prefixo de texto, revisão comparada como texto, `visibilitychange` só com `document.hidden`, regra (a) só pelo documento, aviso em `setTimeout` de 0 e de 50 ms); 1 equivalente (`localeCompare(...) !== 0`); 1 vivo aceito por D1 (regra (a) some só no `storage`); **3 vivos com `lint`, `typecheck`, `npm test` 2200/2200 e `tools-functional` mais o smoke das duas abas 58/58 verdes**: TEST-RF57-01 (regra (a) por ordem de texto esconde o aviso verdadeiro de 9 para 10; sonda 0 de 3 contra 3 de 3), TEST-RF57-02 (limpar o token aplicado depois de cadastrar paciente esconde o aviso verdadeiro; 0 de 3 contra 3 de 3) e TEST-RF57-03 (regra (a) some a partir do segundo `focus`; com dois disparos no caso ele cai 3 de 3 e o código de hoje passa 6 de 6). Todos low, fora dos ACs ou artificiais; linha nova **B-111** proposta (só teste), com o M18.
- **Estabilidade (Chromium 1243, `next dev`, `--retries=0`):** bloco `REL-FIX-057` 20/20 com 1 worker e 20/20 com 2 workers (`--repeat-each=10`); blocos `015`, `047`, `052` e `057` juntos 64/64 (`--repeat-each=2`); `tools-functional.spec.ts` inteiro 55/55.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2200/2200 (base 2199 medida + 1; desvio de contagem do AC7 aceito, DOC-RF57-01 info), `src/lib/**` 95,05 / 94,40 / 94,87, `src/app/api/**` 93,95 / 91,94 / 95,12, "Piso de cobertura: OK.", `check:migrations` PASS.
- **Condição:** COND-RF57-01 (CI do PR verde na cabeça mesclada, "E2E Public" com os 2 casos novos, sem repetição). Propostas no gate: linha B-108 implementada, linha nova B-111 e o bloco `closure_rel_fix_057` para o gate da `REL-FIX-047` (fecha TEST-RF47-01 e TEST-RF47-02; restam M17 e M18).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada (Draft) a partir da linha B-108: as duas reescritas reproduzidas por execução (passam `lint`, `typecheck`, `npm test` e o bloco `REL-FIX-047`), dois casos novos escritos e medidos em cópia (E2E 20/20 verde no código de hoje e 0/20 sob a reescrita (1); unitário 31/31 e 30/31 sob a reescrita (2)), mutantes próprios (P1 a P4, `includes`, contador, documento, `endsWith` equivalente) e variantes inválidas (sem recarregar; B só até a 9), sonda no navegador da reescrita (2) com a ressalva de exposição, ACs, tarefas, riscos e decisões D1 a D6. | `@sm` (River) |
| 2026-12-08 | 0.2 | Validada pelo `@po` (GO 9/10, Ready): decisões D1 a D6; conferência por execução sobre o `main` `aa03d5a` (as duas reescritas passam hoje; com os testes novos, código de hoje verde, `npm test` 2198/2198, E2E 20/20 com 1 e 2 workers, M1 cai no E2E e M6 no unitário); ressalva da reescrita (2) corrigida por sonda (A grava 1 a 9, B grava a 10: aviso escondido 3 de 3); mutantes M12 a M18 do `@po` acrescentados; contagem 2197 → 2198 no AC7 e no Risco 6; texto proposto para o plano reescrito. | `@po` (Pax) |
| 2026-12-08 | 0.3 | Implementada pelo `@dev` sobre o `main` `490e3af` (commit `b5911e2`): bloco E2E `REL-FIX-057` e caso unitário no fim dos dois arquivos; código de hoje verde (E2E 20/20 com 1 e 2 workers, blocos 015/047/052/057 64/64, arquivo de abas 31/31); M1 derruba o E2E 20/20 e M6/M7 só o caso unitário novo; M2 a M16 como na tabela, M11 e M15 equivalentes, M17 e M18 sobreviventes aceitos; V1 e V2 sobrevivem; gate local `npm test` 2200/2200 (base 2199 + 1), "Piso de cobertura: OK.". Status: Ready for Review. | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #122 mesclado (`e93a42b`); CI do PR: run `48092902196` (`pull_request`, cabeça `754316a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2200 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 215 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48094738654` (`push`, `e93a42b`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2200 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8382923359`, 2026-12-08 15:32 UTC) e em Preview. Plano atualizado (B-108 Concluída; linha B-111 aberta pelo gate); anotação de fechamento no gate da REL-FIX-047. Status: Done | orquestrador (@devops) |
