# REL-FIX-104 — Guardrail do `dependabot.yml` depois da `REL-FIX-096`: amostras de `kept` para U+0085, U+000B, U+000C, U+00A0 e linha em branco, e a frase de `analyze` que enumera as formas com amostra (só teste)

**Status:** Done (2026-12-15; PR #176, `ae9b8ed`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-145** de `docs/plano-conclusao-2026-12.md:195` (linha que começa com `| B-145 |`): sobras do gate da `REL-FIX-096` (`docs/qa/gates/REL-FIX-096-guardrail-dependabot-amostras-do-codigo-novo-da-082-so-teste.yml`: `TEST-RF96-01`, e K6, K7 e K8 declarados vivos na validação do `@po`). A linha junta dois pedidos: (a) amostras para quatro mutantes de `kept` e (b) o desenho B da B-127 (uma só função). **Corte decidido pelo `@po` (D1 e D2): entra (a) agora; (b) vai para a linha nova B-162.**
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano, palpite; mantida: um teste novo e uma frase de comentário).
**Dependência:** B-127 (`REL-FIX-096`, no `main`: `d7eba56`, ancestral da base desta árvore).
**Árvore do levantamento:** worktree `wt-b145`, branch `local/b145`, base `6860232` (o `main` avançou para `93c9e9f` e, na validação do `@po`, para `d8cdd8e`; `git diff --stat 6860232 d8cdd8e -- web/tests/unit/guardrails/dependabot.test.ts .github` saiu vazio e `6860232` é ancestral de `d8cdd8e`; sem rebase).
**Numeração:** `REL-FIX-104` indicada pelo orquestrador; linhas novas do plano: B-162 (e B-163, não usada).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** O `.github/dependabot.yml` real não é editado: as formas entram como **amostras de texto em memória**. Muda um arquivo: `web/tests/unit/guardrails/dependabot.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do repositório inteiro fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/sm-b145/base`), `web/node_modules` por link só na cópia (a árvore não recebeu link), Node v22.23.5. Cada mutante é uma troca de texto que falha se o trecho "De" não casar exatamente uma vez (`mut.py`, na pasta acima; casou uma vez em todos). Duas profundidades, ditas ao lado do número: **arquivo** (`node --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`, no `web/` da cópia) e **suíte** (`npm test`, da raiz da cópia). Protótipo do teste em `.../sm-b145/proto` (cópia, não na árvore); diff em `.../sm-b145/proto.diff`; protótipo do desenho B em `.../sm-b145/protoB`.

## Problema

### Em linguagem simples

O teste do `dependabot.yml` lê o arquivo como texto e, ao recusar uma linha, diz **o número dela**. Para achar o número, o teste faz duas leituras do mesmo texto: uma que tira as linhas de comentário (`withoutComments`) e outra que guarda o número cru de cada linha que sobrou (`kept`). Hoje as duas escrevem a mesma regra por conta própria: cortar o texto em cada quebra de linha e tratar como comentário a linha que começa com `#`, depois de espaços. Se alguém mexer numa das duas e esquecer a outra, o número da linha recusada sai errado e a suíte continua verde. Medi quatro formas de estragar só a segunda leitura que nenhum teste de hoje percebe: separador de linha raro (U+0085, U+000B, U+000C) na mesma linha de um comentário, comentário depois de um espaço raro (U+00A0, U+000C) e linha em branco antes do item. Nenhuma muda o que o G1 aprova no arquivo real hoje; são redes de proteção contra um refator futuro do próprio guardrail.

### No código (lido na cabeça `6860232`; último commit do arquivo: `e991db7`)

| O quê | Onde (`web/tests/unit/guardrails/dependabot.test.ts`) | Fato |
|---|---|---|
| Texto sem comentários | `withoutComments`, `:58` | `text.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')` |
| `kept` | `updateItems`, `:72` | `text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [at]))`: repete a divisão por `\n` e o regex de `:58` |
| Uso de `kept` | `updateItems`, `:83` | `rawAt: (line: number) => kept[firstLine + line]` |
| Uso do número | `analyze`, `:335-337` | `webSpans[0].rawAt(unrecognizedAt[k])` vira `index`, e `details.push({ number: index + 1, ... })` |
| Comentário de `analyze` | `:322-329` | enumera as formas com amostra que pinam o número (REL-FIX-082 AC1, AC2; REL-FIX-096 AC3) e termina "Forma sem amostra é pendência de linha do plano." |
| Testes da `REL-FIX-096` | `:1541-1604` | três testes (AC1, AC2, AC3); o AC3 tem seis amostras (H1, H3, H4, H2, H2-LS, H2-PS) |

## Estado de hoje, medido

**Base** (cabeça `6860232`, cópia): arquivo **31/31**; suíte **2705 testes, 0 falhas, 0 cancelados, 0 pulados, 0 todo**, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (45). SHA-256 de `dependabot.test.ts` na base: `7beb1bc54d76eec04cb0031b04ecc6b73a4e770219752124460cfe1124bd9e0a` (o mesmo que a `REL-FIX-096`, iteração 1, fixou).

### Cada ponto da linha B-145, reproduzido por execução (arquivo, falhas/total)

| Ponto da linha | Reproduz? | Medido |
|---|---|---|
| "arquivo 31/31" | sim | 31 testes, 0 falhas na base |
| K6: `kept` dividido também por U+0085 | **sim, viva** | 0/31; testemunha `version: 2` + U+0085 + `# z` + `\nupdates:` + item npm `/web` com `- x`: cabeça `[[1, CHAR], [6, '- x', 6 espaços]]`; mutante soma `[7, '- x', regra do nome]` (a linha diz 6 e 7: confere) |
| K7: `kept` dividido também por U+000C e U+000B | **sim, viva** | 0/31; mesma testemunha com U+000C: mutante soma `[7, '- x', regra do nome]`; com U+000B, igual. **Divergência:** cada separador sozinho também vive (K7f 0/31, K7v 0/31); a testemunha de U+000C mata K7 e K7f, não K7v |
| K8: `kept` com só espaço ou tabulação antes do `#` | **sim, viva** | 0/31; `# c` precedido de U+00A0 (ou de U+000C) antes do item `/web`: cabeça `- x` na 7; mutante soma `[6, '- x', regra do nome]` (confere). **Divergência:** `kept` com espaço, tabulação e U+00A0 (K8n) vive com a testemunha U+00A0 (0/32 em protótipo só com as quatro testemunhas da linha); só a de U+000C o mata |
| X5: `kept` que pula linha em branco | **sim, viva** | 0/31; testemunha linha vazia entre `updates:` e o item: cabeça `[[7, '- x', 6 espaços]]`; mutante soma `[null, '- x', regra do nome]` (**NaN**, confere com a linha: `Number.isNaN` dá `true`). **Divergência:** `kept` que pula só linha vazia (X5b) morre com a testemunha da linha; que pula só linha de espaços (X5c) vive (0/32 só com a linha vazia) |
| "Hoje 0 ocorrência; o arquivo real passa" | sim | `REL-FIX-010 AC3 G1` e `REL-FIX-029 AC3, AC5` verdes na base; `fileShapeDetails` e `analyze().details` do arquivo real dão `[]` (asserções existentes, `:1048-1049`) |
| "arquivo de teste difere só em 2 linhas de comentário entre `e2522c6` e `34b4071`" | **não reproduzido** | `git cat-file -t e2522c6` e `34b4071` falham nesta árvore (objetos ausentes); o que se mediu é o arquivo na base `6860232` |
| "(arquivo 31/31) com os três testes da `REL-FIX-096`" | sim | 31 na base, e os três testes `REL-FIX-096 AC1, AC2, AC3` entre eles |

