# REL-FIX-041 — Guardrail dos componentes: fecha as burlas e os mutantes vivos da iteração 2 da REL-FIX-027 (só testes)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-76** de `docs/plano-conclusao-2026-12.md:134`; achados `TEST-RF27-05` e `TEST-RF27-06` (low, não bloqueantes) do gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (`issues:` em `:360-399`; `iteracao_2` em `:412-503`; `next_steps` em `:544-547`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,1 d; o `@sm` propõe **0,15 d** (ver "Estimativa"). Baixa prioridade.
**Dependência:** `REL-FIX-027` (B-65, Done, no `main`). Árvore do levantamento: `main` em `417ed2b`.
**Numeração:** `REL-FIX-041` indicada pelo orquestrador. Linha nova no plano: **nenhuma** (D7). Quem reescreve a linha B-76 é o orquestrador (ver "Texto proposto para o plano").
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** Nenhum componente, hook ou página muda: estão certos. Só cresce um arquivo de teste: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Como foi conferido:** leitura mais **execução** em cópias `git archive HEAD` de `417ed2b` fora da árvore (`web/node_modules` por link; Node v22.23.5; evidências no rascunho `sm-b76/` da sessão, não versionado). As burlas do `TEST-RF27-05` foram plantadas **como arquivo real** numa cópia cada e passaram pelo teste, `npm run lint`, `npm run typecheck` e `npm test`. Os onze mutantes do `TEST-RF27-06` foram reconstruídos e rodados um por vez. O desenho recomendado foi **prototipado numa cópia descartável** (60 linhas acrescentadas, 1 editada) só para provar que cabe e que mata tudo; o protótipo não entra na árvore.

## Problema

### Em linguagem simples

Nesta plataforma, quando algo dá errado numa tela, quem usa só pode ver um texto fixo, escrito por nós, em português. A tela nunca pode mostrar nem registrar o **texto cru do erro**: ele é técnico, vem do navegador ou de uma biblioteca e pode carregar pedaço do arquivo do paciente. A `REL-FIX-027` pôs um teste automático (o "guardrail") que lê o código de todas as telas e reprova se alguém, num ajuste futuro, voltar a mostrar ou gravar o erro cru.

Depois de pronta, o `@qa` tentou **driblar** esse teste de propósito (as "burlas") e **estragar o próprio teste** em onze pontos para ver se alguém reclamava (os "mutantes"). Resultado: seis burlas passam sem aviso e onze estragos do teste passam com tudo verde. **Nenhuma dessas formas existe no código de hoje** (conferido: zero ocorrências). O risco é de manutenção: quem escrever uma tela de erro de um jeito um pouco diferente do usual continua com o CI verde, e quem mexer no próprio teste sem querer o enfraquece sem ninguém ver. Esta story só **acrescenta testes**; nenhuma linha de produção muda.

### No código (conferido por leitura e por execução, `417ed2b`)

