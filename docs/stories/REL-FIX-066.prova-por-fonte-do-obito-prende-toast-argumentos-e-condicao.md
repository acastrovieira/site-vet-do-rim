# REL-FIX-066: Prova por fonte do registro de óbito prende o aviso de erro, os argumentos da chamada e a condição do ramo de verificação

**Status:** Done (2026-12-09; mesclada pelo PR #134, merge `ec99ebd`; gate do `@qa` PASS; CI do PR: run `48369102052` (`pull_request`, cabeça `af84d81`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2259 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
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

1. **AC1 (TEST-RF35-01, o `toast` do ramo de erro): novo `AC4 (i)`.** Em `handleRegistrarObito`: (i.1) exatamente **uma** chamada de `toast(` cujo argumento contém a propriedade `type: 'error'` (literal de string `error`) e exatamente **uma** com `type: 'success'` (o aviso de sucesso do óbito); (i.2) a chamada de erro é uma instrução de expressão **filha direta** do bloco do `if (!result.ok || !result.id)` (não está dentro de outro `if`, laço, função ou expressão), vem **depois** de `const copy` e antes do `return` desse bloco (C1 do `@po`); (i.3) o argumento é um objeto literal cujas únicas propriedades são `type: 'error'` mais **uma** destas formas, e nada além: (A) `...copy` (espalhamento do identificador `copy`), ou (B) `title: copy.title` **e** `message: copy.message`, cada valor exatamente o acesso de propriedade `copy.title`/`copy.message` (sem chamada, operador, `?.` ou `??`); sem outra propriedade, sem valor literal na `message` ou no `title`, sem segundo espalhamento; (i.4) `copy` aparece, fora da declaração, **só** nessa chamada (nenhum `Object.assign(copy, ...)`, atribuição a `copy` ou a `copy.message`, `copy` como argumento de outra função ou em outra posição). A chamada de sucesso (`:142`) não é alterada pela prova.
2. **AC2 (TEST-RF35-02, argumentos da chamada): novo `AC4 (j)`.** A única chamada de `requestJsonMutation` em `handleRegistrarObito` tem **3** argumentos e o terceiro é um **objeto literal com uma só propriedade**, `method: 'POST'` (atribuição simples; literal de string `POST`; sem `fetcher`, sem espalhamento, sem método de objeto, sem propriedade calculada, sem outra chave).
3. **AC3 (TEST-RF35-03, condição do ramo de verificação): novo `AC4 (k)`.** Em `handleRegistrarObito`, exatamente **um** `if` cuja condição, normalizada por `plano` (sem brancos e sem vírgula final), é `isMutationOutcomeAmbiguous(result)||result.code==='STATE_CONFLICT'`, e o bloco desse `if` contém `releaseMutation=false`, `setRequiresVerification(true)` e `router.refresh()` (as três, uma vez cada). Nenhum outro `if` do óbito usa `isMutationOutcomeAmbiguous`. **Edição prevista (B-116):** esta prova prende exatamente a condição que a B-116 (decisão do dono pendente) pode vir a mudar; se o dono aprovar a B-116, o `AC4 (k)` entra na lista de testes a editar por decisão, junto com o `REL-FIX-046 AC6` e o `REL-FIX-035 AC4 (c)`, e não é apagado. A mensagem de falha do `AC4 (k)` cita a B-116 (C3 do `@po`).
4. **AC4 (mutantes mortos, cada um sozinho):** os mutantes da tabela da seção seguinte (M02, M02b, M02c, M02d, M02e, M02f, M02g, M03, M14, M14b, B04, B12, M-T1, M-T2, M-T3, B01, B01b) **reprovam** `obito-error-vazio.test.ts` rodado sozinho, cada um sem os outros; a falha cai em `AC4 (i)`, `(j)` ou `(k)` conforme a tabela. O `@dev` registra, por mutante, o nome do teste que falhou.
5. **AC5 (refatorações legítimas passam):** R01, R02 e R03 (tabela da seção seguinte) deixam `obito-error-vazio.test.ts` **verde**. Refatoração fora da lista que reprove é falha fechada e vira nota no Dev Agent Record, não motivo para afrouxar o teste.
6. **AC6 (zero efeito no resto):** nenhum arquivo fora de `web/tests/unit/obito-error-vazio.test.ts` e desta story entra no diff; `git diff` **não** toca `web/src/**`, outros testes, `supabase/`, `web/tests/e2e/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/` nem `.aiox-core/`. Nenhum teste existente (nos 16 de `obito-error-vazio` e nos demais arquivos) é apagado, afrouxado ou editado. Os 16 existentes continuam verdes sem edição.
7. **AC7 (cabeçalho e L-B84-1):** o cabeçalho do teste cita a `REL-FIX-066` e o L-B84-1 passa a dizer o que **continua fora** da prova: o que o `toast` mostra na tela de fato e caminho que não passe por `result` nem por `requestJsonMutation(` (por exemplo um `fetch` direto no handler, ou troca global de `fetch`/`String.prototype.trim` fora do arquivo: B02 e B03 do gate). Nenhuma frase do L-B84-1 é removida sem substituto.
8. **AC8 (invisíveis):** o arquivo de teste e a story continuam sem caractere invisível literal (o `AC9` existente do teste cobre os dois e o gate; o `@dev` roda o teste inteiro).
9. **AC9 (falha antes, passa depois):** o `@dev` escreve os testes novos e mostra, contra o código de hoje, que eles **passam** (o fonte atual cumpre as formas presas) e, em cópia fora da árvore, que cada mutante do AC4 os derruba. O vermelho vem dos mutantes, não do código de hoje (item só de teste: não há comportamento a corrigir).
10. **AC10 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK." Contagem esperada de `npm test`: a base **medida pelo `@dev` no worktree antes de começar** mais os testes novos (três ou mais; o `@dev` registra os dois números). Nesta árvore (`b80bd70`, sem a B-115) a base é **2245** (medido pelo `@po`); 2248 só se a branch for refeita sobre o `main` com a B-115 (C4 do `@po`).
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
| B01b | `{ method: 'POST', ...({ fetcher: fetch }) }` (espalhamento no terceiro argumento) | vivo (medido pelo `@po`) | AC2 (`AC4 (j)`) |
| M02e | bloco do `if` de `:117` sem `router.refresh()` | vivo em `obito-error-vazio`; suíte: morto só por `REL-FIX-046 AC6` (medido pelo `@po`) | AC3 (`AC4 (k)`) |
| M02f | bloco sem `setRequiresVerification(true)` | idem (medido pelo `@po`) | AC3 |
| M02g | bloco sem `releaseMutation = false` | idem (medido pelo `@po`) | AC3 |
| M-T3 | `if (Date.now() < 0) toast({ type: 'error', ...copy })` (aviso que nunca sai) | vivo em `obito-error-vazio` e na suíte; `tsc` e `eslint` limpos (medido pelo `@po`) | AC1 (i.2) |
| R01 | `toast({ type: 'error', ...copy })` numa linha | passa | **deve continuar passando** (AC5) |
| R02 | `toast({ type: 'error', title: copy.title, message: copy.message })` | passa | **deve continuar passando** (AC5) |
| R03 | `const copy: { title: string; message: string } = ...` | passa | **deve continuar passando** (AC5) |

Sugestões do `@sm` (não medidas por ele): decididas pelo `@po` em D5; as que viraram exigência estão na tabela acima (M02e a M02g, M-T3, B01b). `{ ['method']: 'POST' }` **não** é mutante: é forma equivalente; o `AC4 (j)` a reprova por falha fechada, aceita (Risco 1).

## Tarefas (ordem TDD)

- [x] **1. Decisões do `@po`** (D1 a D5 e C1 a C5, seção "Decisões do `@po`"; feito pelo `@po` na validação).
- [x] **2. Cópia fora da árvore** com `node_modules` por link; reproduzir a tabela "Medição" (mutantes vivos hoje).
- [x] **3. Testes novos** em `obito-error-vazio.test.ts`: `AC4 (i)`, `(j)` e `(k)` (AC1 a AC3), reutilizando `funcao`, `descendants`, `chamadas`, `plano`. Rodar o arquivo: 16 antigos + novos verdes contra o código de hoje.
- [x] **4. Mutantes** (AC4) e **refatorações** (AC5), um por vez, na cópia; registrar o teste que cai por mutante; apagar a cópia.
- [x] **5. Cabeçalho e L-B84-1** (AC7).
- [x] **6. Gate** (AC10): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; conferir o piso de cobertura e `git diff --stat` (AC6).
- [x] **7. Story.** Checkboxes, File List real, Dev Agent Record, Change Log.

## Riscos

1. **Falha fechada em refatoração legítima.** Provas por AST reprovam formas equivalentes que a lista não prevê (por exemplo, `toast` movido para uma função auxiliar, condição reescrita com `||` invertido, `copy` renomeado). É o mesmo custo declarado do `AC4 (h)` (risco 4 da `REL-FIX-035`). Mitigação: AC5 fixa o que **deve** passar (R01 a R03) e a mensagem de falha de cada prova diz o conserto.
2. **Sobreposição e acoplamento com o `REL-FIX-046 AC6` e com a B-116.** A condição de `:117` já é presa por regex em `cadastro-autorizacao-indisponivel.test.ts:251`. A B-116 (decisão do dono pendente sobre a trava do modal de óbito) prevê mudar exatamente essa condição e já lista `REL-FIX-046 AC6` e `REL-FIX-035 AC4 (c)` a editar. Se o dono aprovar a B-116, o `AC4 (k)` desta story entra na mesma lista de edição (**edição prevista**, escrita no AC3 e proposta para a linha B-116 em "Texto proposto para o plano"); **esta story não decide nem antecipa a B-116** e não toca o comportamento. Decidido em D2: prender também aqui.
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
- Mutantes de **corpo** do `if` de `:117`: não medidos pelo `@sm`; **medidos pelo `@po`** (M02e a M02g: vivos em `obito-error-vazio`, mortos na suíte só pelo `REL-FIX-046 AC6`, que prende o corpo além da condição).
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

## Decisões do `@po` (2026-12-09; prevalecem sobre o desenho, os ACs e as tarefas do `@sm`)

Conferido por execução pelo `@po` em cópia própria da árvore `b80bd70` fora do repositório (`web/`, `docs/`, `supabase/`, `.github/`, `.claude/`, `.aiox-core/`, `package.json`; `web/node_modules` por ligação simbólica), Node 22.23.5; cada mutação aplicada sozinha **só no trecho de `handleRegistrarObito`** e desfeita antes da seguinte; cópia apagada ao fim. Nada aplicado no worktree.

**O que o `@po` conferiu (amostra das medições do `@sm` e sondas próprias)**

- **Base:** `node --experimental-strip-types --test 'tests/unit/**/*.test.ts'` = **2245/2245**. O 2248 do AC10 do `@sm` era o `main` com a B-115, que esta árvore não tem (C4).
- **Medições do `@sm` refeitas (amostra de 7 de 15):** M02 vivo em `obito-error-vazio`, morto na suíte só por `REL-FIX-046 AC6` (o único `not ok`); M03, M14, B04, B12, M-T2 e B01 vivos no arquivo e na suíte (0 falhas); R02 verde. **Iguais ao `@sm`.**
- **Achado ao medir:** o `toast({ type: 'error', ...copy })` existe **duas vezes** no componente (também em `handleExcluirPet`); uma troca de texto sem recorte acerta as duas. Toda prova e todo mutante desta story valem **só dentro de `handleRegistrarObito`** (C2).
- **Achado: a frase do `@sm` "hoje nenhum teste prende o corpo do `if`" está errada.** O regex do `REL-FIX-046 AC6` exige `releaseMutation = false`, `setRequiresVerification(true)` e `router.refresh()` logo depois da condição: M02e (sem `router.refresh()`), M02f (sem `setRequiresVerification(true)`) e M02g (sem `releaseMutation = false`) passam em `obito-error-vazio` e reprovam a suíte só pelo `REL-FIX-046 AC6`. Mesma situação do M02; corrigido em "Não conferido" e na tabela.
- **Sondas novas:** M-T3 (`if (Date.now() < 0) toast({ type: 'error', ...copy })`) e B01b (`{ method: 'POST', ...({ fetcher: fetch }) }`) passam no arquivo, na suíte inteira (0 falhas), no `tsc --noEmit` (0 erros) e no `eslint` do componente (0 erros). O (i.2) do `@sm` ("depois de `const copy`, dentro do ramo") **não** pegaria o M-T3, porque o `if` falso está dentro do ramo; por isso C1.
- Não conferido pelo `@po`: M02b, M02c, M02d, M14b, M-T1, R01 e R03 (ficam com o `@sm` e o `@qa` refaz); `npm run lint` e `npm run typecheck` completos da raiz; qualquer teste novo (não existe ainda).

**Decisões**

- **D1. Provar por AST, não declarar no L-B84-1 → aceito.** Motivo: a linha B-89 prefere a prova e o critério de pronto pede os mutantes reprovando o teste; todos os mutantes da linha foram medidos vivos no arquivo hoje; custo de 0,05 d com os auxiliares que o arquivo já tem.
- **D2. Duplicar a prova da condição em `obito-error-vazio.test.ts` (AC3) → aceito, não aceitar só o `REL-FIX-046 AC6`.** Motivo: o critério da linha é "reprovam **o teste**, cada um sozinho", e o teste da B-89 é `obito-error-vazio.test.ts`; o `REL-FIX-046 AC6` é uma guarda de outra story ("óbito intocado"), por regex de texto, que a própria B-116 já lista para editar: apoiar a TEST-RF35-03 nele deixaria a prova sumir junto com uma edição alheia. Custo aceito: mais um lugar a editar se a B-116 for aprovada, escrito como **edição prevista** no AC3, no Risco 2 e no texto para a linha B-116 (C3, C5). O AC3 prende a condição **de hoje**, sem decidir nada sobre a B-116.
- **D3. AC1 aceita as formas A e B do argumento do `toast` → aceito.** Motivo: a recomendação do gate da `REL-FIX-035` era só a forma A, mas o critério da linha B-89 exige que a R02 (forma B) passe; a linha prevalece. Forma B restrita a acessos de propriedade puros (C1).
- **D4. M-T1 e M-T2 → mantidos.** Motivo: são o que o gate recomenda para o TEST-RF35-01 ("exatamente uma chamada", "nenhum outro uso de `copy`") posto em mutante; custo zero (as cláusulas i.1, i.3 e i.4 já estão no AC1); M-T2 medido vivo pelo `@po`.
- **D5. As quatro sugestões não medidas:**
  - corpo do `if` sem `router.refresh()` ou sem `setRequiresVerification(true)` → **medidas e exigidas** (M02e, M02f, e também M02g sem `releaseMutation = false`): o AC3 já pede as três instruções; mesma lógica da D2.
  - `toast` do erro fora do ramo `if (!result.ok || !result.id)` → **medida em outra forma e exigida** como M-T3: tirar o `toast` do ramo não compila (`copy` é `const` do bloco), mas embrulhá-lo num `if` falso dentro do ramo passa em tudo; C1 fecha.
  - `{ method: 'POST', ...outro }` → **medida e exigida** (B01b): o espalhamento carrega um `fetcher` sem a palavra aparecer como propriedade.
  - `{ ['method']: 'POST' }` → **descartada como mutante**: é forma equivalente, não burla; o AC2 a reprova por falha fechada, aceita pelo Risco 1.

**Correções do `@po`**

- **C1. AC1 (i.2) e (i.3).** (i.2): a chamada de erro é instrução **filha direta** do bloco do `if (!result.ok || !result.id)`, depois de `const copy` e antes do `return` (mata M-T3). (i.3) forma B: valores exatamente `copy.title` e `copy.message`.
- **C2. Recorte.** Provas e mutantes só em `handleRegistrarObito`; o `toast` igual de `handleExcluirPet` fica fora (já é "Fora de escopo"); quem aplica mutante por substituição de texto recorta o trecho da função.
- **C3. Edição prevista pela B-116** escrita no AC3 e no Risco 2; a mensagem de falha do `AC4 (k)` cita a B-116.
- **C4. AC10:** base medida pelo `@dev` no worktree; aqui 2245.
- **C5. Mutantes novos** M02e, M02f, M02g, M-T3, B01b no AC4 e na tabela; texto para a linha B-116 em "Texto proposto para o plano".

`[AUTO-DECISION]` D2 duplicar ou aceitar o `REL-FIX-046 AC6` → duplicar (motivo: o critério da linha nomeia o teste da B-89; a outra guarda está na lista de edição da B-116).
`[AUTO-DECISION]` Sugestões não medidas → medir e exigir três, descartar `['method']` (motivo: medidas vivas e baratas; a quarta é equivalência, não burla).
`[AUTO-DECISION]` Estimativa → 0,05 d mantida (motivo: cinco mutantes a mais, todos cobertos pelas cláusulas que o AC já tinha; palpite, não medido).

## Validação do `@po` (checklist de 10 pontos, `validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (linguagem simples e código, arquivo:linha conferidos em `b80bd70`) | OK |
| 3 | ACs testáveis (forma AST exata, mutantes por teste; não em Given/When/Then, prática do projeto) | OK, com C1 |
| 4 | Escopo (só `obito-error-vazio.test.ts`; B-116, inativação e DOM fora) | OK |
| 5 | Dependências (B-84 mesclada; B-116 como edição prevista) | OK |
| 6 | Estimativa (0,05 d, a da linha) | OK |
| 7 | Valor (fecha três pendências low do gate da `REL-FIX-035`) | OK |
| 8 | Riscos (1 a 4) | OK |
| 9 | Critério de pronto (AC4, AC5, AC9, AC10, gate do `@qa`) | OK |
| 10 | Alinhamento com a linha B-89 e o gate da `REL-FIX-035` | Parcial: base de contagem errada para a árvore, frase falsa sobre o corpo do `if` e (i.2) sem pegar o `toast` sob `if` falso; corrigido em C1, C4 e "Não conferido" |

**Nota: 9/10. GO.** Status: Draft → Ready. Confiança alta: só teste, todos os mutantes medidos vivos no arquivo hoje, nenhuma mudança de comportamento.

- Executor e gate: `@dev` executa, `@qa` faz o gate (prática do projeto; campos `executor`/`quality_gate` do template não usados nas stories `REL-FIX`).
- CodeRabbit: habilitado em `core-config.yaml`, CLI só no WSL do dono; não exigido, como nas stories anteriores.
- Segurança: não toca autorização, `clinic_id`, service role, cron nem migration; sem PII; literais sintéticos.
- `.aiox/accumulated-context.md`: não fornecido; coerência conferida com o gate da `REL-FIX-035` (TEST-RF35-01 a 03), o `REL-FIX-046 AC6` e a linha B-116.

## Texto proposto para o plano (do `@sm`)

Sem mudança de texto da linha B-89 além de uma nota no fim da coluna de origem: "Hoje o M02 já reprova a suíte por `REL-FIX-046 AC6` (`cadastro-autorizacao-indisponivel.test.ts:251`), mas não `obito-error-vazio.test.ts`; story `REL-FIX-066` (Draft)." Os demais campos da linha (responsáveis, dependência, estimativa, critério) ficam como estão.

**Acréscimo do `@po` (C5), para o orquestrador:** na linha B-116, no trecho "exige mudar o `REL-FIX-046 AC6` e o `REL-FIX-035 AC4 (c)`", acrescentar "e o `REL-FIX-066 AC4 (k)` (B-89), quando mesclada". Nota de origem da B-89 corrigida: "Hoje o M02 já reprova a suíte por `REL-FIX-046 AC6` (`cadastro-autorizacao-indisponivel.test.ts:251`), mas não `obito-error-vazio.test.ts`; story `REL-FIX-066` (Ready, GO 9/10 do `@po`)."

## File List (prevista pelo `@sm`)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/obito-error-vazio.test.ts` | `AC4 (i)`, `(j)` e `(k)` novos; cabeçalho e L-B84-1 (AC7) |
| `docs/stories/REL-FIX-066.prova-por-fonte-do-obito-prende-toast-argumentos-e-condicao.md` | checkboxes, File List real, Dev Agent Record, Change Log |

Não tocam o diff: `web/src/**` (incluindo `TutorPetActions.tsx`), os outros testes, `supabase/`, E2E, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/`, `.aiox-core/`.

## File List (real, `@dev`)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/obito-error-vazio.test.ts` | `AC4 (i)`, `(j)` e `(k)` novos (3 testes, com os auxiliares `tipoDoToast` e `acessoDeCopy`), inseridos depois do `AC4 (h)`; cabeçalho cita a `REL-FIX-066`; L-B84-1 ganha o que continua fora (AC7). Nenhum teste existente editado |
| `docs/stories/REL-FIX-066.prova-por-fonte-do-obito-prende-toast-argumentos-e-condicao.md` | Status, checkboxes, File List real, Dev Agent Record, Change Log |

Nenhum arquivo de `web/src/**` no diff.

## Dev Agent Record (`@dev`, Dex)

**Agente:** `@dev` (Dex), modo YOLO. **Worktree:** `/home/user/wt/b89`, branch `local/b89`, base `b80bd70` (com os commits da story do `@sm` e do `@po`). Node v22.23.5.

**Base medida no worktree antes de começar:** `npm test` da raiz = **2245** testes, 2245 passam, 0 falham, "Piso de cobertura: OK." (C4).

**O que foi feito (IDS: ADAPT do próprio arquivo; nenhum arquivo novo).** Três testes novos em `obito-error-vazio.test.ts`, reutilizando `funcao`, `descendants`, `chamadas` e `plano`, todos recortados em `handleRegistrarObito`:

- `REL-FIX-066 AC4 (i)`: (i.1) exatamente um `toast` com `type: 'error'` e um com `type: 'success'` (o `type` lido como propriedade de nome identificador com literal de string); (i.2) a chamada de erro é `ExpressionStatement` filho direto do bloco do único `if` cuja condição em `plano` é `!result.ok||!result.id`, depois da `VariableStatement` de `copy` e antes do `return` do bloco; (i.3) argumento único, objeto literal, uma propriedade `type`, e o resto é só `...copy` (forma A) ou só `title: copy.title` e `message: copy.message` (forma B, acesso de propriedade puro, sem `?.`); (i.4) todo identificador `copy` do óbito, fora da declaração, está nas posições da forma e o número de usos é igual ao dessas posições.
- `REL-FIX-066 AC4 (j)`: uma chamada de `requestJsonMutation`, 3 argumentos, o terceiro objeto literal com uma só propriedade, `PropertyAssignment` de nome identificador `method` e valor literal de string `POST`.
- `REL-FIX-066 AC4 (k)`: exatamente um `if` com condição em `plano` igual a `isMutationOutcomeAmbiguous(result)||result.code==='STATE_CONFLICT'`; nenhum outro `if` do óbito cita `isMutationOutcomeAmbiguous` na condição; no bloco, as instruções diretas `releaseMutation=false`, `setRequiresVerification(true)` e `router.refresh()` uma vez cada. Toda mensagem de falha cita a B-116 e a lista de edição (C3).
- Cabeçalho e L-B84-1 (AC7): parágrafo da `REL-FIX-066` no cabeçalho; o L-B84-1 mantém as frases antigas e acrescenta o que continua fora (o que o `toast` mostra de fato, troca global de `fetch` ou de `String.prototype.trim`, B02 e B03 do gate).

**Contra o código de hoje:** `obito-error-vazio.test.ts` sozinho = 19 testes, 19 passam (16 antigos sem edição + 3 novos).

**Mutantes (AC4, AC9) e refatorações (AC5).** Cópia fora da árvore (`web/` e `docs/` do worktree, `node_modules` por ligação simbólica); cada mutação aplicada por substituição de texto **só no trecho de `handleRegistrarObito`** (do início da função até o início de `handleExcluirPet`; cada trecho substituído conferido como ocorrência única), `node --experimental-strip-types --test tests/unit/obito-error-vazio.test.ts` rodado, fonte restaurado antes da seguinte; cópia apagada ao fim. Duas rodadas: com o teste antigo (`HEAD`, 16 testes) e com o novo (19).

| Id | Teste antigo (16) | Teste novo (19) | Teste que caiu (cláusula da mensagem) |
|---|---|---|---|
| M02 | 16/16 (vivo) | 18/19 | `AC4 (k)` (condição) |
| M02b | vivo | 18/19 | `AC4 (k)` |
| M02c | vivo | 18/19 | `AC4 (k)` |
| M02d | vivo | 18/19 | `AC4 (k)` |
| M02e | vivo | 18/19 | `AC4 (k)` (corpo) |
| M02f | vivo | 18/19 | `AC4 (k)` (corpo) |
| M02g | vivo | 18/19 | `AC4 (k)` (corpo) |
| M03 | vivo | 18/19 | `AC4 (i)` (i.3) |
| M14 | vivo | 18/19 | `AC4 (i)` (i.1) |
| M14b | vivo | 18/19 | `AC4 (i)` (i.1) |
| B04 | vivo | 18/19 | `AC4 (i)` (i.3) |
| B12 | vivo | 18/19 | `AC4 (i)` (i.4) |
| M-T1 | vivo | 18/19 | `AC4 (i)` (i.3) |
| M-T2 | vivo | 18/19 | `AC4 (i)` (i.1) |
| M-T3 | vivo | 18/19 | `AC4 (i)` (i.2) |
| B01 | vivo | 17/19 | `AC4 (i)` (i.3, o `toast` lê `corpoCru`) e `AC4 (j)` |
| B01b | vivo | 18/19 | `AC4 (j)` |
| R01 | não rodado | 19/19 | nenhum (verde) |
| R02 | não rodado | 19/19 | nenhum (verde) |
| R03 | não rodado | 19/19 | nenhum (verde) |

**Gate de saída (AC10), da raiz do worktree:** `npm run lint` saída 0; `npm run typecheck` (`tsc --noEmit`) saída 0; `npm test` = **2248** testes, 2248 passam, 0 falham, "Piso de cobertura: OK." (2245 + 3 novos).

**Escopo (AC6):** `git diff --stat b80bd70` (fora os commits de story do `@sm` e do `@po`) toca só `web/tests/unit/obito-error-vazio.test.ts` e esta story.

**Invisíveis (AC8):** o `AC9` existente do teste cobre o teste, o componente, a story e o gate da `REL-FIX-035` (verde); esta story e o teste conferidos à parte com um script Python na mesma classe de pontos de código do `INVISIVEL` (0 linhas em cada um).

**Não executado:** mutantes na suíte inteira (só o arquivo sozinho, como pede o AC4); `tsc`/`eslint` contra cada mutante; E2E (item só de teste); CodeRabbit (CLI só no WSL do dono, não exigido).

**Notas:**
- `[AUTO-DECISION]` (i.1) conta só os `toast` com `type` literal `error`/`success`, sem exigir total de 2 → (motivo: é o texto do AC1; um terceiro `toast` com outro `type` não está entre os mutantes pedidos). Um `toast` com `type: 'warning'` a mais no óbito passaria; registrado para o `@qa`.
- O AC4 (k) só olha as instruções **diretas** do bloco; aceita instruções extras no bloco (o AC3 pede "contém").
- O `AC4 (j)` reprova `{ ['method']: 'POST' }` e `{ 'method': 'POST' }` por falha fechada (D5, Risco 1).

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
| 2026-12-09 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. D1 a D5 e C1 a C5 do `@po`: prova da condição duplicada neste arquivo (edição prevista pela B-116); formas A e B do `toast`; M-T1 e M-T2 mantidos; M02e a M02g, M-T3 e B01b medidos e exigidos; (i.2) como filho direto do bloco; base 2245 nesta árvore; frase sobre o corpo do `if` corrigida | Pax (`@po`) |
| 2026-12-09 | 0.3 | Implementada: `AC4 (i)`, `(j)` e `(k)` em `obito-error-vazio.test.ts`, cabeçalho e L-B84-1; 17 mutantes mortos no arquivo sozinho (vivos no teste antigo), R01 a R03 verdes; lint, typecheck e test verdes (2245 → 2248). Status: Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-09 | 0.4 | Gate do `@qa` PASS (`docs/qa/gates/REL-FIX-066-prova-por-fonte-do-obito-prende-toast-argumentos-e-condicao.yml`); seção QA Results. Status mantido em Ready for Review (o orquestrador põe Done depois do merge) | Quinn (`@qa`) |
| 2026-12-09 | 1.0 | PR #134 mesclado (`ec99ebd`); CI do PR: run `48369102052` (`pull_request`, cabeça `af84d81`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2259 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48371019988` (`push`, `ec99ebd`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2259 testes, "Piso de cobertura: OK."; Vercel: deployment de Production `8418522204` success (18:13 UTC) no commit. Plano atualizado (B-89 concluída); Status: Ready for Review → Done | orquestrador (`@devops`) |

## QA Results

### Review Date: 2026-12-09

### Reviewed By: Quinn (`@qa`)

Gate independente na cabeça `7eab183` contra a base `b80bd70`. Mutantes em cópia `git archive` fora da árvore (`web/node_modules` por link), com o teste da base ao lado para medir "vivo antes"; cópia apagada no fim. O worktree não foi mutado.

- **Escopo:** diff só no teste e nesta story; nada em `web/src`, `supabase/`, E2E, outros testes, `.aiox-core/`, plano ou STATUS. Teste com 150 linhas acrescentadas e 0 removidas: os 16 testes antigos ficam letra a letra. Nenhum `.only`/`.skip`/`.todo`; sem invisível literal no teste, na story e no gate.
- **B-116 não antecipada:** nenhum comportamento muda (sem `web/src` no diff); o `AC4 (k)` prende a condição e o corpo de hoje e cita a B-116 em toda mensagem de falha.
- **Gate local (raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` 2248/2248 (2245 + 3), "Piso de cobertura: OK.".
- **Mutantes:** os 17 do AC4 refeitos pelo `@qa` (todos, não amostra): vivos no teste da base (16/16), mortos no arquivo novo sozinho, no teste que o `@dev` registrou. R01 a R03 verdes.
- **Sondas próprias (16):** 6 mortas (2 burlas e 4 formas equivalentes reprovadas por falha fechada, aceitas pelo Risco 1), 2 equivalentes que passam (aceitas) e 8 sobreviventes de alcance, todas por sabotagem deliberada e fora dos mutantes pedidos: `if (...) return` entre `const copy` e o `toast` de erro passa a suíte inteira, `tsc` e `eslint` (TEST-RF66-01); instruções extras que desfazem a trava no bloco de verificação ou logo depois (TEST-RF66-02); sombra local de `toast` (TEST-RF66-03); terceiro `toast` de outro `type`, folga já declarada pelo `@dev` (TEST-RF66-04); troca de `window.fetch` no handler (classe B02, já fora pelo L-B84-1). Nenhuma bloqueia: o AC e o critério da linha B-89 estão cumpridos; os quatro low vão sugeridos para a B-116, que edita o mesmo arquivo.
- **Condição:** COND-RF66-01 (CI do PR verde na cabeça mesclada).
- `[AUTO-DECISION]` Folgas de alcance bloqueiam? → não, PASS com quatro low (motivo: nenhuma está no AC4 nem no critério da linha; todas exigem sabotagem deliberada; mesma prática do gate da `REL-FIX-063`).
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → o orquestrador põe Done depois do merge (motivo: prática dos gates anteriores).

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-066-prova-por-fonte-do-obito-prende-toast-argumentos-e-condicao.yml
