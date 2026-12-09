# REL-FIX-074 — Guardrail `AC22` da `REL-FIX-030`: fontes `CT4` e `PB12`, mensagem do escape com duas linhas acusadas e a classe `": "` entre os falsos positivos do item (viii) (só teste)

**Status:** Done (2026-12-09; mesclada pelo PR #143, merge `112b9eb`; gate do `@qa` PASS; CI do PR: run `48409311545` (`pull_request`, cabeça `024319f`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2335 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-09
**Base da medição:** worktree `wt/b88`, branch `local/b88`, base `8ce079e` (`main` `f559516` mais a `REL-FIX-073`/B-95, ainda em PR). Node v22.23.5; `web/node_modules` do repositório principal por link. `npm test` da base: **2331** (informado pelo orquestrador; **não rodei** o `npm test` completo, `lint` nem `typecheck`; o `@po` mediu **2331/2331**, "Piso de cobertura: OK.", em cópia de `6a52f17`). `web/tests/unit/guardrails/ci-workflows.test.ts` isolado: **448/448** (medido por mim, arquivo de 2250 linhas).
**Origem:** item **B-88** de `docs/plano-conclusao-2026-12.md:143`; achados **TEST-RF30-01**, **TEST-RF30-02** e **DOC-RF30-02** (low) e os mutantes **Q01**, **Q14** e **Q15** do gate `docs/qa/gates/REL-FIX-030-guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.yml` (`issues:` e `mutations.proprios`); story `docs/stories/REL-FIX-030.guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.md`.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,05 d** (a da linha B-88; palpite, não medido; mantida pelo `@po`, D2). Baixa prioridade.
**Dependência:** `REL-FIX-030` (B-70), mesclada pelo PR #98 (`377fb51`), já no `main`. Mesmo arquivo que a `REL-FIX-073` (B-95, nesta base) e que a B-79 (depois): ver Riscos.
**Numeração:** `REL-FIX-074` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src` e sem editar workflow.** Muda um arquivo de teste: `web/tests/unit/guardrails/ci-workflows.test.ts`. Nenhum arquivo de `.github/workflows/` muda: as formas entram como **amostras de texto em memória**.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** (o guardrail lê `.github/`, `web/package.json` e `docs/`) fora da árvore, com `web/node_modules` por link, arquivo rodado inteiro (448 testes) a cada mutante, um por vez, trecho único com contagem 1 conferida. Leitura das formas com **PyYAML 6.0.3** (`yaml.safe_load`, `python3 -I`) e com o pacote **`yaml` 2.9.0** de `web/node_modules` (`parseDocument` e `toJS`). A cópia foi apagada no fim.

## Problema

### Em linguagem simples (para o dono)

Um teste de proteção (`AC22`) vigia os workflows do GitHub para que nenhum passo use uma ação sem a versão fixada por código (`uses: <ação>@<SHA>`), porque quem controla a ação controla o CI. Para não ser enganado, o teste lê o arquivo como texto e reprova grafias que um leitor de YAML entenderia como `uses`, mas o texto esconde.

O gate do `@qa` da `REL-FIX-030` tentou **estragar o teste de propósito** (mutantes) e três estragos passaram sem nenhum teste ficar vermelho. O teste de hoje **está certo** e acusa tudo; a lacuna é que, se alguém mexer nele no futuro e cair num desses três estragos, nenhum teste avisa. Dois deles reabririam burlas reais (lidas pelos leitores de YAML); o terceiro só faria o aviso de erro perder uma linha. Há ainda uma lacuna de documentação: o comentário do teste lista os falsos positivos aceitos, mas esquece a classe mais plausível (JSON dentro de `run:`).

**Hoje nenhum workflow tem essas formas** (os 7 passam sem edição). É reforço do teste, não conserto de bug.

### No código (conferido em `8ce079e`)

- `USES_NEXT` (`ci-workflows.test.ts:989`) é `/^ *(?:- )*[A-Za-z0-9_-]+:(?: |$)/`: a linha que vem depois de um `uses:` aprovado tem de ser chave ou item. **Sem a âncora `^`** (mutante **Q14**), a linha `          x # a: b` casaria (por causa do `a: ` no comentário) e passaria como se fosse chave.
- `YAML_PROPS` (`:1510`) separa tag e âncora do resto por `${YAML_WS}+`, com `YAML_WS = [ \t]`. **Com só espaço** (mutante **Q01**), a tag local seguida de **tabulação** deixa de ser lida e `- !x<TAB>"u\x73es": ...` passa.
- `escapeKeyProblems` (`:1515`) devolve uma entrada por linha acusada. **Se devolvesse só a primeira** (mutante **Q15**), nenhum teste notaria: os testes da mensagem do escape (`:1639`, F16, E10b e V-long) têm uma linha acusada cada um.
- O item (viii) do comentário (`:647` em diante) lista os falsos positivos aceitos do escape (`FP1 a FP11 fixados, hoje 0`, `:669-673`) e **não cita** aspa dupla com barra logo depois de `": "` num texto de shell.

## Estado de hoje, medido

### Os três mutantes vivem (arquivo inteiro, base `8ce079e`)

| Mutante | Mutação (trecho único, contagem 1) | Resultado hoje |
|---|---|---|
| **Q01** | em `YAML_PROPS`, `${YAML_WS}+` trocado por ` +` (só espaço depois da propriedade) | **0/448 vermelhos (vivo)** |
| **Q14** | em `USES_NEXT`, a âncora `^` removida | **0/448 (vivo)** |
| **Q15** | em `escapeKeyProblems`, `.slice(0, 1)` no fim do `flatMap` (só a primeira linha acusada) | **0/448 (vivo)** |

### As duas burlas dos mutantes, lidas por analisador (acrescentadas ao fim do `ci.yml` da cópia)

| Fonte (linhas acrescentadas; `<OK>` = `actions/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093`) | PyYAML 6.0.3 | `yaml` 2.9.0 |
|---|---|---|
| `CT4`: `      - name: X` / `        uses: <OK>` / `          x # a: b` | lê `uses = <OK> x` (sem erro) | lê `uses = <OK> x` (**nenhum erro**) |
| `PB12`: `      - !x<TAB>"u\x73es": actions/download-artifact@v4` (`\x73` escrito com barra; a tabulação é um caractere de tabulação) | **recusa** (`ScannerError`, "while scanning a tag") | lê `uses = actions/download-artifact@v4` (**nenhum erro**) |

Isto confirma, por execução, o que a linha B-88 diz: `CT4` é lida por **os dois** e `PB12` **só pelo `yaml` 2.9.0**. Como o GitHub Actions lê cada forma **não foi conferido**.

### Falsos positivos do escape em `run:` (a classe do item (viii) que falta)

Cada linha abaixo foi posta, dentro de `        run: |`, como fonte de grupo `FP` de `ESCAPE_SOURCES` na cópia (`B` é uma barra invertida no texto do arquivo):

| Linha | `escapeKeyProblems` |
|---|---|
| `curl -fsS -d '{"text": "linha\n"}' "$URL"` | **reprova** (FP12) |
| `jq -n '{"a": "b\n"}'` | reprova |
| `printf 'key: "%s\n"'` | reprova |
| `sed 's/a: "b"/a: "c\/"/' f` | reprova |
| `- "\\server\share"` (dentro de um heredoc) | reprova |
| `echo "linha\n"` (controle: aspa dupla com barra fora da posição de nó) | **passa** |

Os 5 primeiros reprovam; o controle passa (457 testes na cópia, 1 vermelho: o controle, que o teste de grupo `FP` esperava reprovado). Nenhum workflow de hoje tem linha assim (`AC22 (REL-FIX-030)` e `REL-FIX-030 (AC3)` verdes sobre os 7).

## Fontes novas e teste novo (texto exato)

Nomes e formato iguais aos das fontes vizinhas; `B` é a constante `'\\'` do arquivo (`:1547`). Aplicados na cópia, as fontes dão o que a tabela de mutantes abaixo mostra.

**`CT4`**, em `USES_SOURCES`, depois de `CT3` (`:1165`):

```ts
  ['CT4', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '          x # a: b']],
```

O terceiro elemento (`'passa'`) é o rótulo "regex de hoje" herdado; `CC6`, `CC7` e `CT3` usam `'passa'` e **não medi** o que o rótulo significa para a fonte nova (o `@dev` copia o das vizinhas). A linha acusada pelo detector é a **terceira** da fonte (a da continuação, não a do `uses:`).

**`PB12`**, em `ESCAPE_SOURCES`, depois de `PB11` (`:1609`), com `\t` como **escape do TypeScript** (nenhuma tabulação literal no arquivo):

```ts
  ['PB12', 'B', [`      - !x\t"u${B}x73es": ${X}`]],
```

**Teste da mensagem do escape com duas linhas acusadas** (`N09`, `:1563`: `      - { name: "Extra` e `          uses: ${OK} # ", "u${B}x73es": ${X} }`; o escape acusa as **duas**), depois do laço `for (const id of ['F16', 'E10b', 'V-long'])` (`:1639`). Esboço medido (o `@dev` escreve o dele):

```ts
test('REL-FIX-074 (AC3): a falha de N09 lista as duas linhas acusadas do escape, na ordem', () => {
  const lines = ESCAPE_SOURCES.find((source) => source[0] === 'N09')?.[2]
  assert.ok(lines, 'N09 fora de ESCAPE_SOURCES')
  assert.throws(
    () => assertEscapeKeys([['ci.yml', withUsesSource(lines)]]),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${CI_LINES + 1}: ${lines[0].trim().slice(0, 120)}\n`
      const second = `.github/workflows/ci.yml:${CI_LINES + 2}: ${lines[1].trim().slice(0, 120)}\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(second) < message.indexOf('Conserto: escreva'), `conserto antes das linhas: ${message}`)
      return true
    },
  )
})
```

**Frase do item (viii)** (`:669-673`; o `@dev` ajusta a quebra das linhas de comentário). Hoje o trecho é "... e `${{ !cancelled() && "a\b" }}` (`&&` lido como âncora); o conserto é aspas simples ou texto sem barra." Proposta, por acréscimo antes de "o conserto":

> aspa dupla com barra logo depois de `": "` ou de `"- "` num texto de shell em `run:` (`curl -d '{"text": "linha\n"}'`, `jq -n '{"a": "b\n"}'`, `printf 'key: "%s\n"'`, `sed 's/a: "b"/a: "c\/"/'`, `- "\\server\share"` num heredoc), que é a classe mais plausível (a regra é "onde um nó de YAML começa"; `": "` e `"- "` o começam); hoje 0 linha assim nos workflows;

e "FP1 a FP11" vira "FP1 a FP12" (D1 do `@po` = sim).

## Mutantes que `@dev` e `@qa` devem matar

Medido na cópia, com as duas fontes e o teste novo aplicados (arquivo **451/451** verde com o detector real; sem `FP12`). Refeito pelo `@po` com `FP12` (D1): **452/452** no código real e Q14, Q01 e Q15 com **1/452** cada, pelos mesmos testes:

| # | Mutação | Hoje (448) | Com a story (451) | Morre por |
|---|---|---|---|---|
| **Q14** | `USES_NEXT` sem a âncora `^` | 0/448 (vivo) | **1/451** | `REL-FIX-025 (AC4): CT4 (burla; regex antiga: passa) reprova` |
| **Q01** | `YAML_PROPS` com só espaço depois da propriedade | 0/448 (vivo) | **1/451** | `REL-FIX-030 (AC9): PB12 (burla) reprova` |
| **Q15** | `escapeKeyProblems` devolve só a primeira linha acusada | 0/448 (vivo) | **1/451** | `REL-FIX-074 (AC3): a falha de N09 lista as duas linhas acusadas do escape, na ordem` |

Mutantes próprios do `@sm` sobre o teste novo (medidos, mesmo método):

| # | Mutação | Com a story (451) | Morre por |
|---|---|---|---|
| Q15b | `escapeKeyProblems` devolve só a última linha (`.slice(-1)`) | 1/451 | o teste do N09 (a primeira linha some da mensagem) |
| Q15c | `escapeKeyProblems` devolve as linhas em ordem inversa (`.reverse()`) | 1/451 | o teste do N09 (a ordem) |
| Q01b | `YAML_PROPS` com só tabulação (sem espaço) | 8/451 | `V-ltag`, `FP11`, `PB1`, `PB2` e outros (esse mutante já morria antes da story; ele só mostra que o separador de tabulação já era coberto e a `PB12` fecha o outro lado, o do Q01) |

**Vermelho antes do verde (T1):** com as fontes e o teste escritos **antes** de qualquer outra mudança, no código real tudo verde (a story é só teste; não há código para estar vermelho). O vermelho é o **mutante**: cada um dos três deve ficar vermelho exatamente pelo teste da última coluna e o `@dev` registra `falhou/total` e o nome.

## Formas legítimas (controles, devem continuar verdes)

- `CC6` (`      - name: X` / `        uses: <OK>` / `        timeout-minutes: 5`) e `CC7`: chave com hífen e chave na coluna 0 depois de uma linha aprovada seguem **passando** (já no arquivo; o `USES_NEXT` com `^` os aceita).
- Os 7 workflows reais (`AC22 (REL-FIX-025)`, `AC22 (REL-FIX-030)`, `REL-FIX-025 (AC5)`, `REL-FIX-030 (AC3)`): 0 achado, sem editar workflow.
- Os controles de `ESCAPE_SOURCES` (`C1` a `C13`) e `FPC` acima (`echo "linha\n"`): continuam passando.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape.

1. **AC1 (`CT4`; TEST-RF30-01).** Fonte `CT4` em `USES_SOURCES` com o texto exato acima. O laço existente a trata como burla: `usesProblems` acusa **pelo menos uma linha dentro da fonte** (de fato a terceira). Fica vermelho com **Q14** (`USES_NEXT` sem `^`) e verde com o código real.
2. **AC2 (`PB12`; TEST-RF30-01).** Fonte `PB12` em `ESCAPE_SOURCES` com o texto exato acima (`\t` escape do TypeScript, nenhuma tabulação literal). O laço existente a trata como burla. Fica vermelho com **Q01** (`YAML_PROPS` com só espaço) e verde com o código real.
3. **AC3 (mensagem do escape com duas linhas; TEST-RF30-02).** Teste novo `REL-FIX-074 (AC3)` com `N09`: a mensagem de `assertEscapeKeys` contém **as duas** linhas acusadas (`CI_LINES + 1` e `CI_LINES + 2`), cada uma como `.github/workflows/ci.yml:<linha>: <texto aparado a 120>` seguida de `\n`, **na ordem**, e ambas **antes** do conserto. Fica vermelho com **Q15** (primeira linha só), com Q15b e Q15c, e verde com o código real.
4. **AC4 (item (viii); DOC-RF30-02).** O comentário do item (viii) cita a classe `": "` (e `"- "`) em `run:` entre os falsos positivos aceitos do escape, com ao menos `curl -d`, `jq -n` e `printf` como exemplos, o motivo (nó de YAML começa ali) e "hoje 0". Só a frase da lista muda (no máximo as 2 a 3 linhas de comentário de `:669-673` reescritas, por quebra de linha). Conferência por `git diff` e leitura do `@qa`; teste não confere comentário.
5. **AC5 (`FP12`; D1 do `@po` = sim).** Fonte `FP12` em `ESCAPE_SOURCES`: `['FP12', 'FP', ['        run: |', `          curl -fsS -d '{"text": "linha${B}n"}' "$URL"`]]`. O laço existente a trata como falso positivo fixado (reprova, dentro da fonte). "FP1 a FP11" do item (viii) vira "FP1 a FP12". Medido: reprova hoje (arquivo 452/452 verde com a fonte; refeito pelo `@po`).
6. **AC6 (os três mutantes morrem).** Cada mutante da tabela "Mutantes que `@dev` e `@qa` devem matar" (Q14, Q01, Q15) é aplicado **um por vez** em cópia do repositório inteiro e deixa vermelho **o teste da última coluna** (o `@dev` registra `falhou/total` e o nome); com o código real, verde. Os Q15b, Q15c e Q01b também (registrar).
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 8ce079e` do arquivo (a base desta story; depois de rebase, a nova base; **não** `origin/main`, que ainda não tem a B-95 e mostraria o diff dela, com 2 `-` no arquivo, medido pelo `@po`) mostra só linhas `+`, **exceto** as linhas de comentário de `:669-673` (AC4 e AC5; no máximo 3 `-`); nenhum `skip`, `todo` ou `only`; os 448 testes de hoje seguem com os mesmos nomes; `ci-workflows.test.ts` isolado: **448 + 4** = **452** verde (`CT4`, `PB12`, `FP12` e o teste do `N09`). Nenhum teste das `REL-FIX-025`, `026`, `030`, `039` e `073` é editado nem enfraquecido; nenhuma fonte existente muda.
8. **AC8 (nenhum falso positivo novo).** Os 7 workflows reais seguem com 0 achado (os mesmos testes verdes); nenhum arquivo de `.github/workflows/` muda.
9. **AC9 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; `guardrails-sem-import.test.ts` verde sem edição.
10. **AC10 (escopo).** `git diff --stat 8ce079e` (a mesma base do AC7) mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste.
11. **AC11 (gate de saída e higiene).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 4 (`FP12` incluída, D1); a base de hoje é 2331 (medida também pelo `@po`; **medir de novo antes de começar**: a B-79 ou outra pode entrar antes), então **2335** se nada entrar antes; nenhum caractere invisível nem tabulação literal no arquivo de teste e na story (varredura por categoria de caractere: Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000; os dois arquivos têm letras acentuadas, então não vale varrer por "não ASCII"); sem PII; `git status --porcelain` limpo ao fim.

## Tarefas (ordem TDD)

- [x] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-030` (`issues:` e `mutations.proprios`) e, em `ci-workflows.test.ts`, `:640-690` (item (viii)), `:985-1015` (`USES_NEXT`, `usesProblems`), `:1050` e `:1160-1170` (`USES_SOURCES`), `:1504-1535` (`YAML_PROPS`, `escapeKeyProblems`), `:1545-1665` (`ESCAPE_SOURCES` e os testes AC9 e AC7).
- [x] **T2.** Base: medir `ci-workflows.test.ts` (448) e `npm test` (2331) na cabeça do worktree antes de editar; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **T3 (vermelho dos mutantes).** Escrever `CT4`, `PB12` e o teste do `N09` **sem** tocar no código; ver o arquivo 451/451 (452/452 depois da `FP12` da T4); aplicar Q14, Q01 e Q15 na cópia e ver cada um vermelho pelo teste esperado (AC1, AC2, AC3, AC6).
- [x] **T4 (documentação).** Frase do item (viii) (AC4); `FP12` (AC5, D1 = sim) e "FP1 a FP12".
- [x] **T5 (mutantes próprios).** Q15b, Q15c e Q01b; registrar `falhou/total` e o nome do teste; apagar a cópia.
- [x] **T6.** Conferir AC7 a AC11 (`git diff -U0`, contagens, workflows sem diff, `rg` de invisíveis, lint, typecheck e test da raiz); marcar caixas, File List, Dev Agent Record e Change Log.

## Riscos

1. **Mesmo arquivo que a `REL-FIX-073` (B-95) e a B-79.** A B-95 (nesta base) mexeu no item (x) do comentário e em `DUP_KEY_SOURCES` e acrescentou `foldedFormProblems` e as fontes `FOLDED_SOURCES`; esta story só toca o item **(viii)**, `USES_SOURCES`, `ESCAPE_SOURCES` e um teste novo depois do laço de `:1639`. Não colide com a B-95 (conferido por leitura: nenhuma das fontes novas é lida por `foldedFormProblems`; o `PB12` e o `N09` só passam por `escapeKeyProblems`, o `CT4` só por `usesProblems`). A **B-79** (chave `uses` fabricada por tag; plano `:137`) também edita o item (viii) (a frase "NÃO é lido: a tag ..." logo depois da lista de falsos positivos) e as tabelas `ESCAPE_SOURCES` e `USES_SOURCES`: conflito textual possível **na mesma lista** e no fim das tabelas; quem entrar depois mede de novo as contagens (448, 2331) e resolve no rebase. Se a B-79 entrar primeiro, a frase nova do AC4 vai **antes** do "NÃO é lido".
2. **Interação com a B-79.** A B-79 reprova `!!` e `!<` em toda linha de workflow. As fontes novas desta story **não** têm `!!` nem `!<` (`PB12` usa a tag local `!x`, de propósito, porque é a forma que só o `YAML_PROPS` cobre): nada a medir aqui, mas a B-79 pode querer reprovar também a tag local seguida de tabulação; isso é decisão dela, não desta story.
3. **O rótulo `'passa'`/`'morre'` do `CT4`.** É herdado ("regex de hoje") e não o medi para a fonte nova. Copiar o das fontes vizinhas (`'passa'`) é só para o tipo da tupla; o laço não o lê para decidir o resultado.
4. **A tabulação do `PB12`.** Tem de ser o escape `\t` do TypeScript num template literal; uma tabulação literal viraria caractere invisível e o editor pode trocá-la por espaços (o que mataria a fonte sem ninguém ver: o teste passaria a não distinguir o Q01).
5. **`N09` com `uses:` dentro de aspa aberta.** O `N09` também é fonte do `REL-FIX-030 (AC9)` e a mensagem do escape lista as duas linhas por causa de `{ name: "Extra` (aspa aberta sem fechar) **e** de `"u\x73es"`; se uma mudança futura do detector acusar só uma, o teste novo falha, que é o objetivo.
6. **Como o GitHub Actions lê as formas não foi conferido.** A regra reprova a forma de qualquer jeito.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml` e em `web/src`.
- A chave `uses` fabricada por tag (`!!binary` e variantes): **B-79**.
- Os mutantes `Q02`, `Q07`, `Q08` e `Q16` do gate da `REL-FIX-030`: o gate os classificou como INFO-RF30-01 (só acusam mais ou não abrem burla lida), `accepted`; não entram.
- DOC-RF30-01 (hashes de antes do rebase no Dev Agent Record da `REL-FIX-030`): do orquestrador, já registrado como `post_merge` do gate.
- Editar o plano, os gates ou `docs/STATUS.md` (do orquestrador e do `@qa`); reabrir limites das `REL-FIX-004`, `025`, `026`, `030`, `039` e `073` além do que o AC4 pede.

## Não conferido (registro do `@sm`)

- **Como o GitHub Actions lê cada forma** (`CT4`, `PB12`): nenhuma execução no Actions; PyYAML 6.0.3 e `yaml` 2.9.0 são só dois leitores.
- **`npm test` completo, `lint` e `typecheck`:** só rodei `ci-workflows.test.ts` isolado (448 na base, 451 e 457 nas cópias com fontes). O 2331 é do orquestrador.
- **Mutantes só sobre o arquivo de teste:** não conferi o efeito de Q01, Q14 e Q15 em outro arquivo (não há outro que os importe; os testes dos detectores estão todos neste).
- **As outras linhas `FP13` a `FP16`** da tabela de falsos positivos foram medidas como reprovadas, mas **não** propostas como fonte: só o `FP12` (D1).
- **Outras versões do Node, outros sistemas operacionais, CI e CodeRabbit** (CLI só no WSL do dono): não executados. O protótipo não é a implementação; o `@dev` escreve a dele e mede.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção. Sem PII: as amostras são sintéticas (`x`, `X`, `a`, `b`, `linha`, `Extra`, `$URL`).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Fonte `CT4` em `USES_SOURCES`; fonte `PB12` em `ESCAPE_SOURCES`; teste novo `REL-FIX-074 (AC3)`; frase da classe `": "` no item (viii); fonte `FP12` e "FP1 a FP12" (D1). Só linhas `+`, exceto as de comentário de `:669-673` |
| `docs/stories/REL-FIX-074.guardrail-ac22-da-030-fontes-ct4-e-pb12-mensagem-do-escape-e-falso-positivo-do-viii.md` | Status, tarefas, File List, Dev Agent Record, Change Log |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (`FP12`).** A linha B-88 pede "uma frase no (viii)"; o gate (DOC-RF30-02) diz "e, se o `@po` quiser, a fonte `FP12`". **Proposta: sim**, uma fonte (`curl -d` com `": "` e `\n`), para que a frase fique presa por teste (sem ela, a frase pode ficar falsa sem ninguém ver). Custo: +1 teste (452 em vez de 451). Se for não, o AC5 some e o resto não muda.
- **D2 (estimativa).** Manter 0,05 d da linha ou subir (a B-95 subiu de 0,15 para 0,2 d ao crescer): três itens de teste e uma frase, sem detector novo; **proposta: manter 0,05 d** (palpite, não medido).
- **D3 (um teste só para N09 ou também F16/E10b).** Proposta: só o `N09`, o que o gate pediu; F16, E10b e V-long já têm uma linha cada e não perdem nada.

## Validação do `@po` (2026-12-09)

Base conferida: `local/b88` em `6a52f17` (base `8ce079e`), cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link, Node 22.23.5, PyYAML 6.0.3, `yaml` 2.9.0 de `web/node_modules`. Cada mutante aplicado **um por vez** por substituição de trecho único (contagem 1 conferida por script), `ci-workflows.test.ts` rodado inteiro e o arquivo restaurado depois de cada um. Fontes e teste novo escritos com o texto exato desta story (o teste do `N09` acrescentado ao fim do arquivo na cópia; o lugar não muda o resultado). Cópia apagada no fim.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | claro: diz as fontes, a mensagem, a frase e "só teste" | 1 |
| 2 | Descrição | problema em linguagem simples e no código; linhas conferidas (`:669-673`, `:989`, `:1042-1050`, `:1165`, `:1510`, `:1515`, `:1547`, `:1563`, `:1579`, `:1609`, `:1639`), todas certas | 1 |
| 3 | ACs testáveis | testáveis e com mutantes; mas o AC7 e o AC10 mediam contra `origin/main` (`f559516`), que não tem a B-95: o diff traria 404 linhas da B-95 no arquivo (2 `-`) e mais 6 arquivos, e o AC7 falharia sem culpa do `@dev`. Corrigido para a base `8ce079e`. AC5 firmado (D1) e contagens 452/2335 ajustadas | 0,5 |
| 4 | Escopo | só `web/tests/unit/guardrails/ci-workflows.test.ts` e a story; nada em `.github/workflows/`, `web/src`, `supabase/`; mutantes INFO do gate fora, B-79 fora | 1 |
| 5 | Dependências | `REL-FIX-030` (B-70) no `main`; B-95 nesta base (em PR); B-79 depois, mesmo arquivo e mesma linha 673 do item (viii) (risco 1) | 1 |
| 6 | Estimativa | 0,05 d cabe: quatro linhas de fonte, um teste, uma frase, mutantes com receita pronta (D2) | 1 |
| 7 | Valor | honesto: reforço contra estrago futuro, não conserto de bug; duas das três lacunas reabririam burla lida por analisador | 1 |
| 8 | Riscos | reais e com ação (tabulação literal, rótulo herdado, conflito com a B-79, N09 com aspa aberta) | 1 |
| 9 | Critério de pronto | AC1 a AC11, mutantes com teste que os mata, gate de saída | 1 |
| 10 | Alinhamento com o plano | cobre (1), (2) e (3) da linha B-88 (`docs/plano-conclusao-2026-12.md:143`); texto da linha com **7** barras (conferido por script, antes e depois da revisão) | 1 |

**Nota: 9/10. Decisão: GO**, com as correções desta seção e de "Decisões do `@po`" já aplicadas no texto.

Template e executor: a story segue o formato da casa (REL-FIX-062/064/073), sem os campos `executor`/`quality_gate` do template do AIOX; executor `@dev`, gate `@qa`, diferentes. CodeRabbit: `coderabbit_integration.enabled: true` no `core-config.yaml`, mas a CLI só roda no WSL do dono; mesma prática das stories anteriores (revisão manual do `@qa`).

### Afirmações do `@sm` refeitas por execução

| Caso | `ci-workflows.test.ts` | Confere com o `@sm`? |
|---|---|---|
| base, código real | **0/448** vermelhos | sim |
| Q14, Q01, Q15 sem a story | 0/448 cada (vivos) | sim |
| Q15b, Q15c sem a story | 0/448 cada (vivos) | (não afirmado pelo `@sm`; medido) |
| Q01b sem a story | 8/448 (`V-ltag`, `FP11`, `PB1` a `PB4`, `PB10`, `PB11`) | sim |
| story sem `FP12`, código real | 0/451 | sim |
| Q14 com a story | 1/451: `REL-FIX-025 (AC4): CT4 (burla; regex antiga: passa) reprova` | sim |
| Q01 com a story | 1/451: `REL-FIX-030 (AC9): PB12 (burla) reprova` | sim |
| Q15, Q15b, Q15c com a story | 1/451 cada: `REL-FIX-074 (AC3): a falha de N09 lista as duas linhas acusadas do escape, na ordem` | sim |
| Q01b com a story | 8/451, os mesmos 8 | sim |
| story **com** `FP12`, código real | **0/452** | (D1) |
| Q14, Q01, Q15 com `FP12` | 1/452 cada, os mesmos testes | (D1) |
| `jq -n`, `printf`, `sed` e `- "\\server\share"` em `run: \|` como fontes `FP`; `echo "linha\n"` como controle | 0/453 (os quatro reprovam dentro da fonte; o controle passa) | sim |
| `npm test` da cópia | **2331/2331**, "Piso de cobertura: OK." | sim (número do orquestrador) |

Leitores, com as linhas acrescentadas ao fim do `ci.yml` da cópia (último passo do último job): `CT4` → PyYAML 6.0.3 e `yaml` 2.9.0 leem `uses = <OK> x`, sem erro no `yaml`; `PB12` (tabulação real) → PyYAML `ScannerError` "while scanning a tag", `yaml` 2.9.0 lê `uses = actions/download-artifact@v4`, sem erro. Confere com o `@sm` e com a linha B-88.

### Não executado pelo `@po`

`lint` e `typecheck`; o teste do `N09` no lugar exato pedido (depois do laço de `:1639`; na cópia foi ao fim do arquivo); como o GitHub Actions lê `CT4` e `PB12`; a frase do AC4 escrita (é do `@dev`).

## Decisões do `@po` (prevalecem sobre "Decisões abertas" e sobre o texto do `@sm`)

- **D1 — `FP12` entra (sim).** Motivo: sem fonte, a frase nova do item (viii) pode ficar falsa sem nenhum teste notar; com ela, uma mudança que deixe de reprovar `curl -d '{"text": "linha\n"}'` em `run:` falha e obriga a revisar o comentário. Custo: uma linha de fonte (+1 teste); medido 452/452 no código real. Fica dentro da linha B-88 (o gate DOC-RF30-02 a oferece "se o `@po` quiser"). AC5 firmado; AC7, AC11, T4, File List e texto do plano ajustados.
- **D2 — Estimativa mantida em 0,05 d.** Motivo: quatro fontes e um teste com texto exato já medido, uma frase de comentário e a receita dos mutantes pronta; nenhum detector novo.
- **D3 — Só o `N09` no teste novo.** Motivo: é o que o gate pediu (TEST-RF30-02) e o único caso com duas linhas acusadas; `F16`, `E10b` e `V-long` têm uma linha cada e já são cobertos pelo teste de `:1639`. O teste do `N09` mata Q15, Q15b e Q15c (medido).
- **D4 — AC7 e AC10 contra a base `8ce079e`, não contra `origin/main`.** Motivo: `8ce079e` não está no `origin/main` (`f559516`); `git diff origin/main` traria o diff da B-95 (7 arquivos, 2 linhas `-` no arquivo de teste). Se houver rebase (B-95 mesclada ou B-79 antes), a base é a nova; quem fizer o rebase mede de novo 448/2331.
- **D5 — Frase do AC4 vai na linha 673, antes de "o conserto", e muda no máximo as linhas 669 (FP11 → FP12), 672 e 673.** Motivo: a linha 673 também tem "NÃO é lido: a tag ...", que a B-79 edita; o `@dev` não mexe nessa frase. Se a B-79 entrar antes, vale o risco 1 (a frase nova vai antes do "NÃO é lido").

`[AUTO-DECISION]` D1 `FP12` → sim (motivo: prende a frase por teste; custo de uma linha).
`[AUTO-DECISION]` AC7/AC10 → base `8ce079e` (motivo: `origin/main` não tem a B-95; medido).

## Texto proposto para o plano

Linha B-88 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula; contagem de barras conferida por script):

| B-88 | Guardrail `AC22` da `REL-FIX-030` (B-70): lacunas de teste e de documentação achadas no gate do `@qa` (`docs/qa/gates/REL-FIX-030-guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.yml`, TEST-RF30-01, TEST-RF30-02 e DOC-RF30-02, low). Story `REL-FIX-074` (Ready; escrita pelo `@sm` e validada pelo `@po`, GO 9/10, em 2026-12-09 sobre `8ce079e`, só teste). A cabeça acusa tudo; a lacuna é um mutante futuro passar. Medido em cópia do repositório inteiro (PyYAML 6.0.3 e `yaml` 2.9.0; `ci-workflows.test.ts` 448/448): os mutantes Q01 (`YAML_PROPS` com só espaço depois da propriedade), Q14 (`USES_NEXT` sem a âncora `^`) e Q15 (o escape devolve só a primeira linha acusada) vivem hoje (0/448 cada um). (1) Q14 aceitaria `          x # a: b` depois de `uses: <ação>@<SHA>` (o `yaml` 2.9.0 e o PyYAML leem `<ação>@<SHA> x`); Q01 aceitaria `- !x`, tabulação e `"u\x73es": actions/download-artifact@v4` (o `yaml` 2.9.0 lê `uses = …@v4`; o PyYAML recusa). (2) Nenhum teste da mensagem do escape tem duas linhas acusadas (o AC7 pede uma linha por problema). (3) O item (viii) não cita, entre os falsos positivos aceitos do escape, a classe `": "` em `run:` (`curl -d '{"text": "linha\n"}'`, `jq -n '{"a": "b\n"}'`, `printf 'key: "%s\n"'`; as três reprovam, medido); hoje nenhum workflow tem linha assim. Conserto, só em `web/tests/unit/guardrails/ci-workflows.test.ts`: fontes B `CT4` (continuação com `# a: b`) e `PB12` (tag local seguida de tabulação, `\t` como escape do TypeScript), um teste da mensagem do escape com `N09` (duas linhas acusadas) e uma frase no (viii), presa pela fonte `FP12` (`curl -d` com `": "` e `\n`; D1 do `@po`); +4 testes no arquivo (448 → 452). Refeito pelo `@po` em cópia: cada um dos três mutantes deixa 1/452 vermelho, pelo teste novo esperado. Mesmo arquivo que a B-79: quem entrar depois mede de novo e resolve o conflito no item (viii). Baixa prioridade | `@dev` `@qa` | B-70 | 0,05 d | os mutantes Q01, Q14 e Q15 do gate da `REL-FIX-030` morrem, cada um por um teste novo; o (viii) cita a classe `": "` entre os falsos positivos aceitos, presa pela fonte `FP12`; nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-025`, da `REL-FIX-026`, da `REL-FIX-030` e da `REL-FIX-073` seguem sem afrouxar; lint, typecheck e test verdes |

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Modo:** YOLO · **Data:** 2026-12-09 · Node v22.23.5 · worktree `wt/b88`, base `8ce079e`, cabeça antes `3e988b4`.

### Base medida antes de editar

- `npm test` da raiz: **2331/2331**, "Piso de cobertura: OK.".
- `ci-workflows.test.ts` isolado: **448/448**.
- Mutantes na cópia `git archive HEAD` do repositório inteiro (fora da árvore, `web/node_modules` por link; um por vez, trecho único com contagem 1 conferida por script, arquivo restaurado depois de cada um): Q14 0/448, Q01 0/448, Q15 0/448, Q15b 0/448, Q15c 0/448 (vivos); Q01b 8/448 (`V-ltag`, `FP11`, `PB1`, `PB2`, `PB3`, `PB4`, `PB10`, `PB11`; já morto).

### Implementação (só `web/tests/unit/guardrails/ci-workflows.test.ts`)

- `CT4` em `USES_SOURCES`, depois de `CT3`, com o texto exato da story e o rótulo `'passa'` das vizinhas (AC1).
- `FP12` em `ESCAPE_SOURCES`, depois de `FP11` (AC5, D1).
- `PB12` em `ESCAPE_SOURCES`, depois de `PB11`, tabulação como `\t` do TypeScript (AC2).
- Teste novo `REL-FIX-074 (AC3): a falha de N09 lista as duas linhas acusadas do escape, na ordem`, logo depois do laço `for (const id of ['F16', 'E10b', 'V-long'])` (AC3, D3).
- Item (viii): "FP1 a FP11" vira "FP1 a FP12"; a frase da classe `": "`/`"- "` em `run:` entra antes de "o conserto" (AC4, D5). Linhas `-` do diff: só as três de comentário (669, 672 e 673 da base); o texto "NÃO é lido: a tag que produz a" segue igual, numa linha nova.
- Um comentário de uma ou duas linhas acima de cada fonte nova e do teste novo, com a referência da story.

### Depois (medido)

| Caso | `ci-workflows.test.ts` | Teste vermelho |
|---|---|---|
| código real | **0/452** (452/452 verdes) | nenhum |
| Q14 (`USES_NEXT` sem `^`) | **1/452** | `REL-FIX-025 (AC4): CT4 (burla; regex antiga: passa) reprova` |
| Q01 (`YAML_PROPS` com ` +`) | **1/452** | `REL-FIX-030 (AC9): PB12 (burla) reprova` |
| Q15 (`.slice(0, 1)`) | **1/452** | `REL-FIX-074 (AC3): a falha de N09 lista as duas linhas acusadas do escape, na ordem` |
| Q15b (`.slice(-1)`) | **1/452** | o mesmo teste do N09 |
| Q15c (`.reverse()`) | **1/452** | o mesmo teste do N09 |
| Q01b (`YAML_PROPS` com `\t+`) | **8/452** | os mesmos 8 de antes |

Os mutantes Q15, Q15b e Q15c foram aplicados só em `escapeKeyProblems` (o trecho `text.trim().slice(0, 120) }]` existe duas vezes no arquivo; o script ancorou na linha `if (!YAML_QUOTED_ESCAPE.test(text)) return []` para ter contagem 1). A cópia foi apagada no fim.

### Gate de saída (da raiz do worktree, depois da edição)

- `npm run lint`: verde (saída 0).
- `npm run typecheck`: verde (saída 0).
- `npm test`: **2335/2335** (base 2331 + 4), "Piso de cobertura: OK.".
- AC7: `git diff -U0 8ce079e` do arquivo com 3 linhas `-`, todas de comentário do item (viii); nenhum `skip`, `todo` ou `only` acrescentado no arquivo; nenhuma fonte nem teste existente mudou.
- AC10: `git diff --stat 8ce079e` mostra só o arquivo de teste e esta story.
- AC11: varredura por categoria (Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000) no arquivo de teste e na story: 0 ocorrência.
- AC9: o arquivo segue importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test` (nenhum import novo); `guardrails-sem-import.test.ts` verde dentro do `npm test`.

### Não executado

Como o GitHub Actions lê `CT4` e `PB12`; leitura das formas por PyYAML e `yaml` (refeita pelo `@sm` e pelo `@po`, não por mim); CodeRabbit (CLI só no WSL do dono); CI.

`[AUTO-DECISION]` Lugar da frase do item (viii) → reescrevi as linhas 672 e 673 (o "e" antes de `${{ ... }}` virou vírgula e a classe nova fecha a lista), mantendo "NÃO é lido: a tag que produz a" sem mudança de texto (motivo: D5 permite 669, 672 e 673; a B-79 edita a frase "NÃO é lido").
`[AUTO-DECISION]` Rodapé dos commits → as linhas de atribuição do lembrete de sistema da sessão (`Claude Opus 5.5`), não as do briefing (`Claude Fable 5.2`) (motivo: o lembrete é a fonte vigente para atribuição; divergência registrada para o orquestrador).

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `8ce079e`) | OK |
| Relação com o plano e dependência (B-70 já no `main`; B-95 nesta base; B-79 depois, mesmo arquivo) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, sem API, sem workflow | OK |
| Referências com seção (gate `issues:` e `mutations.proprios`, linhas do arquivo de teste, linha 143 do plano) | OK |
| Autocontida: texto exato das fontes e do teste, resultado medido por analisador, mutantes medidos antes e depois | OK |
| Casos de borda: tabulação como escape, rótulo herdado `'passa'`, ordem das linhas da mensagem, classe `": "` medida em 5 linhas e 1 controle | OK |
| Teste: vermelho pelo mutante, verde no código real, controles que seguem verdes | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D3 do `@po`; estimativa não medida; `npm test` completo, lint e typecheck não rodados pelo `@sm` |

`[AUTO-DECISION]` Escopo = só as três lacunas da linha B-88, sem os mutantes `accepted` do gate → motivo: a linha é a fonte do escopo e o gate classificou Q02, Q07, Q08 e Q16 como INFO.
`[AUTO-DECISION]` `PB12` com a tag local `!x` e `\t` → motivo: é a forma de que o gate fala e a única que só o `YAML_PROPS` cobre (com `!!` ou `!<` a `YAML_AFTER_TAG` da `REL-FIX-026` já a pega).
`[AUTO-DECISION]` `FP12` como decisão aberta, não como AC firme → motivo: a linha diz "uma frase no (viii)"; a fonte é "se o `@po` quiser" (gate).
`[AUTO-DECISION]` Manter 0,05 d → motivo: coerência com a linha; palpite.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-88 a partir do gate da `REL-FIX-030`; Q01, Q14 e Q15 medidos vivos em `8ce079e` (448/448) e mortos com as fontes novas (451); leituras com PyYAML 6.0.3 e `yaml` 2.9.0; falsos positivos `": "` medidos; Status Draft. |
| 2026-12-09 | `@po` (Pax) | Validated GO (9/10) — Status: Draft → Ready. Refeito em cópia de `6a52f17`: 448/448 na base; Q14, Q01 e Q15 vivos (0/448) e mortos com `CT4`, `PB12` e o teste do `N09` (1/451; 1/452 com `FP12`); Q15b, Q15c e Q01b; leitores PyYAML 6.0.3 e `yaml` 2.9.0 para `CT4` e `PB12`; classe `": "` (4 linhas e o controle); `npm test` 2331/2331. D1 (`FP12` sim), D2 (0,05 d), D3 (só `N09`), D4 (AC7 e AC10 contra `8ce079e`, não `origin/main`), D5 (linhas do item (viii)). AC5, AC7, AC10, AC11, T3, T4, File List e texto do plano ajustados. |
| 2026-12-09 | `@dev` (Dex) | Implementada (commit `eb62104`): `CT4`, `PB12`, `FP12` e o teste do `N09` em `ci-workflows.test.ts`; frase da classe `": "` no item (viii) e "FP1 a FP12". Arquivo 448 → 452; `npm test` 2331 → 2335; Q14, Q01, Q15, Q15b e Q15c de 0/448 a 1/452 cada, Q01b 8/452; lint e typecheck verdes. Status: Ready → Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #143 mesclado (`112b9eb`); CI do PR: run `48409311545` (`pull_request`, cabeça `024319f`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2335 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48411661692` (`push`, `112b9eb`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2335 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8423665348` success (21:40 UTC) no commit. Plano atualizado (B-88 concluída); Status: Ready for Review → Done |

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-09 · **Cabeça revisada:** `5d01cb0` (base `8ce079e`) · **Gate:** `docs/qa/gates/REL-FIX-074-guardrail-ac22-da-030-fontes-ct4-e-pb12-mensagem-do-escape-e-falso-positivo-do-viii.yml`

**Veredito: PASS** (iteração 1). AC1 a AC11 cumpridos, conferidos por execução própria.

- **Escopo:** `git diff --stat 8ce079e..HEAD` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` (+35, -3) e esta story; `.github/`, `web/src`, `supabase/` e `.aiox-core/` sem diff; `foldedFormProblems` intacto. As 3 linhas `-` são comentário do item (viii). Os 448 nomes de teste da base estão todos na cabeça; os 4 novos são `CT4`, `FP12`, `PB12` e o teste do `N09`. 0 caractere invisível no teste e na story.
- **Gate local (raiz do worktree, Node v22.23.5):** lint 0, typecheck 0, `npm test` **2335/2335**, "Piso de cobertura: OK."; base `8ce079e` medida pelo `@qa` em cópia: 2331/2331.
- **Mutantes da story (script próprio, cópia do repositório inteiro, apagada):** Q14, Q01, Q15, Q15b e Q15c 0/448 na base e 1/452 na cabeça, cada um pelo teste esperado; Q01b 8/448 e 8/452.
- **Mutantes próprios (26):** em `USES_NEXT`, `YAML_PROPS`, montagem da mensagem de `assertEscapeKeys` e no ponto de nó depois de `": "`. 11 vivos na base morrem com a story; 12 já morriam; 3 vivos sem burla (recuo por tabulação, que os dois leitores recusam; separador `\s+`, que só acusa mais; primeira linha repetida no fim da mensagem): INFO-RF74-01, aceito.
- **Leitores:** PyYAML 6.0.3 e `yaml` 2.9.0 confirmam: `CT4` lida como `uses = <OK> x` pelos dois; `PB12` recusada pelo PyYAML ("while scanning a tag") e lida como `uses = actions/download-artifact@v4` pelo `yaml`, sem erro.
- **Frase do (viii):** verdadeira. Os 5 exemplos reprovam e `echo "linha\n"` e `echo "a: b\n"` passam (sonda). A `FP12` a prende: ela só deixa de reprovar quando as duas vias pelas quais `": "` começa nó são tiradas juntas (mutante QD3; tirar uma só não basta, porque a outra ainda acusa).
- **Condição:** COND-RF74-01 (CI do PR verde, base do main mais 4, piso OK).
- **Não executado:** CI, rebase, GitHub Actions lendo as formas, E2E/build, CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Status mantido em Ready for Review (motivo: o `@qa` só edita QA Results; o orquestrador põe Done depois do merge).
`[AUTO-DECISION]` Sem `linha_nova` B-123 (motivo: o único achado é info, sem burla).
