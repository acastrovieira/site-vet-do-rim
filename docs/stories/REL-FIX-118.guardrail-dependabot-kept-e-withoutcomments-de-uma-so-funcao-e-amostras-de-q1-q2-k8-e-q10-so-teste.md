# REL-FIX-118 — Guardrail do `dependabot.yml` depois da `REL-FIX-104`: `kept` e `withoutComments` derivam de uma só função (`keptLines`), com amostras para a linha de um espaço, a linha só de tabulação, `# c` depois de U+00A0 ou U+000C e U+0085 antes de `x: 1` (só teste)

**Status:** InReview
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-162** de `docs/plano-conclusao-2026-12.md:212` (linha que começa com `| B-162 |`): desenho B da B-127, adiado pela `REL-FIX-104` (D2 do `@po`), mais o acréscimo do gate do `@qa` da `REL-FIX-104` (`docs/qa/gates/REL-FIX-104-guardrail-dependabot-amostras-de-kept-separadores-de-linha-espaco-antes-do-comentario-e-linha-em-branco-so-teste.yml`, `TEST-RF104-01`, low: mutantes Q1, Q2 e Q10 vivos).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano, palpite, não medido; mantida: uma função, um teste e três frases de comentário).
**Dependência:** B-145 (`REL-FIX-104` Done, PR #176, `ae9b8ed`), ancestral da base desta árvore.
**Árvore do levantamento:** worktree `wt-b162`, branch `local/b162`, base `ddc6099f842096ac9db275818f40a4f84631ecdd` (`main` de 2026-12-15).
**Numeração:** `REL-FIX-118` indicada pelo orquestrador; linhas novas do plano: **B-185** (residual declarado da família aberta E1 a E4t, D-PO3 do `@po`); B-186 não usada (ver "Linhas do plano").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** O `.github/dependabot.yml` real não é editado: as formas entram como **amostras de texto em memória**. Muda um arquivo de código: `web/tests/unit/guardrails/dependabot.test.ts`.
**Como foi conferido:** leitura mais **execução**, em cópias `git archive` da base (`/tmp/claude-0/s/944647417887/scratchpad/sm-b162/base`, `base-plus`, `proto-B`), `web/node_modules` por link só nas cópias (o worktree não recebeu link), Node v22.23.5. Mutante = troca de texto que falha se o trecho "De" não casar exatamente uma vez (`mut.py`, `run-muts.py`, na pasta acima). Profundidades ditas ao lado do número: **arquivo** (`node --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`, no `web/` da cópia) e **suíte** (`npm test`, da raiz da cópia).

## Problema

### Em linguagem simples

O teste do `dependabot.yml` lê o arquivo como texto e, ao recusar uma linha, diz o número dela. Para achar o número, ele faz duas leituras do mesmo texto: uma tira as linhas de comentário (`withoutComments`) e outra guarda o número cru de cada linha que sobrou (`kept`). Hoje as duas escrevem a mesma regra por conta própria (cortar o texto em cada `\n` e tratar como comentário a linha que começa com `#` depois de espaços). Se alguém mexer numa e esquecer a outra, o número sai errado e a suíte continua verde. A `REL-FIX-104` fechou isso com amostras para as formas conhecidas; falta tirar a causa (a regra escrita duas vezes) e cobrir três formas que o gate dela achou vivas e que a refatoração não resolve sozinha. Nada disso muda o que o guardrail aceita ou recusa hoje: é rede de proteção contra um refator futuro do próprio teste.

### No código (lido em `ddc6099`; blob do arquivo igual ao da `REL-FIX-104`)

| O quê | Onde (`web/tests/unit/guardrails/dependabot.test.ts`) | Fato |
|---|---|---|
| Texto sem comentários | `withoutComments`, `:58` | `text.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')` |
| `kept` | `updateItems`, `:72` | `text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [at]))` (repete a divisão e o regex de `:58`) |
| Uso de `kept` | `updateItems`, `:83` | `rawAt: (line: number) => kept[firstLine + line]` |
| Ocorrências de `/^\s*#/` no arquivo | `grep -c` | 2 na base (`:58`, `:72`); 1 no protótipo |
| Outro `withoutComments` | `web/tests/unit/guardrails/ci-workflows.test.ts:231` | função própria de outro guardrail, **fora de escopo** (não é lida por este arquivo) |
| Comentário de `analyze` | `:322-329` | diz que `kept` "escreve de novo a divisão por `\n` e o regex de comentário"; precisa mudar com a função única |
| Testes de `kept` já existentes | `REL-FIX-082 AC1, AC2`, `REL-FIX-096 AC1 a AC3`, `REL-FIX-104 AC1` | 32 testes no arquivo; nenhum é editado |

## Estado de hoje, medido (cópia `git archive` de `ddc6099`)

**Base:** SHA-256 de `dependabot.test.ts` `d8d309acbd3d0aa0084e21a95a5c9d9886b8d2a37f674c91af2eec3d742e4584` (o mesmo fixado pela `REL-FIX-104`); arquivo **32/32**; suíte **2751 testes, 0 falhas, 0 cancelados, 0 pulados, 0 todo**, "Piso de cobertura: OK.".

### Cada afirmação da linha B-162, reproduzida por execução

| Afirmação da linha | Reproduz? | Medido |
|---|---|---|
| "arquivo 32/32" | sim | 32 testes, 0 falhas na base |
| "K6 e K7 aplicados a ela caem (1/32)" | **sim** | protótipo (`keptLines`): K6, K7, K7f, K7v 1/32 (falha em `REL-FIX-104 AC1`) |
| "K8, K8n, X5, X5c, E1, E3 e E4 aplicados a ela ficam 0/32" | **sim** | protótipo só com o refator (sem teste novo, 32/32): K8, K8n, X5, X5c, E1, E3, E4 todos 0/32. **Acrescento:** K8f, E5, X5b também 0/32 (na base caem 1/32), e E1d (U+001D), E1e (U+001E), E4f e E4t (`\s` sem U+FEFF ou sem U+3000 antes do `#`) 0/32 |
| "Q10: `withoutComments` dividido por U+0085 com `kept` intacto, vivo (0/32)" | **sim, na base** | 0/32 na base. **Com uma só função o mutante deixa de existir** (as duas leituras mudam juntas): ele vira K6 aplicado a `keptLines`, que cai (1/32) |
| "Q1 (`kept` pula linha de exatamente um espaço) e Q2 (só tabulação) vivos" | **sim, na base** | 0/32 na base; aplicados a `keptLines` também 0/32 sem teste novo |
| "o ganho medido é só tirar a escrita dupla" | **sim, com um custo medido** | os mutantes de `kept` sozinhos (K8, K8n, K8f, E5, X5, X5b, X5c) **morrem na base** (1/32) porque `kept` e `withoutComments` divergem; com a função única eles mudam as duas leituras juntas, **nenhum teste de hoje os pega** (0/32). A equivalência não vale para eles: com texto aleatório mudam `analyze` (K8: 1 de 20000 textos; X5: 4; X5c: 1; corpus abaixo) |
| "U+001D e U+001E como separador e U+FEFF ou U+3000 antes do `#` também 0/32" | **sim** | E1d, E1e, E4f, E4t 0/32 na base e com a função única |

**Decisão-chave do `@sm` (para o `@po` ratificar):** desenho B **com um teste novo** (AC2) que cobre Q1, Q2, K8, K8f e Q10 e, de brinde, devolve a morte de K8, K8n, K8f, E5, X5, X5b e X5c que o refator tiraria. Sem o teste, o desenho B **perde** sete mortes que a base tem. Ver "Perguntas ao dono".

## Valor

Tira a escrita dupla da regra de comentário e da divisão de linhas: um refator do guardrail deixa de poder mudar só um dos lados. Fecha o `TEST-RF104-01` (Q1, Q2, Q10) por amostra ou por construção e não perde a cobertura que as amostras da `REL-FIX-104` davam a K8, X5 e irmãos.

## Comportamento esperado

Nenhuma mudança de comportamento do guardrail nem do produto: `analyze`, `updateItems`, `withoutComments` e `rawAt` dão o mesmo resultado para todo texto. `dependabot.test.ts` ganha **uma função** (`keptLines`) e **um teste** no fim (arquivo 32 para 33; suíte **base + 1**; no `ddc6099`, 2751 para **2752**) e três frases de comentário trocadas. Nenhuma tabela e nenhuma asserção existente muda.

## Desenho

| | Desenho | Prós | Contras |
|---|---|---|---|
| A | só amostras, sem tocar em `kept` | nenhum código de verificador | a escrita dupla fica; a B-162 pede a função única |
| **B (recomendado)** | **`keptLines(text)` devolve `{ line, at }` por linha mantida; `withoutComments` e `kept` leem só ela; um teste novo** | uma só divisão e um só regex; K6 e K7 aplicados à função caem; Q10 deixa de existir; Q1, Q2, K8, K8f e Q10 com amostra; K8, K8n, K8f, E5, X5, X5b, X5c voltam a cair | muda código de verificador (duas linhas); o teste novo confere o texto do item `/web` inteiro |
| B0 | B sem o teste novo | mais barato | perde sete mortes que a base tem (K8, K8n, K8f, E5, X5, X5b, X5c) e deixa Q1 e Q2 vivos |

Fora do desenho (declarados): E1, E1d, E1e, E3 (separador de linha raro), E4, E4f e E4t (espaço raro antes do `#`) seguem vivos (0/33) com a função única e o teste novo; são a família aberta já declarada na B-145 e na B-162 (um caractere por amostra). `withoutComments` de `ci-workflows.test.ts:231` não é tocado.

### Diff fixado pelo `@po` (o `@dev` aplica com `git apply`, sem redigitar)

O `@po` partiu do protótipo do `@sm` (`/tmp/claude-0/s/944647417887/scratchpad/sm-b162/REL-FIX-118.proto.diff`, SHA-256 `fced64d789a9e91c471f62259ed5c9b83103e32101f2ac242f50f2a90201a625`, conferido) e trocou só comentário e uma mensagem de asserção (código e amostras iguais ao protótipo):

1. comentário de `keptLines`: o protótipo dizia "a divisão por `\n` e o regex de comentário escritos uma vez", mas `text.split('\n')` aparece em outros pontos do arquivo (por exemplo `:200`, leitura da forma do arquivo); o texto fixado restringe a frase às duas leituras;
2. comentário de `analyze`: "e os dois não podem divergir" (frase universal sobre o futuro) trocada por "das duas leituras estão escritos uma vez, em `keptLines`" (fato do código);
3. enumeração das formas com amostra: reordenada para não sugerir que U+0085 está "dentro do item /web";
4. mensagem da primeira asserção do teste novo: "(analyze; withoutComments mantém a linha)" era falsa para K8, K8f e Q10 (a linha de comentário sai); fica "(analyze, withoutComments)".

Arquivo do diff (fora da árvore): `/tmp/claude-0/s/944647417887/scratchpad/po-b162/REL-FIX-118.final.diff`. O texto abaixo é o mesmo, byte a byte; `git apply --check` passou no worktree em `ddc6099` (blob da base `c63f8dc15cb75de58fa88822e46afecb081c6d77`).

- SHA-256 do diff: `8cebf3bb18be5806b001b2c21a6aa719c4dc126038a74c9bd3d974af9b42e73e`
- **SHA-256 final de `web/tests/unit/guardrails/dependabot.test.ts`: `c69dcd46d80029635cecbf274ccd3531b287b37f838e422ccbce75b89e5701dd`** (base: `d8d309acbd3d0aa0084e21a95a5c9d9886b8d2a37f674c91af2eec3d742e4584`; o protótipo do `@sm`, `7ca41a74...db16`, deixa de valer)
- Numstat contra a base: **39 e 5**. Medido pelo `@po` em cópia `git archive` de `ddc6099` com o diff aplicado: arquivo **33/33**; suíte **2752** (base 2751), 0 falhas, 0 cancelados, 0 pulados, 0 todo, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` "Migration integrity PASS: 46 active file(s)"; 0 caractere invisível literal no arquivo.
- Título exato do teste novo: `REL-FIX-118 AC2: linha de um espaço, linha só de tabulação, # c depois de U+00A0 ou U+000C e U+0085 antes de x: 1 dão o item /web e details esperados`.

```diff
diff --git a/web/tests/unit/guardrails/dependabot.test.ts b/web/tests/unit/guardrails/dependabot.test.ts
index c63f8dc15cb75de58fa88822e46afecb081c6d77..a222a070f684a5a8e0aef63c0b4bd2ef4c39d99c 100644
--- a/web/tests/unit/guardrails/dependabot.test.ts
+++ b/web/tests/unit/guardrails/dependabot.test.ts
@@ -55,7 +55,10 @@ const FIX =
 
 type Group = { name: string; dependencyType?: string; patterns: string[]; excludes: string[] }
 
-const withoutComments = (text: string) => text.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
+// Linhas mantidas (REL-FIX-118): `withoutComments` e `kept` (em `updateItems`) leem só esta função, onde estão a divisão
+// do texto cru por `\n` e o regex de comentário que as duas usam; cada linha mantida vem com o índice dela no texto cru.
+const keptLines = (text: string) => text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [{ line, at }]))
+const withoutComments = (text: string) => keptLines(text).map(({ line }) => line).join('\n')
 const unquote = (value: string) => value.replace(/^(["'])(.*)\1$/, '$2')
 const globMatches = (pattern: string, name: string) =>
   new RegExp(`^${unquote(pattern).split('*').map((part) => part.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')).join('.*')}$`).test(name)
@@ -69,7 +72,7 @@ const globMatchesAnyCase = (pattern: string, name: string) => globMatches(patter
 // de CR, U+2028 e U+2029, então um item pode começar no meio de uma linha crua: o número sai desta leitura, não de uma segunda.
 function updateItems(text: string) {
   const flat = withoutComments(text)
-  const kept = text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [at]))
+  const kept = keptLines(text).map(({ at }) => at)
   const tops = [...flat.matchAll(/^updates:\s*$/gm)]
   if (tops.length === 0) return []
   const from = tops[0].index + tops[0][0].length
@@ -321,13 +324,16 @@ function analyze(text: string) {
   const unrecognized = fileShapeProblems(text)
   // Detalhes (REL-FIX-044): os da forma do arquivo e, com número e motivo, cada linha que só a regra do nome recusa
   // (J1, J2). O número (REL-FIX-082) é a posição da linha no item /web que `groupsOf` leu (`unrecognizedAt`), levada
-  // à linha crua por `rawAt` do mesmo item de `updateItems`, sem busca por texto. `rawAt` lê `kept`, que escreve de novo
-  // a divisão por `\n` e o regex de comentário de `withoutComments` (kept e withoutComments não derivam de uma função só).
+  // à linha crua por `rawAt` do mesmo item de `updateItems`, sem busca por texto. `rawAt` lê `kept`, o índice cru que
+  // `keptLines` guarda para cada linha mantida; `withoutComments` lê o texto da mesma função (REL-FIX-118). A divisão por
+  // `\n` e o regex de comentário das duas leituras estão escritos uma vez, em `keptLines`.
   // Formas com amostra que pina esse número: comentário de coluna 0 com espaço depois do `#` (REL-FIX-082 AC1, AC2);
   // `#c` sem espaço, `# c` com 2 espaços antes e tabulação antes de `# c`, antes do item /web; CR, U+2028 ou U+2029 no
   // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3); U+0085, U+000B ou U+000C
   // antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes
-  // do item /web (REL-FIX-104 AC1). Forma sem amostra é pendência de linha do plano.
+  // do item /web (REL-FIX-104 AC1); linha de um espaço, linha só de tabulação e `# c` depois de U+00A0 ou de U+000C, dentro
+  // do item /web, e U+0085 antes de `x: 1` na linha de `version: 2` (REL-FIX-118 AC2). Forma sem amostra é pendência de
+  // linha do plano.
   const details = fileShapeDetails(text)
   const sameLine = (seen: string, line: string) => seen.replace(/(?:\\u0020)+$/, '') === line
   const shapeAt = new Map(details.map(({ number, line }) => [number - 1, line]))
@@ -1636,3 +1642,31 @@ test('REL-FIX-104 AC1: U+0085, U+000C ou U+000B antes de # z na linha de version
     )
   }
 })
+
+// REL-FIX-118 (B-162): amostras do item /web e de `details` para o que a função única `keptLines` mantém ou tira: linha de
+// um espaço e linha só de tabulação dentro do item (Q1, Q2), `# c` depois de U+00A0 ou de U+000C dentro do item (K8, K8f) e
+// U+0085 seguido de texto que não é comentário na linha de `version: 2` (Q10). O texto do item é conferido inteiro: é ele
+// que muda se a função tirar ou mantiver a linha errada, e `details` confere o número de cada linha recusada.
+test('REL-FIX-118 AC2: linha de um espaço, linha só de tabulação, # c depois de U+00A0 ou U+000C e U+0085 antes de x: 1 dão o item /web e details esperados', () => {
+  const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
+  const head = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n'
+  const tail = '    groups:\n      - x\n'
+  const item = (line: string) => `    package-ecosystem: npm\n    directory: /web\n${line}${tail}`
+  // [caso, texto, item /web inteiro, details inteiros]. Sintéticas; U+0009, U+000C, U+00A0 e U+0085 só por escape.
+  const samples: [string, string, string, [number, string, string][]][] = [
+    ['Q1 (linha de um espaço no item /web)', `${head} \n${tail}`, item(' \n'), [[7, '- x', shapeName]]],
+    ['Q2 (linha só de tabulação no item /web)', `${head}\t\n${tail}`, item('\t\n'), [[5, '\\u0009', CHAR_REASON], [7, '- x', shapeName]]],
+    ['K8 (U+00A0 e # c dentro do item /web)', `${head}\u00a0# c\n${tail}`, item(''), [[5, '\\u00a0# c', CHAR_REASON], [7, '- x', shapeName]]],
+    ['K8f (U+000C e # c dentro do item /web)', `${head}\u000c# c\n${tail}`, item(''), [[5, '\\u000c# c', CHAR_REASON], [7, '- x', shapeName]]],
+    ['Q10 (U+0085 e x: 1 na linha de version: 2)', `version: 2\u0085x: 1\nupdates:\n${head.slice(head.indexOf('  - '))}${tail}`, item(''), [[1, 'version: 2\\u0085x: 1', CHAR_REASON], [6, '- x', shapeName]]],
+  ]
+  for (const [id, text, webItem, details] of samples) {
+    const read = analyze(text)
+    assert.deepEqual(read.webItems, [webItem], `${id}: texto do item /web inteiro (analyze, withoutComments)`)
+    assert.deepEqual(
+      read.details.map(({ number, line, reason }) => [number, line, reason]),
+      details,
+      `${id}: número, linha e motivo de cada entrada de details, na ordem (analyze, kept)`,
+    )
+  }
+})
```

## Prova de equivalência (parte dos ACs; medida)

Mesmas amostras, mesmo resultado antes e depois:

| Prova | Como | Resultado |
|---|---|---|
| 32 testes existentes | arquivo da cópia `proto-B` | 33/33 (os 32 da base, mesmos nomes, mais o novo), 0 falhas |
| Novo teste contra a base | `base-plus` = base sem o refator, só com o teste novo apendado | 33/33: o teste novo descreve o comportamento **de hoje** e não depende do refator |
| `analyze` em texto aleatório | sonda anexada em cópia (`probe.sh`, `probe-tail.ts`): 20000 textos (29 linhas-ficha, 14 separadores incluindo CR, U+2028, U+2029, U+0085, U+000C, U+000B, U+001C, U+3000, U+00A0; PRNG fixo), saída `webItems`, `groups`, `capturing`, `unquoted`, `multiEcosystem`, `unrecognized`, `details` | **idêntica** à da base (`cmp`), 18479 saídas distintas, 0 exceções |
| `withoutComments` e `updateItems` (inclui `rawAt(k)`) | `diff-eq.mjs`, 40000 textos | 0 diferenças, 37242 textos distintos |
| Sensibilidade da sonda | a mesma sonda contra K6 aplicado à base | acusa diferença (a sonda enxerga o que importa) |

Limite dito: corpus aleatório prova ausência de diferença **nesses textos**, não para todo texto; o argumento geral é a construção (`withoutComments(t)` = `keptLines(t).map(line).join('\n')` e `kept` = `keptLines(t).map(at)`, mesma expressão de antes, uma vez).

## Mutantes (troca de texto; "De" casa exatamente uma vez; arquivo isolado, falhas/total)

Colunas: **Base** (32 testes, sem refator); **B0** (refator, sem teste novo; 32 testes); **Base+T** (base com o teste novo); **B** (refator com o teste novo; 33). Nos mutantes de `kept` e de regex, na coluna B0 e B o "De" é a linha de `keptLines`; na base é a linha de `kept` (`:72`) salvo onde dito.

| Id | Para | Base | B0 | Base+T | B |
|---|---|---|---|---|---|
| K6 | divisão por `/[\n\u0085]/` | 1/32 | 1/32 | 1/33 | 2/33 |
| K7 | `/[\n\f\v]/` | 1/32 | 1/32 | 1/33 | 2/33 |
| K7f | `/[\n\f]/` | 1/32 | 1/32 | 1/33 | 2/33 |
| K7v | `/[\n\v]/` | 1/32 | 1/32 | 1/33 | 1/33 |
| K8 | regex `/^[ \t]*#/` | 1/32 | **0/32** | 2/33 | 1/33 |
| K8n | `/^[ \t\u00a0]*#/` | 1/32 | **0/32** | 2/33 | 1/33 |
| K8f | `/^[ \t\f]*#/` | 1/32 | **0/32** | 2/33 | 1/33 |
| E5 | `/^[ \t\f\v]*#/` | 1/32 | **0/32** | 2/33 | 1/33 |
| X5 | `/^\s*#|^\s*$/` | 1/32 | **0/32** | 2/33 | 1/33 |
| X5b | `/^\s*#|^$/` | 1/32 | **0/32** | 1/33 | 1/33 |
| X5c | `/^\s*#|^ +$/` | 1/32 | **0/32** | 2/33 | 1/33 |
| Q1 | `/^\s*#|^ $/` (linha de um espaço) | **0/32** | 0/32 | 1/33 | 1/33 |
| Q2 | `/^\s*#|^\t+$/` (linha só de tabulação) | **0/32** | 0/32 | 1/33 | 1/33 |
| Q10 | só `withoutComments` dividido por U+0085, `kept` intacto | **0/32** | n/a (não existe com uma função; vira K6) | 1/33 | n/a |
| E9 | só `withoutComments` com `/^[ \t]*#/` | 1/32 | n/a (vira K8) | 2/33 | n/a |
| E1, E1d, E1e, E3 | divisão por U+001C, U+001D, U+001E, U+3000 | 0/32 | 0/32 | 0/33 | 0/33 |
| E4, E4f, E4t | `[ \t\f\v\u00a0]*`, `[^\S\ufeff]*`, `[^\S\u3000]*` antes do `#` | 0/32 | 0/32 | 0/33 | 0/33 |

(Dentro do regex, `|` é simples no arquivo. Medido por `run-muts.py`; B0 só para os mutantes aplicáveis medidos no protótipo antes do teste novo: K6 a X5c, E1 a E4 e Q1 e Q2; E4f, E4t, E1d e E1e medidos também com o teste.) **Vivos declarados na coluna B:** E1, E1d, E1e, E3, E4, E4f, E4t. Pontuação: dos 13 mutantes aplicáveis K6 a Q2, **0 vivos na coluna B** (na base: Q1 e Q2 vivos).

**Testemunhas de que K8, X5 e X5c, aplicados à função única, não são equivalentes** (sonda sobre 20000 textos; só para a decisão de escopo; o corpus não reduz o argumento): K8 muda a saída de `analyze` em 1 texto, X5 em 4, X5c em 1; com Q1, Q2 e K8n a sonda aleatória não achou diferença, e as amostras do teste novo as acham (linha de um espaço e de tabulação dentro do item).

## Critérios de Aceitação

- **AC1 (B-162, função única e equivalência).** `web/tests/unit/guardrails/dependabot.test.ts` define `keptLines`, e `withoutComments` e `kept` (em `updateItems`) leem só ela: `/^\s*#/` aparece **uma vez** no arquivo (hoje duas) e a divisão do texto cru por `\n` de que as duas leituras dependem está só em `keptLines` (outras divisões por `\n` do arquivo, como a de `:200`, não são desta story). Os 32 testes da base seguem verdes sem edição de asserção; `analyze` dá saída idêntica à da base no corpus de 20000 textos (`cmp`), e `withoutComments` e `updateItems` (com `rawAt`) idênticos em 40000. K6, K7, K7f e K7v aplicados a `keptLines` caem (a partir de 1/33).
- **AC2 (TEST-RF104-01; amostras).** Um teste novo, `REL-FIX-118 AC2`, confere, para as cinco amostras (Q1 linha de um espaço no item `/web`, Q2 linha só de tabulação, K8 `# c` depois de U+00A0 no item, K8f depois de U+000C, Q10 U+0085 seguido de `x: 1` na linha de `version: 2`), o texto do item `/web` **inteiro** (`webItems`) e `details` inteiro (número, linha, motivo, na ordem). O teste novo **passa na base sem o refator** (33/33 em `base-plus`). Com a função única, Q1 e Q2 aplicados a ela caem, e K8, K8n, K8f, E5, X5, X5b e X5c caem de novo (1/33 cada).
- **AC3 (comentário de `analyze`; texto exato no diff fixado).** O comentário de `analyze` diz que `rawAt` lê `kept`, o índice cru que `keptLines` guarda para cada linha mantida, e que `withoutComments` lê o texto da mesma função; não diz mais que `kept` "escreve de novo" a divisão e o regex; a frase que enumera as formas com amostra acrescenta as do AC2 e termina "Forma sem amostra é pendência de linha do plano." (frase já existente, não alterada). Sem frase universal nova ("todo", "sempre", "nenhum").
- **AC4 (nada afrouxado).** `git diff` do arquivo só acrescenta `keptLines`, o teste novo e comentário, e troca as linhas de `withoutComments` e `kept` e três linhas de comentário de `analyze` (numstat do diff proposto 39 e 5); os **32 nomes de `test(` da base** seguem iguais e na mesma ordem; nenhum `skip`, `todo` nem `only`; nenhuma tabela nem asserção existente removida ou alterada; contagens só crescem: arquivo 32 para 33; suíte **base + 1** (no `ddc6099`: 2751 para 2752; no CI vale a base do `main` no momento + 1).
- **AC5 (arquivos reais passam sem edição).** `.github/dependabot.yml` sem diff; `REL-FIX-010 AC3 G1` e `REL-FIX-029 AC3, AC5` verdes; `lint`, `typecheck` e `test` verdes da raiz; "Piso de cobertura: OK."; `npm run check:migrations` verde.
- **AC6.** Dados sintéticos, sem PII; U+0009, U+000C, U+00A0 e U+0085 **só por escape** no fonte; 0 caractere invisível literal (Cf, Zs fora de U+0020, CR) nos arquivos tocados (varredura por Python); `git diff --name-only`: o arquivo de teste e a story (mais a nota do gate, se o `@qa` a escrever).

## Regra de parada para o gate do `@qa` (fixada pelo `@po`)

**Lista fechada de mutantes** (troca de texto que casa exatamente uma vez; arquivo isolado; na cabeça do `@dev` o "De" é a linha de `keptLines`; "Base+T" = base `ddc6099` sem o refator, com o teste novo fixado apendado, SHA-256 do arquivo `a79484c6fbc1a0b622efd7b9e3e4a550c5718e803fc9e5e62ef9bd70f85a6b7e`). Resultados medidos pelo `@po` com o diff fixado:

| Id | Cabeça (diff fixado) | Base+T | Exigido no gate |
|---|---|---|---|
| K6, K7, K7f | 2/33 | 1/33 | cai |
| K7v | 1/33 | 1/33 | cai |
| K8, K8n, K8f, E5, X5, X5c | 1/33 | 2/33 | cai |
| X5b, Q1, Q2 | 1/33 | 1/33 | cai |
| Q10 (só na base) | não existe (vira K6) | 1/33 | cai em Base+T |
| E9 (só na base) | não existe (vira K8) | 2/33 | cai em Base+T |
| E1, E1d, E1e, E3, E4, E4f, E4t | 0/33 | 0/33 | vivo declarado (B-185) |

O `@qa` confere em cópia `git archive` da cabeça do `@dev`: (a) SHA-256 do arquivo `c69dcd46...01dd` e numstat 39 e 5; (b) arquivo 33/33 e suíte base + 1 com "Piso de cobertura: OK."; (c) a tabela acima; (d) o teste novo passa em Base+T (33/33); (e) `analyze`, `withoutComments` e `updateItems` (com `rawAt`) idênticos à base em corpus aleatório (a sonda do `@po` está em `/tmp/claude-0/s/944647417887/scratchpad/po-b162/tools/probe-tail.ts`, SHA-256 `538d1c242b9b7eb318e18dc20f4b65f013d4373643f96c7e907f59a2d3e6d11f`, ou equivalente com sensibilidade demonstrada contra um mutante); (f) frases do AC3 por leitura; (g) `git diff --name-only`, 0 invisível literal, `lint`, `typecheck`, `check:migrations` verdes.

- **Volta ao `@dev` (máximo 2 iterações):** SHA-256 ou numstat diferente do fixado; mutante com "cai" na tabela que fica vivo; teste existente que falha ou tem nome mudado; saída de `analyze` diferente da base no corpus; `skip`, `only` ou `todo`; caractere invisível literal; `lint`, `typecheck`, `test` ou `check:migrations` vermelho; arquivo fora da File List no diff. O `@dev` não redigita nem muda o texto fixado: se o conserto exigir texto diferente do diff fixado, volta ao `@po`, não ao `@dev`.
- **Vira linha nova do plano, sem iteração (B-186):** mutante **fora** da lista fechada que o `@qa` ache vivo sem que nenhuma frase do diff fique falsa; variação nova da família aberta acrescenta-se à B-185.
- **Teto do veredito:** PASS só com (a) a (g) conferidos e nada de "volta ao `@dev`" pendente; CONCERNS no máximo se houver achado que vira B-186; FAIL se depois de 2 iterações ainda houver item de "volta ao `@dev`". CI do PR não conferido localmente não rebaixa o veredito do gate local; fica no registro de pós-merge.

## Tarefas (ordem TDD)

- [x] `@po` valida a story, ratifica D1 a D4 abaixo e fixa o diff e os SHA-256 (GO 10/10; ver "Validação do `@po`").
- [x] `@dev` mede o vermelho em cópia `git archive` da base: aplica Q1, Q2 e Q10 e confirma 0/32 (vivos).
- [x] `@dev` aplica o diff exato (`git apply`); confere SHA-256 `c69dcd46...01dd`, numstat 39 e 5, 33/33 no arquivo.
- [x] `@dev` mede o verde: tabela de mutantes, coluna B; teste novo em `base-plus` 33/33; `analyze` idêntico no corpus.
- [x] `@dev` roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; registra a contagem (base + 1).
- [x] `@dev` varre o arquivo por invisíveis literais (Cf, Zs fora de U+0020, CR): 0.

## Decisões propostas (para o `@po`; o `@sm` não decide no lugar dele)

| # | Proposta | Motivo |
|---|---|---|
| D1 | **Desenho B com o teste novo** (não B0) | medido: B0 perde sete mortes da base (K8, K8n, K8f, E5, X5, X5b, X5c) e deixa Q1 e Q2 vivos; o teste novo devolve as sete e fecha Q1 e Q2 por um teste, 5 linhas de tabela |
| D2 | **Um teste, cinco amostras, conferindo `webItems` inteiro** | é o item que muda quando a função tira ou mantém a linha errada; o número de `- x` sozinho não pega Q1, K8 e K8f (mesmo número com e sem o mutante) |
| D3 | **Editar três linhas de comentário de `analyze`** (duas trocadas e a enumeração ampliada) | a frase de hoje ficaria falsa (`kept` deixa de escrever de novo); comentário não é tabela nem asserção |
| D4 | **E1, E1d, E1e, E3, E4, E4f, E4t ficam declarados vivos** | família aberta (um caractere por amostra), já declarada em B-145 e B-162; sem linha nova |

## Riscos

- Se outra story mexer em `dependabot.test.ts` antes do merge, rebase do orquestrador; conferir SHA do arquivo e, em rebase, o hunk e não o SHA.
- Falso positivo em edição legítima futura: ampliar o que conta como comentário (por exemplo `#` depois de U+00A0) reprova K8 e K8f do `REL-FIX-104 AC1` e do AC2 até a tabela ser editada por escrito; é o comportamento de um guardrail.
- Fixtures com U+0085, U+000C e U+00A0: um formatador que troque o escape pelo caractere literal quebra o AC6; a varredura pega.
- O teste novo lê `webItems` (texto do item) além de `details`; se a leitura do item mudar por outra story, as cinco linhas precisam ser relidas.

## Fora de escopo

- `withoutComments` de `ci-workflows.test.ts:231` (outra função, outro guardrail).
- E1, E1d, E1e, E3, E4, E4f, E4t e outras formas de separador ou de espaço sem amostra.
- Mexer no `dependabot.yml` real, em `web/src` ou em qualquer outro guardrail.

## Não conferido (registro do `@sm`)

- CI do PR; Node 22.18.0 do CI (aqui v22.23.5); `check:predeploy`; CodeRabbit (CLI só no WSL do dono).
- Total da suíte na ponta do `main` de amanhã: medi a base `ddc6099` (2751) e o protótipo (2752). O AC usa "base + 1".
- Equivalência geral (todo texto): provada só por construção e por 20000 e 40000 textos de corpus; não por prova formal.
- Mutantes medidos em arquivo isolado, não pela suíte inteira (a suíte foi rodada na base e no protótipo, sem mutante).
- `check:migrations`: o comando terminou sem erro, mas a contagem de migrations não foi lida (a story da `REL-FIX-104` registra PASS (45) em outra base).
- O protótipo mede texto em memória; não prova nada sobre o Dependabot real.
- Os objetos e a linha 212 do plano foram lidos no commit `ddc6099`; a cópia do plano no `main` de amanhã pode ter mudado.

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a um ponto da linha B-162 ou ao `TEST-RF104-01`.

## File List prevista

- `web/tests/unit/guardrails/dependabot.test.ts` (função `keptLines`; um teste novo no fim; três linhas de comentário de `analyze`)
- `docs/stories/REL-FIX-118.guardrail-dependabot-kept-e-withoutcomments-de-uma-so-funcao-e-amostras-de-q1-q2-k8-e-q10-so-teste.md` (esta story)

## Divergências da linha B-162 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha diz "função única não mata mutante que as amostras deixem vivo" e "K8, K8n, X5, X5c aplicados a ela ficam 0/32": reproduz. **Falta dizer** que na base eles morrem (1/32) e que o desenho B os faz perder essa morte; sem o teste novo (B0) a refatoração **enfraquece** a rede (sete mortes a menos: K8, K8n, K8f, E5, X5, X5b, X5c).
2. Q10 e E9 deixam de existir como mutantes distintos com a função única (viram K6 e K8): a pergunta "amostra ou declaração para U+0085 seguido de texto que não é comentário" se responde por construção, mais a amostra Q10 do AC2.
3. A linha diz "tabelas e asserções existentes sem edição": cumprido; a story troca três linhas de **comentário** de `analyze` (D3) e duas linhas de código (`withoutComments`, `kept`).

## Linhas do plano (fixadas pelo `@po`; o orquestrador cola, ninguém desta story edita o plano)

Substitui a linha atual da B-162 (`docs/plano-conclusao-2026-12.md:212`) depois do merge; marcadores `{PR}`, `{merge}`, `{CI}`; uma linha física, 7 barras (a última coluna é o "Pronto quando" atual, sem edição):

```text
| B-162 | **Concluída** (story `REL-FIX-118` Done; PR {PR}, merge `{merge}`; CI do PR {CI}). Guardrail do `dependabot.yml` depois da `REL-FIX-104` (B-145), só teste, desenho B com teste novo: `keptLines` (texto e índice cru de cada linha mantida) lida por `withoutComments` e por `kept` (em `updateItems`), com `/^\s*#/` uma vez no arquivo; teste `REL-FIX-118 AC2` com cinco amostras de `webItems` e `details` inteiros (Q1 linha de um espaço e Q2 linha só de tabulação no item /web, K8 e K8f `# c` depois de U+00A0 ou U+000C no item /web, Q10 U+0085 antes de `x: 1` na linha de `version: 2`); comentário de `analyze` diz de onde vem o índice. Medido pelo `@po` em cópia `git archive` de `ddc6099` com o diff fixado: `analyze`, `withoutComments` e `updateItems` (com `rawAt`) idênticos à base em dois corpus de 20000 textos; K6, K7, K7f, K7v, K8, K8n, K8f, E5, X5, X5b, X5c, Q1 e Q2 aplicados a `keptLines` caem (1/33 ou 2/33); Q10 e E9 deixam de existir (viram K6 e K8); só o refator, sem o teste novo, deixaria vivos sete mutantes que a base mata (K8, K8n, K8f, E5, X5, X5b, X5c, 0/32). Arquivo 32 para 33; suíte base + 1 (2751 para 2752 em `ddc6099`). Família aberta (E1, E1d, E1e, E3, E4, E4f, E4t) segue viva e declarada na B-185 | `@sm` `@po` `@dev` `@qa` | B-145 | 0,1 d (palpite, não medido) | uma função entrega o texto sem comentários e o índice cru de cada linha mantida, e `updateItems` lê só ela; as amostras da `REL-FIX-104`, da `REL-FIX-096` e da `REL-FIX-082` seguem verdes sem edição; K6 e K7 aplicados à função caem; amostra (ou declaração) para U+0085 seguido de texto que não é comentário, linha de um espaço e linha só de tabulação; o comentário de `analyze` diz de onde vem o índice sem afirmar mais do que o código faz; tabelas e asserções existentes sem edição; lint, typecheck e test verdes |
```

Linha nova (B-185), colada junto com a story na Sprint da B-162; B-186 fica reservada para achado do gate (regra de parada):

```text
| B-185 | Guardrail do `dependabot.yml` depois da `REL-FIX-118` (B-162), só teste, residual declarado (D-PO3 da `REL-FIX-118`): família aberta de mutantes de `keptLines` que nenhuma amostra pega, medida pelo `@po` em cópia de `ddc6099` (0/33 com o diff da `REL-FIX-118`; 0/32 na base, também aplicados só a `withoutComments`): divisão também por U+001C, U+001D, U+001E ou U+3000 (E1, E1d, E1e, E3) e regex de comentário que aceita antes do `#` só espaço, tabulação, U+000B, U+000C e U+00A0, ou `\s` sem U+FEFF ou sem U+3000 (E4, E4f, E4t). Uma amostra por caractere não fecha a família. Hoje 0 ocorrência desses caracteres no `.github/dependabot.yml` real (lido em `ddc6099`; o único caractere fora do ASCII é U+00F3). Baixa prioridade; reavaliar quando uma story mexer em `keptLines` | `@sm` `@po` `@dev` `@qa` | B-162 | 0,1 d (palpite, não medido) | para cada forma da família, amostra que a pega ou declaração por escrito de que fica viva; amostras e asserções existentes sem edição; lint, typecheck e test verdes |
```

## Perguntas ao dono

Nenhuma. As três perguntas do `@sm` são de escopo de teste, sem valor clínico nem produção, e foram decididas pelo `@po` (D-PO1 a D-PO3, abaixo).

## Validação do `@po` (2026-12-15)

**Veredito: GO, 10/10.** Status Draft → Ready.

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro | sim: diz o que muda (função única) e as amostras; "só teste" |
| 2 | Descrição do problema | sim: seção em linguagem simples para o dono e tabela com arquivo:linha (`:58`, `:72`, `:83`, `:322-329`, `ci-workflows.test.ts:231`, plano `:212`), todas conferidas em `ddc6099` |
| 3 | ACs testáveis | sim, depois de uma correção: AC1 dizia "divisão por `\n` do texto cru, uma vez", falso (`text.split('\n')` aparece também em `:200` e outros); corrigido para "a divisão de que as duas leituras dependem está só em `keptLines`" |
| 4 | Escopo | sim: um arquivo de teste; fora de escopo listado (`ci-workflows.test.ts:231`, família aberta, `dependabot.yml` real) |
| 5 | Dependências | sim: B-145 (`REL-FIX-104`, `ae9b8ed`), ancestral de `ddc6099` |
| 6 | Estimativa | sim: 0,1 d, palpite declarado |
| 7 | Valor | sim: tira a escrita dupla e fecha Q1, Q2 e Q10 do `TEST-RF104-01` sem perder morte da base |
| 8 | Riscos | sim: rebase, falso positivo em edição legítima, escape trocado por literal, leitura de `webItems` |
| 9 | Pronto quando | sim: SHA, numstat, tabela fechada de mutantes, suíte base + 1, regra de parada |
| 10 | Alinhamento com o plano | sim: cada item do "Pronto quando" da B-162 tem AC; divergências 1 a 3 do `@sm` reproduzidas |

**Refeito pelo `@po` em cópias `git archive` de `ddc6099` (`/tmp/claude-0/s/944647417887/scratchpad/po-b162/`), com scripts próprios (`tools/muts.py`, `tools/wside.py`, `tools/ablate.py`, `tools/probe-tail.ts`), Node v22.23.5:**

- Tabela de mutantes nas quatro colunas (Base, B0, Base+T, B): **igual à do `@sm`, linha por linha**, inclusive B0 com K8, K8n, K8f, E5, X5, X5b e X5c em 0/32. Repetida com o diff fixado (coluna "Cabeça" da regra de parada): mesmos números.
- Mutantes só de `withoutComments` na base (o lado que o refator junta): W-K7, W-K7f, W-K8, W-K8n, W-K8f, W-E5, W-X5, W-X5b, W-X5c caem (1/32); W-K6 (= Q10), W-K7v, W-Q1, W-Q2 e a família E vivos (0/32). Em Base+T (só o teste, sem refator) **W-K7v segue vivo (0/33)**; com o refator ele deixa de existir (vira K7v, que cai). Nenhum mutante de qualquer lado que morre na base fica vivo com o diff fixado.
- Ablação (diff fixado sem uma amostra do AC2 por vez): sem Q1, ficam vivos Q1 **e X5c** (X5c morre na base); sem Q2, fica vivo Q2; sem K8, ficam vivos K8f e E5; sem K8f, fica vivo K8n; sem Q10, nada novo vivo na cabeça (K6 segue caindo por `REL-FIX-104 AC1`), mas Q10 é a amostra que o "Pronto quando" da B-162 pede e a que mata Q10 em Base+T.
- Qual asserção pega: na cabeça, K8 a Q2 caem pela asserção de `webItems`; a de `details` pega K6 (amostra Q10) e K7, K7f (amostra K8f), que `REL-FIX-104 AC1` também pega.
- Equivalência: sonda própria (estrutura `version`/`updates`/item npm de `/web` com 2 a 15 linhas sorteadas e 18 separadores, PRNG mulberry32), sementes 7 e 424242, 20000 textos cada: saída de `analyze`, `withoutComments` e `updateItems` com `rawAt` **idêntica** à base (`cmp`), 19999 e 19998 saídas distintas, 0 exceção, cerca de 4900 textos com item `/web` lido. Sensibilidade (semente 7, textos com saída diferente da base): K8 425, X5c 6681, Q1 3472, K7v 4173 (na cabeça) e Q10 4219 (na base).

**Decisões do `@po`:**

- **D-PO1 (questão a): refator com o teste novo (desenho B), não B0 e não "não fazer".** Medida: B0 deixa vivos sete mutantes que a base mata (viola o critério conservador). Só o teste (sem refator) também mata a lista inteira, mas deixa vivo W-K7v (divergência só de `withoutComments`) e mantém a escrita dupla que é o objeto da B-162; B mata tudo que a base mata, mais Q1 e Q2, e elimina Q10, E9 e W-K7v por construção. O refator se paga.
- **D-PO2 (questão b): Q1 e Q2 como amostra.** Medida: sem a amostra Q1, X5c (morto na base) fica vivo; sem Q2, Q2 fica vivo. Declaração não basta pelo critério conservador.
- **D-PO3 (questão c): família E1, E1d, E1e, E3, E4, E4f, E4t só declarada, em linha nova B-185.** Medida: viva em todas as colunas (base, B0, Base+T, cabeça, e lados só de `withoutComments`), logo a story não perde morte nenhuma; amostra por caractere não fecha uma família aberta. Linha nova porque o comentário de `analyze` diz "Forma sem amostra é pendência de linha do plano" e a B-162, que hoje guarda essa família, fecha com esta story.
- D1 a D4 do `@sm`: D1, D2 e D3 ratificadas; D4 ratificada com a mudança de D-PO3 (declarada em B-185, não "sem linha nova").

**Não conferido pelo `@po`:** CI do PR e Node 22.18.0 do CI; `check:predeploy`; CodeRabbit; total da suíte na ponta do `main` no dia do PR (vale base + 1); equivalência para todo texto (só por construção e corpus); mutantes pela suíte inteira (medidos no arquivo isolado; a suíte inteira só sem mutante); nenhum mutante fora da lista fechada além dos lados só de `withoutComments`.

## Dev Agent Record (`@dev`, 2026-12-15)

**Agente:** Dex (`@dev`), modo YOLO. Worktree `wt-b162`, branch `local/b162`, cabeça de partida `5ed26d8`. Node v22.23.5. `web/node_modules` por link só durante o gate e nas cópias; o link do worktree foi removido antes de cada commit.

**IDS:** REUSE do diff fixado pelo `@po` (aplicado com `git apply`, sem redigitar); nenhum arquivo novo na árvore. Scripts de medição próprios do `@dev` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/dev-b162/mut.py`, `probe.py`, `scan.py`); a sonda de corpus é a do `@po` (`po-b162/tools/probe-tail.ts`, SHA-256 `538d1c24...d11f`, conferido), REUSE.