O guardrail é `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (1161 linhas, 16 testes, 53 asserções). Ele roda o verificador por AST (`typescript`) sobre cada arquivo `.ts`/`.tsx` de `web/src/components`, `web/src/hooks` e `web/src/app` menos `web/src/app/api`, e só aceita uma lista fechada de usos da variável de erro. Hoje o alcance tem 118 arquivos lidos (63 em `components`, 3 em `hooks`, 52 em `app`) e **zero** problemas. Só pode importar `node:*` e `typescript` (`guardrails-sem-import.test.ts`, 3 testes).

Pontos do verificador que esta story toca (todos em `erros-nos-componentes.test.ts`):

| O quê | Linha | Estado de hoje |
|---|---|---|
| `NEXT_BOUNDARY` (fronteira de erro do Next) | `:136` | `/^src\/app\/(?:.*\/)?(?:global-)?error\.tsx$/`: só `.tsx` |
| `BOUNDARY_METHODS` | `:134` | `getDerivedStateFromError`, `componentDidCatch` |
| Fronteira de classe (método ou propriedade com função literal) | `:303-310` | só o **1º** parâmetro vira variável de erro; só `MethodDeclaration` e `PropertyDeclaration` |
| `react-error-boundary` | `:312-314` | só `ImportDeclaration` |
| Fronteira do Next: função exportada por padrão e `{ error }` | `:331-342` (`:332-333` exige `export` e `default`; `:336` acha o elemento chamado `error`) | falha fechado se não achar |
| `B1`/`B2`/`B3` (`error.digest`, `error.name` em console, `[error]` de `useEffect`) | `:376-391` | só dentro da fronteira do Next |
| `PROMISE_MEMBERS` | `:141`, `:316-318` | `catch`, `then`, `allSettled` |
| `UNWATCHED_CODE` (extensões que reprovam sem leitura) | `:63` | `js`, `jsx`, `mjs`, `cjs`, `mts`, `cts` |
| Mínimos por pasta | `:43-47` | `src/components` 40, `src/hooks` 3, `src/app` 40 |
| `STORY_FILES` do AC24 (b) (sem invisível literal) | `:1132-1138` | cinco arquivos (três testes e a story e o gate da `REL-FIX-027`) |
| Burlas (`evasions()`) e legítimos | `:534-679`, `:691-718` | 106 burlas e 12 legítimos; nenhuma das abaixo |

### Estado de hoje, medido

**Método.** Para cada burla do `TEST-RF27-05`, o arquivo foi escrito **de verdade** numa cópia `git archive HEAD` própria e rodaram, na ordem: o teste inteiro com `guardrails-sem-import` (19 testes), `npm run typecheck`, `npm run lint` e `npm test` (base: 1900/1900, lint 0, typecheck 0). **"Passa" = o guardrail fica verde com o arquivo plantado.** Para cada mutante do `TEST-RF27-06`, o teste foi alterado (um por vez) na cópia, rodado com `guardrails-sem-import` e depois com `typecheck`, `lint` e `npm test` inteiros. **"Vivo" = tudo verde.**

**Burlas do `TEST-RF27-05`** (arquivo real, cópia por burla):

| # | Burla (arquivo plantado) | Guardrail | `typecheck` | `lint` | `npm test` | Resultado |
|---|---|---|---|---|---|---|
| 1 | `Fronteira.getDerivedStateFromError = (error: unknown) => ({ msg: String(error) })` depois da classe | passa (19/19) | **acusa** (TS2339: a propriedade não existe em `typeof Fronteira`) | 0 | 1900/1900 | barrada **só pelo `typecheck`** nesta forma |
| 1b | a mesma atribuição com `(Fronteira as unknown as { getDerivedStateFromError: unknown })` | passa | 0 | **acusa** (`as unknown as` proibido, ITER-004 AC11) | 1900/1900 | barrada só pelo `lint` |
| 1c | `Object.assign(Fronteira, { getDerivedStateFromError: (error: unknown) => ({ msg: String(error) }) })` | passa | 0 | 0 | 1900/1900 | **passa em tudo** (não está na linha B-76; o gate só acusa o mixin com método) |
| 2 | `componentDidCatch(_e, info) { console.error('t', info.componentStack) }` | passa | 0 | 0 | 1900/1900 | **passa em tudo** |
| 3 | `src/app/x/error.ts` (sem JSX) com `createElement('p', null, error.message)` | passa | 0 | 0 | 1900/1900 | **passa em tudo** |
| 4 | `export { ErrorBoundary } from 'react-error-boundary'` | passa | **acusa** (TS2307: pacote ausente) | 0 | 1900/1900 | barrada pelo `typecheck` enquanto o pacote não estiver em `web/package.json` |
| 5 | `import('react-error-boundary')` dinâmico | passa | **acusa** (TS2307) | 0 | 1900/1900 | idem |
| 6 | `export const mixin = { get componentDidCatch() { return (error: unknown) => console.error(error) } }` | passa | 0 | 0 | 1900/1900 | **passa em tudo** |

Em memória (`errorUseProblems` direto, sem arquivo), também passam sem acusação: `Fronteira['getDerivedStateFromError'] = …`, `componentDidCatch(_e, info)` com `this.setState({ msg: String(info.componentStack) })`, `src/app/global-error.ts` com `String(error)`, `export * from 'react-error-boundary'`, `require('react-error-boundary')` e `static get getDerivedStateFromError() { … }` em classe.

**A afirmação "nenhum caso existe hoje" confere.** `grep` em `web/src` e `web/package.json`: zero `getDerivedStateFromError`, `componentDidCatch`, `react-error-boundary` ou `ErrorBoundary`; só `src/app/error.tsx` e `src/app/global-error.tsx` casam `*error*` em `src/app`; zero `allSettled`; zero `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts` em `components`, `hooks` e `app`. O verificador atual acusa **zero** nos 118 arquivos.

**Mutantes do `TEST-RF27-06`** (o gate lista A01 a A08, A14 a A16 pelo nome; **os scripts do `@qa` não estão nesta árvore**, então cada mutante foi **reconstruído** pelo `@sm` a partir da descrição do gate, no texto exato abaixo):

| Id | Mutação no verificador (de → para) | Arquivo de teste inteiro | `typecheck`/`lint`/`npm test` |
|---|---|---|---|
| A01 | `NEXT_BOUNDARY`: `(?:.*\/)?` removido (só a raiz de `src/app`) | **vive** (19/19) | 0 / 0 / 1900 |
| A02 | B2: `parent.name.text === 'name'` aceita também `'message'` | **vive** | 0 / 0 / 1900 |
| A03 | fronteira do Next: deixa de exigir `DefaultKeyword` no `export` | **vive** | 0 / 0 / 1900 |
| A04 | fronteira do Next: `pattern?.elements[0]` no lugar do elemento chamado `error` | **vive** | 0 / 0 / 1900 |
| A05 | `UNWATCHED_CODE` sem `mts` | **vive** | 0 / 0 / 1900 |
| A06 | `PROMISE_MEMBERS` sem `allSettled` | **vive** | 0 / 0 / 1900 |
| A07 | `STORY_FILES` sem o gate da `REL-FIX-027` | **vive** | 0 / 0 / 1900 |
| A08 | `STORY_FILES` sem a story da `REL-FIX-027` | **vive** | 0 / 0 / 1900 |
| A14 | mínimo de `src/hooks` de 3 para 0 | **vive** | 0 / 0 / 1900 |
| A15 | `getDerivedStateFromError`/`componentDidCatch` reconhecidos só por identificador (chave computada some) | **vive** | 0 / 0 / 1900 |
| A16 | B1 aceita também qualquer acesso a `error` dentro de expressão binária | **vive** | 0 / 0 / 1900 |

Os onze **sobrevivem** no arquivo de teste inteiro com `guardrails-sem-import` (19/19 em todos): a afirmação do gate confere. A16 é reconstrução livre (a descrição do gate é "B1 em expressão binária"); o resultado vale para esta forma. Na última coluna, `typecheck` e `lint` saem com 0 e `npm test` fecha 1900/1900 em **todos os onze** (cada um sozinho, restaurado depois): nada fora do arquivo de teste os vê.

**Reescrita sugerida pelo gate que não mata (achado novo).** Para A04 o gate sugere "`{ reset, error }` nessa ordem com `error.message`". Medido no protótipo: essa reescrita **sozinha não mata** o A04, porque com o 1º elemento (`reset`) como variável de erro, o `onClick={reset}` de `error.tsx` já é uma "uso não permitido" e o verificador estragado acusa mesmo assim, pelo motivo errado. Para matar é preciso trocar também `onClick={reset}` por uma função que não use `reset` (ver AC5).

### Divergências entre a linha B-76 do plano e o código desta árvore

1. **Burla 1 (atribuição):** a linha diz que passa "sem declaração". Na forma `F.getDerivedStateFromError = (error) => …` o **`typecheck` já barra** (TS2339), e com `as unknown as` o **`lint`** barra. Passa em tudo só por `Object.assign(F, { getDerivedStateFromError: … })` (1c), forma que a linha não cita.
2. **Burlas 4 e 5 (`react-error-boundary`):** a linha diz que passam. Passam pelo **guardrail**; hoje o **`typecheck` barra** porque o pacote não está em `web/package.json` (TS2307). Só passariam por inteiro depois de alguém adicionar a dependência (o que já exige revisão de `package.json`).
3. **Burlas 2, 3 e 6** passam em tudo, como a linha diz.
4. **Extras não listados na linha**, mesma causa e mesmo conserto: `Object.assign` com propriedade (1c), atribuição por colchetes, `static get` em classe, `require('react-error-boundary')`, `export *`, `global-error.ts` na raiz e `componentDidCatch` com `setState`.
5. **"Onze mutantes":** confere (A01 a A08, A14 a A16 são onze). O alcance medido hoje é 118 arquivos (o gate mediu 117; `src/components` ganhou um arquivo depois).
6. **0,1 d:** pouco para o que a linha pede (ver "Estimativa").

## Valor

Quem mexer no tratamento de erro das telas, ou no próprio teste, no futuro não enfraquece a regra "nunca mostrar nem gravar o erro cru" sem o CI avisar. Nenhum comportamento muda hoje: é seguro e barato fechar agora, porque o código de hoje não usa nenhuma dessas formas (ampliar a regra não custa nenhuma reescrita no app).

## Desenho por item (propostas do `@sm`; decisões na seção própria)

Regra de ouro: **uma reescrita em memória por burla, um autoteste por mutante, e uma regra do verificador só onde a burla é real**; o que ficar sem regra é **declarado** no comentário do teste com decisão escrita do `@po`. O protótipo (cópia fora da árvore) fez as três regras abaixo e um teste com 13 reescritas, 6 extensões, os mínimos e a lista de arquivos: sobre o código de hoje **zero acusações em 118 arquivos**; as 13 burlas em memória e as 11 do `TEST-RF27-06` **morrem**; o arquivo de teste fica verde (17 testes) e o gate da raiz também (`lint` 0, `typecheck` 0, `npm test` 1901/1901, "Piso de cobertura: OK.").

### `TEST-RF27-05` (burlas)

| Item | Recomendação | Regra (esboço, ~20 linhas no verificador) | Limite declarado |
|---|---|---|---|
| (1) `error.ts` e `global-error.ts` sem JSX | **Reescrita**: `NEXT_BOUNDARY` passa a `…error\.tsx?$` (a única linha existente editada). Controle: o fonte real de `error.tsx` lido como `src/app/x/error.ts` dá `[]`. | `:136` | `parse()` já trata `.ts` (`ScriptKind.TS`). |
| (2) e (5) atribuição e acessor | **Reescrita**, uma regra só: `getDerivedStateFromError`/`componentDidCatch` só valem como **método ou propriedade de classe**; como membro (`F.x = …`, `F['x'] = …`), acessor `get`/`set` (em classe ou objeto) ou chave de objeto literal (`Object.assign(F, { x: … })`) reprova com mensagem própria (falha fechado). | novo bloco no laço de `:245-329` | Falso positivo possível em leitura legítima como `Classe.getDerivedStateFromError` fora de teste: nenhum hoje (zero ocorrências). |
| (3) 2º parâmetro de `componentDidCatch` | **Reescrita** (recomendada) ou **limite L8** (D1). Reescrita: o 2º parâmetro vira variável de erro, então `info.componentStack` em `console.*` ou `setState` reprova; `info` não usado passa; 2º parâmetro desestruturado ou com `...` reprova. | ao lado de `:303-310` | Qualquer uso de `info` reprova (falha fechado). Quem quiser logar a pilha de componentes precisa de story e função da lista. |
| (4) `react-error-boundary` por reexport ou `import()` | **Reescrita**: `export … from`, `export * from`, `import('react-error-boundary')` e `require('react-error-boundary')` reprovam como o `import` de hoje. | ao lado de `:312-314` | Só o literal exato do pacote; importar por variável cai no L4 (ofuscação). Outra biblioteca de fronteira continua no L6. |

### `TEST-RF27-06` (mutantes vivos)

Cada um tem uma reescrita ou autoteste **que passa no verificador de hoje** e **falha com o mutante** (provado no protótipo, mutante por mutante):

| Mutante | O que prende | Autoteste |
|---|---|---|
| A01 | `error.tsx` aninhado | `src/app/(g)/sub/error.tsx` com o fonte real e `Ref: {error.message}` |
| A02 | B2 só `error.name` | `error.tsx` com `type: error.message,` no objeto do `console.error` |
| A03 | fronteira do Next exige `export default` | `export function Aux({ error })` antes da função exportada por padrão, e `error.message` nesta |
| A04 | o elemento chamado `error`, não o 1º | `{ reset, error }` nessa ordem, `error.message` e `onClick={reset}` trocado por `onClick={() => undefined}` |
| A05 | `.mts` na lista | `scanTree` sobre `src/components/x/Falso.<ext>` para as seis extensões (`js`, `jsx`, `mjs`, `cjs`, `mts`, `cts`); o teste `.jsx` de hoje fica |
| A06 | `allSettled` desestruturado | `const { allSettled } = Promise; void allSettled` em `LocalExtractionReview.tsx` |
| A07, A08 | a lista do AC24 (b) tem o gate e a story | `deepEqual(STORY_FILES, [cinco caminhos literais])` (plantar invisível no arquivo real não exercita a lista) |
| A14 | mínimo de `src/hooks` | `deepEqual(MIN_SCOPE_FILES, { 'src/components': 40, 'src/hooks': 3, 'src/app': 40 })` |
| A15 | chave computada de fronteira | `static ['getDerivedStateFromError'](error: unknown) { return { msg: String(error) } }` |
| A16 | B1 só `error.digest` | `Ref: {error.digest + error.message}` |

**Limite honesto do desenho.** Os `deepEqual` de A07, A08 e A14 são "testes de detector de mudança": quem acrescentar uma pasta ou um arquivo à lista tem de atualizar o teste junto. É o preço de prender a constante; a alternativa é declarar A07, A08 e A14 como limite (D4).

## Critérios de Aceitação

Regra comum: cada item entra **por acréscimo** (nenhuma asserção removida ou afrouxada; a única linha existente editada é `NEXT_BOUNDARY`, AC1) e o nome do teste novo começa por `REL-FIX-041 ACn`.

1. **AC1 (TEST-RF27-05 (1)):** `NEXT_BOUNDARY` casa `error.ts` e `global-error.ts` (na raiz e aninhados). `errorUseProblems('src/app/x/error.ts', <fonte real de error.tsx com 'Ref: {error.digest}' trocado por 'Ref: {error.message}'>)` acusa; `errorUseProblems('src/app/x/error.ts', <fonte real de error.tsx sem edição>)` devolve `[]`; idem para `global-error`.
2. **AC2 (TEST-RF27-05 (2) e (5)):** nome de fronteira só como método ou propriedade de classe. Acusadas: `F.getDerivedStateFromError = …`, `F['getDerivedStateFromError'] = …`, `Object.assign(F, { getDerivedStateFromError: … })`, `get componentDidCatch()` em objeto literal, `static get getDerivedStateFromError()` em classe. Os dois legítimos existentes (`getDerivedStateFromError` sem usar o erro; `componentDidCatch` logando só o tipo) continuam `[]`.
3. **AC3 (TEST-RF27-05 (3), conforme D1):** o 2º parâmetro de `componentDidCatch` é variável de erro: `console.error('t', info.componentStack)` e `this.setState({ msg: String(info.componentStack) })` acusados; `componentDidCatch(_e, info)` sem usar `info` devolve `[]`; 2º parâmetro desestruturado acusado. Se D1 = limite, este AC vira "L8 escrito no comentário do teste, letra a letra da decisão".
4. **AC4 (TEST-RF27-05 (4)):** `export { ErrorBoundary } from 'react-error-boundary'`, `export * from 'react-error-boundary'`, `import('react-error-boundary')` e `require('react-error-boundary')` acusados. Controle: `import('./FreeChartsView')` (como em `FreeDashboard.tsx:10`) e o fonte real de `FreeDashboard.tsx` devolvem `[]`.
5. **AC5 (TEST-RF27-06, A01 a A04):** os quatro autotestes da tabela passam sobre o verificador de hoje (acusam) e **falham** com cada mutante. No A04 o caso troca `onClick={reset}` (sem isso o mutante não morre).
6. **AC6 (TEST-RF27-06, A05, A06, A15, A16):** idem, com os autotestes da tabela; A05 cobre as seis extensões.
7. **AC7 (TEST-RF27-06, A07, A08, A14):** `deepEqual` da lista `STORY_FILES` e dos mínimos `MIN_SCOPE_FILES`, ou limite declarado (D4). Com o mutante aplicado, o teste falha.
8. **AC8 (zero ocorrências hoje, sem exceção nova):** `scanTree` sobre o alcance real devolve `[]` com as regras novas (118 arquivos lidos); nenhum nome de arquivo ou de função entra numa lista de exceção; os mínimos 40/3/40 e as três âncoras seguem.
9. **AC9 (nada removido, pulado nem afrouxado):** `git diff -U0` do arquivo de teste mostra só linhas `+`, exceto a linha de `NEXT_BOUNDARY`; nenhum `skip`, `todo` ou `only`; `grep -c '^test('` sobe de 16 para **pelo menos 17**; as 106 burlas e os 12 legítimos de hoje seguem nos mesmos testes, sem edição; o mínimo de 40 reescritas em `evasions()` e a regra de nomes únicos seguem verdes.
10. **AC10 (escopo):** `git diff --stat` do trabalho mostra só o arquivo de teste e esta story (mais o gate do `@qa` e a linha do plano, que não são do `@dev`). **Nenhum** arquivo de `web/src`, `supabase/`, `.aiox-core/`, `web/package.json` ou outro teste muda.
11. **AC11 (regra da casa):** `guardrails-sem-import.test.ts` verde sem edição; o arquivo de teste continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` e mantém o cabeçalho de guardrail (`:1-5`); o comentário de limites (`:7-14`) ganha só linhas novas se alguma decisão do `@po` for "limite" (D1, D4).
12. **AC12 (sem caractere invisível literal):** nenhum arquivo tocado (o teste e esta story) tem caractere invisível literal, **inclusive o AC4 e o texto desta story**. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]' <arquivos>` sem saída. O `AC24 (b)` do próprio teste cobre o arquivo de teste.
13. **AC13 (cada mutante e cada burla morre):** em cópia `git archive HEAD` fora da árvore, **um por vez**, com restauração: os onze mutantes (A01 a A08, A14 a A16, texto exato da tabela) deixam o **arquivo de teste** vermelho; as burlas 1 a 6 (e as extras do AC2 e AC4) são acusadas por `errorUseProblems` em memória. Registrar `pass/tests` e o teste que falhou.
14. **AC14 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; o total de testes passa de 1900 para **pelo menos 1901** (base medida em `417ed2b`; a diferença, não o total absoluto, vale se outra story entrar antes). Cobertura não muda (arquivo de teste não conta, cabeçalho do arquivo).
15. **AC15 (sem PII, sem efeito colateral):** as amostras são código sintético (nenhum nome, e-mail, CPF, telefone, texto clínico ou path de storage); nenhum `console.*` novo fora das amostras; nenhum arquivo escrito fora de `web/tests/unit/`.