Mutantes extras que o `@sm` mediu (fora da linha), base e com o diff proposto (arquivo): E1 (`kept` dividido também por U+001C) 0/31 e 0/32; E3 (por U+3000) 0/31 e 0/32; E4 (`kept` com `[ \t\f\v\u00a0]*` antes do `#`) 0/31 e 0/32; E5 (`kept` com `/^[ \t\f\v]*#/`), E6 (`kept` com `/^\s*#|^\t*$/`), E7 (`kept` com `/^\s*#|^\s*$/` aplicado a `line.trim()`), E8 (`withoutComments` com `/^\s*#|^\s*$/`) e E9 (`withoutComments` com `/^[ \t]*#/`): 0/31 e 1/32; E2 (`kept` dividido também por U+00A0): já cai na base (1/31, `REL-FIX-072 AC3`).

## Corte (decidido pelo `@po`, D1 e D2)

| | O que | Por quê |
|---|---|---|
| **Entra agora (REL-FIX-104)** | **sete amostras** num teste novo (K6, K7, K7v, K8, K8f, X5, X5s), com `details` inteiro, e a frase de `analyze` que enumera as formas com amostra | cada mutante vivo medido é morto por uma amostra, sem desenho novo; um teste, um arquivo, uma tabela |
| Entra, dentro do mesmo teste | K7v, K8f e X5s, além das quatro testemunhas da linha | sem elas, K7v, K8n e X5c seguem vivos (0/32); cada uma custa uma linha de tabela |
| **Vai para a B-162** | desenho B: `kept` e o texto sem comentários vêm de uma só função | alternativa de desenho (a linha original dá "ou"); medido que **não mata** mutante que as amostras não matem e que K8 e X5 aplicados à função única ficam vivos (0/32); mexe em código de verificador |
| Fica fora e declarado | E1, E3 e E4 (famílias abertas de separador e de espaço antes do `#`) | vivos com e sem o desenho B (0/32 nos dois); fechar exigiria uma amostra por caractere |

Texto da linha nova B-162 na seção "Linhas do plano (proposta)".

## Valor

Fecha o `TEST-RF96-01` e os três mutantes declarados vivos (K6, K7, K8) da `REL-FIX-096` por amostra: um refator do guardrail (trocar a divisão de linhas, mudar o regex de comentário em um só lado) deixa de poder mudar o número da linha sem a suíte notar, para as formas enumeradas. Não muda o que o G1 aprova no arquivo real.

## Comportamento esperado

Nenhuma mudança de comportamento do guardrail nem do produto. `dependabot.test.ts` ganha **um teste** no fim do arquivo (arquivo 31 para 32; suíte **base + 1**) e a frase de `analyze` que enumera as formas com amostra passa de 2 para 3 linhas (acrescenta as formas novas). Nenhuma tabela e nenhuma asserção existente muda.

## Desenho

| | Desenho | Prós | Contras |
|---|---|---|---|
| **A** | **amostras em um teste novo (recomendado)**; não toca em `updateItems` nem em `withoutComments` | mata os dez mutantes medidos (K6, K7, K7f, K7v, K8, K8n, K8f, X5, X5b, X5c); sem código de verificador; arquivo e frase de comentário só | `kept` segue escrito duas vezes (declarado no comentário de `analyze`); E1, E3 e E4 seguem vivos |
| B | `kept` e `withoutComments` derivados de uma só função (`keptLines`) | tira a escrita dupla; K6 e K7 aplicados à função única morrem (1/32, protótipo) | muda código de verificador (`withoutComments`, `updateItems`); K8, K8n, X5 e X5c aplicados à função única ficam vivos (0/32, sem mudar `details`; equivalência não provada); E1, E3 e E4 vivos; o critério "K8 e X5 morrem" da B-145 deixa de valer |

Recomendação do `@sm`: **A** agora, B na B-162 (baixa prioridade). **Custo do A:** falso positivo em edição legítima futura: se alguém ampliar o que `kept` e `withoutComments` aceitam como comentário (por exemplo, `#` depois de U+00A0 passar a ser comentário nos dois), as amostras K8 e K8f reprovam até a tabela ser editada, por escrito. É o comportamento desejado de um guardrail.

### Diff fixado pelo `@po` (texto exato; o `@dev` aplica este diff, sem redigitar)

Arquivo do diff: `/tmp/claude-0/s/944647417887/scratchpad/po-b145/REL-FIX-104.diff` (fora da árvore). `git apply --check` passou na cabeça `db013a0` (blob da base `06a4aad`).

- SHA-256 do diff: `29866e9e5c3226ff673d6669827ee78e7d599e2eb81d8577ce0b65e3813cd836`
- SHA-256 de `web/tests/unit/guardrails/dependabot.test.ts` com o diff: `d8d309acbd3d0aa0084e21a95a5c9d9886b8d2a37f674c91af2eec3d742e4584` (base: `7beb1bc54d76eec04cb0031b04ecc6b73a4e770219752124460cfe1124bd9e0a`)
- Numstat contra a base: **36 e 2**. Arquivo **32/32**; suíte da cópia **2706** (base `6860232`: 2705; ou seja, base + 1), 0 falhas, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (45); 0 caractere invisível literal (Cf, Zs fora de U+0020, CR, Cc fora de `\n`).