### Aplicação do diff

- Diff embutido nesta story (bloco `diff`) extraído e comparado com `/tmp/claude-0/s/944647417887/scratchpad/po-b162/REL-FIX-118.final.diff`: `cmp` igual; SHA-256 dos dois `8cebf3bb...2e73e`.
- Arquivo antes: `d8d309ac...4584` (base). `git apply --check` e `git apply` sem erro. `git diff --numstat`: **39 e 5**. SHA-256 depois: **`c69dcd46d80029635cecbf274ccd3531b287b37f838e422ccbce75b89e5701dd`** (igual ao fixado). `/^\s*#/` no arquivo: 1 ocorrência (`grep -c`).
- AC4: os 32 nomes de `test(` da base iguais e na mesma ordem nos 32 primeiros da cabeça (`diff` vazio); 33 `test(` na cabeça; 0 `skip`, `only` ou `todo`; linhas removidas pelo diff: só `withoutComments`, `kept` e as três de comentário de `analyze`. `git diff --name-only ddc6099 HEAD`: o arquivo de teste e esta story; `.github/dependabot.yml` sem diff.

### Mutantes (lista fechada da regra de parada; script próprio `mut.py`, "De" casa exatamente uma vez; arquivo isolado, falhas/total)

Cópias `git archive`: `base` = `ddc6099` (SHA do arquivo `d8d309ac...4584`); `head` = `HEAD` do `@dev` com o diff (`c69dcd46...01dd`); `baseT` = base com o teste novo apendado (`a79484c6fbc1a0b622efd7b9e3e4a550c5718e803fc9e5e62ef9bd70f85a6b7e`, igual ao da regra de parada). Sem mutante: base 0/32, cabeça 0/33, Base+T 0/33.