## Mutantes que `@dev` e `@qa` devem matar

Diffs sobre `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Os textos abaixo valem para o arquivo **de hoje**; depois da edição do AC1, a âncora do A01 passa a ser `error\.tsx?$/`, e a do A15 o trecho `(ts.isMethodDeclaration(node) || ts.isPropertyDeclaration(node)) && BOUNDARY_METHODS.has(staticName(node.name) ?? '')` (o novo bloco do AC2 repete `BOUNDARY_METHODS.has(…)`).

| Id | De | Para | Fecha em |
|---|---|---|---|
| A01 | `(?:.*\/)?(?:global-)?error\.tsx$/` | `(?:global-)?error\.tsx$/` (raiz apenas) | AC5 |
| A02 | `if (direct && parent.name.text === 'name') {` | `if (direct && (parent.name.text === 'name' \|\| parent.name.text === 'message')) {` | AC5 |
| A03 | `hasModifier(statement, ts.SyntaxKind.ExportKeyword) && hasModifier(statement, ts.SyntaxKind.DefaultKeyword))` | `hasModifier(statement, ts.SyntaxKind.ExportKeyword))` | AC5 |
| A04 | `pattern?.elements.find((candidate) => staticName(candidate.propertyName ?? candidate.name) === 'error')` | `pattern?.elements[0]` | AC5 |
| A05 | `(?:js\|jsx\|mjs\|cjs\|mts\|cts)` | `(?:js\|jsx\|mjs\|cjs\|cts)` | AC6 |
| A06 | `new Set(['catch', 'then', 'allSettled'])` | `new Set(['catch', 'then'])` | AC6 |
| A07 | a linha do gate (`'../docs/qa/gates/REL-FIX-027-…yml',`) em `STORY_FILES` | removida | AC7 |
| A08 | a linha da story (`'../docs/stories/REL-FIX-027.…md',`) em `STORY_FILES` | removida | AC7 |
| A14 | `'src/hooks': 3,` (em `MIN_SCOPE_FILES`) | `'src/hooks': 0,` | AC7 |
| A15 | `BOUNDARY_METHODS.has(staticName(node.name) ?? '')` (bloco de `:303`) | `ts.isIdentifier(node.name) && BOUNDARY_METHODS.has(node.name.text)` | AC6 |
| A16 | `if (direct && parent.name.text === 'digest') return true` | `if (direct && (parent.name.text === 'digest' \|\| ts.isBinaryExpression(parent.parent))) return true` | AC6 |

A12 do gate é equivalente (âncora `src/app/error.tsx` tirada de `SCOPE_ANCHORS`; o plantio (iii) exige o mesmo arquivo) e fica de fora. Mutantes novos que o `@dev` inventar para as regras novas entram na tabela do Dev Agent Record com `pass/tests`.

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, o gate da `REL-FIX-027` (`:360-399`, `:412-503`) e o arquivo de teste inteiro (`:1-463` é o verificador).
- [ ] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; confirmar a base: `erros-nos-componentes` mais `guardrails-sem-import` 19/19, `npm test` 1900/1900, lint 0, typecheck 0.
- [ ] **Vermelho (TEST-RF27-06, autotestes primeiro):** escrever os autotestes de A01 a A04, A05, A06, A15, A16, e os `deepEqual` de A07, A08 e A14 (todos **verdes** sobre o verificador de hoje, porque o verificador já está certo nesses pontos); aplicar cada mutante em cópia e ver **vermelho** (AC13). No A04, conferir que o caso com `onClick={reset}` trocado é o que mata.
- [ ] **Vermelho (TEST-RF27-05 (1)):** escrever AC1 (acusa `error.ts` com `error.message`; controle `[]`); ver vermelho com `NEXT_BOUNDARY` de hoje. Editar `NEXT_BOUNDARY` para `…error\.tsx?$`; ver verde.
- [ ] **Vermelho (TEST-RF27-05 (2), (5)):** escrever AC2 com as cinco burlas e os dois legítimos; ver vermelho nas burlas. Implementar a regra "nome de fronteira só como método ou propriedade de classe"; ver verde; o fonte real sem acusação.
- [ ] **Vermelho (TEST-RF27-05 (3)):** conforme D1: escrever AC3 e implementar o 2º parâmetro como variável de erro; ou escrever o L8 no comentário.
- [ ] **Vermelho (TEST-RF27-05 (4)):** escrever AC4 (quatro formas e dois controles); implementar reexport, `import()` e `require`; ver verde.
- [ ] Rodar `scanTree` sobre o alcance real: zero problemas (AC8). Se uma regra nova acusar código de hoje, **parar e avisar o `@po`**; não abrir exceção.
- [ ] Conferir AC9 a AC12 (`git diff -U0`, contagens, `rg` dos invisíveis).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Rodar os onze mutantes e as burlas em cópia, com restauração, e registrar (AC13).
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (mutantes com `pass/tests` e o teste que falhou).

## Riscos

1. **Falso positivo em código legítimo de amanhã.** As regras novas falham fechado: (a) `componentDidCatch(error, info)` que usa `info.componentStack` reprova (AC3); (b) ler ou atribuir `getDerivedStateFromError`/`componentDidCatch` fora de método ou propriedade de classe reprova (AC2), por exemplo um mixin ou um teste que importe o componente; (c) `require('react-error-boundary')` e reexport reprovam mesmo em wrapper legítimo (AC4). Hoje: zero ocorrências em 118 arquivos. Se aparecer caso real, a saída é a story da função da lista, não uma exceção por arquivo.
2. **Teste que passa pela razão errada.** O A04 do gate (`{ reset, error }`) só morre se `reset` ficar sem uso; os autotestes devem afirmar o **problema acusado** (`problems.length > 0` e o motivo esperado), não só "o teste ficou vermelho". Conferir, por mutante, que o vermelho vem do autoteste previsto.
3. **Detector de mudança** (A07, A08, A14): `deepEqual` de constante obriga a atualizar o teste quando a lista ou o mínimo mudar de propósito. Aceitável; declarado.
4. **A16 e os demais mutantes reconstruídos.** Os scripts do `@qa` não estão nesta árvore; se o texto do mutante do `@qa` for outro, o autoteste precisa matar o dele também. O `@qa` confere no gate.
5. **O `typecheck` já barra as burlas 1 (forma ingênua), 4 e 5.** Isso **não** dispensa a regra: o `typecheck` muda com a dependência ou com `declare`, e o guardrail é a defesa independente. Mas explica por que a prioridade é baixa.
6. **Caractere invisível.** A story e o teste novo não carregam nenhum; o risco é de edição futura (ferramentas convertem `\u` em literal). AC12 pede conferência por comando.
7. **Contagem de testes na base muda sozinha** se outra story entrar antes: o AC14 usa "pelo menos" e a diferença.

## Fora de escopo

- Qualquer mudança em `web/src`, `web/package.json` ou outro teste. Em particular **não** adicionar nem remover `react-error-boundary`.
- `UX-RF27-01` (corpo que não é JSON usa a reserva), já aceito pelo `@po` na `REL-FIX-027`; `INFO-RF27-01` a `INFO-RF27-03` (falsos positivos que falham fechado, aceitos e declarados no L5).
- Provas em navegador (`COND-RF27-02`, com o dono, junto da A-09).
- Mutantes ou burlas novos do `@qa` sobre as regras que esta story criar: seguem o fluxo normal do gate (nova pendência, não retrabalho desta story).
- Editar o plano, os gates ou `.aiox-core/` (são do orquestrador e do `@qa`).

## Não conferido (registro do `@sm`)

- **Os mutantes originais do `@qa`:** reconstruídos pela descrição do gate; A16 em especial é interpretação.
- **`npm run check:predeploy` e `check:migrations`:** não rodados (nada de `supabase/` nem de `web/src` muda).
- **CI e E2E:** não rodados; só testes unitários em cópia. Plataformas além de Linux e Node 22.23.5.
- **Burlas com o pacote `react-error-boundary` realmente instalado:** não medido (o pacote não está em `web/package.json` e não instalei nada).
- **O protótipo do verificador** (três regras, 60 linhas) foi feito para provar o desenho; **não** é a implementação. Nomes, mensagens e posição no arquivo ficam a cargo do `@dev`.
- **Efeito em tela:** nenhum (só teste).

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma migration tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, sem rota, sem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **nada em produção**: só teste, sem runbook, sem credencial; (7) **sem PII em logs**: as amostras são código sintético e a story só reforça a regra de não registrar o motivo do erro. Constituição: story-driven (Art. III), sem invenção (Art. IV: cada AC traça ao gate, à linha B-76 ou à medição), qualidade primeiro (Art. V).

## Decisões abertas para o @po (propostas do `@sm`)

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | 2º parâmetro de `componentDidCatch` (`info.componentStack`): (**a**) tratar como variável de erro (AC3); (**b**) declarar limite L8 no comentário do teste. | **(a)** | Zero acusação hoje; falha fechado; a pilha de componentes pode trazer nomes de componente e, em desenvolvimento, caminhos de arquivo (gate). Custa ~6 linhas. |
| D2 | Nome de fronteira (`getDerivedStateFromError`/`componentDidCatch`) só como método ou propriedade de classe, cobrindo também `Object.assign` com propriedade, `static get` e atribuição por colchetes (extras além da linha B-76)? | **Sim**, uma regra só | Mesma causa; a forma `Object.assign` passa em tudo hoje (1c); sem custo extra de regra. |
| D3 | `react-error-boundary`: incluir `require()` e `export *` além de reexport nomeado e `import()`? | **Sim** | Mesma regra, mais duas formas; nenhuma ocorrência hoje. |
| D4 | A07, A08 e A14: (**a**) `deepEqual` das constantes (detector de mudança); (**b**) declarar como limite. | **(a)** | Custa três linhas e prende o que o AC24 (b) e o mínimo prometem; o gate recomenda o `deepEqual` da lista. |
| D5 | Acrescentar esta story (`REL-FIX-041`) e o gate dela à lista `STORY_FILES` do AC24 (b)? | **Não** | O gate da 041 ainda não existe; a lista é da 027. A story já pede a conferência por `rg` (AC12). |
| D6 | Estimativa. | **0,15 d** (o plano diz 0,1 d) | Ver "Estimativa". |
| D7 | Abrir a linha **B-96** no plano para o que o `@po` decidir **não** fazer (por exemplo, D1 = limite e D4 = limite)? | **Não abrir** | Declarar no comentário do teste, com a decisão escrita, fecha o item (a própria linha B-76 aceita isso). B-96 só se o `@po` quiser adiar algo medido. |
| D8 | Ficam fora desta story os achados novos que o `@qa` fizer sobre as regras novas (pendência nova, não retrabalho)? | **Sim** | Evita a espiral de "gate acha mutante no código novo" que a 031 e a 038 mostraram; o gate registra e o `@po` decide. |

## Estimativa

O plano diz **0,1 d**. O `@sm` propõe **0,15 d**, por três motivos medidos: (1) são **três regras novas** no verificador (nome de fronteira, 2º parâmetro, módulo proibido) mais uma linha editada, ~20 linhas de verificador; (2) são **13 autotestes de reescrita, 6 extensões, 2 `deepEqual`** (~60 linhas de teste), com os controles de falso positivo; (3) o AC13 pede **onze mutantes e as burlas** um por vez, e cada rodada completa do `npm test` leva cerca de 1 minuto neste ambiente (a bateria dos onze fica em ~15 minutos de relógio). Se D1 = limite (b) e D4 = limite (b), cai para **0,1 d**. Não cabe em 0,1 d com tudo.

## Texto proposto para o plano

(Para o orquestrador colar depois que o `@po` decidir; **não** editado aqui.) Linha B-76 a reescrever depois do merge, com os dois números do gate:

> **Implementada em `<data>`** (story `REL-FIX-041`, `@po` GO `<n>/10`; gate `<resultado>`), só teste: guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` fecha as seis burlas do `TEST-RF27-05` (fronteira do Next em `error.ts`/`global-error.ts`, atribuição, acessor e chave de objeto com nome de fronteira, 2º parâmetro de `componentDidCatch`, `react-error-boundary` por reexport, `import()` e `require`) e mata os onze mutantes do `TEST-RF27-06`, com `<d1>` e `<d4>`; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes (`<total>`). Sem prova em navegador (nada de tela muda).

