# REL-FIX-096 — Guardrail do `dependabot.yml` depois da `REL-FIX-082`: amostras para o código novo (texto sem `updates:`, duas linhas distintas na junção, comentário `#c` sem espaço e CR antes de comentário) e o comentário de `analyze` que diz de onde vem `kept` (só teste)

**Status:** Done
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-127** de `docs/plano-conclusao-2026-12.md:177` (linha que começa com `| B-127 |`): achados `TEST-RF82-01`, `TEST-RF82-02` e `TEST-RF82-03` (todos low, cobertura; `docs/qa/gates/REL-FIX-082-guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.yml`, `issues:` em `:219`, `:232` e `:244`). Decisão do `@po` pós-gate da `REL-FIX-082`: a B-120 mescla como está e as três pendências vão para a B-127.
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; mantida: três testes pequenos, medidos, e um trecho de comentário). Baixa prioridade.
**Dependência:** B-120 (`REL-FIX-082`, no `main`: `7db5ecb`, ancestral da base desta árvore por `git merge-base --is-ancestor`).
**Árvore do levantamento:** worktree `wt-b127`, branch `local/b127`, base `a7d9ba8` (já contém a B-123, ainda não mesclada; a B-123 mexe em `ci-workflows.test.ts`, não neste arquivo).
**Numeração:** `REL-FIX-096` indicada pelo orquestrador (a `095` está reservada à D-09).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** O `.github/dependabot.yml` real não é editado: as formas entram como **amostras de texto em memória**. Muda um arquivo: `web/tests/unit/guardrails/dependabot.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do repositório inteiro fora da árvore (`.../scratchpad/sm-b127/base`), `web/node_modules` por link só na cópia (a árvore não recebeu link), Node v22.23.5. Cada mutante é uma troca de texto que falha se o trecho "De" não casar exatamente uma vez (casou uma vez nos cinco). Duas profundidades, ditas ao lado do número: **arquivo** (`node --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`) e **suíte** (`npm test` do `web/`). Evidências: `.../scratchpad/sm-b127/` (`mut.py`, `proto.ts`, `base-npmtest.log`, `probe-npmtest.log`).

## Problema

### Em linguagem simples

O teste do `dependabot.yml` lê o arquivo como texto e, quando recusa uma linha do grupo, diz **o número da linha**. A `REL-FIX-082` trocou a busca por texto por uma leitura por posição (`updateItems` entrega, para cada item, a linha crua; `groupsOf` entrega a posição de cada linha recusada). O `@qa` achou três pontos do código novo em que dá para estragar a leitura sem que nenhum teste note: um ramo sem amostra, um par que ninguém confere e uma lista de linhas sem comentário que é escrita duas vezes. Nenhum dos três muda o que o G1 aprova no arquivo real hoje; são redes de proteção contra um refator futuro do próprio guardrail.

### No código (lido na cabeça `a7d9ba8`; último commit do arquivo: `06e79ae`)

| O quê | Onde (`web/tests/unit/guardrails/dependabot.test.ts`) | Fato |
|---|---|---|
| Ramo para texto sem `updates:` | `updateItems`, `:74` | `if (tops.length === 0) return []` |
| `kept` | `updateItems`, `:72` | `text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [at]))`; `withoutComments` (`:58`) repete a divisão por `\n` e o regex `/^\s*#/` em vez de derivar de uma função só |
| Posição de cada linha recusada | `groupsOf`, `:125` | `unrecognizedAt.push(start + 1 + offset)`, na ordem de `unrecognized` |
| Par k-ésima linha e k-ésima posição | `analyze`, `:329-330` (laço em `:329`, leitura em `:330`) | `for (const [k, line] of nameLines.map(shown).entries())` e `webSpans[0].rawAt(unrecognizedAt[k])` |
| Comentário de `analyze` | `:322-324` | "uma só divisão de linhas, sem busca por texto" |
| Tabela da junção (REL-FIX-082 AC1, AC2) | `:1408-1484` | 8 amostras (CR2, LS2, PS2, CR1, CR3, C0, C4, N2); nenhuma tem duas entradas distintas da regra do nome, nenhuma tem `#c` sem espaço, nenhuma combina CR com comentário logo acima da linha recusada |

### Estado de hoje, medido (cada pendência reproduz)

**Base** (cabeça `a7d9ba8`, cópia): arquivo **28/28**; suíte **2673 testes, 0 falhas**, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0.

**Os cinco mutantes da linha B-127 vivem hoje** (arquivo 28 testes, 0 falhas em cada; troca de texto sobre o arquivo de teste):

| Id | Achado | De | Para | Arquivo (base) |
|---|---|---|---|---|
| Q3 | TEST-RF82-01 | `  if (tops.length === 0) return []\n` | (nada) | **viva**, 0/28 |
| Q8 | TEST-RF82-02 | `unrecognizedAt.push(start + 1 + offset)` | `unrecognizedAt.unshift(start + 1 + offset)` | **viva**, 0/28 |
| Q9 | TEST-RF82-02 | `webSpans[0].rawAt(unrecognizedAt[k])` | `webSpans[0].rawAt(unrecognizedAt[nameLines.length - 1 - k])` | **viva**, 0/28 |
| Q18 | TEST-RF82-03 | `(/^\s*#/.test(line) ? [] : [at])` (em `kept`) | `(/^\s*# /.test(line) ? [] : [at])` | **viva**, 0/28 |
| Q22 | TEST-RF82-03 | `text.split('\n').flatMap((line, at)` (em `kept`) | `text.split(/[\n\r]/).flatMap((line, at)` | **viva**, 0/28 |

As testemunhas, na cabeça atual (`analyze`; `details` medido por script; escapes `\r` e `\n` nas amostras):

| Amostra | Texto | Leitura de hoje |
|---|---|---|
| vazio | `''` | `webItems` 0, `details` `[]` (sem exceção); `# a\n# b\n`, `# a` e `# a\n  # b\n` e `version: 2\n` dão o mesmo |
| junção, duas linhas | `version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n    ignore: a\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n      - y\n      dev:\n        patterns: ["*"]\n` | entradas da regra do nome: `- x` na **10** e `- y` na **11** |
| H1 | `version: 2\nupdates:\n#c\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n` | `- x` na **7** |
| H2 | `version: 2\nupdates:\n  - package-ecosystem: docker\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n# c\n      - x\n` | `- x` na **7** |

(O número 10 e 11 da junção coincide com o que a linha do plano diz. A amostra do gate, "CR2 com `- x` e `- y`", não vem escrita no gate; esta é construída pelo `@sm`, ver "Não conferido".)

**Com a proposta (três testes novos)**, em cópia: arquivo **31/31**; suíte **2676 testes, 0 falhas** (base 2673, **+3**), "Piso de cobertura: OK."; `lint` 0; `typecheck` 0. Os cinco mutantes, nesta ordem, caem **1 de 31** cada: Q3 em `AC1`, Q8 e Q9 em `AC2`, Q18 em `AC3` (amostra H1), Q22 em `AC3` (amostra H2).

**Nenhuma das três pendências deixou de reproduzir** no código atual. Não conferido: que o arquivo de teste seja idêntico ao de `3ada32c` (o objeto não existe nesta árvore: `git cat-file -t 3ada32c` falha; a B-120 entrou por merge); a reprodução dos cinco mutantes na cabeça atual vale por si.

## Valor

Fecha os três achados low da `REL-FIX-082`: o ramo do arquivo vazio, o par número-linha e a coincidência entre `kept` e `withoutComments` passam a ser guardados por amostra. O ganho é que um refator do guardrail (por exemplo, trocar a divisão de linhas) não mude número de linha, nem lance exceção no arquivo vazio, sem que a suíte note. Não muda o que o G1 aprova no arquivo real.

## Comportamento esperado

Nenhuma mudança de comportamento do guardrail nem do produto. `dependabot.test.ts` ganha **3 testes** no fim do arquivo (suíte de base para base + 3: no `a7d9ba8`, 2673 para 2676; arquivo 28 para 31) e um trecho de comentário em `analyze` é corrigido (AC5). Nenhuma tabela e nenhuma asserção existente muda.

## Desenho

| | Desenho | Prós | Contras |
|---|---|---|---|
| **A** | **amostras em testes novos (recomendado)**; não toca em `updateItems` | mata Q3, Q8, Q9, Q18, Q22 (medido); não mexe em código de verificador | `kept` segue escrito duas vezes (declarado no comentário, AC5) |
| B | derivar `kept` e o texto sem comentários de uma só função e testar com as amostras | elimina a causa (duas leituras da divisão) | muda código de verificador (`updateItems` e `withoutComments`; `grep` do `@po`: `withoutComments(` só é chamado em `updateItems`, e `updateItems(` só em `analyze`; o `fileShapeDetails` não usa nenhum dos dois, ao contrário do que dizia o Draft); mais superfície que a linha pede ("ou"); não medido |