| Id | Base | Cabeça | Base+T | Exigido | Bate com o `@po` |
|---|---|---|---|---|---|
| K6, K7, K7f | 1/32 | 2/33 | 1/33 | cai | sim |
| K7v | 1/32 | 1/33 | 1/33 | cai | sim |
| K8, K8n, K8f, E5, X5, X5c | 1/32 | 1/33 | 2/33 | cai | sim |
| X5b | 1/32 | 1/33 | 1/33 | cai | sim |
| Q1, Q2 | **0/32** (vermelho) | 1/33 | 1/33 | cai | sim |
| Q10 (só na base) | **0/32** (vermelho) | não existe | 1/33 | cai em Base+T | sim |
| E9 (só na base) | 1/32 | não existe | 2/33 | cai em Base+T | sim |
| E1, E1d, E1e, E3, E4, E4f, E4t | 0/32 | 0/33 | 0/33 | vivo declarado (B-185) | sim |

Vermelho medido na base: Q1, Q2 e Q10 0/32 (vivos). Verde na cabeça: nenhum mutante com "cai" fica vivo. Teste novo em Base+T: 33/33 sem mutante.

### Sonda de equivalência (corpus aleatório, `probe-tail.ts` do `@po` apendado em cópia, `probe.py`)

- Sementes 7 e 424242, 20000 textos cada: saída de `analyze`, `withoutComments` e `updateItems` com `rawAt` da cabeça **idêntica** à da base (`cmp`); 19999 e 19998 saídas distintas; 0 exceção; 4992 e 4919 textos com item `/web` lido. A saída da base na semente 7 é igual, byte a byte, à `out-base-7.jsonl` do `@po`.
- Sensibilidade (semente 7, mutante aplicado à cabeça): Q1 muda a saída em 3472 de 20000 textos; K8 em 425 (mesmos números do `@po`).