Mudanças do `@po` sobre o protótipo do `@sm` (`04860f27...`): título sem "separador de linha" (U+000B, U+000C e U+0085 não são quebra de linha para o `^` multilinha do JS) e sem "linha certa" (troca por "linha 6 ou 7", medido); cabeçalho do teste sem a frase normativa F2 (troca por fato medido: E1 e E3 vivos com a tabela); ajudante `forbidden` removido (entrada escrita por extenso, como nas tabelas da `REL-FIX-082`). Código e amostras iguais.

```diff
diff --git a/web/tests/unit/guardrails/dependabot.test.ts b/web/tests/unit/guardrails/dependabot.test.ts
index 06a4aad..c63f8dc 100644
--- a/web/tests/unit/guardrails/dependabot.test.ts
+++ b/web/tests/unit/guardrails/dependabot.test.ts
@@ -325,8 +325,9 @@ function analyze(text: string) {
   // a divisão por `\n` e o regex de comentário de `withoutComments` (kept e withoutComments não derivam de uma função só).
   // Formas com amostra que pina esse número: comentário de coluna 0 com espaço depois do `#` (REL-FIX-082 AC1, AC2);
   // `#c` sem espaço, `# c` com 2 espaços antes e tabulação antes de `# c`, antes do item /web; CR, U+2028 ou U+2029 no
-  // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3). Forma sem amostra é
-  // pendência de linha do plano.
+  // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3); U+0085, U+000B ou U+000C
+  // antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes
+  // do item /web (REL-FIX-104 AC1). Forma sem amostra é pendência de linha do plano.
   const details = fileShapeDetails(text)
   const sameLine = (seen: string, line: string) => seen.replace(/(?:\\u0020)+$/, '') === line
   const shapeAt = new Map(details.map(({ number, line }) => [number - 1, line]))
@@ -1602,3 +1603,36 @@ test('REL-FIX-096 AC3: comentário #c sem espaço, recuado ou depois de tabulaç
     )
   }
 })