Recomendação do `@sm`: **A**. O plano oferece B como alternativa ("ou"). **Decisão do `@po`: A**; B vai para a linha nova proposta (B-145), com os mutantes K6, K7 e K8 que o ataque achou vivos (ver "Textos exatos"). Com A, as quatro amostras novas fecham as duas testemunhas do `TEST-RF82-03`.

Protótipo do `@sm` (histórico; **não é o texto a aplicar**: o texto exato é o diff da seção "Textos exatos e regra de parada do gate", que troca o `startsWith` do AC1 pela mensagem inteira e o filtro por `line` do AC3 por `details` inteiro, com quatro amostras a mais):

```ts
test('REL-FIX-096 AC1: texto sem updates: (vazio ou só de comentários) dá webItems 0 e details vazio, sem exceção, e o G1 reprova com "achados 0"', () => {
  const samples: [string, string][] = [
    ['vazio', ''],
    ['só comentários, com quebra final', '# a\n# b\n'],
    ['um comentário, sem quebra final', '# a'],
    ['só comentários, um deles recuado', '# a\n  # b\n'],
    ['sem updates:, com outra chave', 'version: 2\n'],
  ]
  for (const [id, text] of samples) {
    const read = analyze(text)
    assert.equal(read.webItems.length, 0, `${id}: nenhum item /web (analyze, updateItems sem updates:)`)
    assert.deepEqual(read.details, [], `${id}: details vazio (analyze, updateItems sem updates:)`)
    assert.ok(
      g1Own(text).startsWith(`${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados 0`),
      `${id}: o G1 reprova na asserção 1 com "achados 0" (g1, mensagem de (i))`,
    )
  }
})

test('REL-FIX-096 AC2: duas linhas distintas na junção dão cada uma o seu número (10 e 11), na ordem', () => {
  const docker = 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n'
  const text = `${docker}    ignore: a\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n      - y\n      dev:\n        patterns: ["*"]\n`
  const nameRule = analyze(text).details.filter(({ reason }) => reason === 'nome de grupo fora da forma (regra do nome, REL-FIX-017)')
  assert.deepEqual(
    nameRule.map(({ number, line }) => [number, line]),
    [[10, '- x'], [11, '- y']],
    'cada linha da regra do nome com o seu número, na ordem em que aparecem (analyze, par de unrecognized e unrecognizedAt)',
  )
})

test('REL-FIX-096 AC3: comentário "#c" sem espaço antes do item e CR antes de comentário logo acima da linha recusada dão a linha 7', () => {
  const tail = '    directory: /web\n    groups:\n'
  const samples: [string, string][] = [
    ['H1 (comentário #c, sem espaço, antes do item /web)', `version: 2\nupdates:\n#c\n  - package-ecosystem: npm\n${tail}      - x\n`],
    ['H2 (CR no meio da linha de docker e comentário logo acima de - x)', `version: 2\nupdates:\n  - package-ecosystem: docker\r  - package-ecosystem: npm\n${tail}# c\n      - x\n`],
  ]
  for (const [id, text] of samples) {
    const numbers = analyze(text).details.filter(({ line }) => line === '- x').map(({ number }) => number)
    assert.deepEqual(numbers, [7], `${id}: a entrada de - x na linha 7 do texto cru (analyze, kept e updateItems)`)
  }
})
```

(O motivo da regra do nome é o literal usado na tabela da `REL-FIX-082` em `:1409`; o `@dev` pode reaproveitar a constante local se o `@po` mandar mover para o escopo do arquivo, o que **não** é pedido aqui.)

## Critérios de Aceitação

Cada AC cita o subitem da linha B-127 ou o achado do gate de onde sai.

- **AC1 (B-127 (1); TEST-RF82-01).** Um teste novo confere, para texto vazio, só de comentários (com e sem quebra final, com comentário recuado) e sem `updates:` (`version: 2\n`), que `analyze` não lança, dá `webItems` 0 e `details` `[]`, e que a mensagem própria do G1 (`g1Own`) é **inteira** `.github/dependabot.yml: esperado exatamente um item npm com directory /web, achados 0` seguida de `WEB_ITEM_FIX` (sem lista de linhas). O mutante Q3 morre. Texto exato: diff da seção "Textos exatos".
- **AC2 (B-127 (2); TEST-RF82-02).** Um teste novo confere a junção com duas linhas distintas da regra do nome (`- x` e `- y`), com os números **10** e **11** nessa ordem. Os mutantes Q8 (posições em ordem inversa) e Q9 (par invertido em `analyze`) morrem.
- **AC3 (B-127 (3); TEST-RF82-03).** Um teste novo confere, com `webItems` 1 e `details` **inteiro** (número, linha, motivo), as amostras H1 (`#c` sem espaço antes do item `/web`), H3 (`# c` com 2 espaços antes), H4 (tabulação antes de `# c`), H2 (CR no meio da linha anterior e `# c` logo acima da linha recusada), H2-LS e H2-PS (U+2028 e U+2029 no lugar do CR): `- x` sai na linha **7** nas seis. Os mutantes Q18, Q22, K1, K2, K3, K4 e W1 morrem. Texto exato: diff da seção "Textos exatos".
- **AC4 (B-127: "nenhuma tabela nem asserção existente editada; lint, typecheck e test verdes").** `git diff` do arquivo só **acrescenta** testes novos e o trecho do AC5; nenhuma linha de tabela, asserção ou `test(` existente é removida ou alterada fora do trecho do AC5. Arquivo 28 para 31 e suíte base + 3 (no `a7d9ba8`, 2673 para 2676, medido pelo `@sm` e pelo `@po`); numstat do arquivo 71 e 1; "Piso de cobertura: OK."; `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; `npm run check:migrations` verde.
- **AC5 (B-127: "o comentário de `analyze` diz de onde vem `kept` sem afirmar mais do que o código faz"; TEST-RF82-03, documentação).** O trecho de `analyze` (`:322-324`) ("uma só divisão de linhas, sem busca por texto") é reescrito para dizer de onde vem `kept` e que a divisão por `\n` e o regex de comentário são escritos em `kept` e em `withoutComments`, sem frase universal. **Texto exato fixado pelo `@po`** no diff da seção "Textos exatos e regra de parada do gate".
- **AC6.** Dados sintéticos, sem PII; CR, U+2028, U+2029 só por escape; nenhum caractere invisível literal nos arquivos tocados; `dependabot.yml` real, `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff (`git diff --name-only`: o arquivo de teste e a story).
- **AC7 (limite declarado).** O G1 do arquivo real continua passando (o teste `REL-FIX-010 AC3 G1` não muda).

## Requisito para o `@po` (textos exatos)

**Atendido pelo `@po` em 2026-12-14:** os três pontos abaixo estão fixados na seção "Textos exatos e regra de parada do gate" (o rascunho do comentário foi trocado: "guardado só pelas amostras" vira a enumeração das formas com amostra; o AC2 fica com duas linhas; o AC3 ganha H3, H4, H2-LS e H2-PS).

Lição do projeto: **frase de comentário de teste afirma só o que foi medido, por enumeração das formas com amostra; nada de frase universal** ("uma só", "sempre", "todo", "nenhum"). O `@po` fixa, caractere a caractere, antes do `@dev`:

1. o **texto novo do comentário de `analyze` (AC5)**. Rascunho do `@sm`, a conferir: "O número (REL-FIX-082) é a posição da linha no item /web que `groupsOf` leu (`unrecognizedAt`), levada à linha crua por `rawAt` do mesmo item de `updateItems`, sem busca por texto. `kept` (índice cru das linhas sem comentário) repete a divisão por `\n` e o regex de comentário de `withoutComments`; que os dois coincidem está guardado só pelas amostras H1 e H2 da REL-FIX-096 e pelas da REL-FIX-082." Ponto a decidir: "só pelas amostras" é uma afirmação sobre o que o teste guarda, e é medida (Q18 e Q22 mortos, AC3); se o `@po` preferir omitir essa frase, fica só o que o código faz;
2. as **mensagens e rótulos das asserções** dos três testes (o protótipo acima vale como ponto de partida);
3. se o `@po` quiser variar a testemunha de AC2 (por exemplo, três linhas) ou de AC3 (U+2028 no lugar do CR), é decisão dele; o `@sm` mediu só as formas do protótipo.

## Textos exatos e regra de parada do gate (fixados pelo `@po`)