### Gate local (da raiz do worktree, cabeça com o diff, link temporário)

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: exit 0; **tests 2752, pass 2752, fail 0, cancelled 0, skipped 0, todo 0**; "**Piso de cobertura: OK.**" (base `ddc6099`: 2751; base + 1).
- `npm run check:migrations`: exit 0, "Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)."
- Invisíveis (Python, Cf, Zs fora de U+0020, CR): 0 em `dependabot.test.ts` e 0 nesta story (antes do commit de cada um).

### Decisões autônomas

- [AUTO-DECISION] Trailer do commit: o das regras comuns diz "Claude Fable 5.2"; o pedido do orquestrador aceita o do lembrete do sistema → usado o do lembrete (`Claude Opus 5.5`) (razão: instrução explícita do pedido).
- [AUTO-DECISION] Mutantes reproduzidos com script próprio, não com `muts.py` do `@po` (razão: reprodução independente; mesma lista e mesmas trocas de texto da tabela da regra de parada).

### Não conferido pelo `@dev`

- CI do PR e Node 22.18.0 do CI (aqui v22.23.5); `check:predeploy`; CodeRabbit (CLI só no WSL do dono).
- Mutantes pela suíte inteira (medidos no arquivo isolado; a suíte inteira só sem mutante); mutantes fora da lista fechada; ablação por amostra (feita só pelo `@po`).
- Equivalência para todo texto (só por construção e pelos dois corpus de 20000); o corpus de 40000 do `@sm` (`diff-eq.mjs`) não foi refeito.
- Total da suíte na ponta do `main` no dia do PR (vale base + 1).

