# REL-FIX-065 — Planilha pública: testes do aviso verdadeiro "Dados atualizados em outra aba" para gravação sem paciente novo, depois de excluir na lista e ao trocar de tela

**Status:** Draft (2026-12-09; escrita pelo `@sm`, aguardando o `@po`)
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
4. **AC4 (código de hoje verde).** Os três casos passam no código de hoje: `--repeat-each=10 --retries=0` do bloco novo (30 execuções) verdes com 1 e com 2 workers; `-g "REL-FIX-0(15|47|52|57|59|65)"` junto verde; `tools-functional.spec.ts` inteiro verde (Chromium) e o smoke das duas abas (`cross-browser-smoke.spec.ts`, projeto `chromium-tablet-smoke`) verde.
5. **AC5 (as reescritas caem).** Em cópia, um por vez: Q1 derruba só o AC1; Q6 só o AC2; Q5, Q5a e Q5b só o AC3. Tudo em todas as repetições, com a mensagem do roteiro (aviso verdadeiro "element(s) not found"). `lint`, `typecheck` e `npm test` verdes **antes** dos casos (a régua: as reescritas passam tudo hoje, segundo o gate da `REL-FIX-059`; o `@dev` refaz).
6. **AC6 (testes anteriores intactos).** `git diff -U0` de `tools-functional.spec.ts`: **0 linhas removidas**, só acréscimo no fim; os blocos `REL-FIX-047`, `057` e `059` (e os demais) passam sem edição; nenhum arquivo de teste unitário muda.
7. **AC7 (gate).** `lint`, `typecheck` e `npm test` verdes na raiz; `npm test` com a **mesma contagem da base do dia** (a story não acrescenta caso unitário) e "Piso de cobertura: OK.".
8. **AC8 (só teste).** `git diff --stat` do PR: só `web/tests/e2e/tools-functional.spec.ts` e esta story (e a linha do plano, pelo orquestrador); **nenhum** arquivo de `web/src`, de `supabase/`, de `.aiox-core/` nem o `playwright.config.ts`; `executablePath` do Chromium nunca num arquivo commitado.
9. **AC9 (CI).** CI do PR verde na cabeça mesclada, com os três casos novos em "E2E Public" e sem repetição (`retries` ligado no CI: um caso que só passa na segunda tentativa é achado, não ruído).

## Tarefas (TDD; o "vermelho" é contra mutantes, porque o código de hoje já está certo)

- [ ] T1 (verde de partida). Escrever o bloco `REL-FIX-065` (AC1 a AC3) e rodá-lo contra o código de hoje: verde (`--repeat-each=3` primeiro). Registrar.
- [ ] T2 (régua). Em cópia, aplicar Q1, Q6 e Q5 um por vez e confirmar `lint`, `typecheck` e `npm test` verdes **sem** os casos novos (a premissa do achado).
- [ ] T3 (vermelho). Com os casos novos, Q1, Q6, Q5, Q5a e Q5b (`--repeat-each=3 --retries=0`): cada um cai só no caso da tabela, em todas as repetições. Esperar o servidor compilar depois de cada edição.
- [ ] T4 (estabilidade). `--repeat-each=10 --retries=0` do bloco novo com 1 e com 2 workers; depois `-g "REL-FIX-0(15|47|52|57|59|65)"` junto.
- [ ] T5 (regressão). `tools-functional.spec.ts` inteiro (Chromium), o smoke das duas abas e `git diff -U0` (0 linhas removidas).
- [ ] T6 (gate local). `lint`, `typecheck`, `npm test` (mesma contagem), na raiz.
- [ ] T7. File List e Dev Agent Record (inclusive o `executablePath` do Chromium só por variável de ambiente numa cópia, nunca em arquivo commitado).
- [ ] T8 (`@qa`). Mutantes próprios (por exemplo: aviso apagado também depois de `storage` posterior, token aplicado limpo depois de excluir exame, aviso só com a lista na tela), gate, CI (AC9).

## Riscos

