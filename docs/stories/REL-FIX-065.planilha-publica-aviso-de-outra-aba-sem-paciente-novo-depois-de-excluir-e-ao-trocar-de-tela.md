# REL-FIX-065 — Planilha pública: testes do aviso verdadeiro "Dados atualizados em outra aba" para gravação sem paciente novo, depois de excluir na lista e ao trocar de tela

**Status:** Done (2026-12-09; mesclada pelo PR #136, merge `a2d3ae5`; gate do `@qa` PASS; CI do PR: run `48385477046` (`pull_request`, cabeça `f7b8465`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2264 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped (221 mais os 3 casos novos, todos na primeira tentativa); "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-09
**Origem:** item **B-113** de `docs/plano-conclusao-2026-12.md:163` (achados **TEST-RF59-01**, **TEST-RF59-02** e **TEST-RF59-03**, low, do gate `docs/qa/gates/REL-FIX-059-aviso-verdadeiro-de-outra-aba-e-segundo-retorno-a-aba.yml`).
**Executor:** `@dev` (os três casos) e `@qa` (mutantes próprios, gate) · **Estimativa:** **0,1 d** (a da linha B-113; os três roteiros já foram escritos e medidos em cópia pelo `@sm`, ver "Reprodução por execução").
**Dependência:** B-111 (`REL-FIX-059`, **Done**, PR #124, `d7c7290`): o bloco `REL-FIX-059` e os auxiliares `storedRevision`, `declineAnalyticsConsent` e `expectOtherTabNotice` já estão no `main`. Árvore do levantamento: `main` em `b80bd70`, worktree `/home/user/wt/b113`, branch `local/b113`.
**Numeração:** `REL-FIX-065` indicada pelo orquestrador. Linha nova no plano: **nenhuma**.
**Sem banco, sem migration, sem rota, sem dado novo, sem texto novo na tela.** O código de hoje está certo nos três pontos; falta teste que o prove. Dados fictícios ("Rex E2E", "Pet Sonda"); sem PII.

## Problema

### Em linguagem simples (para o dono)

Com a planilha pública aberta em duas abas, quando uma aba grava, a outra mostra "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." As stories anteriores (`REL-FIX-047`, `057`, `059`) prenderam por teste o aviso falso e quatro casos do aviso verdadeiro, mas todos os casos de aviso verdadeiro de hoje têm a outra aba **cadastrando um paciente**. O gate da `REL-FIX-059` achou três maneiras de quebrar o aviso verdadeiro que passam em todos os testes:

1. A outra aba grava **só um exame** (ou edita, ou exclui): ninguém cadastrou paciente, e uma regra "só avisa se há mais pacientes" esconderia o aviso (TEST-RF59-01).
2. A aba **exclui um paciente na lista** e, depois, a outra aba grava: se a planilha esquecesse o que já tinha lido ao fim dessa releitura, o aviso da gravação seguinte sumiria (TEST-RF59-02).
3. O aviso **fica na tela** quando a pessoa volta para a lista ou abre um paciente. Hoje é assim (D5 da `REL-FIX-047`: "uma vez mostrado, o aviso fica até recarregar"); se alguém o apagar ao trocar de tela, o aviso verdadeiro some no primeiro clique e nenhum teste percebe (TEST-RF59-03).

Esta story só acrescenta os três casos que prendem esses pontos. Nada do produto muda.

### No código (conferido em `b80bd70`)

Arquivo: `web/src/components/ferramentas/lab-free/FreeLabApp.tsx`.

- `:60` `appliedStorageTokenRef` guarda o token da última leitura aplicada.
- `:71-74` regra do aviso: `changedSinceLastRead = appliedStorageTokenRef.current !== '' && appliedStorageTokenRef.current !== snapshot.storageToken && !isOwnFreeLabWriteToken(snapshot.storageToken)`; depois `appliedStorageTokenRef.current = snapshot.storageToken`.
- `:94-101` o aviso sai quando `source === 'remote' && changedSinceLastRead`, com a hora da releitura.
- `:56` `syncNotice` só é escrito dentro de `readAndApplySnapshot`; **nenhum** `setSyncNotice('')` em lugar algum (por isso o aviso fica até recarregar).
- `:161` `handleSelectPatient` e `:179` `handleBack` (a troca de tela) não mexem em `syncNotice`.
- `:233` `FreePatientList` recebe `onRefresh={refreshPatients}`; em `FreePatientList.tsx:84-89` `handleDelete` chama `deletePatient` e depois `onRefresh()` (releitura `'local'` que grava o token aplicado).
- Casos de aviso verdadeiro de hoje em `web/tests/e2e/tools-functional.spec.ts`: bloco `REL-FIX-047` AC4 e bloco `REL-FIX-059` AC1, AC2 e AC4. Em todos, a gravação da outra aba é **cadastrar paciente**.

## Reprodução por execução (2026-12-09)

Cópia `git archive HEAD` (`b80bd70`) em `/tmp/claude-0/s/745113839148/scratchpad/b113-sm/` (rascunho não versionado, apagado ao fim); `web/node_modules` por link simbólico; Chromium 1243 do Playwright por variável de ambiente numa cópia do `playwright.config.ts`; `next dev --webpack` (o Turbopack não resolve `node_modules` por link fora da raiz; só da cópia); `--project=chromium --trace off --retries=0 --workers=2`. **Worktree sem alteração** (`git status` limpo antes do commit da story).

**Código de hoje, os três casos do desenho abaixo anexados ao fim do arquivo:** `--repeat-each=3`: **9/9 verdes** (1,3 min com 2 workers, cerca de 8 s por caso).

**Mutantes (uma reescrita por vez em `FreeLabApp.tsx` da cópia; `tsc --noEmit` exit 0 em todos):**

| Mutante | Execuções | Resultado |
|---|---|---|
| Q1 | `--repeat-each=3` (9) | só AC1 cai, 3/3, em `expectOtherTabNotice` (`Expected: visible`, `element(s) not found`); AC2 e AC3 verdes (6/6) |
| Q6 | `--repeat-each=2` (6) | só AC2 cai, 2/2, mesma mensagem; AC1 e AC3 verdes (4/4) |
| Q5 | `--repeat-each=2` (6) | só AC3 cai, 2/2, mesma mensagem; AC1 e AC2 verdes (4/4) |
| Q5a | `--repeat-each=2` (6) | só AC3 cai, 2/2 |
| Q5b | `--repeat-each=2` (6) | só AC3 cai, 2/2 |

Nota de medição: a **primeira** rodada do Q1 (`--repeat-each=2`, logo depois de editar o arquivo com o servidor de desenvolvimento ligado) teve 4 falhas, uma delas em AC2 e outra em AC3, além das duas do AC1; a repetição com `--repeat-each=3` deu só AC1, 3/3. A causa da diferença **não foi investigada** (suspeita: recompilação a quente logo depois da edição). O `@dev` e o `@qa` devem rodar cada mutante em cópia limpa e esperar o servidor compilar antes de contar.

**Não medido pelo `@sm`:** `lint`, `typecheck` e `npm test` das reescritas (o gate da `REL-FIX-059` mediu: passam; medição do `@qa` em `b34ddc3`). O `@dev` refaz a régua. `tsc --noEmit` do projeto inteiro passou nas cinco cópias mutadas.

## Valor

Fecha as três brechas conhecidas do aviso verdadeiro: nenhum teste mais permite esconder o aviso quando a outra aba só grava exame, depois de A excluir na lista, nem apagá-lo ao trocar de tela, sem alterar produto.

## Desenho (proposta do `@sm`)

Um `describe` novo, `REL-FIX-065`, **no fim** de `web/tests/e2e/tools-functional.spec.ts`, com **três** casos. Reaproveita os auxiliares que já existem no arquivo (`openFreeLab`, `fillSondaPatient`, `fillUreiaExam`, `storedRevision`, `declineAnalyticsConsent`, `expectOtherTabNotice`, `expectNoOtherTabNotice`, `collectPageErrors`) e `createFreePatient` (já importado); **nenhum auxiliar novo, nenhuma linha de `import` alterada**. Cada caso usa o `context` próprio do Playwright; as duas abas do caso compartilham o `localStorage` de propósito.

Por que cada roteiro é assim:

- **AC1:** A cadastra e **volta à lista** (token de A é o do cadastro, revisão 1); B abre a página, abre o paciente e grava **só um exame** (revisão 2, pré-condição). A lista de A tem 1 paciente antes e depois, então Q1 esconde o aviso.
- **AC2:** A cadastra, volta, **exclui o paciente na lista** (a releitura que segue a exclusão é a que Q6 estraga; revisão 2, pré-condição) e fica com a lista vazia; só depois B abre a página e cadastra (revisão 3, pré-condição). Se B abrisse antes, a ordem dos eventos seria outra.
- **AC3:** A cadastra e volta; B cadastra (revisão 2); A mostra o aviso; A **abre paciente** e o aviso continua; A **volta para pacientes** e o aviso continua. Os dois cliques ficam no mesmo caso porque Q5a (só `handleBack`) e Q5b (só `handleSelectPatient`) precisam morrer, e o aviso só aparece uma vez por carga.

Texto do bloco (medido em cópia; **o `@dev` pode ajustar**, desde que cumpra os ACs e mate os mutantes):

```ts
// ---------------------------------------------------------------------------
// REL-FIX-065 (B-113, TEST-RF59-01 a 03): o aviso VERDADEIRO "Dados atualizados em outra aba" em
// três situações que o bloco `REL-FIX-059` não cobre: (1) a outra aba grava só um exame (sem
// paciente novo); (2) A exclui um paciente na lista e a outra aba cadastra; (3) o aviso fica ao
// trocar de tela (D5 da `REL-FIX-047`: uma vez mostrado, fica até recarregar). Dados fictícios.
// ---------------------------------------------------------------------------

test.describe('REL-FIX-065 aviso verdadeiro de outra aba sem paciente novo, depois de excluir e ao trocar de tela', () => {
  test('AC1: B grava só um exame (sem paciente novo); A, na lista, mostra o aviso', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    expect(await storedRevision(pageA), 'pré-condição: A gravou a revisão 1').toBe(1)
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    await pageB.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true }).click()
    await expect(pageB.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
    const dialog = await fillUreiaExam(pageB)
    await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
    await expect(dialog).toBeHidden()
    await expect(pageB.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 2 (só um exame)').toBe(2)

    await expectOtherTabNotice(pageA)
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  test('AC2: A exclui um paciente na lista e B cadastra; A mostra o aviso', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await pageA.getByRole('button', { name: 'Excluir paciente Rex E2E', exact: true }).click()
    const confirm = pageA.getByRole('dialog')
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'Excluir', exact: true }).click()
    await expect(confirm).toBeHidden()
    await expect(pageA.getByRole('button', { name: /Cadastrar Primeiro Paciente/i })).toBeVisible()
    expect(await storedRevision(pageA), 'pré-condição: A gravou a revisão 2 (exclusão)').toBe(2)
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    const dialog = await fillSondaPatient(pageB)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(dialog).toBeHidden()
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 3').toBe(3)

    await expectOtherTabNotice(pageA)
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  test('AC3: o aviso verdadeiro continua na tela ao voltar para a lista e ao abrir paciente', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    const dialog = await fillSondaPatient(pageB)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(dialog).toBeHidden()
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 2').toBe(2)

    await expectOtherTabNotice(pageA)
    await pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true }).click()
    await expect(pageA.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
    await expectOtherTabNotice(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expectOtherTabNotice(pageA)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })
})
```

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Todos em **cópia `git archive`**, nunca no worktree; um por vez, só em `FreeLabApp.tsx`.

| # | Mutação | Deve morrer em |
|---|---|---|
| Q1 (TEST-RF59-01) | `const patientCountRef = useRef(0)`; regra do aviso ganha `&& snapshot.patients.length > patientCountRef.current` e, junto do `appliedStorageTokenRef.current = snapshot.storageToken`, `patientCountRef.current = snapshot.patients.length` | **só** AC1 (medido: 3/3) |
| Q6 (TEST-RF59-02) | em `<FreePatientList>`, `onRefresh={async () => { const applied = await refreshPatients(); appliedStorageTokenRef.current = ''; return applied }}` | **só** AC2 (medido: 2/2) |
| Q5 (TEST-RF59-03) | `setSyncNotice('')` em `handleBack` **e** em `handleSelectPatient` | **só** AC3 (medido: 2/2) |
| Q5a | só em `handleBack` | AC3 (medido: 2/2) |
| Q5b | só em `handleSelectPatient` | AC3 (medido: 2/2) |

Os três primeiros são as três reescritas da linha B-113 (Q1, Q6 e Q5 do gate da `REL-FIX-059`). Q5a e Q5b são do `@sm`: provam que o AC3 confere os dois cliques. Meta: cada um cai **em todas as repetições** (`--repeat-each=3` ou mais, `--retries=0`), só no caso da tabela, com a mensagem do roteiro.

**Variantes que NÃO podem ser o desenho final:** (V1) AC1 com B cadastrando um paciente (é o caso que já existe, deixa Q1 vivo); (V2) AC2 com B abrindo a página antes de A excluir (não medida; a ordem dos eventos muda); (V3) AC3 que confere o aviso e depois só o paciente na lista, sem reconferir o aviso (deixa Q5 vivo; é o que os casos de hoje fazem). V2 não foi medida: é raciocínio do `@sm`, não execução.

## Critérios de Aceitação

1. **AC1 (E2E; TEST-RF59-01).** Em `tools-functional.spec.ts`, bloco novo `REL-FIX-065` no fim do arquivo: A cadastra e volta à lista (pré-condição: revisão 1, sem aviso); B abre o paciente e grava **só um exame** (pré-condição: revisão 2); A mostra "Dados atualizados em outra aba. Esta tela foi recarregada às HH:MM." com o paciente na lista; B não mostra aviso.
2. **AC2 (E2E; TEST-RF59-02).** A cadastra, volta e **exclui o paciente na lista** (pré-condição: revisão 2, lista vazia, sem aviso); depois B cadastra (pré-condição: revisão 3); A mostra o aviso verdadeiro e o paciente de B na lista; B não mostra aviso.
3. **AC3 (E2E; TEST-RF59-03, D5 da `REL-FIX-047`).** Com o aviso verdadeiro visível em A (B cadastrou, revisão 2), A abre um paciente e o aviso **continua**; A volta para a lista e o aviso **continua**. Se o `@po` revogar a D5 da `REL-FIX-047` **por escrito**, o AC3 sai e Q5, Q5a e Q5b deixam de ser meta.
4. **AC4 (código de hoje verde e estável; D4 do `@po`).** Os três casos passam no código de hoje, sempre com `--project=chromium --retries=0 --trace off`:
   - (a) **modo do CI** ("E2E Public": build de produção, `--workers=1`): `next build` + `PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, bloco novo com `--repeat-each=10 --workers=1`: **30/30**;
   - (b) `next dev`, bloco novo com `--repeat-each=10 --workers=2`: **30/30**;
   - (c) `-g "REL-FIX-0(15|47|52|57|59|65)"` junto (`--repeat-each=2`, 2 workers) verde;
   - (d) `tools-functional.spec.ts` inteiro no modo do CI (build de produção, 1 worker) verde, com o tempo total registrado e comparado com o mesmo arquivo sem o bloco (`--grep-invert "REL-FIX-065"`, mesma cópia, em seguida);
   - (e) smoke das duas abas (`cross-browser-smoke.spec.ts`, projeto `chromium-tablet-smoke`) verde.
   **Tolerância zero:** qualquer falha no código de hoje, em qualquer rodada, para a entrega: o `@dev` investiga e registra (causa, rodada, mensagem); não vale repetir até ficar verde. Se o Turbopack não subir na cópia (`node_modules` por link), usar `--webpack` **só na cópia** e registrar no Dev Agent Record. O tempo de cada caso fica registrado; acima de 15 s em (a), aplicar `test.slow()` no caso e registrar (Risco 1).
5. **AC5 (as reescritas caem).** Em cópia, um por vez: Q1 derruba só o AC1; Q6 só o AC2; Q5, Q5a e Q5b só o AC3. Tudo em todas as repetições (`--repeat-each=3 --retries=0`), com a mensagem do roteiro (aviso verdadeiro "element(s) not found"). **Protocolo de medição (D5 do `@po`):** o servidor sobe **depois** da edição do mutante (`next build` + produção, ou `next dev` iniciado do zero); nunca editar `FreeLabApp.tsx` com o servidor ligado e contar a rodada. Falha fora do caso da tabela: refazer com servidor novo; se repetir, é achado e vai para o Dev Agent Record com a mensagem; se não repetir, registrar as duas rodadas. `lint`, `typecheck` e `npm test` verdes **antes** dos casos (a régua: as reescritas passam tudo hoje, segundo o gate da `REL-FIX-059`; o `@dev` refaz).
6. **AC6 (testes anteriores intactos).** `git diff -U0` de `tools-functional.spec.ts`: **0 linhas removidas**, só acréscimo no fim; os blocos `REL-FIX-047`, `057` e `059` (e os demais) passam sem edição; nenhum arquivo de teste unitário muda.
7. **AC7 (gate).** `lint`, `typecheck` e `npm test` verdes na raiz; `npm test` com a **mesma contagem da base do dia** (a story não acrescenta caso unitário) e "Piso de cobertura: OK.".
8. **AC8 (só teste).** `git diff --stat` do PR: só `web/tests/e2e/tools-functional.spec.ts` e esta story (e a linha do plano, pelo orquestrador); **nenhum** arquivo de `web/src`, de `supabase/`, de `.aiox-core/` nem o `playwright.config.ts`; `executablePath` do Chromium nunca num arquivo commitado.
9. **AC9 (CI).** CI do PR verde na cabeça mesclada, com os três casos novos em "E2E Public" e **0 flaky** no resumo do job (`e2e-report-summary.mjs`, coluna flaky; o CI usa `retries: 2`, então um caso que só passa na segunda tentativa deixa o job verde e é **achado**, não ruído).

## Tarefas (TDD; o "vermelho" é contra mutantes, porque o código de hoje já está certo)

- [x] T1 (verde de partida). Escrever o bloco `REL-FIX-065` (AC1 a AC3) e rodá-lo contra o código de hoje: verde (`--repeat-each=3` primeiro). Registrar. **Feito direto com `--repeat-each=10` no build de produção (AC4 (a), 30/30).**
- [x] T2 (régua). Em cópia, aplicar Q1, Q6 e Q5 um por vez e confirmar `lint`, `typecheck` e `npm test` verdes **sem** os casos novos (a premissa do achado).
- [x] T3 (vermelho). Com os casos novos, Q1, Q6, Q5, Q5a e Q5b (`--repeat-each=3 --retries=0`): cada um cai só no caso da tabela, em todas as repetições, com o servidor subido **depois** da edição (protocolo do AC5, D5 do `@po`).
- [x] T4 (estabilidade, AC4 (a) a (c)). Build de produção com 1 worker e `next dev` com 2 workers, `--repeat-each=10 --retries=0` cada (60 execuções no total); depois `-g "REL-FIX-0(15|47|52|57|59|65)"` junto. Tolerância zero. **Feito; a 1ª rodada de (b) teve 2 falhas (achado DEV-RF65-01, Dev Agent Record).**
- [x] T5 (regressão, AC4 (d) e (e)). `tools-functional.spec.ts` inteiro no modo do CI (com e sem o bloco, tempos), o smoke das duas abas e `git diff -U0` (0 linhas removidas).
- [x] T6 (gate local). `lint`, `typecheck`, `npm test` (mesma contagem), na raiz.
- [x] T7. File List e Dev Agent Record (inclusive o `executablePath` do Chromium só por variável de ambiente numa cópia, nunca em arquivo commitado).
- [ ] T8 (`@qa`). Mutantes próprios (por exemplo: aviso apagado também depois de `storage` posterior, token aplicado limpo depois de excluir exame, aviso só com a lista na tela), gate, CI (AC9).

## Riscos

1. **Tempo.** Cerca de 8 s por caso medido na cópia (carga baixa, 2 workers), dentro do limite de 30 s do arquivo; o AC1 e o AC2 fazem de 3 a 4 gravações pela tela. Se o CI estourar, usar `test.slow()` como no AC1 da `REL-FIX-059` (achado, não ruído).
2. **Asserção positiva, sem espera de relógio.** Os três casos esperam o aviso aparecer (`toBeVisible`, 10 s); não dependem de "esperar que nada aconteça". No AC3 a segunda e a terceira conferências ocorrem depois de um clique que dispara releitura local; Q5, Q5a e Q5b morrem nelas, e um mutante que apague o aviso **com atraso** (por relógio) poderia sobreviver (mesmo limite aceito do M17 da `REL-FIX-057`; D3 da `REL-FIX-059`).
3. **Revisões fixas.** As pré-condições (`storedRevision` 1, 2 e 3) acoplam o teste ao campo `revision` do documento v2 (mesmo acoplamento do bloco `REL-FIX-059`); se mudar, os casos **falham alto**.
4. **D5 da `REL-FIX-047` pode ser revogada.** Se o produto decidir fechar o aviso ao trocar de tela, o AC3 passa a ser o contrário; por isso o AC3 diz como sai.
5. **Firefox e repetição no CI (B-26).** O arquivo `tools-functional.spec.ts` roda só no projeto `chromium`; não mover para o smoke.
6. **Mutação com servidor ligado.** Ver a nota de medição do Q1 (falhas extras na primeira rodada do `@sm`, com `next dev` ligado durante a edição). O `@po` refez o Q1 no build de produção (sem recompilação a quente): só o AC1 caiu, 3/3, e AC2 e AC3 passaram 6/6; a hipótese da recompilação a quente fica reforçada, não provada. Protocolo do AC5 (D5 do `@po`).
7. **Contagem de testes.** `npm test` não muda. Base: **2245** no `main` `b80bd70` (medido pelo `@po` neste worktree, "Piso de cobertura: OK."); 2248 é a contagem com a B-115 mesclada. Vale "base do dia + 0" sobre o `main` em que o `@dev` estiver.

## Fora de escopo

Qualquer arquivo de `web/src` (o código está certo), inclusive extrair a regra de decisão para uma função pura; fechar o aviso sem recarregar ou decidir quando ele some (produto, D5 da `REL-FIX-047`); aviso apagado por relógio (M17 da `REL-FIX-057`); editar ou mover os blocos `REL-FIX-047`, `057` e `059`; caso de edição de exame e de exclusão de exame pela outra aba (o AC1 prende a regra "só paciente novo"; outras gravações são o mesmo caminho de código, **não medidas**); Firefox e WebKit; tornar o smoke obrigatório (B-02).

## Não conferido

- Firefox e WebKit; build de produção (`next dev --webpack` apenas); CI.
- `lint`, `typecheck` e `npm test` das reescritas Q1, Q6 e Q5 (só `tsc --noEmit`); a régua é a do gate da `REL-FIX-059`.
- `--repeat-each=10`, estabilidade com 1 worker e `tools-functional.spec.ts` inteiro: **não rodados** pelo `@sm`; pelo `@po`, só amostra (ver "Decisões do `@po`").
- A causa das falhas extras na primeira rodada do Q1 (hipótese reforçada pelo `@po`, não provada).
- A variante V2 (B abre a página antes de A excluir).

## Invariantes respeitados

Sem migration e sem manifesto; sem service role e sem `NEXT_PUBLIC_*`; sem cron; calculadoras não homologadas continuam contidas; nada em produção e nada contra produção (tudo em `localhost`, cópia local); **sem PII** (dados fictícios "Rex E2E", "Tutor E2E", "Pet Sonda", "Tutor Sonda"); nenhum arquivo de `.aiox-core/` tocado; `executablePath` do Chromium só em `playwright.config.ts` **de cópia** fora da árvore; nenhum arquivo de `web/src`, do plano, de gate ou de teste editado pelo `@sm`.

## File List

Real (`@dev`, 2026-12-09):

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: comentário e o `describe` `REL-FIX-065` com 3 casos; 97 linhas acrescentadas, 0 removidas; nenhum auxiliar novo, nenhum `import` alterado)
- `docs/stories/REL-FIX-065.planilha-publica-aviso-de-outra-aba-sem-paciente-novo-depois-de-excluir-e-ao-trocar-de-tela.md` (esta story)

Prevista (`@sm`):

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: comentário e o `describe` `REL-FIX-065` com 3 casos; cerca de 90 linhas; 0 linhas removidas; nenhum auxiliar novo)
- `docs/stories/REL-FIX-065.planilha-publica-aviso-de-outra-aba-sem-paciente-novo-depois-de-excluir-e-ao-trocar-de-tela.md` (esta story)
- `docs/plano-conclusao-2026-12.md` (linha B-113, pelo orquestrador; **não** editado pelo `@sm`)
- Nenhum arquivo de `web/src`, `web/tests/unit` nem `playwright.config.ts`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1:** três casos, com os dois cliques do AC3 no mesmo caso (proposta), em vez de quatro casos. Motivo: o aviso só aparece uma vez por carga e Q5a e Q5b morrem no mesmo caso.
- **D2:** manter o AC3 (D5 da `REL-FIX-047` vale) em vez de revogar a D5. A linha B-113 já diz que, se o `@po` revogar por escrito, o caso sai; **nenhuma revogação está escrita**.
- **D3:** nenhuma linha nova no plano.

## Decisões do `@po` (2026-12-09; prevalecem sobre o resto da story)

### Checklist de 10 pontos

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título | 1 | Claro e fiel: três situações do aviso verdadeiro, só teste. |
| 2 | Descrição | 1 | Linguagem simples para o dono e código conferido no `main` `b80bd70`: `FreeLabApp.tsx` `:56`, `:60`, `:71-74`, `:94-101`, `:161`, `:179`, `:233`; `FreePatientList.tsx:84-89` (`onRefresh()` em `:89`); nenhum `setSyncNotice('')` no arquivo (só `:56` e `:96`). Auxiliares citados existem em `tools-functional.spec.ts` (`:443`, `:487`, `:492`, `:504`, `:779`, `:1146`, `:1152`, `:1174`) e `createFreePatient` em `a11y-scenarios.ts:76`. |
| 3 | ACs testáveis | 0,5 | AC1 a AC3 objetivos e medidos. AC4 não dizia o modo do CI ("E2E Public" roda build de produção com `--workers=1` e `retries: 2`: `ci.yml`, `playwright.config.ts:41`), AC5 não fixava o protocolo de medição dos mutantes, AC9 não dizia onde ler "sem repetição", e o Risco 7 citava 2248 no `b80bd70` (medido: **2245**). Ajustados (D4, D5, Risco 7). |
| 4 | Escopo | 1 | Só acréscimo no fim de `tools-functional.spec.ts` e a story; nenhum arquivo de `web/src`; fora de escopo explícito. |
| 5 | Dependências | 1 | B-111 (`REL-FIX-059`) mesclada; auxiliares no `main`. |
| 6 | Estimativa | 1 | 0,1 d (a da linha). A régua de estabilidade da D4 acrescenta cerca de 10 min de máquina (medido abaixo: 15 execuções em 2,0 min no build de produção com 1 worker), sem trabalho novo de escrita. |
| 7 | Valor | 1 | Fecha TEST-RF59-01 a 03 sem mudar produto. |
| 8 | Riscos | 1 | Tempo, asserção positiva, acoplamento à revisão, D5 da `REL-FIX-047`, Firefox, mutação com servidor ligado, contagem. |
| 9 | Critério de pronto | 0,5 | Faltava a estabilidade no modo do CI e a tolerância zero; acrescentadas no AC4 (D4). |
| 10 | Alinhamento com o plano | 1 | Cumpre a linha B-113 (três roteiros, bloco novo no fim, sem editar `047`, `057` e `059`, só teste, mesma contagem) e o gate da `REL-FIX-059` (Q1, Q6 e Q5 = TEST-RF59-01, 02 e 03). |

**Nota: 9/10. GO.** Status: Ready.

### Conferência por execução do `@po` (amostra)

Cópia `git archive HEAD` (`d6cdc79`) em `/tmp/claude-0/s/745113839148/scratchpad/b113-po/` (apagada ao fim), `web/node_modules` por link simbólico, o bloco desta story (texto do "Desenho", sem edição) anexado ao fim do arquivo da cópia; Chromium 1243 só por variável de ambiente numa `playwright.config.ts` **da cópia**. Build de produção com `next build --webpack` (só na cópia) e as duas variáveis públicas fictícias do job "Build" do CI; `PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, `--project=chromium --retries=0 --trace off --workers=1` (o modo do "E2E Public"). Máquina de 4 CPUs, carga de 7 a 9.

- **Código de hoje:** bloco `REL-FIX-065`, `--repeat-each=5`: **15/15** (2,0 min, servidor incluído).
- **Q1** (build novo depois da edição), `--repeat-each=3`: **só o AC1 cai, 3/3**, `expect(locator).toBeVisible()`, `Expected: visible`, `element(s) not found`; AC2 e AC3 **6/6 verdes**. As falhas extras da primeira rodada do `@sm` não apareceram sem recompilação a quente.
- **Q5b** (só `setSyncNotice('')` no começo de `handleSelectPatient`; build novo), `--repeat-each=3`: **só o AC3 cai, 3/3**, na segunda conferência do aviso (depois de abrir o paciente); AC1 e AC2 6/6 verdes. Confirma que o caso único da D1 mata o clique de abrir paciente.
- **`npm test`** no worktree (`d6cdc79`): **2245/2245**, "Piso de cobertura: OK.".
- **Não executado pelo `@po`:** Q6, Q5, Q5a; `next dev`; 2 workers; `--repeat-each=10`; blocos juntos; arquivo inteiro; smoke; `lint` e `typecheck`; régua das reescritas sem o bloco (`lint`, `typecheck`, `npm test`); Firefox e WebKit; CI.

### Decisões

- **D1 — aceita: três casos, os dois cliques do AC3 no mesmo caso.** Motivo: o aviso só aparece uma vez por carga; Q5a morre na terceira conferência e Q5b na segunda (Q5b medido pelo `@po` no build de produção, 3/3). Um caso a mais custaria outra montagem completa (cerca de 7 s no CI) sem matar mutante novo.
- **D2 — aceita: o AC3 fica; a D5 da `REL-FIX-047` vale e não é revogada.** Motivo: a D5 (não abrir a B-102) e a linha B-50 ("sem linha nova para o aviso que não some") registram o aviso persistente como comportamento aceito; não há relato, medição de dano nem decisão de produto pedindo que ele suma. Prender por teste o comportamento vigente é o que a linha B-113 pede; se o dono decidir que o aviso some ao trocar de tela, isso vira linha nova com decisão escrita, e o AC3 é trocado na mesma story que mudar o produto.
- **D3 — aceita: nenhuma linha nova no plano.**
- **D4 — estabilidade obrigatória no modo do CI (AC4 reescrito, T4 e T5).** Motivo: o bloco entra no "E2E Public", que roda build de produção com 1 worker e `retries: 2` (um caso instável deixa o job verde e fica escondido); o `@sm` mediu só `next dev` com 2 workers, 9 execuções. Exigido: 30/30 no build de produção com 1 worker e 30/30 em `next dev` com 2 workers (`--repeat-each=10 --retries=0`), arquivo inteiro no modo do CI com tempo comparado, tolerância zero no código de hoje, e AC9 lido como "0 flaky" no resumo do job.
- **D5 — protocolo dos mutantes (AC5, T3).** Motivo: a primeira rodada do Q1 do `@sm` teve falhas fora do caso com o servidor de desenvolvimento ligado durante a edição; no build de produção o `@po` não as viu. Servidor sobe depois da edição; falha fora do caso exige rodada nova com servidor novo e registro.
- **Contagem:** Risco 7 corrigido para 2245 no `b80bd70` (medido); vale "base do dia + 0".
- **Desenho:** aceito como está. Sugestão não obrigatória ao `@dev`: as pré-condições de revisão podem usar `expect.poll` como o AC1 da `REL-FIX-059` (`:1192`); a leitura direta passou em todas as rodadas medidas.
- **File List:** confirmada.

## Texto proposto para o plano

Alterar a linha **B-113** (`docs/plano-conclusao-2026-12.md:163`) **só** no início da coluna "O quê" (o orquestrador edita), prefixando: `**Story `REL-FIX-065` validada em 2026-12-09 (Ready, GO 9/10 do `@po`; os três casos medidos em cópia: código de hoje 9/9 em `next dev` e 15/15 no build de produção com 1 worker; Q1 cai só no AC1, Q6 só no AC2, Q5 só no AC3).**` O restante da linha fica como está. Linha nova: **nenhuma**.

## Checklist do `@sm` (`story-draft-checklist.md`, 2026-12-09)

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Três lacunas em linguagem simples, origem (gate da `REL-FIX-059`), dependência (mesclada), valor. |
| 2. Orientação técnica | PASS | Arquivo e linhas de `FreeLabApp.tsx` e `FreePatientList.tsx`, auxiliares reaproveitados, texto dos três casos. |
| 3. Referências | PASS | Plano, gate, stories vizinhas e blocos de teste por caminho. |
| 4. Autocontida | PASS | Cada roteiro explica por que é assim e quais variantes não servem. |
| 5. Testes | PASS | ACs 1 a 9, tabela de mutantes medida, tarefas em ordem TDD, estabilidade e CI. Itens não medidos listados em "Não conferido". |
| 6. CodeRabbit | N/A | A CLI só existe no WSL do dono; story só de teste, como as vizinhas. |

Pendências do `@sm`: nenhuma bloqueante. D1 a D3 são do `@po`.

## Dev Agent Record (`@dev`, 2026-12-09)

### Implementação

- Bloco `REL-FIX-065` anexado ao fim de `web/tests/e2e/tools-functional.spec.ts` (linhas 1300 a 1396), com o texto do "Desenho" e dois ajustes: (1) as pré-condições de revisão usam `expect.poll` (sugestão do `@po`, como o AC1 da `REL-FIX-059`); (2) o AC3 confere também `expectNoOtherTabNotice(pageA)` antes de B gravar (mesma pré-condição do AC1 e do AC2). Nenhum auxiliar novo, nenhuma linha de `import` alterada, nenhum arquivo de `web/src`.
- IDS: REUSE dos auxiliares do arquivo (`openFreeLab`, `fillSondaPatient`, `fillUreiaExam`, `storedRevision`, `declineAnalyticsConsent`, `expectOtherTabNotice`, `expectNoOtherTabNotice`, `collectPageErrors`) e de `createFreePatient`; CREATE só do `describe` novo (pedido pela story).
- `git diff -U0` de `tools-functional.spec.ts`: um único trecho `@@ -1299,0 +1300,97 @@`; **0 linhas removidas** (AC6).

### Ambiente de medição

- Cópias fora do worktree em `/tmp/claude-0/s/745113839148/scratchpad/b113-dev/` (`git archive HEAD` de `c48aa45` mais o spec do worktree; apagadas ao fim). `web/node_modules` por link simbólico para a instalação do repositório principal.
- Só nas cópias: `playwright.config.ts` com `launchOptions.executablePath` lido de variável de ambiente (o Playwright 1.61.1 espera o Chromium 1228; a máquina tem o 1243 em `/opt/pw-browsers`) e `PLAYWRIGHT_CHANNEL=` vazio; `package.json` com `next dev --webpack`; build com `next build --webpack` e as duas variáveis públicas fictícias do CI. Nada disso está em arquivo commitado (AC8).
- Porta própria 3113 (`PORT`, `PLAYWRIGHT_HOST=127.0.0.1`, `PLAYWRIGHT_REUSE_EXISTING_SERVER=0`): cada rodada sobe servidor novo. Todas as rodadas com `--project=chromium --retries=0 --trace off`.
- Máquina de 4 CPUs, carga de 5 a 9, com E2E de outros agentes rodando em paralelo em outras portas.

### AC4 (código de hoje)

| Rodada | Modo | Resultado | Tempo |
|---|---|---|---|
| (a) bloco, `--repeat-each=10 --workers=1` | build de produção | **30/30** | 3,9 min (236 s com servidor); por caso: AC1 5,9 a 8,2 s, AC2 6,3 a 8,1 s, AC3 6,3 a 10,2 s (nenhum acima de 15 s: sem `test.slow()`) |
| (b) 1ª rodada, bloco, `--repeat-each=10 --workers=2` | `next dev --webpack`, frio | **28/30: 2 falhas** (achado DEV-RF65-01) | 3,6 min |
| (b) 2ª rodada, mesma linha de comando, servidor novo e `.next/dev` apagado | `next dev --webpack`, frio | **30/30** | 3,2 min; primeiros casos 19,8 s (compilação a frio), depois 7,8 a 11,6 s |
| (c) `-g "REL-FIX-0(15\|47\|52\|57\|59\|65)" --repeat-each=2 --workers=2` | `next dev --webpack`, frio | **82/82** | 5,9 min |
| (d) `tools-functional.spec.ts` inteiro, `--workers=1` | build de produção | **64/64** | 3,3 min (197 s com servidor) |
| (d) o mesmo com `--grep-invert "REL-FIX-065"`, em seguida, mesma cópia | build de produção | **61/61** | 3,2 min (195 s); o bloco novo custa cerca de 25 s no CI (7,7 + 7,3 + 9,3 s nesta rodada) |
| (e) `cross-browser-smoke.spec.ts`, `--project=chromium-tablet-smoke --workers=1` | build de produção | **3/3** (inclui "free lab prevents silent loss when two tabs save the same revision") | 11,3 s |

### Achado DEV-RF65-01 (tolerância zero do AC4; registro, não resolvido)

- **Rodada:** AC4 (b), 1ª rodada (`next dev --webpack` recém-subido, 2 workers). **Falharam os dois primeiros casos**, que rodaram em paralelo enquanto o servidor compilava a rota pela primeira vez: `AC2` (`#1`, 30,3 s) e `AC1` (`#2`, 30,4 s). Os 28 seguintes passaram.
- **Mensagem (as duas iguais na forma):** `locator.click: Test timeout of 30000ms exceeded.`, com `element is not stable` repetido; no AC1, em `fillUreiaExam` (`:505`, botão "Adicionar Exame" da aba B); no AC2, em `fillSondaPatient` (`:493`, botão "Novo Paciente" da aba B). Nenhuma falha em asserção do aviso nem em pré-condição de revisão.
- **Evidência:** a captura de tela da aba B mostra o painel parado no meio da animação `animate-fade-up` (opacidade parcial, 0,65 s de duração) no fim dos 30 s: a aba B não produziu quadros por vários segundos. A aba A estava normal.
- **Investigação:**
  1. Controle com blocos existentes: `-g "REL-FIX-059 .*(AC1|AC2)" --repeat-each=2 --workers=2`, `next dev` frio: **4/4**, primeiro AC2 em 17,8 s (contra 7,6 s aquecido).
  2. Mesma linha de comando da rodada que falhou, servidor novo e `.next/dev` apagado (o cache do webpack de desenvolvimento não persiste; o de `.next/cache/webpack` só tem `*-production`): **30/30**; os dois primeiros casos levaram 19,8 s, com `GET /ferramentas/planilha-laboratorial 200 in 9.9s (next.js: 9.6s)` no log do servidor. Na rodada (c), a mesma compilação levou 15,4 s.
  3. No build de produção (modo do CI), nenhuma falha de código de hoje: 30/30 em (a), 64/64 e 61/61 em (d), 3/3 em (e); nas rodadas de mutantes (também em produção) só caíram os casos da tabela.
- **Causa provável (não provada):** compilação a frio do `next dev` (10 a 15 s na primeira requisição) mais carga da máquina (E2E de outro agente em paralelo, carga 7 a 8) consumiu a maior parte do limite de 30 s dos dois primeiros casos, e o renderizador da aba B ficou sem quadros até estourar o limite. O mesmo roteiro de abertura da aba B existe nos blocos `REL-FIX-059` AC2 e AC4. Não reproduzido nas rodadas seguintes; o log do servidor da rodada que falhou não foi capturado (o `DEBUG=pw:webserver` só foi ligado a partir do controle).
- **Leitura para o `@qa`:** pela letra do AC4 (tolerância zero), esta falha **para a entrega** até decisão do `@qa`/`@po`. Não houve "repetir até ficar verde": a 2ª rodada é parte da investigação e está registrada junto. O modo do CI ("E2E Public": build de produção, 1 worker) não falhou em nenhuma rodada. Possível mitigação (não aplicada, fora do pedido da story): `test.slow()` nos três casos só para `next dev`, ou aquecer a rota antes; decisão do `@po`.

### AC5 (mutantes; protocolo da D5)

Uma cópia por mutante, `FreeLabApp.tsx` editado **antes** de `next build --webpack`; cada rodada sobe `next start` novo (produção). Bloco `REL-FIX-065`, `--repeat-each=3 --workers=1 --retries=0`.

| Mutante | Resultado | Onde cai |
|---|---|---|
| Q1 | **só AC1 cai, 3/3**; AC2 e AC3 6/6 verdes | `:1330` (`expectOtherTabNotice(pageA)`), `Expected: visible`, `element(s) not found` |
| Q6 | **só AC2 cai, 3/3**; AC1 e AC3 6/6 | `:1360`, mesma mensagem |
| Q5 | **só AC3 cai, 3/3**; AC1 e AC2 6/6 | `:1388` (2ª conferência, depois de abrir o paciente), mesma mensagem |
| Q5a (só `handleBack`) | **só AC3 cai, 3/3**; AC1 e AC2 6/6 | `:1392` (3ª conferência, depois de voltar para a lista) |
| Q5b (só `handleSelectPatient`) | **só AC3 cai, 3/3**; AC1 e AC2 6/6 | `:1388` (2ª conferência) |

Nenhuma falha fora do caso da tabela. Régua (T2): nas cópias Q1, Q6 e Q5, `eslint src/ scripts/ tests/` exit 0, `tsc --noEmit` exit 0 e `npm test` **2245/2245**, "Piso de cobertura: OK." (as reescritas passam tudo sem os casos E2E).

### Gate local (AC7, da raiz do worktree, com o bloco novo)

- `npm run lint`: exit 0.
- `npm run typecheck`: exit 0.
- `npm test`: **2245/2245**, 0 falhas, "Piso de cobertura: OK." (igual à base `b80bd70`; nenhum caso unitário novo).

### Não executado

- CI do PR e resumo "0 flaky" (AC9): depende do PR (`@devops`).
- Firefox e WebKit (fora de escopo).
- CodeRabbit: a CLI só existe no WSL do dono; não disponível aqui.
- Turbopack nas cópias (não sobe com `node_modules` por link simbólico); usado `--webpack` só nas cópias. O CI usa `npm run build` (Turbopack), não medido aqui.

### Debug Log

- `[AUTO-DECISION]` Chromium da máquina (1243) diferente do esperado pelo Playwright (1228) → `executablePath` por variável de ambiente só no `playwright.config.ts` da cópia (razão: não tocar `playwright.config.ts` commitado, AC8; não rodar `playwright install`, briefing).
- `[AUTO-DECISION]` Falha da 1ª rodada do AC4 (b) → investigar, registrar como DEV-RF65-01 e entregar para o gate com o registro, sem mexer no teste (razão: a falha está em auxiliar existente na abertura da aba B, durante a compilação a frio do `next dev`, e não se repetiu em 3 rodadas de `next dev` frio nem em nenhuma rodada no modo do CI; a decisão de aceitar ou mitigar é do `@qa`/`@po`).

## QA Results

**Gate: PASS** (`@qa`, 2026-12-09). Arquivo: `docs/qa/gates/REL-FIX-065-aviso-de-outra-aba-sem-paciente-novo-depois-de-excluir-e-ao-trocar-de-tela.yml`. Condição aberta: COND-RF65-01 (CI do PR com 0 instáveis no "E2E Public", AC9).

- **Escopo:** `git diff b80bd70..HEAD`: só o spec (um trecho, +97, 0 removidas) e esta story; nada em `web/src`, `supabase/`, `.aiox-core/` nem `playwright.config.ts`; sem `only`/`skip`; `executablePath` fora de arquivo commitado.
- **Gate local (refeito, raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` **2245/2245**, "Piso de cobertura: OK.".
- **Modo do CI (refeito):** build de produção, `-g "REL-FIX-065" --workers=1 --retries=0 --repeat-each=10`: **30/30**, 0 flaky, 4,2 min, carga 7,7 a 5,2; casos de 5,8 a 10,6 s.
- **DEV-RF65-01 (fechado como ambiente):** reproduzido com log do servidor. `next dev` a frio, bloco novo `--repeat-each=10 --workers=2`: 28/30, com a 1ª compilação da rota em 30,1 s e os dois primeiros casos estourando em `page.goto` da aba A (`:488`), antes de qualquer passo do bloco. Pares controlados (a frio, 2 workers, mesma carga, alternados): bloco novo AC1+AC2 contra `REL-FIX-059` AC4 (duas abas, mesma abertura da aba B): **os dois falham em 2 de 3 partidas a frio** e passam a menos de 1 s do limite na 3ª; o bloco antigo deu a mesma mensagem do achado (`element is not stable` no clique de `:493`). No build de produção não há compilação sob demanda, e nenhuma falha apareceu. Risco de repetição no CI atribuível ao bloco novo: baixo (o AC9 confirma).
- **Mutantes (build novo depois da edição, 3/3 cada):** Q1 só AC1 (`:1330`); Q6 só AC2 (`:1360`); Q5a só AC3 (`:1392`). Próprios: Q7 (aviso só com a lista na tela) só AC3 (`:1388`, também morto pelo 059); Q8 (aviso apagado em toda releitura local) só AC3 (`:1392`) e **sobrevive ao arquivo sem o bloco novo (61/61)**.
- **Achado novo:** QA-RF65-01 (low, processo, `@po`): a régua de estabilidade em `next dev` a frio conta a compilação da rota no limite de 30 s; nas próximas stories só de E2E, régua obrigatória no modo do CI e, em `next dev`, aquecer a rota antes de contar.
- **Não executado pelo `@qa`:** AC4 (c), (d) e (e); Q5 e Q5b; régua `lint`/`typecheck`/`npm test` dos mutantes; Turbopack; Firefox e WebKit; CI do PR; CodeRabbit.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Story criada (Draft) a partir da linha B-113: três casos E2E escritos e medidos em cópia (9/9 verdes no código de hoje; Q1 cai só no AC1, Q6 só no AC2, Q5, Q5a e Q5b só no AC3). | `@sm` |
| 2026-12-09 | 0.2 | Validada pelo `@po`: GO 9/10, Status Ready. D1 a D3 aceitas; D4 (AC4 com estabilidade no modo do CI, 1 worker, `--repeat-each=10`, tolerância zero; AC9 "0 flaky"), D5 (protocolo dos mutantes); Risco 7 corrigido para 2245. Amostra executada: código de hoje 15/15, Q1 e Q5b no build de produção. | `@po` |
| 2026-12-09 | 0.3 | Implementada pelo `@dev`: bloco `REL-FIX-065` (AC1 a AC3) no fim de `tools-functional.spec.ts`; AC4 (a) 30/30, (b) 1ª rodada 28/30 (achado DEV-RF65-01, `next dev` frio) e 2ª rodada 30/30, (c) 82/82, (d) 64/64 e 61/61, (e) 3/3; mutantes Q1, Q6, Q5, Q5a e Q5b caem só no caso da tabela, 3/3 cada; `npm test` 2245/2245. Status Ready for Review. | `@dev` |
| 2026-12-09 | 0.4 | Gate do `@qa`: PASS. Modo do CI 30/30 refeito; DEV-RF65-01 fechado como ambiente (`next dev` a frio derruba igual o bloco `REL-FIX-059`); Q1, Q6, Q5a e dois mutantes próprios mortos, 3/3; `npm test` 2245/2245; QA-RF65-01 (low, processo); COND-RF65-01 (CI do PR). | `@qa` |
| 2026-12-09 | 1.0 | PR #136 mesclado (`a2d3ae5`); CI do PR: run `48385477046` (`pull_request`, cabeça `f7b8465`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2264 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped (221 mais os 3 casos novos, todos na primeira tentativa); "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48388280832` (`push`, `a2d3ae5`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2264 testes, "Piso de cobertura: OK.", "E2E Public" 224 passed e 4 skipped; Vercel: deployment de Production `8420722679` success (19:39 UTC) no commit. Plano atualizado (B-113 concluída); Status: Ready for Review → Done | orquestrador (`@devops`) |
