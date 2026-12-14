# REL-FIX-096 — Guardrail do `dependabot.yml` depois da `REL-FIX-082`: amostras para o código novo (texto sem `updates:`, duas linhas distintas na junção, comentário `#c` sem espaço e CR antes de comentário) e o comentário de `analyze` que diz de onde vem `kept` (só teste)

**Status:** Draft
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
| B | derivar `kept` e o texto sem comentários de uma só função e testar com as amostras | elimina a causa (duas leituras da divisão) | muda `updateItems` e `withoutComments`, que `fileShapeDetails` e as 28 amostras usam; mais superfície que a linha pede ("ou"); não medido |

Recomendação do `@sm`: **A**. O plano oferece B como alternativa ("ou"); fica para o `@po` fixar. Com A, as quatro amostras novas fecham as duas testemunhas do `TEST-RF82-03`.

Protótipo medido (acima), a ser fixado pelo `@po` em "Textos exatos":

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

- **AC1 (B-127 (1); TEST-RF82-01).** Um teste novo confere, para texto vazio, só de comentários (com e sem quebra final, com comentário recuado) e sem `updates:` (`version: 2\n`), que `analyze` não lança, dá `webItems` 0 e `details` `[]`, e que o G1 reprova na asserção 1 com a mensagem própria começando por `.github/dependabot.yml: esperado exatamente um item npm com directory /web, achados 0`. O mutante Q3 morre.
- **AC2 (B-127 (2); TEST-RF82-02).** Um teste novo confere a junção com duas linhas distintas da regra do nome (`- x` e `- y`), com os números **10** e **11** nessa ordem. Os mutantes Q8 (posições em ordem inversa) e Q9 (par invertido em `analyze`) morrem.
- **AC3 (B-127 (3); TEST-RF82-03).** Um teste novo confere as amostras H1 (`#c` sem espaço antes do item `/web`) e H2 (CR no meio da linha anterior e comentário logo acima da linha recusada): a entrada de `- x` sai na linha **7** nas duas. Os mutantes Q18 (`kept` exige espaço depois do cerquilha) e Q22 (`kept` dividido também por CR) morrem.
- **AC4 (B-127: "nenhuma tabela nem asserção existente editada; lint, typecheck e test verdes").** `git diff` do arquivo só **acrescenta** testes novos e o trecho do AC5; nenhuma linha de tabela, asserção ou `test(` existente é removida ou alterada fora do trecho do AC5. Arquivo 28 para 31 e suíte base + 3 (no `a7d9ba8`, 2673 para 2676, medido); "Piso de cobertura: OK."; `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; `npm run check:migrations` verde.
- **AC5 (B-127: "o comentário de `analyze` diz de onde vem `kept` sem afirmar mais do que o código faz"; TEST-RF82-03, documentação).** O trecho de `analyze` (`:322-324`) ("uma só divisão de linhas, sem busca por texto") é reescrito para dizer de onde vem `kept` e que a divisão por `\n` e o regex de comentário são escritos em `kept` e em `withoutComments`, sem frase universal. **O texto exato é fixado pelo `@po`** (ver "Requisito para o `@po`").
- **AC6.** Dados sintéticos, sem PII; CR, U+2028, U+2029 só por escape; nenhum caractere invisível literal nos arquivos tocados; `dependabot.yml` real, `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff (`git diff --name-only`: o arquivo de teste e a story).
- **AC7 (limite declarado).** O G1 do arquivo real continua passando (o teste `REL-FIX-010 AC3 G1` não muda).

## Requisito para o `@po` (textos exatos)

Lição do projeto: **frase de comentário de teste afirma só o que foi medido, por enumeração das formas com amostra; nada de frase universal** ("uma só", "sempre", "todo", "nenhum"). O `@po` fixa, caractere a caractere, antes do `@dev`:

1. o **texto novo do comentário de `analyze` (AC5)**. Rascunho do `@sm`, a conferir: "O número (REL-FIX-082) é a posição da linha no item /web que `groupsOf` leu (`unrecognizedAt`), levada à linha crua por `rawAt` do mesmo item de `updateItems`, sem busca por texto. `kept` (índice cru das linhas sem comentário) repete a divisão por `\n` e o regex de comentário de `withoutComments`; que os dois coincidem está guardado só pelas amostras H1 e H2 da REL-FIX-096 e pelas da REL-FIX-082." Ponto a decidir: "só pelas amostras" é uma afirmação sobre o que o teste guarda, e é medida (Q18 e Q22 mortos, AC3); se o `@po` preferir omitir essa frase, fica só o que o código faz;
2. as **mensagens e rótulos das asserções** dos três testes (o protótipo acima vale como ponto de partida);
3. se o `@po` quiser variar a testemunha de AC2 (por exemplo, três linhas) ou de AC3 (U+2028 no lugar do CR), é decisão dele; o `@sm` mediu só as formas do protótipo.

## Mutantes que `@dev` e `@qa` devem matar