### File List

- `web/tests/unit/guardrails/dependabot.test.ts` (modificado: `keptLines`, `withoutComments` e `kept` leem dela, três linhas de comentário de `analyze`, teste `REL-FIX-118 AC2`)
- `docs/stories/REL-FIX-118.guardrail-dependabot-kept-e-withoutcomments-de-uma-so-funcao-e-amostras-de-q1-q2-k8-e-q10-so-teste.md` (esta story: Status, tarefas, Dev Agent Record, Change Log)

## QA Results

### Review Date: 2026-12-15

### Reviewed By: Quinn (`@qa`)

**Veredito: CONCERNS** (não bloqueante, iteração 0, sem volta ao `@dev`). Pela regra de parada, um achado fora da lista fechada vira B-186 e limita o veredito a CONCERNS.

Medido pelo `@qa` em cópias `git archive` (`/tmp/claude-0/s/944647417887/scratchpad/qa-b162/`: `base` = `ddc6099`, `head` = `4cf9acb`, `baseT` = base com o teste novo apendado), com scripts próprios (`tools/qamut.py`, `tools/qaprobe.py`, `tools/qaprobe-tail.ts`, `tools/scan.py`), Node v22.23.5:

- (a) SHA-256 do arquivo `c69dcd46...01dd`, igual ao fixado; o diff do arquivo é igual, byte a byte, ao diff fixado (`8cebf3bb...2e73e`); numstat 39 e 5; `git diff --name-only`: o arquivo de teste e a story. Base+T `a79484c6...6b7e`, igual ao da regra de parada.
- (b) Arquivo: base 32/32, cabeça 33/33, Base+T 33/33. `npm test`: cabeça 2752, base 2751 (base + 1), 0 falhas, 0 canceladas, 0 puladas, 0 todo, "Piso de cobertura: OK." nas duas.
- (c) Lista fechada igual à tabela da regra de parada, linha por linha (K6, K7, K7f 2/33; K7v, K8, K8n, K8f, E5, X5, X5b, X5c, Q1, Q2 1/33; Q10 e E9 caem em Base+T; família E 0 em todas as colunas). Nenhum mutante marcado "cai" fica vivo.
- (d) Teste novo em Base+T: 0 falha em 33.
- (e) Sonda própria, sementes 20261215 e 31337, 20000 textos cada: `analyze`, `withoutComments` e `updateItems` (com `rawAt`) idênticos à base (`cmp`), 0 exceção; sensibilidade: K8 12122, Q1 3085, R6 3145 textos diferentes na cabeça, Q10 6021 na base.
- (f) Comentários novos e mensagens de asserção: verdadeiros por leitura e por execução; nenhuma frase do diff falsa.
- (g) 0 caractere invisível (teste, story, gate); sem PII; `lint` 0, `typecheck` 0, `check:migrations` PASS (46).