+
+// REL-FIX-104 (B-145): amostras de `details` que pinam `kept` (em `updateItems`) em sete formas fora das tabelas da
+// REL-FIX-082 e da REL-FIX-096: U+0085, U+000C ou U+000B antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0
+// ou de U+000C e linha em branco ou só de espaços, antes do item /web. U+001C ou U+3000 no lugar de U+0085 não têm amostra
+// aqui (E1 e E3 da story REL-FIX-104, medidos vivos com esta tabela).
+test('REL-FIX-104 AC1: U+0085, U+000C ou U+000B antes de # z na linha de version: 2, # c depois de U+00A0 ou U+000C e linha em branco ou só de espaços antes do item /web dão - x na linha 6 ou 7 do texto cru', () => {
+  const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
+  // Sintéticas; U+0085, U+000B, U+000C e U+00A0 só por escape. Nas sete a forma do arquivo recusa - x e a entrada da regra do
+  // nome, na mesma linha, não se repete; com K6 (em K6), K7 (em K7 e K7v), K8 (em K8 e K8f) e X5 (em X5 e X5s), mutantes de
+  // `kept` da story REL-FIX-104, soma-se uma entrada da regra do nome: na linha 7 (K6, K7), na linha 6 (K8) ou com número NaN (X5).
+  const tail = '  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n'
+  const headed = (separator: string) => `version: 2${separator}# z\nupdates:\n${tail}`
+  const before = (lines: string) => `version: 2\nupdates:\n${lines}${tail}`
+  // [caso, texto, details inteiros (número, linha, motivo, na ordem)]. Onde ampliar: mais uma linha nesta tabela.
+  const samples: [string, string, [number, string, string][]][] = [
+    ['K6 (U+0085 e # z na linha de version: 2)', headed('\u0085'), [[1, 'version: 2\\u0085# z', CHAR_REASON], [6, '- x', shapeName]]],
+    ['K7 (U+000C e # z na linha de version: 2)', headed('\u000c'), [[1, 'version: 2\\u000c# z', CHAR_REASON], [6, '- x', shapeName]]],
+    ['K7v (U+000B e # z na linha de version: 2)', headed('\u000b'), [[1, 'version: 2\\u000b# z', CHAR_REASON], [6, '- x', shapeName]]],
+    ['K8 (U+00A0 e # c antes do item /web)', before('\u00a0# c\n'), [[3, '\\u00a0# c', CHAR_REASON], [7, '- x', shapeName]]],
+    ['K8f (U+000C e # c antes do item /web)', before('\u000c# c\n'), [[3, '\\u000c# c', CHAR_REASON], [7, '- x', shapeName]]],
+    ['X5 (linha em branco antes do item /web)', before('\n'), [[7, '- x', shapeName]]],
+    ['X5s (linha só de espaços antes do item /web)', before('  \n'), [[7, '- x', shapeName]]],
+  ]
+  for (const [id, text, details] of samples) {
+    const read = analyze(text)
+    assert.equal(read.webItems.length, 1, `${id}: um item /web (analyze; withoutComments)`)
+    assert.deepEqual(
+      read.details.map(({ number, line, reason }) => [number, line, reason]),
+      details,
+      `${id}: número, linha e motivo de cada entrada de details, na ordem (analyze, kept)`,
+    )
+  }
+})
```

## Mutantes (troca de texto em `web/tests/unit/guardrails/dependabot.test.ts`, casando exatamente uma vez)

Arquivo isolado, falhas/total. "Base" = cópia de `6860232` (31 testes); "Com o diff" = cópia com o diff proposto (32); "Só 4" = protótipo só com as quatro testemunhas da linha (K6, K7, K8, X5; 32 testes). Todos os que caem, caem no teste novo `REL-FIX-104 AC1` (1 falha).

| Id | De | Para | Base | Com o diff | Só 4 |
|---|---|---|---|---|---|
| K6 | `text.split('\n').flatMap((line, at)` | `text.split(/[\n\u0085]/).flatMap((line, at)` | 0/31 viva | 1/32 morta | 1/32 |
| K7 | idem | `text.split(/[\n\f\v]/).flatMap((line, at)` | 0/31 viva | 1/32 morta | 1/32 |
| K7f | idem | `text.split(/[\n\f]/).flatMap((line, at)` | 0/31 viva | 1/32 morta | 1/32 |
| K7v | idem | `text.split(/[\n\v]/).flatMap((line, at)` | 0/31 viva | 1/32 morta | **0/32 viva** |
| K8 | `(/^\s*#/.test(line) ? [] : [at])` | `(/^[ \t]*#/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | 1/32 |
| K8n | idem | `(/^[ \t\u00a0]*#/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | **0/32 viva** |
| K8f | idem | `(/^[ \t\f]*#/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | 1/32 |
| X5 | idem | `(/^\s*#\|^\s*$/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | 1/32 |
| X5b | idem | `(/^\s*#\|^$/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | 1/32 |
| X5c | idem | `(/^\s*#\|^ +$/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | **0/32 viva** |
| E5 | idem | `(/^[ \t\f\v]*#/.test(line) ? [] : [at])` | 0/31 viva | 1/32 morta | 1/32 (medido pelo `@po`) |
| E9 | `filter((line) => !/^\s*#/.test(line))` (em `withoutComments`) | `filter((line) => !/^[ \t]*#/.test(line))` | 0/31 viva | 1/32 morta | 1/32 (medido pelo `@po`) |

**Releitura do `@po`** (cópias próprias em `/tmp/claude-0/s/944647417887/scratchpad/po-b145/`: `base`, `final` com o diff fixado, `four` só com K6, K7, K8 e X5; script `tools/mut.py`; Node v22.23.5): a tabela acima reproduz linha a linha (base 0/31 nos doze; com o diff 1/32 nos doze, a falha no `REL-FIX-104 AC1`; só 4: K7v, K8n e X5c 0/32, os outros 1/32). Também medidos: K5 0/31, 0/32, 0/32; E1 e E3 0/31, 0/32, 0/32; E4 0/31, 0/32, 0/32; E2 1/31 na base (falha `REL-FIX-072 AC3`) e 1/32 com o diff (mesma falha).

(Na coluna "Para", a barra vertical dentro do regex vem escapada pelo Markdown; no arquivo é `|` simples. O "Para" de X5c é `/^\s*#|^ +$/`.) Fora da tabela, declarados: K5 (`kept` com `text.split(/\r?\n/)`): 0/31 e 0/32, **equivalente por leitura** (corta nos mesmos `\n`; só tira um CR do fim do pedaço, o que não muda `/^\s*#/`), não medido sobre todo texto; E1, E3 e E4: vivos (ver "Estado de hoje").

## Critérios de Aceitação

- **AC1 (B-145, K6, K7, K8 e X5).** SHA-256 do arquivo resultante igual a `d8d309acbd3d0aa0084e21a95a5c9d9886b8d2a37f674c91af2eec3d742e4584`. Um teste novo, `REL-FIX-104 AC1`, confere, para as sete amostras da tabela do diff (K6, K7, K7v, K8, K8f, X5, X5s), `webItems` 1 e `details` **inteiro** (número, linha, motivo, na ordem). Os dez mutantes da tabela "Mutantes" (K6, K7, K7f, K7v, K8, K8n, K8f, X5, X5b, X5c) morrem (1/32 cada). Hoje (base): as sete amostras passam e os dez mutantes vivem (0/31).
- **AC2 (comentário de `analyze`).** A frase que enumera as formas com amostra acrescenta as formas novas; sem frase universal. **Texto exato: o do diff fixado** (seção "Diff fixado pelo `@po`"); as frases F1 a F7 estão conferidas na seção "Frases de comentário".
- **AC3 (nada afrouxado).** `git diff` do arquivo só **acrescenta** o teste novo e troca as duas linhas finais do comentário de `analyze` (numstat do diff fixado 36 e 2); os **31 nomes de `test(` da base** seguem iguais e na mesma ordem; nenhum `skip`, `todo` nem `only` novo; nenhuma tabela nem asserção existente removida ou alterada. As contagens só crescem: arquivo 31 para 32; suíte **base + 1** (na base `6860232`: 2705 para 2706; no `main` do momento, o total medido da base mais 1).
- **AC4 (arquivos reais passam sem edição).** `.github/dependabot.yml` sem diff; `REL-FIX-010 AC3 G1` e `REL-FIX-029 AC3, AC5` verdes; `guardrails-sem-import.test.ts` verde (3/3 na cópia do protótipo); `lint`, `typecheck` e `test` verdes da raiz; "Piso de cobertura: OK."; `npm run check:migrations` verde.
- **AC5.** Dados sintéticos, sem PII; U+0085, U+000B, U+000C e U+00A0 **só por escape** no fonte; 0 caractere invisível literal nos arquivos tocados (varredura por Python das categorias Cf e Zs fora do espaço comum, e CR); `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff (`git diff --name-only`: o arquivo de teste e a story).

## Frases de comentário (fixadas pelo `@po`, conferidas por execução)

Cada frase do diff fixado, lida na cópia `final` e conferida em `po-b145` (sonda `tools/probe.py`, que imprime `details` das sete amostras na cabeça e com K6, K7, K8 e X5).

| # | Onde | Frase (como está no diff) | Conferida por |
|---|---|---|---|
| F1 | cabeçalho do teste novo | "REL-FIX-104 (B-145): amostras de `details` que pinam `kept` (em `updateItems`) em sete formas fora das tabelas da REL-FIX-082 e da REL-FIX-096: U+0085, U+000C ou U+000B antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes do item /web." | sete linhas na tabela; "pinam": os dez mutantes de `kept` (e E5) caem no teste novo (1/32); "fora das tabelas": leitura de `REL-FIX-082 AC1, AC2` (`:1413-1490`) e `REL-FIX-096 AC3` (`:1571-1604`) na base, sem essas formas |
| F2 | cabeçalho do teste novo | "U+001C ou U+3000 no lugar de U+0085 não têm amostra aqui (E1 e E3 da story REL-FIX-104, medidos vivos com esta tabela)." | E1 0/32 e E3 0/32 com o diff (`tools/mut.py`) |
| F3 | dentro do teste | "Sintéticas; U+0085, U+000B, U+000C e U+00A0 só por escape." | varredura Python do arquivo: 0 literal |
| F4 | dentro do teste | "Nas sete a forma do arquivo recusa - x e a entrada da regra do nome, na mesma linha, não se repete;" | sonda na cabeça: em cada amostra uma entrada `- x` com o motivo "(6 espaços, nome sozinho antes dos dois-pontos)" e nenhuma com "(regra do nome, REL-FIX-017)"; que a regra do nome recusa `- x` nas sete: com o mutante da F5 ela aparece |
| F5 | dentro do teste | "com K6 (em K6), K7 (em K7 e K7v), K8 (em K8 e K8f) e X5 (em X5 e X5s), mutantes de `kept` da story REL-FIX-104, soma-se uma entrada da regra do nome: na linha 7 (K6, K7), na linha 6 (K8) ou com número NaN (X5)." | sonda: K6 soma `[7, '- x', regra do nome]` em K6; K7 soma na 7 em K7 e K7v; K8 soma na 6 em K8 e K8f; X5 soma `NaN` (`Number.isNaN`) em X5 e X5s; nas outras amostras cada um deles deixa `details` igual à cabeça |
| F6 | `analyze` (as duas últimas linhas viram três) | "...(REL-FIX-096 AC3); U+0085, U+000B ou U+000C antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes do item /web (REL-FIX-104 AC1). Forma sem amostra é pendência de linha do plano." | as sete amostras do teste novo; o texto antigo das duas linhas segue por inteiro dentro das três; a última frase é regra do projeto já existente (não é fato medido) e não foi mudada |
| F7 | título do teste | "REL-FIX-104 AC1: U+0085, U+000C ou U+000B antes de # z na linha de version: 2, # c depois de U+00A0 ou U+000C e linha em branco ou só de espaços antes do item /web dão - x na linha 6 ou 7 do texto cru" | sonda: `- x` na 6 em K6, K7, K7v e na 7 em K8, K8f, X5, X5s |

A frase antiga de `analyze` **não é falsa hoje** (base): as formas que ela enumera têm amostra (lidas em `REL-FIX-082 AC1, AC2` e `REL-FIX-096 AC3`), e a suíte da base passa (2705/2705). Com o teste novo sem a edição, ela ficaria incompleta (enumeração sem as sete formas), não falsa. Palavras "todo", "sempre" e "nenhum" não aparecem nas linhas acrescentadas (o "nenhuma" da tabela acima é da sonda, não do diff).

## Regra de parada para o gate do `@qa` (fixada pelo `@po`)

**O `@qa` confere** (em cópia `git archive` da cabeça do `@dev`, `web/node_modules` por link só na cópia): (a) SHA-256 do arquivo `d8d309ac...4584` e numstat 36 e 2; (b) arquivo 32/32 e suíte base + 1 com "Piso de cobertura: OK."; (c) os dez mutantes da tabela "Mutantes" (K6, K7, K7f, K7v, K8, K8n, K8f, X5, X5b, X5c) 0/31 na base e 1/32 com o diff, no teste novo; (d) E1 e E3 0/32 com o diff (a F2 depende disso); (e) as frases F1 a F7 pela sonda; (f) `git diff --name-only` contra a base: o arquivo de teste e a story; 0 invisível literal; `lint`, `typecheck`, `check:migrations` verdes.

**Devolve ao `@dev`** só por: (1) frase do diff falsa por execução; (2) regressão (teste existente que passava e falha, ou mudança de veredito no arquivo real); (3) teste afrouxado (asserção, tabela ou `test(` existente removido ou enfraquecido); (4) arquivo com SHA-256 diferente do fixado; (5) mutante de (c) vivo, ou E1/E3 morto (frase F2 falsa).

**Vira linha nova do plano, sem iteração:** cobertura que falta sem frase falsa (E4, outra forma de separador ou de espaço sem amostra, outro mutante vivo fora da tabela), estilo, mensagem de asserção, achado informativo. O `@qa` escreve o texto da linha no gate.

**Máximo de 2 iterações do `@dev`**; na terceira devolução, o `@qa` escala ao orquestrador. Se o SHA diferir só por rebase do orquestrador (outra story mexeu no arquivo), o `@qa` confere o hunk do diff e não o SHA, e registra no gate.

## Decisões do `@po` (D1 a D7)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Sete amostras** (K6, K7, K7v, K8, K8f, X5, X5s) | medido: com só as quatro da linha, K7v, K8n e X5c ficam 0/32; com as sete, os dez caem (1/32). Custo: três linhas de tabela |
| D2 | **Desenho B vai para a B-162, baixa prioridade** (aberta) | medido pelo `@po` (cópia `designB`, `keptLines` com o índice, escapes no fonte): K6 e K7 aplicados à função única 1/32; K8, K8n, X5, X5c, E1, E3, E4 0/32. O ganho é só tirar a escrita dupla; não mata mutante que as amostras não matem. Fica como linha (não descartada) porque a B-145 pedia a função única como critério e a validação da `REL-FIX-096` já a adiou uma vez: descartar em silêncio apagaria o rastro |
| D3 | **Editar as duas linhas de comentário de `analyze`** (viram três) | a frase "nenhuma tabela nem asserção existente editada" da B-145 protege tabelas e asserções; comentário não é nenhum dos dois, e a própria B-145 pede que o comentário de `analyze` diga de onde vem `kept`. O texto antigo segue por inteiro; a frase antiga não é falsa hoje (ver "Frases") |
| D4 | **Um teste** com tabela de sete (suíte base + 1) | mesma estrutura do `REL-FIX-096 AC3`; o id da amostra aponta o mutante |
| D5 | **Manter os rótulos** K6, K7, K8 e X5 no comentário, "da story REL-FIX-104" | padrão da `REL-FIX-096` (Q18, K1, K2); a story guarda De/Para de cada um |
| D6 | **Mensagens de asserção do protótipo** | seguem o estilo do arquivo e dizem id, campo e origem (`analyze`, `kept`) |
| D7 | **Total como "base + 1"** | o `main` está em `d8cdd8e` e o total muda a cada merge; medido aqui: base `6860232` 2705, com o diff 2706 |

## Tarefas (ordem TDD)

- [x] `@po` fixa o diff, as frases F1 a F7 e o SHA-256 do arquivo resultante (D1 a D7).
- [x] `@dev` mede o vermelho: em cópia `git archive` da base, aplica cada mutante da tabela e confirma 0/31 (viva) nos dez.
- [x] `@dev` aplica o diff exato (`git apply` do arquivo da seção "Diff fixado", sem redigitar); confere SHA-256 `d8d309ac...4584`, numstat 36 e 2, 32/32 no arquivo.
- [x] `@dev` mede o verde: os dez mutantes caem (1/32 cada, no teste novo).
- [x] `@dev` roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; registra a contagem da suíte (base + 1).
- [x] `@dev` varre o arquivo por caracteres invisíveis literais (Cf, Zs fora do espaço comum, CR): 0.

## Riscos

- Se outra story mexer em `dependabot.test.ts` antes do merge, rebase do orquestrador; hoje o `main` (`93c9e9f`) não toca o arquivo (conferido por `git diff --stat`).
- Falso positivo em edição legítima futura (custo do desenho A): ver "Desenho".
- Fixtures com U+0085, U+000B, U+000C e U+00A0: um editor ou formatador que normalize o escape para o caractere literal quebra a regra de invisíveis (AC5); a varredura do `@dev` pega.

## Fora de escopo

- Derivar `kept` e `withoutComments` de uma só função (desenho B): B-162.
- E1, E3, E4 e outras formas de separador ou espaço sem amostra.
- Mexer no `dependabot.yml` real, em `web/src` ou em qualquer outro guardrail.
- Os achados informativos do gate da `REL-FIX-096`.

## Não conferido (registro do `@sm`)

- CI do PR; Node 22.18.0 do CI (aqui v22.23.5); `check:predeploy`; CodeRabbit (CLI só no WSL do dono).
- O total da suíte na ponta do `main` (`93c9e9f`): medi a base `6860232` (2705) e o protótipo (2706); o `main` avançou e o total dele não foi medido. O AC usa "base + 1".
- Os objetos `e2522c6` e `34b4071` (citados na linha do plano) não existem nesta árvore; a afirmação "o arquivo difere só em 2 linhas de comentário" não foi reproduzida. O arquivo da base tem o SHA-256 fixado pela `REL-FIX-096`, iteração 1.
- Mutantes medidos por arquivo isolado, não pela suíte inteira (a suíte foi rodada na base e no protótipo, sem mutante).
- Equivalência de K5 e de K8, K8n, X5, X5c sob o desenho B: só por leitura e por 0/32; não provada.
- A cabeça `93c9e9f` não foi medida; o `main` pode ter outros guardrails que toquem `dependabot.yml` (`git diff --stat` do arquivo de teste e de `.github` saiu vazio).
- O protótipo mede o texto em memória; não prova nada sobre o Dependabot real.

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a um ponto da linha B-145 ou ao `TEST-RF96-01`.

## File List prevista

- `web/tests/unit/guardrails/dependabot.test.ts` (um teste novo no fim; duas linhas do comentário de `analyze` viram três)
- `docs/stories/REL-FIX-104.guardrail-dependabot-amostras-de-kept-separadores-de-linha-espaco-antes-do-comentario-e-linha-em-branco-so-teste.md` (esta story)

## Divergências da linha B-145 do plano (para o orquestrador; o `@sm` não edita o plano)

1. Os objetos `e2522c6` e `34b4071` da linha não existem nesta árvore: medido em `6860232`. Os quatro mutantes reproduzem vivos e as testemunhas dão os números da linha (K6: 6 e 7; K8: 7 e 6; X5: 7 e NaN).
2. K7 da linha é "U+000C e U+000B" juntos; cada um sozinho também vive, e a testemunha de U+000C não mata o mutante só de U+000B (K7v).
3. K8: a linha dá U+00A0 "ou" U+000C como alternativas da testemunha; são **necessárias as duas**: com só U+00A0, o mutante com espaço, tabulação e U+00A0 (K8n) vive.
4. X5: a testemunha da linha (linha em branco) não mata o mutante de linha só de espaços (X5c).
5. A linha pede "uma só função" e que "K6, K7, K8 e X5 morrem". Medido em protótipo: com uma só função, K8 e X5 aplicados a ela ficam vivos (0/32); os dois pedidos não valem juntos. A story entrega as amostras (morrem) e move o desenho para a B-162.
6. A linha diz "nenhuma tabela nem asserção existente editada"; a story edita 2 linhas de **comentário** de `analyze` (F6), nenhuma asserção. Aceito pelo `@po` (D3).
8. (`@po`) O protótipo do desenho B do `@sm` (`sm-b145/protoB`, linha 1625) tem U+00A0 **literal** na amostra K8; o protótipo A não tem. Sem efeito na entrega (o desenho B não entra); a medição do desenho B foi refeita pelo `@po` com escape.
9. (`@po`) O título do protótipo chamava U+000B, U+000C e U+0085 de "separador de linha"; para o `^` multilinha do JS não são. O título fixado enumera os caracteres.
7. A estimativa de 0,1 d (palpite) fica.

## Linhas do plano (fixadas pelo `@po`; uma linha física cada, 7 barras; o orquestrador cola, o `@po` não edita o plano)

**B-145** (substitui a linha atual depois do merge; marcadores `{PR}`, `{merge}`, `{CI}`):

```text
| B-145 | **Concluída** (story `REL-FIX-104` Done; PR {PR}, merge `{merge}`; CI do PR {CI}). Guardrail do `dependabot.yml` depois da `REL-FIX-096` (B-127), só teste: `kept` (em `updateItems`) escreve de novo a divisão por `\n` e o regex de comentário de `withoutComments`, e quatro mutantes de `kept` do gate da `REL-FIX-096` não tinham amostra. Medido em cópias `git archive` de `6860232` (os objetos `e2522c6` e `34b4071` da linha original não existem no repositório; arquivo 31/31): vivos (0/31) `kept` dividido também por U+0085 (K6), por U+000C e U+000B (K7) ou por um deles (K7f, K7v), `kept` com só espaço ou tabulação antes do `#` (K8), com espaço, tabulação e U+00A0 (K8n) ou com espaço, tabulação e U+000C (K8f), e `kept` que pula linha em branco (X5, TEST-RF96-01), só linha vazia (X5b) ou só linha de espaços (X5c). Entregue (desenho A): teste novo `REL-FIX-104 AC1` no fim de `web/tests/unit/guardrails/dependabot.test.ts` com sete amostras de `details` inteiro (K6, K7, K7v, K8, K8f, X5, X5s) e as duas últimas linhas do comentário de `analyze` reescritas em três (texto antigo mantido; D3 do `@po`); os dez mutantes caem (1/32, no teste novo); com só as quatro testemunhas da linha original, K7v, K8n e X5c ficavam 0/32. Seguem vivos e declarados E1 (`kept` dividido também por U+001C), E3 (por U+3000) e E4 (`kept` que aceita antes do `#` só espaço, tabulação, U+000B, U+000C e U+00A0). Desenho B (uma só função) não entrou: B-162. Arquivo 31 para 32; suíte base + 1. Hoje 0 ocorrência; o arquivo real passa | `@sm` `@po` `@dev` `@qa` | B-127 | 0,1 d (palpite, não medido) | sete amostras de `details` inteiro no teste novo; K6, K7, K7f, K7v, K8, K8n, K8f, X5, X5b e X5c caem; as amostras da `REL-FIX-096` e da `REL-FIX-082` seguem verdes sem edição; fora do teste novo, só duas linhas de comentário de `analyze` mudam; tabelas e asserções existentes sem edição; lint, typecheck e test verdes |
```

**B-162** (linha nova; decisão D2):

```text
| B-162 | Guardrail do `dependabot.yml` depois da `REL-FIX-104` (B-145), só teste, desenho B da B-127 adiado de novo pelo `@po` (D2 da `REL-FIX-104`): `kept` (em `updateItems`) escreve de novo a divisão por `\n` e o regex de comentário de `withoutComments` em vez de derivar de uma só função. Medido pelo `@po` em cópia de `6860232` com o diff da `REL-FIX-104` e uma função `keptLines` (linha e índice cru) lida por `withoutComments` e por `kept`: arquivo 32/32; K6 e K7 aplicados a ela caem (1/32); K8, K8n, X5, X5c, E1, E3 e E4 aplicados a ela ficam 0/32. O ganho medido é só tirar a escrita dupla (já declarada no comentário de `analyze`); a função única não mata mutante que as amostras da `REL-FIX-104` deixem vivo. Hoje 0 ocorrência; o arquivo real passa. Baixa prioridade; reavaliar quando uma story mexer em `updateItems` ou em `withoutComments` | `@sm` `@po` `@dev` `@qa` | B-145 | 0,1 d (palpite, não medido) | uma função entrega o texto sem comentários e o índice cru de cada linha mantida, e `updateItems` lê só ela; as amostras da `REL-FIX-104`, da `REL-FIX-096` e da `REL-FIX-082` seguem verdes sem edição; K6 e K7 aplicados à função caem; o comentário de `analyze` diz de onde vem o índice sem afirmar mais do que o código faz; tabelas e asserções existentes sem edição; lint, typecheck e test verdes |
```

B-163 não foi usada.

## Validação do `@po` (`validate-next-story`, 10 pontos)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Template completo | PASS | Status, Problema (linguagem simples), AC, Tarefas, File List, Change Log |
| 2 | Arquivos e caminhos | PASS | um arquivo de teste; `git apply --check` do diff passou em `db013a0` |
| 3 | UI | N/A | sem tela |
| 4 | AC testáveis | PASS | AC1 com SHA, mutantes e números medidos; AC3 com numstat e lista de `test(` (31 iguais, 1 novo no fim) |
| 5 | Instruções de teste | PASS | arquivo isolado e suíte, cópia `git archive`, regra de parada |
| 6 | Segurança e LGPD | PASS | amostras sintéticas, sem PII; sem `web/src`, `.github/`, `supabase/` |
| 7 | Sequência das tarefas | PASS | vermelho (mutantes vivos na base), diff, verde, gate |
| 8 | CodeRabbit | PARTIAL | `coderabbit_integration.enabled: true`, sem seção na story; CLI só no WSL do dono; não bloqueia (só teste) |
| 9 | Anti-alucinação | PASS depois da correção | rascunho trazia "separador de linha" (falso para U+000B, U+000C, U+0085 no `^` do JS), "linha certa" (vago) e F2 normativa; corrigidos no diff fixado; números do `@sm` reproduzidos pelo `@po` |
| 10 | Prontidão do `@dev` | PASS | diff exato com SHA; nada a decidir |

**Veredito: GO (9/10).** Status Draft → Ready.

**Não conferido pelo `@po`:** CI do PR; Node 22.18.0 do CI (aqui v22.23.5); `check:predeploy`; CodeRabbit; o total da suíte na ponta do `main` (`d8cdd8e`), não medido (por isso "base + 1"); os mutantes medidos por arquivo isolado, não pela suíte; E5 a E8 da lista do `@sm` (só E5 e E9 remedidos); equivalência de K5 (só leitura: 0/31 e 0/32); que as formas da frase antiga de `analyze` sejam pinadas por mutante (só lido que têm amostra); a afirmação da linha original sobre `e2522c6` e `34b4071` ("difere só em 2 linhas de comentário"): não reproduzido, objetos ausentes também no checkout principal.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem (B-145, TEST-RF96-01), dependência (B-127 no `main`) e valor claros |
| 2. Guia técnico | PASS | arquivo, linhas, funções, diff do protótipo e mutantes com De/Para |
| 3. Referências | PASS | plano `:195`, gate da `REL-FIX-096`, story `REL-FIX-096`; linhas conferidas na cabeça `6860232` |
| 4. Auto-contenção | PARTIAL | texto das frases e do diff a fixar pelo `@po` (D1 a D7) |
| 5. Testabilidade | PASS | cada AC com mutante e número medido (31 para 32; 2705 para 2706; numstat 36 e 2) |

Resultado: **READY para o `@po`**, condicionado às decisões D1 a D7. Hash e contagens só de saída de comando desta sessão.

## Dev Agent Record (`@dev`, Dex)

**Onde:** worktree `wt-b145`, branch `local/b145`, cabeça inicial `ede0739` (árvore limpa). Cópias `git archive` fora da árvore em `/tmp/claude-0/s/944647417887/scratchpad/dev-b145/` (`base`: cabeça `ede0739`; `final`: a mesma cabeça com o arquivo de teste do diff), `web/node_modules` por link só nas cópias; a árvore não recebeu link. Node v22.23.5. Script de mutantes: `dev-b145/tools/mut.py` (troca exata, aborta se o "De" não casar uma vez; casou uma vez em todos).

| Verificação | Resultado medido |
|---|---|
| Vermelho (base, arquivo) | K6, K7, K7f, K7v, K8, K8n, K8f, X5, X5b, X5c: 0/31 cada (vivos); E1 0/31, E3 0/31 |
| Diff | SHA-256 `29866e9e5c3226ff673d6669827ee78e7d599e2eb81d8577ce0b65e3813cd836`; `git apply --check` e `git apply` sem erro |
| Arquivo resultante | SHA-256 `d8d309acbd3d0aa0084e21a95a5c9d9886b8d2a37f674c91af2eec3d742e4584`; numstat 36 e 2; 32/32 |
| Verde (com o diff, arquivo) | os dez mutantes: 1/32 cada, a falha no `REL-FIX-104 AC1`; E1 0/32 e E3 0/32 (vivos, como declara a F2) |
| Nomes de `test(` | os 31 da base iguais e na mesma ordem; o 32º é o novo, no fim; nenhum `skip`, `todo` nem `only` acrescentado |
| Suíte (`npm test` da raiz da cópia) | base 2705; com o diff 2706 (base + 1); 0 falhas, 0 cancelados, 0 pulados, 0 todo; "Piso de cobertura: OK." |
| `lint`, `typecheck`, `check:migrations` (cópia `final`) | exit 0, exit 0, PASS (45) |
| Invisíveis (Cf, Zs fora de U+0020, CR) | 0 literal no arquivo de teste e na story |

**File List**

- `web/tests/unit/guardrails/dependabot.test.ts` (diff fixado aplicado: um teste novo no fim; duas linhas do comentário de `analyze` viram três)
- `docs/stories/REL-FIX-104.guardrail-dependabot-amostras-de-kept-separadores-de-linha-espaco-antes-do-comentario-e-linha-em-branco-so-teste.md` (Status, tarefas, este registro, Change Log)

**Decisões do `@dev`:** nenhuma de escopo; diff aplicado sem redigitar (IDS: REUSE do diff fixado pelo `@po`).

**Não conferido pelo `@dev`:** CI do PR; Node 22.18.0 do CI; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); total da suíte na ponta do `main` (medida só a base desta árvore); sonda das frases F1 a F7 (conferidas pelo `@po`; aqui só os mutantes, E1 e E3).

## QA Results

**Gate:** CONCERNS, não bloqueante, sem devolução ao `@dev` (iteração 0). Arquivo do gate: `docs/qa/gates/REL-FIX-104-guardrail-dependabot-amostras-de-kept-separadores-de-linha-espaco-antes-do-comentario-e-linha-em-branco-so-teste.yml`. Revisor: Quinn (`@qa`), 2026-12-15. Cabeça `d7c8c26`, base `6860232`. Cópias `git archive` próprias em `/tmp/claude-0/s/944647417887/scratchpad/qa-b145/` (Node v22.23.5); nenhum número do `@dev` ou do `@po` reaproveitado.

| Regra de parada do `@po` | Medido pelo `@qa` |
|---|---|
| (a) SHA-256 e numstat | `d8d309ac...4584` igual ao fixado; numstat 36 e 2 |
| (b) arquivo e suíte | arquivo 31/31 na base e 32/32 na cabeça; `npm test` 2705 na base `6860232`, 2706 no worktree; `main` `39f2df0` 2714 e, com o arquivo, 2715 (base + 1); 0 falhas, "Piso de cobertura: OK." em todos; nenhum 137 |
| (c) os dez mutantes | K6, K7, K7f, K7v, K8, K8n, K8f, X5, X5b, X5c: 0/31 na base, 1/32 na cabeça, a falha em `REL-FIX-104 AC1` |
| (d) E1 e E3 | 0/31 e 0/32: vivos, a F2 é verdadeira |
| (e) F1 a F7 | verdadeiras por sonda (details das sete amostras na cabeça e com K6, K7, K8 e X5) e por leitura das tabelas da 082 e da 096 |
| (f) escopo e gate local | `git diff --name-only`: o arquivo de teste e a story; 0 invisível literal; `lint` 0, `typecheck` 0, `check:migrations` PASS (45) |

**Nada afrouxou:** 31 nomes de `test(` iguais e na ordem, um novo no fim; sem `skip`, `todo`, `only`; nenhuma tabela nem asserção tocada. As duas linhas removidas: o comentário novo, com o trecho acrescentado trocado de volta por ponto, é igual ao antigo (o ponto depois de "(REL-FIX-096 AC3)" virou ponto e vírgula; OBS-RF104-01, informativo).

**Mutantes do `@qa` fora da tabela:** mortos no teste novo Q8 (E9), Q9 (E8), Q11, Q12, Q13; Q7 (`rawAt` sem `kept`) morto também por testes antigos; Q6 (K5) equivalente. **Vivos e não equivalentes** (0/32, testemunha medida): Q10 (`withoutComments` dividido também por U+0085), Q1 (`kept` pula linha de um espaço), Q2 (`kept` pula linha só de tabulação): TEST-RF104-01, low, acréscimo na B-162. Da família declarada de E1, E3 e E4: E4, Q3 (U+001D e U+001E), Q4 (U+FEFF antes do `#`), Q5 (U+3000 antes do `#`) vivos.

**Não conferido:** CI do PR e Node 22.18.0; mutantes pela suíte inteira (só arquivo isolado); `tsc` e `eslint` nos mutantes; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); objetos `e2522c6` e `34b4071`.

**Condição:** COND-RF104-01 (PR, CI verde com base do `main` + 1). Linhas do plano: `closure_proposals.linha_b_145` e `linha_b_162` no gate.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-145): corte (amostras agora, desenho B na B-162), quatro mutantes da linha reproduzidos vivos (0/31) mais seis irmãos, sete amostras que matam os dez (1/32), frases, regra de parada e decisões abertas | River (`@sm`) |
| 2026-12-15 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. D1 a D7 decididas; diff fixado (SHA-256 do arquivo `d8d309ac...4584`, do diff `29866e9e...d836`); F1 a F7 e tabela de mutantes reproduzidas por execução; título e cabeçalho do teste reescritos; regra de parada fixada; B-162 aberta | Pax (`@po`) |
| 2026-12-15 | 0.3 | Status: Ready → InProgress → InReview. Diff fixado aplicado (SHA do arquivo `d8d309ac...4584`, numstat 36 e 2); dez mutantes 0/31 na base e 1/32 com o diff; E1 e E3 vivos (0/32); arquivo 32/32; suíte 2705 → 2706, "Piso de cobertura: OK."; lint, typecheck e check:migrations verdes | Dex (`@dev`) |
| 2026-12-15 | 0.4 | QA gate CONCERNS (não bloqueante, sem devolução): regra de parada sem acionamento; dez mutantes mortos, E1 e E3 vivos; 2714 → 2715 no `main` `39f2df0`; TEST-RF104-01 (Q1, Q2, Q10 vivos) como acréscimo na B-162 | Quinn (`@qa`) |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #176 mesclado (`ae9b8ed`); CI do PR run `49543089919` (cabeça `f6d47cc`), tentativa 1: 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49545402845` (`ae9b8ed`), tentativa 1, 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8567841745` success. Total do CI do PR = base do `main` (2717) + 1. Sobra do gate na linha B-162 do plano | Orquestrador |
