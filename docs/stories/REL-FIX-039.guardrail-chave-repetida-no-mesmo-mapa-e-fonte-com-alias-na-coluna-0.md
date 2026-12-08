# REL-FIX-039 — Guardrail de CI: chave repetida no mesmo mapa e fontes `- *z` / `- &z` na coluna 0 (só teste)

**Status:** Done (2026-12-08; mesclada pelo PR #104, merge `4a56be9`; gate do `@qa` CONCERNS, não bloqueante, com adiamento para a B-95 por decisão do `@po`; CI do PR: run `47967812478` (`pull_request`, cabeça `387bb4a`, tentativa 1): 11 jobs success e 1 skipped; 1 teste repetido (smoke do Firefox, "two tabs save same revision", B-26), que o PR não toca; "Quality Gates" com 1959 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** endurecimento de guardrail de CI, só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-71** de `docs/plano-conclusao-2026-12.md:129`; achados `TEST-RF26-05` e `TEST-RF26-06` do gate `docs/qa/gates/REL-FIX-026-guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.yml` (`issues:` em `:290-320`; mutante N04 em `:208`; DUP e MS1 em `:296-307`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,2 d** (D4 do `@po`; a linha do plano dizia 0,1 d e o `@sm` propôs 0,15 d). Baixa prioridade.
**Dependência:** `REL-FIX-026` (B-52), Done e no `main`. Árvore do levantamento: `main` em `54158ba`.
**Numeração:** `REL-FIX-039` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem mudança em workflow.** Só cresce o arquivo `web/tests/unit/guardrails/ci-workflows.test.ts`.

## Problema

### Em linguagem simples (para o dono)

Os workflows do GitHub Actions são as receitas que rodam sozinhas a cada alteração do site. Os nossos testes de CI leem essas receitas **como texto** e conferem regras de segurança, por exemplo: "toda cópia do código para o servidor de testes tem de dizer `persist-credentials: false`", que impede que a chave de acesso ao repositório fique gravada no disco do servidor.

Dois buracos pequenos foram achados na revisão da `REL-FIX-026`:

1. **Linha escrita duas vezes.** Se alguém escrever `persist-credentials: false` e, logo abaixo, `persist-credentials: true`, o teste olha, vê o `false` e aprova. Mas, na hora de executar, o leitor de YAML usa **a última** e a chave de acesso ficaria gravada. O texto mostra uma regra que não vale. Hoje nenhum workflow faz isso; o risco é uma edição futura (ou um erro de copiar e colar) passar com o CI verde. Medi que o mesmo vale para a regra do Node (`node-version`) e que repetir o bloco inteiro `with:` também apaga a proteção sem o teste perceber.
2. **Um tipo de teste nunca é exercitado.** O guardrail que proíbe atalhos de YAML (`&nome`, `*nome`) tem uma peça, o `^` (começo da linha) antes do `-`, que, se for apagada por engano numa mudança futura, **não faz nenhum teste falhar**, porque nenhuma amostra de teste começa a linha com `- *z`. É uma lacuna de teste do teste, não um defeito dos workflows.

### No código (conferido por leitura e por execução em cópia `git archive HEAD` de `54158ba`, Node 22.23.5)

Arquivo único: `web/tests/unit/guardrails/ci-workflows.test.ts` (1624 linhas, 40 chamadas `test(` no arquivo; **354 testes** rodados, contando os gerados por laço).

- **G2** (`:812-826`): `stepWith` (`:731`) recorta o **primeiro** `with:` do passo (`/^ {8}with:\n((?: {10}.*\n?)*)/m`) e exige uma linha `^ {10}persist-credentials: false(?:\s+#.*)?$` (`:820`). Basta **uma** linha assim; não conta quantas existem nem olha o que vem depois.
- **G3** (`:828-844`): `stepWith(...).match(/^ {10}node-version:(.*)$/m)` (`:834`) pega a **primeira** ocorrência.
- **G4** (`:846-857`, `smokeMatrixProjects` `:771-796`): lê o `include` da matriz por texto, sem olhar chave repetida.
- **AC22 da REL-FIX-026** (`yamlRefProblems`, `:1223-1229`; `YAML_AFTER_BLOCK` em `:1206`): reprova `&nome`, `*nome` e `<<:` em posição de nó. A posição "depois de `- `" é o lookbehind `(?<=(?:^|[\s\u0085-])[-?])` de `:1206`; o `^|` é o que cobre o `-` na coluna 0.
- **Autoteste da 026** (`YAML_REF_SOURCES`, `:1255-1377`): cada fonte é acrescentada ao fim do `ci.yml` real por `withUsesSource` (`:1003`) e `CI_LINES` (`:1002`). Nenhuma fonte tem `- *z` nem `- &z` na coluna 0 (ids usados: A1 a A66, C1 a C25, FP1 a FP9 e variantes; o maior de `A` é A66).
- Nenhum teste do arquivo detecta chave repetida no mesmo mapa. `ls .github/workflows`: `ci.yml`, `deploy-edge-function.yml`, `schema-drift.yml`, `staging.yml`, `supabase-keep-alive.yml`.

Imports de execução do arquivo hoje (`:6-9`): `node:assert/strict`, `node:fs` (`existsSync`, `readdirSync`, `readFileSync`), `node:path` (`resolve`) e `node:test`. **O arquivo não importa `typescript`**, embora o cabeçalho e `guardrails-sem-import.test.ts:14` (`ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/`) permitam `node:*` e `typescript`. O pacote `yaml` (dependência `^2.9.0` de `web/package.json:63`) **não pode** ser importado por um guardrail: reprova no `guardrails-sem-import`. Logo, a leitura de chave repetida tem de ser **por texto**.

### Reprodução por execução (cópia fora da árvore, evidências em `/tmp/claude-0/s/933048846366/scratchpad/sm-b71/`)

Base: `ci-workflows.test.ts` **354/354 verdes**; suíte inteira `node --test "tests/unit/**/*.test.ts"` **1871/1871**.

| Id | Mutação no `ci.yml` (cópia) | `ci-workflows.test.ts` | O que o PyYAML 6.0.3 lê | O que o `yaml` 2.9.0 lê |
|---|---|---|---|---|
| **DUP** | `persist-credentials: true` logo abaixo do `false`, mesmo recuo, no checkout do job `build` (`ci.yml:122`) | **354/354 passa**; na cópia: `eslint` do arquivo sai 0, `tsc --noEmit` sai 0, suíte inteira **1871/1871** | `with: {'persist-credentials': True}` | recusa: `DUPLICATE_KEY` na linha 123 (`parse` lança "Map keys must be unique"); com `uniqueKeys: false` lê `true` |
| **MS1** | merge escrito sem alias: `!!merge m: {` / `persist-credentials: false` / `}` / `persist-credentials: true` | **354/354 passa** | `True` | recusa (`BAD_INDENT` e outros, `DUPLICATE_KEY` na linha 129) |
| **W3** | segundo `with:` no mesmo passo (`with:` / `fetch-depth: 1`) depois do primeiro | **354/354 passa** | `with: {'fetch-depth': 1}`: **sem** `persist-credentials`, e o padrão do `actions/checkout` grava o token | não medido |
| **W4** | segundo `node-version: '18.0.0'` abaixo do `'22.18.0'` no setup-node do `build` | **354/354 passa** | `node-version: '18.0.0'` | não medido |
| **W5** | `persist-credentials: true` escrito depois de um CR (`\r`) na mesma linha física do `false` | **354/354 passa** | `True` | lê como chave em bloco estranha (`BLOCK_AS_IMPLICIT_KEY`), não como duas chaves |
| **W6** | o mesmo com U+2028 | **354/354 passa** | `True` | idem W5 |
| (controle) | `permissions:` repetida no topo | **1 falha**: `AC22: permissions explícitas no topo; nenhuma permissão de escrita` | — | — |

Resposta direta à pergunta do briefing: **sim**, DUP passa hoje no arquivo de teste inteiro, em `lint` e em `typecheck` (estes dois nem leem os workflows) e na suíte toda. O `yaml` do projeto **recusa**; o PyYAML **lê a última** (`true`). O Psych do Ruby 5.1.2, numa amostra pequena (`{k: false, k: true}`), também fica com a última; isso **não** é o analisador do GitHub.

Achado novo (não está no gate): **W3 e W4 mostram que a opção "G2 reprovar qualquer `persist-credentials` diferente de `false`" (item 1 da linha B-71, segunda alternativa) não basta**: o segundo `with:` apaga a proteção sem escrever `persist-credentials` nenhuma vez, e o G3 e o G4 também ficam cegos.

**N04** (cópia, só o `^|` apagado de `YAML_AFTER_BLOCK`, `:1206`): `ci-workflows.test.ts` **354/354 passa**; o mutante sobrevive. Medido por regex remontada (`/tmp/claude-0/s/933048846366/scratchpad/sm-b71/full-regex.mjs`, cópia fiel das constantes): com `^|` a linha é acusada; **sem ele**, `- *z`, `- &z` e `-<TAB>*z` na coluna 0 **deixam de ser acusados**; `? *z` na coluna 0 **continua acusado** (por `YAML_NODE_START`, `:1205`, que já aceita `?` no começo), e `  - *z` (com recuo) continua acusado. Ou seja: **só o `-` é lacuna; o `?` do N04 é equivalente** (ver divergência 2). A fonte de verdade de que é alias lido: PyYAML, `yaml` 2.9.0 e Psych leem `a: &z v` / `x:` / `- *z` / `- &w t` (sequência no mesmo recuo da chave do pai) como `{'a': 'v', 'x': ['v', 't']}` (`sm-b71/k8.yml`).

### O que a documentação do GitHub Actions diz sobre chave repetida

**Não conferido.** Busquei no repositório de documentação (`github/docs`, commit `aa63ff5`, caminho `content/actions`): li inteiro `reference/workflows-and-actions/workflow-syntax.md` (80 KB) e busquei "duplicate", "unique", "same key", "twice", "override" nele e em outras quatro páginas indicadas pela busca de código do GitHub; **nenhuma** frase trata de chave repetida em arquivo de workflow (as ocorrências são de outro assunto: segredos duplicados, artefato declarado duas vezes). A ausência de texto não prova o comportamento do Actions. A especificação YAML 1.2.2 (yaml.org) não foi lida: o host foi recusado pelo proxy do ambiente (HTTP 403). Consequência: a alternativa "declarar o limite" **não está disponível**, porque a linha B-71 a condiciona a "a documentação do Actions disser que chave repetida é erro", e ela não diz.

### Divergências entre a linha B-71 do plano e o código desta árvore

1. A linha cita "o arquivo inteiro (256/256)". Hoje são **354** testes no arquivo (a contagem da linha é de antes do crescimento por REL-FIX-026/030). O comportamento (passa) é o mesmo.
2. A linha diz "o mutante sem `^` no lookbehind de `-`" (certo) e o gate diz "de `-` e `?`". Medido: para o `?` o mutante é **equivalente**, porque `YAML_NODE_START` já cobre `? *z` na coluna 0. Só `- *z` e `- &z` na coluna 0 matam o N04.
3. A linha propõe como mínimo "o G2 reprovar qualquer `persist-credentials` diferente de `false` no passo". Medido (W3): **insuficiente**, e não cobre G3 nem G4.
4. A linha diz "(256/256)" e "o `yaml` 2.9.0 recusa a chave repetida" (confere) e "PyYAML 6.0.3 lê `true`" (confere).
5. A linha diz "Hoje nenhum workflow tem chave repetida". Confere: um protótipo descartável de detector (`sm-b71/dup-proto.mjs`, **não** é a implementação) acha **0** chaves repetidas nos cinco workflows.
6. A cadeia de burlas medida inclui CR e U+2028 no meio da linha (W5, W6), que a linha não cita; o detector precisa tratá-los como quebra de linha, como a `REL-FIX-026` já faz em `YAML_NODE_START`.

## Valor

Fecha a classe da **chave repetida** entre as formas de "o texto mostra um valor que não vale" nos guardrails de workflow (a `REL-FIX-026` fechou âncora, alias e merge). **Não** é a última: o `@po` mediu outra forma, a linha que parece chave dentro de aspas simples ou de coleção em fluxo em várias linhas, que fica para a B-95 (ver "Decisões do `@po`", D5). Reduz o risco de o token do repositório ficar gravado no servidor de CI, ou de o Node ser trocado, com o CI verde. Também fecha a lacuna que deixa um mutante futuro apagar a proteção de `- *z` sem teste vermelho.

## Comportamento esperado

- Um arquivo `.github/workflows/*.yml` com a mesma chave duas vezes no mesmo mapa **reprova** com mensagem que diz o arquivo, a linha da repetida, a linha da primeira, o nome da chave e o conserto.
- `- *z` e `- &z` escritos na coluna 0 reprovam no AC22 da `REL-FIX-026` e o mutante N04 morre.
- Nenhum workflow de hoje reprova (0 falso positivo). Nenhum teste da `REL-FIX-026` muda.

## Proposta de desenho (item 4 do briefing)

| Opção | O que faz | Prós | Contras medidos |
|---|---|---|---|
| **A (recomendada)** detector de chave repetida por recuo, em **todo** arquivo de `workflowFiles` | Percorre as linhas, mantém uma pilha de mapas por recuo (item `- ` abre mapa novo; recuo menor fecha), ignora corpo de escalar em bloco (`|`, `>`) e comentário, compara o nome da chave sem aspas e reprova a segunda ocorrência | Cobre DUP, MS1, W3, W4, W5, W6 e **toda** chave (G2, G3, G4, `permissions`, `timeout-minutes`...); protótipo: 0 falso positivo nos 5 workflows e acha DUP, MS1, W3, W4 e o `permissions` repetido | Texto, não parser; limites abaixo; o protótipo **não** tratou CR/U+2028 (W5, W6 passam por ele): o `@dev` tem de dividir cada linha também em CR, U+0085, U+2028 e U+2029, e contar a linha física por `\n` |
| **B** G2 reprova qualquer `persist-credentials` diferente de `false` no passo | Conta as linhas `persist-credentials` no recorte | Pequeno | **Medido insuficiente**: W3 (segundo `with:`) e W4 (`node-version`) passam; não cobre G3 nem G4 |
| **C** declarar o limite | Só escreve o limite | Zero código | Indisponível: a documentação do Actions **não** diz que chave repetida é erro (ver acima); exigiria decisão escrita do `@po` |

**Recomendação: A**, como uma função nova e **um** teste novo que varre `workflowFiles` por acréscimo (nenhuma linha existente editada). O `@po` pode acrescentar B como reforço barato (D2).

**Limites a declarar no cabeçalho de limites do arquivo (novo item (x), por acréscimo ao bloco `(i)`-`(ix)` de `:599-693`, **sem editar** os existentes; o texto novo vai no fim do comentário):**
- chave repetida **em fluxo** (`{ a: 1, a: 2 }` numa linha) não é lida; o G2 e o G3 já reprovam a forma em fluxo por não reconhecê-la;
- chave com espaço, `${{ }}`, chave complexa (mapa ou sequência como chave) e chave entre aspas com escape não são lidas (a aspa dupla com escape já reprova no AC22 da `REL-FIX-030`); aspas simples ou duplas **sem** escape são normalizadas (`"k":` e `k:` são a mesma chave); a chave explícita de uma linha (`? k`) **é** lida como `k`, e a propriedade antes da chave (tag `!!str`, `!<…>` ou `!x`) é descartada antes de comparar (decisão do `@po`, Q4 e Q5);
- ~~sequência no mesmo recuo da chave do pai não é modelada~~ (riscado pelo `@po`: é modelada; o item `- ` só fecha os mapas de recuo **maior** que a coluna do `-`, não os de recuo igual; ver D1);
- ~~linha que parece chave dentro de aspas simples ou de coleção em fluxo abertas e fechadas em outra linha não é chave e não é lida (fica para a B-95);~~ (corrigido pelo `@po` depois do gate, DOC-RF39-01: a linha de dentro **é** lida como chave; escrita num recuo menor que o do mapa, fecha o mapa do detector e esconde uma repetida escrita depois, QA12 e QA13; fica para a B-95, item (3));
- (`@po`, DOC-RF39-01) chave explícita em várias linhas, com a chave fora da linha do `?` (`?` sozinho, `?` com escalar em bloco, `?` só com tag, chave entre aspas na linha de baixo), não é lida: uma repetida assim escrita passa (QA01, QA02, QA28 a QA30; B-95, item (4));
- (`@po`, DOC-RF39-01) U+FEFF no início do arquivo esconde a chave da linha 1, e a mesma chave repetida no fim passa (QA09; B-95, item (5)); U+FEFF no começo de outra linha faz os dois leitores lerem outra chave (QA08, sem risco);
- o MS1 é pego **pelo formato** (duas linhas de chave no mesmo recuo), não por entender `!!merge`; outras grafias do MS (MS2 a MS4 do gate) já reprovam no G2;
- escalar de várias linhas entre aspas, cuja continuação pareça `k: v`, pode dar falso positivo (falha alto; conserto: reescrever);
- não diz como o GitHub Actions trata chave repetida (não conferido); a regra reprova por segurança, sem depender da resposta.

## Critérios de Aceitação

Regra comum: tudo **por acréscimo** (nenhuma linha existente de `ci-workflows.test.ts` é editada ou removida). Cada teste novo tem nome começando por `REL-FIX-039 (ACn)`.

1. **AC1 (detector, TEST-RF26-05):** função nova `dupKeyProblems(file, source)` devolve `{ file, line, key, first }[]` para cada chave repetida no mesmo mapa de bloco. Um teste novo roda sobre **todo** `workflowFiles` (não só `ci.yml`) e exige `[]` hoje (0 falso positivo; protótipo: 0).
2. **AC2 (mensagem):** a falha diz o arquivo, a linha da repetida, a linha da primeira, a chave e o conserto, uma linha por problema e depois um único texto de conserto ("apague a linha repetida ou junte os valores; o YAML usa a última e o texto dos guardrails mostra a primeira"). Não despeja o workflow. Formato `\.github/workflows/<arquivo>:<linha>: chave "<k>" repetida (primeira na linha <n>)`.
3. **AC3 (fontes que reprovam):** autoteste em memória no estilo da `REL-FIX-026` (`[id, grupo, linhas]`, `B` reprova, `C` controle passa), sobre o `ci.yml` real com a fonte acrescentada ao fim, **mais** pelo menos uma fonte por arquivo `staging.yml`, `schema-drift.yml` e `deploy-edge-function.yml` (para matar o mutante "só `ci.yml`"). Reprovam: DUP, MS1, W3 (`with:` repetido), W4 (`node-version` repetido), W5 (CR), W6 (U+2028), chave repetida com aspas (`"persist-credentials": true` depois de `persist-credentials: false`), chave repetida com outra chave no meio, `timeout-minutes` repetido no job. A linha acusada cai dentro da fonte acrescentada. **Acréscimo do `@po`:** reprovam também W6b (U+0085 no lugar do U+2028, como escape), Q4 (chave explícita: `? persist-credentials` e, na linha de baixo, `: true`, depois do `false`), Q5 (`!!str persist-credentials: true` e `!<tag:yaml.org,2002:str> persist-credentials: true` depois do `false`) e SEQ (um job acrescentado com `timeout-minutes`, `steps:` com itens `- ` no **mesmo** recuo de `steps:`, e `timeout-minutes` de novo depois dos itens).
4. **AC4 (controles que passam, sem falso positivo):** mesma chave em **passos diferentes** (dois `- name:`), em **mapas irmãos** (dois `with:` de passos diferentes), em **mapa aninhado diferente** (`env:` do job e `env:` do passo), a chave dentro de **corpo de `run: |`** repetida, a chave repetida em **comentário** e a mesma chave com recuos diferentes. **Acréscimo do `@po`:** escalar em bloco com indicador (`>-`, `|2+`, `| # comentário`) e com linha em branco no corpo; valor que parece chave (`name: "a: b"`); itens `- ` no mesmo recuo de `steps:` com a mesma chave em itens diferentes; item com mais de um espaço depois do `-` (`-   name:`).
5. **AC5 (TEST-RF26-06):** em `YAML_REF_SOURCES`, por acréscimo, fontes `B` `['- *z']`, `['- &z']` e `['-\t*z']` (tabulação como escape do TypeScript), ids novos (sugestão `A67`, `A68`, `A69`; o maior hoje é A66). Cada uma tem **uma** só linha acusada, a própria. O mutante **N04** (sem `^|` em `:1206`) fica vermelho nelas; `? *z` na coluna 0 **não** entra como fonte que mata (equivalente, divergência 2). **Decisão do `@po` (D6):** `? *z` entra como fonte `B` (`A70`), que reprova com e sem o `^|`, e o comentário dela diz que o `?` é equivalente no N04.
6. **AC6 (nada afrouxado):** os testes da `REL-FIX-026` e os 354 de hoje seguem verdes **sem edição**; `git diff -U0` do arquivo de teste mostra só linhas `+`; nenhum `skip`/`todo`/`only`; as contagens só crescem.
7. **AC7 (regra da casa):** o arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test` (nada novo; `guardrails-sem-import.test.ts` e o cabeçalho conferem); nada de `src/`, `scripts/`, `yaml`, `typescript`, `require`, `import()` dinâmico.
8. **AC8 (nada fora do arquivo de teste):** `git diff --stat` do trabalho mostra só `ci-workflows.test.ts`, esta story e, no fim, o gate do `@qa` e o plano. **Nenhum** workflow, `web/src`, `supabase/` nem `.aiox-core/` muda.
9. **AC9 (sem caractere invisível literal):** CR, U+0085, U+2028, U+2029, TAB e U+00A0 entram só como **escape** (`'\r'`, `'\u2028'`, `'\t'`) dentro de literais; verificação com `rg -nP` dos arquivos tocados.
10. **AC10 (mutantes):** cada mutante da seção seguinte, aplicado **um por vez** em cópia `git archive HEAD` fora da árvore, deixa **pelo menos um teste novo** vermelho; N04 morre pelas fontes do AC5.
11. **AC11 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; o total de testes passa de 1871 para **pelo menos** 1871 mais os novos (contar e registrar).
12. **AC12 (sem PII, sem efeito colateral):** fontes sintéticas; nenhum nome, e-mail, CPF, telefone nem texto clínico; nenhum `console.*`; nada escrito fora de `web/tests/unit/`.

## Mutantes que `@dev` e `@qa` devem matar

**Do gate (N):**
- **N04** — `YAML_AFTER_BLOCK` sem `^|` (`:1206`): morre por A67, A68, A69 (AC5).

**No detector (D, novos do `@sm`; o `@dev` os mede):**
- **D1** — compara só com a chave **anterior** (adjacente): morre pela fonte com chave no meio.
- **D2** — um conjunto de chaves **global** por arquivo (não fecha o mapa ao recuar): morre nos `ci.yml` reais (todo passo tem `name:`) e nos controles do AC4.
- **D3** — item `- ` **não** abre mapa novo: morre nos arquivos reais.
- **D4** — corpo de escalar em bloco **não** ignorado: morre pelo controle `run: |` com chave repetida.
- **D5** — divisão só por `\n` (sem CR, U+0085, U+2028, U+2029): morre por W5 e W6.
- **D6** — aspas **não** normalizadas (`"k"` e `k` diferentes): morre pela fonte com chave entre aspas.
- **D7** — comentário **não** ignorado: morre pelo controle de comentário.
- **D8** — varre só `ci.yml`: morre pelas fontes dos outros três arquivos (AC3).
- **D9** — devolve sempre `[]`: morre em todas as fontes `B`.
- **D10** — mensagem sem linha, sem chave ou sem conserto: morre pelo teste do AC2.
- **D11** (do `@po`) — o item `- ` fecha os mapas de recuo **maior ou igual** à coluna do `-` (como no protótipo): morre por SEQ (AC3). Medido no protótipo: com `>=` SEQ passa; com `>` SEQ é acusada e os cinco workflows seguem com 0.
- **D12** (do `@po`) — `? k` não é lida como chave: morre por Q4.
- **D13** (do `@po`) — a tag antes da chave não é descartada: morre por Q5.

**Nos workflows (W, aplicados em cópia dos arquivos reais; cada um tem de deixar o teste novo vermelho):** DUP, MS1, W3, W4, W5, W6 (medidos aqui: hoje passam, ver tabela); **W7** chave entre aspas repetida, **W8** `persist-credentials: true` repetido no checkout de `staging.yml`, **W9** `timeout-minutes` repetido num job (estes três **não** foram medidos pelo `@sm`).

**Do teste (para o `@qa` tentar além das listadas):** tabulação no recuo; item `- ` com mais de um espaço (`-   name:`); chave repetida depois de linha em branco; repetida depois de comentário; repetida em outro job com o mesmo recuo (deve passar).

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-026` (`:208`, `:290-320`) e `ci-workflows.test.ts` (`:599-693`, `:712-857`, `:1002-1003`, `:1205-1262`, `:1379-1431`).
- [x] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base: arquivo **354/354** e suíte **1871/1871**.
- [x] **Vermelho (AC5):** acrescentar A67, A68, A69 a `YAML_REF_SOURCES`; ver verdes no código atual; aplicar N04 em cópia e ver **vermelho**.
- [x] **Vermelho (AC1 a AC4):** escrever o teste de fontes com `dupKeyProblems` ainda devolvendo `[]`: todas as `B` vermelhas, controles verdes. Implementar o detector (pilha por recuo, item abre mapa e fecha só os de recuo maior que a coluna do `-`, escalar em bloco ignorado, comentário ignorado, `? k` lido como chave, tag antes da chave descartada, divisão por CR/U+0085/U+2028/U+2029 com linha física por `\n`; D1 do `@po`); ver verde; ligar o teste de varredura de `workflowFiles` e conferir **0** problema nos cinco workflows.
- [x] Mensagem do AC2 e o teste dela.
- [x] Declarar os limites (item (x)) no comentário do arquivo, por acréscimo.
- [x] Aplicar os mutantes N04, D1 a D13 e W7 a W9 em cópia, **um por vez**, e anotar o teste que falhou.
- [x] Conferir AC6 a AC9 (`git diff -U0` só `+`, imports, escapes, `rg` dos invisíveis).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck` e `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso positivo num workflow futuro** (escalar de várias linhas entre aspas com `k: v`; `run: |` com cabeçalho em linha diferente). Falha alto, com mensagem que diz o conserto; mitigado pelo controle `run: |` e pelo limite declarado.
2. **CR e U+2028**: detector que divida só por `\n` perde W5 e W6 (medido: o protótipo perde). Mitigado pelo AC3 e pelo mutante D5.
3. **O MS1 é pego pelo formato**, não pelo sentido (`!!merge`); uma grafia futura que ponha as duas chaves em recuos diferentes cai no G2 (que reprova), mas **só** no G2; para outra chave exigida (G3, G4) fica limite declarado.
4. **Divergência de leitor**: o `yaml` recusa e o PyYAML usa a última; o GitHub pode fazer uma ou outra coisa (não conferido). A regra reprova nos dois casos, então não depende da resposta.
5. **Custo**: o arquivo já tem 1624 linhas; o acréscimo (detector de cerca de 30 linhas e uma tabela de cerca de 25 fontes) sobe a leitura do arquivo; manter o bloco no fim e nomeado.
6. **Contagem de teste** cresce com o laço de fontes; o piso de cobertura não muda (o arquivo não conta, `ITER-004`).

## Fora de escopo

- Qualquer mudança em workflow, `web/src`, `supabase/`, `.aiox-core/`, plano ou gate.
- Chave repetida em YAML fora de `.github/workflows/*.yml` e `.yaml` (`dependabot.yml`, ruleset, `.github/actions/`).
- Chave repetida em fluxo (`{ a: 1, a: 2 }`), chave complexa (mapa ou sequência como chave), tag como forma de fabricar a chave `uses` (`!!binary`, pendência B-79). A chave explícita de uma linha e a tag antes da chave **entram** (Q4, Q5).
- Linha que parece chave dentro de aspas simples ou de coleção em fluxo em várias linhas (Q7, Q2 do `@po`): B-95.
- Saber como o GitHub Actions trata chave repetida: não conferido e **sem** linha no plano (D5: a regra reprova nos dois casos, então a resposta não muda o teste).
- O G2 reprovar "qualquer `persist-credentials` diferente de `false`" (opção B, medida insuficiente) como **única** defesa; só como reforço se o `@po` quiser (D2).
- Trocar a leitura por texto por um parser (proibido pelo `guardrails-sem-import`).

## Não conferido

- Se o GitHub Actions **recusa** chave repetida ou deixa a última vencer (documentação silenciosa; nenhuma execução real, que exigiria branch e confirmação do dono/`@devops`).
- A especificação YAML 1.2.2 (yaml.org bloqueado pelo proxy).
- O comportamento do `yaml` 2.9.0 em W3, W4, W5 e W6 só foi medido em DUP, MS1, W5 e W6 (dois últimos: erro de estrutura); W3 e W4 não.
- Os mutantes W7, W8, W9 e todos os D contra a **implementação**: dependem de ela existir.
- `lint` e `typecheck` **da implementação** (só medi `eslint` do arquivo e `tsc --noEmit` na cópia com DUP, que não leem workflows).
- Se um terceiro leitor de YAML (o do GitHub) lê `- *z` na coluna 0 como alias; PyYAML, `yaml` 2.9.0 e Psych leem.
- O protótipo `dup-proto.mjs` foi medido só nos 5 workflows e nas mutações W1 a W4 e `permissions`; não foi submetido a massa gerada. (O `@po` o mediu também em 23 casos sintéticos e nas burlas Q1 a Q7; ver "Validação do `@po`".)
- (`@po`) Q2, Q4, Q5 e Q7 só foram lidos pelo PyYAML 6.0.3 e pelo `yaml` 2.9.0; o leitor do GitHub não foi conferido.

## Invariantes respeitados

- Constituição, Art. III (story primeiro) e Art. IV (nada inventado: cada afirmação acima vem de leitura citada ou de execução em cópia; o que não foi conferido está listado).
- Gate de saída de toda story: `lint`, `typecheck` e `test` verdes.
- Invariante 5 e 6 do `.claude/CLAUDE.md`: nada em produção; sem credencial de produção; nenhuma execução remota de workflow.
- Invariante 7: sem PII em fontes, logs ou mensagens.
- Migrations, tenancy, service role e cron: **não tocados**.
- Guardrails continuam sem importar `src/`, `scripts/`, `supabase/functions/` nem `yaml`.

## Decisões abertas para o @po

- **D1** — Aprova a opção **A** (detector por recuo) como única exigência? Padrão do `@sm`: sim.
- **D2** — Acrescentar a opção B (G2 reprova mais de uma linha `persist-credentials` no recorte) como reforço de uma linha? Padrão: não (o detector já cobre; evita duas mensagens para o mesmo defeito).
- **D3** — O detector varre só `.github/workflows/*.yml|yaml` (padrão) ou também `.github/rulesets/main.json` etc.? Padrão: só workflows.
- **D4** — Estimativa **0,15 d** em vez de 0,1 d da linha (detector, tabela de fontes e 20 mutantes medidos em cópia). Padrão: 0,15 d.
- **D5** — Cria a linha **B-95** no plano (abaixo)? Padrão: sim, baixa prioridade.
- **D6** — Fontes N04: aceitar só `-` como fonte que mata e registrar o `?` como equivalente (padrão), ou exigir também `? *z`?

## Validação do `@po` (2026-12-08)

Base conferida: `local/b71` em `4a73502` (base `54158ba`), cópia `git archive HEAD` fora da árvore, Node 22.23.5, PyYAML 6.0.3, `yaml` 2.9.0 de `web/node_modules`. Evidências: `/tmp/claude-0/s/933048846366/scratchpad/po-b71/` (`run.py`, `muts.py`, `muts2.py`, `fp.mjs`, `seq.mjs`, `open.mjs`, `dup-proto-gt.mjs`). As mutações caíram no primeiro checkout e no primeiro setup-node do `ci.yml` (job `quality`, não `build`); o efeito é o mesmo.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | claro, diz as duas partes e "só teste" | 1 |
| 2 | Descrição | problema em linguagem simples e no código; linhas citadas conferem (`:731`, `:820`, `:834`, `:1002`, `:1003`, `:1206`, `:1223`, `:1255`; imports `:6-9`; `guardrails-sem-import.test.ts:14`) | 1 |
| 3 | ACs testáveis | testáveis e com mutantes, mas sem chave explícita (`? k`), tag antes da chave e sequência no mesmo recuo, que o `@po` mediu como burlas do detector proposto; corrigido nos AC3 a AC5 | 0,5 |
| 4 | Escopo | só o arquivo de teste; fora de escopo explícito | 1 |
| 5 | Dependências | `REL-FIX-026` (B-52) Done e no `main` | 1 |
| 6 | Estimativa | 0,15 d não cobria os acréscimos; ajustada para 0,2 d (D4) | 0,5 |
| 7 | Valor | claro, mas "fecha a última classe" não confere (Q2 e Q7 abaixo); corrigido | 0,5 |
| 8 | Riscos | seis riscos reais, com mitigação | 1 |
| 9 | Critério de pronto | AC6 a AC12 e o gate de saída | 1 |
| 10 | Alinhamento com o plano | cobre (1) e (2) da B-71; divergências declaradas; a B-95 proposta não era necessária (D5) | 0,5 |

**Nota: 8/10. Decisão: GO**, com as correções desta seção e de "Decisões do `@po`" já aplicadas no texto.

### Afirmações do `@sm` refeitas por execução

| Id | `ci-workflows.test.ts` hoje | PyYAML 6.0.3 | `yaml` 2.9.0 | Protótipo do `@sm` |
|---|---|---|---|---|
| base | 354/354 | — | — | 0 nos cinco workflows |
| DUP | 354/354 passa | `persist-credentials: True` | `DUPLICATE_KEY` | acha (linha da repetida) |
| MS1 | 354/354 passa | `True` | `BAD_INDENT` e outros | acha |
| W3 (`with:` repetido) | 354/354 passa | `with: {fetch-depth: 1}` | `DUPLICATE_KEY` | acha (`with`) |
| W4 (`node-version` repetido) | 354/354 passa | `node-version: '18.0.0'` | `DUPLICATE_KEY` | acha |
| W5 (CR) | 354/354 passa | `True` | `BLOCK_AS_IMPLICIT_KEY` | **não acha** |
| W6 (U+2028) | 354/354 passa | `True` | `BLOCK_AS_IMPLICIT_KEY` | **não acha** |
| W6b (U+0085) | 1 falha (G2) | `True` | `BLOCK_AS_IMPLICIT_KEY` | **não acha** |
| N04 + A67 a A70 | na cabeça: 358/358; com N04: A67, A68 e A69 vermelhos, A70 (`? *z`) verde | — | — | — |

Tudo o que o `@sm` afirmou sobre DUP, MS1, W3 a W6, CR, U+2028 e N04 confere. O `yaml` 2.9.0 também recusa W3 e W4 (`DUPLICATE_KEY`), o que o `@sm` deixou como não medido. W6b é novo: hoje já cai no G2, mas o detector precisa dividir em U+0085 para não depender disso.

### Burlas próprias contra o detector proposto (protótipo `sm-b71/dup-proto.mjs`)

| Id | Forma (no `with:` do checkout ou do setup-node) | Testes hoje | PyYAML | Protótipo | Destino |
|---|---|---|---|---|---|
| Q1 | aspas **duplas** abertas numa linha, `persist-credentials: false` no meio, fechadas na linha de baixo | 59 falhas (AC22 da `REL-FIX-030`) | `sparse-checkout: 'web persist-credentials: false '`, sem a chave | não acha | já coberta |
| Q2 | `x: {` / `persist-credentials: false` / `}` (e o mesmo com `node-version`) | **354/354 passa** | `x: {persist-credentials: False}`, sem a chave no `with` | não acha (não é repetida) | **B-95** |
| Q3 | `"persist\x2dcredentials": true` depois do `false` | 59 falhas (`REL-FIX-030`) | `True` | não acha | já coberta |
| Q4 | `? persist-credentials` / `: true` depois do `false` | **354/354 passa** | `True` | **não acha** | **esta story** (AC3, D12) |
| Q5 | `!!str persist-credentials: true` depois do `false` (também `!<tag:yaml.org,2002:str>`) | **354/354 passa** | `True` | **não acha** | **esta story** (AC3, D13) |
| Q6 | tabulação antes do `:` | 354/354 passa | erro de leitura | acha | sem risco |
| Q7 | aspas **simples** abertas numa linha, `persist-credentials: false` no meio, fechadas na linha de baixo | **354/354 passa** | `sparse-checkout: 'web persist-credentials: false '`, sem a chave | não acha (não é repetida) | **B-95** |
| SEQ | `timeout-minutes`, `steps:` com itens `- ` no mesmo recuo, `timeout-minutes` de novo | — (sintético) | a última vence | **não acha**; com o item fechando só recuo maior (`>`), acha | **esta story** (AC3, D11) |
| outras | repetida depois de bloco, de linha em branco, de comentário, com chave no meio, entre aspas simples ou duplas, com espaço antes do `:`, no item depois de submapa, na raiz | — (sintético) | — | acha todas | AC3 |

Q2 e Q7 também passam com o `yaml` 2.9.0 recusando (erros de recuo e de chave em várias linhas). Hoje, fora de corpo de escalar em bloco e de comentário, os cinco workflows têm **0** linha com `{` ou `[` aberto no fim e **0** linha com número ímpar de aspas simples (`open.mjs`).

### Formas legítimas que não podem dar falso positivo (protótipo, `fp.mjs` e `seq.mjs`)

Todas com 0 problema, no protótipo do `@sm` e na variante `>`: mesma chave em passos diferentes (mapas irmãos), em itens diferentes de lista (também `-   name:`), em `env:` do job e do passo, no corpo de `run: |` repetida, em `>-`, `|2+` e `| # comentário`, com linha em branco no corpo do bloco, em comentário (`# a:` e `#a:`), em jobs diferentes, em recuos diferentes, valor que parece chave (`name: "a: b"`, `if: a == b`) e itens no mesmo recuo de `steps:`. Os cinco workflows reais: 0 nas duas variantes.

## Decisões do `@po` (prevalecem sobre "Decisões abertas" e sobre o texto do `@sm`)

- **D1 — Opção A, como única exigência, com três acréscimos.** Motivo: é a única que cobre DUP, MS1, W3 e W4 (medido) e toda chave, não só a do G2. Acréscimos obrigatórios, todos medidos como burlas do protótipo: (a) dividir a linha também em CR, U+0085, U+2028 e U+2029, com a linha física contada por `\n` (W5, W6, W6b); (b) ler `? k` de uma linha como a chave `k` e descartar a propriedade (`!!x`, `!<…>`, `!x`) antes da chave (Q4, Q5); (c) o item `- ` fecha só os mapas de recuo **maior** que a coluna do `-`, para modelar a sequência no mesmo recuo da chave do pai (SEQ; a variante mantém 0 nos cinco workflows e nos controles). O limite "sequência no mesmo recuo" sai da lista.
- **D2 — Não à opção B.** Motivo: W3 prova que ela não basta, e com o detector daria duas mensagens para o mesmo defeito.
- **D3 — Só `.github/workflows/*.yml` e `.yaml` (o mesmo `workflowFiles`).** Motivo: é o escopo do AC22 da `REL-FIX-026` e da linha B-71; o ruleset é JSON e já tem teste próprio.
- **D4 — 0,2 d.** Motivo: detector, cerca de 30 fontes e controles, 13 mutantes D, N04 e W7 a W9 medidos um por vez em cópia.
- **D5 — A B-95 do `@sm` (conferir o GitHub Actions) não entra; a B-95 passa a ser Q2 e Q7.** Motivo: a regra reprova chave repetida qualquer que seja a resposta do Actions, então a conferência não muda nenhum teste (fica em "Não conferido"). Já Q2 e Q7 passam hoje em todo o arquivo, apagam a proteção do G2 (e Q2 a do G3) e não são chave repetida, então não cabem nesta story sem mudar o escopo da B-71.
- **D6 — Só `-` mata o N04; `? *z` entra como `A70`.** Motivo: medido, A67, A68 e A69 ficam vermelhos com o N04 e A70 fica verde (equivalente, `YAML_NODE_START` já cobre). A70 reprova com e sem o `^|` e documenta a equivalência.

## Texto proposto para o plano

Linha B-71 corrigida (o orquestrador aplica):

| B-71 | Guardrails de texto de `ci-workflows.test.ts` e chave repetida no mesmo mapa (achados do gate da `REL-FIX-026`, iteração 2, `docs/qa/gates/REL-FIX-026-guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.yml`); story `REL-FIX-039` (Ready, GO 8/10 do `@po`). (1) Uma chave repetida no mesmo mapa faz o texto mostrar um valor que não vale: no checkout do `ci.yml`, `persist-credentials: false` seguido de `persist-credentials: true` com o mesmo recuo passa o G2 da `REL-FIX-004` e o arquivo inteiro (354/354 em `54158ba`), e o PyYAML 6.0.3 lê `persist-credentials: true` (a última vence; o token ficaria no `.git/config`); o `yaml` 2.9.0 recusa a chave repetida; o mesmo vale com merge escrito sem alias (`!!merge m: {` com a chave na linha de baixo), com um segundo `with:` no passo (some o `persist-credentials`), com `node-version` repetido, com a segunda chave depois de CR ou U+2028 na mesma linha física (com U+0085 o G2 já reprova), com chave explícita (`? persist-credentials` / `: true`) e com tag antes da chave (`!!str persist-credentials: true`) (TEST-RF26-05, low). Não é âncora, alias nem merge: é de antes da B-52. A documentação do Actions (`github/docs`, `content/actions`) não diz se chave repetida é erro; a regra reprova nos dois casos. (2) Falta fonte com `- *z` e `- &z` na coluna 0: o mutante sem `^` no lookbehind de `-` sobrevive, e os três analisadores leem esse alias; a cabeça acusa (TEST-RF26-06, low); para o `?` o mutante é equivalente. Hoje nenhum workflow tem chave repetida. Conserto: (1) detector de chave repetida no mesmo mapa, por recuo, em todo workflow, com as divisões de linha do YAML (CR, U+0085, U+2028, U+2029), `? k` lido como chave, a tag descartada e itens `- ` no mesmo recuo da chave do pai modelados; (2) as fontes `- *z`, `- &z` e `-` com tabulação na coluna 0. A falha diz o arquivo, a linha, a chave, a linha da primeira e o conserto. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-52 | 0,2 d | DUP, MS1, o `with:` e o `node-version` repetidos, CR, U+0085, U+2028, chave explícita, tag antes da chave e sequência no mesmo recuo reprovam com mensagem que diz o arquivo, a linha e o conserto; o mutante N04 morre; nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-026` seguem sem afrouxar; lint, typecheck e test verdes |

Linha nova:

| B-95 | Guardrails de valor exigido (G2 e G3 da `REL-FIX-004`) enganados por linha que parece chave dentro de outro nó (achado do `@po` na validação da `REL-FIX-039`, B-71; não é chave repetida, fica fora da B-71). Medido em cópia de `54158ba`, no primeiro checkout e no primeiro setup-node do `ci.yml`: (1) aspas simples abertas numa linha e fechadas duas linhas abaixo (`sparse-checkout: 'web` / `persist-credentials: false` / `'`): o arquivo inteiro passa (354/354) e o PyYAML 6.0.3 lê `sparse-checkout` com o texto `web persist-credentials: false`, sem `persist-credentials` no `with` (o padrão do `actions/checkout` grava o token); a mesma forma com aspas duplas já reprova no AC22 da `REL-FIX-030`; (2) coleção em fluxo aberta no fim da linha (`x: {` / `persist-credentials: false` / `}`, e o mesmo com `node-version`): passa 354/354 e o PyYAML lê `x: {persist-credentials: false}` (e `x: {node-version: …}`), sem a chave no `with`. O `yaml` 2.9.0 recusa as duas formas. Hoje, fora de corpo de escalar em bloco e de comentário, nenhum workflow tem linha com número ímpar de aspas simples nem `{` ou `[` aberto no fim da linha. Como o GitHub Actions lê as duas formas não foi conferido. Conserto candidato: reprovar, em toda linha de workflow fora de corpo de escalar em bloco, aspa simples aberta sem fechamento na mesma linha e `{` ou `[` sem fechamento na mesma linha. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-71 | 0,1 d | as duas formas, com `persist-credentials` e com `node-version`, reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-004`, da `REL-FIX-026`, da `REL-FIX-030` e da `REL-FIX-039` seguem sem afrouxar; lint, typecheck e test verdes |

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-08 · **Modo:** YOLO, TDD · **Worktree:** `local/b71`, rebaseado em `origin/main` `3eb34fb` antes de começar. Evidências: `/tmp/claude-0/s/933048846366/scratchpad/dev-b71/` (`red-stub.txt`, `n04-red.txt`, `green.txt`, `muts-r1.txt`, `muts-r2-pre.txt`, `muts-r2-p3b.txt`, `muts-final.txt`, `gate-*.txt`, `bin/mut.py`, `bin/muts.py`).

### Base

Depois do rebase em `3eb34fb`: `npm test` **1877/1877** (não 1871: o `main` cresceu depois do levantamento do `@sm`), "Piso de cobertura: OK."; `ci-workflows.test.ts` **354/354**.

### Vermelho

- **Detector com `dupKeyProblems` devolvendo `[]`** (`red-stub.txt`): arquivo 395 testes, **25 vermelhos**: as 24 burlas da primeira rodada (DUP, MS1, W3, W4, W5, W6, W6b, W6c, W7, W7b, MEIO, BRANCO, COMENT, BLOCO, ITEM3, RAIZ, W9, Q4, Q5, Q5b, SEQ, W8 em `staging.yml`, SD-W3 em `schema-drift.yml`, DE-W9 em `deploy-edge-function.yml`) e o teste do AC2; os 11 controles e o AC1 verdes; A67 a A70 verdes no código atual.
- **N04** (cópia, `^|` apagado de `YAML_AFTER_BLOCK`; `n04-red.txt`): **A67, A68 e A69 vermelhos**; A70 (`? *z`) verde, equivalente como medido pelo `@po` (D6).

### Verde

Detector implementado (pilha por recuo; item fecha só recuo maior que a coluna do `-`; corpo de escalar em bloco e comentário pulados; CR, U+0085, U+2028 e U+2029 dividem a linha física, contada por LF; `? k` lido como chave; tag antes da chave descartada; aspas sem escape normalizadas): arquivo **395/395**, AC1 com **0** problema nos cinco workflows.

### Mutantes (um por vez, cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; rodada final na cabeça `aef22bc`, `muts-final.txt`)

| Mutante | Resultado | O que matou |
|---|---|---|
| N04 (sem `^\|` em `YAML_AFTER_BLOCK`) | morto | A67, A68, A69 |
| D1 (só a chave adjacente) | morto | MEIO, RAIZ, SEQ |
| D2 (conjunto global por arquivo) | morto | AC1 (workflows reais) e as burlas/controles |
| D3 (item não abre mapa) | morto | AC1 (workflows reais) |
| D4 (corpo de bloco lido) | morto | C-RUN, C-BLOCOS, C-BRANCO, C-BRANCO2 |
| D5 (só LF) | morto | W5, W6, W6b, W6c |
| D5b (só CR, próprio) | morto | W6, W6b, W6c |
| D6 (aspas não normalizadas) | morto | W7, W7b |
| D7 (comentário de linha inteira não pulado) | **vivo, equivalente** | ver abaixo |
| D7b (comentário de fim de linha não tirado do valor, próprio) | morto | C-BLOCOS (`\| # comentário`) |
| D8 (só `ci.yml`) | morto | W8, SD-W3, DE-W9 |
| D9 (sempre `[]`) | morto | todas as burlas |
| D10a a D10d (mensagem sem linha, sem chave, sem conserto, sem a primeira) | mortos | AC2 |
| D11 (item fecha recuo `>=`) | morto | SEQ |
| D12 (`? k` não lido) | morto | Q4 |
| D13 (tag mantida) | morto | Q5, Q5b |
| P1 (linha em branco não pulada, próprio) | morto (reforço) | C-BRANCO2 |
| P2 (fim do bloco com recuo igual, próprio) | morto | BLOCO |
| P3 (item só com espaço, próprio) | morto (reforço) | C-TRACO, ITEM-TAB |
| P3b (item sem tabulação, próprio) | morto (reforço) | ITEM-TAB |
| P4 (coluna do item fixa em 2, próprio) | morto | ITEM3 |
| P5 (sem espaço antes dos dois-pontos, próprio) | morto (reforço) | ESPACO |
| P6 (linha da primeira errada, próprio) | morto | AC2 e "primeira na fonte" |
| W: DUP, MS1, W3, W4, W5, W6, W6b (`ci.yml`), W7 (chave entre aspas), W8 (`staging.yml`), W9 (`timeout-minutes` no job) | mortos | AC1 (W6b também no G2 da REL-FIX-004) |

**D7 equivalente (prova por leitura):** sem o `if (rest.startsWith('#')) continue`, a linha de comentário segue para o item (`^-`), a chave explícita (`^\?`) e a chave implícita (que começa por tag `!`, aspas ou `[A-Za-z0-9_.-]`); nenhum aceita `#` no primeiro caractere, então a linha não é chave e nada muda. O teste do bloco (`block`) vem antes e não depende dessa linha. A linha fica pela leitura.

**Reforço (commit separado `aef22bc`)** para os vivos da primeira rodada (P1, P3, P3b, P5): controles C-BRANCO2 e C-TRACO, burlas ITEM-TAB e ESPACO, e um teste que exige a primeira ocorrência dentro da fonte em toda burla, menos RAIZ. Motivo deste último: P3b passava ITEM-TAB por motivo errado (a repetida achava o `name:` do último passo real do `ci.yml`); ITEM-TAB passou a usar a chave `id`, e a nova asserção mata a versão antiga (medido).

### Gate local (raiz do worktree, cabeça `aef22bc`)

- `npm run lint`: 0. `npm run typecheck`: 0. `npm run check:migrations`: PASS (45 arquivos).
- `npm test`: **1923/1923** (1877 + 46 novos), 0 skip, 0 todo; `src/lib/**` 94,89% linhas, 94,34% branches, 94,88% funções; `src/app/api/**` 93,92%, 91,65%, 95,12%; **"Piso de cobertura: OK."**
- `ci-workflows.test.ts`: 354 → **400** (A67 a A70; AC1; 26 burlas e 13 controles; AC2; primeira na fonte).
- `git diff 3eb34fb HEAD -- web/src .github`: vazio. `git diff -U0` do arquivo de teste: só linhas `+`. Imports: os mesmos quatro `node:*`. Nenhum `console.*`, `skip`, `only`, `todo`. Caracteres invisíveis literais: nenhum (conferido por script; CR, U+0085, U+2028, U+2029 e TAB só como escape).

### Desvios e decisões

- `[AUTO-DECISION]` Formato das fontes: `[id, grupo, arquivo, chave acusada, linhas]` em vez de `[id, grupo, linhas]` (motivo: o AC3 pede fontes em quatro arquivos, e a chave esperada prende a acusação ao defeito certo). A varredura (`workflowDupKeyProblems`) é a mesma no AC1 e no autoteste; só a leitura do arquivo da fonte troca, o que mata o D8.
- Fontes além do mínimo dos AC3 e AC4: W6c (U+2029), W7b (aspas simples), BRANCO, COMENT, BLOCO, ITEM3, RAIZ (lista do `@qa` em "Do teste") e as do reforço.
- Mutantes próprios P1 a P6, D5b e D7b, além dos da story.
- A primeira escrita do bloco deixou U+2028 e U+2029 literais no arquivo (o arquivo nem carregava); trocados por escape antes do primeiro commit e conferidos por script.
- O `origin/main` andou para `417ed2b` durante o trabalho (PR #102: docs, gates e `server-error-text.test.ts`); nenhum arquivo em comum com esta story; **não** rebaseei de novo (o briefing fixou `3eb34fb`).

## File List

- `web/tests/unit/guardrails/ci-workflows.test.ts` (só acréscimo: item (x) dos limites; A67 a A70 em `YAML_REF_SOURCES`; `dupKeyProblems`, `DUP_KEY_FIX`, `workflowDupKeyProblems`, `assertNoDupKeys`, `DUP_KEY_SOURCES` com 26 burlas e 13 controles, testes AC1, AC2, AC3, AC4 e "primeira na fonte")
- `docs/stories/REL-FIX-039.guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.md` (esta story)
- no fim, pelo `@qa` e pelo orquestrador: `docs/qa/gates/REL-FIX-039-*.yml` e as linhas B-71 e B-95 de `docs/plano-conclusao-2026-12.md` (texto em "Texto proposto para o plano")

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada em Draft a partir da linha B-71; reprodução por execução de DUP, MS1, W3 a W6 e N04 em cópia de `54158ba`; opções A, B e C medidas; documentação do Actions: não conferida. | `@sm` |
| 2026-12-08 | 0.2 | Validada pelo `@po`: GO 8/10, status Ready. Reprodução refeita (DUP, MS1, W3 a W6, N04 com A67 a A70); 9 burlas próprias e 11 controles; D1 a D6 decididos; AC3, AC4, AC5, mutantes D11 a D13, estimativa 0,2 d; B-95 do `@sm` trocada por B-95 nova (Q2 e Q7). | `@po` |
| 2026-12-08 | 0.3 | Implementada pelo `@dev` (TDD): detector `dupKeyProblems`, 26 burlas e 13 controles em quatro workflows, AC2, A67 a A70; N04, D1 a D13 e W mortos (D7 equivalente, provado); reforço para P1, P3, P3b e P5; gate local verde (1923/1923, piso OK). Status Ready for Review. | `@dev` |
| 2026-12-08 | 0.4 | Decisão do `@po` sobre o gate CONCERNS (iteração 1): adiamento de TEST-RF39-01 a 03 para a B-95, sem iteração 2; QA01, QA28, QA12, QA09, Q7 e Q2 refeitos na cabeça; limites corrigidos (DOC-RF39-01); linha B-95 final. | `@po` |
| 2026-12-08 | 1.0 | PR #104 mesclado (`4a56be9`); CI do PR: run `47967812478` (`pull_request`, cabeça `387bb4a`, tentativa 1): 11 jobs success e 1 skipped; 1 teste repetido (smoke do Firefox, "two tabs save same revision", B-26), que o PR não toca; "Quality Gates" com 1959 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47968834711` (`push`, `4a56be9`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1959 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (02:11 UTC), sem publicação; produção segue em `3eb34fb`, e o PR só muda teste e documentação. Plano atualizado (B-71 Concluída; linha nova B-95; nona ocorrência do teste instável registrada na B-26); anotação de fechamento no gate da REL-FIX-026. Status: Done | orquestrador (@devops) |

## QA Results

**Gate:** CONCERNS, não bloqueante (2026-12-08, Quinn). Arquivo: `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml`. Cabeça revisada: `db78f72` (base `5c5f4b2`). Status da story não alterado: Done só depois do merge, com a `COND-RF39-01` (CI do PR verde na cabeça mesclada) cumprida.

**Refeito pelo `@qa`**, em cópia `git archive` fora da árvore, com o worktree sem nenhuma mutação:

- **Escopo:** o diff tem só o teste e esta story. O teste tem 224 linhas `+` e 0 `-`; 354 testes antigos intactos, agora 400. Imports só os quatro `node:*`. Nenhum caractere invisível literal. `web/src` e `.github` sem diff.
- **Vermelho e verde:** com o detector sem ler nenhuma linha, caem as 26 burlas e o AC2 (373/400); na cabeça, 400/400. N04 derruba só A67, A68 e A69; A70 fica verde (equivalente, D6).
- **Mutantes:** N04 e D1 a D13 mortos um por um, menos D7, equivalente (aceito). Dos 14 próprios, 10 morrem; QM7 e QM14 são equivalentes para YAML válido; QM13 é mutante do próprio teste; **QM4 vive** (chave explícita com comentário, sem fonte).
- **Burlas no lugar real:** DUP, MS1, W3, W4, W5, W6, W6b, W6c, W7, W7b, Q4, Q5, Q5b (checkout e setup-node do `ci.yml`) e W8 (`staging.yml`) reprovam pelo AC1 com a mensagem certa. O desvio do formato das fontes (arquivo e chave na tupla) foi aceito.
- **Falsos positivos:** 0 nos cinco workflows, nos 13 controles da story e em 12 controles próprios (CRLF, mapas irmãos, `env` de job e passo, cinco tipos de escalar em bloco, comentários, itens no recuo de `steps`, matriz, valores entre aspas, chaves explícitas diferentes, jobs diferentes, U+FEFF sem repetida).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1923/1923 com "Piso de cobertura: OK." (`src/lib/**` 94,89%, `src/app/api/**` 93,92% em linhas), `check:migrations` PASS.

**Achados** (30 ataques próprios; 8 passam o arquivo inteiro com o PyYAML lendo outro valor; o `yaml` 2.9.0 recusa todos):

- **TEST-RF39-01 (low):** chave explícita em várias linhas (`?` sozinho com a chave na linha de baixo, com escalar em bloco, com aspas ou só com tag): QA01, QA02, QA29 e QA30 deixam `persist-credentials: true`; QA28 troca o `with` inteiro por `{ref: main}`. Mais o QM4 vivo.
- **TEST-RF39-02 (low):** aspas simples ou coleção em fluxo em várias linhas, com a linha de dentro num recuo menor (QA12, QA13), fecham o mapa do detector e escondem a repetida. É a classe da B-95, com efeito novo.
- **TEST-RF39-03 (low):** U+FEFF no início do arquivo esconde a chave da linha 1 (QA09, `name:`).
- **DOC-RF39-01 (low):** o item (x) não declara esses limites.
- **INFO-RF39-01 e 02:** chave só com outra caixa (o runner não foi conferido) e o ruído de 42 falhas quando há repetida real.

Nada disso existe nos workflows de hoje e tudo fica fora da letra dos ACs. Proposta: **B-95 revisada** no gate (`closure_proposals.b_95`), além da linha B-71 (`b_71_implementada`) e do fechamento para o gate da `REL-FIX-026` (`closure_rel_fix_026`).

**Não executado:** CI do PR; comportamento do GitHub Actions; suíte inteira para cada ataque e mutante (só o arquivo inteiro); P1 a P6, D5b e D7b do `@dev` com o mesmo texto; `check:predeploy`; CodeRabbit, que não existe neste ambiente.

## Decisão do `@po` sobre o gate (iteração 1)

**Data:** 2026-12-08 · **Gate lido:** `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml` (CONCERNS, commit `8272c07`, cabeça revisada `db78f72`). Evidências próprias, fora da árvore: `/tmp/claude-0/s/933048846366/scratchpad/po2-b71/` (`bin/atk.py`, `atk.txt`, `atk2.txt`, `b95-final.txt`), cópia `git archive HEAD` de `8272c07`, `web/node_modules` por link, worktree sem mutação.

**Decisão: adiamento, sem iteração 2.** TEST-RF39-01, TEST-RF39-02 e TEST-RF39-03 vão para a B-95 (texto final abaixo); DOC-RF39-01 é corrigido nesta story (limites declarados em "Proposta de desenho") e o item (x) do arquivo de teste vai na B-95. O merge segue agora, com a `COND-RF39-01` do gate.

### Conferência (refeita pelo `@po` na cabeça, um ataque por vez, `ci-workflows.test.ts` inteiro)

| Id | Forma (checkout ou setup-node do job `quality` do `ci.yml`) | Arquivo | PyYAML 6.0.3 |
|---|---|---|---|
| QA01 | `?` sozinho / `persist-credentials` na linha de baixo / `: true`, depois do `false` | 400/400 passa | `persist-credentials: true` |
| QA28 | `?` sozinho na coluna 8 / `with` / `:` / `ref: main` | 400/400 passa | `with: {ref: main}`, sem `persist-credentials` |
| QA12 | `sparse-checkout: 'web` / `x: y'` na coluna 8 / `persist-credentials: true` | 400/400 passa | `persist-credentials: true` |
| QA09 | U+FEFF no início do arquivo e `name: outro nome` no fim | 400/400 passa | `name: outro nome` |
| Q7 (B-95, item (1)) | `sparse-checkout: 'web` / `persist-credentials: false` / `'` | 400/400 passa | sem `persist-credentials` no `with` |
| Q2 (B-95, item (2)) | `x: {` / `persist-credentials: false` / `}`, e o mesmo com `node-version` | 400/400 passa (as duas) | `x: {persist-credentials: false}` e `x: {node-version: '22.18.0'}` |
| controle | DUP (`persist-credentials: true` abaixo do `false`) | 358/400, 42 falhas | `true` |

Os achados do `@qa` conferem. Nos cinco workflows de hoje: 0 linha de chave explícita (`?`), 0 U+FEFF, e a linha 1 de todos é `name:`. As formas da B-95 do `@po` (Q2 e Q7) seguem passando na cabeça (400/400), o que atualiza a medição de `54158ba`.

### Motivo

1. **Nenhuma forma existe hoje** (conferido acima) e o `yaml` 2.9.0 recusa todas; o risco é uma edição futura estranha passar com o CI verde, o mesmo nível low das formas que já estão na B-95.
2. **Fora da letra dos ACs.** AC1 a AC12 estão atendidos com prova refeita pelo `@qa`; o AC3 pediu a chave explícita **de uma linha** (Q4), que reprova. Pôr as formas novas aqui mudaria o escopo da B-71 para "forma que o texto mostra de um jeito e o YAML lê de outro", o mesmo critério da D5 que criou a B-95.
3. **Custo e falso positivo.** Fechar TEST-RF39-02 dentro do detector por recuo pediria modelar aspas simples e coleção em fluxo em várias linhas (um leitor parcial de YAML), com risco de falso positivo e de mutantes novos. A regra candidata da B-95 (reprovar a abertura sem fechamento na mesma linha) fecha QA12 e QA13 junto com Q2 e Q7, sem tocar no detector. As regras de TEST-RF39-01 (`?` sem a chave inteira na mesma linha) e TEST-RF39-03 (U+FEFF em qualquer lugar) são da mesma família, reprovar a forma, e ficam baratas no mesmo ciclo; separadas, repetiriam um ciclo SDC inteiro no mesmo arquivo.
4. **A B-71 entrega valor agora.** DUP, MS1, W3, W4, CR, U+0085, U+2028, U+2029, aspas, explícita de uma linha, tag e SEQ reprovam; N04 morre. Segurar o merge por formas que não existem e que já têm linha não reduz risco hoje.

- [AUTO-DECISION] Iteração 2 ou adiamento? → adiamento para a B-95 (reason: itens 1 a 4 acima; todos low, não bloqueantes, fora dos ACs, nenhum presente hoje).
- [AUTO-DECISION] DOC-RF39-01 corrigido onde? → nos limites desta story (só texto do `@po`); o item (x) do comentário em `ci-workflows.test.ts` é arquivo de teste e fica na B-95, que passa a citá-lo no conserto e no critério (reason: o `@po` não edita teste; o gate já pôs o dono "`@dev` (na B-95)").
- [AUTO-DECISION] QM4 vivo? → vai junto na B-95 (fonte `? k # comentário`), como o gate propôs (reason: a cabeça já acusa a forma, QA04; falta só a fonte que mata o mutante).

### Linha B-71

`closure_proposals.b_71_implementada` do gate aceito como está (6 colunas, 7 barras, conferido por script); "propostos para a B-95" fica certo com esta decisão.

### Linha B-95 final (prevalece sobre "Texto proposto para o plano" e sobre `closure_proposals.b_95` do gate)

Parte do texto do `@qa` (`closure_proposals.b_95`), com três correções do `@po`: (a) a medição de (1) e (2) também em `db78f72` (refeita acima); (b) os ids TEST-RF39-01 a 03 ao lado dos ataques; (c) DOC-RF39-01 no conserto e no critério (o item (x) de `ci-workflows.test.ts`). Estimativa 0,15 d mantida. Conferida por script: 6 colunas, 7 barras, nenhuma barra dentro de célula, nenhum caractere invisível. O id B-95 segue livre no plano desta árvore e no `origin/main` (`417ed2b`).

| B-95 | Guardrails de texto dos workflows (G2 e G3 da `REL-FIX-004` e o detector de chave repetida da `REL-FIX-039`) enganados por formas que o texto mostra de um jeito e o YAML lê de outro (achado do `@po` na validação da `REL-FIX-039`, B-71, e do `@qa` no gate dela, `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml`; não é chave repetida escrita em linhas de chave, fica fora da B-71). Medido em cópia (`@po` em `54158ba`, e (1) e (2) de novo em `db78f72`; `@qa` em `db78f72`), no primeiro checkout e no primeiro setup-node do `ci.yml`, com o arquivo `ci-workflows.test.ts` inteiro verde (354/354 e 400/400): (1) aspas simples abertas numa linha e fechadas mais abaixo (`sparse-checkout: 'web` / `persist-credentials: false` / `'`): o PyYAML 6.0.3 lê `sparse-checkout` com o texto `web persist-credentials: false`, sem `persist-credentials` no `with` (o padrão do `actions/checkout` grava o token); a mesma forma com aspas duplas já reprova no AC22 da `REL-FIX-030`; (2) coleção em fluxo aberta no fim da linha (`x: {` / `persist-credentials: false` / `}`, e o mesmo com `node-version`): o PyYAML lê `x: {persist-credentials: false}`, sem a chave no `with`; (3) as mesmas duas formas, com a linha de dentro escrita num recuo menor que o do `with` (`sparse-checkout: 'web` / `x: y'` na coluna 8, ou `x: [` / `y: 1 ]`), fazem o detector da `REL-FIX-039` fechar o mapa e não ver um `persist-credentials: true` escrito depois do `false` (QA12, QA13 do gate da `REL-FIX-039`, TEST-RF39-02; o PyYAML lê `true`); (4) chave explícita em várias linhas, com a chave na linha de baixo do `?` (`?` sozinho, `?` com escalar em bloco, `?` só com tag): `persist-credentials: true` assim escrita depois do `false` passa e o PyYAML lê `true`; um segundo `with` assim escrito (com `ref: main` no valor) apaga o `persist-credentials` (QA01, QA02, QA28 a QA30, TEST-RF39-01); o autoteste também não tem fonte de `? k` com comentário no fim (mutante QM4 vivo); (5) U+FEFF no início do arquivo esconde do detector a chave da linha 1, e a mesma chave repetida no fim passa (QA09, TEST-RF39-03; hoje a linha 1 de todo workflow é `name:`). O `yaml` 2.9.0 recusa todas as formas (erro de recuo, de chave em várias linhas ou `DUPLICATE_KEY`). Hoje, fora de corpo de escalar em bloco e de comentário, nenhum workflow tem linha com número ímpar de aspas simples, `{` ou `[` aberto no fim da linha, chave explícita nem U+FEFF. Como o GitHub Actions lê essas formas não foi conferido. Conserto candidato: reprovar, em toda linha de workflow fora de corpo de escalar em bloco, aspa simples aberta sem fechamento na mesma linha, `{` ou `[` sem fechamento na mesma linha, `?` cuja chave não esteja inteira na mesma linha, e U+FEFF em qualquer lugar do arquivo; fonte de `? k # comentário` no autoteste da `REL-FIX-039`; o item (x) dos limites de `ci-workflows.test.ts` acertado por acréscimo: declara (3) a (5) e corrige a frase de que a linha de dentro de aspas simples ou de coleção em fluxo "não é lida" (DOC-RF39-01). Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-71 | 0,15 d | as formas (1) a (5), com `persist-credentials` e, onde couber, com `node-version`, reprovam com mensagem que diz o arquivo, a linha e o conserto; QM4 morre; o item (x) dos limites diz o que a regra nova cobre (DOC-RF39-01); nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-004`, da `REL-FIX-026`, da `REL-FIX-030` e da `REL-FIX-039` seguem sem afrouxar; lint, typecheck e test verdes |
