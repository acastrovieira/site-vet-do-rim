# REL-FIX-066: Prova por fonte do registro de óbito prende o aviso de erro, os argumentos da chamada e a condição do ramo de verificação

**Status:** Draft (2026-12-09)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-89** de `docs/plano-conclusao-2026-12.md:144` (pendências low TEST-RF35-01, TEST-RF35-02 e TEST-RF35-03 do gate do `@qa` da `REL-FIX-035`, `docs/qa/gates/REL-FIX-035-registro-de-obito-error-vazio-do-servidor.yml`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,05 d** (a da linha). Baixa prioridade.
**Dependência:** B-84 (`REL-FIX-035`, mesclada). Árvore do levantamento: `main` em `b80bd70`, worktree `wt-b89`, branch `local/b89`.
**Sem banco, sem migration, sem mudança de comportamento, sem E2E.** Muda um único arquivo de teste: `web/tests/unit/obito-error-vazio.test.ts`. Nenhum arquivo de `web/src/` entra no diff.
**Como foi conferido:** leitura do gate, do teste e do componente, mais **execução** em cópia fora da árvore (`web/`, `docs/`, `supabase/`, `.github/`, `.claude/`, `.aiox-core/` copiados de `b80bd70`, `node_modules` por link): baseline `node --experimental-strip-types --test 'tests/unit/**/*.test.ts'` = 2245 passam, 0 falham (Node v22.23.5); 16 mutações/refatorações aplicadas uma por vez em `TutorPetActions.tsx` e a suíte inteira rodada contra cada uma (tabela abaixo). Nada foi aplicado na árvore do repositório; a cópia foi apagada.

## Problema

### Em linguagem simples

A `REL-FIX-035` garantiu que, no registro de óbito, um `error` vazio ou em branco vindo do servidor não vire aviso mudo nem caixa em branco. O teste que prova isso lê o código-fonte da tela (o componente não roda no teste) e confere por AST que o óbito usa a função certa. O `@qa` achou três pontos em que o fonte da tela ainda pode ser alterado **sem nenhum teste reclamar**, e o aviso volta a sair errado:

1. o `toast` do ramo de erro pode perder a mensagem, virar "sucesso", trocar a mensagem por espaços ou receber a mensagem alterada antes de ser mostrado;
2. a chamada de `requestJsonMutation` do óbito pode ganhar um `fetcher` próprio que guarda o corpo cru do servidor e o aviso lê de lá, desfazendo a regra do `error` utilizável;
3. a condição que decide "travar o modal e pedir verificação" (`isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT'`) pode perder um dos lados.

Esta story só **acrescenta provas por fonte** ao mesmo arquivo de teste. O comportamento da tela não muda.

### No código (árvore `b80bd70`)

Tudo em `web/src/app/lab/tutores/[id]/TutorPetActions.tsx`, função `handleRegistrarObito` (`:97`):

- `:105-114`: `const result = withUsableServerError(await requestJsonMutation(url, corpo, { method: 'POST' }))`; o terceiro argumento é o objeto literal `{ method: 'POST' }` (`:113`).
- `:116`: `if (!result.ok || !result.id) {`; `:117`: `if (isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT') {` seguido de `releaseMutation = false`, `setRequiresVerification(true)` e `router.refresh()`.
- `:122-132`: `const copy = result.code === 'STATE_CONFLICT' ? {...} : result.error ? {...} : getMutationErrorCopy(result, 'paciente')`.
- `:133-136`: `toast({ type: 'error', ...copy })`, a única chamada de `toast` do ramo de erro; `:142` é o `toast` de sucesso (`Óbito registrado em auditoria`).
- `copy` aparece só na declaração (`:122`) e no espalhamento do `toast` (`:135`).

O que o teste atual (`obito-error-vazio.test.ts`, 16 testes) prende: `(a)` uma chamada de `requestJsonMutation`; `(b)` `result` é `const` e recebe `withUsableServerError(await requestJsonMutation(...))` (só a forma do inicializador, **não** os argumentos da chamada); `(c)` todo uso de `result` na lista fechada; `(d)` a `(g)` imports, referências e sombras; `(h)` a `escolha` copiada no teste igual ao inicializador de `copy`. **Nenhum** teste olha o `toast` do erro, o terceiro argumento da chamada, nem a forma do `if` de `:117` neste arquivo.

## Medição no código de hoje (executada)

Cada linha: uma mutação em `TutorPetActions.tsx` da cópia, desfeita antes da seguinte. Colunas: `obito-error-vazio.test.ts` sozinho, e a suíte inteira (2245 testes, baseline 0 falhas).

| Id | Mutação | `obito-error-vazio` (hoje) | Suíte inteira (hoje) |
|---|---|---|---|
| M03 | `toast({ type: 'error', title: copy.title })` (sem a mensagem) | **passa (vivo)** | **passa (vivo)** |
| M14 | `toast({ type: 'success', ...copy })` no ramo de erro | **vivo** | **vivo** |
| M14b | idem com `type: 'warning'` | **vivo** | **vivo** |
| B04 | `toast({ type: 'error', ...copy, message: ' ' })` | **vivo** | **vivo** |
| B12 | `Object.assign(copy, { message: ' ' })` antes do `toast` | **vivo** | **vivo** |
| M-T1 | `toast` do erro com `title` e `message` literais fixos, sem `copy` | **vivo** | **vivo** |
| M-T2 | segunda chamada `toast({ type: 'error', title: 'x', message: 'y' })` depois da primeira | **vivo** | **vivo** |
| B01 | `{ method: 'POST', fetcher: async (input, init) => {...guarda o corpo cru...} }` e o `toast` lê `corpoCru?.error ?? copy.message` | **vivo** | **vivo** |
| M02 | `if (isMutationOutcomeAmbiguous(result)) {` (sem `STATE_CONFLICT`) | **vivo** | **morto** só por `REL-FIX-046 AC6` (`cadastro-autorizacao-indisponivel.test.ts:251`, regex da condição do óbito) |
| M02b | `if (result.code === 'STATE_CONFLICT') {` | **vivo** | morto só por `REL-FIX-046 AC6` |
| M02c | `if (false) {` | **vivo** | morto só por `REL-FIX-046 AC6` |
| M02d | `&&` no lugar de `||` | **vivo** | morto só por `REL-FIX-046 AC6` |
| R01 | `toast({ type: 'error', ...copy })` numa linha | passa | passa |
| R02 | `toast({ type: 'error', title: copy.title, message: copy.message })` | passa | passa |
| R03 | `const copy: { title: string; message: string } = ...` | passa | passa |

**Achado do `@sm` (muda o texto do item):** o gate da `REL-FIX-035` declarava M02 vivo na suíte inteira. Hoje **não está**: a `REL-FIX-046` (B-55, depois do gate) acrescentou em `cadastro-autorizacao-indisponivel.test.ts` o `AC6`, que confere por regex exatamente a condição de `:117`. Logo o TEST-RF35-03 já tem cobertura **em outro arquivo**; o que falta é a prova **neste** arquivo (o item B-89 e o critério do plano pedem que o M02 reprove "o teste" de `obito-error-vazio.test.ts`, cada um sozinho). Ver D2 e Risco 2.

## Critérios de Aceitação

Todos em `web/tests/unit/obito-error-vazio.test.ts`, no estilo do `AC4` existente (AST com `typescript`, `funcao('handleRegistrarObito')`, `descendants`, `plano`). Literais escritos à mão. Nenhum teste existente é apagado, afrouxado ou editado, salvo o cabeçalho (AC7).

1. **AC1 (TEST-RF35-01, o `toast` do ramo de erro): novo `AC4 (i)`.** Em `handleRegistrarObito`: (i.1) exatamente **uma** chamada de `toast(` cujo argumento contém a propriedade `type: 'error'` (literal de string `error`) e exatamente **uma** com `type: 'success'` (o aviso de sucesso do óbito); (i.2) a chamada de erro vem **depois** de `const copy` e está dentro do ramo `if (!result.ok || !result.id)`; (i.3) o argumento é um objeto literal cujas únicas propriedades são `type: 'error'` mais **uma** destas formas, e nada além: (A) `...copy` (espalhamento do identificador `copy`), ou (B) `title: copy.title` **e** `message: copy.message`; sem outra propriedade, sem valor literal na `message` ou no `title`, sem segundo espalhamento; (i.4) `copy` aparece, fora da declaração, **só** nessa chamada (nenhum `Object.assign(copy, ...)`, atribuição a `copy` ou a `copy.message`, `copy` como argumento de outra função ou em outra posição). A chamada de sucesso (`:142`) não é alterada pela prova.
2. **AC2 (TEST-RF35-02, argumentos da chamada): novo `AC4 (j)`.** A única chamada de `requestJsonMutation` em `handleRegistrarObito` tem **3** argumentos e o terceiro é um **objeto literal com uma só propriedade**, `method: 'POST'` (atribuição simples; literal de string `POST`; sem `fetcher`, sem espalhamento, sem método de objeto, sem propriedade calculada, sem outra chave).
3. **AC3 (TEST-RF35-03, condição do ramo de verificação): novo `AC4 (k)`.** Em `handleRegistrarObito`, exatamente **um** `if` cuja condição, normalizada por `plano` (sem brancos e sem vírgula final), é `isMutationOutcomeAmbiguous(result)||result.code==='STATE_CONFLICT'`, e o bloco desse `if` contém `releaseMutation=false`, `setRequiresVerification(true)` e `router.refresh()` (as três, uma vez cada). Nenhum outro `if` do óbito usa `isMutationOutcomeAmbiguous`.
4. **AC4 (mutantes mortos, cada um sozinho):** os mutantes da tabela da seção seguinte (M02, M02b, M02c, M02d, M03, M14, M14b, B04, B12, M-T1, M-T2, B01) **reprovam** `obito-error-vazio.test.ts` rodado sozinho, cada um sem os outros; a falha cai em `AC4 (i)`, `(j)` ou `(k)` conforme a tabela. O `@dev` registra, por mutante, o nome do teste que falhou.
5. **AC5 (refatorações legítimas passam):** R01, R02 e R03 (tabela da seção seguinte) deixam `obito-error-vazio.test.ts` **verde**. Refatoração fora da lista que reprove é falha fechada e vira nota no Dev Agent Record, não motivo para afrouxar o teste.
6. **AC6 (zero efeito no resto):** nenhum arquivo fora de `web/tests/unit/obito-error-vazio.test.ts` e desta story entra no diff; `git diff` **não** toca `web/src/**`, outros testes, `supabase/`, `web/tests/e2e/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/` nem `.aiox-core/`. Nenhum teste existente (nos 16 de `obito-error-vazio` e nos demais arquivos) é apagado, afrouxado ou editado. Os 16 existentes continuam verdes sem edição.
7. **AC7 (cabeçalho e L-B84-1):** o cabeçalho do teste cita a `REL-FIX-066` e o L-B84-1 passa a dizer o que **continua fora** da prova: o que o `toast` mostra na tela de fato e caminho que não passe por `result` nem por `requestJsonMutation(` (por exemplo um `fetch` direto no handler, ou troca global de `fetch`/`String.prototype.trim` fora do arquivo: B02 e B03 do gate). Nenhuma frase do L-B84-1 é removida sem substituto.
8. **AC8 (invisíveis):** o arquivo de teste e a story continuam sem caractere invisível literal (o `AC9` existente do teste cobre os dois e o gate; o `@dev` roda o teste inteiro).
9. **AC9 (falha antes, passa depois):** o `@dev` escreve os testes novos e mostra, contra o código de hoje, que eles **passam** (o fonte atual cumpre as formas presas) e, em cópia fora da árvore, que cada mutante do AC4 os derruba. O vermelho vem dos mutantes, não do código de hoje (item só de teste: não há comportamento a corrigir).
10. **AC10 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK." Contagem esperada de `npm test`: a base atual (2248) mais os testes novos (três ou mais; o `@dev` registra o número exato).
11. **AC11 (sem PII):** só literais sintéticos já usados no arquivo; nenhum texto novo de tela; nenhum log novo.

## Mutantes e refatorações que `@dev` e `@qa` devem conferir

Medidos hoje (seção "Medição"). Cada um aplicado sozinho em `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` de uma cópia fora da árvore, desfeito antes do próximo.

| Id | Mutação | Hoje | Teste novo que deve cair |
|---|---|---|---|
| M02 | tirar `\|\| result.code === 'STATE_CONFLICT'` do `if` de `:117` | vivo em `obito-error-vazio` | AC3 (`AC4 (k)`) |
| M02b | condição só `result.code === 'STATE_CONFLICT'` | vivo | AC3 |
| M02c | condição `false` | vivo | AC3 |
| M02d | `&&` no lugar de `\|\|` | vivo | AC3 |
| M03 | `toast` do erro sem `message` (`{ type: 'error', title: copy.title }`) | vivo | AC1 (i.3) |
| M14 | `toast` do erro com `type: 'success'` | vivo | AC1 (i.1 e i.3) |
| M14b | `toast` do erro com `type: 'warning'` | vivo | AC1 (i.1 e i.3) |
| B04 | `{ type: 'error', ...copy, message: ' ' }` | vivo | AC1 (i.3) |
| B12 | `Object.assign(copy, { message: ' ' })` antes do `toast` | vivo | AC1 (i.4) |
| M-T1 | `toast` do erro com `title` e `message` literais, sem `copy` | vivo | AC1 (i.3 e i.4) |
| M-T2 | segunda chamada `toast({ type: 'error', ... })` | vivo | AC1 (i.1) |
| B01 | `fetcher` próprio em `{ method: 'POST', fetcher }` e `toast` lendo o corpo cru | vivo | AC2 (`AC4 (j)`) |
| R01 | `toast({ type: 'error', ...copy })` numa linha | passa | **deve continuar passando** (AC5) |
| R02 | `toast({ type: 'error', title: copy.title, message: copy.message })` | passa | **deve continuar passando** (AC5) |
| R03 | `const copy: { title: string; message: string } = ...` | passa | **deve continuar passando** (AC5) |

Sugestões ao `@dev` (não medidas; só se couber no teste sem custo, senão ficam como nota): sonda de `if` sem `router.refresh()` ou sem `setRequiresVerification(true)` no bloco (o AC3 já os pede; hoje nenhum teste os prende, **não medido**); `toast` do erro fora de `if (!result.ok || !result.id)` (AC1 i.2, **não medido**); terceiro argumento `{ method: 'POST', ...outro }` e `{ ['method']: 'POST' }` (AC2, **não medidos**).

## Tarefas (ordem TDD)

- [ ] **1. Decisões do `@po`** (D1 a D3), em especial D2 (sobreposição com o `REL-FIX-046 AC6`) e D3 (alternativa de declarar no L-B84-1).
- [ ] **2. Cópia fora da árvore** com `node_modules` por link; reproduzir a tabela "Medição" (mutantes vivos hoje).
- [ ] **3. Testes novos** em `obito-error-vazio.test.ts`: `AC4 (i)`, `(j)` e `(k)` (AC1 a AC3), reutilizando `funcao`, `descendants`, `chamadas`, `plano`. Rodar o arquivo: 16 antigos + novos verdes contra o código de hoje.
- [ ] **4. Mutantes** (AC4) e **refatorações** (AC5), um por vez, na cópia; registrar o teste que cai por mutante; apagar a cópia.
- [ ] **5. Cabeçalho e L-B84-1** (AC7).
- [ ] **6. Gate** (AC10): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; conferir o piso de cobertura e `git diff --stat` (AC6).
- [ ] **7. Story.** Checkboxes, File List real, Dev Agent Record, Change Log.

## Riscos

1. **Falha fechada em refatoração legítima.** Provas por AST reprovam formas equivalentes que a lista não prevê (por exemplo, `toast` movido para uma função auxiliar, condição reescrita com `||` invertido, `copy` renomeado). É o mesmo custo declarado do `AC4 (h)` (risco 4 da `REL-FIX-035`). Mitigação: AC5 fixa o que **deve** passar (R01 a R03) e a mensagem de falha de cada prova diz o conserto.
2. **Sobreposição e acoplamento com o `REL-FIX-046 AC6` e com a B-116.** A condição de `:117` já é presa por regex em `cadastro-autorizacao-indisponivel.test.ts:251`. A B-116 (decisão do dono pendente sobre a trava do modal de óbito) prevê mudar exatamente essa condição e já lista `REL-FIX-046 AC6` e `REL-FIX-035 AC4 (c)` a editar. Se o dono aprovar a B-116, o AC3 desta story entra na mesma lista de edição; **esta story não decide nem antecipa a B-116** e não toca o comportamento. Se o `@po` preferir não prender a condição em dois arquivos, ver D2.
3. **AST não vê o que a tela faz.** Continua valendo o L-B84-1: o componente não é renderizado e o `toast` não é disparado. Os três AC fecham as burlas **medidas** (B01, B04, B12 e M02, M03, M14), não todas as possíveis (B02 e B03 do gate seguem fora de alcance de prova por arquivo).
4. **Rigidez do `toast` do erro.** O AC1 aceita só duas formas do argumento (espalhamento ou `title`/`message` de `copy`). Um futuro título fixo no aviso de erro do óbito exige editar o teste, por decisão, o que é intencional (a `REL-FIX-035` fixou "sem textos próprios no óbito").

## Fora de escopo

- Qualquer mudança em `TutorPetActions.tsx`, `client-mutation.ts`, `server-error-text.ts` ou nas rotas: **só teste**.
- A **B-116** (decisão do dono sobre a trava do modal do óbito em 503 de cota e de autorização): não faz parte deste item; não mudar o comportamento nem a condição.
- DOC-RF35-01 (contagens do Dev Agent Record da `REL-FIX-035`), INFO-RF35-01 a 03 (fragilidade do `(h)` por `toString`, burlas fora de alcance): continuam como estão.
- Prova de DOM ou E2E do `toast` (L-B84-1).
- Prender o corpo do `if` da inativação (`handleExcluirPet`) ou o `toast` dela.

## Não conferido

- `npm run lint`, `npm run typecheck` e `npm test` **na árvore do worktree**: não executados (este passo só escreve a story). A suíte foi rodada só na cópia (2245/2245 no baseline; a base atual do `main` é 2248 segundo o briefing, diferença não investigada: a cópia não tem `.git`).
- Mutantes de **corpo** do `if` de `:117` (sem `router.refresh()`, sem `setRequiresVerification(true)`, sem `releaseMutation = false`): não medidos.
- Mutantes M-T1 e M-T2 são do `@sm` (acréscimo à lista do plano); o `@po` pode retirá-los se achar que extrapolam o item.
- Comportamento na tela (não visto em navegador; item só de teste).

## Invariantes respeitados

Migrations append-only: nenhuma migration. Sem service role, sem cron, sem calculadora, sem produção. Sem PII em story, teste ou relatório: literais sintéticos. Nenhum arquivo de `.aiox-core/core` nem de `supabase/migrations_staged` tocado.

## Divergências entre a linha B-89 e o código

1. A linha pede, no TEST-RF35-03, que o M02 reprove o teste. Hoje o M02 **já reprova a suíte** (por `REL-FIX-046 AC6`), embora não reprove `obito-error-vazio.test.ts`. Mantido o pedido da linha (prova neste arquivo); D2 pergunta ao `@po` se a duplicação basta.
2. A recomendação do gate para o TEST-RF35-01 é `{type:'error',...copy}` literal, mas a mesma linha exige que a refatoração R02 (`title`/`message` explícitos) continue passando. O AC1 aceita as **duas** formas (A e B) para cumprir os dois pedidos.
3. As linhas do componente (`:105`, `:113`, `:117`, `:122`, `:133`, `:142`) são as da árvore `b80bd70`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 `[AUTO-DECISION]` implementar os três por AST, não declarar no L-B84-1** (motivo: a linha prefere a prova por AST, 0,05 d, e as três burlas foram medidas vivas hoje; a alternativa "declarar" fica registrada em D3).
- **D2 `[AUTO-DECISION]` AC3 prende a condição neste arquivo mesmo com o `REL-FIX-046 AC6` já a prendendo por regex** (motivo: a linha pede o M02 reprovando este teste, cada um sozinho; custo: um segundo lugar a editar se a B-116 mudar a condição). Pergunta ao `@po`: manter, ou aceitar o `REL-FIX-046 AC6` como a prova do TEST-RF35-03 e declarar só ele no L-B84-1.
- **D3 `[AUTO-DECISION]` AC1 aceita as formas A e B do argumento do `toast`** (motivo: R02 do gate precisa continuar passando). Pergunta ao `@po`: se preferir só a forma A, R02 passa a reprovar e a linha do plano ("as refatorações R01 a R03 passam") precisa ser editada pelo orquestrador.

## Estimativa

0,05 d (a da linha): três provas por AST de poucas linhas cada, reaproveitando os auxiliares do arquivo, mais a conferência dos 12 mutantes e 3 refatorações na cópia.

## Texto proposto para o plano (do `@sm`)

Sem mudança de texto da linha B-89 além de uma nota no fim da coluna de origem: "Hoje o M02 já reprova a suíte por `REL-FIX-046 AC6` (`cadastro-autorizacao-indisponivel.test.ts:251`), mas não `obito-error-vazio.test.ts`; story `REL-FIX-066` (Draft)." Os demais campos da linha (responsáveis, dependência, estimativa, critério) ficam como estão.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/obito-error-vazio.test.ts` | `AC4 (i)`, `(j)` e `(k)` novos; cabeçalho e L-B84-1 (AC7) |
| `docs/stories/REL-FIX-066.prova-por-fonte-do-obito-prende-toast-argumentos-e-condicao.md` | checkboxes, File List real, Dev Agent Record, Change Log |

Não tocam o diff: `web/src/**` (incluindo `TutorPetActions.tsx`), os outros testes, `supabase/`, E2E, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/`, `.aiox-core/`.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com arquivo:linha; origem e dependência; B-116 fora de escopo, dito |
| 2. Orientação técnica | OK | Forma de cada prova por AST dita nos AC; auxiliares do arquivo a reutilizar nomeados |
| 3. Referências | OK | Gate da `REL-FIX-035` (ids TEST-RF35-01 a 03, M02, M03, M14, B01, B04, B12, R01 a R03), `REL-FIX-046 AC6`, linhas do componente |
| 4. Autocontida | OK | Medição de 15 variantes na suíte inteira; achado do M02 já morto por outro arquivo; "Não conferido" explícito |
| 5. Testes | OK | AC1 a AC11 testáveis; tabela de mutantes com o teste que cai; refatorações que devem passar; ordem TDD |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto |

Resultado: **GO para o `@po`**, com D1 a D3 abertas. Olhar primeiro a D2 (duplicação com o `REL-FIX-046 AC6`).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Rascunho (Draft) da story, com mutantes medidos no código de hoje | `@sm` (River) |
