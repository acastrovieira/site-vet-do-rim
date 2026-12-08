# REL-FIX-038 — Revisão local do laudo: o guardrail do aviso de erro passa a pegar apagar, esconder ou travar (só testes)

**Status:** Done (2026-12-08; mesclada pelo PR #101, merge `3eb34fb`; gate do `@qa` CONCERNS, não bloqueante, com adiamento para a B-93 por decisão do `@po`; CI do PR: run `47959941476` (`pull_request`, cabeça `f5843a4`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1877 testes, `src/lib/**` 94.89%, 94.34% e 94.88% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-86** de `docs/plano-conclusao-2026-12.md:140` (o que sobra do gate da `REL-FIX-031`, iteração 2): achados `TEST-RF31-05` (medium) e `TEST-RF31-06` (low) do gate `docs/qa/gates/REL-FIX-031-guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.yml` (`issues:` em `:532-586`; mutantes em `iteracao_2.fonte_proprios_do_qa` `:145-163` e `iteracao_2.verificador` `:167-188`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,1 d; o `@sm` propôs 0,15 d; **decidido 0,2 d** (D6 do `@po`). Baixa prioridade.
**Dependência:** `REL-FIX-031` (B-67, Done, no `main`). Árvore do levantamento: `main` em `377fb51`. Não depende da `LAB-FIX-016` (B-41); ver "Desenho" e D1. **Atualização do `@po`:** a `LAB-FIX-016` foi mesclada no `main` (`54158ba`, PR #100, com `42b5367` por cima, só docs); o componente, o guardrail e a página de laudos são idênticos entre `377fb51` e `42b5367` (`git diff --stat` vazio nesses arquivos). O desenho A não usa nada do `main` novo: **sem rebase obrigatório** (D1 do `@po`); a linha B-86 está em `docs/plano-conclusao-2026-12.md:141` no `main` (era `:140`).
**Numeração:** `REL-FIX-038` indicada pelo orquestrador. Linha nova no plano: **nenhuma** (D7 do `@po`: a B-93 não é aberta). **Atualização do `@po` depois do gate:** a B-93 passa a ser aberta, com os achados do gate da `REL-FIX-038` (ver "Decisão do `@po` sobre o gate (iteração 1)", que prevalece sobre a D7).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** O componente `LocalExtractionReview.tsx` está certo e NÃO muda. Só cresce um arquivo de teste: `web/tests/unit/guardrails/leitura-local-erros.test.ts`.
**Como foi conferido:** leitura mais **execução** em cópias `git archive HEAD` de `377fb51` fora da árvore (`web/node_modules` por link; Node v22.23.5; evidências no rascunho `sm-b86/` da sessão, não versionado): 14 mutantes (11 da linha mais N12, N02 e N07) rodados um por vez na suíte inteira, com `lint` e `typecheck`; o desenho experimentado em outra cópia (protótipo descartável, não é a implementação); e uma sonda do teste de comportamento com o suporte da `LAB-FIX-016` (branch `local/b41`, só leitura).

## Problema

### Em linguagem simples

Quando o laudo é lido no próprio aparelho (PDF ou foto) e a leitura falha, a tela mostra um aviso em português (por exemplo "Apenas arquivos PDF são aceitos.") e o botão "Extrair parâmetros gratuitamente" continua lá para tentar de novo. Esse aviso é a única explicação que o veterinário recebe: sem ele, a tela volta ao começo como se nada tivesse acontecido, e ele não sabe se o laudo foi lido, se deu erro ou se o botão não funcionou.

Hoje a tela está certa. O problema é a **proteção contra estrago futuro**: existe um teste que lê o código da tela e reclama se alguém mexer no aviso de forma errada. O `@qa` estragou o código de propósito (mutações) e viu que **alguém pode apagar o aviso logo depois de mostrá-lo, ou escondê-lo, ou travar o botão, e o teste não reclama** (suíte, `lint` e `typecheck` verdes, em vários casos). Nenhum desses estragos existe no código de hoje; esta story fecha a porta, só no teste.

### No código (conferido nesta árvore, `main` em `377fb51`)

Componente `web/src/components/lab/LocalExtractionReview.tsx` (324 linhas):

- `extract()` `:73-104`: `setError(null)` limpa o aviso anterior em `:78`, antes do `try` (`:81`); o `catch` mostra o aviso da foto em `:93` (`setError(photoErrorMessage(reason))`) e o do PDF em `:99` (`setError(message)`, depois de `setPhase(cancelled ? 'idle' : 'error')` em `:98`); o `finally` (`:101-103`) só solta o controlador.
- Botão de extração `:206-214`: `onClick={() => void extract()}` em `:208`, `disabled={disabled}` em `:209`, sob `(phase === 'idle' || phase === 'error') && (` em `:205`.
- Alerta `:237-242`: `{error && (` em `:237`, `<div ... role="alert">` em `:238`, `<p>{error}</p>` em `:240`.

Guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts` (1342 linhas, 16 testes). Cada verificador recebe o **texto** do fonte e roda por AST (`typescript`); um teste de amostras (fontes pequenos, certos e errados) e outro sobre o fonte real:

| Verificador | Linhas | O que confere hoje | Buraco medido |
|---|---|---|---|
| (p) em `extractStateProblems` | `:749-759` (`resets` em `:755`) | exatamente um `setError(null)` como instrução direta de `extract()` **antes** do `try` | só olha antes do `try`; um `setError(...)` no `finally`, no `catch` ou depois do `try` nunca é visto (N06, N12) |
| (q) em `extractStateProblems` | `:762-775` | um só `setError(message)`, instrução direta do `else` de `if (photoImage)` no `catch` | aceita um `if (cancelled) return` antes dele (N10) |
| (k) em `promiseGuardProblems` | `:593-625` (atributos `:601-607`, `retries` em `:611`) | nenhum atributo do botão usa `phase` nem `error`; um só `onClick` com uma chamada a `extract()`; uma só condição acima | não olha o **valor** de `disabled` (N01) |
| (l) em `promiseGuardProblems` | `:627-660` (laço do `role` em `:644-649`) | um só `{error}`, sob uma só condição `error && (`; `role="alert"` entre o `<p>` e a condição | não olha `hidden`, `aria-hidden` nem `phase` nos atributos do alerta (N02, N02b, N08) |

Testes de amostras existentes: `REL-FIX-031 AC3` `:1147`, `AC14` `:1268`, `AC15` `:1316`. Cada um aplica mutantes ao fonte real por **âncora de texto** (`mutate(source, trecho, novo)`, `:780-785`, que **lança** se o trecho não existe).

### Estado de hoje, medido

**Método.** Cópia de `377fb51`; base: `npm test` (`web/`) **1807/1807**, `npm run lint` 0, `npm run typecheck` 0. Cada mutante aplicado sozinho (fonte restaurado depois) e rodada a suíte inteira; `lint` e `typecheck` em cada um. Nenhuma mutação toca a árvore.

| Mutante | Mutação | Suíte inteira | `lint` / `typecheck` | Quem cai |
|---|---|---|---|---|
| N06 | `setError(null)` a mais no `finally` de `extract()` | **1807/1807 verde** | 0 / 0 | ninguém |
| N12 | `if (phase === 'error') setError(null)` no `finally` | **1807/1807 verde** | 0 / 0 | ninguém |
| N02b | `hidden={phase === 'error'}` no `<div role="alert">` | 1806/1807 | 0 / 0 | só `REL-FIX-031 AC15`, por âncora: "trecho não encontrado para a alteração:  dark:text-amber-200" role="alert">" |
| N02 | `hidden` fixo no `<div role="alert">` | 1806/1807 | não medido (só atributo) | só `AC15`, mesma âncora |
| N08 | `aria-hidden="true"` no `<div role="alert">` | 1806/1807 | 0 / 0 | só `AC15`, mesma âncora |
| N10 | `if (cancelled) return` antes de `setError(message)` | 1806/1807 | 0 / 0 | só `REL-FIX-023 AC6: reescritas do ramo do PDF em extract() caem`, âncora `PDF_BRANCH` |
| N01 | `disabled` fixo no botão de extração | 1806/1807 | 0 / 0 | só `REL-FIX-031 AC3`, âncora `disabled={disabled}` |
| N07 | `onClick` com `controllerRef.current?.abort()` depois de `extract()` | **1807/1807 verde** | 0 / 0 | ninguém (teórico) |
| N03 | classe `hidden` no `<div role="alert">` | **1807/1807 verde** | 0 / 0 | ninguém |
| N11 | `className="sr-only"` no `<p>{error}</p>` | **1807/1807 verde** | 0 / 0 | ninguém |

Mutantes do **verificador** (o código do teste afrouxado, um por vez; cada um é a leitura da descrição do gate, o `vrun.py` do `@qa` não existe mais):

| Mutante | Mutação no verificador | Suíte inteira |
|---|---|---|
| W02 | (p): `body.statements.slice(0, tryIndex)` vira `body.statements` (aceita o reset em qualquer instrução direta, inclusive depois do `try`) | **1807/1807 verde**, `lint` 0, `typecheck` 0 |
| W03 | (p): `=== 'setError(null)'` vira `.startsWith('setError(')` (qualquer `setError(` antes do `try` vale) | **1807/1807 verde**, 0, 0 |
| W08 | (k): `callsTo(..., 'extract')` vira `flat(clicks[0]).includes('extract')` (texto em vez de chamada) | **1807/1807 verde**, 0, 0 |
| W10 | (l): o laço do `role` passa a subir também além da condição | **1807/1807 verde**, 0, 0 |

Resumo: **verdes na suíte inteira** (nenhum teste cai): N06, N12, N07, N03, N11 e os quatro W. **Vermelhos só por acidente**: N02, N02b, N08, N01, N10; cai um autoteste por âncora, que prova só que o trecho literal mudou, não que o guardrail entende o estrago.

### Divergências entre a linha B-86 do plano e o código desta árvore

1. A linha diz que o N02b passa "com suíte inteira, `lint` e `typecheck` verdes". Medido: a suíte fica **1806/1807** (cai `REL-FIX-031 AC15` por âncora); `lint` e `typecheck` 0. O gate já dizia "cai só o autoteste AC15, pela âncora literal". Vale o gate. Os que passam a suíte inteira de verdade são N06, N12, N07, N03 e N11.
2. A linha diz que N10, N01 e N08 "passam". Passam pelos **verificadores sobre o fonte real** (que é o que importa), mas cada um já deixa a suíte vermelha por um autoteste de âncora (tabela acima). O critério da linha ("cai no teste sobre o fonte real") continua certo e é o que esta story exige.
3. A linha manda o (p) exigir "nenhum `setError(null)` depois do `try`". Isso deixa passar `setError('')` e `setError(() => null)` no mesmo lugar, que também apagam o aviso (`''` é falso em `{error && (`, `:237`). Esta story generaliza (D2).
4. A linha manda o (l) olhar "elemento entre o parágrafo do erro e a condição". No código o caminho tem o `<p>` e o `<div role="alert">`; o `<p>` conta (N11 está no `<p>`, mas é classe, limite declarado).
5. A estimativa: a linha diz 0,1 d; proposta 0,15 d (D6).
6. Os nomes W02, W03, W08 e W10 vêm do gate, que descreve cada um em uma linha; reconstruí as mutações pela descrição.

## Valor

O aviso de erro é a única saída que o veterinário tem quando a leitura local falha. Hoje quatro formas de perder esse aviso (apagar, esconder, travar o botão, sair antes de mostrar) só seriam notadas por acaso. Fechar isso custa um arquivo de teste e não mexe no que o usuário vê.

## Comportamento esperado

Nada muda na tela. No guardrail:

- (p) passa a reprovar **qualquer** `setError(...)` de `extract()` que não seja uma das três formas conhecidas: `setError(null)` direto antes do `try`, `setError(message)` do PDF e `setError(photoErrorMessage(reason))` da foto.
- (l) reprova `hidden`, `aria-hidden`, atributo espalhado (`{...props}`) ou atributo que use `phase` em qualquer elemento entre o `<p>{error}</p>` (inclusive) e a condição.
- (q) reprova `return` ou `throw` dentro de qualquer `catch` de `extract()`.
- (k) reprova `disabled` constante no botão de extração (sem valor, `{true}`, texto).
- Amostras erradas seguram W02, W03, W08 e W10.
- Esconder por classe CSS (N03, N11) e o `abort()` extra (N07) ficam como **limite declarado**.
- **Do `@po`:** a lista fechada do (p) vale para o componente inteiro e `setError` só aparece como chamada direta (D2); `inert`, `style` e `aria-live` fora de `assertive`/`polite` entram no (l) e os atributos de esconder também no botão (D3); o `disabled` do botão tem forma fechada (D8); `await` pendente no `catch` (B11) fica declarado (Riscos 9).

## Desenho

Medi três caminhos. Resumo e recomendação; as decisões estão em D1, D5 e D7.

| | A. AST no guardrail existente (como a linha sugere) | B. Teste de comportamento (suporte da `LAB-FIX-016`) | C. AST com `ts.Program`/`TypeChecker` |
|---|---|---|---|
| Como | acrescentar regras aos quatro verificadores e amostras, mutantes sobre o fonte real por AST | montar o componente com React simulado, clicar, ver se o alerta existe | resolver símbolos e valores |
| Medido | protótipo sobre o fonte real: `leitura-local-erros` 16/16 (nada acusado); `tsc` 0, `eslint` 0; **mata** N06, N06b (`setError('')`), N06c (`setError(() => null)`), N06d (depois do `try`), N12, N02, N02b, N08, N10, N10b (`return` antes do `if (photoImage)`), N01, N01b (`disabled={true}`); **não mata** N07, N03, N11 (limites). Refatoração legítima (classe `sm:hidden` no ícone do alerta) aceita | sonda: mata N06, N06b, N02, N02b, N08, N10, N01, N01b; N12 só se o teste clicar de novo estando em erro (a variável `phase` da closure vale `'error'` só no segundo clique); N07 só com asserção de texto da mensagem; não mata N03, N11 | não prototipado |
| Dependência | nenhuma | `LAB-FIX-016` não mesclada; o suporte (`web/tests/unit/support/componente/`) é fechado de propósito: **três ampliações** na sonda: (1) `useMemo` no stub do `react` (o componente usa), (2) os 7 ícones do componente no stub do `lucide-react`, (3) resolver import relativo sem extensão (`./ReviewFields`). Mexer nesses arquivos antes do merge da B-41 gera conflito | `tsconfig` e leitura de vários arquivos; fora da regra do guardrail (só `node:*` e `typescript`), como o risco 2 da `REL-FIX-031` |
| Fragilidade | amarra à forma do JSX (`phase`, `error`, `role="alert"`) | o stub não expande componentes filhos: extrair o alerta para `<ErrorAlert>` reprova; e o cancelamento só foi provado com um truque (getter de `file.type` que clica em "Cancelar") | alta |
| Limite | classe CSS: não vê | classe CSS: não vê (sem CSS) | classe CSS: não vê |

**Recomendação: A, agora, sem depender da `LAB-FIX-016`.** Motivos: fecha tudo que a linha pede com o que já existe (`node:*` e `typescript`), sem esperar nem alterar arquivo de outra story; o protótipo passou sobre o fonte real e matou os 12 mutantes de fonte a que se propõe. O teste de comportamento (B) é um complemento bom, porque não depende da forma do JSX e prova o resultado (alerta presente, botão ativo), mas só vale **depois** do merge da B-41 e com as três ampliações do suporte: fica como linha opcional **B-93** (D7).

**Limite declarado (classe CSS).** Nenhum guardrail de forma sabe o que o CSS faz: `hidden`, `sr-only`, `invisible`, `opacity-0`, `max-h-0`, `[display:none]`, variantes (`sm:hidden`) e CSS global escondem o aviso sem mudar o JSX de um jeito que a AST distinga de uma classe legítima. N03 e N11 ficam **vivos e declarados**, como a linha manda (alternativa em D5).

## Critérios de Aceitação

Regra comum: tudo entra **por acréscimo** em `leitura-local-erros.test.ts` (nenhuma linha existente editada ou removida); cada AC tem um teste novo cujo nome começa por `REL-FIX-038 ACn (TEST-RF31-0x)`. Os mutantes sobre o **fonte real** entram por **AST** (um auxiliar novo que insere ou troca o nó achado, como `replaceNode`, `:959`), **não** por âncora de texto como `mutate()`, para o teste não cair pela razão errada nem quebrar com refatoração legítima.

1. **AC1 (TEST-RF31-05, N06, N12):** (p) acusa `(p)` para todo `setError(...)` de `extract()` que não seja (i) `setError(null)` como instrução direta antes do `try` (exatamente um), (ii) `setError(message)` ou (iii) `setError(photoErrorMessage(reason))`. Amostras erradas (sobre A5, `:1266`): `setError(null)` no `finally` (N06), `if (phase === 'error') setError(null)` no `finally` (N12), `setError('')` no `finally`, `setError(() => null)` no `finally`, `setError(null)` depois do `try`, `setError(null)` dentro do `catch` depois do `setError(message)`: cada uma devolve `(p)`. A5, OK1 (forma do S01) e o fonte real devolvem `[]`. Mutantes sobre o fonte real: N06, N12 reprovados.
   **Ampliação do `@po` (D2):** a lista fechada vale para **todo o componente**, não só para `extract()`: fora de `extract()`, só `setError(null)` e `setError(localSaveFailureMessage(reason))` dentro de `saveReviewedResults()` (as duas de hoje, `:151` e `:173`); qualquer outra chamada (num `useEffect`, em `cancelExtraction()`, em `updateItem()`) devolve `(p)`. E o identificador `setError` só pode aparecer como a ligação do `useState` (`:53`) ou como **chamada direta** (`setError(...)`); qualquer outra referência (alias `const limpar = setError`, passar como argumento ou propriedade) devolve `(p)`. Chamadas dentro de função aninhada contam (o `queueMicrotask(() => setError(null))` no `finally` é acusado). Amostras erradas a mais: alias no `finally` (B01), `useEffect` que limpa o aviso em erro com `queueMicrotask` (B02b), `setError(null)` em `cancelExtraction()` (B13). Mutantes sobre o fonte real a mais: B01, B02, B02b, B03, B13 reprovados.
2. **AC2 (TEST-RF31-05, N02, N02b, N08):** (l) acusa `(l)` quando um elemento entre `<p>{error}</p>` (inclusive) e a condição tem atributo `hidden`, `aria-hidden`, atributo espalhado ou atributo cujo valor usa `phase`. Amostras erradas sobre A3C (`:1112`): `hidden`, `hidden={phase === 'error'}`, `aria-hidden="true"`, `{...props}` no `<div role="alert">`; `hidden` no `<p>`. Amostras certas (devolvem `[]`): `aria-live="assertive"` e `className` sem `hidden` no alerta. Mutantes sobre o fonte real: N02, N02b, N08 reprovados.
   **Ampliação do `@po` (D3):** a lista de atributos que reprovam no caminho passa a ser `hidden`, `aria-hidden`, `inert`, `style`, atributo espalhado, `aria-live` com valor que não seja o texto literal `"assertive"` ou `"polite"`, e qualquer atributo cujo valor use `phase`. Amostras erradas a mais sobre A3C: `style={{ display: 'none' }}`, `inert` e `aria-live="off"` no `<div role="alert">`. Amostras certas a mais: `id="..."` e `data-testid="..."` no alerta. Mutantes sobre o fonte real a mais: B04x, B05x, B06, B12 reprovados.
3. **AC3 (TEST-RF31-06, N10):** (q) acusa `(q)` para `return` ou `throw` dentro de qualquer `catch` de `extract()`, nos dois ramos (foto e PDF), **fora de função aninhada** (um `return` dentro de uma arrow no `catch` não conta; amostra certa: `[1].map((x) => { return x })` no `catch` devolve `[]`). Amostras erradas sobre A5: `if (cancelled) return` antes do `setError(message)`; `return` no início do `catch`, antes do `if (photoImage)`; `throw` no `catch`. Mutantes sobre o fonte real: N10 reprovado. (N10b já cai hoje pelo `(b)` sobre o fonte real, medido pelo `@po`: fica como amostra do (q), não como mutante novo.)
4. **AC4 (TEST-RF31-06, N01; reescrito pelo `@po`, D8):** (k) acusa `(k)` quando o `disabled` do botão de extração **não** é uma expressão feita só de identificadores (fora `undefined`, `NaN` e `Infinity`), `!`, `&&`, `||`, `??` e parênteses, **com** o identificador `disabled` (a prop) entre eles. Sem `disabled` no botão não acusa (fora do escopo). E (k) acusa no botão os mesmos atributos de esconder do AC2: `hidden`, `aria-hidden`, `inert`, `style` e atributo espalhado (o de `phase` e `error` já existe). Amostras erradas sobre A3C: `disabled`, `disabled={true}`, `disabled="true"`, `disabled={disabled || true}`, `disabled={Boolean(1)}`, `{...{ disabled: true }}` e `hidden` no botão. Amostras certas: `disabled={disabled || ocupado}` e `disabled={disabled || !laudoId}` devolvem `[]`. (**Nota do `@po`, DOC-RF38-01:** a segunda é aceita **pela forma**, não é legítima no comportamento: a extração roda antes de existir `laudoId` (`:303-308`), e essa forma travaria o botão nesse caminho. A amostra e o teste ficam como estão.) Mutantes sobre o fonte real: N01, N01b, B07, B08, B09, B10x reprovados. (A regra do `@sm`, "não depende de nenhum identificador", deixava passar `disabled || true` e `Boolean(1)`, medido.)
5. **AC5 (TEST-RF31-06, W02, W03, W08, W10):** amostras que **seguram** cada mutante do verificador (cada uma só passa com o verificador sem o afrouxamento): **EW02** (`setError(null)` só depois do `try`, nenhum antes) devolve `(p)`; **EW03** (`setError('aviso')` antes do `try`, no lugar do `null`) devolve `(p)`; **EW08a** (`onClick={() => void extractAll()}`) e **EW08b** (`onClick={() => void cancelar('extract')}`) devolvem `(k)`; **EW10** (`role="alert"` num elemento **acima** da condição, e nenhum entre o `<p>` e ela) devolve `(l)`. Medição obrigatória do `@dev`: aplicar W02, W03, W08 e W10 ao verificador, **antes** das regras novas do AC1 e do AC2, e ver as amostras caírem. Com a regra nova do AC1 (superconjunto), W02 e W03 viram **equivalentes por redundância**: a amostra continua sendo acusada pela regra nova. Declarar isso na seção "Dev Agent Record" (não é falha).
6. **AC6 (limite declarado):** N03, N11 (classe CSS) e N07 (`abort()` extra no `onClick`) **não** são reprovados e **não** ganham teste que finja prendê-los. Um comentário curto no teste de cada AC diz isso (uma linha), e a seção "Riscos" abaixo vale como registro. Nenhuma regra por lista de classes (D5).
7. **AC7 (mensagens):** cada problema novo segue `(tag) arquivo:linha: o que foi achado; conserto: ...`, com `COMPONENT` e a linha do nó, no máximo 90 caracteres do código achado e 300 na mensagem; os testes usam `assertFindingShape` (`:937`) como os demais. Nenhuma mensagem despeja o arquivo.
8. **AC8 (nada removido, pulado nem afrouxado):** `git diff -U0` de `leitura-local-erros.test.ts` mostra **só linhas `+`**; nenhum `skip`, `todo` ou `only`; os 16 testes de hoje seguem e passam sem edição, inclusive os de âncora (`REL-FIX-023 AC6 ... PDF_BRANCH`, `REL-FIX-031 AC3`, `AC15`). Contagem: `grep -c '^test('` de 16 para **pelo menos 21** (um por AC1 a AC5); `npm test` de 1807 para **pelo menos 1812** ("pelo menos" e diferença, porque a base muda sozinha se outra story entrar antes).
9. **AC9 (regra da casa):** `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes **sem edição**; `leitura-local-erros.test.ts` continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:6-10`) e mantém o cabeçalho de guardrail (`:1-5`). **Não** importa nada de `web/tests/unit/support/`.
10. **AC10 (refatoração legítima não reprova):** o fonte real com cada uma destas mudanças, aplicada por AST, devolve `[]` nos verificadores novos: classe `sm:hidden` no ícone do alerta (irmão do `<p>`, fora do caminho); `aria-live="assertive"` no alerta; `disabled={disabled || ocupado}`; `setError(null)` movido para depois de `setConfirmed(false)` (ainda antes do `try`); e, do `@po`: `onClick={() => { void extract() }}` (OK4), `id` e `data-testid` no alerta, `disabled={disabled || !laudoId}` (esta, só como forma aceita: ver a nota do DOC-RF38-01 no AC4). (O autoteste antigo por âncora cai com algumas delas, por exemplo `aria-live` e a ordem do reset; ver Riscos 2.)
11. **AC11 (nada em `web/src`; fonte real sem edição):** `git diff --stat` do trabalho mostra só `web/tests/unit/guardrails/leitura-local-erros.test.ts`, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador). Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/`, `web/tests/unit/support/` nem outro teste muda. Os verificadores novos devolvem `[]` sobre o fonte real de `377fb51` (ou da cabeça do `main`).
12. **AC12 (sem caractere invisível literal):** nenhum dos arquivos tocados (o teste e esta story) tem caractere invisível literal. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sobre os dois arquivos sem achado. Caractere especial em amostra entra por escape.
13. **AC13 (cada mutante morre, medido):** aplicados **um por vez**, em cópia `git archive HEAD` fora da árvore: N06, N06b (`setError('')`), N06c (`setError(() => null)`), N06d (depois do `try`), N12, N02, N02b, N08, N10, N01 e N01b, e as burlas do `@po` B01, B02, B02b, B03, B04x, B05x, B06, B07, B08, B09, B10x, B12 e B13 deixam vermelho, em `leitura-local-erros.test.ts`, um teste **que roda o verificador sobre o fonte real** (não só autoteste por âncora); o `@dev` registra, por mutante, `falhou/total` e o nome do teste que caiu. N03, N11, N07 e B11 ficam verdes nos verificadores novos e declarados (AC6, Riscos 9). N10b já cai hoje (não é mutante novo).
14. **AC14 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída do `npm test`. `npm run check:predeploy` recomendado antes de entregar. `git status --porcelain` limpo ao fim.
15. **AC15 (sem PII, sem efeito colateral):** as amostras são código sintético (nenhum nome, e-mail, CPF, telefone nem texto clínico); nenhum `console.*` novo; nenhum arquivo escrito fora de `web/tests/unit/guardrails/`.

## Mutantes que `@dev` e `@qa` devem matar

`F` = `LocalExtractionReview.tsx`, `T` = `leitura-local-erros.test.ts`. Cada diff é **texto exato** de `377fb51`. "Hoje" é a medição da seção "Estado de hoje". O `@dev` aplica ao fonte real por AST; o texto abaixo é só para localizar o nó.

**Do fonte (o teste sobre o fonte real deve cair):**

| Id | Arquivo | De | Para | Hoje | Tem de cair em |
|---|---|---|---|---|---|
| N06 | F | `      if (controllerRef.current === controller) controllerRef.current = null\n` (`:102`) | o mesmo mais `      setError(null)\n` | verde | (p) |
| N12 | F | idem | o mesmo mais `      if (phase === 'error') setError(null)\n` | verde | (p) |
| N06b | F | idem | o mesmo mais `      setError('')\n` | verde (1807/1807, `tsc` e `eslint` 0; medido pelo `@po`) | (p) |
| N06c | F | idem | o mesmo mais `      setError(() => null)\n` | verde (1807/1807, 0, 0; `@po`) | (p) |
| N06d | F | `    } finally {\n      if (controllerRef.current === controller) controllerRef.current = null\n    }\n` | o mesmo mais `    setError(null)\n` depois do `finally` | verde (1807/1807, 0, 0; `@po`) | (p) |
| N02b | F | `role="alert">` (`:238`) | `role="alert" hidden={phase === 'error'}>` | 1806/1807 | (l) |
| N02 | F | idem | `role="alert" hidden>` | 1806/1807 | (l) |
| N08 | F | idem | `role="alert" aria-hidden="true">` | 1806/1807 | (l) |
| N10 | F | `        setPhase(cancelled ? 'idle' : 'error')\n        setError(message)` (`:98-99`) | `...\n        if (cancelled) return\n        setError(message)` | 1806/1807 | (q) |
| N10b | F | `      if (photoImage) {` (`:89`) | `      if (error) return\n      if (photoImage) {` | **já cai** (1802/1807; `(b)` sobre o fonte real; `@po`) | (b) hoje; (q) também |
| N01 | F | `          disabled={disabled}\n` (`:209`) | `          disabled\n` | 1806/1807 | (k) |
| N01b | F | idem | `          disabled={true}\n` | 1806/1807, só `REL-FIX-031 AC3` por âncora (`@po`) | (k) |

**Burlas do `@po` (texto exato de `377fb51`; medidas na suíte inteira, com `tsc` e `eslint` no componente; "regra do `@sm`" e "regra do `@po`" são os dois protótipos descartáveis do `@po`, ver "Validação do `@po`"):**

| Id | Mutação | Hoje (suíte; `eslint`, `tsc`) | Regra do `@sm` | Regra do `@po` |
|---|---|---|---|---|
| B01 | `const limpar = setError` e `limpar(null)` no `finally` | 1807/1807; 0, 0 | passa | `(p)` |
| B02 | `useEffect(() => { if (phase === 'error') setError(null) }, [phase])` | 1807/1807; `eslint` 1 (set-state-in-effect), `tsc` 0 | passa | `(p)` |
| B02b | o mesmo com `queueMicrotask(() => setError(null))` | 1807/1807; 0, 0 | passa | `(p)` |
| B03 | `queueMicrotask(() => setError(null))` no `finally` | 1807/1807; 0, 0 | `(p)` | `(p)` |
| B04x | `style={{ display: 'none' }}` como primeiro atributo do alerta | 1806/1807, só `REL-FIX-031 AC3` por âncora; 0, 0 | passa | `(l)` |
| B05x | `inert` como primeiro atributo do alerta | 1806/1807, idem; 0, 0 | passa | `(l)` |
| B06 | `aria-live="off"` no alerta | 1806/1807, só `AC15` por âncora; 0, 0 | passa | `(l)` |
| B07 | `disabled={disabled \|\| true}` | 1806/1807, só `AC3` por âncora; 0, 0 | passa | `(k)` |
| B08 | `disabled={Boolean(1)}` | 1806/1807, idem; 0, 0 | passa | `(k)` |
| B09 | `{...{ disabled: true }}` no lugar de `disabled={disabled}` | 1806/1807, idem; 0, 0 | passa | `(k)` |
| B10x | `hidden` no botão, entre `type` e `onClick` | **1807/1807**; 0, 0 | passa | `(k)` |
| B11 | `if (cancelled) await new Promise(() => {})` antes de `setError(message)` | 1806/1807, só `REL-FIX-023 AC6` por âncora `PDF_BRANCH`; 0, 0 | passa | passa (**declarado**, Riscos 9) |
| B12 | `<p hidden>{error}</p>` | 1807/1807; 0, 0 | `(l)` | `(l)` |
| B13 | `setError(null)` em `cancelExtraction()` | 1807/1807; 0, 0 | passa | `(p)` |

(Na tabela, `\|\|` é o `||` do código, escapado para não quebrar a coluna.)

**Do verificador (as amostras do AC5 devem cair):** W02, W03, W08 e W10, como na tabela da seção "Estado de hoje" (hoje todos verdes). O `@dev` mede cada um **antes** das regras novas.

**Equivalentes ou declarados (têm de ficar verdes):** N03, N11 (classe CSS), N07 (teórico), B11 (`await` pendente), e os do AC10 (refatorações legítimas).

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-031` (`:145-188`, `:532-586`) e `leitura-local-erros.test.ts` (verificadores `:593-660`, `:749-775`; testes `:1147`, `:1268`, `:1316`).
- [x] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base: `leitura-local-erros` 16/16 e suíte inteira 1807/1807 (ou o número da cabeça).
- [x] **Medir os quatro W antes** (AC5): afrouxar o verificador de hoje e confirmar a suíte verde; guardar.
- [x] **Vermelho (AC5):** escrever as amostras EW02, EW03, EW08a, EW08b e EW10 e ver cada uma cair com o respectivo W aplicado; depois ver verde sem o W.
- [x] **Vermelho (AC1):** auxiliar de mutante por AST; amostras do AC1 (erradas e certas) ainda sem a regra; ver vermelho nas erradas. Implementar a regra no (p); ver verde; fonte real `[]`; N06, N12, N06b, N06c, N06d reprovados. Depois a ampliação da D2 do `@po` (lista fechada no componente inteiro, `setError` só como chamada direta): amostras B01, B02b, B13 vermelhas antes, verdes depois; B01, B02, B02b, B03, B13 reprovados sobre o fonte real.
- [x] **Vermelho (AC2):** o mesmo para o (l) (amostras do AC2, com `inert`, `style` e `aria-live` da D3 do `@po`); N02, N02b, N08, B04x, B05x, B06, B12.
- [x] **Vermelho (AC3):** o mesmo para o (q), fora de função aninhada; N10 (N10b só como amostra: já cai pelo `(b)`).
- [x] **Vermelho (AC4):** o mesmo para o (k), com a forma do `disabled` da D8 do `@po` e os atributos de esconder no botão; N01, N01b, B07, B08, B09, B10x.
- [x] Conferir AC10: as quatro refatorações legítimas por AST devolvem `[]`.
- [x] Conferir AC6: N03, N11, N07 e B11 verdes e comentados no teste.
- [x] Conferir AC8, AC9, AC11 e AC12 (`git diff -U0` só `+`, contagens, `rg` dos invisíveis, nenhum arquivo fora do previsto).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total` e o teste que caiu; W02 e W03 antes e depois).

## Riscos

1. **Falso positivo em refatoração legítima do componente.** As regras novas são mais estritas: extrair o alerta para `<ErrorAlert error={error} />`, trocar o `<div>` por um componente, renomear `phase` ou `error`, ou espalhar props no alerta reprova com "conserto: ...". É o custo de um guardrail de forma (mesma natureza do risco 1 da `REL-FIX-031`); a mensagem diz arquivo, linha e conserto. O AC10 prende as refatorações que **devem** passar (classe em ícone, `aria-live`, `disabled` composto, ordem do reset).
2. **O autoteste antigo por âncora cai em refatoração legítima.** Medido nesta árvore: com `aria-live="assertive"` no alerta, `REL-FIX-031 AC15` cai (âncora `dark:text-amber-200" role="alert">`); com `setError(null)` depois de `setConfirmed(false)`, `AC14` cai (âncora do reset). É o limite pré-existente da `REL-FIX-031` (INFO-RF31-01, DOC-RF31-02), **fora desta story**: nenhum teste anterior é editado. Quem fizer essas refatorações ajusta a âncora na mesma mudança.
3. **N03 e N11 (classe CSS) e N07 ficam vivos.** Quem esconder o aviso por classe (`hidden`, `sr-only`, `invisible`, `opacity-0`, `[display:none]`) passa por todos os testes. Só um teste em navegador ou um olhar de revisão pega. Declarado; alternativa em D5.
4. **Duplicar o que o teste antigo por âncora já derruba por acaso.** N02, N02b, N08, N01 e N10 já deixam a suíte vermelha; depois desta story caem pelo teste certo e continuam caindo pelo antigo. Sem custo, e o antigo não é editado.
5. **Teste que passa pela razão errada.** Os mutantes sobre o fonte real entram por AST, e o teste afirma o **problema do verificador** (a tag), não só "ficou vermelho". Senão a falha seria o `mutate()` lançando "trecho não encontrado", como hoje.
6. **Redundância W02 e W03.** A regra nova do AC1 é superconjunto da antiga; depois dela, W02 e W03 não podem ser mortos por teste. A medição "antes" do AC5 é a prova; depois ficam declarados equivalentes por redundância.
7. **Caractere invisível.** Edição futura (as ferramentas convertem `\u` em literal). O AC12 pede conferência por comando.
8. **Indireção por variável local.** `const bloqueado = disabled || phase === 'error'` seguido de `disabled={bloqueado}` não é visto pelo (k) (o identificador é `bloqueado`), nem uma condição do alerta calculada antes do `return`. Limite declarado, o mesmo do risco 8 da `REL-FIX-031`. (O alias de `setError` não entra neste limite: a D2 do `@po` o reprova.)
9. **Saída do `catch` sem `return` nem `throw` (`@po`).** `if (cancelled) await new Promise(() => {})` antes do `setError(message)` (B11) prende a função para sempre e o aviso nunca aparece; um laço infinito ou uma chamada que lança fazem o mesmo. O (q) não vê. Hoje cai só o autoteste por âncora `PDF_BRANCH`. Limite declarado: prender `await` ou chamadas no `catch` reprovaria código legítimo; só um teste de comportamento pegaria (ver D7 do `@po`).
10. **Regras novas mais estritas que as da linha (`@po`).** A lista fechada de `setError` no componente inteiro (D2), `style` e `inert` no caminho do alerta e no botão (D3) e a forma do `disabled` (D8) reprovam mudanças futuras que hoje não existem (por exemplo, um `setError(null)` em `cancelExtraction()` ou um `style` de animação no alerta). Quem precisar ajusta a lista na mesma mudança; a mensagem diz arquivo, linha e conserto.

## Fora de escopo

- Qualquer mudança em `web/src` (o componente, o extrator, a página, `local-review.ts`).
- Editar o plano, os gates ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).
- Esconder por classe CSS (N03, N11) e N07: declarados, não presos (D5).
- O teste de comportamento do componente e qualquer ampliação de `web/tests/unit/support/componente/` (D7 do `@po`: sem linha B-93; a `LAB-FIX-016` já está no `main`, mas o suporte é fechado de propósito e a B-90, aberta, mexe no mesmo `stubs/react.mjs`).
- Os autotestes antigos por âncora (`REL-FIX-023 AC6 ... PDF_BRANCH`, `REL-FIX-031 AC3`, `AC14`, `AC15`): não se editam (limite pré-existente, Riscos 2).
- N04 (foto: `if (!aborted) setError(...)`, INFO-RF31-03), fora pela D2 da `REL-FIX-031` (LAB-ING-002).
- `erros-nos-componentes.test.ts` e `guardrails-sem-import.test.ts` (sem edição).
- Provas em navegador.

## Não conferido (registro do `@sm`)

- **N06b, N06c, N06d e N10b na suíte inteira.** Só foram aplicados, no protótipo, ao arquivo `leitura-local-erros.test.ts` (reprovados pelas regras do protótipo). Por leitura, `setError('')` esconde o alerta (`'' && (...)` não renderiza) e `setError(() => null)` apaga o aviso; não medi a suíte inteira, `lint` nem `typecheck` com eles.
- **N02: `lint` e `typecheck`.** Medi a suíte (1806/1807); `lint` e `typecheck` só no N02b (mesma forma, só o atributo).
- **O protótipo não é a implementação.** Foi escrito fora da árvore só para provar que a abordagem por AST funciona (16/16 sobre o fonte real, `tsc` 0, `eslint` 0, 12 mutantes de fonte reprovados, N07, N03 e N11 aceitos). O `@dev` escreve o seu e mede de novo. As mensagens, a ordem das regras e o auxiliar de AST são dele.
- **Os mutantes W02, W03, W08 e W10 são reconstruídos pela descrição do gate** (uma linha cada). O `vrun.py` do `@qa` não está nesta árvore. O `@dev` pode ter de ajustar a forma de cada um; o que importa é que a amostra do AC5 caia com a mesma ideia.
- **O teste de comportamento (B) é uma sonda**, não um teste pronto: dois testes (erro do PDF com arquivo de tipo errado; cancelamento com um getter de `file.type` que clica em "Cancelar") sobre o fonte real, com o suporte da branch `local/b41` ampliado só numa cópia. N12 e N07 não foram exercitados nela com o cenário certo (segundo clique em erro; asserção do texto). Não rodei o suporte no CI.
- **Refatorações legítimas.** Das quatro do AC10 medi no protótipo `sm:hidden` no ícone, `aria-live` no alerta e a ordem do reset (verificador sem acusação); `disabled={disabled || ocupado}` não foi medida. Outras (por exemplo, extrair o alerta para subcomponente) não foram medidas; o guardrail as reprova por desenho (Riscos 1).
- **Efeito dos mutantes em navegador** (a tela de verdade): nenhum; tudo por leitura e por teste.
- **CI** (jobs `Quality Gates`, E2E): não rodado; só os testes unitários em cópia. Plataformas além de Linux e Node v22.23.5.
- **Rodadas concorrentes de outros agentes** no mesmo computador derrubaram (SIGTERM) duas execuções minhas (N06 e N07, primeira tentativa); refiz as duas sozinhas e os números da tabela são das refeitas.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético, os testes não registram texto de usuário. Constituição: Art. III (story antes do código), Art. IV (cada regra rastreia a um achado do gate: TEST-RF31-05 e 06), Art. V (gate de saída do AC14).

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalece)

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Desenho: (A) AST no guardrail existente; (B) teste de comportamento com o suporte da `LAB-FIX-016`; (C) `TypeChecker` | **A**, sem depender da `LAB-FIX-016` | Medido: A mata os 12 mutantes de fonte sem esperar ninguém; B exige três ampliações no suporte de outra story ainda não mesclada |
| D2 | (p): só `setError(null)` fora do reset (como a linha), ou **toda** chamada `setError(` fora das três formas conhecidas | **Toda** | Cobre `setError('')` e `setError(() => null)`, que também apagam o aviso e a linha não pega. Custo: ~10 linhas. Contra: mais estrito, reprova um quarto `setError(...)` legítimo no futuro (o conserto é ajustar a lista) |
| D3 | (l): reprovar também atributo espalhado (`{...props}`) no caminho | **Sim** | Falha fechada: não dá para saber o que o espalhamento traz. Contra: reprova um componente de alerta que receba props espalhadas (refatoração do Riscos 1) |
| D4 | (q): `return`/`throw` em qualquer `catch` de `extract()` (N10 e N10b), ou só antes do `setError(message)` no `else` (como a linha) | **Todo o `catch`** | O mesmo estrago por outro lugar (N10b) passaria. Contra: reprova um `return` legítimo no `catch` (não há hoje) |
| D5 | Classe CSS (N03, N11): (declarar) como a linha manda; (lista) reprovar `hidden`, `sr-only`, `invisible` e variantes no caminho do alerta | **Declarar** | Lista de classes é incompleta por natureza (Tailwind, variantes, `[display:none]`, CSS global) e dá falsa segurança. Se o `@po` quiser a lista, é um AC a mais de ~6 linhas |
| D6 | Estimativa: 0,1 d (linha) ou 0,15 d | **0,15 d** | Quatro regras novas, ~20 amostras, o auxiliar por AST e a medição de 12 mutantes de fonte e 4 de verificador (duas medições dos W). Com D2, D3 e D4 reduzidos à forma da linha, 0,1 d basta |
| D7 | Abrir a linha **B-93** (teste de comportamento da revisão local, só depois do merge da `LAB-FIX-016`) | **Abrir, baixa prioridade**, ou não abrir e declarar N03/N11/N07 só | Complementa o A (prova o resultado, não a forma); custo e dependência no "Desenho". Texto proposto abaixo |

## Validação do `@po`

**Veredito: GO, 8/10** (2026-12-08, Pax). Story só de teste, bem levantada: o estado medido do `@sm` confere por execução (base, os mutantes de fonte, os quatro W e as amostras do AC5). O `@po` achou burlas que as regras propostas deixavam passar (alias e `useEffect` no `(p)`; `style`, `inert` e `aria-live="off"` no `(l)`; `disabled={disabled || true}`, `Boolean(1)`, atributo espalhado e `hidden` no botão no `(k)`), ampliou os ACs para elas, corrigiu o N10b (já cai hoje) e decidiu não abrir a B-93.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que muda (o guardrail do aviso de erro) e que é só teste |
| 2 | Descrição completa | PASS | Problema em linguagem simples e no código, com linhas conferidas nesta árvore (`extract()` `:73-104`, botão `:206-214`, alerta `:237-242`; verificadores `:593-660` e `:749-775`; 1342 linhas e 16 testes) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | Testáveis como escritos, mas o AC4 ("não depende de nenhum identificador") aprovava `disabled={disabled \|\| true}` e `Boolean(1)`, e o AC1 aprovava alias e `setError` fora de `extract()`; o AC10 citava "Riscos 3" e "as duas últimas" (é o Riscos 2, e as que caem por âncora são a segunda e a quarta). Corrigidos (AC1, AC2, AC3, AC4, AC10, AC13; D2, D3, D8) |
| 4 | Escopo (dentro e fora) | PASS | Um arquivo de teste por acréscimo; `web/src`, suporte de componente, autotestes antigos e N04 fora |
| 5 | Dependências | PASS | B-67 Done; a `LAB-FIX-016` mesclada não muda nada no desenho A (componente, guardrail e página iguais entre `377fb51` e `42b5367`) |
| 6 | Estimativa | PASS (ajustada) | 0,2 d (D6) |
| 7 | Valor | PASS | Fecha o único aviso que o veterinário recebe quando a leitura local falha contra apagar, esconder, travar ou sair antes de mostrar |
| 8 | Riscos | PASS | Riscos 1 a 8 certos; o `@po` acrescentou o 9 (`await` pendente, B11) e o 10 (regras mais estritas que a linha) |
| 9 | Critério de pronto | PASS | `lint`, `typecheck`, `test` com "Piso de cobertura: OK.", contagens 16 → pelo menos 21 e 1807 → pelo menos 1812, `falhou/total` por mutante, só linhas `+` |
| 10 | Alinhamento com o plano | PARCIAL (corrigido) | Divergências 1 a 6 do `@sm` confirmadas; a linha B-86 precisa de texto novo (regras, N02b, estimativa): ver "Texto proposto para o plano" |

Executor `@dev`, gate `@qa`. Sem UI, sem segurança nova, sem banco, sem PII. CodeRabbit: não se aplica.

### Conferido por execução

Cópias `git archive HEAD` de `272c92b` (`local/b86`, base `377fb51`) fora da árvore, `web/node_modules` por link, Node 22.23.5; scripts e saídas no rascunho `po-b86/` da sessão (não versionado): `scripts/run-mutants.py`, `scripts/run-w.py`, `scripts/proto-append.ts`, `matrix.json`, `mutants-run.log`, `base-test.out`. Cada mutação por troca de trecho único, fonte restaurado depois de cada uma e conferido por `diff -r` contra a árvore; a árvore ficou limpa.

1. **Base:** `npm test` (`web/`) 1807/1807, "Piso de cobertura: OK.", 18 s; `tsc --noEmit` 0. Confere com o `@sm`.
2. **Mutantes de fonte na suíte inteira**, com `eslint` no componente e `tsc` (todos 0, salvo onde dito): N06, N12, N11, N07 verdes (1807/1807), como o `@sm`; **N06b, N06c, N06d** (não medidos pelo `@sm`) verdes, 0 e 0; N02b, N08 1806/1807 (só `REL-FIX-031 AC15`); N10 1806/1807 (só `REL-FIX-023 AC6 ... PDF_BRANCH`); N01 e **N01b** 1806/1807 (só `REL-FIX-031 AC3`). **Divergências:** (a) **N10b já cai hoje**, 1802/1807, inclusive `REL-FIX-023 AC6: extract() usa pdfExtractionFailure...`, que roda sobre o fonte real: o `(b)` exige o `catch` só com `if (photoImage) {...} else {...}`; (b) o N03 depende de onde a classe entra: com `hidden` antes do `" role="alert">` cai `AC15` por âncora (1806/1807); o `@sm` mediu 1807/1807 com outra posição; o gate fala em `AC3`. Nenhuma das duas muda o desenho.
3. **Mutantes do verificador** (a forma reconstruída pelo `@sm`): W02, W03, W08, W10 deixam a suíte 1807/1807. Com cada W aplicado, a amostra correspondente do AC5 passa a `[]` e as outras seguem acusadas: EW02 com W02, EW03 com W03, EW08a e EW08b com W08, EW10 com W10. Sem W, as cinco acusam a tag certa. Confere com o AC5.
4. **Protótipo do desenho** (teste descartável na cópia, apagado depois), em duas versões: as regras como o `@sm` escreveu e as regras com as decisões do `@po`. Fonte real `[]` nas duas e nos verificadores atuais. As duas matam N06, N06b, N06c, N06d, N12, N02, N02b, N08, N10, N10b, N01, N01b, B03 e B12; nenhuma mata N03, N11, N07 e B11 (declarados). **Só a do `@po` mata** B01, B02, B02b, B04x, B05x, B06, B07, B08, B09, B10x e B13 (tabela "Burlas do `@po`"). Refatorações legítimas com `[]` nas duas: `sm:hidden` no ícone, `aria-live="assertive"`, `disabled={disabled || ocupado}`, reset depois de `setConfirmed(false)`, `onClick={() => { void extract() }}`, `id` e `data-testid` no alerta, `disabled={disabled || !laudoId}`.
5. **Burlas do `@po` na suíte inteira:** B10x (`hidden` no botão), B12 (`<p hidden>`), B13, B01, B02b e B03 ficam **1807/1807** com `tsc` e `eslint` 0; B02 só o `eslint` barra (`react-hooks/set-state-in-effect`), e a variante B02b com `queueMicrotask` passa nele; B04x, B05x, B06, B07, B08, B09 e B11 caem só por âncora de autoteste.
6. **`LAB-FIX-016` no `main`:** suporte lido em `54158ba` (`web/tests/unit/support/componente/`). O stub do `react` tem só `useState`, `useRef` e `useEffect`; o do `lucide-react` tem só `Download` (lista fechada de propósito); os hooks resolvem só `@/` e os quatro módulos trocados. As três ampliações da sonda do `@sm` seguem necessárias. A B-90 (aberta) mexe no mesmo `stubs/react.mjs`.

### Não conferido pelo `@po`

- A implementação: só o protótipo descartável; mensagens, auxiliar de mutante por AST e ordem das regras são do `@dev`.
- O teste de comportamento (B): não refeito; a avaliação vem da leitura do suporte no `main`.
- `npm run lint` da raiz por mutante (só `eslint` no componente); `npm run typecheck` da raiz (só `tsc --noEmit -p tsconfig.json` em `web/`).
- N02 e N03 na posição do `@sm` (refeitos N02b e N03 em outra posição); W na forma exata do `vrun.py` do `@qa` (não existe mais).
- CI, navegador, outras plataformas além de Linux e Node 22.23.5.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` e sobre o texto antigo da story onde houver conflito.

| # | Decisão | Motivo |
|---|---|---|
| D1 | **A (AST no guardrail existente), sobre a base atual; sem rebase obrigatório.** | Reavaliado com a `LAB-FIX-016` no `main`: o B agora não conflita com a B-41, mas continua exigindo as três ampliações (`useMemo`, os 7 ícones na lista fechada do `lucide-react`, import relativo sem extensão), esbarra na B-90 aberta (mesmo `stubs/react.mjs`) e não pode ser importado pelo guardrail (AC9). A fecha tudo que a linha pede sem nada do `main` novo: componente, guardrail e página de laudos são idênticos entre `377fb51` e `42b5367`. Se o `@devops` rebasear sobre `origin/main` antes do PR, não há conflito esperado (só a story e o teste mudam) |
| D2 | **Toda chamada, e no componente inteiro**: lista fechada de cinco `setError(...)` (reset antes do `try`, as duas do `catch`, as duas de `saveReviewedResults()`); `setError` só como ligação do `useState` ou chamada direta | A proposta do `@sm` (só dentro de `extract()`) deixa vivos B01 (alias), B02b (`useEffect` com `queueMicrotask`, passa no `eslint`) e B13 (`cancelExtraction()`), todos 1807/1807; é o mesmo "apagado depois do `catch`" do TEST-RF31-05. Custo: ~10 linhas |
| D3 | **Sim ao atributo espalhado, e mais `inert`, `style` e `aria-live` fora de `assertive`/`polite`**, no caminho do alerta e também no botão | B04x, B05x e B06 escondem ou calam o alerta e caem hoje só por âncora; B10x (`hidden` no botão) fica 1807/1807. Proibir o atributo inteiro (`style`, `inert`) é completo, ao contrário da lista de classes (D5) |
| D4 | **Todo o `catch` de `extract()`, fora de função aninhada** | N10b já morre hoje pelo `(b)` (medido); a regra ampla custa o mesmo e pega `return`/`throw` nos dois ramos. O `await` pendente (B11) fica declarado (Riscos 9). N04 segue fora (D2 da `REL-FIX-031`) |
| D5 | **Declarar** N03 e N11 | Lista de classes é incompleta por natureza; concordo com o `@sm` |
| D6 | **0,2 d** | As ampliações das D2, D3 e D8 somam umas 30 linhas e uns 12 mutantes a medir sobre os 12 de fonte e 4 de verificador do `@sm` |
| D7 | **Não abrir a B-93** | Não é necessária para o critério da B-86 (cada vivo cai ou fica declarado); o que só o B pegaria (N07, B11, indireção) é teórico ou de baixo risco; o suporte é fechado de propósito e a B-90 está aberta no mesmo arquivo. Se um gate futuro pedir, a linha nasce de lá |
| D8 (`@po`) | **Forma fechada do `disabled` do botão**: só identificadores (fora `undefined`, `NaN`, `Infinity`) com `!`, `&&`, `\|\|`, `??` e parênteses, incluindo a prop `disabled` | A regra do `@sm` aprovava `disabled={disabled \|\| true}` (B07) e `disabled={Boolean(1)}` (B08), medido no protótipo; a forma fechada mata as duas e aceita `disabled \|\| ocupado` e `disabled \|\| !laudoId` (esta só como forma: travaria o botão no caminho sem `laudoId`, DOC-RF38-01, nota no AC4) |

**Arquivo que o `@dev` toca:** `web/tests/unit/guardrails/leitura-local-erros.test.ts` (16 → pelo menos 21 testes, só linhas `+`), mais esta story (caixas, File List, Dev Agent Record). Suíte inteira 1807 → pelo menos 1812 (ou a base da cabeça + 5).

## Texto proposto para o plano

**Decisão do `@po`:** a linha B-86 precisa de correção (o N02b não deixa a suíte verde, cai um autoteste por âncora; as regras do `(p)`, `(l)`, `(k)` e `(q)` mudam pelas D2, D3, D4 e D8; a estimativa vai a 0,2 d). **Nenhuma linha nova** (D7: sem B-93).

**Linha B-86 corrigida** (substitui a de `docs/plano-conclusao-2026-12.md:141` no `main`; 6 colunas e 7 barras, nenhuma barra dentro de célula):

```
| B-86 | Revisão local do laudo (`web/src/components/lab/LocalExtractionReview.tsx`), o que sobra do gate da `REL-FIX-031` (B-67, iteração 2), só teste (story `REL-FIX-038`, GO 8/10 do `@po`): (1) TEST-RF31-05 (medium): nada impede que o aviso de erro seja apagado depois de mostrado ou escondido; com `setError(null)` no `finally` de `extract()` (mutante N06) toda falha volta à tela sem aviso, com suíte inteira, `lint` e `typecheck` verdes; com `hidden={phase === 'error'}` no elemento do alerta (N02b) o aviso some em erro e cai só um autoteste por âncora; no guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts`, o `(p)` passa a aceitar só uma lista fechada de chamadas a `setError` no componente inteiro (o reset antes do `try`, as duas mensagens do `catch` e as duas do salvamento), sempre como chamada direta, e o `(l)` reprova, em todo elemento entre o parágrafo do erro e a condição, `hidden`, `aria-hidden`, `inert`, `style`, atributo espalhado, `aria-live` que não seja `assertive` ou `polite` e atributo com `phase`; (2) TEST-RF31-06 (low): o `(q)` reprova `return` ou `throw` no `catch` de `extract()` fora de função aninhada (N10); o `(k)` aceita no `disabled` do botão só identificadores ligados por negação, E lógico, OU lógico ou `??`, incluindo a prop `disabled` (N01), e reprova no botão os mesmos atributos de esconder; amostras que seguram W02, W03, W08 e W10; esconder por classe CSS (N03, N11), o `abort()` extra (N07), `await` pendente no `catch` e indireção por variável local ficam como limite declarado. Baixa prioridade | `@dev` `@qa` | B-67 | 0,2 d | Teste que falha com N06, N12, N02b, N08, N10 e N01 aplicados ao fonte real pela AST e passa no fonte de hoje; cada mutante vivo listado no gate da `REL-FIX-031` (iteração 2) cai no teste sobre o fonte real ou fica declarado; nenhum teste existente editado nem afrouxado; `lint`, `typecheck` e `test` verdes |
```

**Quando implementada:** o `@qa` preenche o veredito e o `N/N` do `npm test` no início da primeira célula, como nas demais linhas; as outras colunas ficam como acima.

O texto que o `@sm` propôs para a B-93 **não foi aceito** (D7 do `@po`) e saiu desta seção; está na versão 0.1 da story (commit `272c92b`), só como histórico.

## File List (prevista)

- `docs/stories/REL-FIX-038.revisao-local-guardrail-do-aviso-de-erro-reforcado.md` (esta story)
- `web/tests/unit/guardrails/leitura-local-erros.test.ts` (só acréscimo)
- (no fim) `docs/qa/gates/REL-FIX-038-*.yml` (`@qa`) e a linha B-86 do plano (orquestrador)

Nenhum arquivo de `web/src` entra.

## File List

- `web/tests/unit/guardrails/leitura-local-erros.test.ts` (só acréscimo: +446 linhas, 0 removidas; 16 para 22 testes)
- `docs/stories/REL-FIX-038.revisao-local-guardrail-do-aviso-de-erro-reforcado.md` (esta story: caixas, File List, Dev Agent Record, Change Log, Status)

Nenhum arquivo de `web/src`, `supabase/`, `.github/`, `.aiox-core/` nem `web/tests/unit/support/` mudou (`git diff origin/main -- web/src` vazio).

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, TDD. Branch local `local/b86`, rebaseada sobre `origin/main` (`54158ba`) antes de começar. Evidências no rascunho `dev-b86/` da sessão (não versionado): `base-test.out`, `red.out`, `green.out`, `w-red.out`, `w-before-full.log`, `w-after-full.log`, `mutants-run.log`, `out-*.txt`, `matrix.py`, `run-mutants.py`, `run-w.py`, `gate-*.out`.

### Implementação

- Quatro verificadores novos, por acréscimo, com as tags de sempre e `finding()`: `errorCallProblems` (p, AC1 e D2), `alertHidingProblems` (l, AC2 e D3), `catchExitProblems` (q, AC3 e D4) e `retryButtonProblems` (k, AC4, D3 e D8); auxiliares `insideNestedFunction`, `isWithin`, `ownerName`, `hidingAttributeProblems` e `plainDisabledExpression`.
- Mutantes do fonte real por AST: `rf38Points` acha os nós (último comando do `finally`, fim do `try`, `setError(message)`, `cancelExtraction()`, `useEffect`, `<p>{error}</p>`, alerta, ícone, botão e seus atributos) e `insertAt` ou `replaceNode` (que já existia) aplicam a mudança. Nenhum mutante do fonte real usa `mutate()`.
- Seis testes novos: `REL-FIX-038 AC1`, `AC2`, `AC3`, `AC4`, `AC5` e `AC10`. AC1 a AC4 e AC10 começam rodando o verificador sobre o fonte real (`[]`), por isso o mutante no fonte cai neles. O AC6 está em comentário de uma linha nos testes do AC2, AC3 e AC4 e no cabeçalho da seção.
- IDS: REUSE de `parse`, `descendants`, `flat`, `functionsNamed`, `callsTo`, `finding`, `excerpt`, `isConditional`, `CONDITIONAL_OPERATORS`, `replaceNode`, `withRetryClick`, `assertCaught`, `assertFindingShape`, `mutate` (só nas amostras sintéticas), `A2`, `A3C`, `A3P` e `A5`; CREATE só dos verificadores e auxiliares acima (não há equivalente no arquivo nem em `web/tests/unit/`). O protótipo do `@po` foi lido como referência; o código é novo.

### Vermelho e verde

- Vermelho (`red.out`): com os quatro verificadores novos vazios, `leitura-local-erros` 18/22; caem AC1 ("N06 finally: o verificador não acusou nada"), AC2 ("hidden"), AC3 ("N10 if (cancelled) return") e AC4 ("disabled").
- Vermelho do AC5 (`w-red.out`), com cada W aplicado ao verificador antigo: W02 derruba EW02, W03 derruba EW03, W08 derruba EW08a (e EW08b, conferido à parte: os dois viram `[]`), W10 derruba EW10. Sem W, as cinco acusam a tag certa.
- Verde (`green.out`): 22/22; `tsc` e `eslint` 0.

### W02, W03, W08 e W10, antes e depois

| W | Antes (suíte de `54158ba`, sem as regras novas) | Depois (suíte com esta story) |
|---|---|---|
| W02 | 1871/1871 verde (vivo) | 1876/1877, cai `REL-FIX-038 AC5` (EW02) |
| W03 | 1871/1871 verde (vivo) | 1876/1877, cai `REL-FIX-038 AC5` (EW03) |
| W08 | 1871/1871 verde (vivo) | 1876/1877, cai `REL-FIX-038 AC5` (EW08a, EW08b) |
| W10 | 1871/1871 verde (vivo) | 1876/1877, cai `REL-FIX-038 AC5` (EW10) |

**Divergência com o AC5 (para melhor):** a story previa W02 e W03 "equivalentes por redundância" depois da regra nova. Não ficaram: como o AC8 proíbe editar linha existente, a regra nova do (p) vive numa função nova (`errorCallProblems`) e não entra em `extractStateProblems`; o AC5 testa o verificador antigo direto, então W02 e W03 continuam **mortos** depois. A regra nova também acusa EW02 e EW03 (conferido), mas isso é redundância a mais, não a única defesa.

### Mutantes e burlas sobre o fonte real (AC13)

Cópia `git archive HEAD` de `f4b0e75` fora da árvore, `web/node_modules` por link, Node 22.23.5; cada mutação sozinha por troca de trecho único (contagem 1 conferida), suíte inteira (`node scripts/run-unit-tests.mjs`), fonte restaurado depois (`diff -r` da cópia contra a árvore: igual). Base da cópia: 1877/1877.

| Id | Falhou/total | Teste novo que caiu (sobre o fonte real) | Também cai (antigo) |
|---|---|---|---|
| N06, N12, N06b, N06c, N06d | 2/1877 cada | `REL-FIX-038 AC1` e `AC10` | nenhum |
| B01, B02, B02b, B03, B13 | 2/1877 cada | `REL-FIX-038 AC1` e `AC10` | nenhum |
| N02, N02b, N08, B06 | 3/1877 cada | `REL-FIX-038 AC2` e `AC10` | `REL-FIX-031 AC15` (âncora) |
| B04x, B05x | 3/1877 cada | `REL-FIX-038 AC2` e `AC10` | `REL-FIX-031 AC3` (âncora) |
| B12 | 2/1877 | `REL-FIX-038 AC2` e `AC10` | nenhum |
| N10 | 3/1877 | `REL-FIX-038 AC3` e `AC10` | `REL-FIX-023 AC6 ... PDF_BRANCH` (âncora) |
| N10b (não é mutante novo) | 7/1877 | `REL-FIX-038 AC3` e `AC10` | `REL-FIX-023 AC6` (o `(b)` sobre o fonte real e a âncora), `REL-FIX-027 AC11`, `REL-FIX-031 AC2` e `AC14` |
| N01, N01b, B07, B08, B09 | 3/1877 cada | `REL-FIX-038 AC4` e `AC10` | `REL-FIX-031 AC3` (âncora) |
| B10x | 2/1877 | `REL-FIX-038 AC4` e `AC10` | nenhum |

**Mortos:** os 25 da lista (N06, N06b, N06c, N06d, N12, N02, N02b, N08, N10, N01, N01b, B01, B02, B02b, B03, B04x, B05x, B06, B07, B08, B09, B10x, B12, B13, e N10b, que já caía). **Vivos nos verificadores novos, todos declarados (AC6, Riscos 3 e 9):** N03 (classe `hidden` antes de `" role="alert">`: 1/1877, só `REL-FIX-031 AC15` por âncora), N03 em outra posição (`p-3 hidden text-xs`: 0/1877), N11 (0/1877), N07 (0/1877) e B11 (1/1877, só `REL-FIX-023 AC6 ... PDF_BRANCH` por âncora). Nenhum vivo sem equivalência ou declaração: nenhum reforço extra foi preciso.

### Refatorações legítimas (AC10)

Pela AST sobre o fonte real, os quatro verificadores novos devolvem `[]` para: `sm:hidden` no ícone do alerta, `aria-live="assertive"`, `disabled={disabled || ocupado}`, `disabled={disabled || !laudoId}`, reset depois de `setConfirmed(false)`, OK4 (`onClick={() => { void extract() }}`), `id` e `data-testid` no alerta. Nas amostras, também `aria-live="polite"`, `className` sem `hidden` e botão sem `disabled`.

### Gate local (raiz do worktree)

- `npm run lint` 0; `npm run typecheck` 0; `npm run check:migrations` PASS (45 arquivos).
- `npm test`: **1877/1877** (base rebaseada 1871/1871, +6); `src/lib/**` 88/94 arquivos, linhas 94,89% (piso 93%); `src/app/api/**` 21/21, linhas 93,92% (piso 91%); "Piso de cobertura: OK.".
- AC8: `git diff -U0` do teste só com linhas `+` (446, 0 removidas); `grep -c '^test('` 16 para 22; nenhum `skip`, `todo`, `only` nem `console.*` novo. AC9: imports intactos (`node:*` e `typescript`). AC12: `rg` dos invisíveis sem achado no teste e na story. `git diff origin/main -- web/src` vazio.

### Desvios e decisões autônomas

- [AUTO-DECISION] Onde pôr as regras novas → em funções novas, não dentro dos verificadores antigos (motivo: AC8 proíbe editar linha existente). Consequência: W02 e W03 seguem mortos depois (acima).
- [AUTO-DECISION] Contagem da lista fechada do (p) → o reset antes do `try` exige exatamente um; as outras quatro formas, no máximo uma cada (motivo: amostras como A5 não têm o salvamento, e a ausência das mensagens já é do `(b)`, `(e)` e `(q)` antigos).
- [AUTO-DECISION] `setError(message)` e `setError(photoErrorMessage(reason))` só contam dentro de um `catch` de `extract()` e fora de função aninhada; as do salvamento, só em `saveReviewedResults()` e fora de função aninhada (motivo: falha fechada, como pede a D2).
- [AUTO-DECISION] `aria-live` só é conferido no caminho do alerta, não no botão (motivo: o AC4 lista para o botão `hidden`, `aria-hidden`, `inert`, `style` e espalhado).
- Rebase pedido pelo orquestrador (a D1 dizia "sem rebase obrigatório"): sem conflito; base 1871 (não 1807) porque o `main` cresceu.
- Mais testes que o mínimo (6, não 5): o AC10 ganhou teste próprio.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código; valor; dependência B-67; divergências com a linha |
| 2. Orientação técnica | OK | Arquivos e linhas; verificadores e mutantes com texto exato; auxiliar por AST pedido |
| 3. Referências | OK | Gate, plano e testes com linha; o que importa do gate está resumido aqui |
| 4. Autocontida | OK | Tabelas de estado medido e de desenho; bordas e limites declarados |
| 5. Testes | OK | AC1 a AC15 testáveis; amostras certas e erradas; mutantes por AST; refatorações legítimas |
| 6. CodeRabbit | N/A | Não há seção de CodeRabbit nas stories deste projeto; só teste, sem código de app |

Resultado: **GO para o `@po`**, com as decisões D1 a D7 abertas. Pontos que o `@po` deve olhar primeiro: as divergências 1 a 3 (a linha diz "suíte verde" onde a suíte cai por âncora) e D2 a D5 (o quanto o guardrail generaliza).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Story criada em Draft a partir da linha B-86 e do gate da `REL-FIX-031` (iteração 2), com 14 mutantes reproduzidos, protótipo do desenho e sonda do teste de comportamento | `@sm` (River) |
| 2026-12-08 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. Decisões D1 a D8 do `@po`; AC1 a AC4, AC10 e AC13 ampliados; burlas B01 a B13 medidas; N10b corrigido (já cai hoje); estimativa 0,2 d; linha B-86 corrigida e sem B-93 | `@po` (Pax) |
| 2026-12-08 | 0.3.0 | Implementada (só teste): quatro verificadores novos e seis testes em `leitura-local-erros.test.ts`; 25 mutantes e burlas mortos, N03, N11, N07 e B11 declarados; W02, W03, W08 e W10 mortos; gate local verde (1877/1877). Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-08 | 0.3.1 | Decisão do `@po` sobre o gate CONCERNS (iteração 1): adiamento dos achados TEST-RF38-01 a 04 e DOC-RF38-01 para a linha nova B-93 (texto corrigido), merge da B-86 segue; nota do DOC-RF38-01 no AC4, AC10 e D8. Status não alterado | `@po` (Pax) |
| 2026-12-08 | 1.0 | PR #101 mesclado (`3eb34fb`); CI do PR: run `47959941476` (`pull_request`, cabeça `f5843a4`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1877 testes, `src/lib/**` 94.89%, 94.34% e 94.88% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47960918048` (`push`, `3eb34fb`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1877 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-86 Concluída; linha nova B-93); anotação de fechamento no gate da REL-FIX-031. Status: Done | orquestrador (@devops) |

## QA Results

**Gate:** CONCERNS, não bloqueante (2026-12-08, Quinn). Arquivo: `docs/qa/gates/REL-FIX-038-revisao-local-guardrail-do-aviso-de-erro-reforcado.yml`. Cabeça revisada: `92e2967` (base `e4f5499`). Status da story não alterado: Done só depois do merge, com a `COND-RF38-01` (CI do PR verde na cabeça mesclada) cumprida.

**Refeito pelo `@qa`**, em cópias `git archive` fora da árvore, com o worktree sem nenhuma mutação:

- **Escopo:** o diff tem só o teste e esta story. O teste tem 446 linhas `+` e 0 `-`, num hunk só. Os 16 testes antigos ficaram intactos; agora são 22. Imports só `node:*` e `typescript`. Nenhum caractere invisível (`rg` do AC12). `web/src` sem diff.
- **Vermelho e verde:** com os quatro verificadores novos vazios, caem AC1 a AC4 (18/22). W02, W03, W08 e W10 vivem no verificador antigo (16/16 na base `e4f5499`). Na cabeça, cada um derruba o AC5, e o EW08b também foi conferido à parte. Aceito o desvio do `@dev`: W02 e W03 seguem mortos, em vez de equivalentes.
- **Tabela do AC13:** os 25 mutantes e burlas caem num teste `REL-FIX-038` sobre o fonte real. N03, N11, N07 e B11 ficam vivos e declarados.
- **Falsos positivos:** 10 refatorações legítimas passam nos verificadores novos (as do AC10 e mais 10 do `@qa`). Reprovados: `disabled ?? false` e `Boolean(disabled)`, por desenho (D8), e `aria-live={'assertive'}` (INFO-RF38-01).
- **Gate local:** `lint` 0, `typecheck` 0. `npm test` 1877/1877, com "Piso de cobertura: OK." (`src/lib/**` 94.89%, `src/app/api/**` 93.92% em linhas). `check:migrations` PASS.

**Achados** (28 mutantes próprios; 10 morrem):

- **TEST-RF38-01 (medium):** um elemento **acima** da condição esconde o aviso ou trava o botão, com suíte inteira, `tsc` e `eslint` verdes:
  - `<div hidden>` em volta de `{error && (...)}` (Q22);
  - `hidden` no `<section>` (Q23);
  - `<div inert>` (Q24) ou `<fieldset disabled>` (Q25) em volta do botão.
- **TEST-RF38-02 (low):** a lista negativa de atributos não cobre tudo.
  - Verdes na suíte inteira: `onClickCapture` com `stopPropagation` (Q11), `ref` que trava o botão (Q12) ou zera o aviso (Q18), e `popover` no botão (Q19).
  - Caem só por âncora: `popover`, `ref` que remove, `<details>`, `<dialog>` e `aria-busy` no alerta.
- **TEST-RF38-03 (low):** `disabled={disabled OU !!file}` e `disabled OU !draft` passam na forma da D8 e travam o botão; caem só por âncora.
- **TEST-RF38-04 (low):** `setPhase` no `finally` que tira a fase de erro some com o botão (Q09), com a suíte inteira verde.
- **DOC-RF38-01 (low):** `disabled OU !laudoId`, dado como legítimo no AC4, AC10 e D8, travaria o botão no caminho sem `laudoId` (`:303-308`). O teste está certo; a nota é do rótulo.

Nada disso existe no código de hoje, e tudo fica fora da letra dos ACs. Proposta de linha nova **B-93** no gate (`closure_proposals.b_93`), além da linha B-86 (`b_86_implementada`) e do fechamento para o gate da `REL-FIX-031` (`closure_rel_fix_031`).

**Não executado:** CI do PR. Suíte inteira para os mutantes mortos e para os falsos positivos: só nos dois arquivos que leem o componente; da tabela da story, só N06, N12 e N06b na suíte inteira. Navegador e E2E. `check:predeploy`. CodeRabbit, que não existe neste ambiente.

## Decisão do `@po` sobre o gate (iteração 1)

**Decisão: adiamento** (2026-12-08, Pax). Sem iteração 2: o merge da B-86 segue agora, com a `COND-RF38-01` do gate (CI do PR verde na cabeça mesclada). TEST-RF38-01 (medium), TEST-RF38-02 a 04 (low) e a troca da amostra do DOC-RF38-01 vão para a linha nova **B-93**. Esta decisão prevalece sobre a D7 (que não abria a B-93 e previa que, "se um gate futuro pedir, a linha nasce de lá": é o caso).

**Motivo.**

1. **A story está cumprida.** AC1 a AC15 com prova refeita pelo `@qa`; os 25 mutantes e burlas da story morrem no teste sobre o fonte real; TEST-RF31-05 (medium) e TEST-RF31-06 (low) fecham. Segurar o merge atrasa esse ganho sem ganho de segurança: nenhum achado novo existe no código de hoje, e o componente não muda.
2. **Os achados ficam fora da letra dos ACs.** O AC2 e o AC4 delimitam o caminho (do `<p>` à condição; os atributos do próprio botão). Fechar TEST-RF38-01 e 02 não é reforço, é mudança de desenho: subir até o `return` e trocar a lista negativa de atributos por uma positiva. Isso traz falso positivo novo a medir (o `<section>` raiz já tem `className` e `aria-labelledby`; todo invólucro de layout futuro passa pelo caminho), pede amostras certas novas e mexe nas mensagens. Cabe numa story com levantamento próprio, não num ajuste de iteração.
3. **Rendimento decrescente da prova por forma.** A `REL-FIX-031` deixou 14 mutantes vivos ou presos só por âncora (tabela "Estado de hoje"); esta story matou os que pediu, e o `@qa` achou 9 vivos novos com a suíte inteira verde. Uma iteração 2 só por AST tende a repetir o ciclo. Parte dos achados é de **comportamento** (botão ausente em erro, Q09; botão travado, Q13 e Q14; ancestral que esconde ou trava, Q22 a Q25), e o suporte de componente da `LAB-FIX-016`, já no `main`, monta a árvore de render e permite afirmar o resultado; não executa `ref` nem evento de captura (Q11, Q12, Q18 seguem só por AST). Essa escolha de desenho é da B-93, não desta story.
4. **Custo e prioridade.** Story só de teste, baixa prioridade, estimada em 0,2 d e já entregue nesse custo. A iteração 2 com o escopo do TEST-RF38-01 a 04 tem o tamanho da B-93 proposta pelo `@qa` (0,2 d), sem o levantamento de falsos positivos.
5. **Risco de deixar para depois.** Baixo: estragar o aviso por invólucro com `hidden`, `inert` ou `<fieldset disabled>`, por `ref` ou por `setPhase` no `finally` exige mudança deliberada no componente, que passa por revisão; esconder o `<section>` inteiro (Q23) some com a ferramenta toda e é visível em qualquer olhar na tela.

**Conferido pelo `@po` por execução** (cópia `git archive HEAD` de `fa711c5` no rascunho `po2-b86/` da sessão, não versionado, `web/node_modules` por link, Node 22.23.5; mutantes do `qa-matrix.py` do `@qa`, um por vez, em `leitura-local-erros` e `erros-nos-componentes`, 38 testes; fonte restaurado e `diff -r` de `web/src` contra a árvore igual):

| Mutante | Resultado | Confere com o gate |
|---|---|---|
| Q09 (`setPhase` no `finally`) | 38/38 verde | sim (TEST-RF38-04) |
| Q22 (`<div hidden>` em volta do alerta) | 38/38 verde | sim (TEST-RF38-01) |
| Q25 (`<fieldset disabled>` em volta do botão) | 38/38 verde | sim (TEST-RF38-01) |
| Q13 (`disabled` OU `!!file`) | 37/38, cai só `REL-FIX-031 AC3` (âncora) | sim (TEST-RF38-03) |

DOC-RF38-01 conferido por leitura: `laudoId` é `string | null` (`:43`) e o texto "Revisão pronta. Use ... ao histórico acima" (`:303-308`) é o caminho sem `laudoId`, depois de uma extração. A nota foi posta no AC4, no AC10 e na D8, sem mudar a regra, a amostra nem o teste; a troca da amostra vai para a B-93.

**Não conferido pelo `@po`:** suíte inteira, `tsc` e `eslint` dos quatro mutantes acima (vale a medição do `@qa`); os outros 24 mutantes próprios do `@qa` e os falsos positivos FP01 a FP14; efeito na tela; o teste de comportamento (a avaliação vem da leitura do suporte, `componente.ts` e `stubs/`, nesta árvore); CI.

**Linha B-93** (texto do `closure_proposals.b_93` do gate, **corrigido** pelo `@po`; 6 colunas e 7 barras, nenhuma barra dentro de célula, conferido por script; o OU lógico vai por extenso). Correções sobre o texto do `@qa`: (a) o item (5) do DOC-RF38-01, com a troca da amostra como única edição permitida em teste existente (sem ela, a regra de identificadores do item 3 reprovaria a amostra que o `REL-FIX-038 AC10` exige aceita); (b) o desenho fica aberto entre AST e teste de comportamento, com a dependência da B-90 no caso do comportamento; (c) "pela AST" sai do "Pronto quando", porque o mutante pode entrar pelo render; (d) "decisão do `@po` na linha nova" vira "na story".

```
| B-93 | Revisão local do laudo (`web/src/components/lab/LocalExtractionReview.tsx`), o que sobra do gate da `REL-FIX-038` (B-86), só teste: (1) TEST-RF38-01 (medium): um elemento acima da condição esconde o aviso ou trava o botão sem que o guardrail veja; `<div hidden>` em volta de `{error && (...)}` (Q22), `hidden` no `<section>` raiz (Q23), `<div inert>` (Q24) ou `<fieldset disabled>` (Q25) em volta do bloco do botão passam com suíte inteira, `lint` e `typecheck` verdes; no guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts`, o `(l)` e o `(k)` passam a subir até o `return` e reprovam em todo elemento do caminho os atributos de esconder e `<fieldset>` com `disabled`; (2) TEST-RF38-02 (low): a lista negativa de atributos deixa passar `onClickCapture` com `stopPropagation` (Q11), `ref` que trava o botão ou zera o aviso (Q12, Q18) e `popover` no botão (Q19), verdes na suíte inteira, e `popover`, `ref`, `aria-busy` e tag `<details>` ou `<dialog>` no alerta, que caem só por âncora; trocar por lista positiva de atributos e tag fixa do alerta; (3) TEST-RF38-03 (low): o `disabled` aceita identificador de valor constante ou de estado (`!!file`, `!draft`), que trava o botão e cai só por âncora; lista curta de identificadores ou limite declarado, decisão do `@po` na story; (4) TEST-RF38-04 (low): `setPhase` no `finally` de `extract()` que tira a fase de erro some com o botão de tentar de novo (Q09), verde na suíte inteira; lista fechada de `setPhase` em `extract()`; (5) DOC-RF38-01 (low): a amostra `disabled` OU `!laudoId`, aceita como legítima no `REL-FIX-038 AC4` e `AC10`, travaria o botão no caminho sem `laudoId`; trocar por identificador neutro, a única edição permitida em teste existente. Desenho decidido na story: AST no guardrail, ou teste de comportamento com o suporte da `LAB-FIX-016` (`web/tests/unit/support/componente/`) para (1), (3) e (4), que vê no render o botão ausente ou travado e os ancestrais do alerta e do botão, mas não executa `ref` nem evento de captura e exige ampliar o suporte (`useMemo`, os ícones do componente, import relativo sem extensão) depois da B-90, que mexe no mesmo `stubs/react.mjs`. Baixa prioridade | `@dev` `@qa` | B-86 | 0,2 d | Teste que falha com Q09, Q11, Q12, Q18, Q19 e Q22 a Q25 aplicados ao fonte real e passa no fonte de hoje; Q01 a Q04, Q13, Q14 e Q17 caem no teste sobre o fonte real ou ficam declarados; nenhum teste existente afrouxado nem editado, salvo a amostra do DOC-RF38-01; `lint`, `typecheck` e `test` verdes |
```

A linha B-86 implementada segue o texto do `closure_proposals.b_86_implementada` do gate, sem correção.