Divergências que a linha antiga carregava e esta story corrige: as burlas 1 (forma ingênua), 4 e 5 já eram barradas pelo `typecheck` ou pelo `lint`; a 1c (`Object.assign` com propriedade) passava em tudo e não estava na linha.

## File List (prevista)

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (M): `NEXT_BOUNDARY` editada; três regras novas no verificador; autotestes dos onze mutantes e das burlas; sem remoção.
- `docs/stories/REL-FIX-041.guardrail-dos-componentes-fecha-fronteiras-e-mutantes-vivos-so-testes.md` (A, esta story; o `@dev` só marca caixas, File List e Dev Agent Record).
- No fim, fora do `@dev`: o gate do `@qa` (`docs/qa/gates/REL-FIX-041-…yml`) e a linha B-76 do plano (orquestrador).

## File List

(A preencher pelo `@dev`.)

## Dev Agent Record

(A preencher pelo `@dev`: contagens antes e depois, vermelho, verde, mutantes com `pass/tests`, gate de saída, não conferido.)

## Change Log

| Data | Quem | Mudança |
|---|---|---|
| 2026-12-08 | `@sm` (River) | Story criada em Draft a partir da linha B-76 e do gate da `REL-FIX-027` (iteração 2), com reprodução por execução em cópia de `417ed2b`, protótipo descartável do desenho e decisões D1 a D8 para o `@po`. |
