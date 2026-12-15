# REL-FIX-118 — Guardrail do `dependabot.yml` depois da `REL-FIX-104`: `kept` e `withoutComments` derivam de uma só função (`keptLines`), com amostras para a linha de um espaço, a linha só de tabulação, `# c` depois de U+00A0 ou U+000C e U+0085 antes de `x: 1` (só teste)

**Status:** Done (2026-12-15; PR #192, `8cc1b12`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-162** de `docs/plano-conclusao-2026-12.md:212` (linha que começa com `| B-162 |`): desenho B da B-127, adiado pela `REL-FIX-104` (D2 do `@po`), mais o acréscimo do gate do `@qa` da `REL-FIX-104` (`docs/qa/gates/REL-FIX-104-guardrail-dependabot-amostras-de-kept-separadores-de-linha-espaco-antes-do-comentario-e-linha-em-branco-so-teste.yml`, `TEST-RF104-01`, low: mutantes Q1, Q2 e Q10 vivos).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano, palpite, não medido; mantida: uma função, um teste e três frases de comentário).
**Dependência:** B-145 (`REL-FIX-104` Done, PR #176, `ae9b8ed`), ancestral da base desta árvore.
**Árvore do levantamento:** worktree `wt-b162`, branch `local/b162`, base `ddc6099f842096ac9db275818f40a4f84631ecdd` (`main` de 2026-12-15).
**Numeração:** `REL-FIX-118` indicada pelo orquestrador; linhas novas do plano: **B-185** (residual declarado da família aberta E1 a E4t, D-PO3 do `@po`); B-186 e B-187 não usadas: o achado `TEST-RF118-01` do gate foi fechado na própria story, na reabertura, e `TEST-RF118-02` e `TEST-RF118-03` do regate, na segunda reabertura (ver "Reabertura do `@po`", "Segunda reabertura do `@po`" e "Linhas do plano").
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
- SHA-256 do arquivo com este diff (aplicado em `6dc38a3`; **deixou de ser o final na reabertura**, ver "Diff da reabertura"): `c69dcd46d80029635cecbf274ccd3531b287b37f838e422ccbce75b89e5701dd` (base: `d8d309acbd3d0aa0084e21a95a5c9d9886b8d2a37f674c91af2eec3d742e4584`; o protótipo do `@sm`, `7ca41a74...db16`, deixa de valer)
- Numstat contra a base: **39 e 5**. Medido pelo `@po` em cópia `git archive` de `ddc6099` com o diff aplicado: arquivo **33/33**; suíte **2752** (base 2751), 0 falhas, 0 cancelados, 0 pulados, 0 todo, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` "Migration integrity PASS: 46 active file(s)"; 0 caractere invisível literal no arquivo.
- Título do teste novo com este diff (trocado pelo diff da reabertura): `REL-FIX-118 AC2: linha de um espaço, linha só de tabulação, # c depois de U+00A0 ou U+000C e U+0085 antes de x: 1 dão o item /web e details esperados`.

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

### Diff da reabertura (fixado pelo `@po` depois do gate do `@qa`; o `@dev` aplica com `git apply` sobre `6dc38a3`, sem redigitar)

Fecha o `TEST-RF118-01` do gate: três linhas novas na tabela do teste `REL-FIX-118 AC2` (R6, linha de dois espaços no item `/web`; B-notab, tabulação e `# c` no item; D-hash, `#` no meio da linha `labels: a # b` no item), o título do teste e os dois comentários que enumeram as formas. Nenhuma linha de código do verificador muda (`keptLines`, `withoutComments` e `kept` iguais a `6dc38a3`); nenhum teste novo (o arquivo segue com 33).

Arquivo do diff (fora da árvore): `/tmp/claude-0/s/944647417887/scratchpad/po2-b162/REL-FIX-118.reabertura.diff`. O texto abaixo é o mesmo, byte a byte; `git apply --check` passou no worktree em `7d1616c` (blob do arquivo `a222a070f684a5a8e0aef63c0b4bd2ef4c39d99c`, o de `6dc38a3`).

- SHA-256 do diff: `0ab5c39a7bbe8749bb0d873643188bb5d345537bdffb21fb7ea4686a4a72b8bf`
- **SHA-256 final de `web/tests/unit/guardrails/dependabot.test.ts`: `59b6d68b9783fb0944cd933a3bee6cc544c8a5067de8408262080c6c2fea27b0`** (blob `d5ee00c1ba58faee4cc6d8b1b99bab69baaf9e0f`; antes, `c69dcd46...01dd`)
- Numstat do diff da reabertura contra `6dc38a3`: **12 e 7**. Numstat acumulado contra a base `ddc6099`: **44 e 5** (as 5 linhas removidas seguem as de `withoutComments`, `kept` e três de comentário de `analyze`).
- Medido pelo `@po` em cópia `git archive` de `6dc38a3` com o diff aplicado (`po2-b162/fix`): arquivo **33/33**; suíte **2752** (base 2751; o diff não acrescenta teste), 0 falhas, 0 cancelados, 0 pulados, 0 todo, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` "Migration integrity PASS: 46 active file(s)"; `/^\s*#/` 1 vez; 33 `test(`; 0 caractere invisível literal no arquivo e no diff.
- Título exato do teste novo: `REL-FIX-118 AC2: linha de um ou dois espaços, linha só de tabulação, # c depois de U+00A0, U+000C ou tabulação, # no meio da linha e U+0085 antes de x: 1 dão o item /web e details esperados`.

```diff
diff --git a/web/tests/unit/guardrails/dependabot.test.ts b/web/tests/unit/guardrails/dependabot.test.ts
index a222a070f684a5a8e0aef63c0b4bd2ef4c39d99c..d5ee00c1ba58faee4cc6d8b1b99bab69baaf9e0f 100644
--- a/web/tests/unit/guardrails/dependabot.test.ts
+++ b/web/tests/unit/guardrails/dependabot.test.ts
@@ -331,9 +331,9 @@ function analyze(text: string) {
   // `#c` sem espaço, `# c` com 2 espaços antes e tabulação antes de `# c`, antes do item /web; CR, U+2028 ou U+2029 no
   // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3); U+0085, U+000B ou U+000C
   // antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes
-  // do item /web (REL-FIX-104 AC1); linha de um espaço, linha só de tabulação e `# c` depois de U+00A0 ou de U+000C, dentro
-  // do item /web, e U+0085 antes de `x: 1` na linha de `version: 2` (REL-FIX-118 AC2). Forma sem amostra é pendência de
-  // linha do plano.
+  // do item /web (REL-FIX-104 AC1); linha de um ou de dois espaços, linha só de tabulação, `# c` depois de U+00A0, de U+000C
+  // ou de tabulação e `#` no meio da linha de uma chave, dentro do item /web, e U+0085 antes de `x: 1` na linha de
+  // `version: 2` (REL-FIX-118 AC2). Forma sem amostra é pendência de linha do plano.
   const details = fileShapeDetails(text)
   const sameLine = (seen: string, line: string) => seen.replace(/(?:\\u0020)+$/, '') === line
   const shapeAt = new Map(details.map(({ number, line }) => [number - 1, line]))
@@ -1644,10 +1644,12 @@ test('REL-FIX-104 AC1: U+0085, U+000C ou U+000B antes de # z na linha de version
 })
 
 // REL-FIX-118 (B-162): amostras do item /web e de `details` para o que a função única `keptLines` mantém ou tira: linha de
-// um espaço e linha só de tabulação dentro do item (Q1, Q2), `# c` depois de U+00A0 ou de U+000C dentro do item (K8, K8f) e
-// U+0085 seguido de texto que não é comentário na linha de `version: 2` (Q10). O texto do item é conferido inteiro: é ele
-// que muda se a função tirar ou mantiver a linha errada, e `details` confere o número de cada linha recusada.
-test('REL-FIX-118 AC2: linha de um espaço, linha só de tabulação, # c depois de U+00A0 ou U+000C e U+0085 antes de x: 1 dão o item /web e details esperados', () => {
+// um espaço e linha só de tabulação dentro do item (Q1, Q2), `# c` depois de U+00A0 ou de U+000C dentro do item (K8, K8f),
+// U+0085 seguido de texto que não é comentário na linha de `version: 2` (Q10) e, da reabertura pelo gate do @qa, linha de
+// dois espaços (R6), tabulação e `# c` (B-notab) e `#` no meio da linha `labels: a # b` (D-hash), dentro do item. O texto
+// do item é conferido inteiro: é ele que muda se a função tirar ou mantiver a linha errada, e `details` confere o número
+// de cada linha recusada.
+test('REL-FIX-118 AC2: linha de um ou dois espaços, linha só de tabulação, # c depois de U+00A0, U+000C ou tabulação, # no meio da linha e U+0085 antes de x: 1 dão o item /web e details esperados', () => {
   const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
   const head = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n'
   const tail = '    groups:\n      - x\n'
@@ -1659,6 +1661,9 @@ test('REL-FIX-118 AC2: linha de um espaço, linha só de tabulação, # c depois
     ['K8 (U+00A0 e # c dentro do item /web)', `${head}\u00a0# c\n${tail}`, item(''), [[5, '\\u00a0# c', CHAR_REASON], [7, '- x', shapeName]]],
     ['K8f (U+000C e # c dentro do item /web)', `${head}\u000c# c\n${tail}`, item(''), [[5, '\\u000c# c', CHAR_REASON], [7, '- x', shapeName]]],
     ['Q10 (U+0085 e x: 1 na linha de version: 2)', `version: 2\u0085x: 1\nupdates:\n${head.slice(head.indexOf('  - '))}${tail}`, item(''), [[1, 'version: 2\\u0085x: 1', CHAR_REASON], [6, '- x', shapeName]]],
+    ['R6 (linha de dois espaços no item /web)', `${head}  \n${tail}`, item('  \n'), [[7, '- x', shapeName]]],
+    ['B-notab (tabulação e # c dentro do item /web)', `${head}\t# c\n${tail}`, item(''), [[5, '\\u0009# c', CHAR_REASON], [7, '- x', shapeName]]],
+    ['D-hash (# no meio da linha de labels no item /web)', `${head}    labels: a # b\n${tail}`, item('    labels: a # b\n'), [[5, 'labels: a # b', REASON.value], [7, '- x', shapeName]]],
   ]
   for (const [id, text, webItem, details] of samples) {
     const read = analyze(text)
```

### Diff da segunda reabertura (fixado pelo `@po` depois do regate FAIL do `@qa`; o `@dev` aplica com `git apply` sobre `948f67d`, sem redigitar)

Fecha `TEST-RF118-02` e `TEST-RF118-03` do regate: quatro linhas novas no fim da tabela do teste `REL-FIX-118 AC2` (N-nel, N-ff e N-vt: `labels: a`, U+0085, U+000C ou U+000B e `# b` na mesma linha, dentro do item `/web`; U-first: `updates:` na primeira linha, com `version:` depois do item `/web` e o valor `2` na linha seguinte), o comentário de `analyze` e o cabeçalho do teste que enumeram as formas, e o comentário da tabela que lista os escapes (acrescenta U+000B). Nenhuma linha de código do verificador muda (`keptLines`, `withoutComments`, `kept`, `updateItems` e `analyze` iguais a `948f67d`); nenhum teste novo (o arquivo segue com 33); o título do teste `REL-FIX-118 AC2` **não muda**; nenhuma linha existente da tabela e nenhuma asserção muda. U+0085, U+000C e U+000B entram **só como escape** (`\u0085`, `\u000c`, `\u000b` no texto da amostra; `'\\u0085'`, `'\\u000c'`, `'\\u000b'` em `details`).

Arquivo do diff (fora da árvore): `/tmp/claude-0/s/944647417887/scratchpad/po3-b162/REL-FIX-118.reabertura2.diff`. O texto abaixo é o mesmo, byte a byte; `git apply --check` passou no worktree em `7b64b22` (blob do arquivo `d5ee00c1ba58faee4cc6d8b1b99bab69baaf9e0f`, o de `948f67d`).

- SHA-256 do diff: `594d066d00ab28d5352a882923d61821aaa55e0d982ba566f34a98fd2b5dd50d`
- **SHA-256 final de `web/tests/unit/guardrails/dependabot.test.ts`: `ccfb7bd736dafd6728437ea33243e5d6bd69c4752301e08875f17397292efff5`** (blob `c119e0b1b0bed225803e29323967b0f3c91d9921`; antes, `59b6d68b...27b0`)
- Numstat do diff contra `948f67d`: **12 e 4**. Acumulado contra a base `ddc6099`: **52 e 5** (as 5 removidas seguem as de `withoutComments`, `kept` e três de comentário de `analyze`).
- Medido pelo `@po` em cópia `git archive` de `7b64b22` com o diff aplicado (`po3-b162/suite`), Node v22.23.5, `web/node_modules` por link só na cópia: arquivo **33/33**; `npm test` exit 0, **tests 2752, pass 2752, fail 0, cancelled 0, skipped 0, todo 0**, "Piso de cobertura: OK." (base 2751 + 1; o diff não acrescenta teste, a contagem **segue 2752**); `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:migrations` exit 0, "Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)."; `/^\s*#/` 1 vez; 33 `test(`; os 32 nomes de `test(` da base iguais e na mesma ordem; 0 `.skip(`, `.only(` ou `.todo(`; 0 caractere invisível literal no arquivo e no diff (Cf, Zs fora de U+0020, Zl, Zp, U+0085, U+000B, U+000C, CR e outros Cc além de `\n`).
- Base+T nova (base `ddc6099` com o bloco do teste AC2 desta cabeça apendado, desde a linha em branco antes de `// REL-FIX-118 (B-162)`): SHA-256 `b4037142f2912b8248598bad3b151ce4257b11a15a3002769cbe22f548b606e6`, **33/33** (o teste novo segue descrevendo o comportamento de hoje).

```diff
diff --git a/web/tests/unit/guardrails/dependabot.test.ts b/web/tests/unit/guardrails/dependabot.test.ts
index d5ee00c1ba58faee4cc6d8b1b99bab69baaf9e0f..c119e0b1b0bed225803e29323967b0f3c91d9921 100644
--- a/web/tests/unit/guardrails/dependabot.test.ts
+++ b/web/tests/unit/guardrails/dependabot.test.ts
@@ -332,8 +332,10 @@ function analyze(text: string) {
   // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3); U+0085, U+000B ou U+000C
   // antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes
   // do item /web (REL-FIX-104 AC1); linha de um ou de dois espaços, linha só de tabulação, `# c` depois de U+00A0, de U+000C
-  // ou de tabulação e `#` no meio da linha de uma chave, dentro do item /web, e U+0085 antes de `x: 1` na linha de
-  // `version: 2` (REL-FIX-118 AC2). Forma sem amostra é pendência de linha do plano.
+  // ou de tabulação, `#` no meio da linha de uma chave e `# b` depois de U+0085, de U+000C ou de U+000B no meio da linha de
+  // uma chave, dentro do item /web, U+0085 antes de `x: 1` na linha de `version: 2` e `updates:` na primeira linha, com
+  // `version:` depois do item /web e o valor na linha seguinte (REL-FIX-118 AC2). Forma sem amostra é pendência de linha
+  // do plano.
   const details = fileShapeDetails(text)
   const sameLine = (seen: string, line: string) => seen.replace(/(?:\\u0020)+$/, '') === line
   const shapeAt = new Map(details.map(({ number, line }) => [number - 1, line]))
@@ -1646,7 +1648,9 @@ test('REL-FIX-104 AC1: U+0085, U+000C ou U+000B antes de # z na linha de version
 // REL-FIX-118 (B-162): amostras do item /web e de `details` para o que a função única `keptLines` mantém ou tira: linha de
 // um espaço e linha só de tabulação dentro do item (Q1, Q2), `# c` depois de U+00A0 ou de U+000C dentro do item (K8, K8f),
 // U+0085 seguido de texto que não é comentário na linha de `version: 2` (Q10) e, da reabertura pelo gate do @qa, linha de
-// dois espaços (R6), tabulação e `# c` (B-notab) e `#` no meio da linha `labels: a # b` (D-hash), dentro do item. O texto
+// dois espaços (R6), tabulação e `# c` (B-notab) e `#` no meio da linha `labels: a # b` (D-hash), dentro do item; da
+// segunda reabertura, `# b` depois de U+0085, de U+000C ou de U+000B no meio da linha de labels, dentro do item (N-nel,
+// N-ff, N-vt), e `updates:` na primeira linha, com `version:` depois do item e o valor na linha seguinte (U-first). O texto
 // do item é conferido inteiro: é ele que muda se a função tirar ou mantiver a linha errada, e `details` confere o número
 // de cada linha recusada.
 test('REL-FIX-118 AC2: linha de um ou dois espaços, linha só de tabulação, # c depois de U+00A0, U+000C ou tabulação, # no meio da linha e U+0085 antes de x: 1 dão o item /web e details esperados', () => {
@@ -1654,7 +1658,7 @@ test('REL-FIX-118 AC2: linha de um ou dois espaços, linha só de tabulação, #
   const head = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n'
   const tail = '    groups:\n      - x\n'
   const item = (line: string) => `    package-ecosystem: npm\n    directory: /web\n${line}${tail}`
-  // [caso, texto, item /web inteiro, details inteiros]. Sintéticas; U+0009, U+000C, U+00A0 e U+0085 só por escape.
+  // [caso, texto, item /web inteiro, details inteiros]. Sintéticas; U+0009, U+000B, U+000C, U+00A0 e U+0085 só por escape.
   const samples: [string, string, string, [number, string, string][]][] = [
     ['Q1 (linha de um espaço no item /web)', `${head} \n${tail}`, item(' \n'), [[7, '- x', shapeName]]],
     ['Q2 (linha só de tabulação no item /web)', `${head}\t\n${tail}`, item('\t\n'), [[5, '\\u0009', CHAR_REASON], [7, '- x', shapeName]]],
@@ -1664,6 +1668,10 @@ test('REL-FIX-118 AC2: linha de um ou dois espaços, linha só de tabulação, #
     ['R6 (linha de dois espaços no item /web)', `${head}  \n${tail}`, item('  \n'), [[7, '- x', shapeName]]],
     ['B-notab (tabulação e # c dentro do item /web)', `${head}\t# c\n${tail}`, item(''), [[5, '\\u0009# c', CHAR_REASON], [7, '- x', shapeName]]],
     ['D-hash (# no meio da linha de labels no item /web)', `${head}    labels: a # b\n${tail}`, item('    labels: a # b\n'), [[5, 'labels: a # b', REASON.value], [7, '- x', shapeName]]],
+    ['N-nel (U+0085 e # b no meio da linha de labels no item /web)', `${head}    labels: a\u0085# b\n${tail}`, item('    labels: a\u0085# b\n'), [[5, 'labels: a\\u0085# b', CHAR_REASON], [7, '- x', shapeName]]],
+    ['N-ff (U+000C e # b no meio da linha de labels no item /web)', `${head}    labels: a\u000c# b\n${tail}`, item('    labels: a\u000c# b\n'), [[5, 'labels: a\\u000c# b', CHAR_REASON], [7, '- x', shapeName]]],
+    ['N-vt (U+000B e # b no meio da linha de labels no item /web)', `${head}    labels: a\u000b# b\n${tail}`, item('    labels: a\u000b# b\n'), [[5, 'labels: a\\u000b# b', CHAR_REASON], [7, '- x', shapeName]]],
+    ['U-first (updates: na primeira linha, version: depois do item /web com o valor na linha seguinte)', `updates:\n${head.slice(head.indexOf('  - '))}${tail}version:\n  2\n`, item(''), [[5, '- x', shapeName], [7, '2', REASON.notKey]]],
   ]
   for (const [id, text, webItem, details] of samples) {
     const read = analyze(text)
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
- **AC2 (TEST-RF104-01 e, nas reaberturas, TEST-RF118-01, 02 e 03; amostras).** Um teste novo, `REL-FIX-118 AC2`, confere, para as doze amostras (Q1 linha de um espaço no item `/web`, Q2 linha só de tabulação, K8 `# c` depois de U+00A0 no item, K8f depois de U+000C, Q10 U+0085 seguido de `x: 1` na linha de `version: 2`; da reabertura, R6 linha de dois espaços no item, B-notab tabulação e `# c` no item, D-hash `labels: a # b` no item; da segunda reabertura, N-nel, N-ff e N-vt `labels: a` seguido de U+0085, U+000C ou U+000B e `# b` no item, U-first `updates:` na primeira linha com `version:` depois do item e o valor na linha seguinte), o texto do item `/web` **inteiro** (`webItems`) e `details` inteiro (número, linha, motivo, na ordem). O teste novo **passa na base sem o refator** (33/33 em Base+T). Com a função única, Q1 e Q2 aplicados a ela caem, K8, K8n, K8f, E5, X5, X5b e X5c caem de novo (1/33 cada), e as trocas da lista da regra de parada marcadas "cai" caem; na união das varreduras medidas (486 trocas, não exaustiva), nenhuma troca não equivalente morre na base e vive na cabeça.
- **AC3 (comentário de `analyze`; texto exato no diff fixado).** O comentário de `analyze` diz que `rawAt` lê `kept`, o índice cru que `keptLines` guarda para cada linha mantida, e que `withoutComments` lê o texto da mesma função; não diz mais que `kept` "escreve de novo" a divisão e o regex; a frase que enumera as formas com amostra acrescenta as do AC2 e termina "Forma sem amostra é pendência de linha do plano." (frase já existente, não alterada). Sem frase universal nova ("todo", "sempre", "nenhum").
- **AC4 (nada afrouxado).** `git diff` do arquivo só acrescenta `keptLines`, o teste novo e comentário, e troca as linhas de `withoutComments` e `kept` e três linhas de comentário de `analyze` (numstat contra a base: 39 e 5 com o diff de `6dc38a3`; 44 e 5 com o diff da reabertura, que sozinho dá 12 e 7; **52 e 5** com o diff da segunda reabertura, que sozinho dá 12 e 4 sobre `948f67d`); os **32 nomes de `test(` da base** seguem iguais e na mesma ordem; nenhum `skip`, `todo` nem `only`; nenhuma tabela nem asserção existente removida ou alterada; contagens só crescem: arquivo 32 para 33; suíte **base + 1** (no `ddc6099`: 2751 para 2752; no CI vale a base do `main` no momento + 1).
- **AC5 (arquivos reais passam sem edição).** `.github/dependabot.yml` sem diff; `REL-FIX-010 AC3 G1` e `REL-FIX-029 AC3, AC5` verdes; `lint`, `typecheck` e `test` verdes da raiz; "Piso de cobertura: OK."; `npm run check:migrations` verde.
- **AC6.** Dados sintéticos, sem PII; U+0009, U+000B, U+000C, U+00A0 e U+0085 **só por escape** no fonte; 0 caractere invisível literal (Cf, Zs fora de U+0020, CR) nos arquivos tocados (varredura por Python); `git diff --name-only`: o arquivo de teste e a story (mais a nota do gate, se o `@qa` a escrever).

## Regra de parada para o gate do `@qa` (fixada pelo `@po`; atualizada na segunda reabertura)

A versão anterior (cabeça `59b6d68b...27b0`, Base+T `ac2d7a57...03c8`) está no commit `7b64b22`; vale esta.

**Lista fechada de mutantes** (troca de texto que casa exatamente uma vez; arquivo isolado; na cabeça do `@dev` o "De" é a linha de `keptLines`; "Base+T" = base `ddc6099` sem o refator, com o bloco do teste `REL-FIX-118 AC2` da cabeça apendado, troca em `kept` ou só em `withoutComments`, SHA-256 do arquivo `b4037142f2912b8248598bad3b151ce4257b11a15a3002769cbe22f548b606e6`). Resultados medidos pelo `@po` (`po3-b162/union-final.tsv`) com o diff da segunda reabertura aplicado:

| Id | Cabeça (diff da segunda reabertura) | Base+T `kept` | Base+T `withoutComments` | Exigido no gate |
|---|---|---|---|---|
| K6 | 2/33 | 2/33 | 1/33 (= Q10) | cai; Q10 cai em Base+T |
| K7, K7f | 2/33 | 2/33 | 2/33 | cai |
| K7v | 2/33 | 2/33 | 1/33 | cai |
| K8 (`withoutComments` = E9), K8n, K8f, E5, X5, X5c | 1/33 | 2/33 | 2/33 | cai; E9 cai em Base+T |
| X5b | 1/33 | 1/33 | 2/33 | cai |
| Q1, Q2 | 1/33 | 1/33 | 1/33 | cai |
| as 24 da primeira reabertura (`TEST-RF118-01`; lista abaixo) | 1/33 | 2/33 | 2/33 | cai |
| F-sp_hash | 1/33 | 1/33 | 1/33 | cai |
| `TEST-RF118-02`: T-neltail e as 20 da família N (lista abaixo) | 1/33 | 2/33 | 2/33 | cai |
| `TEST-RF118-03`: P-slice1, P-not0 (lista abaixo) | 1/33 | 8/33 | 8/33 | cai |
| H-kl-drop-first-kept (o mesmo `slice(1)`, medido só na cabeça) | 1/33 | n/a | n/a | cai |
| próprias do `@po` na segunda reabertura: O-alt-nel-h, O-alt-f-h, O-alt-v-h, O-alt-nfv-ws, O-alt-nfv-h, O-grp-nelnb, O-t-lastseg, O-t-at | 1/33 | 2/33 | 2/33 | cai |
| próprias do `@po` na segunda reabertura: O-yaml-ver, O-at0 | 1/33 | 8/33 | 8/33 | cai |
| E1, E1d, E1e, E3, E4, E4f, E4t | 0/33 | 0/33 | 0/33 | vivo declarado (B-185) |

Trocas da primeira reabertura, no lugar de `/^\s*#/` em `keptLines` (texto exato como no arquivo; script `po2-b162/tools/sweep.py`, SHA-256 `0b72f2579cd88862b0cff7f399faa69c01f2f9918badc42884f88129df0ab5d3`). Todas, menos F-sp_hash, morrem na base (1/32 em `kept` e 1/32 só em `withoutComments`) e ficavam vivas com o diff de `6dc38a3` (0/33); F-sp_hash é viva também na base e cai desde o diff da reabertura:

```text
R6           /^\s*#|^  $/
R13          /^\s*#|^ {2,}$/
R16          /^\s*#|^[ \t]{2,}$/
R18          /^\s*#|^\s{2}$/
A-sp2_3      /^\s*#|^ {2,3}$/
A-st2        /^\s*#|^[ \t]{2}$/
A-ws2p       /^\s*#|^\s{2,}$/
A-even       /^\s*#|^(?:  )+$/
A-end2sp     /^\s*#|  $/
F-ws2only    /^\s*#|^\s\s$/
F-end2ws     /^\s*#|\s\s$/
F-endsp2p    /^\s*#| {2,}$/
F-sp2lead_e  /^\s*#|^  \S*$/
F-tabsp_any  /^\s*#|^[\t ]{2,3}$/
B-notab      /^[^\S\t]*#/
F-sp_fvnb    /^[ \f\v\u00a0]*#/
D-noanchor   /\s*#/
D-hash       /#/
D-sphash     /\s#|^#/
F-dot_hash   /^.*#/
F-hash_sp    /^\s*#|# /
F-hash_ws    /^\s*#|#\s/
F-ws_hash    /^\s*#|\s#/
F-mid_hash   /^\s*#|\S\s+#/
F-sp_hash    /^\s*#| #/
```

Trocas da segunda reabertura (texto exato da troca na linha de `keptLines`; na base, o mesmo trecho trocado na linha de `kept`, na de `withoutComments` ou nas duas). As de regex ficam no lugar de `/^\s*#/`; as de `.test(...)` no lugar de `.test(line)`; as estruturais depois de `[{ line, at }]))`. Todas morrem na base (com a troca só em `kept` ou só em `withoutComments`; 0/32 nas duas juntas) e viviam na cabeça `948f67d` (0/33):

```text
T-neltail      .test(line.split(/[\u0085\f\v]/).pop() ?? '')
N-pop-nel      .test(line.split(/[\u0085]/).pop() ?? '')
N-any-nel      .test(line.split(/[\u0085]/).find((s) => /^\s*#/.test(s)) ?? '')
N-rx-nel       /(?:^|[\u0085])\s*#/
N-rxlast-nel   /(?:^|[\u0085])\s*#[^\u0085]*$/
N-pop-f        .test(line.split(/[\f]/).pop() ?? '')
N-any-f        .test(line.split(/[\f]/).find((s) => /^\s*#/.test(s)) ?? '')
N-rx-f         /(?:^|[\f])\s*#/
N-rxlast-f     /(?:^|[\f])\s*#[^\f]*$/
N-pop-v        .test(line.split(/[\v]/).pop() ?? '')
N-any-v        .test(line.split(/[\v]/).find((s) => /^\s*#/.test(s)) ?? '')
N-rx-v         /(?:^|[\v])\s*#/
N-rxlast-v     /(?:^|[\v])\s*#[^\v]*$/
N-pop-nfv      .test(line.split(/[\u0085\f\v]/).pop() ?? '')
N-any-nfv      .test(line.split(/[\u0085\f\v]/).find((s) => /^\s*#/.test(s)) ?? '')
N-rx-nfv       /(?:^|[\u0085\f\v])\s*#/
N-rxlast-nfv   /(?:^|[\u0085\f\v])\s*#[^\u0085\f\v]*$/
N-pop-all      .test(line.split(/[\r\u2028\u2029\u0085\f\v]/).pop() ?? '')
N-any-all      .test(line.split(/[\r\u2028\u2029\u0085\f\v]/).find((s) => /^\s*#/.test(s)) ?? '')
N-rx-all       /(?:^|[\r\u2028\u2029\u0085\f\v])\s*#/
N-rxlast-all   /(?:^|[\r\u2028\u2029\u0085\f\v])\s*#[^\r\u2028\u2029\u0085\f\v]*$/
P-slice1       .slice(1)
P-not0         .filter((_, i) => i !== 0)
O-alt-nel-h    /^\s*#|\u0085#/
O-alt-f-h      /^\s*#|\f#/
O-alt-v-h      /^\s*#|\v#/
O-alt-nfv-ws   /^\s*#|[\u0085\f\v]\s*#/
O-alt-nfv-h    /^\s*#|[\u0085\f\v]#/
O-grp-nelnb    /(?:^|[\u0085\u00a0])\s*#/
O-t-lastseg    .test(line.replace(/^.*[\u0085\f\v]/, ''))
O-t-at         .test(line.split(/[\u0085\f\v]/).at(-1) ?? '')
O-yaml-ver     /^\s*#|^version:/
O-at0          .filter(({ at }) => at > 0)
```

(T-neltail e N-pop-nfv têm o mesmo texto; P-slice1 e H-kl-drop-first-kept também, na cabeça. Na base, `O-at0` em `kept` é `.filter((at) => at > 0)` e em `withoutComments` é `.filter((_, at) => at > 0)` antes do filtro de comentário; P-slice1 e P-not0 em `withoutComments` vêm antes de `.join('\n')`. No script do `@po`, o U+00A0 de O-grp-nelnb ficou como caractere literal dentro do regex, mesmo regex que o escape.)

**União das varreduras medidas (critério de parada desta story; decisão do orquestrador na segunda reabertura).** 486 trocas: as **459 do `@qa`** (399 de `qa2-b162/sweep.tsv`, 50 da família N de `sweep2.tsv` e 10 de seleção por posição de `possel.tsv`; dados lidos de `qa2-b162/tools/qasweep.py`, `qasweep2.py` e `possel.py`, que leem as 189 do `@po` de `po2-b162/tools/sweep.py`) e **27 próprias do `@po`** (`po3-b162/tools/union.py`, SHA-256 `51b3d8f687839bbcb27d2ee2297a2f6a537d774f36264dfee3a9ed43062966ec`; saída `po3-b162/union-final.tsv`, SHA-256 `b2184f08b1a02975b40a8b203949c49fb32c1cfab0aff1f415b0e4390b786f49`). **A união não é exaustiva**: é amostra sistemática de famílias (regex de comentário, divisão de linha, expressão do `.test`, seleção por posição, índice, junção), não prova de que nenhuma outra troca diverge. Critério: **nenhuma troca não equivalente da união morre na base** (com a troca em `kept`, só em `withoutComments` ou nos dois) **e vive na cabeça**. Medido com o diff da segunda reabertura: 1 troca da união morre na base e vive na cabeça, **P-dedup-adj** (`.filter((x, i, a) => i === 0 || JSON.stringify(x) !== JSON.stringify(a[i - 1]))` depois de `keptLines`; na base, 1/32 em `withoutComments` e nos dois), **equivalente por construção na cabeça**: o `at` de `keptLines` cresce estritamente, então dois `{ line, at }` vizinhos nunca têm o mesmo JSON e o filtro não tira nada; o análogo com o mesmo efeito da base (O-dedup-text, vizinho com o mesmo texto de linha) cai na cabeça (1/33). Sem análogo de base e vivo: H-kl-filter-map (filtro e mapa em outra ordem; mesmos elementos e índices, equivalente por leitura, como já registrado pelo `@qa`).

O `@qa` confere em cópia `git archive` da cabeça do `@dev`: (a) SHA-256 do arquivo `ccfb7bd7...efff5` e numstat 52 e 5 contra `ddc6099` (12 e 4 contra `948f67d`); (b) arquivo 33/33 e suíte base + 1 com "Piso de cobertura: OK."; (c) a tabela acima, inclusive as listas, e a **união inteira** (486 trocas) contra a cabeça: nenhuma não equivalente que morre na base vive na cabeça (P-dedup-adj e H-kl-filter-map como acima); (d) o teste novo passa em Base+T (33/33, SHA-256 `b4037142...06e6`); (e) `analyze`, `withoutComments` e `updateItems` (com `rawAt`) idênticos à base em corpus aleatório (a sonda do `@po` está em `/tmp/claude-0/s/944647417887/scratchpad/po-b162/tools/probe-tail.ts`, SHA-256 `538d1c242b9b7eb318e18dc20f4b65f013d4373643f96c7e907f59a2d3e6d11f`, ou equivalente com sensibilidade demonstrada contra um mutante); (f) frases do AC3 e dos dois comentários por leitura; (g) `git diff --name-only`, 0 invisível literal, `lint`, `typecheck`, `check:migrations` verdes.

- **Volta ao `@dev` (máximo 2 iterações):** SHA-256 ou numstat diferente do fixado; mutante com "cai" na tabela que fica vivo; teste existente que falha ou tem nome mudado (os 33 nomes de `948f67d` não mudam nesta reabertura); saída de `analyze` diferente da base no corpus; `skip`, `only` ou `todo`; caractere invisível literal; `lint`, `typecheck`, `test` ou `check:migrations` vermelho; arquivo fora da File List no diff. O `@dev` não redigita nem muda o texto fixado: se o conserto exigir texto diferente do diff fixado, volta ao `@po`, não ao `@dev`.
- **Volta ao `@po`, sem iteração do `@dev`:** (1) troca **da união** que, não sendo equivalente, morre na base e vive na cabeça (a união foi medida: deve dar 0); (2) troca **nova, fora da união**, que morre na base e vive na cabeça **e** tem severidade medium ou maior **e** tem forma plausível de refator real (texto que um mantenedor escreveria de propósito ao mexer em `keptLines`, por exemplo outro regex de comentário ou outra divisão de linha usados em YAML); o `@qa` escreve no gate por que acha a forma plausível e qual a severidade. Frase do diff ou da story que fique falsa também volta ao `@po`.
- **Vira dado da B-185, sem reabertura e sem iteração do `@dev`:** troca nova, fora da união, que morre na base e vive na cabeça com severidade low **ou** sem forma plausível de refator real; e troca nova viva na cabeça **e também na base** (não perde morte). O `@qa` registra a troca no gate e propõe a linha B-185 atualizada (texto exato, uma linha física, 7 barras), sem reabrir a story. B-186 e B-187 não são usadas.
- **Teto do veredito:** PASS só com (a) a (g) conferidos e nada de "volta ao `@dev`" ou "volta ao `@po`" pendente; CONCERNS no máximo se houver dado novo para a B-185; FAIL se depois de 2 iterações ainda houver item de "volta ao `@dev`", ou se houver item de "volta ao `@po`" (bloqueia antes do PR). CI do PR não conferido localmente não rebaixa o veredito do gate local; fica no registro de pós-merge.

## Tarefas (ordem TDD)

- [x] `@po` valida a story, ratifica D1 a D4 abaixo e fixa o diff e os SHA-256 (GO 10/10; ver "Validação do `@po`").
- [x] `@dev` mede o vermelho em cópia `git archive` da base: aplica Q1, Q2 e Q10 e confirma 0/32 (vivos).
- [x] `@dev` aplica o diff exato (`git apply`); confere SHA-256 `c69dcd46...01dd`, numstat 39 e 5, 33/33 no arquivo.
- [x] `@dev` mede o verde: tabela de mutantes, coluna B; teste novo em `base-plus` 33/33; `analyze` idêntico no corpus.
- [x] `@dev` roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; registra a contagem (base + 1).
- [x] `@dev` varre o arquivo por invisíveis literais (Cf, Zs fora de U+0020, CR): 0.
- [x] `@po` reabre a story (gate CONCERNS, `TEST-RF118-01`): refaz a medida, varre 189 trocas, fixa o diff da reabertura, o SHA-256 final `59b6d68b...27b0` e a regra de parada atualizada.
- [x] `@dev` mede o vermelho em cópia `git archive` de `6dc38a3`: R6, B-notab e D-hash aplicados a `keptLines` 0/33 (vivos).
- [x] `@dev` aplica o diff da reabertura (`git apply`) sobre `6dc38a3`; confere SHA-256 `59b6d68b...27b0`, numstat 12 e 7 (44 e 5 contra `ddc6099`), 33/33 no arquivo.
- [x] `@dev` mede o verde: lista fechada atualizada (coluna "Cabeça"); teste novo em Base+T 33/33.
- [x] `@dev` roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; registra a contagem (base + 1) e varre invisíveis (0).
- [x] `@po` reabre a story pela segunda vez (regate FAIL, `TEST-RF118-02` e `TEST-RF118-03`): refaz a medida em cópias próprias, mede a união de 486 trocas, faz a ablação das quatro linhas novas, fixa o diff da segunda reabertura, o SHA-256 final `ccfb7bd7...efff5` e a regra de parada sobre a união.
- [x] `@dev` mede o vermelho em cópia `git archive` de `948f67d`: T-neltail, N-rx-nel, N-rx-f, N-rx-v, P-slice1 e O-yaml-ver aplicados a `keptLines` 0/33 (vivos).
- [x] `@dev` aplica o diff da segunda reabertura (`git apply`) sobre `948f67d`; confere SHA-256 `ccfb7bd7...efff5`, numstat 12 e 4 (52 e 5 contra `ddc6099`), 33/33 no arquivo, 33 nomes de `test(` iguais aos de `948f67d`.
- [x] `@dev` mede o verde: lista fechada da regra de parada (coluna "Cabeça"), inclusive as listas da segunda reabertura; teste novo em Base+T 33/33.
- [x] `@dev` roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; registra a contagem (base + 1, 2752 em `ddc6099`) e varre invisíveis (0).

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

## Linhas do plano (fixadas pelo `@po`, atualizadas na segunda reabertura; o orquestrador cola, ninguém desta story edita o plano)

Substitui a linha atual da B-162 (`docs/plano-conclusao-2026-12.md:212`) depois do merge; marcadores `{PR}`, `{merge}`, `{CI}`; uma linha física, 7 barras (a última coluna é o "Pronto quando" atual, sem edição, conferida igual à linha 212 do plano em `ddc6099`):

```text
| B-162 | **Concluída** (story `REL-FIX-118` Done; PR {PR}, merge `{merge}`; CI do PR {CI}). Guardrail do `dependabot.yml` depois da `REL-FIX-104` (B-145), só teste, desenho B com teste novo: `keptLines` (texto e índice cru de cada linha mantida) lida por `withoutComments` e por `kept` (em `updateItems`), com `/^\s*#/` uma vez no arquivo; teste `REL-FIX-118 AC2` com doze amostras de `webItems` e `details` inteiros: dentro do item /web, Q1 linha de um espaço, R6 linha de dois espaços, Q2 linha só de tabulação, K8, K8f e B-notab `# c` depois de U+00A0, U+000C ou tabulação, D-hash `#` no meio da linha `labels: a # b`, N-nel, N-ff e N-vt `# b` depois de U+0085, U+000C ou U+000B no meio da linha de labels; fora dele, Q10 U+0085 antes de `x: 1` na linha de `version: 2` e U-first `updates:` na primeira linha, com `version:` depois do item e o valor na linha seguinte; comentário de `analyze` diz de onde vem o índice. Reaberta duas vezes pelo `@po` antes do PR. Primeira, pelo gate CONCERNS do `@qa` (`TEST-RF118-01`): varredura de 189 trocas de regex e de divisão achou 24 que morriam na base e viviam na cabeça (linha de dois brancos, tabulação antes do `#` deixando de contar como comentário, `#` no meio da linha contando como comentário), fechadas por R6, B-notab e D-hash. Segunda, pelo regate FAIL do `@qa` (`TEST-RF118-02`, medium: comentário depois de U+0085, U+000C ou U+000B no meio da linha; `TEST-RF118-03`, low: `keptLines` sem a primeira linha mantida): na união das varreduras medidas (459 trocas do `@qa` e 27 do `@po`, não exaustiva), 33 trocas não equivalentes morriam na base e viviam na cabeça e caem com N-nel, N-ff, N-vt e U-first (cada uma necessária, medido por ablação); fora delas, só muda de resultado a mesma `slice(1)` medida sem análogo na base (também cai). Com o diff final, nenhuma troca não equivalente da união morre na base e vive na cabeça (a única na contagem, filtro de vizinho repetido por `JSON.stringify` de `{ line, at }`, é equivalente por construção: o índice cresce). Medido pelo `@po` em cópias `git archive` de `ddc6099`: `analyze`, `withoutComments` e `updateItems` (com `rawAt`) idênticos à base em dois corpus de 20000 textos (código do verificador sem mudança nas reaberturas); K6, K7, K7f, K7v, K8, K8n, K8f, E5, X5, X5b, X5c, Q1 e Q2 aplicados a `keptLines` caem (1/33 ou 2/33); Q10 e E9 deixam de existir (viram K6 e K8); só o refator, sem o teste novo, deixaria vivos sete mutantes da lista que a base mata (K8, K8n, K8f, E5, X5, X5b, X5c, 0/32). Arquivo 32 para 33; suíte base + 1 (2751 para 2752 em `ddc6099`). Família aberta (E1, E1d, E1e, E3, E4, E4f, E4t e as vivas também na base) declarada na B-185 | `@sm` `@po` `@dev` `@qa` | B-145 | 0,1 d (palpite, não medido) | uma função entrega o texto sem comentários e o índice cru de cada linha mantida, e `updateItems` lê só ela; as amostras da `REL-FIX-104`, da `REL-FIX-096` e da `REL-FIX-082` seguem verdes sem edição; K6 e K7 aplicados à função caem; amostra (ou declaração) para U+0085 seguido de texto que não é comentário, linha de um espaço e linha só de tabulação; o comentário de `analyze` diz de onde vem o índice sem afirmar mais do que o código faz; tabelas e asserções existentes sem edição; lint, typecheck e test verdes |
```

Linha nova (B-185), colada junto com a story na Sprint da B-162 (uma linha física, 7 barras; B-185 não existe no plano em `ddc6099`). Inclui as trocas vivas também na base que o `@qa` registrou no regate (as 247 da `sweep.tsv` e as 20 da família N com CR, U+2028, U+2029 ou U+001C), as 12 próprias do `@po` vivas na base e na cabeça e a regra de entrada de troca nova achada fora da união (regra de parada):

```text
| B-185 | Guardrail do `dependabot.yml` depois da `REL-FIX-118` (B-162), só teste, residual declarado (D-PO3 e D-PO10 da `REL-FIX-118`): trocas de `keptLines` que nenhuma amostra pega e que vivem também na base (com a troca em `kept`, só em `withoutComments` ou nos dois), logo sem morte da base a perder. Medido em cópias de `ddc6099` com o diff final da `REL-FIX-118`, na união das varreduras medidas (486 trocas: 459 do `@qa` e 27 do `@po`; não exaustiva): 279 vivas na cabeça e na base. São 109 da varredura de 189 do `@po`, entre elas a família E (divisão também por U+001C, U+001D, U+001E ou U+3000: E1, E1d, E1e, E3; regex de comentário que aceita antes do `#` só espaço, tabulação, U+000B, U+000C e U+00A0, ou `\s` sem U+FEFF ou sem U+3000: E4, E4f, E4t), linha só de três ou mais espaços, de duas tabulações ou de um caractere branco fora do ASCII, `\s` sem U+000B, sem CR ou sem um espaço Unicode raro antes do `#` e divisão também por CRLF, U+001F, U+FEFF ou U+202F; 134 do `@qa` de regex, divisão e expressão do `.test` (por exemplo flag `u`, `m`, `i`, `y` ou `s`, comentário também por `//`, `---` ou `;`, divisão por `/\r?\n/` ou com limite, `.test` com CR do fim tirado ou com NFKC) e 4 estruturais do `@qa` (por exemplo `withoutComments` sem o CR do fim da linha e índice limitado a 60); 20 da família N do `@qa` (comentário depois de CR, U+2028, U+2029 ou U+001C no meio da linha); e 12 do `@po` (comentário depois de tabulação, U+00A0 ou U+3000 no meio da linha; linha que começa com `---`, `...` ou `%`, com `- #` ou com `chave: #` contando como comentário; U+0085 antes do `#`; divisão por `\n` ou `\r\n` em alternância ou por `\n` sem CR antes; U+0085, U+000C e U+000B trocados por `\n` antes do teste). Mais duas fora da contagem: filtro e mapa em outra ordem (sem análogo na base; mesmos elementos e índices, equivalente por leitura) e filtro de vizinho repetido por `JSON.stringify` de `{ line, at }` (morre na base, mas na cabeça é equivalente por construção: o índice cresce, nada sai; o filtro por texto de linha cai na cabeça). As equivalentes por leitura não foram separadas. Uma amostra por caractere não fecha a família. Hoje 0 ocorrência desses caracteres no `.github/dependabot.yml` real (lido em `ddc6099`; o único caractere fora do ASCII é U+00F3) e 0 linha só de brancos não vazia (61 linhas). Troca nova, fora da união, que um gate futuro ache morta na base e viva na cabeça, de severidade low ou sem forma plausível de refator real, entra aqui como dado. Baixa prioridade; reavaliar quando uma story mexer em `keptLines` | `@sm` `@po` `@dev` `@qa` | B-162 | 0,1 d (palpite, não medido) | para cada forma da família, amostra que a pega ou declaração por escrito de que fica viva; amostras e asserções existentes sem edição; lint, typecheck e test verdes |
```

B-186 e B-187: **não usadas**. A linha proposta no gate da iteração 0 (`closure_proposals.linha_b_186`) não deve ser colada: `TEST-RF118-01` foi fechado na reabertura; `TEST-RF118-02` e `TEST-RF118-03` foram fechados na segunda reabertura. As linhas `linha_b_162` e `linha_b_185` do gate da iteração 1 valiam só para a cabeça `8dcd4ff` e ficam superadas pelas duas acima. Troca nova achada fora da união no próximo gate vira dado da B-185 (linha atualizada), salvo o caso de "volta ao `@po`" da regra de parada.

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
| 7 | Valor | sim: tira a escrita dupla e fecha Q1, Q2 e Q10 do `TEST-RF104-01` sem perder morte da base (**corrigido na reabertura:** falso fora da lista fechada com o diff de `6dc38a3`; verdadeiro nas 189 trocas medidas com o diff da reabertura) |
| 8 | Riscos | sim: rebase, falso positivo em edição legítima, escape trocado por literal, leitura de `webItems` |
| 9 | Pronto quando | sim: SHA, numstat, tabela fechada de mutantes, suíte base + 1, regra de parada |
| 10 | Alinhamento com o plano | sim: cada item do "Pronto quando" da B-162 tem AC; divergências 1 a 3 do `@sm` reproduzidas |

**Refeito pelo `@po` em cópias `git archive` de `ddc6099` (`/tmp/claude-0/s/944647417887/scratchpad/po-b162/`), com scripts próprios (`tools/muts.py`, `tools/wside.py`, `tools/ablate.py`, `tools/probe-tail.ts`), Node v22.23.5:**

- Tabela de mutantes nas quatro colunas (Base, B0, Base+T, B): **igual à do `@sm`, linha por linha**, inclusive B0 com K8, K8n, K8f, E5, X5, X5b e X5c em 0/32. Repetida com o diff fixado (coluna "Cabeça" da regra de parada): mesmos números.
- Mutantes só de `withoutComments` na base (o lado que o refator junta): W-K7, W-K7f, W-K8, W-K8n, W-K8f, W-E5, W-X5, W-X5b, W-X5c caem (1/32); W-K6 (= Q10), W-K7v, W-Q1, W-Q2 e a família E vivos (0/32). Em Base+T (só o teste, sem refator) **W-K7v segue vivo (0/33)**; com o refator ele deixa de existir (vira K7v, que cai). ~~Nenhum mutante de qualquer lado que morre na base fica vivo com o diff fixado.~~ **[Corrigida na reabertura]** Falso: só valia para a lista fechada e os lados só de `withoutComments` medidos aqui; R6, R13, R16, R18 e mais 20 trocas da varredura da reabertura morriam na base e ficavam vivas com o diff de `6dc38a3`. Com o diff da reabertura, 0 das 189 trocas medidas morre na base e fica viva na cabeça.
- Ablação (diff fixado sem uma amostra do AC2 por vez): sem Q1, ficam vivos Q1 **e X5c** (X5c morre na base); sem Q2, fica vivo Q2; sem K8, ficam vivos K8f e E5; sem K8f, fica vivo K8n; sem Q10, nada novo vivo na cabeça (K6 segue caindo por `REL-FIX-104 AC1`), mas Q10 é a amostra que o "Pronto quando" da B-162 pede e a que mata Q10 em Base+T.
- Qual asserção pega: na cabeça, K8 a Q2 caem pela asserção de `webItems`; a de `details` pega K6 (amostra Q10), que `REL-FIX-104 AC1` também pega. **[Corrigida na reabertura, `OBS-RF118-01` do gate]** K7 e K7f caem no AC2 pela asserção de `webItems` da amostra K8f (a primeira asserção do laço, que interrompe o teste), não pela de `details`; medido de novo pelo `@po` na cabeça `6dc38a3` e com o diff da reabertura (mensagem da falha: "K8f (U+000C e # c dentro do item /web): texto do item /web inteiro"); `REL-FIX-104 AC1` também os pega.
- Equivalência: sonda própria (estrutura `version`/`updates`/item npm de `/web` com 2 a 15 linhas sorteadas e 18 separadores, PRNG mulberry32), sementes 7 e 424242, 20000 textos cada: saída de `analyze`, `withoutComments` e `updateItems` com `rawAt` **idêntica** à base (`cmp`), 19999 e 19998 saídas distintas, 0 exceção, cerca de 4900 textos com item `/web` lido. Sensibilidade (semente 7, textos com saída diferente da base): K8 425, X5c 6681, Q1 3472, K7v 4173 (na cabeça) e Q10 4219 (na base).

**Decisões do `@po`:**

- **D-PO1 (questão a): refator com o teste novo (desenho B), não B0 e não "não fazer".** Medida: B0 deixa vivos sete mutantes que a base mata (viola o critério conservador). Só o teste (sem refator) também mata a lista inteira, mas deixa vivo W-K7v (divergência só de `withoutComments`) e mantém a escrita dupla que é o objeto da B-162; B mata tudo que a base mata, mais Q1 e Q2, e elimina Q10, E9 e W-K7v por construção. O refator se paga. **[Corrigida na reabertura]** "B mata tudo que a base mata" era **falso** fora da lista fechada com o diff de `6dc38a3`: o `@qa` achou R6, R13, R16 e R18 (`TEST-RF118-01`) e a varredura da reabertura achou 24 trocas de 189 que morrem na base e ficavam vivas na cabeça. Com o diff da reabertura, as 24 caem (0 de 189 nessa classe); a frase vale **para as 189 trocas medidas**, não para toda troca possível. A decisão (B com teste, não B0 nem "não fazer") se mantém: ver D-PO4.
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

### Reabertura: aplicação pelo `@dev` (2026-12-15)

Cabeça de partida `a627f71` (blob do arquivo `a222a070...`, o de `6dc38a3`; `git diff 6dc38a3 a627f71` só toca a story e o gate). Cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/dev2-b162/` (`base` = `ddc6099`, `head` = `6dc38a3`, `baseT` = base com o teste AC2 da reabertura apendado, `fix` = cabeça com o diff da reabertura; uma cópia por coluna), link próprio para `node_modules`, Node v22.23.5, script próprio `tools/mut2.py` (SHA-256 `b0cf788463ec6941956e5d27c4f6876d18769dedf8375b378b6ec910cee8d909`) que lê as 25 trocas do bloco `text` da regra de parada desta story (texto exato) e acrescenta a lista fechada; saída `mut2.tsv`.

- **Diff:** o bloco `diff` desta story extraído é igual (`cmp`) ao arquivo `po2-b162/REL-FIX-118.reabertura.diff`; SHA-256 dos dois `0ab5c39a...b8bf`. `git apply --check` e `git apply` sem erro. `git diff --numstat`: **12 e 7** contra `6dc38a3`; **44 e 5** contra `ddc6099`. SHA-256 depois: **`59b6d68b9783fb0944cd933a3bee6cc544c8a5067de8408262080c6c2fea27b0`**, blob `d5ee00c1ba58faee4cc6d8b1b99bab69baaf9e0f` (iguais aos fixados). `git diff --full-index 6dc38a3` do arquivo igual, byte a byte, ao diff fixado. `/^\s*#/` 1 vez; 33 `test(`. Nenhuma linha do verificador muda (o diff só toca comentário, título e três linhas da tabela); `.github/dependabot.yml` sem diff.
- **Base+T:** montada com o bloco do teste AC2 da cabeça apendado à base; SHA-256 `ac2d7a57022729541f8178fb24ca9bb5347b8c211927151e3d4e8c899a2603c8`, igual ao da regra de parada.
- **Vermelho em `6dc38a3`:** R6, B-notab e D-hash aplicados a `keptLines`: 0/33 (vivos); também as outras 21 da lista e F-sp_hash: 0/33.
- **Verde (arquivo isolado, falhas/total; sem mutante: base 0/32, Base+T 0/33, `6dc38a3` 0/33, cabeça 0/33):**

| Id | Base `kept` | Base `withoutComments` | Base nos dois | Base+T `kept` | Base+T `withoutComments` | `6dc38a3` | Cabeça | Bate com `sweep-3.tsv` do `@po` |
|---|---|---|---|---|---|---|---|---|
| K6 (`withoutComments` = Q10) | 1/32 | 0/32 | 1/32 | 1/33 | 1/33 | 2/33 | 2/33 | sim |
| K7, K7f | 1/32 | 1/32 | 1/32 | 1/33 | 2/33 | 2/33 | 2/33 | sim |
| K7v | 1/32 | 0/32 | 1/32 | 1/33 | 0/33 | 1/33 | 1/33 | sim |
| K8 (`withoutComments` = E9), K8n, K8f, E5, X5, X5c | 1/32 | 1/32 | 0/32 | 2/33 | 2/33 | 1/33 | 1/33 | sim |
| X5b | 1/32 | 1/32 | 0/32 | 1/33 | 2/33 | 1/33 | 1/33 | sim |
| Q1, Q2 | 0/32 | 0/32 | 0/32 | 1/33 | 1/33 | 1/33 | 1/33 | sim |
| as 24 (R6, R13, R16, R18, A-sp2_3, A-st2, A-ws2p, A-even, A-end2sp, F-ws2only, F-end2ws, F-endsp2p, F-sp2lead_e, F-tabsp_any, B-notab, F-sp_fvnb, D-noanchor, D-hash, D-sphash, F-dot_hash, F-hash_sp, F-hash_ws, F-ws_hash, F-mid_hash) | 1/32 | 1/32 | 0/32 | 2/33 | 2/33 | **0/33** | **1/33** | sim |
| F-sp_hash | 0/32 | 0/32 | 0/32 | 1/33 | 1/33 | 0/33 | 1/33 | sim |
| E1, E1d, E1e, E3, E4, E4f, E4t | 0/32 | 0/32 | 0/32 | 0/33 | 0/33 | 0/33 | 0/33 | sim (vivo declarado, B-185) |

- **Critério (45 trocas: 8 de divisão e 37 de regex):** nenhuma troca que morre na base (em `kept`, só em `withoutComments` ou nos dois) fica viva na cabeça (lista vazia, conferida por script sobre `mut2.tsv`). Vivas na cabeça: só E1, E1d, E1e, E3, E4, E4f, E4t, vivas também na base. Todas as 45 linhas iguais às de `po2-b162/sweep-3.tsv` nas sete colunas em comum (0 divergência).
- **Gate local (da raiz do worktree, cabeça com o diff, link temporário, removido antes do commit):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, **tests 2752, pass 2752, fail 0, cancelled 0, skipped 0, todo 0**, "**Piso de cobertura: OK.**" (base `ddc6099`: 2751; base + 1); `npm run check:migrations` exit 0, "Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)."
- **Invisíveis (Python, `tools/scan2.py`: Cf, Zs fora de U+0020, CR; e outros Cc literais além de `\n`):** 0 e nenhum em `dependabot.test.ts`, no diff e nesta story. Nas amostras novas, a tabulação está como escape (`\t` no texto, `'\\u0009# c'` no `details`) e os dois espaços de R6 e o recuo de D-hash são U+0020 literais, como no diff fixado.
- [AUTO-DECISION] Mutantes da reabertura medidos com script próprio que lê as trocas da própria story, não com `sweep.py` do `@po` (razão: reprodução independente e sem redigitar regex).
- [AUTO-DECISION] Trailer do commit: o do lembrete do sistema (`Claude Opus 5.5`) (razão: o pedido o aceita, como nos commits anteriores).

**Não conferido pelo `@dev` na reabertura:** sonda de corpus aleatório contra a cabeça nova (código do verificador sem mudança, conferido pelo diff; a equivalência medida antes vale por construção); as 189 trocas da varredura do `@po` além das 45 acima; ablação por amostra (só do `@po`); mutantes pela suíte inteira (só arquivo isolado; a suíte rodou sem mutante); mutantes estruturais de `keptLines`; CI do PR e Node 22.18.0 do CI; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); total da suíte na ponta do `main` no dia do PR (vale base + 1).

### Segunda reabertura: aplicação pelo `@dev` (2026-12-15)

Cabeça de partida `7b5aa0c` (blob do arquivo `d5ee00c1...`, o de `948f67d`). Commit do teste: `d2807f1`. Cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/dev3-b162/` (`base` = `ddc6099`, `old` = `948f67d`, `new` = `948f67d` com o diff, `baseT` = base com o bloco do teste AC2 de `new` apendado desde a linha em branco antes de `// REL-FIX-118 (B-162)`, `ab-nel`, `ab-ff`, `ab-vt`, `ab-first` = `new` sem uma das quatro linhas), link próprio para `node_modules`, Node v22.23.5, script próprio `tools/mut3.py` (SHA-256 `22f3e2215345a69b9e7ee447ed723a99c30177c2cc2f3b06d9453aea0e8ba8ac`) que lê as 25 e as 33 trocas dos dois blocos `text` da regra de parada desta story (texto exato), acrescenta a lista fechada e P-dedup-adj, O-dedup-text e H-kl-drop-first-kept (texto de `po3-b162/tools/union.py` e `qa2-b162/tools/possel.py`, só lido); cada troca aborta se a linha-alvo não casar uma vez no arquivo e o trecho uma vez na linha (0 abortos); arquivo mutante com nome próprio, apagado depois (0 sobra). Saída `mut3.tsv` (SHA-256 `385d5ce4b2f9abf5d13ca4da6373f72d5e57576d616eee897fddb2adbf70ee1c`).

- **Diff:** o terceiro bloco `diff` desta story extraído é igual (`cmp`) a `po3-b162/REL-FIX-118.reabertura2.diff`; SHA-256 dos dois `594d066d00ab28d5352a882923d61821aaa55e0d982ba566f34a98fd2b5dd50d`. `git apply --check` e `git apply` sem erro. SHA-256 depois: **`ccfb7bd736dafd6728437ea33243e5d6bd69c4752301e08875f17397292efff5`**, blob `c119e0b1b0bed225803e29323967b0f3c91d9921` (iguais aos fixados). `git diff --numstat`: **12 e 4** contra `948f67d`; **52 e 5** contra `ddc6099`. `git diff --full-index` do arquivo igual (`cmp`) ao diff fixado. `/^\s*#/` 1 vez; 33 `test(`; os 33 nomes iguais aos de `948f67d` e os 32 primeiros iguais aos de `ddc6099`, na mesma ordem; 0 `.skip(`, `.only(` ou `.todo(`.
- **Base+T:** SHA-256 `b4037142f2912b8248598bad3b151ce4257b11a15a3002769cbe22f548b606e6`, igual ao fixado; 0/33 falhas.
- **Vermelho em `948f67d` (coluna `old`):** T-neltail, N-rx-nel, N-rx-f, N-rx-v, P-slice1 e O-yaml-ver 0/33 (vivos); também as outras 27 da lista da segunda reabertura e H-kl-drop-first-kept 0/33.
- **Verde (arquivo isolado, falhas/total; sem mutante: base 0/32, Base+T 0/33, `948f67d` 0/33, cabeça 0/33):** todas as linhas da tabela da lista fechada batem nas colunas Cabeça, Base+T `kept` e Base+T `withoutComments` (K6 2, 2, 1; K7 e K7f 2, 2, 2; K7v 2, 2, 1; K8, K8n, K8f, E5, X5, X5c 1, 2, 2; X5b 1, 1, 2; Q1, Q2 1, 1, 1; as 24 da primeira reabertura 1, 2, 2; F-sp_hash 1, 1, 1; T-neltail, as 20 da família N e O-alt-nel-h, O-alt-f-h, O-alt-v-h, O-alt-nfv-ws, O-alt-nfv-h, O-grp-nelnb, O-t-lastseg, O-t-at 1, 2, 2; P-slice1, P-not0, O-yaml-ver, O-at0 1, 8, 8; H-kl-drop-first-kept 1 na cabeça; família E 0, 0, 0). Na base, as 33 da segunda reabertura: 1/32 (ou 7/32 em P-slice1, P-not0, O-yaml-ver e O-at0) com a troca só em `kept` e só em `withoutComments`, 0/32 nas duas.
- **Critério sobre as 81 trocas medidas aqui** (lista fechada, 25 da primeira reabertura, 33 da segunda, P-dedup-adj, O-dedup-text, H-kl-drop-first-kept): conferido por script sobre `mut3.tsv`, a única que morre na base (em `kept`, em `withoutComments` ou nos dois) e vive na cabeça é **P-dedup-adj** (base 0/32 em `kept`, 1/32 em `withoutComments` e nos dois; cabeça 0/33). Argumento de equivalência conferido por leitura: em `keptLines`, `at` é o índice do `flatMap` sobre o resultado de `split`, então os `at` mantidos são distintos e crescentes e dois `{ line, at }` vizinhos nunca têm o mesmo `JSON.stringify`; e por execução (`tools/dedup.mjs`, SHA-256 `67d4479f...4cc8`): 200000 textos aleatórios, 0 em que o filtro tira algum elemento. O análogo de mesmo efeito, O-dedup-text, cai na cabeça (1/33). Vivas na cabeça: só a família E (vivas também na base) e P-dedup-adj. Entre `948f67d` e a cabeça mudam 35 resultados: 34 de vivo para morto (as 33 da segunda reabertura e H-kl-drop-first-kept) e K7v de 1/33 para 2/33; 0 de morto para vivo.
- **Ablação (cópia sem uma linha, contra as 81):** sem N-nel voltam a viver N-pop-nel, N-any-nel, N-rx-nel, N-rxlast-nel, O-alt-nel-h e O-grp-nelnb; sem N-ff, as 4 da família N com U+000C e O-alt-f-h; sem N-vt, as 4 com U+000B e O-alt-v-h (e K7v cai em um teste a menos, 1/33); sem U-first, P-slice1, P-not0, O-yaml-ver, O-at0 e H-kl-drop-first-kept. T-neltail, as famílias N com [U+0085 U+000C U+000B] e com os seis caracteres, O-alt-nfv-ws, O-alt-nfv-h, O-t-lastseg e O-t-at caem nas quatro cópias. Nenhum outro resultado muda. Igual ao relatado pelo `@po` nas trocas medidas aqui.
- **Gate local (da raiz do worktree, link temporário, removido antes do commit):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, **tests 2752, pass 2752, fail 0, cancelled 0, skipped 0, todo 0**, "**Piso de cobertura: OK.**" (base `ddc6099`: 2751; base + 1); `npm run check:migrations` exit 0, "Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)."
- **Invisíveis (Python, `tools/scan3.py`: Cf, Zs fora de U+0020, Zl, Zp, Cc além de `\n`, o que inclui U+0085, U+000B, U+000C e CR):** 0 em `dependabot.test.ts`, 0 no diff e 0 nesta story antes do commit. U+0085, U+000C e U+000B só como escape nas amostras novas.
- [AUTO-DECISION] Mutantes medidos com script próprio que lê as trocas da própria story, não com `union.py` do `@po` (razão: reprodução independente e sem redigitar regex); dos scripts do `@po` e do `@qa` só o texto das três estruturais extras.
- [AUTO-DECISION] Trailer do commit: o do lembrete do sistema (`Claude Opus 5.5`) (razão: o pedido o aceita, como nos commits anteriores).

**Não conferido pelo `@dev` na segunda reabertura:** a união inteira de 486 trocas (só as 81 acima; as outras 405, entre elas Q-split-v e O-split-nelhash, não foram rodadas, e a contagem de 37 mudanças do `@po` não foi refeita); sonda de corpus aleatório de `analyze` contra a cabeça nova (código do verificador sem mudança, conferido pelo diff); mutantes pela suíte inteira (só arquivo isolado; a suíte rodou sem mutante); qual teste pega cada troca (só a contagem de falhas); as 18 formas do `.github/dependabot.yml` real do `@qa`; CI do PR e Node 22.18.0 do CI; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão); total da suíte na ponta do `main` no dia do PR (vale base + 1).

### File List

- `web/tests/unit/guardrails/dependabot.test.ts` (modificado: `keptLines`, `withoutComments` e `kept` leem dela, três linhas de comentário de `analyze`, teste `REL-FIX-118 AC2`; na reabertura, linhas R6, B-notab e D-hash da tabela do AC2, título do teste e dois comentários, pelo diff da reabertura; na segunda reabertura, linhas N-nel, N-ff, N-vt e U-first da tabela do AC2, comentário de `analyze`, cabeçalho do teste e comentário da tabela, pelo diff da segunda reabertura)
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

### Review Date: 2026-12-15 (regate depois da reabertura, iteração 1)

### Reviewed By: Quinn (`@qa`)

**Veredito: NEEDS_WORK, gate FAIL (bloqueante antes do PR): volta ao `@po`, sem iteração do `@dev`.** A regra de parada atualizada manda para o `@po` toda troca fora da lista fechada que morre na base e vive na cabeça; este gate achou duas classes. FAIL aqui quer dizer "não segue para o PR"; não é esgotamento das 2 iterações do `@dev` (nenhum item de "volta ao `@dev`").

Medido pelo `@qa` em cópias `git archive` (`/tmp/claude-0/s/944647417887/scratchpad/qa2-b162/`: `base` = `ddc6099`, `head` = `8dcd4ff`, `baseT` = base com o bloco do teste AC2 apendado), scripts próprios em `qa2-b162/tools/` (das 189 trocas do `@po`, só os dados foram lidos do `sweep.py` dele), Node v22.23.5, arquivo isolado:

- (a) SHA-256 do arquivo `59b6d68b...27b0` (blob `d5ee00c1...`), igual ao fixado; `git diff --full-index 6dc38a3 8dcd4ff` do arquivo igual (`cmp`) ao diff da reabertura (`0ab5c39a...b8bf`) e ao segundo bloco `diff` desta story; numstat 44 e 5 contra `ddc6099`, 12 e 7 contra `6dc38a3`.
- (b) Arquivo: base 0/32, cabeça 0/33 falhas. Da raiz do worktree (link temporário, removido): `npm test` 2752, 2752 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK." (base + 1).
- (c) Lista fechada e as 25 trocas: iguais à tabela da regra de parada nas colunas cabeça e Base+T. As 189 trocas do `@po`: 0 divergência com `po2-b162/sweep-3.tsv` nas seis colunas em comum; 0 das 189 morre na base e vive na cabeça. E1, E1d, E1e, E3, E4, E4f e E4t vivem também em `kept`, em `withoutComments` e nos dois na base e em Base+T.
- (d) Base+T (SHA-256 `ac2d7a57...03c8`, igual ao fixado): 33/33.
- (e) Sonda do gate anterior, semente nova 20261216, 20000 textos: `analyze`, `withoutComments` e `updateItems` (com `rawAt`) da cabeça idênticos à base (`cmp`), 0 exceção; sensibilidade K8 12171 e R6 3101 textos.
- (f) Comentário de `analyze` e cabeçalho do teste verdadeiros por leitura e execução; nenhuma frase do diff nem da story fica falsa (as de cobertura falam das 189 e das 45 medidas).
- (g) `git diff --name-only ddc6099 8dcd4ff`: o teste, esta story e o gate; `lint` 0; `typecheck` 0; `check:migrations` PASS (46); 0 invisível literal.
- `.github/dependabot.yml`: 18 formas válidas e plausíveis (comentários no topo, no fim, no item `/web`, no fim da linha; linhas em branco, de 2 e de 4 espaços; sem newline final; CRLF; labels novo) gravadas no lugar do real nas cópias: conjunto de testes reprovados **igual** na base e na cabeça nas 18. Nenhuma forma passa a ser reprovada sem declaração.

**Varredura própria: 459 trocas** (as 189 do `@po`; 176 de regex, divisão e expressão do `.test` com 22 caracteres; 34 estruturais de `keptLines`, de `withoutComments` e de `kept`, com análogo de um lado na base quando há; 50 da família N; 10 de seleção por posição), nas colunas `kept`, `withoutComments` e os dois da base e na cabeça.

- **TEST-RF118-02 (medium, volta ao `@po`):** 20 trocas distintas de "comentário depois de U+0085, U+000C ou U+000B no meio da linha" (por exemplo `/(?:^|[\u0085])\s*#/` no lugar de `/^\s*#/`, ou `.test` sobre o trecho depois do último desses caracteres) morrem na base com a troca só em `kept` ou só em `withoutComments` (1/32, `REL-FIX-104 AC1`) e vivem na cabeça (0/33). Não equivalentes: `    labels: a` + U+0085 (ou U+000C, U+000B) + `# b` dentro do item `/web` some de `webItems`. Mesmo mecanismo do `TEST-RF118-01`: a amostra da base está na linha de `version: 2`, fora do item.
- **TEST-RF118-03 (low, volta ao `@po`):** `keptLines(...).slice(1)` (e `.filter((_, i) => i !== 0)`) morre na base de um lado só (7/32) e vive na cabeça (0/33). Não equivalente: com `updates:` antes de `version: 2` (YAML válido) `webItems` fica vazio.
- **Medido só como dado para o `@po` (nada aplicado na árvore):** três linhas novas na tabela do AC2 (labels com U+0085, U+000C e U+000B antes de `# b` no item `/web`) fazem as 20 caírem; mais uma linha com `updates:` antes de `version: 2` faz a 03 cair; nenhuma outra das 459 muda de resultado. Textos e números no gate (`mutations.candidatas_medidas_para_o_po`).
- Vivas na cabeça e também na base (não perdem morte): 247 da `sweep.tsv` e as da família N com CR, U+2028, U+2029 ou U+001C; listadas no gate como dado para a B-185. Nenhuma linha nova do plano por este gate (B-186 não usada; B-187 livre).

[AUTO-DECISION] Gate FAIL e não CONCERNS → a regra de parada manda "volta ao `@po`" e reabre a story antes do PR; CONCERNS deixaria seguir para o PR (razão: teto do veredito e critério duro do pedido).
[AUTO-DECISION] Status mantido em InReview → a transição da reabertura é do `@po` (razão: o pedido autoriza só QA Results e Change Log).

Não conferido: CI do PR e Node 22.18.0; mutantes pela suíte inteira; sonda de corpus contra as trocas de 02 e 03 (não equivalência por testemunha); ablação e suíte inteira com as linhas candidatas; trocas fora das 459 (amostra sistemática, não exaustiva); plausibilidade de cada troca para um refator real; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão de gate).

### Gate Status (iteração 1)

Gate: FAIL (NEEDS_WORK, volta ao `@po`) → docs/qa/gates/REL-FIX-118-guardrail-dependabot-kept-e-withoutcomments-de-uma-so-funcao-e-amostras-de-q1-q2-k8-e-q10-so-teste.yml

### Review Date: 2026-12-15 (regate depois da segunda reabertura, iteração 2)

### Reviewed By: Quinn (`@qa`)

**Veredito: APPROVED, gate CONCERNS (não bloqueante; segue para o PR).** Nada de "volta ao `@dev`" nem de "volta ao `@po`". CONCERNS só pelo teto da regra de parada: cinco trocas novas, fora da união, não equivalentes, vivem na cabeça **e também na base** (não perdem morte) e viram dado da B-185.

Medido pelo `@qa` em cópias `git archive` (`/tmp/claude-0/s/944647417887/scratchpad/qa3-b162/`: `base` = `ddc6099`, `head` = `08643c9`, `baseT` = base com o bloco do teste AC2 da cabeça apendado), laço próprio (`tools/run3.py`; das 486 trocas da união só os dados, lidos da seção de dados de `po3-b162/tools/union.py` por `tools/dump_union.py`), Node v22.23.5, arquivo isolado:

- (a) SHA-256 do arquivo `ccfb7bd7...efff5`, blob `c119e0b1...`, iguais aos fixados; `git diff --full-index 948f67d 08643c9` do arquivo igual (`cmp`) a `po3-b162/REL-FIX-118.reabertura2.diff` e ao terceiro bloco `diff` desta story (`594d066d...d50d`); numstat 52 e 5 contra `ddc6099`, 12 e 4 contra `948f67d`; só comentário e as quatro linhas novas da tabela mudam (verificador igual); 0 U+0085, U+000C, U+000B ou CR literal no arquivo (só escape).
- (b) Arquivo: base 0/32, Base+T 0/33, cabeça 0/33. Da raiz do worktree (link temporário, removido): `npm test` 2752, pass 2752, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK." (base + 1).
- (c) Lista fechada igual à tabela da regra de parada. **União inteira (486) contra base e cabeça:** cabeça 205 caem, 281 vivem; a única que morre na base e vive na cabeça é **P-dedup-adj**, equivalente: em `keptLines` o `at` é o índice do `flatMap`, distinto e crescente, então dois `{ line, at }` vizinhos nunca têm o mesmo `JSON.stringify`; por execução (`tools/dedup.mjs`, `keptLines` extraída do arquivo da cabeça), 200000 textos, 0 em que o filtro tira algo, 29168 com linhas vizinhas de mesmo texto (O-dedup-text, o análogo por texto, cai na cabeça, 1/33). Vivas na cabeça e na base: 279 com análogo (109 + 134 + 4 + 20 + 12, os números da B-185) e H-kl-filter-map. Comparado com `po3-b162/union-final.tsv`: 0 divergência nas seis colunas em comum, 487 ids.
- (d) Base+T SHA-256 `b4037142...06e6` (igual ao fixado), 33/33.
- (e) Sonda de corpus, semente nova 20261217, 20000 textos: `analyze`, `withoutComments` e `updateItems` (com `rawAt`) da cabeça idênticos à base (`cmp`), 0 exceção; K8 na cabeça muda 12149 saídas.
- (f) Comentário de `analyze`, cabeçalho do teste e comentário da tabela verdadeiros por leitura e pelas doze amostras; título sem mudança.
- (g) `git diff --name-only ddc6099 HEAD`: o teste, esta story e o gate; `lint` 0; `typecheck` 0; `check:migrations` PASS (46); 0 invisível literal.
- `.github/dependabot.yml`: as 18 formas do gate anterior, contra as cópias novas: conjunto de testes reprovados igual na base e na cabeça nas 18; nenhuma forma passa a ser reprovada.
- **Lote novo fora da união: 49 trocas** (regex, divisão, expressão do teste, texto antes de dividir, `match(/^.*$/gm)`, regex extraída para constante com e sem flag `g` ou `y`, `entries()`, última linha vazia, índice por `indexOf`, `\n` no fim). 29 caem na cabeça (inclusive a constante com `g` ou `y`, 2/33). 0 divergente. Duas pareciam divergentes (X-t-idx0, X-t-match) por artefato do análogo da base (precedência do `!`); com parênteses, 0 em todas as colunas. 15 vivas equivalentes por leitura; **5 não equivalentes vivas na cabeça e na base** (`TEST-RF118-04`, low, dado da B-185): `/^\p{White_Space}*#/u`, `split(/\n\r?/)`, CRLF para LF antes de dividir, `normalize('NFC')` antes de dividir, BOM inicial tirado.

[AUTO-DECISION] Texto da linha B-185 não alterado → o pedido manda acrescentar só divergente de baixa severidade fora da união, e não houve; as 5 ficam registradas no gate (razão: instrução do orquestrador, mais específica que "propõe a linha B-185 atualizada" da regra de parada).
[AUTO-DECISION] Status mantido em InReview → Done é do orquestrador depois do merge (razão: o pedido autoriza só QA Results e Change Log).

Não conferido: CI do PR e Node 22.18.0; mutantes pela suíte inteira; coluna `948f67d` e cópias de ablação (a contagem de 33 e "cada uma necessária" da B-162 vêm do `@po` e do `@dev`); qual teste pega cada troca (só a contagem); sonda contra as 5 novas não equivalentes; trocas fora das 486 + 49; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão de gate).

### Gate Status (iteração 2)

Gate: CONCERNS (APPROVED, não bloqueante) → docs/qa/gates/REL-FIX-118-guardrail-dependabot-kept-e-withoutcomments-de-uma-so-funcao-e-amostras-de-q1-q2-k8-e-q10-so-teste.yml

## Reabertura do `@po` (2026-12-15, depois do gate CONCERNS do `@qa`)

**Motivo.** O gate (`TEST-RF118-01`) mediu R6, R13, R16 e R18 (`keptLines` que tira também linha de dois brancos) mortos na base (1/32) e vivos na cabeça `6dc38a3` (0/33), não equivalentes. Isso contraria o critério dado pelo orquestrador e afirmado na D-PO1 ("B mata tudo que a base mata"). Decisão do orquestrador: corrigir antes do PR, não mandar para a B-186.

**Refeito pelo `@po`** em cópias `git archive` próprias (`/tmp/claude-0/s/944647417887/scratchpad/po2-b162/`: `base` = `ddc6099`, `head` = `6dc38a3`, `baseT` = base com o teste AC2 da reabertura apendado, `fix` = `6dc38a3` com o diff da reabertura; `abR6`, `abBT`, `abDH` = `fix` sem uma das três linhas novas), script próprio `tools/sweep.py` (SHA-256 `0b72f257...b5d3`), Node v22.23.5, arquivo isolado:

- **Reprodução do achado:** R6, R13, R16 e R18: 1/32 com a troca em `kept`, 1/32 só em `withoutComments`, **0/32 nos dois juntos** na base, 0/33 na cabeça. Igual ao `@qa`. A coluna "nos dois juntos" é o análogo exato da função única: a base só os matava porque os dois lados divergiam (amostra X5s da `REL-FIX-104 AC1`, linha de dois espaços antes do item /web).
- **Varredura da mesma classe:** 189 trocas (a lista fechada, os quatro do `@qa` e 165 do `@po`: linha só de brancos de várias formas e larguras, classe antes do `#`, o que vem depois do `#`, âncora, divisão por outro caractere), cada uma em `kept`, em `withoutComments`, nos dois, em Base+T e em `keptLines`. **24 morrem na base e vivem na cabeça `6dc38a3`:** em três grupos (linha de dois brancos: 14, entre elas R6, R13, R16 e R18; tabulação antes do `#` deixando de contar como comentário: B-notab, F-sp_fvnb; `#` no meio da linha contando como comentário: D-noanchor, D-hash, D-sphash, F-dot_hash, F-hash_sp, F-hash_ws, F-ws_hash, F-mid_hash). Na base (medido com a troca em `kept` e só em `withoutComments`): R6 cai pela amostra X5s da `REL-FIX-104 AC1`; B-notab pela H4 da `REL-FIX-096 AC3` (tabulação e `# c` antes do item); D-hash e F-mid_hash pelas K6 e K7 da `REL-FIX-104 AC1` (`version: 2`, U+0085 ou U+000C e `# z` na mesma linha crua). Nessas amostras a linha fica fora do item /web; com a função única ela sai ou fica dos dois lados juntos e o número de `- x` não muda.
- **Correção:** três linhas novas na tabela do AC2, dentro do item /web (onde a linha tirada ou mantida aparece em `webItems`). Com o diff da reabertura: **0 de 189** trocas morrem na base e vivem na cabeça; as 24 caem (1/33) e F-sp_hash (`/^\s*#| #/`, viva também na base) passa a cair; **nenhum outro resultado** das 189 muda entre `6dc38a3` e o diff da reabertura (25 linhas mudam, todas de 0/33 para 1/33). A lista fechada da regra de parada fica com os mesmos números.
- **Ablação:** sem a linha R6, voltam a viver as 14 de linha de dois brancos; sem B-notab, B-notab e F-sp_fvnb; sem D-hash, as 9 de `#` no meio (as 8 mais F-sp_hash). Cada linha é necessária; nenhuma das três mata o grupo de outra.
- **Qual asserção pega:** R6 e B-notab, a de `webItems` das próprias amostras (mensagens "R6 (linha de dois espaços no item /web): texto do item /web inteiro" e "B-notab (tabulação e # c dentro do item /web): texto do item /web inteiro"); D-hash, a de `webItems` da amostra D-hash.
- **Vivas em todas as colunas:** 109 das 189 (base inclusive), entre elas a família E da B-185; não perdem morte da base e ficam declaradas como família, por exemplos, na B-185 atualizada.
- **Gate local na cópia `fix`:** arquivo 33/33; `npm test` 2752, 0 falhas, 0 cancelados, 0 pulados, 0 todo, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (46); Base+T 33/33 (SHA-256 `ac2d7a57...03c8`; o método de montagem reproduz o `a79484c6...6b7e` antigo a partir de `6dc38a3`); 0 invisível literal no arquivo, no diff e nesta story.
- `.github/dependabot.yml` real (lido em `7d1616c`): 61 linhas, 0 CR, 0 tabulação, 0 linha só de brancos não vazia, 0 `#` no meio da linha, só U+00F3 fora do ASCII.

**Decisões do `@po` na reabertura:**

- **D-PO4: corrigir com amostras, não desistir do refator.** Medida: três linhas de tabela (diff 12 e 7, nenhum teste novo, nenhuma linha de código do verificador) fecham as 24 divergências; desistir do refator (fechar a B-162 só com as amostras) manteria a escrita dupla que é o objeto da B-162 e W-K7v vivo; "não fazer" deixaria Q1, Q2 e Q10 vivos. O custo é pequeno e medido.
- **D-PO5: três amostras separadas, não uma combinada.** Uma amostra combinada não foi medida; separadas, a mensagem da falha diz qual forma quebrou, como nas linhas já existentes da tabela, e a ablação mostra que cada uma pega um grupo. Ids das linhas = id do mutante que cada uma pega, como K8, K8f, Q1, Q2 e Q10.
- **D-PO6: título do teste `REL-FIX-118 AC2` muda** (o teste ainda não está no `main`; os 32 nomes da base não mudam) e a regra de parada ganha "volta ao `@po`" para troca que morre na base e vive na cabeça (antes ia para a B-186).
- [AUTO-DECISION] Status InReview → Ready, não Draft (razão: pedido do orquestrador; o texto fixado foi revalidado pelo `@po` com medida; o `@dev` só aplica o diff novo).
- [AUTO-DECISION] Trailer do commit: o do lembrete do sistema (`Claude Opus 5.5`), não o das regras comuns (razão: o pedido aceita o do lembrete).

**Não conferido pelo `@po` na reabertura:** sonda de corpus contra o diff da reabertura (o código do verificador é idêntico ao de `6dc38a3`, conferido pelo diff; a equivalência medida antes vale por construção, não foi rodada de novo); sonda aleatória contra R13, R16, R18 e as 20 novas (a não equivalência delas está mostrada pelas próprias amostras: cada uma muda a saída de `analyze` numa amostra do AC2, 1/33); mutantes pela suíte inteira (só arquivo isolado; a suíte rodou sem mutante); trocas fora das 189 (a varredura é sistemática nas famílias citadas, não exaustiva); mutantes estruturais de `keptLines` (por exemplo `at + 1`, `join` com outro separador), que não têm análogo de um lado só na base; CI do PR e Node 22.18.0; `check:predeploy`; CodeRabbit (CLI só no WSL do dono). O gate `docs/qa/gates/REL-FIX-118-*.yml` não foi editado (é do `@qa`); a proposta `linha_b_186` dele fica superada pelo texto acima.

## Segunda reabertura do `@po` (2026-12-15, depois do regate FAIL do `@qa`)

**Motivo.** O regate (iteração 1, cabeça `8dcd4ff`, arquivo de teste igual ao de `948f67d`) achou, fora da lista fechada, duas classes de troca que morrem na base e vivem na cabeça: `TEST-RF118-02` (medium; comentário depois de U+0085, U+000C ou U+000B no meio da linha) e `TEST-RF118-03` (low; `keptLines(...).slice(1)`). Pela regra de parada, volta ao `@po` sem iteração do `@dev`. Em linguagem simples: a função única passou a tratar igual as duas leituras do texto, e algumas trocas que a base só pegava porque as duas leituras divergiam ficaram sem amostra que as pegue; as quatro linhas novas mostram essas formas dentro do item `/web` (ou com `updates:` na primeira linha), onde a troca muda o texto do item.

**Refeito pelo `@po`** em cópias `git archive` próprias (`/tmp/claude-0/s/944647417887/scratchpad/po3-b162/`: `base` = `ddc6099`, `old` = `948f67d`, `new` = `948f67d` com o diff da segunda reabertura, `baseT` = base com o bloco do teste AC2 de `new` apendado, `ab-nel`, `ab-ff`, `ab-vt`, `ab-first` = `new` sem uma das quatro linhas, `suite` = `7b64b22` com o diff), `web/node_modules` por link só nas cópias, Node v22.23.5, arquivo isolado. Script próprio `tools/union.py` (SHA-256 `51b3d8f6...66ec`): laço, cópias e colunas do `@po`; das 459 trocas do `@qa` só os dados (id e texto de cada troca) foram lidos de `qa2-b162/tools/qasweep.py`, `qasweep2.py` e `possel.py`, sem executar os laços dele; 27 trocas próprias. Cada troca aborta se a linha-alvo não casar exatamente uma vez no arquivo e o trecho exatamente uma vez na linha; arquivo mutante com nome próprio, apagado depois (0 sobra, conferido). Texto das amostras aplicado às cópias por `tools/edit.py` (SHA-256 `9db7acbc...41c8`). Saídas: `union-v1.tsv` (todas as colunas, com a U-first candidata do `@qa`, `version: 2` no fim), `union-v2.tsv` (colunas que mudam com a U-first final) e `union-final.tsv` (as duas juntas; SHA-256 `b2184f08...6f49`).

- **Reprodução dos dois achados (coluna `948f67d`):** sem troca, base 0/32, `948f67d` 0/33. T-neltail e as 20 da família N com U+0085, U+000C, U+000B, [U+0085 U+000C U+000B] ou [CR U+2028 U+2029 U+0085 U+000C U+000B]: 1/32 com a troca só em `kept`, 1/32 só em `withoutComments`, 0/32 nas duas, 0/33 em `948f67d` (igual ao `@qa`). P-slice1 e P-not0: 7/32, 7/32, 0/32 na base, 0/33 em `948f67d` (igual ao `@qa`); H-kl-drop-first-kept (a mesma troca, sem análogo) 0/33.
- **Achado a mais na união, em `948f67d`:** P-dedup-adj (filtro de vizinho repetido por `JSON.stringify`, da `possel.tsv` do `@qa`) morre na base (1/32 em `withoutComments` e nos dois) e vive em `948f67d`; o `@qa` não o listou. É equivalente por construção na cabeça (o `at` cresce estritamente; nada sai) e o análogo de mesmo efeito, O-dedup-text (vizinho com o mesmo texto), cai em `948f67d` e na cabeça nova (1/33). Não pede amostra.
- **Trocas próprias (27):** 10 na mesma classe dos achados morriam na base e viviam em `948f67d` (O-alt-nel-h, O-alt-f-h, O-alt-v-h, O-alt-nfv-ws, O-alt-nfv-h, O-grp-nelnb, O-t-lastseg, O-t-at: comentário depois de U+0085, U+000C ou U+000B em outra escrita; O-at0: tirar a linha crua 0; O-yaml-ver: linha que começa com `version:` contando como comentário); 12 vivem na base e na cabeça (B-185); 5 caem nas duas (O-t-firstseg, O-split-nelhash, O-split-nfvhash, O-dedup-text, O-empty-drop).
- **Correção candidata do `@qa` (U-first com `version: 2` no fim), medida:** fecha as 21 de `TEST-RF118-02`, as 3 de `TEST-RF118-03` e 9 das 10 próprias, mas deixa **O-yaml-ver vivo** (0/33; morre na base, 7/32 de um lado). Testemunha de que O-yaml-ver não é equivalente: no texto `updates:`, item `/web`, `groups:` e `- x`, depois `version:` e `  2` na linha seguinte, a troca faz `webItems` ganhar a linha `  2` (sonda em `po3-b162/probe`). Por isso a U-first final põe `version:` depois do item e o valor na linha seguinte; o guardrail já recusa essa forma (linha 7, "nem chave: valor nem item de lista"), e `details` a confere.
- **Com o diff da segunda reabertura (coluna `new`):** das 486 trocas, 205 caem e 281 vivem; **1 morre na base e vive na cabeça, P-dedup-adj (equivalente por construção, acima); 0 não equivalentes.** Entre `948f67d` e a cabeça nova mudam 37 resultados: 34 de vivo para morto (as 21 de `TEST-RF118-02`, P-slice1, P-not0, H-kl-drop-first-kept e as 10 próprias) e 3 que já caíam passam a cair em mais um teste (K7v, Q-split-v e O-split-nelhash, 1/33 para 2/33); nenhuma troca passa de morta para viva.
- **Ablação (cópia sem uma linha, contra a cabeça nova):** sem N-nel voltam a viver as 4 da família N com U+0085 sozinho, O-alt-nel-h e O-grp-nelnb (e O-split-nelhash cai em um teste a menos); sem N-ff, as 4 com U+000C e O-alt-f-h; sem N-vt, as 4 com U+000B e O-alt-v-h (e K7v e Q-split-v caem em um teste a menos); sem U-first, P-slice1, P-not0, H-kl-drop-first-kept, O-yaml-ver e O-at0. As formas com [U+0085 U+000C U+000B] ou com os seis caracteres, T-neltail, O-alt-nfv-ws, O-alt-nfv-h, O-t-lastseg e O-t-at caem com qualquer uma das três N. **Cada uma das quatro linhas é necessária**; nenhuma mata o grupo de outra; em cada cópia de ablação nenhum outro resultado muda.
- **Qual teste pega:** na cabeça nova, as 34 trocas que passam de vivas para mortas falham só no teste `REL-FIX-118 AC2` (coluna "falham(new)" de `union-final.tsv`).
- **Vivas na cabeça e na base (dado da B-185):** 279 das 486: 109 da varredura de 189 do `@po` (inclui a família E), 134 de regex, divisão e `.test` e 4 estruturais do `@qa` (as 247 da `sweep.tsv` que o `@qa` registrou), 20 da família N com CR, U+2028, U+2029 ou U+001C (registradas pelo `@qa`) e 12 próprias. Mais H-kl-filter-map (sem análogo, equivalente por leitura).
- **Base+T nova:** 33/33 (SHA-256 `b4037142...06e6`).
- **Gate local na cópia `suite`:** `lint` 0; `typecheck` 0; `npm test` 2752 (pass 2752, 0 fail, 0 cancelled, 0 skipped, 0 todo), "Piso de cobertura: OK."; `check:migrations` PASS (46). Contagem esperada para o `@dev` e o `@qa`: **segue 2752** em `ddc6099` (base + 1).
- **Invisíveis:** varredura Python (Cf, Zs fora de U+0020, Zl, Zp, U+0085, U+000B, U+000C, CR e outros Cc além de `\n`): 0 no arquivo novo, 0 no diff, 0 nesta story antes do commit.

**Decisões do `@po` na segunda reabertura:**

- **D-PO7: fechar `TEST-RF118-02` e `TEST-RF118-03` com amostras (quatro linhas de tabela), não com justificativa.** Medida: 12 linhas adicionadas e 4 removidas no arquivo (só comentário e tabela), nenhum teste novo, nenhuma linha do verificador; fecham 33 trocas não equivalentes da união. O critério do orquestrador exige 0 divergente na união.
- **D-PO8: U-first com `version:` e o valor na linha seguinte, não `version: 2` (a candidata do `@qa`).** Medida: a candidata deixa O-yaml-ver vivo; a forma final pega `slice(1)`, `i !== 0`, `at > 0` e `version:` tratado como comentário numa linha só. Três linhas N separadas e não uma combinada (`prop1` do `@qa`): a ablação mostra que cada uma pega o seu grupo, e a mensagem da falha diz qual caractere quebrou (D-PO5).
- **D-PO9: o título do teste `REL-FIX-118 AC2` não muda.** O título enumera formas sem afirmar que a lista é completa; o comentário de `analyze` e o cabeçalho do teste enumeram as novas. Assim os 33 nomes de `948f67d` não mudam.
- **D-PO10: critério de parada sobre a união (decisão do orquestrador).** "Nenhuma troca que morre na base vive na cabeça" vale sobre a união das varreduras medidas (486), declarada **não exaustiva** aqui e na linha B-185; troca nova fora da união vira dado da B-185 sem reabertura, salvo severidade medium ou maior com forma plausível de refator real (regra de parada).
- [AUTO-DECISION] Status InReview → Ready, não Draft (razão: pedido do orquestrador; o texto fixado foi medido pelo `@po`; o `@dev` só aplica o diff).
- [AUTO-DECISION] P-dedup-adj não pede amostra (razão: equivalente por construção na cabeça; o análogo de mesmo efeito cai).
- [AUTO-DECISION] Trailer do commit: o do lembrete do sistema (`Claude Opus 5.5`), não o das regras comuns (razão: o pedido o aceita).

**Não conferido pelo `@po` na segunda reabertura:** sonda de corpus contra a cabeça nova (o código do verificador é igual ao de `948f67d`, conferido pelo diff; a equivalência medida antes vale por construção); sonda de corpus contra as 33 trocas fechadas (a não equivalência está mostrada pelas próprias amostras e, para O-yaml-ver, por testemunha); mutantes pela suíte inteira (só arquivo isolado; a suíte rodou sem mutante, na cópia `suite`, não no worktree); trocas fora das 486 (a união não é exaustiva); plausibilidade de cada troca para um refator real; as 18 formas do `.github/dependabot.yml` real do `@qa` (não refeitas; o diff não toca o verificador); CI do PR e Node 22.18.0 do CI; `check:predeploy`; CodeRabbit (CLI só no WSL do dono). O gate `docs/qa/gates/REL-FIX-118-*.yml` não foi editado (é do `@qa`); as linhas `linha_b_162` e `linha_b_185` dele ficam superadas pelas da seção "Linhas do plano".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-162): função `keptLines` e teste novo medidos em protótipo (arquivo 33/33, suíte 2751 para 2752); equivalência por execução (20000 e 40000 textos); tabela de mutantes base, B0, base+teste e B; perda de sete mortes sem o teste novo registrada como divergência; D1 a D4 e perguntas ao dono | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (10/10) — Status: Draft → Ready. Diff fixado (comentários e uma mensagem de asserção corrigidos; SHA-256 final do arquivo `c69dcd46...01dd`), AC1 corrigido, regra de parada fixada, decisões D-PO1 a D-PO3 com medida, linhas B-162 e B-185 fixadas | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementada: diff fixado aplicado com `git apply` (SHA-256 `c69dcd46...01dd`, numstat 39/5); lista fechada de mutantes reproduzida em base, cabeça e Base+T (igual à do `@po`); sonda de equivalência idêntica nas sementes 7 e 424242; gate local verde (2752, "Piso de cobertura: OK."). Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.3.1 | QA Gate CONCERNS (não bloqueante, iteração 0): diff, SHA-256, lista fechada, equivalência (sementes 20261215 e 31337) e gate local (2752) conferidos; TEST-RF118-01 (R6, R13, R16, R18 perdem a morte da base) vira B-186; Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.4.0 | Reaberta pelo `@po` depois do gate (TEST-RF118-01, OBS-RF118-01): medida do `@qa` refeita; varredura de 189 trocas (24 morriam na base e viviam na cabeça); diff da reabertura fixado (linhas R6, B-notab e D-hash no AC2, título e dois comentários; SHA-256 final `59b6d68b...27b0`; 12 e 7 sobre `6dc38a3`); 0 de 189 divergentes com ele; D-PO1, a frase da validação e a de qual asserção pega K7 e K7f corrigidas; regra de parada, AC2, AC4, linhas B-162 e B-185 atualizadas, B-186 não usada. Status: InReview → Ready | Pax (`@po`) |
| 2026-12-15 | 0.5.0 | Diff da reabertura aplicado com `git apply` sobre `6dc38a3` (SHA-256 `59b6d68b...27b0`, blob `d5ee00c1...`, numstat 12/7, 44/5 contra `ddc6099`); vermelho de R6, B-notab e D-hash em `6dc38a3` (0/33); lista fechada mais as 25 trocas medidas em base, Base+T, `6dc38a3` e cabeça (45 trocas, igual a `sweep-3.tsv`; nenhuma morre na base e vive na cabeça); gate local verde (2752, "Piso de cobertura: OK.", migrations PASS 46); 0 invisível. Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.5.1 | Regate do QA (iteração 1): FAIL, NEEDS_WORK, volta ao `@po` sem iteração do `@dev`. Texto exato, lista fechada, as 189 do `@po` (0 divergência), Base+T, equivalência (semente 20261216), 18 formas do `dependabot.yml` real e gate local (2752) conferem; varredura própria de 459 trocas achou TEST-RF118-02 (20 trocas de comentário depois de U+0085, U+000C ou U+000B no meio da linha) e TEST-RF118-03 (`keptLines(...).slice(1)`) que morrem na base e vivem na cabeça; amostras candidatas medidas para o `@po`; B-186 e B-187 não usadas; Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.6.0 | Segunda reabertura pelo `@po` depois do regate FAIL (TEST-RF118-02 e 03): medida refeita com script próprio sobre a união de 486 trocas (459 do `@qa` e 27 do `@po`, não exaustiva); os dois achados reproduzidos; candidata do `@qa` medida (deixa O-yaml-ver vivo); diff da segunda reabertura fixado sobre `948f67d` (linhas N-nel, N-ff, N-vt e U-first no AC2, dois comentários e o da tabela; título do teste sem mudança; SHA-256 final `ccfb7bd7...efff5`; 12 e 4, 52 e 5 contra `ddc6099`); ablação: cada linha necessária; 0 troca não equivalente da união morre na base e vive na cabeça; suíte 2752, lint, typecheck e migrations verdes em cópia; regra de parada sobre a união, com entrada de troca nova na B-185; linhas B-162 e B-185 refixadas; AC2, AC4 e AC6 atualizados. Status: InReview → Ready | Pax (`@po`) |
| 2026-12-15 | 0.7.0 | Diff da segunda reabertura aplicado com `git apply` sobre `948f67d` (commit `d2807f1`; SHA-256 `ccfb7bd7...efff5`, blob `c119e0b1...`, numstat 12/4, 52/5 contra `ddc6099`; 33 nomes de `test(` iguais aos de `948f67d`); vermelho das 33 trocas da segunda reabertura em `948f67d` (0/33); 81 trocas medidas em base, Base+T, `948f67d`, cabeça e quatro cópias de ablação (tabela da regra de parada confere; só P-dedup-adj morre na base e vive na cabeça, equivalente por construção, conferido por leitura e por 200000 textos; cada uma das quatro linhas necessária); Base+T `b4037142...06e6` 0/33; gate local verde (2752, "Piso de cobertura: OK.", migrations PASS 46); 0 invisível. União inteira de 486 não refeita. Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.7.1 | Regate do QA (iteração 2): APPROVED, gate CONCERNS não bloqueante. Texto exato (`ccfb7bd7...efff5`, 52/5, 12/4), Base+T, equivalência (semente 20261217), 18 formas do `dependabot.yml` e gate local (2752) conferem; união inteira de 486 com laço próprio: só P-dedup-adj morre na base e vive na cabeça, equivalente (argumento e 200000 textos); 49 trocas novas fora da união sem divergente; 5 não equivalentes vivas também na base registradas como dado da B-185 (TEST-RF118-04, low); linhas B-162 e B-185 copiadas sem alteração no gate; Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.8.0 | Status: InReview → Done. PR #192 mesclado (`8cc1b12`); CI do PR run `49636208129` (cabeça `d433cc4`), tentativa 1: 11 jobs success e 1 skipped, 2779 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49638235927` (`8cc1b12`), tentativa 1, 11 jobs success e 1 skipped, 2779 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8579896224` success. Total do CI do PR = base do `main` (2778) + 1. Sobra na linha B-185 do plano | Orquestrador |
