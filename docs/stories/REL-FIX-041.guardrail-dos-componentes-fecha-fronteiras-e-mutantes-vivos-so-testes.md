# REL-FIX-041 — Guardrail dos componentes: fecha as burlas e os mutantes vivos da iteração 2 da REL-FIX-027 (só testes)

**Status:** Done (2026-12-08; mesclada pelo PR #106, merge `136d8b7`; gate do `@qa` CONCERNS, não bloqueante, com adiamento para a B-96 por decisão do `@po`; CI do PR: run `47973413262` (`pull_request`, cabeça `4576662`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1969 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-76** de `docs/plano-conclusao-2026-12.md:134`; achados `TEST-RF27-05` e `TEST-RF27-06` (low, não bloqueantes) do gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (`issues:` em `:360-399`; `iteracao_2` em `:412-503`; `next_steps` em `:544-547`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,15 d** (D6 do `@po`; o plano dizia 0,1 d). Baixa prioridade.
**Dependência:** `REL-FIX-027` (B-65, Done, no `main`). Árvore do levantamento: `main` em `417ed2b`. O `main` remoto está em `ea9bc4c` ou adiante e o `@dev` rebaseia: entre `417ed2b` e `ea9bc4c` só mudaram o plano e `web/src/components/ferramentas/ControlePesoTool.tsx`; o `@po` conferiu em cópia de `ea9bc4c` que o guardrail de hoje fica 16/16 e que o desenho decidido dá zero problemas nos 118 arquivos lidos.
**Numeração:** `REL-FIX-041` indicada pelo orquestrador. Linha nova no plano: **nenhuma** (D7 decidida pelo `@po`; a B-96 não é aberta). Quem reescreve a linha B-76 é o orquestrador (ver "Texto proposto para o plano").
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
| A14 | mínimo de `src/hooks` | ~~`deepEqual(MIN_SCOPE_FILES, …)`~~ substituído pela D4 do `@po`: cada mínimo pelo menos 40, 3 e 40 (AC7) |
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
| A07, A08 | a lista do AC24 (b) tem o gate e a story | ~~`deepEqual(STORY_FILES, …)`~~ substituído pela D4 do `@po`: `STORY_FILES.includes(caminho)` para os cinco caminhos (AC7) |
| A14 | mínimo de `src/hooks` | ~~`deepEqual(MIN_SCOPE_FILES, …)`~~ substituído pela D4 do `@po`: cada mínimo pelo menos 40, 3 e 40 (AC7) |
| A15 | chave computada de fronteira | `static ['getDerivedStateFromError'](error: unknown) { return { msg: String(error) } }` |
| A16 | B1 só `error.digest` | `Ref: {error.digest + error.message}` |

**Limite honesto do desenho.** Os `deepEqual` de A07, A08 e A14 são "testes de detector de mudança": quem acrescentar uma pasta ou um arquivo à lista tem de atualizar o teste junto. É o preço de prender a constante; a alternativa é declarar A07, A08 e A14 como limite (D4). **Decidido pelo `@po` (D4): nem um nem outro; asserção de piso.**

## Critérios de Aceitação

Regra comum: cada item entra **por acréscimo** (nenhuma asserção removida ou afrouxada; a única linha existente editada é `NEXT_BOUNDARY`, AC1) e o nome do teste novo começa por `REL-FIX-041 ACn`.

1. **AC1 (TEST-RF27-05 (1)):** `NEXT_BOUNDARY` casa `error.ts` e `global-error.ts` (na raiz e aninhados). `errorUseProblems('src/app/x/error.ts', <fonte real de error.tsx com 'Ref: {error.digest}' trocado por 'Ref: {error.message}'>)` acusa; `errorUseProblems('src/app/x/error.ts', <fonte real de error.tsx sem edição>)` devolve `[]`; idem para `global-error`.
2. **AC2 (TEST-RF27-05 (2) e (5); ampliado pelo `@po`, D2):** nome de fronteira (`getDerivedStateFromError`, `componentDidCatch`) só como chave de método ou propriedade de **classe**, inclusive quando aparece como **texto literal** (string ou template sem substituição). Acusadas: `F.getDerivedStateFromError = …`, `F['getDerivedStateFromError'] = …`, `Object.assign(F, { getDerivedStateFromError: … })`, `Object.assign(F, { getDerivedStateFromError })` (abreviada), `get componentDidCatch()` em objeto literal, `static get getDerivedStateFromError()` e `set componentDidCatch(v)` em classe, e as três formas que o `@po` achou passando em tudo (guardrail, `typecheck`, `lint` e `npm test`): `Object.defineProperty(F, 'getDerivedStateFromError', { value: (error: unknown) => … })`, `Reflect.set(F, 'getDerivedStateFromError', (error: unknown) => …)` e `const K = 'getDerivedStateFromError'` com `static [K](error: unknown) { … }`. Continuam `[]`: os dois legítimos existentes (`getDerivedStateFromError` sem usar o erro; `componentDidCatch` logando só o tipo), `static 'getDerivedStateFromError'() { … }` e `static ['getDerivedStateFromError'](…)` como chave de classe (estes seguem como fronteira vigiada), o texto `'o getDerivedStateFromError do React'` (o nome dentro de texto maior) e um objeto com chaves parecidas (`componentDidCatchCount`, `getDerivedState`) e um tipo com `componentDidCatch?: () => void` (assinatura de tipo).
3. **AC3 (TEST-RF27-05 (3), conforme D1):** o 2º parâmetro de `componentDidCatch` é variável de erro: `console.error('t', info.componentStack)` e `this.setState({ msg: String(info.componentStack) })` acusados; `componentDidCatch(_e, info)` sem usar `info` devolve `[]`; 2º parâmetro desestruturado acusado. Se D1 = limite, este AC vira "L8 escrito no comentário do teste, letra a letra da decisão".
4. **AC4 (TEST-RF27-05 (4); ampliado pelo `@po`, D3):** `export { ErrorBoundary } from 'react-error-boundary'`, `export * from 'react-error-boundary'`, `import('react-error-boundary')` (também com template sem substituição), `require('react-error-boundary')`, `import EB = require('react-error-boundary')` e o **subcaminho** `react-error-boundary/<algo>` em `import`, `export … from`, `import()` e `require` acusados. Controles `[]`: `import('./FreeChartsView')` (como em `FreeDashboard.tsx:10`), o fonte real de `FreeDashboard.tsx`, `import x from 'react-error-boundary-x'` (outro pacote com prefixo parecido) e o texto `'react-error-boundary'` como valor de propriedade de objeto (não é import).
5. **AC5 (TEST-RF27-06, A01 a A04):** os quatro autotestes da tabela passam sobre o verificador de hoje (acusam) e **falham** com cada mutante. No A04 o caso troca `onClick={reset}` (sem isso o mutante não morre; o `@po` confirmou por execução) e afirma o **motivo**: todo problema devolvido cita `error.message` (assim o vermelho não vem de `reset`).
6. **AC6 (TEST-RF27-06, A05, A06, A15, A16):** idem, com os autotestes da tabela; A05 cobre as seis extensões.
7. **AC7 (TEST-RF27-06, A07, A08, A14; forma decidida pelo `@po`, D4):** asserção de **piso**, não de igualdade: cada um dos cinco caminhos de hoje está em `STORY_FILES` (`STORY_FILES.includes(caminho)`, um por um, com o caminho na mensagem) e cada mínimo de `MIN_SCOPE_FILES` é **pelo menos** o de hoje (`src/components` 40, `src/hooks` 3, `src/app` 40). Com A07, A08 ou A14 aplicado, o teste falha; acrescentar arquivo à lista ou subir um mínimo não quebra o teste. Sem `deepEqual` dessas constantes.
8. **AC8 (zero ocorrências hoje, sem exceção nova):** `scanTree` sobre o alcance real devolve `[]` com as regras novas (118 arquivos lidos); nenhum nome de arquivo ou de função entra numa lista de exceção; os mínimos 40/3/40 e as três âncoras seguem.
9. **AC9 (nada removido, pulado nem afrouxado):** `git diff -U0` do arquivo de teste mostra só linhas `+`, exceto a linha de `NEXT_BOUNDARY`; nenhum `skip`, `todo` ou `only`; `grep -c '^test('` sobe de 16 para **pelo menos 17**; as 106 burlas e os 12 legítimos de hoje seguem nos mesmos testes, sem edição; o mínimo de 40 reescritas em `evasions()` e a regra de nomes únicos seguem verdes.
10. **AC10 (escopo):** `git diff --stat` do trabalho mostra só o arquivo de teste e esta story (mais o gate do `@qa` e a linha do plano, que não são do `@dev`). **Nenhum** arquivo de `web/src`, `supabase/`, `.aiox-core/`, `web/package.json` ou outro teste muda.
11. **AC11 (regra da casa):** `guardrails-sem-import.test.ts` verde sem edição; o arquivo de teste continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` e mantém o cabeçalho de guardrail (`:1-5`); o comentário de limites (`:7-14`) ganha **uma** linha nova, L8, com o texto decidido pelo `@po` (ver "Decisões do `@po`", D2 e D3), e nenhuma outra linha dele muda.
12. **AC12 (sem caractere invisível literal):** nenhum arquivo tocado (o teste e esta story) tem caractere invisível literal, **inclusive o AC4 e o texto desta story**. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]' <arquivos>` sem saída. O `AC24 (b)` do próprio teste cobre o arquivo de teste.
13. **AC13 (cada mutante e cada burla morre):** em cópia `git archive HEAD` fora da árvore, **um por vez**, com restauração: os onze mutantes (A01 a A08, A14 a A16, texto exato da tabela) e os três das regras novas (M1 a M3) deixam o **arquivo de teste** vermelho, cada um pelo autoteste previsto; as burlas 1 a 6, as extras do AC2 e do AC4 e as cinco do `@po` (B-PO1 a B-PO5 em "Decisões do `@po`") são acusadas por `errorUseProblems` em memória. Registrar `pass/tests` e o teste que falhou.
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

Mutantes das regras novas (decididos pelo `@po`; o texto exato depende de como o `@dev` escrever a regra, então vale a **intenção**; mortos no protótipo do `@po` pelo autoteste indicado):

| Id | Mutação | Fecha em |
|---|---|---|
| M1 | o 2º parâmetro de `componentDidCatch` deixa de virar variável de erro (não entra em `scopes`) | AC3 (`console.error('t', info.componentStack)`) |
| M2 | a regra do nome de fronteira como texto literal some (ou deixa de reprovar) | AC2 (`Object.defineProperty(F, 'getDerivedStateFromError', …)`) |
| M3 | o subcaminho `react-error-boundary/<algo>` passa a ser comparado por igualdade com o nome do pacote | AC4 (`export { ErrorBoundary } from 'react-error-boundary/dist/x'`) |

A12 do gate é equivalente (âncora `src/app/error.tsx` tirada de `SCOPE_ANCHORS`; o plantio (iii) exige o mesmo arquivo) e fica de fora. Mutantes novos que o `@dev` inventar para as regras novas entram na tabela do Dev Agent Record com `pass/tests`.

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, o gate da `REL-FIX-027` (`:360-399`, `:412-503`) e o arquivo de teste inteiro (`:1-463` é o verificador).
- [x] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; confirmar a base: `erros-nos-componentes` mais `guardrails-sem-import` 19/19, `npm test` 1900/1900, lint 0, typecheck 0.
- [x] **Vermelho (TEST-RF27-06, autotestes primeiro):** escrever os autotestes de A01 a A04, A05, A06, A15, A16, e as asserções de piso de A07, A08 e A14 (AC7, sem `deepEqual`) (todos **verdes** sobre o verificador de hoje, porque o verificador já está certo nesses pontos); aplicar cada mutante em cópia e ver **vermelho** (AC13). No A04, conferir que o caso com `onClick={reset}` trocado é o que mata.
- [x] **Vermelho (TEST-RF27-05 (1)):** escrever AC1 (acusa `error.ts` com `error.message`; controle `[]`); ver vermelho com `NEXT_BOUNDARY` de hoje. Editar `NEXT_BOUNDARY` para `…error\.tsx?$`; ver verde.
- [x] **Vermelho (TEST-RF27-05 (2), (5)):** escrever AC2 com todas as burlas e todos os controles do AC2 (inclusive `defineProperty`, `Reflect.set` e chave por `const`); ver vermelho nas burlas. Implementar a regra "nome de fronteira só como chave de método ou propriedade de classe, também como texto literal"; ver verde; o fonte real sem acusação.
- [x] **Vermelho (TEST-RF27-05 (3)):** D1 (a): escrever AC3 e implementar o 2º parâmetro como variável de erro.
- [x] **Vermelho (TEST-RF27-05 (4)):** escrever AC4 (todas as formas e os controles); implementar reexport, `import()`, `require`, `import = require` e subcaminho; ver verde.
- [x] Escrever a linha L8 no comentário de limites, letra a letra da D2/D3 do `@po` (AC11).
- [x] Rodar `scanTree` sobre o alcance real: zero problemas (AC8). Se uma regra nova acusar código de hoje, **parar e avisar o `@po`**; não abrir exceção.
- [x] Conferir AC9 a AC12 (`git diff -U0`, contagens, `rg` dos invisíveis).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Rodar os onze mutantes, M1 a M3 e as burlas (inclusive B-PO1 a B-PO5) em cópia, com restauração, e registrar (AC13).
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (mutantes com `pass/tests` e o teste que falhou).

## Riscos

1. **Falso positivo em código legítimo de amanhã.** As regras novas falham fechado: (a) `componentDidCatch(error, info)` que usa `info.componentStack` reprova (AC3); (b) ler ou atribuir `getDerivedStateFromError`/`componentDidCatch` fora de método ou propriedade de classe reprova (AC2), por exemplo um mixin ou um teste que importe o componente; (c) `require('react-error-boundary')` e reexport reprovam mesmo em wrapper legítimo (AC4). Hoje: zero ocorrências em 118 arquivos. Se aparecer caso real, a saída é a story da função da lista, não uma exceção por arquivo.
2. **Teste que passa pela razão errada.** O A04 do gate (`{ reset, error }`) só morre se `reset` ficar sem uso; os autotestes devem afirmar o **problema acusado** (`problems.length > 0` e o motivo esperado), não só "o teste ficou vermelho". Conferir, por mutante, que o vermelho vem do autoteste previsto.
3. **Detector de mudança** (A07, A08, A14): resolvido pela D4 do `@po`: asserção de piso (`includes` e "pelo menos"), que mata os três mutantes sem quebrar quando a lista cresce ou um mínimo sobe. Resta o risco de alguém baixar o piso no próprio autoteste junto com a constante; isso aparece no diff e é assunto do `@qa`.
8. **Falso positivo aceito (falha fechado):** `super.componentDidCatch(…)` ou `this.componentDidCatch` passam a reprovar pela regra do AC2 (o primeiro já reprovava hoje ao repassar o erro). Nenhum caso hoje.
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

## Decisões do `@po` (prevalecem)

**Validação de 2026-12-08, `@po` (Pax). Nota 9/10: GO. Status: Ready.**

### Checklist de 10 pontos

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título | OK: diz o quê (guardrail dos componentes), o porquê (burlas e mutantes vivos da iteração 2) e o limite (só testes). |
| 2 | Descrição | OK: linguagem simples mais tabela de código com linhas conferidas pelo `@po` no arquivo de `417ed2b`. |
| 3 | ACs testáveis | OK depois do ajuste: cada AC tem amostra, resultado esperado e controle; o AC7 deixa de ser detector de mudança (D4). |
| 4 | Escopo | OK: um arquivo de teste mais esta story; `web/src`, `package.json` e outros testes fora (AC10). |
| 5 | Dependências | OK: `REL-FIX-027` Done; drift até `ea9bc4c` conferido (cabeçalho). |
| 6 | Estimativa | OK: 0,15 d, justificada (D6). |
| 7 | Valor | OK: fecha a regra "nunca mostrar nem gravar o erro cru" contra manutenção futura, sem custo no app. |
| 8 | Riscos | OK: falso positivo que falha fechado, teste que passa pela razão errada (A04), detector de mudança, mutantes reconstruídos. |
| 9 | Critério de pronto | OK: AC9, AC13 e AC14 com contagens e gate da raiz. |
| 10 | Alinhamento com o plano | Parcial: as divergências da linha B-76 foram achadas e corrigidas pelo `@sm`, mas o desenho do `@sm` deixava passar em tudo três burlas da mesma família (B-PO1 a B-PO3); corrigido aqui (D2). Desconto de 1 ponto. |

### Conferência por execução (cópias `git archive` fora da árvore, evidências em `po-b76/` do rascunho da sessão, não versionado)

- **Burlas 2, 3 e 6 passam em tudo:** confirmado. Plantadas como arquivo real numa cópia (`FronteiraInfo.tsx`, `src/app/pob76x/error.ts`, `mixin.ts`): guardrail mais `guardrails-sem-import` 19/19, `typecheck` 0, `lint` 0, `npm test` 1900/1900 com "Piso de cobertura: OK.".
- **Burlas 1, 4 e 5 barradas fora do guardrail:** confirmado. Guardrail 19/19, mas `typecheck` acusa TS2339 (atribuição) e TS2307 (reexport e `import()`); `lint` 0.
- **Os onze mutantes sobrevivem:** confirmado em cópia limpa: 19/19 em cada um.
- **O protótipo acusa as burlas, mata os mutantes e dá 0:** confirmado. O `@po` refez o protótipo (as três regras do `@sm`) e escreveu os autotestes da tabela num arquivo de cópia: os onze mutantes morrem, cada um pelo autoteste previsto; zero problemas nos 118 arquivos lidos (122 no alcance), em `417ed2b` e em `ea9bc4c`; gate da raiz na cópia: `typecheck` 0, `lint` 0, `npm test` 1911/1911, "Piso de cobertura: OK.".
- **A04:** confirmado o achado do `@sm`: `{ reset, error }` com `error.message` **sem** trocar `onClick={reset}` não mata o mutante; com a troca e a asserção do motivo, mata.

### Burlas próprias do `@po` (contra o protótipo do `@sm`)

| Id | Burla | Protótipo do `@sm` | Fora do guardrail | Decisão |
|---|---|---|---|---|
| B-PO1 | `Object.defineProperty(F, 'getDerivedStateFromError', { value: (error: unknown) => ({ msg: String(error) }) })` | passa | `typecheck` 0, `lint` 0: **passa em tudo** | fecha (D2) |
| B-PO2 | `Reflect.set(F, 'getDerivedStateFromError', (error: unknown) => …)` | passa | **passa em tudo** | fecha (D2) |
| B-PO3 | `const K = 'getDerivedStateFromError'` e `static [K](error: unknown) { … }` | passa | **passa em tudo** | fecha (D2) |
| B-PO4 | `import EB = require('react-error-boundary')` | passa | `typecheck` TS1202 e TS2307; `lint` (`no-require-imports`) | fecha (D3) |
| B-PO5 | `export { ErrorBoundary } from 'react-error-boundary/dist/…'` (subcaminho) | passa | `typecheck` TS2307 (pacote ausente) | fecha (D3) |

Acusadas já pelo protótipo (sem mudança de desenho): `info` desestruturado no corpo e no parâmetro, `componentDidCatch` como propriedade com seta ou `function` usando `info`, chave computada por template, `import()` por template, método `componentDidCatch` em objeto literal, `error.ts` aninhado em grupo de rota, `Object.assign` abreviado, `set componentDidCatch` em classe e `error.ts` sem `export default`. Com a regra ampliada (protótipo do `@po`), B-PO1 a B-PO5 são acusadas e os mutantes M1 a M3 morrem.

**Legítimos sem falso positivo** (protótipo do `@po`, todos `[]`): `toast.error(…)`, `logger.error(…)` e `console.error('falha fixa')`; `info.title` e `info.componentStack` fora de `componentDidCatch`; `componentDidCatch(error)` logando só o tipo e `componentDidCatch(_e, _info)` sem uso; `import('./FreeChartsView')`, `dynamic(() => import(…))`, `require('./x')`, `import('react-error-boundary-x')` e `export * from './outro'`; objeto com `componentDidCatchCount`, `getDerivedState` e `'react-error-boundary'` como valor; tipo com `componentDidCatch?: () => void`; `import type { ErrorInfo }`; `src/app/x/error-utils.ts` e `errors.ts`; o fonte real de `error.tsx` e `global-error.tsx` lido como `.ts`; o texto `'o getDerivedStateFromError do React'`; `static 'getDerivedStateFromError'()` como chave de classe. Falso positivo aceito: `super.componentDidCatch(…)` (Risco 8).

### Decisões

| # | Decisão do `@po` | Motivo |
|---|---|---|
| D1 | **(a)** o 2º parâmetro de `componentDidCatch` é variável de erro (AC3). | Zero acusação hoje; falha fechado; a pilha de componentes pode trazer nomes e, em desenvolvimento, caminhos. Morto por M1. |
| D2 | **Sim, ampliada:** o nome de fronteira só vale como chave de método ou propriedade de classe, **também quando aparece como texto literal** (AC2). Nome montado em tempo de execução (concatenação, valor não literal) fica declarado na linha L8. | B-PO1 a B-PO3 passavam em tudo com o desenho do `@sm`; uma regra só fecha as três, e o nome não aparece em `web/src` hoje (`grep` vazio). |
| D3 | **Sim, ampliada:** reexport, `export *`, `import()`, `require`, `import = require` e subcaminho `react-error-boundary/…` (AC4). Pacote por variável fica na L8. | Mesma regra; custo de poucas linhas; não depende do `typecheck`, que muda se o pacote entrar no `package.json`. |
| D4 | **Nem (a) nem (b): asserção de piso** (AC7). | O `deepEqual` é detector de mudança: reprova também mudança boa (lista maior, mínimo maior), e quem o atualiza aprende a atualizar sem pensar. O piso prende só o que importa (nada sai da lista, nenhum mínimo baixa) e mata A07, A08 e A14 (provado no protótipo). |
| D5 | **Não** acrescentar a `REL-FIX-041` a `STORY_FILES`. | A lista é da `REL-FIX-027`; o AC12 confere por `rg`; o arquivo de teste, que é o que muda, já está na lista. |
| D6 | **0,15 d.** | Ver "Estimativa". |
| D7 | **Não abrir a B-96.** | Tudo o que foi medido fecha por regra ou fica declarado na L8; nada é adiado. |
| D8 | **Sim:** achados novos do `@qa` sobre as regras novas viram pendência nova, não retrabalho desta story. | Evita a espiral de "gate acha mutante no código novo"; o `@po` decide cada um. |

**Texto da linha L8** (o `@dev` escreve letra a letra no comentário de limites, AC11):

`// L8. Nome de fronteira (getDerivedStateFromError, componentDidCatch) ou o pacote react-error-boundary montados em tempo de execução (concatenação, variável não literal) ficam fora, como no L4; ler ou chamar esses nomes fora de chave de classe reprova também em uso legítimo (super.componentDidCatch), falha fechado (REL-FIX-041, decisão do @po).`

## Decisões abertas para o @po (propostas do `@sm`; decididas acima)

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

**Decisão do `@po` (D6): 0,15 d.** As ampliações da D2 e da D3 custaram ao protótipo do `@po` cerca de 15 linhas e cinco casos a mais; a forma de piso da D4 custa o mesmo que o `deepEqual`. Cabe em 0,15 d.

## Texto proposto para o plano

(Para o orquestrador colar depois que o `@po` decidir; **não** editado aqui.) Linha B-76 a reescrever depois do merge, com os dois números do gate:

> **Implementada em `<data>`** (story `REL-FIX-041`, `@po` GO `<n>/10`; gate `<resultado>`), só teste: guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` fecha as seis burlas do `TEST-RF27-05` (fronteira do Next em `error.ts`/`global-error.ts`, atribuição, acessor e chave de objeto com nome de fronteira, 2º parâmetro de `componentDidCatch`, `react-error-boundary` por reexport, `import()` e `require`) e mata os onze mutantes do `TEST-RF27-06`, com `<d1>` e `<d4>`; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes (`<total>`). Sem prova em navegador (nada de tela muda).

**Linha B-76 corrigida agora, antes da implementação (`@po`, 6 colunas e 7 barras), para o orquestrador colar:**

> | B-76 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da iteração 2 da `REL-FIX-027` (B-65), só teste, story `REL-FIX-041` (Ready, GO 9/10 do `@po`). Pendências low do gate do `@qa` da iteração 2: (1) TEST-RF27-05: passam em tudo (guardrail, `typecheck`, `lint` e `npm test`) a fronteira do Next em `error.ts`/`global-error.ts`, o 2º parâmetro de `componentDidCatch` (`info.componentStack`), `get componentDidCatch()` em objeto e o nome de fronteira por `Object.assign`, `Object.defineProperty`, `Reflect.set` e chave por `const`; a atribuição `F.getDerivedStateFromError = …` e `react-error-boundary` por reexport, `import()`, `import = require` e subcaminho passam no guardrail mas o `typecheck` ou o `lint` barram hoje; (2) TEST-RF27-06: onze mutantes vivos do verificador (A01 a A08, A14 a A16). Conserto decidido: três regras (nome de fronteira só como chave de classe, também como texto; 2º parâmetro de `componentDidCatch` como variável de erro; pacote proibido em toda forma de import), `NEXT_BOUNDARY` com `.ts`, autotestes por mutante, piso (não igualdade) para a lista do AC24 (b) e os mínimos, linha L8 no comentário de limites. Nenhum caso existe hoje. Baixa prioridade | `@po` `@dev` `@qa` | B-65 | 0,15 d | Cada burla do TEST-RF27-05, as cinco do `@po` e os onze mutantes do TEST-RF27-06 mais M1 a M3 caem no teste; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |

Linhas novas: nenhuma (D7).

Divergências que a linha antiga carregava e esta story corrige: as burlas 1 (forma ingênua), 4 e 5 já eram barradas pelo `typecheck` ou pelo `lint`; a 1c (`Object.assign` com propriedade) passava em tudo e não estava na linha.

## File List (prevista)

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (M): `NEXT_BOUNDARY` editada; três regras novas no verificador (nome de fronteira fora de classe, também como texto; 2º parâmetro de `componentDidCatch`; `react-error-boundary` por reexport, `import()`, `require`, `import = require` e subcaminho); linha L8 no comentário de limites; autotestes dos onze mutantes, de M1 a M3 e das burlas; sem remoção.
- `docs/stories/REL-FIX-041.guardrail-dos-componentes-fecha-fronteiras-e-mutantes-vivos-so-testes.md` (A, esta story; o `@dev` só marca caixas, File List e Dev Agent Record).
- No fim, fora do `@dev`: o gate do `@qa` (`docs/qa/gates/REL-FIX-041-…yml`) e a linha B-76 do plano (orquestrador).

## File List

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (M): linha L8 no comentário de limites (letra a letra); `NEXT_BOUNDARY` com `tsx?` (única linha existente editada); constantes `BOUNDARY_NAME_PROBLEM` e `isForbiddenBoundaryModule`; três regras novas no verificador (2º parâmetro de `componentDidCatch` como variável de erro; `react-error-boundary` e subcaminhos por import de subcaminho, reexport, `export *`, `import()`, `require` e `import = require`; nome de fronteira só como chave de método ou propriedade de classe, também como texto literal); sete testes novos `REL-FIX-041 AC1` a `AC7`. Imports inalterados; nada removido.
- `docs/stories/REL-FIX-041.guardrail-dos-componentes-fecha-fronteiras-e-mutantes-vivos-so-testes.md` (M): Status, tarefas, File List, Dev Agent Record e Change Log.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO com TDD, 2026-12-08. Worktree rebaseada sobre `origin/main` em `4a56be9` antes de começar. Evidências no rascunho `dev-b76/` da sessão (não versionado); mutantes e bancada numa cópia `git archive HEAD` fora da árvore, com `web/node_modules` por link.

**Commits:** `6d430a4` (vermelho: autotestes e burlas), `8f0bf37` (regras no verificador, verde), mais o desta atualização da story.

**Base (`4a56be9`, antes de mexer):** `erros-nos-componentes` mais `guardrails-sem-import` 19/19; `npm test` **1959/1959** (o `main` andou desde a medição de 1900 em `417ed2b`; vale a diferença, AC14); 16 `test(` no arquivo.

**Vermelho (`6d430a4`, contra o verificador de hoje):** 26 testes, 22 passam, 4 falham: `REL-FIX-041 AC1` (`src/app/error.ts: error.message não acusado`), `AC2` (`F.getDerivedStateFromError = …` não acusado pelo motivo do nome de fronteira), `AC3` (`console.error('t', info.componentStack)` não acusado), `AC4` (`export { ErrorBoundary } from 'react-error-boundary'` não acusado). `AC5`, `AC6` e `AC7` ficam verdes de propósito: o verificador de hoje já está certo nesses pontos, e eles existem para matar os mutantes (ver abaixo). Desvio do briefing: o piso do AC7 não tem como falhar contra o verificador atual (ele só falha com A07, A08 ou A14 aplicado).

**Burlas, uma a uma, em memória (`errorUseProblems`, verificador de `origin/main` x o novo):** as 29 da bancada do `@po` (G1 a G6b, P1 a P16) e 10 extras do `@dev` (D1 a D10). Hoje passam 36 de 39 (só P9, P11 e D4 já eram acusadas, por outro motivo); com o verificador novo, **39 de 39 acusadas**, entre elas B-PO1 (`defineProperty`), B-PO2 (`Reflect.set`), B-PO3 (chave por `const`), B-PO4 (`import = require`) e B-PO5 (subcaminho). Legítimos da lista do `@po` e 5 extras: **todos `[]`**, menos `super.componentDidCatch`, que reprova como falso positivo aceito (Risco 8, L8; o AC2 fixa isso num caso). Alcance real: 122 arquivos, 118 lidos, **zero** problemas antes e depois (AC8, sem exceção nova).

**Verde (`8f0bf37`):** 26/26 (`erros-nos-componentes` 23 testes, `guardrails-sem-import` 3). `test(` passa de 16 para **23**.

**Mutantes (AC13), um por vez na cópia, com restauração (26/26 depois):**

| Id | `pass/tests` | Teste que falhou |
|---|---|---|
| A01 | 24/26 | `REL-FIX-041 AC1` e `AC5` |
| A02 | 25/26 | `AC5` |
| A03 | 24/26 | `AC1` (caso sem `export default`) e `AC5` |
| A04 | 25/26 | `AC5` (caso `{ reset, error }` com `onClick` trocado e motivo `error.message`) |
| A05 | 25/26 | `AC6` |
| A06 | 25/26 | `AC6` |
| A07 | 25/26 | `AC7` |
| A08 | 25/26 | `AC7` |
| A14 | 25/26 | `AC7` |
| A15 | 25/26 | `AC6` |
| A16 | 25/26 | `AC6` |
| M1 (2º parâmetro fora de `scopes`) | 25/26 | `AC3` |
| M2 (regra do texto literal removida) | 25/26 | `AC2` |
| M3 (subcaminho por igualdade) | 25/26 | `AC4` |
| D-M4 (acessor, chave de objeto e método de objeto fora da regra) | 25/26 | `AC2` |
| D-M5 (membro `F.x`/`F['x']` fora da regra) | 25/26 | `AC2` |
| D-M6 (desestruturação fora da regra) | 25/26 | `AC2` |
| D-M7 (2º parâmetro desestruturado aceito) | 25/26 | `AC3` |
| D-M8 (`classKey` sem exigir classe) | **26/26, vivo, equivalente** | nenhum |
| D-M9 (`import = require` fora) | 25/26 | `AC4` |
| D-M10 (`require` fora) | 25/26 | `AC4` |
| D-M11 (`import()` fora) | 25/26 | `AC4` |
| D-M12 (template em `import()` fora) | 25/26 | `AC4` |
| D-M13 (exceção do import exato vira "todo import") | 25/26 | `AC4` |

**Equivalência de D-M8:** `PropertyDeclaration` só existe em classe, e um texto literal que é nome de `MethodDeclaration` fora de classe (objeto literal) já é acusado pela cláusula do método em objeto; tirar o `isClassLike` só muda a contagem de problemas, nunca o "acusa ou não". Não reforçado.

**Gate de saída (raiz do worktree, depois de `8f0bf37`):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **1966/1966** (+7 sobre a base), `src/lib/**` 94.92% linhas / 94.35% branches / 95.02% funções, `src/app/api/**` 93.92% / 91.65% / 95.12% (iguais à base), "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos). `git diff origin/main -- web/src .github supabase` vazio.

**AC9 a AC12:** `git diff -U0 origin/main` do arquivo de teste: a única linha `-` é a de `NEXT_BOUNDARY`; nenhum `skip`, `todo` ou `only`; `evasions()` e os legítimos de hoje sem edição; imports iguais (`node:assert/strict`, `node:fs`, `node:path`, `node:test`, `typescript`), cabeçalho igual; L8 conferida por script contra o texto da D2/D3 (igual). `rg` do AC12 no teste e nesta story: sem saída.

**Desvios e decisões:**
- [AUTO-DECISION] AC1 "idem para global-error" → o fonte real de `error.tsx` (mutado e sem edição) é lido também sob `src/app/global-error.ts` e `src/app/x/global-error.ts`; o fonte real de `global-error.tsx` entra só como controle `[]` (motivo: `<html>` lido como `.ts` não dá AST útil, então o `error.message` mutado nele não é prova de nada; `global-error.ts` com `String(error)` sem JSX entra como burla).
- [AUTO-DECISION] Nome de fronteira em desestruturação (`const { componentDidCatch } = o`) e método `componentDidCatch()` em objeto literal também reprovam (motivo: AC2 diz "só como chave de método ou propriedade de classe" e a L8 diz "ler fora de chave de classe reprova"; zero ocorrências hoje).
- [AUTO-DECISION] O import exato de `react-error-boundary` segue só com a regra de hoje (sem segundo aviso), para a linha existente não virar redundante (mutante equivalente novo).
- Amostra do AC2 com `public [K](…)`: sem o modificador, `state = { msg: '' }` seguido de `[K](…)` vira acesso por chave (ASI) e o caso acusaria pelo motivo errado; corrigido antes do verde.

**Não conferido:** CI, E2E e `check:predeploy` (nada de `web/src` nem `supabase/` muda); mutantes originais do `@qa` (reconstruídos pelo texto da story); burlas com o pacote `react-error-boundary` instalado; plataformas além de Linux e Node 22.23.5.

## Change Log

| Data | Quem | Mudança |
|---|---|---|
| 2026-12-08 | `@dev` (Dex) | Implementada (só teste): três regras e `NEXT_BOUNDARY` com `.ts` no verificador, L8, sete testes `REL-FIX-041`; burlas acusadas, onze mutantes do gate e M1 a M3 mortos; gate local verde (1966/1966). Status Ready for Review. |
| 2026-12-08 | `@po` (Pax) | Validada: GO 9/10, Status Ready. Decisões D1 a D8; AC2 e AC4 ampliados (cinco burlas próprias, três delas passando em tudo); AC5 com asserção do motivo no A04; AC7 por piso em vez de `deepEqual`; AC11 com a linha L8; AC13 com M1 a M3; tarefas, riscos, File List, estimativa (0,15 d) e linha B-76 corrigida. Conferência por execução em cópias de `417ed2b` e `ea9bc4c`. |
| 2026-12-08 | `@sm` (River) | Story criada em Draft a partir da linha B-76 e do gate da `REL-FIX-027` (iteração 2), com reprodução por execução em cópia de `417ed2b`, protótipo descartável do desenho e decisões D1 a D8 para o `@po`. |
| 2026-12-08 | 1.0 | PR #106 mesclado (`136d8b7`); CI do PR: run `47973413262` (`pull_request`, cabeça `4576662`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1969 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47974432010` (`push`, `136d8b7`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1969 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* (02:53 UTC); a publicação voltou depois do limite diário e leva ao ar também o PR #103 (controle de peso). Plano atualizado (B-76 Concluída; linha nova B-96); anotação de fechamento no gate da REL-FIX-027. Status: Done | orquestrador (@devops) |

## QA Results

**Gate:** `docs/qa/gates/REL-FIX-041-guardrail-dos-componentes-fecha-fronteiras-e-mutantes-vivos-so-testes.yml` · **Veredito: CONCERNS, não bloqueante** · `@qa` (Quinn), 2026-12-08, iteração 1, cabeça `facc1b0` contra a base `29bb0a7`.

**Cumprido (AC1 a AC15, refeito em cópias `git archive` fora da árvore):**

- **Escopo:** o diff tem só o arquivo de teste e esta story; `web/src`, `.github`, `supabase`, `.aiox-core` e `web/package.json` sem diff; a única linha `-` do teste é `NEXT_BOUNDARY`; imports, cabeçalho e L1 a L7 iguais; L8 letra a letra; `test(` de 16 para 23; nenhum caractere invisível (AC12).
- **Vermelho e verde:** o arquivo de `6d430a4` sobre o verificador de `29bb0a7` fica 22/26 (caem AC1 a AC4); a cabeça fica 26/26.
- **Mutantes:** os onze do gate da `REL-FIX-027` e M1 a M3 morrem, cada um pelo autoteste previsto. Dos 19 mutantes próprios do `@qa`, 15 morrem e 4 vivem, todos equivalentes no "acusa ou não" (entre eles o D-M8).
- **Burlas e falsos positivos:** burlas 1 a 6, as extras e B-PO1 a B-PO5 acusadas (23 de 23); 0 falso positivo nos 118 arquivos e em 14 legítimos próprios.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1966/1966 (base 1959 + 7), "Piso de cobertura: OK.", `check:migrations` PASS.
- **Desvios do `@dev`:** os quatro foram aceitos. A frase sobre o `global-error.tsx` lido como `.ts` é mais forte do que o medido (DOC-RF41-01).

**Achados (low, nenhum existe hoje; pela D8 vão para a B-96 proposta):**

- **TEST-RF41-01:** `react-error-boundary` por `import(('…'))`, `as string`, `satisfies string` e `module.require('…')` passa em tudo. O `require(('…'))` só o `lint` barra.
- **TEST-RF41-02:** o parâmetro `this` desloca a leitura das fronteiras de classe.
- **TEST-RF41-03:** o inicializador de parâmetro fica fora da leitura (`info`, `getDerivedStateFromError` e `{ error, m = error.message }` na fronteira do Next).
- **TEST-RF41-04:** `{ error, error: e }` na fronteira do Next.

Cada forma foi plantada como arquivo real: guardrail 26/26, `typecheck` 0, `lint` 0 (exceto o `require` entre parênteses) e `npm test` 1966/1966.

**Condição:** COND-RF41-01, CI do PR verde na cabeça mesclada. **Status:** segue Ready for Review; o Done fica para depois do merge.
