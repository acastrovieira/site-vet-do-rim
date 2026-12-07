# REL-FIX-038 — Revisão local do laudo: o guardrail do aviso de erro passa a pegar apagar, esconder ou travar (só testes)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-86** de `docs/plano-conclusao-2026-12.md:140` (o que sobra do gate da `REL-FIX-031`, iteração 2): achados `TEST-RF31-05` (medium) e `TEST-RF31-06` (low) do gate `docs/qa/gates/REL-FIX-031-guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.yml` (`issues:` em `:532-586`; mutantes em `iteracao_2.fonte_proprios_do_qa` `:145-163` e `iteracao_2.verificador` `:167-188`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,1 d; **proposta 0,15 d** (D6). Baixa prioridade.
**Dependência:** `REL-FIX-031` (B-67, Done, no `main`). Árvore do levantamento: `main` em `377fb51`. Não depende da `LAB-FIX-016` (B-41); ver "Desenho" e D1.
**Numeração:** `REL-FIX-038` indicada pelo orquestrador. Linha nova no plano: só a **B-93**, e só se o `@po` aceitar a D7.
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
2. **AC2 (TEST-RF31-05, N02, N02b, N08):** (l) acusa `(l)` quando um elemento entre `<p>{error}</p>` (inclusive) e a condição tem atributo `hidden`, `aria-hidden`, atributo espalhado ou atributo cujo valor usa `phase`. Amostras erradas sobre A3C (`:1112`): `hidden`, `hidden={phase === 'error'}`, `aria-hidden="true"`, `{...props}` no `<div role="alert">`; `hidden` no `<p>`. Amostras certas (devolvem `[]`): `aria-live="assertive"` e `className` sem `hidden` no alerta. Mutantes sobre o fonte real: N02, N02b, N08 reprovados.
3. **AC3 (TEST-RF31-06, N10):** (q) acusa `(q)` para `return` ou `throw` dentro de qualquer `catch` de `extract()`. Amostras erradas sobre A5: `if (cancelled) return` antes do `setError(message)`; `return` no início do `catch`, antes do `if (photoImage)`; `throw` no `catch`. Mutantes sobre o fonte real: N10 reprovado.
4. **AC4 (TEST-RF31-06, N01):** (k) acusa `(k)` quando `disabled` do botão de extração não depende de nenhum identificador (sem valor, `{true}`, `{1}`, texto). Amostras erradas sobre A3C: `disabled`, `disabled={true}`, `disabled="true"`. Amostra certa: `disabled={disabled || ocupado}` devolve `[]`. Mutante sobre o fonte real: N01 reprovado.
5. **AC5 (TEST-RF31-06, W02, W03, W08, W10):** amostras que **seguram** cada mutante do verificador (cada uma só passa com o verificador sem o afrouxamento): **EW02** (`setError(null)` só depois do `try`, nenhum antes) devolve `(p)`; **EW03** (`setError('aviso')` antes do `try`, no lugar do `null`) devolve `(p)`; **EW08a** (`onClick={() => void extractAll()}`) e **EW08b** (`onClick={() => void cancelar('extract')}`) devolvem `(k)`; **EW10** (`role="alert"` num elemento **acima** da condição, e nenhum entre o `<p>` e ela) devolve `(l)`. Medição obrigatória do `@dev`: aplicar W02, W03, W08 e W10 ao verificador, **antes** das regras novas do AC1 e do AC2, e ver as amostras caírem. Com a regra nova do AC1 (superconjunto), W02 e W03 viram **equivalentes por redundância**: a amostra continua sendo acusada pela regra nova. Declarar isso na seção "Dev Agent Record" (não é falha).
6. **AC6 (limite declarado):** N03, N11 (classe CSS) e N07 (`abort()` extra no `onClick`) **não** são reprovados e **não** ganham teste que finja prendê-los. Um comentário curto no teste de cada AC diz isso (uma linha), e a seção "Riscos" abaixo vale como registro. Nenhuma regra por lista de classes (D5).
7. **AC7 (mensagens):** cada problema novo segue `(tag) arquivo:linha: o que foi achado; conserto: ...`, com `COMPONENT` e a linha do nó, no máximo 90 caracteres do código achado e 300 na mensagem; os testes usam `assertFindingShape` (`:937`) como os demais. Nenhuma mensagem despeja o arquivo.
8. **AC8 (nada removido, pulado nem afrouxado):** `git diff -U0` de `leitura-local-erros.test.ts` mostra **só linhas `+`**; nenhum `skip`, `todo` ou `only`; os 16 testes de hoje seguem e passam sem edição, inclusive os de âncora (`REL-FIX-023 AC6 ... PDF_BRANCH`, `REL-FIX-031 AC3`, `AC15`). Contagem: `grep -c '^test('` de 16 para **pelo menos 21** (um por AC1 a AC5); `npm test` de 1807 para **pelo menos 1812** ("pelo menos" e diferença, porque a base muda sozinha se outra story entrar antes).
9. **AC9 (regra da casa):** `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes **sem edição**; `leitura-local-erros.test.ts` continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:6-10`) e mantém o cabeçalho de guardrail (`:1-5`). **Não** importa nada de `web/tests/unit/support/`.
10. **AC10 (refatoração legítima não reprova):** o fonte real com cada uma destas mudanças, aplicada por AST, devolve `[]` nos verificadores novos: classe `sm:hidden` no ícone do alerta (irmão do `<p>`, fora do caminho); `aria-live="assertive"` no alerta; `disabled={disabled || ocupado}`; `setError(null)` movido para depois de `setConfirmed(false)` (ainda antes do `try`). (O autoteste antigo por âncora pode cair nas duas últimas; ver Riscos 3.)
11. **AC11 (nada em `web/src`; fonte real sem edição):** `git diff --stat` do trabalho mostra só `web/tests/unit/guardrails/leitura-local-erros.test.ts`, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador). Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/`, `web/tests/unit/support/` nem outro teste muda. Os verificadores novos devolvem `[]` sobre o fonte real de `377fb51` (ou da cabeça do `main`).
12. **AC12 (sem caractere invisível literal):** nenhum dos arquivos tocados (o teste e esta story) tem caractere invisível literal. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sobre os dois arquivos sem achado. Caractere especial em amostra entra por escape.
13. **AC13 (cada mutante morre, medido):** aplicados **um por vez**, em cópia `git archive HEAD` fora da árvore: N06, N06b (`setError('')`), N06c (`setError(() => null)`), N06d (depois do `try`), N12, N02, N02b, N08, N10, N10b, N01 e N01b deixam vermelho, em `leitura-local-erros.test.ts`, um teste **que roda o verificador sobre o fonte real** (não só autoteste por âncora); o `@dev` registra, por mutante, `falhou/total` e o nome do teste que caiu. N03, N11 e N07 ficam verdes e declarados (AC6).
14. **AC14 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída do `npm test`. `npm run check:predeploy` recomendado antes de entregar. `git status --porcelain` limpo ao fim.
15. **AC15 (sem PII, sem efeito colateral):** as amostras são código sintético (nenhum nome, e-mail, CPF, telefone nem texto clínico); nenhum `console.*` novo; nenhum arquivo escrito fora de `web/tests/unit/guardrails/`.

## Mutantes que `@dev` e `@qa` devem matar

`F` = `LocalExtractionReview.tsx`, `T` = `leitura-local-erros.test.ts`. Cada diff é **texto exato** de `377fb51`. "Hoje" é a medição da seção "Estado de hoje". O `@dev` aplica ao fonte real por AST; o texto abaixo é só para localizar o nó.

**Do fonte (o teste sobre o fonte real deve cair):**

| Id | Arquivo | De | Para | Hoje | Tem de cair em |
|---|---|---|---|---|---|
| N06 | F | `      if (controllerRef.current === controller) controllerRef.current = null\n` (`:102`) | o mesmo mais `      setError(null)\n` | verde | (p) |
| N12 | F | idem | o mesmo mais `      if (phase === 'error') setError(null)\n` | verde | (p) |
| N06b | F | idem | o mesmo mais `      setError('')\n` | (não medido na suíte; ver "Não conferido") | (p) |
| N06c | F | idem | o mesmo mais `      setError(() => null)\n` | (não medido) | (p) |
| N06d | F | `    } finally {\n      if (controllerRef.current === controller) controllerRef.current = null\n    }\n` | o mesmo mais `    setError(null)\n` depois do `finally` | (não medido) | (p) |
| N02b | F | `role="alert">` (`:238`) | `role="alert" hidden={phase === 'error'}>` | 1806/1807 | (l) |
| N02 | F | idem | `role="alert" hidden>` | 1806/1807 | (l) |
| N08 | F | idem | `role="alert" aria-hidden="true">` | 1806/1807 | (l) |
| N10 | F | `        setPhase(cancelled ? 'idle' : 'error')\n        setError(message)` (`:98-99`) | `...\n        if (cancelled) return\n        setError(message)` | 1806/1807 | (q) |
| N10b | F | `      if (photoImage) {` (`:89`) | `      if (error) return\n      if (photoImage) {` | (não medido) | (q) |
| N01 | F | `          disabled={disabled}\n` (`:209`) | `          disabled\n` | 1806/1807 | (k) |
| N01b | F | idem | `          disabled={true}\n` | (não medido) | (k) |

**Do verificador (as amostras do AC5 devem cair):** W02, W03, W08 e W10, como na tabela da seção "Estado de hoje" (hoje todos verdes). O `@dev` mede cada um **antes** das regras novas.

**Equivalentes ou declarados (têm de ficar verdes):** N03, N11 (classe CSS), N07 (teórico), e os do AC10 (refatorações legítimas).

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-031` (`:145-188`, `:532-586`) e `leitura-local-erros.test.ts` (verificadores `:593-660`, `:749-775`; testes `:1147`, `:1268`, `:1316`).
- [ ] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base: `leitura-local-erros` 16/16 e suíte inteira 1807/1807 (ou o número da cabeça).
- [ ] **Medir os quatro W antes** (AC5): afrouxar o verificador de hoje e confirmar a suíte verde; guardar.
- [ ] **Vermelho (AC5):** escrever as amostras EW02, EW03, EW08a, EW08b e EW10 e ver cada uma cair com o respectivo W aplicado; depois ver verde sem o W.
- [ ] **Vermelho (AC1):** auxiliar de mutante por AST; amostras do AC1 (erradas e certas) ainda sem a regra; ver vermelho nas erradas. Implementar a regra no (p); ver verde; fonte real `[]`; N06, N12, N06b, N06c, N06d reprovados.
- [ ] **Vermelho (AC2):** o mesmo para o (l) (amostras do AC2); N02, N02b, N08.
- [ ] **Vermelho (AC3):** o mesmo para o (q); N10, N10b.
- [ ] **Vermelho (AC4):** o mesmo para o (k); N01, N01b.
- [ ] Conferir AC10: as quatro refatorações legítimas por AST devolvem `[]`.
- [ ] Conferir AC6: N03, N11 e N07 verdes e comentados no teste.
- [ ] Conferir AC8, AC9, AC11 e AC12 (`git diff -U0` só `+`, contagens, `rg` dos invisíveis, nenhum arquivo fora do previsto).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total` e o teste que caiu; W02 e W03 antes e depois).

## Riscos

1. **Falso positivo em refatoração legítima do componente.** As regras novas são mais estritas: extrair o alerta para `<ErrorAlert error={error} />`, trocar o `<div>` por um componente, renomear `phase` ou `error`, ou espalhar props no alerta reprova com "conserto: ...". É o custo de um guardrail de forma (mesma natureza do risco 1 da `REL-FIX-031`); a mensagem diz arquivo, linha e conserto. O AC10 prende as refatorações que **devem** passar (classe em ícone, `aria-live`, `disabled` composto, ordem do reset).
2. **O autoteste antigo por âncora cai em refatoração legítima.** Medido nesta árvore: com `aria-live="assertive"` no alerta, `REL-FIX-031 AC15` cai (âncora `dark:text-amber-200" role="alert">`); com `setError(null)` depois de `setConfirmed(false)`, `AC14` cai (âncora do reset). É o limite pré-existente da `REL-FIX-031` (INFO-RF31-01, DOC-RF31-02), **fora desta story**: nenhum teste anterior é editado. Quem fizer essas refatorações ajusta a âncora na mesma mudança.
3. **N03 e N11 (classe CSS) e N07 ficam vivos.** Quem esconder o aviso por classe (`hidden`, `sr-only`, `invisible`, `opacity-0`, `[display:none]`) passa por todos os testes. Só um teste em navegador ou um olhar de revisão pega. Declarado; alternativa em D5.
4. **Duplicar o que o teste antigo por âncora já derruba por acaso.** N02, N02b, N08, N01 e N10 já deixam a suíte vermelha; depois desta story caem pelo teste certo e continuam caindo pelo antigo. Sem custo, e o antigo não é editado.
5. **Teste que passa pela razão errada.** Os mutantes sobre o fonte real entram por AST, e o teste afirma o **problema do verificador** (a tag), não só "ficou vermelho". Senão a falha seria o `mutate()` lançando "trecho não encontrado", como hoje.
6. **Redundância W02 e W03.** A regra nova do AC1 é superconjunto da antiga; depois dela, W02 e W03 não podem ser mortos por teste. A medição "antes" do AC5 é a prova; depois ficam declarados equivalentes por redundância.
7. **Caractere invisível.** Edição futura (as ferramentas convertem `\u` em literal). O AC12 pede conferência por comando.
8. **Indireção por variável local.** `const bloqueado = disabled || phase === 'error'` seguido de `disabled={bloqueado}` não é visto pelo (k) (o identificador é `bloqueado`), nem uma condição do alerta calculada antes do `return`. Limite declarado, o mesmo do risco 8 da `REL-FIX-031`.

## Fora de escopo

- Qualquer mudança em `web/src` (o componente, o extrator, a página, `local-review.ts`).
- Editar o plano, os gates ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).
- Esconder por classe CSS (N03, N11) e N07: declarados, não presos (D5).
- O teste de comportamento do componente e qualquer ampliação de `web/tests/unit/support/componente/` (B-93, D7; a `LAB-FIX-016` ainda não foi mesclada).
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

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Desenho: (A) AST no guardrail existente; (B) teste de comportamento com o suporte da `LAB-FIX-016`; (C) `TypeChecker` | **A**, sem depender da `LAB-FIX-016` | Medido: A mata os 12 mutantes de fonte sem esperar ninguém; B exige três ampliações no suporte de outra story ainda não mesclada |
| D2 | (p): só `setError(null)` fora do reset (como a linha), ou **toda** chamada `setError(` fora das três formas conhecidas | **Toda** | Cobre `setError('')` e `setError(() => null)`, que também apagam o aviso e a linha não pega. Custo: ~10 linhas. Contra: mais estrito, reprova um quarto `setError(...)` legítimo no futuro (o conserto é ajustar a lista) |
| D3 | (l): reprovar também atributo espalhado (`{...props}`) no caminho | **Sim** | Falha fechada: não dá para saber o que o espalhamento traz. Contra: reprova um componente de alerta que receba props espalhadas (refatoração do Riscos 1) |
| D4 | (q): `return`/`throw` em qualquer `catch` de `extract()` (N10 e N10b), ou só antes do `setError(message)` no `else` (como a linha) | **Todo o `catch`** | O mesmo estrago por outro lugar (N10b) passaria. Contra: reprova um `return` legítimo no `catch` (não há hoje) |
| D5 | Classe CSS (N03, N11): (declarar) como a linha manda; (lista) reprovar `hidden`, `sr-only`, `invisible` e variantes no caminho do alerta | **Declarar** | Lista de classes é incompleta por natureza (Tailwind, variantes, `[display:none]`, CSS global) e dá falsa segurança. Se o `@po` quiser a lista, é um AC a mais de ~6 linhas |
| D6 | Estimativa: 0,1 d (linha) ou 0,15 d | **0,15 d** | Quatro regras novas, ~20 amostras, o auxiliar por AST e a medição de 12 mutantes de fonte e 4 de verificador (duas medições dos W). Com D2, D3 e D4 reduzidos à forma da linha, 0,1 d basta |
| D7 | Abrir a linha **B-93** (teste de comportamento da revisão local, só depois do merge da `LAB-FIX-016`) | **Abrir, baixa prioridade**, ou não abrir e declarar N03/N11/N07 só | Complementa o A (prova o resultado, não a forma); custo e dependência no "Desenho". Texto proposto abaixo |

## Texto proposto para o plano

**Linha nova B-93** (só se o `@po` aceitar a D7; 6 colunas e 7 barras, nenhuma barra dentro de célula):

```
| B-93 | Revisão local do laudo (`web/src/components/lab/LocalExtractionReview.tsx`): teste de comportamento do aviso de erro com o suporte de componente (`web/tests/unit/support/componente/`) que a `LAB-FIX-016` (B-41) traz, depois do guardrail por AST da `REL-FIX-038` (B-86). Monta o componente com React simulado, falha a leitura e confere, pelo resultado e não pela forma do JSX: aviso presente e com o texto da tabela, botão de tentar de novo ativo, aviso mantido no cancelamento e na segunda tentativa. Exige ampliar o suporte: `useMemo`, os ícones do componente e import relativo sem extensão. Só teste mais o suporte, `web/src` sem diff. Baixa prioridade | `@dev` `@qa` | B-41; B-86 | 0,15 d | Teste que falha com N06, N12, N02, N02b, N08, N10 e N01 aplicados ao fonte real e passa no de hoje; o suporte ampliado sem quebrar o teste da `LAB-FIX-016`; `lint`, `typecheck` e `test` verdes |
```

**Quando implementada** (a linha B-86, `docs/plano-conclusao-2026-12.md:140`): o `@qa` preenche o veredito e o `N/N` do `npm test`; as colunas ficam as do plano (responsáveis `@dev` `@qa`, dependência B-67), com a estimativa da decisão D6 e o critério do plano.

## File List (prevista)

- `docs/stories/REL-FIX-038.revisao-local-guardrail-do-aviso-de-erro-reforcado.md` (esta story)
- `web/tests/unit/guardrails/leitura-local-erros.test.ts` (só acréscimo)
- (no fim) `docs/qa/gates/REL-FIX-038-*.yml` (`@qa`) e a linha B-86 do plano (orquestrador)

Nenhum arquivo de `web/src` entra.

## File List

(a preencher pelo `@dev`)

## Dev Agent Record

(a preencher pelo `@dev`: cada mutante com `falhou/total` e o teste que caiu; W02 e W03 antes e depois; contagens)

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

## QA Results

(a preencher pelo `@qa`)