**Achado TEST-RF118-01 (low, B-186):** fora da lista fechada, R6, R13, R16 e R18 (`keptLines` que tira também linha de dois brancos) morrem na base (1/32, amostra X5s da `REL-FIX-104 AC1`) e ficam vivos na cabeça (0/33). Não são equivalentes: R6 muda `webItems` de `analyze` em 595 de 20000 textos. Então a D-PO1 ("B mata tudo que a base mata") e a frase da validação "Nenhum mutante de qualquer lado que morre na base fica vivo com o diff fixado" não valem fora da lista fechada. Fechar agora exige texto fixado novo (passa pelo `@po`). **OBS-RF118-01 (low):** K7 e K7f caem pela asserção de `webItems` da amostra K8f, não pela de `details`.

[AUTO-DECISION] Status mantido em InReview (o pedido autoriza só QA Results e Change Log; o orquestrador põe Done depois do merge, como na `REL-FIX-104`).

Não conferido: CI do PR e Node 22.18.0; mutantes pela suíte inteira; sonda contra R13, R16 e R18 (só R6); ablação; `check:predeploy`; CodeRabbit (CLI só no WSL do dono).

### Gate Status

Gate: CONCERNS → docs/qa/gates/REL-FIX-118-guardrail-dependabot-kept-e-withoutcomments-de-uma-so-funcao-e-amostras-de-q1-q2-k8-e-q10-so-teste.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-162): função `keptLines` e teste novo medidos em protótipo (arquivo 33/33, suíte 2751 para 2752); equivalência por execução (20000 e 40000 textos); tabela de mutantes base, B0, base+teste e B; perda de sete mortes sem o teste novo registrada como divergência; D1 a D4 e perguntas ao dono | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (10/10) — Status: Draft → Ready. Diff fixado (comentários e uma mensagem de asserção corrigidos; SHA-256 final do arquivo `c69dcd46...01dd`), AC1 corrigido, regra de parada fixada, decisões D-PO1 a D-PO3 com medida, linhas B-162 e B-185 fixadas | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementada: diff fixado aplicado com `git apply` (SHA-256 `c69dcd46...01dd`, numstat 39/5); lista fechada de mutantes reproduzida em base, cabeça e Base+T (igual à do `@po`); sonda de equivalência idêntica nas sementes 7 e 424242; gate local verde (2752, "Piso de cobertura: OK."). Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.3.1 | QA Gate CONCERNS (não bloqueante, iteração 0): diff, SHA-256, lista fechada, equivalência (sementes 20261215 e 31337) e gate local (2752) conferidos; TEST-RF118-01 (R6, R13, R16, R18 perdem a morte da base) vira B-186; Status mantido em InReview | Quinn (`@qa`) |