**Desenho: A** (só amostras; `updateItems` e `withoutComments` sem mudança de código). Motivo: a linha B-127 aceita A ("ou"); A não mexe em código de verificador; os cinco mutantes da linha e cinco do ataque do `@po` vivos na base morrem (medido abaixo). B fica para a linha nova (texto no fim desta seção), porque o ataque achou três mutantes vivos (K6, K7, K8) em formas sem amostra que só a derivação de uma só função fecha por construção.

**Onde foi medido:** cópia `git archive` de `b2be187` (story no Draft; base `a7d9ba8`) em `.../scratchpad/po-b127/base`, com link `web/node_modules` → `/home/user/site-vet-do-rim/web/node_modules` só na cópia (a árvore não recebeu link); Node v22.23.5. O `@dev` aplica o diff abaixo ao pé da letra; `git apply --check` dele sobre a cópia passa e o arquivo resultante tem SHA-256 `58a302638dee63c5108360f52775b1743a9d201c5c1efabe45d2b0c324c7e558` (medido em `.../po-b127/applytest`). Se a cabeça do `@dev` tiver outro `dependabot.test.ts` (rebase), o texto das linhas `+` vale; a posição muda.

### Diff exato (sem a linha `index`)

```diff
diff --git a/web/tests/unit/guardrails/dependabot.test.ts b/web/tests/unit/guardrails/dependabot.test.ts
--- a/web/tests/unit/guardrails/dependabot.test.ts
+++ b/web/tests/unit/guardrails/dependabot.test.ts
@@ -321,7 +321,12 @@ function analyze(text: string) {
   const unrecognized = fileShapeProblems(text)
   // Detalhes (REL-FIX-044): os da forma do arquivo e, com número e motivo, cada linha que só a regra do nome recusa
   // (J1, J2). O número (REL-FIX-082) é a posição da linha no item /web que `groupsOf` leu (`unrecognizedAt`), levada
-  // à linha crua por `rawAt` do mesmo item de `updateItems`: uma só divisão de linhas, sem busca por texto.
+  // à linha crua por `rawAt` do mesmo item de `updateItems`, sem busca por texto. `rawAt` lê `kept`, que escreve de novo
+  // a divisão por `\n` e o regex de comentário de `withoutComments` (kept e withoutComments não derivam de uma função só).
+  // Formas com amostra que pina esse número: comentário de coluna 0 com espaço depois do `#` (REL-FIX-082 AC1, AC2);
+  // `#c` sem espaço, `# c` com 2 espaços antes e tabulação antes de `# c`, antes do item /web; CR, U+2028 ou U+2029 no
+  // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3). Forma sem amostra é
+  // pendência de linha do plano.
   const details = fileShapeDetails(text)
   const sameLine = (seen: string, line: string) => seen.replace(/(?:\\u0020)+$/, '') === line
   const shapeAt = new Map(details.map(({ number, line }) => [number - 1, line]))
@@ -1532,3 +1537,68 @@ test('REL-FIX-082 AC4: ownMessage tira só o sufixo do Node e recusa mensagem co
     assert.equal(source.split(use).length - 1, 1, `uso de g1Own nos testes REL-FIX-072 (mensagem do G1 inteira): ${JSON.stringify(use)}`)
   }
 })