1. **Tempo.** Cerca de 8 s por caso medido na cópia (carga baixa, 2 workers), dentro do limite de 30 s do arquivo; o AC1 e o AC2 fazem de 3 a 4 gravações pela tela. Se o CI estourar, usar `test.slow()` como no AC1 da `REL-FIX-059` (achado, não ruído).
2. **Asserção positiva, sem espera de relógio.** Os três casos esperam o aviso aparecer (`toBeVisible`, 10 s); não dependem de "esperar que nada aconteça". No AC3 a segunda e a terceira conferências ocorrem depois de um clique que dispara releitura local; Q5, Q5a e Q5b morrem nelas, e um mutante que apague o aviso **com atraso** (por relógio) poderia sobreviver (mesmo limite aceito do M17 da `REL-FIX-057`; D3 da `REL-FIX-059`).
3. **Revisões fixas.** As pré-condições (`storedRevision` 1, 2 e 3) acoplam o teste ao campo `revision` do documento v2 (mesmo acoplamento do bloco `REL-FIX-059`); se mudar, os casos **falham alto**.
4. **D5 da `REL-FIX-047` pode ser revogada.** Se o produto decidir fechar o aviso ao trocar de tela, o AC3 passa a ser o contrário; por isso o AC3 diz como sai.
5. **Firefox e repetição no CI (B-26).** O arquivo `tools-functional.spec.ts` roda só no projeto `chromium`; não mover para o smoke.
6. **Mutação com servidor ligado.** Ver a nota de medição do Q1 (falhas extras na primeira rodada, não explicadas).
7. **Contagem de testes.** `npm test` não muda. Base do dia: **2248** no `main` `b80bd70` (informada pelo orquestrador; **não executada pelo `@sm`**).

## Fora de escopo

Qualquer arquivo de `web/src` (o código está certo), inclusive extrair a regra de decisão para uma função pura; fechar o aviso sem recarregar ou decidir quando ele some (produto, D5 da `REL-FIX-047`); aviso apagado por relógio (M17 da `REL-FIX-057`); editar ou mover os blocos `REL-FIX-047`, `057` e `059`; caso de edição de exame e de exclusão de exame pela outra aba (o AC1 prende a regra "só paciente novo"; outras gravações são o mesmo caminho de código, **não medidas**); Firefox e WebKit; tornar o smoke obrigatório (B-02).

## Não conferido

- Firefox e WebKit; build de produção (`next dev --webpack` apenas); CI.
- `lint`, `typecheck` e `npm test` das reescritas Q1, Q6 e Q5 (só `tsc --noEmit`); a régua é a do gate da `REL-FIX-059`.
- `--repeat-each=10`, estabilidade com 1 worker e `tools-functional.spec.ts` inteiro: **não rodados** pelo `@sm`.
- A causa das falhas extras na primeira rodada do Q1.
- A variante V2 (B abre a página antes de A excluir).

## Invariantes respeitados

Sem migration e sem manifesto; sem service role e sem `NEXT_PUBLIC_*`; sem cron; calculadoras não homologadas continuam contidas; nada em produção e nada contra produção (tudo em `localhost`, cópia local); **sem PII** (dados fictícios "Rex E2E", "Tutor E2E", "Pet Sonda", "Tutor Sonda"); nenhum arquivo de `.aiox-core/` tocado; `executablePath` do Chromium só em `playwright.config.ts` **de cópia** fora da árvore; nenhum arquivo de `web/src`, do plano, de gate ou de teste editado pelo `@sm`.

## File List (prevista)

- `web/tests/e2e/tools-functional.spec.ts` (acréscimo no fim: comentário e o `describe` `REL-FIX-065` com 3 casos; cerca de 90 linhas; 0 linhas removidas; nenhum auxiliar novo)
- `docs/stories/REL-FIX-065.planilha-publica-aviso-de-outra-aba-sem-paciente-novo-depois-de-excluir-e-ao-trocar-de-tela.md` (esta story)
- `docs/plano-conclusao-2026-12.md` (linha B-113, pelo orquestrador; **não** editado pelo `@sm`)
- Nenhum arquivo de `web/src`, `web/tests/unit` nem `playwright.config.ts`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1:** três casos, com os dois cliques do AC3 no mesmo caso (proposta), em vez de quatro casos. Motivo: o aviso só aparece uma vez por carga e Q5a e Q5b morrem no mesmo caso.
- **D2:** manter o AC3 (D5 da `REL-FIX-047` vale) em vez de revogar a D5. A linha B-113 já diz que, se o `@po` revogar por escrito, o caso sai; **nenhuma revogação está escrita**.
- **D3:** nenhuma linha nova no plano.

## Texto proposto para o plano

Alterar a linha **B-113** (`docs/plano-conclusao-2026-12.md:163`) **só** no início da coluna "O quê" (o orquestrador edita), prefixando: `**Story `REL-FIX-065` escrita em 2026-12-09 (Draft; os três casos medidos em cópia: 9/9 no código de hoje, Q1 cai só no AC1, Q6 só no AC2, Q5 só no AC3).**` O restante da linha fica como está. Linha nova: **nenhuma**.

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

## QA Results

_(a preencher pelo `@qa`)_

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Story criada (Draft) a partir da linha B-113: três casos E2E escritos e medidos em cópia (9/9 verdes no código de hoje; Q1 cai só no AC1, Q6 só no AC2, Q5, Q5a e Q5b só no AC3). | `@sm` |