Aplicar por troca de texto numa cópia do **repositório inteiro** (`git archive HEAD` + link de `web/node_modules`), a troca casando **exatamente uma vez** em `web/tests/unit/guardrails/dependabot.test.ts`. Os cinco da tabela "Estado de hoje" (Q3, Q8, Q9, Q18, Q22). Hoje: arquivo 0/28 (vivos). Com os três testes: **1/31** cada (Q3 em AC1; Q8 e Q9 em AC2; Q18 em AC3, amostra H1; Q22 em AC3, amostra H2). O `@qa` refaz no fonte real e pode acrescentar os seus (por exemplo `kept` dividido por U+2028).

## Tarefas

- [ ] `@po` fixa o texto do AC5 e as mensagens (seção "Requisito para o `@po`").
- [ ] `@dev` acrescenta os três testes no fim de `dependabot.test.ts` (AC1 a AC3).
- [ ] `@dev` corrige o comentário de `analyze` (AC5).
- [ ] `@dev` mede os cinco mutantes antes e depois e registra falhas/total por mutante.
- [ ] `@dev` roda `lint`, `typecheck` e `test` da raiz; registra a contagem da suíte.

## Riscos

- Dependência do texto de mensagem do G1 no AC1 (`esperado exatamente um item npm com directory /web, achados`): se a mensagem de `g1` mudar, o AC1 falha com mensagem clara; o teste já usa `g1Own` e `DEPENDABOT` do próprio arquivo.
- Se a B-123 ou outra story mexer em `dependabot.test.ts` antes do merge, rebase do orquestrador; hoje a B-123 não toca este arquivo (conferir no rebase).

## Fora de escopo

- Derivar `kept` e `withoutComments` de uma só função (desenho B): não recomendado aqui; se o `@po` quiser, vira linha nova do plano.
- Mexer no `dependabot.yml` real, em `web/src` ou em qualquer outro guardrail.
- Os achados `INFO-RF82-01` e seguintes do gate (informativos, sem pendência na B-127).

## Não conferido (registro do `@sm`)

- Identidade do arquivo de teste com o de `3ada32c` (objeto ausente; ver acima). A linha B-127 mede em `3ada32c`; aqui, na cabeça `a7d9ba8`.
- Que a testemunha do gate para o TEST-RF82-02 ("junção CR2 com `- x` e `- y`") seja a mesma amostra do protótipo: o gate não traz o texto; o `@sm` construiu uma que dá 10 e 11 na cabeça e reproduz Q8 e Q9.
- Qual número o mutante dá nas amostras (Q8, Q9, Q18, Q22): o `@sm` mediu só que o teste novo cai (1/31); o gate diz "10 e 11 trocados" (Q8, Q9) e "da 7 para a 6" (Q18, Q22).
- O tipo da exceção que Q3 provoca (o gate diz `TypeError`); o `@sm` mediu só que o teste cai.
- Execução em CI; Node 22.18.0 do CI (aqui v22.23.5).

## Divergências da linha B-127 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha mede em `3ada32c`; a medição desta story é em `a7d9ba8` (ver acima). Os cinco mutantes reproduzem.
2. A linha diz "ou `kept` e o texto sem comentários derivados de uma só função com as amostras"; a story escolhe só as amostras (desenho A) e deixa B como decisão do `@po`.
3. Sobra de escopo: nenhuma linha nova proposta. Se o `@po` ou o `@qa` mandarem o desenho B para depois, o texto proposto para a linha **B-145** (número a cargo do orquestrador; próximo livre hoje) seria: "Guardrail do `dependabot.test.ts`: `kept` e `withoutComments` derivados de uma só função (mesmo predicado e mesma divisão de linhas), com as amostras H1 e H2 da `REL-FIX-096` e as da `REL-FIX-082` como controle; baixa prioridade; depende da B-127."

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a um subitem da B-127 ou a um achado `TEST-RF82-0x`.

## File List (prevista)

- `web/tests/unit/guardrails/dependabot.test.ts` (3 testes novos no fim; trecho do comentário de `analyze`)
- `docs/stories/REL-FIX-096.guardrail-dependabot-amostras-do-codigo-novo-da-082-texto-sem-updates-duas-linhas-na-juncao-e-comentario-so-teste.md` (esta story)

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem (B-127, TEST-RF82-01 a 03), dependência (B-120 no `main`) e valor claros |
| 2. Guia técnico | PASS | arquivo, linhas, funções e protótipo dos testes; mutantes com De/Para |
| 3. Referências | PASS | plano `:177`, gate `:219/:232/:244`, story `REL-FIX-082`; linhas conferidas na cabeça |
| 4. Auto-contenção | PARTIAL | texto do AC5 e mensagens a fixar pelo `@po` (pedido explícito); o desenho A/B é decisão do `@po` |
| 5. Testabilidade | PASS | cada AC com mutante e números medidos (28 para 31; 2673 para 2676) |

Resultado: **READY para o `@po`** (GO condicionado ao texto do AC5). Hash e contagens só de saída de comando desta sessão.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-14 | 0.1 | Draft inicial (B-127); cinco mutantes reproduzidos vivos (0/28) e mortos com os três testes (1/31) | River (`@sm`) |
