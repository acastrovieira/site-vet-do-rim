# REL-FIX-069 — Revisão local do laudo: o guardrail do aviso e do botão passa a ver os elementos acima da condição, os atributos fora da lista, o valor do `disabled` e o `setPhase` (só testes)

**Status:** Done (2026-12-09; mesclada pelo PR #135, merge `f0d4a9c`; gate do `@qa` PASS; CI do PR: run `48383179739` (`pull_request`, cabeça `6a1694e`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2264 testes, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-93** de `docs/plano-conclusao-2026-12.md:147` (o que sobra do gate da `REL-FIX-038`, B-86): achados `TEST-RF38-01` (medium), `TEST-RF38-02`, `TEST-RF38-03`, `TEST-RF38-04` e `DOC-RF38-01` (low) de `docs/qa/gates/REL-FIX-038-revisao-local-guardrail-do-aviso-de-erro-reforcado.yml` (`issues:` em `:179-253`; mutantes próprios do `@qa` em `mutations.qa_proprias`, `:87-125`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,2 d** (a da linha). Baixa prioridade.
**Dependência:** `REL-FIX-038` (B-86, Done, no `main`). Árvore do levantamento: `main` em `62dffd3`, worktree `wt/b93`, branch `local/b93`.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** O componente `LocalExtractionReview.tsx` está certo e NÃO muda. Só cresce um arquivo de teste: `web/tests/unit/guardrails/leitura-local-erros.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópias `git archive HEAD` de `62dffd3` fora da árvore (`web/node_modules` por link, Node v22.23.5, apagadas no fim): base `npm test` 2256/2256; cada mutante da tabela abaixo aplicado sozinho ao componente e rodado na suíte inteira (`node --test 'tests/unit/**/*.test.ts'`, sem a cobertura) mais `eslint` no componente; o desenho (AST) experimentado num protótipo descartável de ~100 linhas, também fora da árvore, contra o fonte real, os mutantes e as refatorações legítimas. O protótipo não é a implementação.

## Problema

### Em linguagem simples

Quando o laudo é lido no próprio aparelho e a leitura falha, a tela mostra um aviso em português e mantém o botão "Extrair parâmetros gratuitamente" para tentar de novo. Hoje a tela está certa. O problema é a **proteção contra estrago futuro**: um teste lê o código da tela e reclama se alguém esconder o aviso ou travar o botão. O `@qa` da `REL-FIX-038` estragou o código de propósito e achou formas de esconder o aviso ou travar o botão **sem o teste reclamar** (suíte, `lint` e `typecheck` verdes):

- pôr um elemento **acima** do aviso ou do botão com `hidden`, `inert` ou `<fieldset disabled>` (medium);
- usar atributos que a lista de proibidos não cita (`ref`, `onClickCapture`, `popover`) (low);
- deixar o botão sempre travado com `disabled={disabled || !!file}` (low);
- mudar a fase depois do erro, no `finally`, de modo que o botão de tentar de novo some (low).

### No código (conferido em `62dffd3`)

Componente `web/src/components/lab/LocalExtractionReview.tsx` (324 linhas):

- `return` do componente `:191-322`: `<section ... aria-labelledby="local-extraction-title">` na raiz (`:192`); o botão de extração e o alerta são filhos **diretos** dela.
- Botão `:205-215`: `{(phase === 'idle' || phase === 'error') && (` e `<button type="button" onClick={() => void extract()} disabled={disabled} className=...>`.
- Alerta `:237-242`: `{error && (`, `<div className=... role="alert">`, `<TriangleAlert .../>` e `<p>{error}</p>`.
- `setPhase` no componente: em `extract()` quatro chamadas (`:77` `'extracting'`, `:87` `'review'`, `:92` `aborted ? 'idle' : 'error'`, `:98` `cancelled ? 'idle' : 'error'`) e três em `saveReviewedResults()` (`:150` `'saving'`, `:167` `'saved'`, `:172` `'review'`); nenhuma no `finally` (`:101-103`), que só solta o controlador.

Guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts` (1788 linhas, 22 testes), seção da `REL-FIX-038` (`:1344-1788`). Verificadores relevantes:

| Verificador | Linhas | O que olha hoje | Buraco |
|---|---|---|---|
| `alertHidingProblems` (l) | `:1478-1495` | do `<p>{error}</p>` **até a condição** `{error && (` (o laço para no primeiro `ConditionalExpression` ou `return`, `:1488`) | elemento acima da condição passa (TEST-RF38-01) |
| `retryButtonProblems` (k) | `:1509-1533` | só os atributos do próprio `<button>`; `disabled` pela forma (`plainDisabledExpression`, `:1498`) | elemento acima do botão passa (TEST-RF38-01); `disabled={disabled \|\| !!file}` passa (TEST-RF38-03) |
| `hidingAttributeProblems` | `:1456-1475` | **lista negativa**: `hidden`, `aria-hidden`, `inert`, `style`, espalhado, `aria-live` fora de `assertive`/`polite` e `phase` | `ref`, `onClickCapture`, `popover`, `aria-busy` passam (TEST-RF38-02) |
| (p) `errorCallProblems` | `:1376-1429` | lista fechada de `setError` | não há equivalente para `setPhase` (TEST-RF38-04) |

## Estado de hoje, medido

Base `npm test` **2256/2256** (`node --test` na suíte inteira, sem a cobertura; o `npm test` com cobertura **não** foi rodado por mim). Dos mutantes do `@qa` da `REL-FIX-038`, os **nove da linha** (Q09, Q11, Q12, Q18, Q19, Q22 a Q25) passam hoje na suíte inteira (2256/2256), com `eslint` e `tsc` em 0; **oito** (Q01 a Q04, Q13, Q14, Q17 e a variante Q14b) caem só por âncora de autoteste antigo. Medi também 21 variantes minhas da mesma classe (tabela "Mutantes"): todas vivas nos oito arquivos que leem o componente. O componente de hoje não tem nenhum desses defeitos; o buraco é só no teste.

## Divergências entre a linha B-93 do plano e o código desta árvore

1. **Números de linha** da linha e do gate (`:303-308`, `:1478` etc.) são os de hoje; conferidos.
2. **A linha diz "o `(l)` e o `(k)` passam a subir até o `return`".** No código de hoje o `(l)` e o `(k)` são funções que recebem o texto e devolvem problemas; esta story **acrescenta** funções novas, com as mesmas tags `(l)` e `(k)`, em vez de editar as de hoje (ver D2). Efeito igual, e os 22 testes de hoje ficam sem edição (AC8).
3. **A linha pede "lista curta de identificadores ou limite declarado" para o `disabled`** (item 3). Proponho a forma **fechada pelo próprio arquivo**, sem lista escrita à mão (D3). Decisão do `@po`.
4. **A linha diz que o desenho por comportamento "exige ampliar o suporte depois da B-90".** Esta story escolhe a **AST** (D1), que não toca no suporte; por isso a **B-117 fica fora** (D6).

## Valor

Um aviso de erro que some, ou um botão de tentar de novo que trava, deixa o veterinário sem saber que a leitura falhou e sem como repetir, num laudo real. Os mutantes abaixo hoje passam por tudo; depois desta story caem no teste, com mensagem que diz arquivo, linha e conserto.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**D1 (AST no guardrail, não teste de comportamento).** O teste de comportamento do suporte da `LAB-FIX-016` (`web/tests/unit/support/componente/`) não executa `ref` nem evento de captura (Q11, Q12, Q18) e exigiria ampliar o suporte (`useMemo`, os sete ícones do componente, import relativo sem extensão), mexendo no `stubs/react.mjs` que a B-90 acabou de reescrever. A AST pega **todos** os mutantes da linha, no arquivo que já existe, sem importar nada de `web/tests/unit/support/` (a regra da casa da `REL-FIX-038` AC9).

**D2 (verificadores novos, por acréscimo).** Três funções novas no mesmo arquivo, que recebem o texto do fonte como as de hoje e usam `finding()`:

1. **`(l)` e `(k)` por caminho.** Para o alerta (do `<p>{error}</p>`) e para o botão (do `<button>`), sobe **até o `return`**, passando pelas condições, e confere **cada elemento JSX** do caminho:
   - **tag**: `<p>` no parágrafo, `<div>` no alerta, `<button>` no botão, `<section>` ou `<div>` nos ancestrais. Qualquer outra (`details`, `dialog`, `fieldset`, componente) reprova; fragmento (`<>...</>`) é neutro e o caminho passa por ele (PO-5);
   - **atributos por lista positiva**: `className`, `role`, `id`, `key`, `data-*`, `aria-live` (só `"assertive"` ou `"polite"` literal), `aria-atomic`, `aria-describedby`, `aria-labelledby`, `aria-label`; no botão, também `type`, `onClick` e `disabled`. Qualquer outro reprova (`hidden`, `inert`, `style`, `popover`, `ref`, `aria-hidden`, `aria-busy`, `onClickCapture`...), e atributo espalhado também;
   - no caminho do alerta, atributo cujo valor usa `phase` reprova (a regra de hoje).
2. **`(k)` por nome no `disabled`.** O `disabled` do botão não pode usar identificador **declarado no próprio arquivo** (parâmetro, desestruturação, `const`, função ou import) que não seja a prop `disabled`. Hoje isso reprova `file`, `draft`, `photoImage`, `laudoId` e qualquer variável local (fecha o Riscos 8 da `REL-FIX-038` para o botão); um nome que o arquivo não declara (`ocupado`, nas amostras) segue aceito, como a forma de hoje.
3. **`(r)` lista fechada de `setPhase`** no componente inteiro, como a D2 da `REL-FIX-038` fez com `setError`: `setPhase` só como chamada direta, nestes sete lugares, **um de cada**: em `extract()` (fora de função aninhada) `setPhase('extracting')` direto no corpo antes do `try`, `setPhase('review')` no `try`, e `setPhase(aborted ? 'idle' : 'error')` e `setPhase(cancelled ? 'idle' : 'error')` no `catch`; em `saveReviewedResults()` `setPhase('saving')` direto no corpo, `setPhase('saved')` no `try` e `setPhase('review')` no `catch`. A ligação do `useState` não conta. (Só `extract()`, como diz a linha, deixaria vivo o mesmo estrago por um `useEffect` ou `queueMicrotask`: Q09d, medido.)

**D3 (o `disabled`).** A linha oferece "lista curta ou limite declarado". A forma da D2.2 usa o que o arquivo declara, sem lista escrita à mão, e mata `Q13`, `Q14` e as variantes. Custo: `disabled={disabled || isBusy}` com `const isBusy = ...` passa a reprovar (a mensagem diz o conserto). Alternativa se o `@po` preferir: declarar `Q13` e `Q14` como limite (nada muda no código do teste, só o AC3 cai e entra no "Riscos"). **O `@sm` recomenda a forma da D2.2.**

**D4 (DOC-RF38-01).** A forma `disabled={disabled || !laudoId}` não é legítima no comportamento (travaria o botão no caminho sem `laudoId`, `:303-308`). As duas amostras que a tratam como aceita mudam por pedido da linha (DOC-RF38-01), não por obrigação técnica: elas chamam só os verificadores antigos (`retryButtonProblems` e o `rf38Problems` local do AC10), que a D2 não edita (correção do `@po`, PO-1). Troca mínima de `!laudoId` por `!emUso` (identificador neutro e não declarado, **mantendo o `!`**, PO-2) no texto da amostra e no rótulo: `:1713` (autoteste do AC4) e `:1778` (AC10). **É a única edição permitida em teste existente.**

**D5 (esconder por classe CSS continua declarado).** `className` está na lista positiva e o valor não é lido, como a D5 da `REL-FIX-038`: `hidden`, `sr-only`, `invisible`, `opacity-0` por classe seguem sem prova (N03, N11). Idem N07 (`abort()` extra no `onClick`) e B11 (`await` pendente no `catch`).

**D6 (B-117 fica fora).** A B-93 por AST não toca em `stubs/react.mjs` nem em `web/tests/unit/support-componente-react-simulado.test.ts`. A linha B-117 diz "pode entrar na B-93, que amplia o mesmo stub"; como a B-93 **não** amplia, a B-117 segue sozinha. Os dois casos (TEST-RF67-01, microtarefa sem conferir a flag; TEST-RF67-02, desmonte que roda só a primeira limpeza) não têm relação com `LocalExtractionReview` e cabem em outra story curta. Decisão do `@po` (se quiser juntar mesmo assim, são dois testes a mais no outro arquivo, sem mudar `web/src`).

## Critérios de Aceitação

Cada AC cita o achado, as amostras e os mutantes que devem cair; "mutante sobre o fonte real" é a troca do texto do componente achada pela AST (como o `insertAt`/`replaceNode` da `REL-FIX-038`), e o teste afirma a **tag** do problema, não só "ficou vermelho".

1. **AC1 (TEST-RF38-01, `(l)` e `(k)` sobem até o `return`).** Um elemento acima da condição do alerta ou do botão com `hidden`, `aria-hidden`, `inert`, `style`, atributo espalhado, ou com tag fora da lista, devolve `(l)` (alerta) ou `(k)` (botão). Amostras erradas sobre A3C (`:1112`), uma por linha: `<div hidden>` em volta de `{error && (...)}`, `hidden` no `<section>`, `<div inert>` e `<fieldset disabled>` em volta do bloco do botão, mais `aria-hidden`, `style` e espalhado nos mesmos lugares e `<details>` em volta de um e de outro. Amostras certas (devolvem `[]`): `<div className="space-y-2">` em volta do alerta e em volta do bloco do botão. Mutantes sobre o fonte real: Q22, Q22b, Q22c, Q22d, Q22f, Q23, Q23b, Q23c, Q23d, Q24, Q24b, Q24c, Q24d, Q25, Q25b, Q25c, Q25e, Q26w e Q27 reprovados.
2. **AC2 (TEST-RF38-02, lista positiva e tag fixa).** Atributo fora da lista da D2.1 em qualquer elemento do caminho devolve `(l)` ou `(k)`; tag fora da lista idem. Amostras erradas: `onClickCapture`, `ref`, `popover` e `aria-busy` no botão e no alerta, `ref` e `onClickCapture` no `<p>`, o alerta como `<details>` e como `<dialog>`. Amostras certas: `aria-live="assertive"`, `aria-atomic`, `aria-describedby`, `id`, `data-testid` e `className` com `sm:hidden` no alerta ou no botão. Mutantes sobre o fonte real: Q01, Q02, Q03, Q04, Q11, Q12, Q17, Q18, Q18b, Q19 e Q22g reprovados.
3. **AC3 (TEST-RF38-03, nome no `disabled`).** `disabled` do botão com identificador declarado no arquivo que não seja a prop `disabled` devolve `(k)`. Amostras erradas (sobre A3C com a assinatura trocada para `Tela({ disabled, file, draft, laudoId })`, porque o A3C de hoje não declara nenhum desses nomes e a amostra passaria pela razão errada, PO-3): `disabled || !!file`, `disabled || !draft`, `disabled || !laudoId`; e, sobre o A3C de hoje, `disabled={bloqueado}` com `const bloqueado = disabled || phase === 'error'` declarado. Amostras certas: a mesma assinatura com `disabled={disabled}`, e no A3C `disabled={(disabled)}`, `disabled={!!disabled}`, `disabled || ocupado` e `disabled || !emUso` (sem declaração). Mutantes sobre o fonte real: Q13, Q14, Q14b e Q14c reprovados.
4. **AC4 (TEST-RF38-04, lista fechada de `setPhase`).** `(r)` devolve problema para todo `setPhase` do componente fora dos sete lugares da D2.3, para `setPhase` fora de chamada direta e para lugar que falta ou repete. Amostras sobre um componente curto **novo** (PO-4) com `extract()` e `saveReviewedResults()` e os sete `setPhase` nos lugares da D2.3, que devolve `[]` (afirmado no teste); o A5 sozinho não serve de base, porque não tem `setPhase('extracting')`, `setPhase('review')` nem o salvamento e cairia por "lugar que falta" em qualquer amostra. Cada amostra errada é **uma** troca sobre essa base e o teste afirma a tag `(r)` **e** que algum problema cita o trecho trocado (como o `assertCaughtName`, `:948`), salvo "um `setPhase` a menos", que afirma a mensagem de lugar que falta. Amostras erradas: `setPhase((current) => ...)` no `finally`, `setPhase('extracting')` no `finally` com e sem `queueMicrotask`, `setPhase` num `useEffect`, `setPhase('review')` no `finally`, um `setPhase` a menos, alias (`const f = setPhase`). Mutantes sobre o fonte real: Q09, Q09b, Q09c, Q09d e Q09e reprovados. O fonte real e as refatorações da `REL-FIX-038` AC10 devolvem `[]`.
5. **AC5 (refatoração legítima não reprova).** O fonte real com cada uma destas mudanças, por AST, devolve `[]` nos verificadores novos: `aria-live="assertive"`, `aria-atomic="true"`, `id` e `data-testid` no alerta; `className` no `<p>`; `aria-describedby` no botão; `disabled={(disabled)}`, `disabled={!!disabled}` e `disabled={disabled || ocupado}`; `onClick={() => { void extract() }}`; `sm:hidden` no ícone do alerta; `role` antes de `className` no alerta; `id` no `<section>`; `<div className="space-y-2">` em volta do alerta e em volta do bloco do botão; fragmento `<>...</>` em volta do alerta e do bloco do botão (PO-5; não medido no protótipo). (As demais, medidas no protótipo: todas `[]`.)
6. **AC6 (limite declarado).** Q15 (`className` condicional com `error`), N03, N11, N07, B11 e Q28 seguem **sem** teste que finja prendê-los. Um comentário de uma linha no teste de cada AC diz isso; o "Riscos" abaixo vale como registro.
7. **AC7 (DOC-RF38-01).** `!laudoId` sai das amostras de `:1713` e `:1778`, trocado por `!emUso` (texto e rótulo; o `!` fica, PO-2). Nenhuma outra linha de teste existente muda.
8. **AC8 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo de teste mostra **só linhas `+`**, **exceto** as duas amostras do AC7 (2 linhas `-` e 2 `+`); nenhum `skip`, `todo` ou `only`; os 22 testes de hoje seguem, mesmos nomes e mesma ordem. Contagem: `grep -c '^test('` de 22 para **pelo menos 27** (um por AC1 a AC5); `npm test` de **2256 para pelo menos 2261** (a base muda sozinha se outra story entrar antes: medir antes).
9. **AC9 (mensagens).** Cada problema novo segue `(tag) arquivo:linha: o que foi achado; conserto: ...`, com `COMPONENT` e a linha do nó, no máximo 90 caracteres do código e 300 na mensagem; os testes usam `assertFindingShape` (`:937`) em toda amostra e mutante.
10. **AC10 (regra da casa).** `leitura-local-erros.test.ts` continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:6-10`), mantém o cabeçalho de guardrail (`:1-5`) e **não importa nada de `web/tests/unit/support/`**; `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes sem edição.
11. **AC11 (nada em `web/src`).** `git diff --stat origin/main` mostra só `web/tests/unit/guardrails/leitura-local-erros.test.ts`, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador). Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/`, `web/tests/unit/support/` nem outro teste muda; o suporte e a B-117 não são tocados. Os verificadores novos devolvem `[]` sobre o fonte real de `62dffd3`.
12. **AC12 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere invisível literal: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sem achado. Caractere especial em amostra entra por escape.
13. **AC13 (cada mutante morre, medido).** Cada mutante dos AC1 a AC4 aplicado **um por vez**, em cópia `git archive HEAD` fora da árvore, deixa vermelho um teste `REL-FIX-069` que roda o verificador sobre o fonte real; o `@dev` registra, por mutante, `falhou/total` e o nome do teste que caiu. Sem o verificador novo (devolvendo `[]`), os testes `REL-FIX-069` caem (vermelho antes do verde).
14. **AC14 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.
15. **AC15 (sem PII, sem efeito colateral).** Amostras sintéticas (nomes como `emUso`, `ocupado`, `erro-leitura-local`); nenhum `console.*` novo; nenhum arquivo escrito.

## Mutantes que `@dev` e `@qa` devem matar

Cada mutante é aplicado **sozinho** ao componente de `62dffd3` (troca de texto único, contagem 1 conferida). "Suíte" é o resultado de hoje. Duas rodadas: **A** = suíte inteira (`node --test 'tests/unit/**/*.test.ts'`, 2256 testes), só nos nove da linha do plano; **B** = os oito arquivos de teste que leem ou citam o componente (`erros-nos-componentes`, `leitura-local-erros`, `csp-e-headers`, `rotas-e-autorizacao`, `ui-e-textos`, `photo-intake`, `server-error-text`, `local-review-save-message`: 185 testes), porque nenhum outro arquivo de teste lê o componente. `eslint` é o do componente (0 em todos); `tsc --noEmit` foi rodado nos 17 marcados com "tsc 0".

**1. Os nove da linha, vivos hoje** (rodada A: **2256/2256**, `eslint` 0, `tsc` 0):

| # | Mutação | Mata (AC) |
|---|---|---|
| Q22 | `<div hidden>` em volta de `{error && (...)}` (aviso escondido) | AC1 `(l)` |
| Q23 | `hidden` no `<section>` raiz (some tudo) | AC1 `(l)` e `(k)` |
| Q24 | `<div inert>` em volta do bloco do botão | AC1 `(k)` |
| Q25 | `<fieldset disabled>` em volta do bloco do botão | AC1 `(k)` |
| Q09 | `setPhase((current) => current === 'error' ? 'saving' : current)` no `finally` de `extract()` (em erro o botão some) | AC4 `(r)` |
| Q11 | `onClickCapture={(event) => event.stopPropagation()}` no botão | AC2 `(k)` |
| Q12 | `ref={(node) => { if (node) node.disabled = true }}` no botão | AC2 `(k)` |
| Q18 | `ref={(node) => { if (node) node.textContent = '' }}` no `<p>{error}</p>` | AC2 `(l)` |
| Q19 | `popover="auto"` no botão | AC2 `(k)` |

**2. Caem hoje só por âncora de autoteste antigo** (rodada B: 184/185 e `eslint` 0; Q01, Q02, Q17 com `tsc` 0, Q13 e Q14 com `tsc` 0). O critério da linha pede que caiam no teste sobre o fonte real ou fiquem declarados; esta story os prende:

| # | Mutação | Hoje cai | Mata (AC) |
|---|---|---|---|
| Q01 | `popover="auto"` no alerta | só `REL-FIX-031 AC15` | AC2 `(l)` |
| Q02 | `ref={(node) => node?.remove()}` no alerta | só `REL-FIX-031 AC15` | AC2 `(l)` |
| Q17 | `aria-busy="true"` no alerta | só `REL-FIX-031 AC15` | AC2 `(l)` |
| Q03 | alerta como `<details>` (fechado esconde o `<p>`) | só `REL-FIX-031 AC3` | AC2 `(l)` (tag) |
| Q04 | alerta como `<dialog>` (fechado) | só `REL-FIX-031 AC3` | AC2 `(l)` (tag) |
| Q13 | `disabled={disabled \|\| !!file}` (botão sempre travado) | só `REL-FIX-031 AC3` | AC3 `(k)` |
| Q14 | `disabled={disabled \|\| !draft}` (travado em idle e em erro) | só `REL-FIX-031 AC3` | AC3 `(k)` |
| Q14b | `disabled={disabled \|\| !photoImage}` (variante minha) | só `REL-FIX-031 AC3` | AC3 `(k)` |
| Q14c | `disabled={disabled \|\| !laudoId}` (variante minha) | `REL-FIX-031 AC3` e `REL-FIX-038 AC10` (este por coincidência: a amostra de `:1778` produz o mesmo texto e o `notEqual` falha) | AC3 `(k)`; depois do AC7 deixa de ser coincidência |

**3. Variantes minhas, vivas hoje** (rodada B: **185/185**, `eslint` 0; "tsc 0" onde marcado). São a mesma classe dos da linha, em outro elemento ou outro atributo:

| # | Mutação | Mata (AC) |
|---|---|---|
| Q22b | `<div aria-hidden="true">` em volta do alerta | AC1 `(l)` |
| Q22c | `<div style={{ display: 'none' }}>` em volta do alerta | AC1 `(l)` |
| Q22d | `<div inert>` em volta do alerta | AC1 `(l)` |
| Q22e | `<details>` em volta do alerta | AC1 `(l)` (tag) |
| Q22f | `<div {...{ hidden: true }}>` em volta do alerta | AC1 `(l)` (espalhado) |
| Q22g | `<div ref={(node) => node?.remove()}>` em volta do alerta (tsc 0) | AC2 `(l)` |
| Q23b, Q23c, Q23d | `inert`, `style={{ display: 'none' }}` e `aria-hidden="true"` no `<section>` raiz | AC1 `(l)` e `(k)` |
| Q24b, Q24c, Q24d | `hidden`, `aria-hidden="true"` e `style={{ display: 'none' }}` em volta do bloco do botão | AC1 `(k)` |
| Q25b | `<fieldset disabled={true}>` em volta do bloco do botão | AC1 `(k)` |
| Q25c | `<fieldset disabled={!disabled}>` em volta do bloco do botão | AC1 `(k)` |
| Q25e | o `<section>` raiz vira `<fieldset disabled>` (tsc 0) | AC1 `(k)` e `(l)` (tag) |
| Q26w | `<details>` em volta do bloco do botão | AC1 `(k)` (tag) |
| Q27 | `<div {...{ inert: true }}>` em volta do bloco do botão | AC1 `(k)` (espalhado) |
| Q18b | `onClickCapture` e `ref` no `<p>{error}</p>` | AC2 `(l)` |
| Q09b | `queueMicrotask(() => setPhase('extracting'))` no `finally` | AC4 `(r)` |
| Q09c | `setPhase('review')` no `finally` | AC4 `(r)` |
| Q09d | `useEffect(() => { if (phase === 'error') queueMicrotask(() => setPhase('saving')) }, [phase])` (tsc 0; passa no `eslint`, como o B02b da `REL-FIX-038`) | AC4 `(r)` (só a lista no componente inteiro pega) |

**4. Já cai hoje (não é mutante novo):** Q09e (`setPhase(cancelled ? 'idle' : 'saving')` no `catch`): 3 testes antigos (`REL-FIX-023 AC6` duas vezes e `REL-FIX-031 AC2`). Fica como amostra do AC4.

**5. Legítimos, que **não** devem reprovar** (aplicados ao fonte real; protótipo: `[]` nos três verificadores): `<div className="space-y-2">` em volta do alerta e em volta do bloco do botão; e a lista do AC5.

**Como cada AC mata o que a linha pede.** Sem os verificadores novos (devolvendo `[]`), os testes `REL-FIX-069` caem; com eles, o fonte real devolve `[]` e todos os mutantes das tabelas 1 a 3 devolvem a tag do AC indicado (conferido no protótipo, não no teste real).

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-038` (`issues:`, `mutations.qa_proprias`) e `leitura-local-erros.test.ts` (`:1344-1788`).
- [x] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base: `leitura-local-erros` 22/22 e suíte inteira (2256 ou a da cabeça).
- [x] **Vermelho (AC1):** auxiliar de caminho até o `return` e amostras do AC1 (erradas e certas) sem a regra; ver vermelho nas erradas. Implementar `(l)` e `(k)` por caminho; ver verde; fonte real `[]`; mutantes do AC1 reprovados.
- [x] **Vermelho (AC2):** lista positiva e tag fixa; amostras do AC2; mutantes do AC2.
- [x] **Vermelho (AC3):** nome no `disabled`; amostras do AC3; mutantes do AC3.
- [x] **AC7:** trocar `!laudoId` por `!emUso` nas duas amostras (texto e rótulo; independe do AC3, PO-1 e PO-2).
- [x] **Vermelho (AC4):** `(r)` lista fechada de `setPhase`; amostras e mutantes do AC4.
- [x] Conferir AC5 (refatorações legítimas por AST), AC6 (comentários de limite), AC8 a AC12 (`git diff -U0`, contagens, `rg` dos invisíveis, nenhum arquivo fora do previsto).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total` e o teste que caiu).

## Riscos

1. **Falso positivo em refatoração legítima.** A lista positiva é mais estrita que a de hoje: `title`, `tabIndex`, `aria-live={...}` por expressão, extrair o alerta para `<ErrorAlert />`, trocar a tag do alerta, pôr `disabled={disabled || isBusy}` com `const` local ou um `setPhase` novo reprovam com "conserto: ...". É o custo de um guardrail de forma (mesma natureza do Riscos 1 e 10 da `REL-FIX-038`); o AC5 prende as refatorações que **devem** passar. Quem precisar ajusta a lista na mesma mudança.
2. **O autoteste antigo por âncora continua caindo em refatoração legítima** (`REL-FIX-031` AC3 e AC15, `REL-FIX-023` AC6): limite pré-existente, fora desta story; nenhum teste anterior é editado.
3. **Esconder por classe CSS, `abort()` extra no `onClick` e `await` pendente no `catch`** seguem vivos e declarados (AC6, D5).
4. **Teste que passa pela razão errada.** Os mutantes entram pela AST e o teste afirma a tag; senão a falha seria o `mutate()` lançando "trecho não encontrado".
5. **Caractere invisível** em edição futura (AC12).
6. **Condições acima do alerta ou do botão** (um `&&` extra que só em certos casos mostra o bloco) não são desta story: já são do `REL-FIX-031` AC3 (uma condição cada). O caminho sobe por elas, mas só confere elementos e atributos.
7. **A forma do `disabled` depende de o arquivo declarar o nome.** Um identificador importado ou declarado fora do componente (por exemplo uma constante de módulo) também reprova (a D2.2 olha o arquivo inteiro); um nome **não declarado** só passa em amostra, porque no fonte real o `tsc` o recusaria.

## Fora de escopo

- Qualquer mudança em `web/src` (o componente, o extrator, a página).
- `web/tests/unit/support/componente/` e `support-componente-react-simulado.test.ts` (B-117, D6).
- Editar o plano, os gates ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).
- Esconder por classe CSS (N03, N11), N07, B11 e Q28: declarados.
- Os autotestes antigos por âncora; `erros-nos-componentes.test.ts` e `guardrails-sem-import.test.ts` (sem edição).
- Teste de comportamento no navegador e E2E.

## Não conferido (registro do `@sm`)

- **Os mutantes Q01 a Q25 foram reconstruídos pela descrição do gate** (uma linha cada; os scripts do `@qa`, `qa-b86/`, não estão nesta árvore). A forma exata pode diferir da do `@qa`; o resultado de hoje (vivo ou só por âncora) bate com o do gate nos 16 que ele mediu, e o `@dev` refaz com a forma dele se achar necessário. Q22 a Q25 foram escritos com o wrapper em linhas próprias para preservar as âncoras de hoje (na primeira tentativa, com o wrapper na mesma linha de `{error && (`, Q22 caiu em `REL-FIX-031 AC3`; refeito).
- **Rodada B no lugar da suíte inteira** para as 12 variantes dos grupos 2 e 3 (185 testes dos oito arquivos que leem o componente). A suíte inteira só foi rodada nos nove do grupo 1. Dedução, não medida: nenhum outro arquivo de `web/tests/` lê ou importa o componente (`grep -rln LocalExtractionReview web/tests`: quatro arquivos, todos na rodada B).
- **`npm test` com cobertura, `lint` e `typecheck` da raiz** não rodados por mim (o worktree só ganha esta story). `tsc --noEmit` rodado só nos 17 mutantes marcados, todos 0; `eslint` do componente em todos, 0.
- **O desenho é um protótipo, não a implementação.** Escrito fora da árvore (~100 linhas, descartado): fonte real `[]` nos três verificadores; todos os mutantes das tabelas 1 a 3 reprovados, com a mensagem do tipo certo; os legítimos do AC5 (11 medidos) e os dois wrappers `<div className="space-y-2">` com `[]`. **Não** escrevi nem rodei as amostras pequenas sobre A3C e A5 (AC1 a AC4): o `@dev` as escreve e mede. A forma de `finding()`, a ordem das regras e o auxiliar de caminho são dele.
- **Falso positivo fora da lista medida.** Outras refatorações (por exemplo `title`, `tabIndex`, `<ErrorAlert />`) reprovam por desenho (Riscos 1); não medi cada uma.
- **Efeito dos mutantes na tela:** nenhum navegador nem E2E; julgado por leitura do componente e da semântica do HTML e do React (como o gate da `REL-FIX-038`).
- **CI**, plataformas além de Linux e Node v22.23.5, e CodeRabbit (CLI só no WSL do dono): não executados.
- **Máquina carregada** (outros agentes): tempos não valem como medida; só os resultados.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário. Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC14).

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` |
|---|---|---|
| 1 | O `disabled` (TEST-RF38-03): forma pelo arquivo (D2.2/D3) ou só declarar `Q13` e `Q14`? | Forma pelo arquivo: ~10 linhas, mata os quatro mutantes e a indireção por variável local; custo é reprovar `disabled \|\| isBusy` com `const` local |
| 2 | `setPhase` no componente inteiro (D2.3, sete lugares) ou só em `extract()` como diz a linha? | Componente inteiro: só em `extract()` deixa vivo Q09d (`useEffect` com `queueMicrotask`), medido |
| 3 | Lista positiva de atributos (D2.1): a lista da recomendação do gate mais `aria-atomic`, `aria-labelledby` e `aria-label`, e tag `section`/`div` nos ancestrais, está boa? | Sim; o `<section>` real tem `className` e `aria-labelledby` |
| 4 | B-117 fica fora (D6)? | Fica fora: a B-93 não toca no stub |
| 5 | Verificadores novos por acréscimo (D2) em vez de editar os de hoje? | Acréscimo: o AC8 fica "só linhas `+`, exceto as duas amostras do DOC" |

## Decisões do `@po` (validação de 2026-12-09; prevalecem)

**Veredito: GO 9/10.** Checklist de 10 pontos: título (1), problema (2), ACs testáveis (3, depois de PO-3 e PO-4), escopo dentro e fora (4), dependências (5), estimativa (6), valor (7), riscos (8) e alinhamento com a linha B-93 e com o gate da `REL-FIX-038` (10) ok; critério de pronto (9) ok com o AC13 e o AC14. O ponto perdido: o AC3 e o AC4, como o `@sm` escreveu, tinham amostras que passariam pela razão errada (PO-3, PO-4), e a edição do AC7 afrouxava um autoteste (PO-2); corrigidos aqui, sem mudar escopo.

**As cinco decisões abertas:**

1. **`disabled` pela forma fechada do arquivo (D2.2/D3): aceito.** Mata Q13, Q14, Q14b e Q14c sem lista à mão e fecha a indireção por variável local. O custo (`disabled || isBusy` com `const` local, ou constante de módulo, reprova; Riscos 1 e 7) é aceito: a mensagem diz o conserto e quem refatorar ajusta na mesma mudança. A prop `disabled` é isenta pelo nome; um `disabled` local que a sombreie fica fora (não existe hoje).
2. **`setPhase` no componente inteiro (D2.3): aceito.** A linha diz "em `extract()`", mas o estrago Q09d (`useEffect` com `queueMicrotask`) só cai com a lista no componente inteiro; é a mesma régua da D2 da `REL-FIX-038` para `setError`. Os sete lugares batem com o fonte (`:77`, `:87`, `:92`, `:98`, `:150`, `:167`, `:172`, conferido); `setPhase('review')` aparece duas vezes (try de `extract()` e catch do salvamento), então o lugar é chave de função mais bloco, não só texto.
3. **Lista positiva e tags `section`/`div` (D2.1): aceito, com o fragmento neutro (PO-5).** Pesei a manutenção: o verificador só olha os elementos do **caminho** do `<p>{error}</p>` e do `<button>` até o `return` (hoje três e dois elementos); o resto da tela muda livre. O falso positivo fica em mudanças que, de fato, mexem no aviso ou no botão, e o AC5 prende as legítimas que devem passar. Não amplio a lista (`title`, `tabIndex`): seriam inventados sem caso medido.
4. **B-117 fora (D6): aceito.** A linha B-117 diz "pode entrar", não "deve"; o desenho por AST não toca no stub. O ajuste do texto da B-117 vai ao orquestrador pelo "Texto proposto para o plano".
5. **Verificadores por acréscimo (D2): aceito.** Mantém os 22 testes intactos e o AC8 mensurável. Os testes `REL-FIX-069` chamam **só** os verificadores novos (o AC13, vermelho com eles devolvendo `[]`, prova que o antigo não está segurando a amostra).

**Correções do `@po` no texto (já aplicadas acima):**

- **PO-1 (D4, tarefa do AC7).** A troca de `!laudoId` não é forçada pela D2.2: as duas amostras chamam só os verificadores antigos, que não mudam. Ela vem da linha (DOC-RF38-01). A tarefa deixa de depender do AC3.
- **PO-2 (AC7: `!emUso`, não `emUso`). A edição como estava afrouxava o teste.** Medido em cópia `git archive HEAD` de `fd92398`: apaguei de `plainDisabledExpression` o ramo do `!` (`:1501`). Com as amostras de hoje, `leitura-local-erros` fica 20/22 (as duas amostras com `!laudoId` matam o mutante do verificador). Com a troca do `@sm` para `emUso`, 22/22: o mutante sobrevive, porque nenhuma outra amostra aceita usa `!`. Com `!emUso`, 20/22 de novo; e, no verificador real, `!emUso` dá 22/22. Por isso `!emUso`: identificador neutro e não declarado, mesma forma de antes, nada afrouxado.
- **PO-3 (AC3).** O A3C (`:1112`) não declara `file`, `draft`, `laudoId` nem `disabled`; pela regra da D2.2 as amostras `!!file`, `!draft` e `!laudoId` sobre ele seriam **aceitas** e o teste cairia (ou, pior, alguém afrouxaria a regra para passar). As amostras erradas usam o A3C com a assinatura `Tela({ disabled, file, draft, laudoId })`; a mesma assinatura com `disabled={disabled}` é amostra certa.
- **PO-4 (AC4).** Pela D2.3 (um de cada nos sete lugares), o A5 (`:1266`) sozinho já reprova por lugar que falta, então qualquer amostra errada sobre ele daria `(r)` pela razão errada (Riscos 4). Base nova curta com os sete lugares, afirmada `[]`; cada amostra é uma troca sobre ela e o teste afirma a tag e o trecho.
- **PO-5 (D2.1, AC5).** Fragmento `<>...</>` no caminho é neutro (não tem tag nem atributo); entra como amostra certa. Não medido pelo `@sm` nem por mim: o `@dev` mede.

**Medições do `@po` (executadas, não copiadas).** Cópia `git archive HEAD` de `fd92398` em `scratchpad/b93-po` (`web/node_modules` por link, Node v22.23.5, apagada no fim). Base: `node --experimental-strip-types --test 'tests/unit/**/*.test.ts'` **2256/2256**. Cada mutante sozinho no componente, suíte inteira e `eslint` do componente: **Q22, Q23, Q24, Q25 e Q09: 2256/2256, `eslint` 0** (vivos hoje, como a story diz); `tsc --noEmit -p .` com Q25 e Q09 juntos: 0. Legítimo `<div className="space-y-2">` em volta do alerta: 2256/2256, `eslint` 0. Escrevi Q22 a Q25 com o wrapper em linhas próprias, como o `@sm`. Primeira tentativa minha com só a pasta `web/` na cópia deu 1713 testes e 60 falhas em todos, inclusive no legítimo (os guardrails leem `docs/` e `supabase/`); refeito com o repositório inteiro. **Não executado por mim:** `npm test` com cobertura, `lint` e `typecheck` da raiz (o worktree só ganha a story), os demais mutantes das tabelas, o protótipo do `@sm`.

## Texto proposto para o plano

Linha B-93 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula):

| B-93 | Revisão local do laudo (`web/src/components/lab/LocalExtractionReview.tsx`), o que sobra do gate da `REL-FIX-038` (B-86), só teste, em `web/tests/unit/guardrails/leitura-local-erros.test.ts`. Story `REL-FIX-069` (Ready, GO 9/10 do `@po`; desenho: AST por acréscimo, sem tocar no suporte de componente nem na B-117): (1) TEST-RF38-01 (medium): `<div hidden>` em volta de `{error && (...)}` (Q22), `hidden` no `<section>` raiz (Q23), `<div inert>` (Q24) ou `<fieldset disabled>` (Q25) acima do aviso ou do botão passam na suíte inteira (2256/2256 medido em `62dffd3`, `lint` e `typecheck` 0); verificadores novos sobem do `<p>` e do `<button>` até o `return` e conferem tag e atributos de cada elemento do caminho; (2) TEST-RF38-02 (low): `onClickCapture` (Q11), `ref` (Q12, Q18) e `popover` (Q19) passam na suíte inteira, e `popover`, `ref`, `aria-busy`, `<details>` e `<dialog>` no alerta caem só por âncora (Q01 a Q04, Q17); lista positiva de atributos e tag fixa; (3) TEST-RF38-03 (low): `disabled` com `!!file` (Q13) ou `!draft` (Q14) cai só por âncora; o `disabled` do botão não pode usar identificador declarado no arquivo além da prop `disabled`, ou o limite fica declarado (decisão do `@po`); (4) TEST-RF38-04 (low): `setPhase` no `finally` de `extract()` (Q09) passa na suíte inteira; lista fechada de sete `setPhase` no componente inteiro (um `useEffect` com `queueMicrotask`, Q09d, também passa hoje); (5) DOC-RF38-01 (low): as duas amostras que dão `!laudoId` como legítima no `disabled` trocam por `!emUso`, a única edição permitida em teste existente. Baixa prioridade | `@dev` `@qa` | B-86 | 0,2 d | Teste que falha com Q09, Q11, Q12, Q18, Q19 e Q22 a Q25 aplicados ao fonte real pela AST e passa no fonte de hoje; Q01 a Q04, Q13, Q14 e Q17 também caem no teste sobre o fonte real; nenhum teste existente afrouxado nem editado, salvo as duas amostras do DOC-RF38-01; `lint`, `typecheck` e `test` verdes |

Ajuste na linha **B-117** (só se o `@po` aceitar a D6): trocar "Pode entrar na B-93, que amplia o mesmo stub." por "Fica fora da B-93 (a `REL-FIX-069` não toca no stub nem neste autoteste)."

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-09 · **Modo:** YOLO · Node v22.23.5 · worktree `wt/b93`, base `62dffd3`. Commit do teste: `deaf0b2`.

### Decisões de implementação

- **IDS:** REUSE de `parse`, `descendants`, `flat`, `finding`, `excerpt`, `bindingNames`, `functionsNamed`, `callsTo`, `insideNestedFunction`, `isWithin`, `ownerName`, `LIVE_VALUES`, `mutate`, `insertAt`, `replaceNode`, `rf38Points`, `withRetryClick`, `assertCaught`, `assertCaughtName`, `assertFindingShape`, `A3C`, `A3C_ALERT`, `A3C_BUTTON`; CREATE só do que a D2 pede, no mesmo arquivo (nenhum arquivo novo). O `declaredNames` existente não serve à D2.2 (não vê parâmetro nem import): criada `namesBoundInFile`.
- **D2.1:** o caminho vai do `<p>` (alerta) ou do `<button>` (botão) até o `return`, passando por condições e parênteses; cada `JsxElement` confere a tag (`p`, depois `div`, depois `section` ou `div`; no botão, `button` e depois `section` ou `div`) e os atributos pela lista positiva (`data-*` por prefixo; `type`, `onClick` e `disabled` só no próprio botão). O fragmento não é `JsxElement`: neutro (PO-5). `aria-live` só `"assertive"` ou `"polite"` literal; `phase` no valor reprova só no caminho do alerta.
- **D2.2:** identificador usado como valor dentro do `disabled` do botão (não conta o nome depois do ponto nem chave de objeto), ligado no arquivo (import, função, classe, variável, desestruturação, parâmetro) e diferente de `disabled`, reprova; a mensagem cita o nome.
- **D2.3:** lugar = função (`extract`, `saveReviewedResults`) + posição em relação ao primeiro `try` do corpo (antes, como instrução direta do corpo; no `try`; no `catch`) + texto sem espaços; cada um dos sete conta uma vez. Fora da lista, repetido, fora de chamada direta ou lugar que falta: `(r)`. A ligação do `useState` não conta.
- Os testes `REL-FIX-069` chamam só os verificadores novos (decisão 5 do `@po`). Os mutantes do fonte real entram pela AST (`insertAt`, `replaceNode`, `wrapNode`, `retagElement`), sem trecho fixo.
- AC6: comentário de uma linha com o limite declarado em cada um dos cinco testes, mais o cabeçalho da seção.
- `[AUTO-DECISION]` "Lugar que repete" (AC4) sem amostra nomeada na story → acrescentada `setPhase('review')` repetido no `try` (razão: o AC4 pede o caso). Q22e (tabela 3, AC1 por tag) entra no AC1, embora a lista do AC1 não o cite (razão: a tabela o atribui ao AC1).
- `[AUTO-DECISION]` Linha `Co-Authored-By` dos commits → a do lembrete de sistema desta sessão (`Claude Opus 5.5`), não a do briefing (`Claude Fable 5.2`) (razão: o lembrete só cede a instrução do próprio dono). O orquestrador pode reescrever se o dono quiser a outra.

### Vermelho antes do verde (AC13)

Testes acrescentados com os quatro verificadores como esboço devolvendo `[]`: `leitura-local-erros` **4/27 falharam** (`REL-FIX-069 AC1` a `AC4`, cada um com "o verificador não acusou nada" na primeira amostra errada); `AC5` verde por desenho (só afirma `[]`). Com a implementação: 27/27.

### Mutantes (AC13), medidos

Cópia `git archive HEAD` do commit do teste antes dos comentários do AC6 (mesmo código; só comentários mudaram depois), repositório inteiro, `web/node_modules` por link, apagada no fim; base da cópia 27/27 no arquivo e 2261/2261 na suíte inteira. Cada mutante aplicado sozinho ao componente por troca de texto (contagem 1 conferida; wrappers em linhas próprias), rodado com `node --test tests/unit/guardrails/leitura-local-erros.test.ts`. Em todos cai também `REL-FIX-069 AC5` (afirma `[]` no fonte real); nos de caminho caem `AC1` e `AC2` (os dois afirmam o fonte real `[]` nos verificadores de caminho).

| Mutante | falhou/total | Testes que caíram |
|---|---|---|
| Q22, Q22b, Q22c, Q22d, Q22e, Q22f, Q22g | 3/27 cada | `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q23, Q23b, Q23c, Q23d | 3/27 cada | `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q24, Q24b, Q24c, Q24d | 3/27 cada | `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q25, Q25b, Q25c, Q25e | 3/27 cada | `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q26w, Q27 | 3/27 cada | `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q18, Q18b | 3/27 cada | `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q01, Q02, Q17 | 4/27 cada | `REL-FIX-031 AC15`, `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q03, Q04 | 4/27 cada | `REL-FIX-031 AC3`, `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q11, Q12, Q19 | 4/27 cada | `REL-FIX-031 AC3`, `REL-FIX-069 AC1`, `AC2`, `AC5` |
| Q13, Q14, Q14b, Q14c | 3/27 cada | `REL-FIX-031 AC3`, `REL-FIX-069 AC3`, `AC5` |
| Q09, Q09b, Q09c, Q09d | 2/27 cada | `REL-FIX-069 AC4`, `AC5` |
| Q09e | 5/27 | `REL-FIX-023 AC6` (dois testes), `REL-FIX-031 AC2`, `REL-FIX-069 AC4`, `AC5` |
| Legítimos: `<div className="space-y-2">` e fragmento `<>...</>` em volta do alerta e do bloco do botão | 0/27 cada | nenhum |

Os nove da linha também na **suíte inteira** (`node --test 'tests/unit/**/*.test.ts'`, 2261 testes): Q22, Q23, Q24, Q25 e Q18 **3/2261**; Q11, Q12 e Q19 **4/2261** (mais `REL-FIX-031 AC3`); Q09 **2/2261**. Nota: na minha forma de Q11, Q12 e Q19 (atributo em linha própria logo depois de `disabled={disabled}`) o `REL-FIX-031 AC3` também cai, ao contrário da forma do `@sm` (viva na suíte); os testes `REL-FIX-069` caem nas duas formas (dentro do teste, os mesmos mutantes entram pela AST depois de `type`).

Dentro dos testes, cada amostra e mutante afirma a tag (`(l)`, `(k)` ou `(r)`; `hidden`/`aria-hidden`/`style`/`inert`/espalhado no `<section>`, Q23 a Q23d e Q25e afirmam `(l)` **e** `(k)`), o AC3 e o AC4 afirmam o nome ou o trecho citado (o "setPhase a menos" afirma `falta setPhase('saved')`), e todos passam por `assertFindingShape`. AC5 (19 refatorações do fonte real pela AST, inclusive o fragmento da PO-5, `disabled || !emUso` e o reset movido da `REL-FIX-038` AC10): `[]` nos quatro verificadores novos.

### Gate de saída (AC14), da raiz do worktree, sobre `deaf0b2`

- `npm run lint`: sem erro nem aviso.
- `npm run typecheck`: 0.
- `npm test`: **2261/2261** (base medida no worktree antes: **2256/2256**), "**Piso de cobertura: OK.**".
- `grep -c '^test('`: 22 para **27**. `git diff -U0 62dffd3 -- web/tests/unit/guardrails/leitura-local-erros.test.ts`: só linhas `+`, salvo as 2 `-` e 2 `+` do AC7. Nenhum `skip`, `todo` nem `only`; nenhum `console.*`; imports e cabeçalho inalterados (`:1-10`); nada de `web/tests/unit/support/`.
- AC12: o `rg -nP` da story sobre os dois arquivos: sem achado.
- AC11: `git diff --stat 62dffd3` mostra só o teste e esta story. **Divergência:** o `origin/main` local avançou para `ec99ebd` (outras stories, 7 arquivos, entre eles `web/tests/unit/obito-error-vazio.test.ts`); contra ele o `diff --stat` mostra também esses arquivos, que não são desta branch. Atualizar a branch é do orquestrador.

### Não executado

- `eslint` e `tsc` nos componentes mutados (os mutantes só mediram os testes); `npm test` com cobertura sobre os mutantes.
- E2E, CI e CodeRabbit (CLI só no WSL do dono).

### Completion notes

Nada em `web/src`, `supabase/`, `.aiox-core/`, `web/tests/unit/support/` nem `stubs/react.mjs` (B-117 fora, D6). O componente não mudou. Limites declarados (AC6): Q15, N03, N11, N07, B11, Q28.

## File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` | por acréscimo: verificadores `alertPathProblems` (l) e `retryPathProblems` (k) pelo caminho até o `return` (auxiliares `jsxPathUpToReturn`, `pathElementProblems`, `retryButton`), `disabledNameProblems` (k) com `namesBoundInFile`, `phaseCallProblems` (r) com `phasePlace`; auxiliares de teste `wrapNode`, `retagElement`, `rf69Points`, `assertTags`, `aroundA3C`; base curta `A69` (PO-4); cinco testes `REL-FIX-069 AC1` a `AC5`; duas amostras `!laudoId` trocadas por `!emUso` (`:1713`, `:1778`; 2 linhas `-`, 2 `+`) |
| `docs/stories/REL-FIX-069.revisao-local-guardrail-ve-ancestrais-lista-de-atributos-disabled-e-setphase.md` | caixas, File List real, Dev Agent Record, Change Log, Status |

Nenhum arquivo de `web/src`, `supabase/` nem `.aiox-core/`.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-93 a partir do gate da `REL-FIX-038`, com os mutantes medidos em `62dffd3`. |
| 2026-12-09 | `@po` (Pax) | Validada: GO 9/10, Draft para Ready. Cinco decisões aceitas; correções PO-1 a PO-5 (AC3, AC4, AC5, AC7 com `!emUso`, D2.1, D4, tarefa do AC7); mutantes Q22 a Q25, Q09 e um legítimo medidos na suíte inteira. |
| 2026-12-09 | `@dev` (Dex) | Implementada em TDD (`deaf0b2`): quatro verificadores novos por acréscimo e cinco testes `REL-FIX-069`; AC7 com `!emUso`; mutantes medidos (AC13); lint, typecheck e `npm test` 2261/2261 verdes. Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #135 mesclado (`f0d4a9c`); CI do PR: run `48383179739` (`pull_request`, cabeça `6a1694e`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2264 testes, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48385099358` (`push`, `f0d4a9c`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2264 testes, "Piso de cobertura: OK.", "E2E Public" 221 passed e 4 skipped; Vercel: deployment de Production `8420300081` success (19:22 UTC) no commit. Plano atualizado (B-93 concluída); Status: Ready for Review → Done |

## QA Results

**Revisor:** `@qa` (Quinn) · **Data:** 2026-12-09 · **Gate:** `docs/qa/gates/REL-FIX-069-revisao-local-guardrail-ve-ancestrais-lista-de-atributos-disabled-e-setphase.yml` · **Veredito: CONCERNS, não bloqueante.**

- **Escopo** (`git diff --stat 62dffd3 HEAD`): só `leitura-local-erros.test.ts` (+576, -2: as duas amostras do AC7) e esta story; nada em `web/src` nem em `web/tests/unit/support/` (`stubs/react.mjs` sem diff, B-117 fora). 22 testes antigos com mesmos nomes e ordem; 27 no total; sem `skip`/`only`/`todo`; `rg` do AC12 sem achado.
- **Gate local, refeito no worktree** (`c8d64a0`): `npm run lint` 0, `npm run typecheck` 0, `npm test` **2261/2261**, "Piso de cobertura: OK.".
- **PO-2, por execução:** apagar o ramo do `!` de `plainDisabledExpression` derruba 2/27 com `!emUso` (REL-FIX-038 AC4 e AC10) e 0/27 com `emUso`. A troca não afrouxa.
- **AC13, refeito:** os quatro verificadores novos devolvendo `[]` derrubam os 4 testes REL-FIX-069 AC1 a AC4; cada verificador sozinho derruba o seu.
- **Mutantes, em cópia do repositório inteiro:** os nove da linha na suíte inteira (Q22 a Q25 e Q18 3/2261; Q11, Q12 e Q19 4/2261; Q09 2/2261) e Q01, Q04, Q13, Q14, Q09d e Q25e no arquivo, com as contagens do Dev Agent Record.
- **Ataques do `@qa`:** mortos `role="none"` no alerta, `onClick` vazio, `setPhase` do `catch` sob `if` (por REL-FIX-023 AC6), alias por objeto e `startTransition`. Achados low: **TEST-RF69-01** (ajudante de render ou IIFE com `return` em bloco e `<fieldset disabled>` ou `<div hidden>` em volta: os verificadores novos devolvem `[]`; a suíte só cai porque a montagem dos mutantes do próprio teste quebra); **TEST-RF69-02** (`<style>` irmão que esconde `[role=alert]`: vivo, 0/2261, `eslint` e `tsc` 0); **TEST-RF69-03** (`disabled || !length` ou `!status`, globais do DOM: cai só pela âncora REL-FIX-031 AC3; a sombra local de `disabled`, já declarada pelo `@po`, vive 0/2261); **MNT-RF69-01** (seis refatorações plausíveis reprovam só pelos verificadores novos: `aria-busy` ou `data-phase` por `phase` no `<section>`, `<span>` no lugar do `<p>`, wrapper `<Card>` ou `<ul><li>`, `setPhase` novo; a mensagem localiza, mas o conserto não diz que a lista fica em `PATH_ATTRIBUTES`/`ANCESTOR_TAGS`/`PHASE_PLACES` nem que pode ser ampliada; em `data-phase` o conserto engana). Passam: wrapper `<div>` com classe e `data-testid`, fragmento, as 19 do AC5.
- **Nada bloqueia:** todos os AC cumpridos e todos os mutantes da story mortos. Os quatro achados vão para uma linha nova proposta no gate (`closure_proposals.linha_nova_proposta`). A linha B-93 pronta e o trecho da B-117 também estão no gate.
- **Não executado:** cobertura sobre os mutantes; `lint`/`typecheck` da raiz sobre os mutantes da story; base 2256 medida pelo `@qa` (dedução: 2261 menos os 5 novos); navegador, E2E, CI e CodeRabbit.