+
+// REL-FIX-096 (B-127): amostras do código novo da REL-FIX-082 (ramo de `updateItems` para texto sem `updates:`, par de
+// `unrecognized` e `unrecognizedAt`, `kept`). Cada teste enumera as formas que mede; forma fora das tabelas é pendência
+// de linha do plano.
+test('REL-FIX-096 AC1: texto sem updates: (vazio, só comentários, só version: 2) dá webItems 0 e details vazio, sem exceção, e o G1 reprova com a mensagem inteira de (i), achados 0', () => {
+  const samples: [string, string][] = [
+    ['vazio', ''],
+    ['só comentários, com quebra final', '# a\n# b\n'],
+    ['um comentário, sem quebra final', '# a'],
+    ['só comentários, um deles recuado', '# a\n  # b\n'],
+    ['sem updates:, com outra chave', 'version: 2\n'],
+  ]
+  for (const [id, text] of samples) {
+    const read = analyze(text)
+    assert.equal(read.webItems.length, 0, `${id}: nenhum item /web (analyze; ramo de updateItems para texto sem updates:)`)
+    assert.deepEqual(read.details, [], `${id}: details vazio (analyze; ramo de updateItems para texto sem updates:)`)
+    assert.equal(
+      g1Own(text),
+      `${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados 0${WEB_ITEM_FIX}`,
+      `${id}: o G1 reprova na asserção 1 com a mensagem inteira de (i), achados 0 e sem lista de linhas (g1Own)`,
+    )
+  }
+})
+
+test('REL-FIX-096 AC2: duas linhas distintas da regra do nome na junção com CR (- x e - y) dão cada uma o seu número, 10 e 11, na ordem', () => {
+  const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
+  const docker = 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n'
+  const text = `${docker}    ignore: a\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n      - y\n      dev:\n        patterns: ["*"]\n`
+  const read = analyze(text).details.filter(({ reason }) => reason === nameRule).map(({ number, line }) => [number, line])
+  assert.deepEqual(
+    read,
+    [[10, '- x'], [11, '- y']],
+    `junção com CR, - x e - y: cada linha da regra do nome com o seu número, na ordem (lidas: ${JSON.stringify(read)}; analyze, par de unrecognized e unrecognizedAt)`,
+  )
+})
+
+test('REL-FIX-096 AC3: comentário #c sem espaço, recuado ou depois de tabulação antes do item /web, e # c logo acima da linha recusada depois de CR, U+2028 ou U+2029, dão - x na linha 7', () => {
+  const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
+  const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
+  // Sintéticas; CR, tabulação, U+2028 e U+2029 só por escape. Em H1, H3 e H4 a forma do arquivo já recusa - x na linha 7
+  // e a entrada da regra do nome, na mesma linha, não se repete; com os mutantes de `kept` da story REL-FIX-096 ela
+  // aparece em outra linha (details muda).
+  const tail = '    directory: /web\n    groups:\n'
+  const before = (comment: string) => `version: 2\nupdates:\n${comment}\n  - package-ecosystem: npm\n${tail}      - x\n`
+  const joined = (separator: string) => `version: 2\nupdates:\n  - package-ecosystem: docker${separator}  - package-ecosystem: npm\n${tail}# c\n      - x\n`
+  const docker = (shownSeparator: string): [number, string, string] => [3, `- package-ecosystem: docker${shownSeparator}  - package-ecosystem: npm`, CHAR_REASON]
+  // [caso, texto, details inteiros (número, linha, motivo, na ordem)]. Onde ampliar: mais uma linha nesta tabela.
+  const samples: [string, string, [number, string, string][]][] = [
+    ['H1 (#c sem espaço, coluna 0, antes do item /web)', before('#c'), [[7, '- x', shapeName]]],
+    ['H3 (# c com 2 espaços antes, antes do item /web)', before('  # c'), [[7, '- x', shapeName]]],
+    ['H4 (tabulação e # c antes do item /web)', before('\t# c'), [[3, '\\u0009# c', CHAR_REASON], [7, '- x', shapeName]]],
+    ['H2 (CR no meio da linha de docker e # c logo acima de - x)', joined('\r'), [docker('\\u000d'), [7, '- x', nameRule]]],
+    ['H2-LS (U+2028 no lugar do CR)', joined('\u2028'), [docker('\\u2028'), [7, '- x', nameRule]]],
+    ['H2-PS (U+2029 no lugar do CR)', joined('\u2029'), [docker('\\u2029'), [7, '- x', nameRule]]],
+  ]
+  for (const [id, text, details] of samples) {
+    const read = analyze(text)
+    assert.equal(read.webItems.length, 1, `${id}: um item /web (analyze; withoutComments tira o comentário)`)
+    assert.deepEqual(
+      read.details.map(({ number, line, reason }) => [number, line, reason]),
+      details,
+      `${id}: número, linha e motivo de cada entrada de details, na ordem; - x na linha 7 do texto cru (analyze, kept e withoutComments)`,
+    )
+  }
+})
```

### Frases exatas e ataque a cada uma

| Frase (onde) | Ataque | Resultado |
|---|---|---|
| "`rawAt` lê `kept`" (`analyze`) | leitura de `updateItems`: `rawAt: (line: number) => kept[firstLine + line]` | verdadeira como escrita |
| "que escreve de novo a divisão por `\n` e o regex de comentário de `withoutComments` (kept e withoutComments não derivam de uma função só)" | `kept` é `text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [at]))`; `withoutComments` é `text.split('\n').filter((line) => !/^\s*#/.test(line))`; `grep`: `withoutComments(` só em `updateItems`, `updateItems(` só em `analyze` | verdadeira; substitui "uma só divisão de linhas" (falsa como escrita) |
| "sem busca por texto" (mantida) | `rawAt` é índice; nenhuma busca por conteúdo no caminho do número | verdadeira |
| "Formas com amostra que pina esse número: comentário de coluna 0 com espaço depois do `#` (REL-FIX-082 AC1, AC2)" | C0 (`# comentário longo...`, `# c2`, `# c3`) e C4 (`# c1` a `# c4`) da tabela da `REL-FIX-082`, com `details` inteiro pinado | verdadeira; não diz que guarda outra forma |
| "`#c` sem espaço, `# c` com 2 espaços antes e tabulação antes de `# c`, antes do item /web" | H1, H3, H4 do AC3; mutantes Q18 (H1), K1 (H3, H4), K2 (H4) morrem | verdadeira; "2 espaços" e "tabulação" são as formas medidas, sem "recuado" genérico (K8, recuo com U+00A0 ou U+000C, vive: ver B-145) |
| "CR, U+2028 ou U+2029 no meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3)" | H2, H2-LS, H2-PS; Q22, K3, K4 morrem | verdadeira; U+0085, U+000C e U+000B não estão na frase (K6, K7 vivem) |
| "Forma sem amostra é pendência de linha do plano." | K6, K7, K8 vivos e declarados na B-145 | verdadeira como regra declarada |
| Cabeçalho dos testes: "Cada teste enumera as formas que mede; forma fora das tabelas é pendência de linha do plano." | os três testes têm tabela ou amostra única nomeada | verdadeira |
| AC3, comentário: "Em H1, H3 e H4 a forma do arquivo já recusa - x na linha 7 e a entrada da regra do nome, na mesma linha, não se repete; com os mutantes de `kept` da story REL-FIX-096 ela aparece em outra linha (details muda)." | medido: na cabeça, H1/H3/H4 dão `[7, '- x', 'nome de grupo fora da forma (6 espaços, ...)']` e nenhuma entrada da regra do nome; com Q18 (H1), K1 (H3, H4) e K2 (H4) aparece `[6, '- x', regra do nome]` | ~~verdadeira~~ **superada na Iteração 1 (DOC-RF96-01):** "os mutantes de `kept`", lido um a um, não vale para Q22, K3 e K4 (mudam `kept` e deixam H1, H3 e H4 iguais); o ataque do `@po` na validação conferiu só Q18, K1 e K2. Texto novo na subseção "Iteração 1" |

Achado do ataque sobre o protótipo do `@sm` (corrigido no diff): em H1 a entrada de `- x` na linha 7 **não** vem de `analyze` (vem da forma do arquivo, motivo `6 espaços, nome sozinho`); o protótipo filtrava por `line === '- x'` e dizia "a entrada de - x ... (analyze, kept e updateItems)". O AC3 fixado pina `details` inteiro (número, linha, motivo) por amostra, e o AC1 confere a mensagem inteira do G1 (`assert.equal` com `WEB_ITEM_FIX`) no lugar de `startsWith`.

### Mutantes (troca de texto em `web/tests/unit/guardrails/dependabot.test.ts`, casando exatamente uma vez)

Medido pelo `@po` por arquivo (`node --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`), falhas/total. "Base" = cópia de `b2be187` sem o diff; "com o diff" = cópia com o diff acima.

| Id | De | Para | Base | Com o diff | Morto por |
|---|---|---|---|---|---|
| Q3 | `  if (tops.length === 0) return []\n` | (nada) | 0/28 | 1/31 | AC1 (`analyze('')` lança `TypeError: Cannot read properties of undefined (reading 'index')`) |
| Q8 | `unrecognizedAt.push(start + 1 + offset)` | `unrecognizedAt.unshift(start + 1 + offset)` | 0/28 | 1/31 | AC2 (lê `[[10, '- y'], [11, '- x']]`) |
| Q9 | `webSpans[0].rawAt(unrecognizedAt[k])` | `webSpans[0].rawAt(unrecognizedAt[nameLines.length - 1 - k])` | 0/28 | 1/31 | AC2 (lê `[[10, '- y'], [11, '- x']]`) |
| Q18 | `(/^\s*#/.test(line) ? [] : [at])` | `(/^\s*# /.test(line) ? [] : [at])` | 0/28 | 1/31 | AC3, H1 (soma `[6, '- x', regra do nome]` à entrada da 7) |
| Q22 | `text.split('\n').flatMap((line, at)` | `text.split(/[\n\r]/).flatMap((line, at)` | 0/28 | 1/31 | AC3, H2 (a entrada da regra do nome vai da 7 para a 6) |
| K1 | `(/^\s*#/.test(line) ? [] : [at])` | `(/^#/.test(line) ? [] : [at])` | 1/28 | 2/31 | `REL-FIX-072 AC3` (já na base) e AC3, H3 e H4 |
| K2 | `(/^\s*#/.test(line) ? [] : [at])` | `(/^ *#/.test(line) ? [] : [at])` | 0/28 | 1/31 | AC3, H4 |
| K3 | `text.split('\n').flatMap((line, at)` | `text.split(/[\n\u2028]/).flatMap((line, at)` | 0/28 | 1/31 | AC3, H2-LS |
| K4 | `text.split('\n').flatMap((line, at)` | `text.split(/[\n\u2029]/).flatMap((line, at)` | 0/28 | 1/31 | AC3, H2-PS |
| W1 | `filter((line) => !/^\s*#/.test(line))` | `filter((line) => !/^\s*# /.test(line))` | 0/28 | 1/31 | AC3, H1 (`webItems` 0) |
| W2 | `text.split('\n').filter((line) =>` | `text.split(/[\n\r]/).filter((line) =>` | 1/28 | 3/31 | `REL-FIX-082 AC1, AC2` (já na base), AC2, AC3 |
| W3 | `filter((line) => !/^\s*#/.test(line))` | `filter((line) => !/^#/.test(line))` | 3/28 | 4/31 | `REL-FIX-010 AC3 G2`, `REL-FIX-029 AC5`, `REL-FIX-072 AC3` (já na base) e AC3 |
| Q8b | `unrecognized.push(line.trim())` | `unrecognized.unshift(line.trim())` | 0/28 | 1/31 | AC2 |
| Q9b | `webSpans[0].rawAt(unrecognizedAt[k])` | `webSpans[0].rawAt(unrecognizedAt[0])` | 1/28 | 2/31 | `REL-FIX-044 AC1, AC2` (já na base) e AC2 |
| Q9c | `webSpans[0].rawAt(unrecognizedAt[k])` | `webSpans[0].rawAt(unrecognizedAt.at(-1) ?? 0)` | 1/28 | 2/31 | `REL-FIX-044 AC1, AC2` (já na base) e AC2 |

Fora da tabela, declarados (não são motivo de devolução):

| Id | Para | Com o diff | Situação |
|---|---|---|---|
| K5 | `kept` com `text.split(/\r?\n/)` | 0/31 | **equivalente, por leitura**: `/\r?\n/` corta nos mesmos `\n` que `'\n'` (mesmos índices) e só tira um CR do fim de cada pedaço, o que não muda `/^\s*#/`; não medido sobre todo texto |
| K6 | `kept` com `text.split(/[\n\u0085]/)` | 0/31 | **vivo, não equivalente**: testemunha `version: 2` + U+0085 + `# z` na linha 1, antes de `updates:`, item npm /web com `- x`: a cabeça dá `- x` na 6; K6 soma uma entrada na 7. Linha B-145 |
| K7 | `kept` com `text.split(/[\n\f\v]/)` | 0/31 | **vivo, não equivalente**: a mesma testemunha com U+000C no lugar de U+0085. Linha B-145 |
| K8 | `kept` com `/^[ \t]*#/` | 0/31 | **vivo, não equivalente**: `# c` precedido de U+00A0 ou U+000C antes do item /web: a cabeça dá `- x` na 7; K8 soma uma entrada na 6. Linha B-145 |

### Totais esperados

- Arquivo isolado: **28/28 → 31/31** (0 falhas).
- `npm test` (`web/`, a raiz só delega): **base do `main` no momento + 3**; medido sobre `b2be187` (base `a7d9ba8`): 2673/2673 → **2676/2676**, "Piso de cobertura: OK.".
- `lint` 0, `typecheck` 0, `check:migrations` PASS (45 arquivos), medidos na cópia com o diff.
- `git diff --numstat` do arquivo: **71 e 1** (71 linhas acrescentadas, 1 removida: a linha do comentário de `analyze`). Total da entrega com a story: o arquivo de teste e a story.
- 0 caractere invisível literal no arquivo com o diff (contagem de U+0000 a U+001F menos LF, U+007F, U+0085, U+00A0, U+2028, U+2029, U+FEFF, U+200B: 0).

### Regra de parada do gate

O `@qa` **só devolve ao `@dev`** por: (1) frase falsa como escrita no diff; (2) regressão (teste existente que passava e falha, ou mudança de veredito no arquivo real); (3) teste afrouxado (asserção, tabela ou `test(` existente removido ou enfraquecido); (4) texto do arquivo diferente do diff fixado acima (fora de posição por rebase); (5) mutante da tabela "Mutantes" vivo. Cobertura que falta **sem frase falsa** (outra forma sem amostra, outro mutante vivo fora da tabela) **não devolve**: vira linha nova do plano, com o texto proposto pelo `@qa` no gate. **Máximo de 2 iterações do `@dev`**; depois, o `@qa` escala ao orquestrador.

### Iteração 1 (DOC-RF96-01; decisão do orquestrador: a frase volta para correção antes do `main`)

**Motivo:** o gate do `@qa` (`docs/qa/gates/REL-FIX-096-guardrail-dependabot-amostras-do-codigo-novo-da-082-so-teste.yml`, DOC-RF96-01) mediu que a frase do comentário do AC3 "com os mutantes de `kept` da story REL-FIX-096 ela aparece em outra linha" vale para Q18, K1 e K2 e não para Q22, K3 e K4. Lida como está, afirma mais do que foi medido. **Só o comentário muda:** nenhuma asserção, amostra ou nome de teste.

**Medido pelo `@po`** em cópia `git archive` de `183e6c2` (`.../scratchpad/po-b127-it1/head`; link `web/node_modules` só na cópia; Node v22.23.5). O arquivo da cópia tem o SHA-256 fixado na validação (`58a30263…c7e558`). A tabela mostra, por mutante de `kept` da story, as amostras do AC3 em que `details` muda em relação à cabeça:

| Mutante de `kept` | H1 | H3 | H4 | H2 | H2-LS | H2-PS |
|---|---|---|---|---|---|---|
| Q18 | soma `[6, '- x', regra do nome]` | igual | igual | igual | igual | igual |
| Q22 | igual | igual | igual | regra do nome 7 → 6 | igual | igual |
| K1 | igual | soma `[6, '- x', regra do nome]` | soma `[6, '- x', regra do nome]` | igual | igual | igual |
| K2 | igual | igual | soma `[6, '- x', regra do nome]` | igual | igual | igual |
| K3 | igual | igual | igual | igual | regra do nome 7 → 6 | igual |
| K4 | igual | igual | igual | igual | igual | regra do nome 7 → 6 |
| K5, K6, K7, K8 e X5 do `@qa` | igual | igual | igual | igual | igual | igual |

**Frase antes:** "Em H1, H3 e H4 a forma do arquivo já recusa - x na linha 7 e a entrada da regra do nome, na mesma linha, não se repete; com os mutantes de `kept` da story REL-FIX-096 ela aparece em outra linha (details muda)."

**Frase depois (fixada):** "Em H1, H3 e H4 a forma do arquivo já recusa - x na linha 7 e a entrada da regra do nome, na mesma linha, não se repete; com Q18 (em H1), K1 (em H3 e H4) e K2 (em H4), mutantes de `kept` da story REL-FIX-096, ela aparece também na linha 6 (details muda)."

**Ataque à frase nova:** cada mutante é citado pelo nome com as amostras em que muda `details`, sem coletivo. "também na linha 6" é o que a tabela mostra: a entrada `[7, '- x', 6 espaços]` fica e soma-se `[6, '- x', regra do nome]`. A frase não diz que só esses mutantes mudam H1, H3 ou H4. Mesmo assim, a medição acima não achou outro mutante de `kept` da story que mude essas três amostras. Também não fala das H2: Q22, K3 e K4 caem por elas, como diz a tabela "Mutantes".

**Diff exato contra `24fa50c` (o `dependabot.test.ts` é o mesmo em `183e6c2`; sem a linha `index`):**

```diff
diff --git a/web/tests/unit/guardrails/dependabot.test.ts b/web/tests/unit/guardrails/dependabot.test.ts
--- a/web/tests/unit/guardrails/dependabot.test.ts
+++ b/web/tests/unit/guardrails/dependabot.test.ts
@@ -1577,8 +1577,8 @@ test('REL-FIX-096 AC3: comentário #c sem espaço, recuado ou depois de tabulaç
   const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
   const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
   // Sintéticas; CR, tabulação, U+2028 e U+2029 só por escape. Em H1, H3 e H4 a forma do arquivo já recusa - x na linha 7
-  // e a entrada da regra do nome, na mesma linha, não se repete; com os mutantes de `kept` da story REL-FIX-096 ela
-  // aparece em outra linha (details muda).
+  // e a entrada da regra do nome, na mesma linha, não se repete; com Q18 (em H1), K1 (em H3 e H4) e K2 (em H4), mutantes
+  // de `kept` da story REL-FIX-096, ela aparece também na linha 6 (details muda).
   const tail = '    directory: /web\n    groups:\n'
   const before = (comment: string) => `version: 2\nupdates:\n${comment}\n  - package-ecosystem: npm\n${tail}      - x\n`
   const joined = (separator: string) => `version: 2\nupdates:\n  - package-ecosystem: docker${separator}  - package-ecosystem: npm\n${tail}# c\n      - x\n`
```

**Totais medidos na cópia com o diff da iteração 1:**
- SHA-256 do arquivo: `7beb1bc54d76eec04cb0031b04ecc6b73a4e770219752124460cfe1124bd9e0a`.
- numstat contra `a7d9ba8`: **71 e 1**, sem mudança: a troca é de 2 linhas por 2 e o comentário segue com 3 linhas.
- Arquivo isolado: **31/31**, sem mudança.
- `npm test` (`web/`): 2676/2676, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK.". É a **base + 3**, sem mudança: a base `a7d9ba8` dava 2673 na validação.
- `lint` 0 e `typecheck` 0.
- 0 caractere invisível literal.
- Os **15 mutantes da tabela foram refeitos** com o diff. Todos batem com a tabela: falhas/total e os testes que caem são os mesmos.
- X5, mutante do `@qa`, foi refeito: 0/31, vivo. Na testemunha do `@qa`, a linha em branco entre `updates:` e o item soma uma entrada da regra do nome com número NaN (`null` no JSON). Continua na B-145.

**Regra de parada da iteração 1:** o `@qa` confere só (1) o arquivo igual ao SHA-256 acima, ou o diff acima aplicado sobre `24fa50c`, (2) os totais acima e (3) os 15 mutantes. Esta é a iteração 1 de 2 do `@dev`.

**Não conferido:** CI do PR, Node 22.18.0, `check:predeploy`, CodeRabbit e o total sobre o `main` do momento (a base ainda contém a B-123 não mesclada). `check:migrations` não foi refeito: só comentário de teste muda.

### Texto proposto da linha B-127 para o plano (o `@qa` completa a parte do gate; uma linha física, 7 barras)

```text
| B-127 | Guardrail do `dependabot.yml` depois da `REL-FIX-082` (B-120), só teste, pendências low do gate do `@qa` (`docs/qa/gates/REL-FIX-082-guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.yml`), medidas em cópia de `3ada32c`; nenhuma muda número, lista nem veredito no código entregue, todas são guarda sem amostra (decisão do `@po` pós-gate: a B-120 mescla como está). (1) TEST-RF82-01: o ramo novo de `updateItems` para texto sem `updates:` não tem amostra; sem ele, `analyze` lança TypeError no arquivo vazio ou só de comentários em vez de dar "achados 0" (falha fechado, sem a mensagem de (i)); na cabeça dá `webItems` 0 e `details` vazio. (2) TEST-RF82-02: o par entre a k-ésima linha de `unrecognized` e a k-ésima posição de `unrecognizedAt` não é pinado; com duas linhas distintas na junção (`- x` e `- y`), gravar as posições em ordem inversa ou ler o par invertido em `analyze` troca os números (10 e 11) e o teste fica verde. (3) TEST-RF82-03: `kept` repete a divisão por LF e o regex de comentário de `withoutComments` em vez de derivar deles; hoje coincidem (mesma expressão) e a cabeça dá a linha certa (7) nas duas testemunhas, mas exigir espaço depois do cerquilha em `kept` ou dividi-lo também por CR fica verde e leva a entrada da linha 7 para a 6 (comentário `#c` antes do item `/web`; CR antes e comentário logo acima da linha recusada); o comentário de `analyze` ("uma só divisão de linhas") não diz que a divisão é escrita duas vezes. Hoje 0 ocorrência; o arquivo real passa. Baixa prioridade. **Implementada em 2026-12-14, aguardando CI do PR e merge** Story `REL-FIX-096` (desenho A, só amostras; GO 9/10 do `@po`; `kept` e `withoutComments` de uma só função ficam na B-145): três testes novos no fim de `web/tests/unit/guardrails/dependabot.test.ts` (AC1 texto sem `updates:`, AC2 junção com `- x` e `- y` em 10 e 11, AC3 seis formas de comentário antes da linha recusada, `- x` na 7) e o comentário de `analyze` reescrito com as formas enumeradas; os 5 mutantes da linha (Q3, Q8, Q9, Q18, Q22) e 5 do ataque do `@po` vivos na base (K2, K3, K4, W1, Q8b) morrem; K5 equivalente declarado; K6, K7 e K8 vivos, na B-145; iteração 1 do `@dev` por decisão do orquestrador (DOC-RF96-01, frase do comentário do AC3 reescrita por enumeração: Q18 em H1, K1 em H3 e H4, K2 em H4; só comentário). Medido pelo `@po` em cópia de `b2be187` (base `a7d9ba8`): arquivo 31/31, `npm test` 2676/2676 (base 2673 + 3), "Piso de cobertura: OK.", numstat 71 1 (o mesmo depois da iteração 1). Gate do `@qa`: {a completar pelo `@qa`: veredito, iterações, cabeça e contagens que ele mediu} | `@sm` `@po` `@dev` `@qa` | B-120 | 0,1 d | amostras de texto vazio e só de comentários (`webItems` 0, `details` vazio, sem exceção), da junção com duas linhas distintas (10 e 11), de comentário `#c` sem espaço e de CR antes de comentário logo acima da linha recusada (linha 7 nas duas), ou `kept` e o texto sem comentários derivados de uma só função com as amostras; os mutantes sem o retorno para texto sem `updates:`, posições em ordem inversa, par invertido em `analyze`, `kept` com espaço depois do cerquilha e `kept` dividido também por CR morrem; o comentário de `analyze` diz de onde vem `kept` sem afirmar mais do que o código faz; nenhuma tabela nem asserção existente editada; lint, typecheck e test verdes |
```

### Texto proposto da linha nova (desenho B adiado; número do orquestrador, próximo livre hoje B-145)

```text
| B-145 | Guardrail do `dependabot.yml` depois da `REL-FIX-096` (B-127), só teste, desenho B da B-127 adiado pelo `@po` na validação da `REL-FIX-096`: `kept` (em `updateItems`) escreve de novo a divisão por `\n` e o regex de comentário de `withoutComments` em vez de derivar de uma só função. Medido pelo `@po` em cópia de `b2be187` com os três testes da `REL-FIX-096` (arquivo 31/31): quatro mutantes vivos e não equivalentes, `kept` dividido também por U+0085 (K6) ou por U+000C e U+000B (K7), `kept` com só espaço ou tabulação antes do `#` (K8) e `kept` que pula linha em branco (X5 do `@qa`, TEST-RF96-01 do gate da `REL-FIX-096`: o regex de comentário mais a alternativa de linha só de espaços); testemunhas: `version: 2` seguido, na mesma linha física, de U+0085 (K6) ou U+000C (K7) e `# z`, antes de `updates:` (a cabeça dá `- x` na linha 6; o mutante soma uma segunda entrada, na 7), e `# c` precedido de U+00A0 ou U+000C antes do item /web (K8; a cabeça dá `- x` na 7; o mutante soma uma entrada na 6), e uma linha em branco entre `updates:` e o item /web (X5; a cabeça dá `- x` na 7; o mutante soma uma entrada da regra do nome com número NaN). Hoje 0 ocorrência; o arquivo real passa. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-127 | 0,1 d (palpite, não medido) | uma só função entrega o texto sem comentários e o índice cru de cada linha mantida, e `updateItems` lê só ela; as testemunhas de K6, K7, K8 e X5 entram como amostra com `details` inteiro; K6, K7, K8 e X5 morrem; as amostras da `REL-FIX-096` e da `REL-FIX-082` seguem verdes sem edição; o comentário de `analyze` diz de onde vem `kept` sem afirmar mais do que o código faz; nenhuma tabela nem asserção existente editada; lint, typecheck e test verdes |
```

## Mutantes que `@dev` e `@qa` devem matar

Aplicar por troca de texto numa cópia do **repositório inteiro** (`git archive HEAD` + link de `web/node_modules`), a troca casando **exatamente uma vez** em `web/tests/unit/guardrails/dependabot.test.ts`. **A tabela que vale é a da seção "Textos exatos e regra de parada do gate"** (15 mutantes, com o teste que mata cada um; `kept` dividido por U+2028 é o K3). Os cinco da linha B-127 (Q3, Q8, Q9, Q18, Q22): hoje 0/28; com o diff, 1/31 cada. O `@qa` refaz no fonte real; mutante dele fora da tabela segue a regra de parada.

## Tarefas

- [x] `@po` fixa o texto do AC5 e as mensagens (seção "Textos exatos e regra de parada do gate").
- [x] `@dev` aplica o diff exato da seção "Textos exatos" (três testes no fim de `dependabot.test.ts`, AC1 a AC3).
- [x] `@dev` corrige o comentário de `analyze` (AC5).
- [x] `@dev` mede os 15 mutantes da tabela antes e depois e registra falhas/total por mutante.
- [x] `@dev` roda `lint`, `typecheck` e `test` da raiz; registra a contagem da suíte.

## Riscos

- Dependência do texto de mensagem do G1 no AC1 (`esperado exatamente um item npm com directory /web, achados`): se a mensagem de `g1` mudar, o AC1 falha com mensagem clara; o teste já usa `g1Own` e `DEPENDABOT` do próprio arquivo.
- Se a B-123 ou outra story mexer em `dependabot.test.ts` antes do merge, rebase do orquestrador; hoje a B-123 não toca este arquivo (conferir no rebase).

## Fora de escopo

- Derivar `kept` e `withoutComments` de uma só função (desenho B): adiado pelo `@po`; texto da linha nova (B-145, número do orquestrador) na seção "Textos exatos". K6, K7 e K8 ficam vivos e declarados ali.
- Mexer no `dependabot.yml` real, em `web/src` ou em qualquer outro guardrail.
- Os achados `INFO-RF82-01` e seguintes do gate (informativos, sem pendência na B-127).

## Não conferido (registro do `@sm`)

- Identidade do arquivo de teste com o de `3ada32c` (objeto ausente; ver acima). A linha B-127 mede em `3ada32c`; aqui, na cabeça `a7d9ba8`.
- Que a testemunha do gate para o TEST-RF82-02 ("junção CR2 com `- x` e `- y`") seja a mesma amostra do protótipo: o gate não traz o texto; o `@sm` construiu uma que dá 10 e 11 na cabeça e reproduz Q8 e Q9.
- Qual número o mutante dá nas amostras (Q8, Q9, Q18, Q22): o `@sm` mediu só que o teste novo cai (1/31). **Medido pelo `@po`** (cópia de `b2be187`): Q8 e Q9 dão `[[10, '- y'], [11, '- x']]` na amostra do AC2 (números 10 e 11 com as linhas trocadas); Q22 leva a entrada da regra do nome de H2 da 7 para a 6; em H1, `details` da cabeça é `[[7, '- x', 6 espaços]]` (forma do arquivo; a entrada da regra do nome, na mesma linha, não se repete) e com Q18 passa a `[[6, '- x', regra do nome], [7, '- x', 6 espaços]]`: o número que `analyze` calcula vai da 7 para a 6, como diz o gate da `REL-FIX-082`, mas aparece como entrada a mais, não como troca.
- O tipo da exceção que Q3 provoca: **medido pelo `@po`**, `TypeError: Cannot read properties of undefined (reading 'index')` em `analyze` para as cinco amostras do AC1.
- Execução em CI; Node 22.18.0 do CI (aqui v22.23.5).

## Divergências da linha B-127 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha mede em `3ada32c`; a medição desta story é em `a7d9ba8` (ver acima). Os cinco mutantes reproduzem.
2. A linha diz "ou `kept` e o texto sem comentários derivados de uma só função com as amostras"; a story escolhe só as amostras (desenho A) e deixa B como decisão do `@po`.
3. Sobra de escopo: o `@po` mandou o desenho B para depois; o texto da linha nova (B-145, número a cargo do orquestrador) está na seção "Textos exatos" e substitui o rascunho do `@sm`.
4. A story amplia as amostras além da linha (H3, H4, H2-LS, H2-PS no AC3), para fechar mutantes vizinhos que o ataque do `@po` achou vivos (K1 a K4, W1, Q8b); continua só teste, no mesmo arquivo.

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a um subitem da B-127 ou a um achado `TEST-RF82-0x`.

## File List

- `web/tests/unit/guardrails/dependabot.test.ts` (3 testes novos no fim; trecho do comentário de `analyze`)
- `docs/stories/REL-FIX-096.guardrail-dependabot-amostras-do-codigo-novo-da-082-texto-sem-updates-duas-linhas-na-juncao-e-comentario-so-teste.md` (esta story)

## Dev Agent Record

**Agente:** Dex (`@dev`), modo YOLO. **Árvore:** worktree `wt-b127`, branch `local/b127`, cabeça de partida `077b338` (base `a7d9ba8`). Node v22.23.5.

**Aplicação.** O diff foi extraído por script do bloco `diff` da seção "Textos exatos" desta story (sem redigitar); o extraído é byte a byte igual ao `story.diff` do material do `@po` (mesmo SHA-256 do arquivo de diff). `git apply --check` e `git apply` na árvore passaram. SHA-256 de `web/tests/unit/guardrails/dependabot.test.ts` depois do diff: `58a302638dee63c5108360f52775b1743a9d201c5c1efabe45d2b0c324c7e558` (igual ao fixado). `git diff --numstat`: `71 1`. Commit do teste: `24fa50c`.

**IDS.** ADAPT: arquivo de teste existente; nenhum arquivo novo. Texto vem inteiro do diff do `@po`.

**Medido (saída de comando desta sessão):**

| O quê | Onde | Resultado |
|---|---|---|
| Arquivo isolado, base | cópia `git archive` de `077b338` sem o diff | 28/28 |
| Arquivo isolado, com o diff | árvore (link temporário de `web/node_modules`) | 31/31, 0 falhas |
| `npm test` da raiz, base | cópia `git archive` de `077b338` (base `a7d9ba8`) | 2673/2673, "Piso de cobertura: OK." |
| `npm test` da raiz, com o diff | árvore | 2676/2676 (+3), 0 falhas, "Piso de cobertura: OK." |
| `npm run lint` | árvore | exit 0 |
| `npm run typecheck` | árvore | exit 0 |
| `npm run check:migrations` | árvore | PASS, 45 arquivos ativos |
| Caracteres invisíveis literais no arquivo | script (U+0000 a U+001F menos LF, U+007F, U+0085, U+00A0, U+2028, U+2029, U+FEFF, U+200B) | 0 |

**Mutantes (vermelho antes do verde)**, troca de texto casando exatamente uma vez, em cópias `git archive` (base sem o diff; com o diff), arquivo isolado, falhas/total:

| Id | Base | Com o diff | Testes que falham com o diff |
|---|---|---|---|
| Q3 | 0/28 | 1/31 | REL-FIX-096 AC1 |
| Q8 | 0/28 | 1/31 | REL-FIX-096 AC2 |
| Q9 | 0/28 | 1/31 | REL-FIX-096 AC2 |
| Q18 | 0/28 | 1/31 | REL-FIX-096 AC3 |
| Q22 | 0/28 | 1/31 | REL-FIX-096 AC3 |
| K1 | 1/28 | 2/31 | REL-FIX-072 AC3, REL-FIX-096 AC3 |
| K2 | 0/28 | 1/31 | REL-FIX-096 AC3 |
| K3 | 0/28 | 1/31 | REL-FIX-096 AC3 |
| K4 | 0/28 | 1/31 | REL-FIX-096 AC3 |
| W1 | 0/28 | 1/31 | REL-FIX-096 AC3 |
| W2 | 1/28 | 3/31 | REL-FIX-082 AC1, AC2; REL-FIX-096 AC2; REL-FIX-096 AC3 |
| W3 | 3/28 | 4/31 | REL-FIX-010 AC3 G2; REL-FIX-029 AC5; REL-FIX-072 AC3; REL-FIX-096 AC3 |
| Q8b | 0/28 | 1/31 | REL-FIX-096 AC2 |
| Q9b | 1/28 | 2/31 | REL-FIX-044 AC1, AC2; REL-FIX-096 AC2 |
| Q9c | 1/28 | 2/31 | REL-FIX-044 AC1, AC2; REL-FIX-096 AC2 |

Os 15 batem com a tabela "Mutantes". Os cinco da linha B-127 (Q3, Q8, Q9, Q18, Q22) vivos na base e mortos com o diff. K5 a K8 (fora da tabela) não foram medidos pelo `@dev`.

**Desvios:** nenhum. **Não conferido pelo `@dev`:** CI do PR e Node 22.18.0 do CI; `check:predeploy`; CodeRabbit (N/A, CLI só no WSL do dono); total da suíte sobre o `main` no momento do merge; qual linha dispara cada falha dentro de AC3 por mutante (só o teste que cai).

**Iteração 1 (DOC-RF96-01), `@dev`.** Cabeça de partida `fcfadd3`. O diff da subseção "Iteração 1" foi extraído por script da story; é byte a byte igual a `po-b127-it1/it1.diff`. O `dependabot.test.ts` não mudou entre `24fa50c` e `fcfadd3` (`git diff --quiet`). `git apply --check` e `git apply` passaram. Commit do teste: `da1e80d`. Medido (saída de comando desta sessão, Node v22.23.5):

| O quê | Resultado |
|---|---|
| SHA-256 do arquivo | `7beb1bc54d76eec04cb0031b04ecc6b73a4e770219752124460cfe1124bd9e0a` (igual ao fixado) |
| numstat contra `a7d9ba8` | 71 e 1 |
| numstat da iteração | 2 e 2 |
| Arquivo isolado | 31/31, 0 falhas |
| `npm test` da raiz | 2676/2676, 0 falhas, "Piso de cobertura: OK." |
| `npm run lint` / `npm run typecheck` | exit 0 / exit 0 |
| 15 mutantes da tabela (cópia `git archive` com o diff) | iguais aos da iteração 0 e à tabela "Mutantes" (falhas/total e testes que caem) |

Desvios da iteração 1: nenhum. Não refeito: `check:migrations` (só comentário de teste muda) e a contagem de caracteres invisíveis.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem (B-127, TEST-RF82-01 a 03), dependência (B-120 no `main`) e valor claros |
| 2. Guia técnico | PASS | arquivo, linhas, funções e protótipo dos testes; mutantes com De/Para |
| 3. Referências | PASS | plano `:177`, gate `:219/:232/:244`, story `REL-FIX-082`; linhas conferidas na cabeça |
| 4. Auto-contenção | PARTIAL | texto do AC5 e mensagens a fixar pelo `@po` (pedido explícito); o desenho A/B é decisão do `@po` |
| 5. Testabilidade | PASS | cada AC com mutante e números medidos (28 para 31; 2673 para 2676) |

Resultado: **READY para o `@po`** (GO condicionado ao texto do AC5). Hash e contagens só de saída de comando desta sessão.

## Validação do `@po` (`validate-next-story`, 10 pontos)

Lidos: a linha B-127 (`docs/plano-conclusao-2026-12.md:177`), o gate `docs/qa/gates/REL-FIX-082-guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.yml` (`issues:` TEST-RF82-01 a 03) e `web/tests/unit/guardrails/dependabot.test.ts` (`:58-85`, `:111-138`, `:313-346`, `:404-420`, `:1208-1228`, `:1405-1534`). Medido em cópia `git archive` de `b2be187` (ver "Textos exatos").

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | longo, mas diz o que muda e "só teste" |
| 2 | Descrição completa | PASS | problema em linguagem simples e no código, com linhas conferidas na cabeça |
| 3 | ACs testáveis | PASS (após o `@po`) | AC1 pinava só o começo da mensagem e AC3 filtrava por `line`, misturando a entrada da forma do arquivo com a de `analyze`; fixados com mensagem inteira e `details` inteiro |
| 4 | Escopo IN/OUT | PASS | um arquivo; fora de escopo explícito; desenho B para a B-145 |
| 5 | Dependências | PASS | B-120 no `main` (`7db5ecb`); B-123 não toca o arquivo |
| 6 | Estimativa | PASS | 0,1 d (do plano), coerente com um diff de 71 linhas fixado |
| 7 | Valor | PASS | guarda do código novo da `REL-FIX-082` contra refator |
| 8 | Riscos | PASS | dependência da mensagem do G1 e rebase declarados |
| 9 | Critério de pronto | PASS | AC4 com contagens, numstat e gates; tabela de mutantes; regra de parada |
| 10 | Alinhamento com a fonte | PASS com ressalva | AC1 a AC5 rastreiam à linha e ao gate; o AC3 vai além da linha (quatro amostras, declarado em "Divergências"); o Draft dizia que `fileShapeDetails` usa `withoutComments` (não usa; corrigido) |

**Achados do `@po`:** (a) o protótipo do AC3 atribuía a `analyze` a entrada de H1 que vem da forma do arquivo; (b) o AC1 aceitava qualquer sufixo depois de "achados 0"; (c) o ataque achou vivos na base, além dos cinco da linha, K2, K3, K4, W1 e Q8b (fechados com amostra) e K6, K7, K8 (declarados, B-145); K5 equivalente por leitura; (d) o Draft afirmava, sem medir, que `fileShapeDetails` usa `withoutComments`.

**Decisão: GO, 9/10.** Confiança alta: o texto a aplicar é um diff medido (arquivo 31/31, suíte 2676/2676, lint e typecheck 0). Um ponto a menos porque o Draft precisou de correção de fato (item d) e de asserções mais fortes antes de ir ao `@dev`.

**Executor e gate:** `@dev` executa, `@qa` faz o gate (prática do projeto; o modelo genérico do AIOX sugere `@architect`, não usado aqui). **CodeRabbit:** N/A, mesma prática das stories anteriores (CLI só no WSL do dono).

**Não conferido pelo `@po`:** CI do PR e Node 22.18.0 do CI (aqui v22.23.5); `check:predeploy`; CodeRabbit; o total sobre o `main` no momento do merge (medi sobre `b2be187`, base `a7d9ba8`, que já contém a B-123 ainda não mesclada); K5 equivalente só por leitura; identidade do arquivo com o de `3ada32c` (objeto ausente, como o `@sm` registrou); `lint` e `typecheck` medidos no `web/` da cópia (a raiz só delega).

## QA Results

**Gate:** CONCERNS, não bloqueante, sem iteração do `@dev` (Quinn, `@qa`, 2026-12-14). Arquivo: `docs/qa/gates/REL-FIX-096-guardrail-dependabot-amostras-do-codigo-novo-da-082-so-teste.yml`. Nenhum item da regra de parada acionado.

**Onde medi:** cópias `git archive` de `a7d9ba8` (base) e `e2522c6` (cabeça), com `web/node_modules` por link só na cópia; Node v22.23.5. Nenhum link nem build no worktree.

| Conferência | Resultado (execução do `@qa`) |
|---|---|
| Diff contra `a7d9ba8` | só o arquivo de teste (numstat 71 1) e a story; `web/src`, `.github/`, `supabase/`, `.aiox-core/` sem diff |
| Texto exato | SHA-256 `58a30263…c7e558` igual ao fixado; diff igual ao bloco "Diff exato" (sem `index`); 0 caractere invisível literal |
| Arquivo isolado | base 28/28; cabeça 31/31 |
| `npm test` da raiz | base 2673/2673; cabeça 2676/2676 (0 fail, 0 cancelled, 0 skipped, 0 todo), "Piso de cobertura: OK." |
| `lint`, `typecheck`, `check:migrations` (cabeça) | exit 0, exit 0, PASS (45) |
| 15 mutantes da tabela | todos mortos, falhas/total e testes iguais à tabela; Q3, Q8, Q9, Q18, Q22: 0/28 na base, 1/31 na cabeça |
| Testes antigos | 28 nomes preservados, na ordem; nenhum `skip`, `todo` ou `only`; só a linha do comentário de `analyze` removida |
| `dependabot.yml` real | sem diff; `analyze` dá `webItems` 1 e `details` `[]`, G1 passa |

**Achados (low, vão para a B-145):** TEST-RF96-01, mutante X5 do `@qa` (`kept` que pula linha em branco) vivo e não equivalente (0/31), sem frase que o cubra; DOC-RF96-01, o comentário do AC3 ("com os mutantes de `kept` da story REL-FIX-096 ela aparece em outra linha") vale para Q18, K1 e K2, não para Q22, K3 e K4 (verdadeiro só na leitura coletiva). K6, K7, K8 vivos como declarado; K5 e X6 equivalentes por leitura.

**Condição:** rebase sobre o `main` do momento e CI do PR verde com base + 3 (COND-RF96-01). Não conferido: CI e Node 22.18.0, `check:predeploy`, mutantes pela suíte inteira (só arquivo isolado), CodeRabbit.

**Re-gate da iteração 1 (Quinn, `@qa`, 2026-12-14), cabeça `34b4071`, cópia `git archive` própria.** Decisão final: **CONCERNS sem retorno** (libera a mescla depois do rebase e do CI do PR). SHA-256 do arquivo `7beb1bc5…bd9e0a` igual ao fixado; contra `24fa50c` mudam só as 2 linhas do comentário do AC3 (numstat 2 2); contra `a7d9ba8` 71 1. Frase nova verdadeira por sonda: Q18 soma `[6, '- x', regra do nome]` em H1, K1 em H3 e H4, K2 em H4, e a entrada da 7 fica; Q22, K3 e K4 mudam só as H2. Totais: arquivo 31/31; `npm test` 2676/2676 (0 fail, 0 cancelled, 0 skipped, 0 todo), "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (45). Os 15 mutantes da tabela mortos, iguais à tabela; X5 0/31 (vivo). **DOC-RF96-01 resolvido**; TEST-RF96-01 fica na B-145. Base `a7d9ba8` não refeita nesta iteração (vale a medição anterior: 28/28 e 2673/2673). Textos finais das linhas B-127 e B-145 em `closure_proposals` do arquivo de gate.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-14 | 0.1 | Draft inicial (B-127); cinco mutantes reproduzidos vivos (0/28) e mortos com os três testes (1/31) | River (`@sm`) |
| 2026-12-14 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Desenho A; diff exato, frases, 15 mutantes com o teste que mata cada um, totais (31/31; 2673 + 3; numstat 71 e 1), regra de parada e textos das linhas B-127 e B-145 fixados | Pax (`@po`) |
| 2026-12-14 | 0.3.0 | Implementada: diff exato aplicado por script (SHA-256 conferido), arquivo 31/31, suíte 2676/2676, 15 mutantes conforme a tabela, lint/typecheck/check:migrations verdes. Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-14 | 0.4.0 | Gate do `@qa`: CONCERNS sem retorno (15 mutantes mortos, 31/31, 2676/2676, lint/typecheck/check:migrations verdes; TEST-RF96-01 e DOC-RF96-01 para a B-145). QA Results acrescentado; Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-14 | 0.5.0 | Iteração 1 por **decisão do orquestrador** (DOC-RF96-01 do gate): a frase do comentário do AC3 volta para correção. Frase reescrita por enumeração (Q18 em H1, K1 em H3 e H4, K2 em H4), medida por mutante e amostra; diff contra `24fa50c`, SHA-256 novo, totais sem mudança (31/31; 2676 = base + 3; numstat 71 e 1; 15 mutantes iguais à tabela); textos das linhas B-127 e B-145 ajustados (DOC-RF96-01 sai da B-145; X5/TEST-RF96-01 entra). Status: InReview → InProgress | Pax (`@po`) |
| 2026-12-14 | 0.6.0 | Iteração 1 aplicada pelo `@dev`: diff por script (SHA-256 `7beb1bc5…bd9e0a` conferido), numstat contra `a7d9ba8` 71 e 1, arquivo 31/31, suíte 2676/2676, 15 mutantes iguais à tabela, lint/typecheck verdes. Status: InProgress → InReview | Dex (`@dev`) |
| 2026-12-14 | 0.7.0 | Re-gate do `@qa` da iteração 1 (cabeça `34b4071`): CONCERNS sem retorno, final; SHA-256 e diff conferidos, frase nova do AC3 verdadeira, 31/31, 2676/2676, lint/typecheck/check:migrations verdes, 15 mutantes mortos; DOC-RF96-01 resolvido, TEST-RF96-01 na B-145. Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.8.0 | Status: InReview → Done. PR #169 mesclado (`d7eba56`); CI do PR run `49431928747` (cabeça `0b8d338`), tentativa 1: 11 jobs success e 1 skipped, 2680 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49433360169` (`d7eba56`), tentativa 1, 11 jobs success e 1 skipped, 2680 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; no job "E2E Smoke (firefox-smoke)" (`152164378190`, success) um teste que o PR não tocou precisou de repetição (`cross-browser-smoke.spec.ts:21`, "core routes render without horizontal overflow", `1 flaky` e `2 passed`; causa não explicada; não é o teste da B-26); deployment de Production `8553614017` success. COND-RF96-01 cumprida (total do CI do PR = base do `main` 2677 + 3). Sobras do gate na linha B-145 do plano | Orquestrador |
