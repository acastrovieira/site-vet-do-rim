# REL-FIX-073 — Guardrails de texto dos workflows: formas que o texto mostra de um jeito e o YAML lê de outro (aspas simples e coleção em fluxo em várias linhas, `?` em várias linhas, U+FEFF) (só teste)

**Status:** Done (2026-12-09; mesclada pelo PR #142, merge `de373dc`; gate do `@qa` PASS; CI do PR: run `48405204430` (`pull_request`, cabeça `8ce079e`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2331 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-95** de `docs/plano-conclusao-2026-12.md:149`; achados **TEST-RF39-01**, **TEST-RF39-02**, **TEST-RF39-03** (low) e **DOC-RF39-01** (low) e o mutante **QM4** do gate `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml` (`issues:` e `mutations.proprios`); G2 e G3 da `REL-FIX-004` (`docs/stories/REL-FIX-004.guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.md`) e detector de chave repetida da `REL-FIX-039` (`docs/stories/REL-FIX-039.guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.md`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,2 d** (o `@po` subiu de 0,15 d: D5 em "Decisões do `@po`"; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-039` (B-71), já no `main` (merge `4a56be9`). Árvore do levantamento: `origin/main` em `03b4da1`, worktree `wt/b95`, branch `local/b95`.
**Numeração:** `REL-FIX-073` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`) e sem editar workflow.** Só cresce um arquivo de teste: `web/tests/unit/guardrails/ci-workflows.test.ts`. Nenhum arquivo de `.github/workflows/` muda: as formas ficam em **amostras de texto dentro do teste** (o workflow real fica certo).
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` de `03b4da1` do **repositório inteiro** (o guardrail lê `.github/`, `web/package.json` e `docs/`), fora da árvore, com `web/node_modules` por link, Node v22.23.5 (apagada no fim). Cada forma da tabela abaixo foi escrita **uma por vez** no `ci.yml` da cópia (primeiro checkout, linhas 38 a 42, e primeiro setup-node, linhas 44 a 48), rodado o arquivo `ci-workflows.test.ts` inteiro (400 testes) e lido o `ci.yml` resultante com o **PyYAML 6.0.3** (`yaml.safe_load`) e com o pacote **`yaml` 2.9.0** de `web/node_modules` (`parseDocument`, só os códigos de erro). O desenho foi experimentado num protótipo descartável de ~35 linhas em Python, fora da árvore. O protótipo não é a implementação.

## Problema

### Em linguagem simples (para o dono)

Os workflows do GitHub (`.github/workflows/*.yml`) rodam o CI. Três testes de texto protegem coisas pequenas e importantes: o checkout precisa dizer `persist-credentials: false` (senão o token do repositório fica gravado na pasta `.git` do job), o `setup-node` precisa fixar a versão do Node, e nenhuma chave pode aparecer duas vezes no mesmo bloco (o YAML usa a última, o teste lia a primeira). Esses testes leem o arquivo **como texto, linha a linha**, não como YAML.

O `@po` e o `@qa` da `REL-FIX-039` acharam formas de escrever o arquivo em que **o texto mostra uma coisa e o YAML lê outra**: uma aspa simples aberta numa linha e fechada três linhas abaixo, uma chave `{` ou `[` aberta no fim da linha, uma chave `?` com o nome na linha de baixo, e um caractere invisível (U+FEFF) no início do arquivo. Com qualquer uma delas, o teste vê `persist-credentials: false` e fica verde, mas o YAML guarda **outra coisa**: ou o `false` virou parte de um texto, ou o `true` escrito depois vence. O resultado é um checkout que grava o token com o CI verde.

**Hoje nenhum workflow tem essas formas** (medido, abaixo). É proteção contra estrago futuro, não conserto de bug. A story pede que o teste **reprove essas formas** (em vez de tentar entendê-las), com mensagem que diz arquivo, linha e conserto.

### No código (conferido em `03b4da1`, arquivo de 1850 linhas, 400 testes)

- `stepWith` (`:750`) lê o `with:` do passo por recuo (`^ {8}with:` e linhas com 10 espaços); G2 (`:831`) procura `persist-credentials: false` com 10 espaços de recuo nessas linhas, G3 (`:847`) procura `node-version:` com 10 espaços. Uma linha de dentro de aspas simples ou de coleção em fluxo, escrita com 10 espaços, **parece** chave do `with` e o teste a aceita.
- `dupKeyProblems` (`:1673`) mantém uma pilha de mapas por recuo. Uma linha de dentro de aspas simples ou de coleção em fluxo escrita com **recuo menor** que o do `with` é lida como chave e **fecha o mapa**; um `persist-credentials: true` escrito depois do `false` abre mapa novo e não é visto como repetido.
- A chave explícita é lida só na forma de uma linha (`DUP_KEY_EXPLICIT`, `:1666`: `?`, espaço, nome); `?` sozinho, `?` com cabeçalho de escalar em bloco ou só com tag não casa e a linha é pulada. Nenhuma fonte do autoteste tem `? k # comentário` (mutante QM4 vivo).
- O U+FEFF no início do arquivo faz a linha 1 não casar com nenhum padrão do detector; a mesma chave repetida no fim passa.
- A aspa **dupla** aberta já reprova no AC22 da `REL-FIX-030` (`escapeKeyProblems`, `:1490`; o teste `:1513`). A aspa simples e a coleção em fluxo **não** têm regra equivalente.
- Item (x) do comentário de limites (`:712` em diante) diz, nas linhas `:723-724`, que a linha "que parece chave dentro de aspas simples ou de coleção em fluxo abertas e fechadas em outra linha" é "pendência B-95" e (no gate, DOC-RF39-01) que "não é lida"; medido: ela **é** lida (fecha o mapa), o texto precisa ser acertado.

## Estado de hoje, medido

Base: `ci-workflows.test.ts` **400/400** (isolado). `npm test` da base (informado pelo orquestrador): **2264**; **não rodei** o `npm test` completo nem `lint`/`typecheck` (a cópia só mexe em workflow e no arquivo de teste, e o worktree só ganha esta story).

Formas escritas no `ci.yml` da cópia, uma por vez. "Arquivo" é o `ci-workflows.test.ts` inteiro (400 testes). "PyYAML" é o que `safe_load` entrega no `with` do passo mexido.

### Texto exato das formas

As linhas abaixo **substituem** (F1 a F2) ou **vêm logo depois** (F3 a F4) da linha indicada. Recuo de 10 espaços é o do `with:` (o `ci.yml` real); "col. 8" é recuo de 8 espaços. Dentro do bloco, a barra vertical da esquerda só marca o começo de cada linha do arquivo (não faz parte do texto) e o que vem entre parênteses é nota.

```text
Alvo PC = "          persist-credentials: false"   (checkout, linha 42 do ci.yml)
Alvo NV = "          node-version: '22.18.0'"       (setup-node, linha 47 do ci.yml)

F1-pc   (troca PC)   |          sparse-checkout: 'web
                     |          persist-credentials: false
                     |          '
F1-nv   (troca NV)   |          x: 'a
                     |          node-version: 22.18.0
                     |          '
F2-pc   (troca PC)   |          x: {
                     |          persist-credentials: false
                     |          }
F2-nv   (troca NV)   |          x: {
                     |          node-version: 22.18.0
                     |          }
F2s-pc  (troca PC)   |          x: [
                     |          persist-credentials: false
                     |          ]
F3a-pc  (depois PC)  |          sparse-checkout: 'web
                     |        x: y'                          (col. 8)
                     |          persist-credentials: true
F3b-pc  (depois PC)  |          x: [
                     |        y: 1 ]                         (col. 8)
                     |          persist-credentials: true
F3a-nv  (depois NV)  |          x: 'a
                     |        y: z'                          (col. 8)
                     |          node-version: '18.0.0'
F3b-nv  (depois NV)  |          x: [
                     |        y: 1 ]                         (col. 8)
                     |          node-version: '18.0.0'
F4a-pc  (depois PC)  |          ?
                     |            persist-credentials
                     |          : true
F4b-pc  (depois PC)  |          ? |-
                     |            persist-credentials
                     |          : true
F4c-pc  (depois PC)  |          ? !!str
                     |            persist-credentials
                     |          : true
F4d     (depois PC)  |        ?                               (col. 8)
                     |          with
                     |        :
                     |          ref: main
F5      (arquivo)    | U+FEFF antes de "name:" na linha 1, e "name: outro nome" acrescentado no fim
```

### Resultado medido

| Forma | Arquivo hoje | PyYAML 6.0.3 lê | `yaml` 2.9.0 |
|---|---|---|---|
| F1-pc | **400/400** (passa) | `with` = `fetch-depth: 0` e `sparse-checkout: 'web persist-credentials: false '`; **sem** `persist-credentials` | erros `MISSING_CHAR` e `MULTILINE_IMPLICIT_KEY` |
| F1-nv | **400/400** | `with` do setup-node = `x: 'a node-version: 22.18.0 '`; **sem** `node-version` | só `MISSING_CHAR` (refeito pelo `@po`) |
| F2-pc | **400/400** | `with` = `fetch-depth: 0` e `x: {persist-credentials: false}`; **sem** a chave | `BAD_INDENT`, `BLOCK_AS_IMPLICIT_KEY`, `MULTILINE_IMPLICIT_KEY`, `DUPLICATE_KEY` |
| F2-nv | **400/400** | `x: {node-version: 22.18.0}`; **sem** `node-version` | idem |
| F2s-pc | **400/400** | `x: [{persist-credentials: false}]`; **sem** a chave | idem |
| F3a-pc | **400/400** | `persist-credentials` = **True**, `sparse-checkout: 'web x: y'` | `MISSING_CHAR`, `BLOCK_AS_IMPLICIT_KEY` |
| F3b-pc | **400/400** | `persist-credentials` = **True**, `x: [{y: 1}]` | `BAD_INDENT`, `BLOCK_AS_IMPLICIT_KEY` e outros |
| F3a-nv | **400/400** | `node-version` = **'18.0.0'** (G3 lê `22.18.0`) | `MISSING_CHAR` e outros |
| F3b-nv | **400/400** | `node-version` = **'18.0.0'** | `BAD_INDENT` e outros |
| F4a-pc | **400/400** | `persist-credentials` = **True** | `DUPLICATE_KEY` |
| F4b-pc | **400/400** | `persist-credentials` = **True** | `DUPLICATE_KEY` |
| F4c-pc | **400/400** | `persist-credentials` = **True** | `DUPLICATE_KEY` |
| F4d | **400/400** | `with` = `ref: main` (o segundo `with` apaga o primeiro; **sem** `persist-credentials`) | `DUPLICATE_KEY` |
| F5 | **400/400** | `name` = `outro nome` (o PyYAML descarta o U+FEFF, lê o último) | `DUPLICATE_KEY` |

**Já reprovam hoje (controles da classe, não entram como burla):**

- Aspa **dupla** aberta (F1-pc com `sparse-checkout: "web` na primeira linha e `"` sozinha no fecho): **341/400**, 59 testes vermelhos; o primeiro é `AC22 (REL-FIX-030)`. O PyYAML lê o mesmo que em F1-pc (sem `persist-credentials`).
- `? persist-credentials # c` seguido de `: true` (chave explícita **de uma linha** com comentário): **358/400**, 42 vermelhos; o primeiro é `REL-FIX-039 (AC1)`. É a forma que o mutante QM4 deixaria passar (ver abaixo).

**Mutante QM4** (apagar de `DUP_KEY_EXPLICIT`, `:1666`, o trecho `(?:[ \t]+#.*)?` antes do `$`): **400/400** (vivo), medido. Com uma fonte nova `['QM4-FONTE', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          ? persist-credentials # c', '          : true']]` em `DUP_KEY_SOURCES`: **o código real fica 401/401** e o QM4 fica **400/401** (cai só `REL-FIX-039 (AC3): QM4-FONTE (burla, ci.yml) reprova`). Medido numa cópia do arquivo; a fonte não está no worktree.

**Workflows de hoje.** `ci-workflows.test.ts` lê `readdirSync(.github/workflows)`: são **7** arquivos (`backup-restore-test.yml`, `backup-supabase.yml`, `ci.yml`, `deploy-edge-function.yml`, `schema-drift.yml`, `staging.yml`, `supabase-keep-alive.yml`), não os 5 do texto da linha B-95 (os dois de backup entraram depois). Varredura do protótipo (descrito em "Desenho") nos 7: **0 achado** nas quatro regras; nenhum U+FEFF; linha 1 de todos é `name:`.

**Falsos positivos que a regra ingênua teria (medidos por varredura crua, sem pular nada):**

- **Comentário com apóstrofo:** 4 linhas de comentário de `ci.yml` têm **uma** aspa simples só (`:309`, `:310`, `:386`, `:387`: `# ... curl ... -H 'Accept:` e a continuação `# application/vnd.oci...'`). A regra precisa pular comentário de linha inteira (e o comentário no fim da linha).
- **Corpo de escalar em bloco:** 7 linhas de `run:` terminam em `{` ou `[` (5 em `backup-supabase.yml`, 2 em `ci.yml`). A regra precisa pular o corpo de escalar em bloco (como `dupKeyProblems` já faz). Aspa simples ímpar dentro de corpo de bloco: 0 hoje.

**Não medido:** como o GitHub Actions lê cada forma (o PyYAML e o `yaml` não são o parser do Actions; a regra reprova a forma e **não depende** da resposta, como as das `REL-FIX-026`, `030` e `039`). Efeito real no token: nenhum workflow tem a forma, então não houve execução no Actions.

## Divergências entre a linha B-95 do plano e o código desta árvore

1. **"cinco workflows"** no gate da `REL-FIX-039` (a linha B-95 não diz "cinco"; corrigido pelo `@po`): hoje são **7** (`backup-restore-test.yml` e `backup-supabase.yml` são mais novos). A regra varre todo `workflowFiles` e dá 0 nos 7.
2. **Números de linha.** Os da linha (`ci.yml`, "primeiro checkout", "primeiro setup-node") são os de hoje: checkout nas linhas 38 a 42 e setup-node nas 44 a 48; `ci-workflows.test.ts` tem 1850 linhas (o gate falava em 400 testes, conferido: 400/400).
3. **O conserto candidato da linha diz "em toda linha de workflow fora de corpo de escalar em bloco".** Medido: precisa pular **também o comentário** (4 falsos positivos em `ci.yml`, acima). O `@dev` pula comentário de linha inteira e de fim de linha.
4. **A linha afirma "o `yaml` 2.9.0 recusa todas as formas".** Conferido nas formas de hoje (F1-pc, F2-pc, F3a, F3b, F4a, F4d, F5 por `parseDocument`): todas dão erro; F4 e F5 só `DUPLICATE_KEY`.
5. **Escopo do pedido do orquestrador x linha:** o pedido resume (1) a (3); a linha B-95 tem **cinco** itens. Esta story cobre os cinco (a linha é a fonte do escopo); (4) e (5) são separáveis se o `@po` preferir (D6).

## Valor

Um checkout sem `persist-credentials: false` grava o token do repositório no `.git/config` do job; um setup-node sem a versão fixa usa outro Node. Hoje essas defesas são texto lido linha a linha, e as formas acima as enganam com o CI verde. Depois desta story, quem escrever uma delas recebe, no teste, o arquivo, a linha e o que escrever no lugar.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**D1 (um detector novo por acréscimo, sem editar G2, G3 nem `dupKeyProblems`).** Uma função nova no mesmo arquivo (nome sugerido `foldedFormProblems`; o `@dev` decide), no estilo de `escapeKeyProblems` (`:1490`): `(file, source) => Array<{ file, line, text, reason }>`, lendo **toda** linha de **todo** workflow, sem recorte de passo. Pula **corpo de escalar em bloco** (mesmo critério de `dupKeyProblems`: `DUP_KEY_BLOCK` e recuo maior que o da chave; a linha que **abre** o bloco, como `? |-`, é conferida) e **comentário** (linha inteira e fim de linha; o `#` só abre comentário fora de aspas e depois de espaço, então `run: echo 'a # b'` não é comentário e `x: 'a' # it's` é). Em cada linha restante, reprova:

1. **R1, aspa simples aberta** (texto corrigido pelo `@po`, D1): aspa simples **que abre escalar** e não fecha na mesma linha (`''` é a aspa escapada). Abre escalar só a aspa **no começo de um nó**: depois do recuo, de `- `, de `? `, de `: ` (dois-pontos seguido de espaço ou fim), de propriedade (`!tag`, `&nome`) ou, dentro de coleção em fluxo aberta na própria linha, depois de `{`, `[` ou `,`. Apóstrofo **no meio de escalar simples** (`it's`, `Don't`, `x: y'`) não abre nada e não conta. **Não** é contagem de aspas por paridade: a paridade deixa passar `it's: 'web` (medido pelo `@po`, A1). Na forma F1 as duas linhas saem (a de abertura e a `'` sozinha, que também está no começo do nó).
2. **R2, coleção em fluxo aberta** (texto corrigido pelo `@po`, D1): `{` ou `[` **no começo de um nó** (mesmas posições da R1) sem o fecho na mesma linha, contando só o aninhamento aberto ali (um `}` ou `]` dentro de escalar simples antes, como em `x}: {`, não fecha nada: medido pelo `@po`, A2 e A3); e linha cujo conteúdo, tirado o `- `, **começa** por `}` ou `]` (fecho de coleção aberta em outra linha; em contexto de bloco isso nunca é escalar válido). `${{ ... }}` começa por `$`, é escalar simples e passa.
3. **R3, `?` sem a chave inteira na mesma linha:** linha que, tirado o marcador `- `, é só `?`, `?` com cabeçalho de escalar em bloco, ou `?` só com tag, **com ou sem comentário no fim** (`? # c` também: medido pelo `@po`, A5). `? k` e `? k # comentário` (de uma linha) seguem aceitos: já lê o `DUP_KEY_EXPLICIT`.
4. **R4, U+FEFF** em qualquer lugar do arquivo (escrito como escape no teste; nenhum literal).

Cada problema sai como `arquivo:linha: texto (até 120 caracteres): motivo` e uma frase de conserto única (estilo `ESCAPE_FIX`, `:1497`), no formato de mensagem do AC2 da `REL-FIX-039` (`:1818`; correção do `@po`: não existe `assertFindingShape` no arquivo).

**D2 (reprovar a forma, não lê-la).** A linha pede "reprovar"; não pede um parser. Ler a forma por recuo exigiria entender aspas e fluxo em várias linhas, que é onde está o buraco. Com a R1 e a R2 pela posição de começo de nó (correção do `@po`), `name: Don't` e `run: echo [x` **não** são acusados (o apóstrofo e o `[` estão no meio de escalar simples). Sobra como **falso positivo aceito** (falha alto, conserto: reescrever na mesma linha) o que a leitura de uma linha só não distingue; o `@dev` declara no item (x) o que sobrar. Medido pelo `@po` com o protótipo dele: **nenhum** achado nos 7 workflows de hoje.

**D3 (fonte e autoteste, mesmo estilo das `REL-FIX-030` e `039`).** Tabela de fontes em memória `[id, grupo, arquivo, linhas]` (B reprova, C controle passa) escrita no `ci.yml` real **ao fim** (como `withWorkflowSource`, `:1737`) ou no ponto que cada forma pede; os testes afirmam a **linha acusada dentro da fonte** (como o AC3 da `REL-FIX-039`). Caracteres invisíveis só por escape.

**D4 (a amostra tem que enganar de verdade).** Para cada burla B, o teste também confere que o **guardrail de hoje** a aceita: G2 e G3 (reutilizar `stepWith`, `usesAction` e as expressões de `:831` e `:847` sobre o passo da amostra) ou `dupKeyProblems` devolvendo `[]`. Sem isso o autoteste poderia passar com uma amostra que o G2 já reprova (a razão errada).

**D5 (item (x) por acréscimo; DOC-RF39-01).** O item (x) do comentário de limites (`:712` em diante) ganha um parágrafo que declara o que a regra nova cobre (R1 a R4) e o que fica fora (falso positivo aceito da D2; como o Actions lê as formas não foi conferido). A frase das linhas `:723-724` ("linha que parece chave dentro de aspas simples ou de coleção em fluxo abertas e fechadas em outra linha (pendência B-95)") é **substituída** por uma que diga que a linha de dentro **é lida e fecha o mapa** do detector e que a forma agora **reprova** pela regra nova. É a única linha de teste existente que muda (AC11).

**D6 (QM4).** Uma fonte de grupo B com `? persist-credentials # c` e `: true`, no autoteste da `REL-FIX-039` (`DUP_KEY_SOURCES`, `:1749`); mata o QM4 (medido acima).

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts`; amostras sintéticas; qualquer caractere invisível só por escape.

1. **AC1 (varredura real).** Um teste `REL-FIX-073 (AC1)` roda o detector novo em **todo** `workflowFiles` (os 7 de hoje) e espera `[]`. Falha com uma linha por problema, arquivo, linha, texto e o conserto, nada além.
2. **AC2 (aspa simples aberta; B-95 (1)).** As fontes F1-pc e F1-nv (e as variantes com o mesmo texto sobre o setup-node) reprovam: o detector acusa **a linha de abertura e a do fecho** (o teste afirma as duas linhas **dentro da fonte**, como o AC3 da `REL-FIX-039`; no protótipo, com a forma no lugar real, saíram as linhas 42 e 44 em F1-pc e 47 e 49 em F1-nv). D4 vale: G2 e G3 aceitam a amostra. A mesma forma com aspa dupla continua reprovada pelo AC22 da `REL-FIX-030` (controle: o detector novo **não** precisa acusá-la). **Acréscimo do `@po`:** as fontes **A1** (`          it's: 'web` / `          persist-credentials: false` / `          a' # b'`) e **A4** (o mesmo no setup-node: `          it's: 'a` / `          node-version: 22.18.0` / `          b' # c'`) reprovam, acusando **pelo menos a linha de abertura** (a de fecho tem a aspa no meio de escalar simples e não precisa sair). D4 vale (medido pelo `@po`: arquivo 400/400 com cada uma no lugar real; o PyYAML lê `it's: 'web persist-credentials: false a'` e `it's: 'a node-version: 22.18.0 b'`, sem a chave).
3. **AC3 (coleção em fluxo aberta; B-95 (2)).** F2-pc, F2-nv e F2s-pc reprovam, acusando a linha de abertura (`x: {` e `x: [`) e a do fecho (`}` e `]` sozinhos). **Acréscimo do `@po`:** as fontes **A2** (`          x}: {` / `          persist-credentials: false` / `          }`) e **A3** (`          x]: [` / `          persist-credentials: false` / `          ]`) reprovam, acusando a linha de abertura e a do fecho. D4 vale (medido pelo `@po`: 400/400 com cada uma no lugar real; o PyYAML lê `x}: {persist-credentials: false}` e `x]: [{persist-credentials: false}]`).
4. **AC4 (recuo menor; B-95 (3)).** F3a-pc, F3b-pc, F3a-nv e F3b-nv reprovam, acusando **a linha de abertura** (correção do `@po`: a linha da col. 8, `x: y'` e `y: 1 ]`, tem a aspa e o `]` no meio de escalar simples; com a R1 e a R2 corrigidas ela **não** precisa sair, e o teste não deve exigir nem proibir). D4 vale **com `dupKeyProblems`**: nas amostras F3a-pc e F3b-pc o detector da `REL-FIX-039` devolve `[]` (o `persist-credentials: true` depois do `false` não é visto), o que a amostra tem de provar.
5. **AC5 (`?` em várias linhas; B-95 (4)).** F4a-pc, F4b-pc, F4c-pc, F4d e **A5** (acréscimo do `@po`: `          ? # c` / `            persist-credentials` / `          : true` depois do `false`; medido 400/400 e PyYAML `persist-credentials: True`) reprovam, acusando a linha do `?`. F4b usa o cabeçalho de escalar em bloco com indicador de corte (QA02 do gate). D4 vale com `dupKeyProblems` (`[]` nas amostras). A chave explícita **de uma linha** (`? k`, `? k # c`) **não** é acusada pelo detector novo (segue com o `DUP_KEY_EXPLICIT`).
6. **AC6 (U+FEFF; B-95 (5)).** F5 reprova: o detector acusa o U+FEFF no início (linha 1) e o mesmo caractere no meio do arquivo (segunda amostra, U+FEFF no começo de uma linha do meio), e a mensagem diz que o caractere está ali (`U+FEFF`). A fonte escreve o caractere por escape (`\uFEFF`).
7. **AC7 (mensagem).** A falha diz **arquivo, linha (a física, contada por LF), texto aparado a 120 caracteres e o conserto**, uma linha por problema, o conserto uma vez, e nenhum trecho do workflow além das linhas acusadas (`assert.equal` na mensagem inteira, como o AC2 da `REL-FIX-039`, `:1818`). O conserto diz: escreva a aspa ou a coleção **inteira na mesma linha**, escreva a chave `?` na mesma linha ou use `chave:`, e tire o U+FEFF.
8. **AC8 (formas legítimas continuam verdes).** Fontes de grupo C, cada uma devolvendo `[]` do detector novo **e** do `dupKeyProblems` (e, quando houver `with`, G2/G3 sobre a amostra):
   - os 7 workflows reais (AC1);
   - aspas simples **fechadas na linha** (`name: 'a: b'`, `run: echo 'x'`, `'it''s'`), coleção em fluxo **fechada** (`with: { a: 1, b: [1, 2] }`) e `if: ${{ github.event_name == 'push' }}`;
   - **comentário** de linha inteira e de fim de linha com apóstrofo, `[` ou `{` soltos (a classe das linhas 309, 310, 386 e 387 do `ci.yml`), incluindo `if: x == 'a' # it's`;
   - **acréscimo do `@po`:** apóstrofo e colchete no meio de escalar simples e `#` dentro de aspas: `name: Don't`, `run: echo [x`, `run: echo "it's"` e `run: echo 'a # b'` (com a R1 e a R2 pela posição de começo de nó, nenhum é acusado; medido no protótipo do `@po`);
   - **corpo de escalar em bloco** com `{`, `[`, aspa simples ímpar e `? k` sozinho no fim da linha (a classe das linhas de `run:` de `backup-supabase.yml` e `ci.yml`);
   - chave explícita de uma linha `? persist-credentials` e `: false`, e `? persist-credentials # c` (o QM4 prende o segundo; ver AC9);
   - o item `- ` na frente de cada regra (a forma `- x: {` também reprova; a forma fechada `- x: { a: 1 }` passa).
9. **AC9 (QM4).** A fonte de grupo B `QM4-FONTE` da D6 entra em `DUP_KEY_SOURCES`; com o `DUP_KEY_EXPLICIT` sem o trecho de comentário (mutante QM4), o teste `REL-FIX-039 (AC3)` dela fica vermelho; com o código real, verde. Nenhuma outra linha de `DUP_KEY_SOURCES` muda.
10. **AC10 (item (x), DOC-RF39-01).** O parágrafo novo do item (x) existe e cita R1 a R4, o falso positivo aceito (D2) e que o Actions não foi conferido; a frase de `:723-724` é trocada (D5). Um teste não confere comentário; a conferência é por `git diff` (AC11) e leitura do `@qa`.
11. **AC11 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo de teste mostra só linhas `+`, **exceto** as linhas da frase de `:723-724` (no máximo 2 `-`); nenhum `skip`, `todo` ou `only`; os 400 testes de hoje seguem com os mesmos nomes (`grep -c "^test("` e a contagem do `node --test`); `ci-workflows.test.ts` isolado: **400 + N** testes verdes, com N a contagem dos `test(` e das fontes novas (cada fonte do laço é um teste, como no laço de `:1795`). Nenhum teste da `REL-FIX-004`, `026`, `030` ou `039` é editado ou enfraquecido.
12. **AC12 (mutantes do detector novo).** Cada mutante da tabela "Mutantes do detector novo" é aplicado **um por vez** em cópia do repositório inteiro e deixa vermelho **pelo menos um** teste `REL-FIX-073` (o `@dev` registra `falhou/total` e o nome do teste); com o detector devolvendo `[]`, os testes `REL-FIX-073` de B caem e os de C seguem verdes (vermelho antes do verde).
13. **AC13 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test` (cabeçalho `:1-9`), sem `console.`, sem escrever em disco; `guardrails-sem-import.test.ts` verde sem edição.
14. **AC14 (escopo).** `git diff --stat origin/main` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). **Nada** em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste.
15. **AC15 (gate de saída e higiene).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."), `npm test` = base + N (a base de hoje é 2264; medir de novo antes de começar, porque B-88 e B-79 podem entrar antes); nenhum caractere invisível literal (`rg -nP` por ponto de código no arquivo e na story, incluindo U+FEFF); sem PII; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

**1. Formas de hoje (tabela "Resultado medido" e A1 a A5 de "Validação do `@po`").** Todas vivas hoje (400/400). Cada uma, escrita como fonte B, deve deixar vermelho o teste da própria fonte e (por D4) provar que G2, G3 ou `dupKeyProblems` a aceitam: F1-pc, F1-nv, F2-pc, F2-nv, F2s-pc, F3a-pc, F3b-pc, F3a-nv, F3b-nv, F4a-pc, F4b-pc, F4c-pc, F4d, F5 e A1 a A5. O mutante "apagar o detector novo" (devolver `[]`) deixa as 19 vermelhas.

**2. QM4** (apagar `(?:[ \t]+#.*)?` de `DUP_KEY_EXPLICIT`): vivo hoje, 400/400; morre pela fonte `QM4-FONTE` (AC9). Medido.

**3. Mutantes do detector novo (a implementação do `@dev` os define; propostos, **não medidos**, a medir pelo `@dev` e pelo `@qa`):**

| # | Mutação no detector novo | Deve matar |
|---|---|---|
| M1 | sem R1 (aspa simples) | F1-pc, F1-nv, F3a-pc, F3a-nv |
| M2 | sem R2 (`{` e `[`) | F2-pc, F2-nv, F2s-pc, F3b-pc, F3b-nv |
| M3 | sem R3 (`?` sem chave) | F4a-pc, F4b-pc, F4c-pc, F4d |
| M4 | sem R4 (U+FEFF) | F5 |
| M5 | R4 só no início do arquivo (não no meio) | a segunda amostra do AC6 |
| M6 | não pula comentário | o controle de comentário com apóstrofo (AC1 também, pelas linhas 309, 310, 386 e 387; contagem por `grep`, mutante não executado) |
| M7 | não pula o corpo de escalar em bloco | o controle de corpo de bloco (AC1 também: 7 linhas de `run:` que terminam em `{` ou `[`; contagem por varredura, mutante não executado) |
| M8 | R1 acusa só a linha de abertura (não a `'` sozinha do fecho) | F1-pc e F1-nv (linha do fecho) |
| M8b | R2 não acusa a linha que começa por `}` ou `]` | F2-pc, F2-nv, F2s-pc, A2, A3 (linha do fecho) |
| M9 | `?` aceito quando o `- ` vem antes (`- ?`) | uma fonte B com `- ?` sozinho |
| M10 | R3 acusa também `? k` de uma linha | o controle `? persist-credentials` e `? persist-credentials # c` |
| M11 | mensagem sem a linha, sem o texto ou sem o conserto | o teste da mensagem (AC7), um mutante para cada parte |
| M12 | R1 por paridade (sobra aspa depois de tirar os pares) em vez de posição de começo de nó (acréscimo do `@po`) | A1 e A4 (e o controle `name: Don't`) |
| M13 | R2 por contagem de `{`/`[` contra `}`/`]` na linha (acréscimo do `@po`) | A2 e A3 (e o controle `run: echo [x`) |
| M14 | comentário cortado no primeiro ` #` antes de tirar as aspas (acréscimo do `@po`) | o controle `run: echo 'a # b'` |
| M15 | R3 sem o `?` seguido só de comentário (acréscimo do `@po`) | A5 |

## Tarefas (ordem TDD)

- [x] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-039` (`issues:`, `ataques.burlas_que_passam`) e o trecho `:690-740` (item (x)), `:750-870` (G2, G3), `:1490-1530` (AC22 da `REL-FIX-030`), `:1660-1850` (`REL-FIX-039`) de `ci-workflows.test.ts`.
- [x] **T2.** (cópia feita e `ci-workflows.test.ts` 400/400 na base conferidos pelo `@sm`/`@po`; o `@dev` **não** remediu o `npm test` da base: usou o 2264 do orquestrador; a cópia do `@dev` foi para os mutantes) Cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); confirmar a base: `ci-workflows.test.ts` 400/400 e `npm test` da cabeça (medir; a base de hoje é 2264).
- [x] **T3 (vermelho).** Escrever as fontes B e C (D3) e o teste de varredura real (AC1) **antes** do detector; ver as 19 burlas (14 do `@sm` e A1 a A5 do `@po`) vermelhas e os controles verdes contra o detector vazio; e a fonte `QM4-FONTE` (AC9) verde no código e vermelha no mutante.
- [x] **T4 (verde).** Escrever o detector (R1 a R4, D1), a mensagem (AC7) e o parágrafo do item (x) com a frase trocada (D5); rodar o arquivo isolado e o `npm test`.
- [x] **T5 (mutantes).** Refazer os mutantes do AC12 na cópia, um por vez (trecho único, contagem 1 conferida); registrar `falhou/total` e o teste; apagar a cópia.
- [x] **T6.** Conferir AC11 a AC15 (`git diff -U0`, contagens, `rg` dos invisíveis, nenhum arquivo fora do previsto, lint, typecheck e test da raiz); marcar as caixas, File List, Dev Agent Record e Change Log.
- [x] **T7 (pós-gate FAIL, iteração 2).** TEST-RF73-01 em TDD (fontes W vermelhas contra `8012762`, depois o conserto e a frase do item (x)); fontes de TEST-RF73-02; amarração de TEST-RF73-03; mutantes refeitos; lint, typecheck e test. Ver "Correção pós-gate FAIL" no Dev Agent Record.

## Riscos

1. **Mesmo arquivo que a B-88 e a B-79, em sequência.** Esta story (B-95), a **B-88** (lacunas do AC22 da `REL-FIX-030`: fontes `CT4` e `PB12`, teste da mensagem do escape, frase no item (viii)) e a **B-79** (chave `uses` fabricada por tag de YAML, `%` no começo da linha e `!!`/`!<` em qualquer lugar, também no item (viii)) editam `ci-workflows.test.ts` e **entram uma depois da outra** (esta primeiro, pela ordem do lote). Consequências: (a) a base muda: as contagens 400 (arquivo) e 2264 (`npm test`) são **de hoje**; quem vier depois mede de novo, e os `+N` de cada story somam; (b) risco de conflito textual no comentário de limites (a B-95 mexe no item (x), a B-88 e a B-79 no (viii)) e no fim das tabelas de fontes (`DUP_KEY_SOURCES` aqui; `ESCAPE_SOURCES` e `USES_SOURCES` lá): rebase e resolução ficam com quem entrar depois; (c) **interação de regra**: a B-79 reprova `!!` e `!<` em **toda** linha de workflow e esta story acrescenta fontes de texto com `!!str` (F4c). o `@dev` da B-79 confere se a regra dela alcança as amostras desta story (não medido); (d) o item (x) e o (viii) são parágrafos separados do comentário: nenhuma das três mexe no mesmo parágrafo.
2. **Falso positivo aceito (D2).** Escalar simples com apóstrofo no meio, ou `{`/`[` sem fecho fora de aspas, bloco e comentário, passa a reprovar. Hoje: 0 nos 7 workflows. O conserto está na mensagem.
3. **Comentário e bloco têm que ser pulados** (4 linhas de comentário e 7 de corpo de bloco que a regra ingênua acusaria, medido). Quem mexer no recorte do bloco tem o M6 e o M7.
4. **Quebra de linha que não é LF.** `dupKeyProblems` divide por `\r`, U+0085, U+2028 e U+2029 (`DUP_KEY_BREAK`, `:1659`); o detector novo conta a linha física por LF. Com CRLF, `\r` no fim da linha não pode virar aspa nem fluxo aberto. O `@dev` decide e declara no item (x); não medi CRLF com o detector novo (o gate da `REL-FIX-039` mediu que 162 testes antigos já caem com CRLF no arquivo inteiro).
5. **A aspa dentro de aspa dupla e `#` dentro de aspas.** `echo "it's"` não pode acusar R1; um `#` entre aspas não é comentário. O protótipo trata o primeiro (tira os pares `"..."` antes); o segundo (cortar o comentário num `#` entre aspas) pode dar falso negativo ou positivo em casos raros. Fonte de controle a critério do `@dev`.
6. **Autoteste só em memória.** Nenhuma forma é gravada em `.github/workflows/`; o teste monta o texto em memória (como a `REL-FIX-039`). Um erro de montagem (linha acusada fora da fonte) é pego pelo AC3 da `REL-FIX-039`, repetido aqui por fonte.
7. **Como o GitHub Actions lê as formas não foi conferido.** A regra reprova a forma de qualquer modo (D2); se um dia o Actions as lesse de outro jeito, nada muda na regra.
8. **Caractere invisível em edição futura.** O U+FEFF entra só como escape; `rg -nP` no AC15.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml` (as formas ficam em amostras de texto) e em `web/src`.
- Ler as formas por parser (D2) ou entender aspas e fluxo em várias linhas por recuo.
- `Persist-Credentials: true` com outra caixa (INFO-RF39-01 do gate: o Actions pode tratar nome de input sem caixa; **não conferido**; fica sem regra).
- As lacunas do AC22 da `REL-FIX-030` (B-88) e a chave `uses` por tag (B-79): outras stories, depois desta.
- Chave repetida **escrita em linhas de chave** (B-71, já no `main`).
- Reabrir os limites das `REL-FIX-004`, `026`, `030` e `039` além do que o item (x) pede (D5).
- Editar o plano, os gates ou `docs/STATUS.md` (do orquestrador e do `@qa`).

## Não conferido (registro do `@sm`)

- **Como o GitHub Actions lê cada forma** (incluindo `?` em várias linhas e U+FEFF): nenhuma execução no Actions; o PyYAML 6.0.3 e o `yaml` 2.9.0 são só dois leitores.
- **`npm test` completo, `lint` e `typecheck`** da cópia: só rodei `ci-workflows.test.ts` isolado (400/400 na base). O 2264 é o do orquestrador.
- **Formas só nos primeiros checkout e setup-node do `ci.yml`.** Não repeti nos outros workflows (o G2 e o G3 leem todos; o efeito esperado é o mesmo, **não medido**).
- **Aspas duplas em várias linhas em outras posições** além da medida (F1 com aspa dupla): só esse caso.
- **Protótipo descartável.** Não é a implementação; o `@dev` escreve a dele e mede. Medi no protótipo: 0 achado nos 7 workflows; as 12 formas de R1 a R3 e a de R4 acusadas com as linhas esperadas; 7 controles legítimos (aspas fechadas, `''`, fluxo fechado, `${{ }}`, bloco, comentário, `? k` de uma linha) sem achado. Não medi CRLF, `#` dentro de aspas, `- ?` nem `- x: {`.
- **Mutantes M1 a M11 e F1 a F5 com o detector real:** os mutantes do detector novo são propostos, não medidos; os mutantes M6 e M7 foram dimensionados por varredura crua, não por execução.
- **Outras versões do Node, outros sistemas operacionais, CI e CodeRabbit** (CLI só no WSL do dono): não executados.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção (invariantes 1 a 4, 6 e 7 do `CLAUDE.md`: nada a tocar). Sem PII: as amostras são sintéticas (`x`, `y`, `web`, `outro nome`).

## File List (real, `@dev`)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Iteração 2 (correção pós-gate FAIL, `cb7fe16`): +104 / -9 contra `8012762` (as 9 linhas `-` são do próprio acréscimo da iteração 1: a frase do item (x) e o comentário e o recorte do bloco em `foldedScan`/`foldedFormProblems`); contra `03b4da1` fica +402 / -2 (as 2 linhas `-` seguem sendo só a frase original do item (x)). `foldedScan` devolve a posição do nó que contém o cabeçalho de bloco; 13 fontes novas (7 W de TEST-RF73-01, 5 de TEST-RF73-02, o controle `C-COMPACTO`); 2 asserções novas no teste D4 e o teste novo `REL-FIX-073 (D4, TEST-RF73-03)`. Iteração 1: +307 / -2 linhas: `foldedFormProblems` (R1 a R4) e auxiliares, `FOLDED_FIX`, `FOLDED_SOURCES` (22 burlas e 8 controles), cópia de G2/G3/`dupKeyProblems` para a D4 (`foldedGuardAccepts`), testes `REL-FIX-073` (AC1, D4, AC7 e um por fonte), `QM4-FONTE` no fim de `DUP_KEY_SOURCES`, parágrafo novo no item (x) e a frase de `:723-724` trocada (as 2 linhas `-`) |
| `docs/stories/REL-FIX-073.guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.md` | Status, tarefas, File List, Dev Agent Record, Change Log |

## Dev Agent Record (`@dev`, Dex, 2026-12-09)

**Árvore:** `local/b95` sobre `99bb4ec` (base `03b4da1`); commit do teste `ca9dcd8`. Node v22.23.5.

### O que foi feito (TDD)

1. **Vermelho.** Fontes, testes e cópia dos guardrails escritos com o detector devolvendo `[]`: arquivo **410/433**; caíram as 22 fontes B e o teste da mensagem (AC7), todas com "nenhuma linha acusada" (a D4 passou em todas: G2, G3 e `dupKeyProblems` de hoje aceitam cada amostra); AC1 e os 8 controles verdes.
2. **Verde.** `foldedFormProblems` (recorte de bloco e item como `dupKeyProblems`, reaproveitando `DUP_KEY_BREAK` e `DUP_KEY_ITEM`; varredura por posição de começo de nó em `foldedScan`): **433/433**; com `QM4-FONTE`: **434/434**. Nada de G2, G3 nem `dupKeyProblems` foi editado.
3. **Item (x).** A frase de `:723-724` saiu (as 2 únicas linhas `-` do diff) e entrou um texto que diz que a linha de dentro **é lida** como chave e que a forma reprova pela `REL-FIX-073`; parágrafo novo no fim do item (x) com R1 a R4, a posição de nó, o que é pulado, o falso positivo aceito e "como o Actions lê não foi conferido".

### Linhas acusadas por fonte (medido, linha dentro da fonte)

F1-pc e F1-nv: 4 e 6 (abertura e `'` sozinha). A1 e A4: 4. F2-pc, F2-nv, F2s-pc, A2, A3: 4 (aberta) e 6 (fecho). F3a-pc, F3b-pc, F3a-nv, F3b-nv: 5 (abertura; a linha da col. 8 não sai). F4a-pc, F4b-pc, F4c-pc, F4d, A5: 5 (o `?`). F5: só a linha 1 do arquivo, motivo `U+FEFF`. F5-MEIO: 5. Controles: nenhum achado.

### Decisões e acréscimos (fora do texto literal dos ACs)

- `[AUTO-DECISION]` Uma entrada por linha física, com os motivos juntos por `; ` → evita repetir a linha quando duas regras a acusam (AC7: "uma linha por problema").
- `[AUTO-DECISION]` CR, U+0085, U+2028 e U+2029 dividem a linha, como em `dupKeyProblems` (risco 4). Medido: com os 7 workflows em CRLF, 0 achado; F1-pc em CRLF acusa as mesmas linhas 4 e 6.
- `[AUTO-DECISION]` Aspa dupla aberta: a varredura da linha para ali e não acusa (fica com o AC22 da `REL-FIX-030`, como o AC2 manda).
- Fontes a mais, além das 19: `ITEM-Q` (`- ?` sozinho, M9), `ITEM-FLUXO` (`- x: {`, AC8) e `F5-MEIO` (segunda amostra do AC6; U+FEFF no começo de uma linha do meio, aceita por G2 e por `dupKeyProblems`). Na F5 a D4 é só `dupKeyProblems` (a chave escondida é `name`). `ITEM-Q` e `ITEM-FLUXO` não têm D4 (não são burla de G2/G3).
- Teste a mais `REL-FIX-073 (AC2 a AC6, D4)`: a cópia de G2, G3 e `dupKeyProblems` aceita o `ci.yml` real e **reprova** a forma direta (checkout sem `with`, `persist-credentials: true`, `node-version: '18.0.0'`, chave repetida), para a D4 não ser vazia.
- Controles do AC8 com linhas na posição de nó dentro de comentário (`# passo: 'aberto`, `# mapa: {`, `#}`, `# ?`) e de corpo de bloco (`x: {`, `'`, `]`, `?`, `? k`, `}`; cabeçalhos `|`, `>- # c` e `|2`): sem eles, M6 e M7 só cairiam por acaso (ver abaixo).

### Mutantes (cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link, um por vez, trecho único com contagem 1 conferida, arquivo inteiro rodado; cópia apagada)

Total do arquivo: 434. Rodados duas vezes (a segunda depois de trocar 3 U+FEFF literais, que o editor tinha gravado, por `\uFEFF`; mesmos números).

| Mutante | Vermelhos | Testes que caem |
|---|---|---|
| detector vazio (`return []`) | 23/434 | as 22 fontes B e o AC7; controles e AC1 verdes |
| M1 sem R1 | 7/434 | F1-pc, F1-nv, A1, A4, F3a-pc, F3a-nv, AC7 |
| M2 sem R2 (aberta e fecho) | 9/434 | F2-pc, F2-nv, F2s-pc, A2, A3, F3b-pc, F3b-nv, ITEM-FLUXO, AC7 |
| M3 sem R3 | 6/434 | F4a-pc, F4b-pc, F4c-pc, F4d, A5, ITEM-Q |
| M4 sem R4 | 2/434 | F5, F5-MEIO |
| M5 R4 só no início do arquivo | 1/434 | F5-MEIO |
| M6 não pula comentário | 1/434 | C-COMENT |
| M7 não pula corpo de bloco | 32/434 | AC1, todas as fontes B e C, AC7 (o corpo do último `run:` em bloco do `ci.yml` e as linhas `{` sozinhas de `backup-supabase.yml` e `ci.yml` passam a sair) |
| M8 R1 só na abertura | 3/434 | F1-pc, F1-nv, AC7 |
| M8b sem o fecho `}`/`]` | 5/434 | F2-pc, F2-nv, F2s-pc, A2, A3 |
| M9 `- ?` aceito | 1/434 | ITEM-Q |
| M10 R3 acusa `? k` | 1/434 | C-EXPL |
| M11a mensagem sem a linha | 1/434 | AC7 |
| M11b mensagem sem o texto | 1/434 | AC7 |
| M11c mensagem sem o conserto | 1/434 | AC7 |
| M11d mensagem sem o motivo (acréscimo do `@dev`) | 1/434 | AC7 |
| M12 R1 por paridade | 3/434 | A1, A4, C-MEIO (`name: Don't`) |
| M13 R2 por contagem | 4/434 | A2, A3, C-COMENT, C-MEIO (`run: echo [x`) |
| M14 comentário cortado no primeiro ` #` antes das aspas | 1/434 | C-MEIO (`name: 'a # b'`) |
| M15 R3 sem `?` com comentário | 1/434 | A5 |
| QM4 (`DUP_KEY_EXPLICIT` sem o trecho de comentário) | 1/434 | `REL-FIX-039 (AC3): QM4-FONTE (burla, ci.yml) reprova` |

**Divergência com a previsão da story:** o M6 **não** derruba o AC1. As 4 linhas de comentário do `ci.yml` (309, 310, 386, 387) têm a aspa no meio de escalar simples (`-H 'Accept:`), que a regra por posição de nó não conta; quem mata o M6 é o controle `C-COMENT`. O M14 do texto da story ("`run: echo 'a # b'`") não seria morto por esse controle (a aspa está no meio do escalar); quem mata é `name: 'a # b'`, também em `C-MEIO`.

### PyYAML (6.0.3, `yaml.safe_load`, forma no lugar real do `ci.yml` de uma cópia: checkout linha 42, setup-node linha 47)

A1 `with` = `fetch-depth: 0`, `it's: 'web persist-credentials: false a'`; A2 `x}: {persist-credentials: False}`; A3 `x]: [{persist-credentials: False}]`; A4 `it's: 'a node-version: 22.18.0 b'` (sem `node-version`); A5 `persist-credentials: True`. Confere com o `@po`. F1 a F5 não foram relidos pelo `@dev` no PyYAML.

### Gate de saída (raiz do worktree)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: **2298/2298**, "Piso de cobertura: OK." (base 2264 informada pelo orquestrador, não remedida; +34 = 434 - 400 do arquivo).
- `ci-workflows.test.ts` isolado: **434/434** (400 + 34: 3 `test(` novos, 30 fontes de `FOLDED_SOURCES` e `QM4-FONTE`); `grep -c "^test("` 43 na base, 46 agora.
- `git diff -U0` do arquivo: 2 linhas `-` (a frase de `:723-724`); nenhum `skip`/`todo`/`only`, nenhum `console.`; imports iguais (`node:assert/strict`, `node:fs`, `node:path`, `node:test`).
- Escopo (AC14): `git diff --stat 03b4da1` mostra só este arquivo de teste e a story (o `origin/main` deste clone já avançou além de `03b4da1`, então o diff contra ele traz mudanças de outros itens; o rebase é do orquestrador).
- `rg -nP` por U+200B a U+200F, U+2028 a U+202E, U+2060 a U+2064, U+FEFF, U+00A0 e U+0085 no arquivo de teste e na story: nenhum achado.

### Não executado

Como o GitHub Actions lê cada forma; E2E (não se aplica); CodeRabbit (CLI só no WSL do dono); `npm test` da base pelo `@dev`; PyYAML nas formas F1 a F5; as formas nos outros workflows além do `ci.yml`.

### Correção pós-gate FAIL (iteração 2, `@dev` Dex, 2026-12-09)

**Árvore:** `local/b95` sobre `9902967` (gate FAIL); commit do teste `cb7fe16`. Node v22.23.5, PyYAML 6.0.3 (`yaml.__version__`). Só `web/tests/unit/guardrails/ci-workflows.test.ts` mudou; `.github/`, `web/src`, G2, G3 e `dupKeyProblems` sem edição.

**TEST-RF73-01 (média, bloqueante), em TDD.**

1. **Vermelho.** Fontes B novas com D4, escritas antes do conserto: `W1-pc` (`? k` / `: a: |` / `b: 'web` na coluna 12 / `persist-credentials: false` / `c'`), `W5-pc` (`>-`), `W7-pc` (`|-` e `ref: main` depois), `W4-pc` (`b: [` e `c ]`), `W6-pc` (`: - |` e `- 'web`), `W6s-pc` (`: - |-` e `- [`, acréscimo do `@dev`) e `W3b-nv` (setup-node com `node-version: 22.18.0` sem aspas). Contra o detector de `8012762`: **7 vermelhas** (440/447), todas com "nenhuma linha acusada", e a D4 verde em todas (a cópia de G2 ou G3 e o `dupKeyProblems` de hoje aceitam cada uma).
2. **PyYAML 6.0.3** (`yaml.safe_load`, forma no lugar do `with` do primeiro checkout, linhas 40 a 42 do `ci.yml`, e do primeiro setup-node, 46 a 49, em memória): W1, W5 e W7 `with = {fetch-depth: 0, k: {a: '', b: 'web persist-credentials: false c'}}` (W7 com `ref: main`); W4 `k: {a: '', b: [{persist-credentials: 'false c'}]}`; W6 `k: ['', 'web persist-credentials: false c']`; W3b `with = {k: {a: '', b: 'web node-version: 22.18.0 c'}, cache: npm}`. Sem `persist-credentials` e sem `node-version` no `with`, como o gate mediu.
3. **Conserto.** `[AUTO-DECISION]` Coluna do nó que contém o cabeçalho (opção 1 do gate) ou reprovar `? `/`: `/`- ` seguidos de nó compacto (opção 2) → **opção 1**. Motivo: as duas dão 0 achado nos 7 workflows reais (nenhuma linha deles começa, depois do recuo, por `? ` ou `: `; conferido por `grep`) e nos controles; a opção 1 é a que o item (x) já prometia, fecha a classe em qualquer aninhamento (`? - a: |`, `: - |`) sem regra nova além de R1 a R4, e é monotônica: a coluna usada é a de antes mais um deslocamento maior ou igual a 0, então o detector nunca pula mais do que pulava, e o deslocamento nunca fica à esquerda da coluna do nó para o YAML (com `- |` e com propriedade antes da chave compacta fica à direita: lê linhas a mais, falso positivo possível, nunca burla). `foldedScan` guarda o começo do nó de bloco atual (indicador `- `, `? `, `: ` em posição de nó, ou o primeiro escalar, aspa ou `{`/`[` depois deles) e devolve essa posição em `block` (-1 sem cabeçalho); `foldedFormProblems` pula as linhas de recuo maior que `coluna da linha + "- " tirados + block`. Verde: **447/447**; com TEST-RF73-02 e 03, **448/448**.
4. **Controle novo `C-COMPACTO`** (AC8): `? k` / `: a: |` com corpo na coluna 14 (`it's: 'x`, `y: [`) e `b: 1` na 12, e `? k2` / `: - >-` com `'` na 14 e `- c` na 12; 0 achado (PyYAML: `env = {k: {a: "it's: 'x\ny: [\n", b: 1}, k2: ["'", c]}`). Mata o mutante que mede pela coluna do próprio cabeçalho.
5. **Item (x).** A frase "recuo maior que o da chave do cabeçalho, como no detector acima" saiu; entrou a regra que o código faz: coluna da chave (`run: |`), do indicador quando o cabeçalho vem logo depois de `? ` ou `: `, do texto depois do `- ` do começo da linha, e da chave ou do `-` compacto depois de `? `/`: `/`- ` com nó compacto (TEST-RF73-01); que com `- |` e propriedade a coluna fica à direita da do YAML (lê a mais, nunca a menos); e que isso difere do `dupKeyProblems`, que segue pelo recuo da linha. O comentário de `foldedFormProblems` também deixou de dizer "mesmo critério de `dupKeyProblems`".

**TEST-RF73-02 (low), feito.** Fontes B: `ESC-pc` (`x: 'it''s` aberta, Q5), `CRLF` (a F1-pc com `\r\n` por escape), `CR-COMENT` (`fetch-depth: 0 # c` + CR + `sparse-checkout: 'web` na mesma linha física, Q7: sem dividir no CR o `#` esconde o resto), `Q-ASPA-pc` (`? 'k` aberto, Q8) e `RECUO-pc` (`run: |` no passo do checkout e `with:` na mesma coluna 8 logo depois, Q11). PyYAML 6.0.3: ESC `x: "it's persist-credentials: false "`; CRLF e CR-COMENT `sparse-checkout: 'web persist-credentials: false '`; Q-ASPA chave `'k persist-credentials: false '`; RECUO `sparse-checkout: 'web persist-credentials: false '`. `CRLF` e `CR-COMENT` sem D4: o G2 de hoje **já reprova** as duas (o recorte `with:\n` não casa com `with:\r\n`, e o `.` de `stepWith` não passa do CR); elas prendem a divisão da linha no detector (comentário na fonte).

**TEST-RF73-03 (low), feito sem editar G2, G3 nem `stepsUsing`.** O G2, o G3 e o `stepsUsing` leem o disco, então não dá para rodá-los sobre a amostra; a comparação de resultado pedida não cabe sem editá-los. Em vez disso: (a) o teste novo `REL-FIX-073 (D4, TEST-RF73-03)` lê o próprio arquivo, recorta o corpo do G2, do G3, do `stepsUsing` e de `foldedGuardAccepts` (marcador no começo de linha, uma vez só) e exige as mesmas expressões nos dois lados (regex do `persist-credentials`, `match` do `node-version`, a limpeza de comentário e aspas, `stepWith(step.text)`, o filtro de passos e a contagem de menções), as que a cópia faz por outro caminho (`stepsUsing(...)`, `nodeVersionFloor()`, `assert.equal(version, floor,`) e o número de `assert.`, `if (`, `return`, `continue`/`catch` em cada original (2/1/0/0, 4/1/0/0, 1/0/1/0); (b) duas asserções no teste D4: passo de checkout e de setup-node em fluxo (`- { name: Fluxo, uses: ... }`, menção sem passo reconhecido) reprovam na cópia (Q4). Limite: o teste confere texto, não comportamento; uma mudança no G2/G3 que mantenha as expressões, as contagens e não use `continue`/`catch` passaria (ex.: trocar `floor` por outra variável antes do `assert.equal`). Fica registrado; não vira linha nova (B-121) porque Q1, Q1b e Q4 morrem.

**Mutantes** (cópia `git archive` de `git stash create` do worktree inteiro, igual a `cb7fe16`, em `/tmp/claude-0/s/745113839148/scratchpad/b95-dev/copia`, `web/node_modules` por link; um por vez, trecho com contagem 1 conferida, arquivo `ci-workflows.test.ts` inteiro, restaurado e comparado byte a byte; cópia apagada). Total do arquivo: **448**. Os mutantes são do `@dev` (script próprio, não o do `@qa`); M12 é por paridade na linha inteira, mais grosseiro que o da iteração 1, por isso derruba também o AC1.

| Mutante | Vermelhos | Testes que caem |
|---|---|---|
| detector vazio | 35/448 | as 34 fontes B e o AC7 |
| M1 sem R1 | 17/448 | F1-pc, F1-nv, A1, A4, F3a-pc, F3a-nv, W1, W5, W7, W6, W3b, ESC, CRLF, CR-COMENT, Q-ASPA, RECUO, AC7 |
| M2 sem R2 | 11/448 | F2-pc, F2-nv, F2s-pc, A2, A3, F3b-pc, F3b-nv, W4, W6s, ITEM-FLUXO, AC7 |
| M3 sem R3 | 6/448 | F4a-pc, F4b-pc, F4c-pc, F4d, A5, ITEM-Q |
| M4 sem R4 | 2/448 | F5, F5-MEIO |
| M5 R4 só na linha 1 | 1/448 | F5-MEIO |
| M6 não pula comentário | 1/448 | C-COMENT |
| M7 não pula corpo de bloco | 45/448 | AC1, todas as fontes B e C, AC7 |
| M8 R1 só com `at > 0` | 9/448 | F1-pc, F1-nv, W6, ESC, CRLF, CR-COMENT, Q-ASPA, RECUO, AC7 |
| M8b sem o fecho `}`/`]` | 5/448 | F2-pc, F2-nv, F2s-pc, A2, A3 |
| M9 `- ?` sem tirar o `- ` | 1/448 | ITEM-Q |
| M10 R3 acusa `? k` | 2/448 | C-EXPL, C-COMPACTO |
| M11a / M11b / M11c / M11d | 1/448 cada | AC7 |
| M12 R1 por paridade | 45/448 | AC1 (comentários do `ci.yml` com `'Accept:`), todas as fontes, AC7 |
| M13 R2 por contagem | 4/448 | A2, A3, C-COMENT, C-MEIO |
| M14 comentário cortado antes das aspas | 1/448 | C-MEIO |
| M15 R3 sem `?` com comentário | 1/448 | A5 |
| QM4 | 1/448 | `REL-FIX-039 (AC3): QM4-FONTE` |
| K1 volta ao recuo da linha (o defeito do gate) | 7/448 | W1, W5, W7, W4, W6, W6s, W3b |
| K2 `- `/`? ` não marcam o nó | 2/448 | W6, W6s |
| K4 a chave não marca o nó | 5/448 | W1, W5, W7, W4, W3b |
| K5 coluna do próprio cabeçalho | 45/448 | AC1, todas as fontes, AC7 |
| K6 `fresh` nunca cai | 45/448 | AC1, todas as fontes, AC7 |
| **K3 `: ` não marca o nó** | **0/448 (vivo)** | equivalente na prática: só muda `? :` e `: :` seguidos de cabeçalho de bloco, que o PyYAML 6.0.3 recusa (ParserError, conferido) |
| Q1 G2 original aceita `true` | 1/448 | TEST-RF73-03 |
| Q1b G3 original com `if (version !== '18.0.0')` | 1/448 | TEST-RF73-03 |
| Q1c G3 original com `version === '18.0.0' ? floor : version` | 1/448 | TEST-RF73-03 |
| Q2 cópia de G2 aceita `true` | 2/448 | D4, TEST-RF73-03 |
| Q3 cópia de G3 aceita qualquer versão | 1/448 | D4 |
| Q4 cópia sem a contagem de menções | 2/448 | D4 (passo em fluxo), TEST-RF73-03 |
| Q5 sem a aspa escapada | 1/448 | ESC-pc |
| Q7 sem dividir no CR | 1/448 | CR-COMENT |
| Q8 `?` não abre nó | 1/448 | Q-ASPA-pc |
| Q11 bloco pula o mesmo recuo | 8/448 | W1, W5, W7, W4, W6, W6s, W3b, RECUO |
| Q12 fecho só com `}` | 2/448 | F2s-pc, A3 |
| Q14 vírgula de fluxo não abre nó | 45/448 | AC1, todas as fontes, AC7 |
| Q6, Q9, Q10, Q13, Q15 | 0/448 (vivos) | os equivalentes na prática do gate (INFO-RF73-01); sem ação |

**Falso positivo.** Os 7 workflows reais com 0 achado em LF e em CRLF (teste temporário só na cópia: `foldedFormProblems` sobre cada arquivo e sobre ele com `\n` trocado por `\r\n`); os 9 controles C verdes no detector, no `dupKeyProblems` e na cópia de G2/G3. Linhas acusadas por fonte nova (linha dentro da fonte): W1, W5, W7, W4, W6, W6s: 7; W3b: 6; ESC, CRLF, CR-COMENT, Q-ASPA: 4 e 6; RECUO: 6 e 8; C-COMPACTO: nenhuma.

**Gate de saída (raiz do worktree, cabeça `cb7fe16`).** `npm run lint` verde; `npm run typecheck` verde; `npm test` **2312/2312** (fail 0, cancelled 0, skipped 0, todo 0), "Piso de cobertura: OK." (antes 2298; +14 = 448 - 434 do arquivo: 13 fontes e 1 `test(`); `tests/unit/guardrails/*.test.ts` na cópia 799/799; `grep -c "^test("` 47 (46 antes); nenhum `skip`/`only`/`todo`/`console.` novo; imports iguais; 0 caractere invisível literal no teste e na story (script por categoria Unicode).

**Não executado (iteração 2).** Como o GitHub Actions lê as formas W e as de TEST-RF73-02; pacote `yaml` 2.9.0 nas fontes novas (só PyYAML); `npm test` da base; CI do PR (sem push); E2E (não se aplica); CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão; não rodados).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | por acréscimo: detector novo (D1), fontes B e C e testes `REL-FIX-073` (AC1 a AC8), fonte `QM4-FONTE` em `DUP_KEY_SOURCES` (AC9); parágrafo novo no item (x) e a frase de `:723-724` trocada (AC10) |
| `docs/stories/REL-FIX-073.guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.md` | checkboxes, File List real, Dev Agent Record, Change Log, Status |

Nenhum arquivo de `.github/`, `web/src`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1/D2.** Detector novo que **reprova a forma** (por acréscimo) em vez de ler a forma ou editar G2, G3 e `dupKeyProblems`. Proposta: manter (a linha pede "reprovar").
- **D3.** U+FEFF reprova em **qualquer lugar** do arquivo (a linha diz isso); alternativa mais estreita, só no início: deixa a segunda amostra do AC6 fora.
- **D4.** A frase de `:723-724` é trocada (duas linhas `-`): única edição de linha existente; alternativa: acrescentar o parágrafo sem tocar a frase e deixá-la desatualizada (o gate chama isso de DOC-RF39-01, então não recomendo).
- **D5.** Estimativa 0,15 d (a da linha; palpite, não medido). São 14 formas, 4 regras, 11 mutantes e uma frase; se o `@po` achar apertado, 0,2 d.
- **D6.** A linha tem cinco itens e o pedido de partida resumia três. Proposta: cobrir os cinco (a linha é a fonte); (4) e (5) são separáveis sem mexer nos outros.
- **D7.** Registrar INFO-RF39-01 (`Persist-Credentials` com outra caixa) como fora de escopo, sem linha nova (não conferido no Actions).

## Validação do `@po` (2026-12-09)

Base conferida: `local/b95` em `5b52677` (base `03b4da1`), cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link, Node 22.23.5, PyYAML 6.0.3, `yaml` 2.9.0 de `web/node_modules`. Cada forma foi escrita **uma por vez** no `ci.yml` da cópia (primeiro checkout, linha 42; primeiro setup-node, linha 47), rodado o `ci-workflows.test.ts` inteiro e o `ci.yml` restaurado e conferido por `cmp` depois de cada uma. Cópia apagada no fim.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | claro: diz as formas e "só teste" | 1 |
| 2 | Descrição | problema em linguagem simples e no código; linhas conferidas (`:712`, `:723-724`, `:750`, `:831`, `:847`, `:1490`, `:1513`, `:1666`, `:1673`, `:1737`, `:1749`, `:1818`); quatro referências erradas corrigidas (`:1655` era `:1659`, `:1498` era `:1497`, `:1783` era o laço de `:1795`, `assertFindingShape` não existe) e a divergência 1 ("cinco" está no gate, não na linha) | 1 |
| 3 | ACs testáveis | testáveis e com mutantes, mas a R1 e a R2 por paridade deixam passar três formas que o `@po` mediu (A1 a A3), e o AC4 e o M8 exigiam acusar a linha da col. 8, que uma regra correta não acusa; corrigido (D1, AC2 a AC5, AC8, M8, M8b, M12 a M15) | 0,5 |
| 4 | Escopo | só o arquivo de teste; nada em `.github/workflows/`, `web/src`, `supabase/`; fora de escopo explícito | 1 |
| 5 | Dependências | `REL-FIX-039` (B-71) no `main` (`4a56be9`); B-88 e B-79 depois, no mesmo arquivo (risco 1) | 1 |
| 6 | Estimativa | 0,15 d não cobre as cinco fontes e quatro controles novos e a regra por posição de nó; 0,2 d (D5) | 0,5 |
| 7 | Valor | claro e honesto ("proteção contra estrago futuro, não conserto de bug") | 1 |
| 8 | Riscos | oito riscos reais; o risco 5 viu a ordem aspa/comentário mas a deixou opcional e não viu o apóstrofo no meio de escalar simples; virou controle obrigatório (AC8) | 0,5 |
| 9 | Critério de pronto | AC1 a AC15, mutantes e gate de saída | 1 |
| 10 | Alinhamento com o plano | cobre (1) a (5) da linha B-95; divergências declaradas; texto da linha com 7 barras | 1 |

**Nota: 8/10. Decisão: GO**, com as correções desta seção e de "Decisões do `@po`" já aplicadas no texto.

### Afirmações do `@sm` refeitas por execução (amostra pedida: uma forma de cada família e mais)

| Forma | `ci-workflows.test.ts` | PyYAML 6.0.3 lê | `yaml` 2.9.0 | Confere com o `@sm`? |
|---|---|---|---|---|
| base | 400/400 | — | — | sim |
| F1-pc (aspa simples multilinha) | 400/400 | `sparse-checkout: 'web persist-credentials: false '`, sem a chave | `MISSING_CHAR`, `MULTILINE_IMPLICIT_KEY` | sim |
| F1-nv | 400/400 | `x: 'a node-version: 22.18.0 '`, sem a chave | só `MISSING_CHAR` | sim, menos o "idem" do `yaml` (corrigido) |
| F2-pc (fluxo aberto) | 400/400 | `x: {persist-credentials: false}` | `BAD_INDENT`, `BLOCK_AS_IMPLICIT_KEY`, `MULTILINE_IMPLICIT_KEY`, `DUPLICATE_KEY` | sim (faltava `MULTILINE_IMPLICIT_KEY`; corrigido) |
| F2s-pc | 400/400 | `x: [{persist-credentials: false}]` | idem F2-pc | sim |
| F3a-pc (recuo menor) | 400/400 | `persist-credentials: True`, `sparse-checkout: 'web x: y'` | `MISSING_CHAR`, `BLOCK_AS_IMPLICIT_KEY`, `MULTILINE_IMPLICIT_KEY` | sim |
| F3b-nv (recuo menor) | 400/400 | `node-version: '18.0.0'` | `BAD_INDENT` e outros | sim |
| F4a-pc (`?` sozinho) | 400/400 | `persist-credentials: True` | `DUPLICATE_KEY` | sim |
| F4c-pc (`? !!str`) | 400/400 | `True` | `DUPLICATE_KEY` | sim |
| F4d (segundo `with`) | 400/400 | `with: {ref: main}` | `DUPLICATE_KEY` | sim |
| F5 (U+FEFF) | 400/400 | `name: outro nome` | `DUPLICATE_KEY` | sim |
| aspa dupla (controle) | 341/400, primeiro vermelho `AC22 (REL-FIX-030)` | sem a chave | — | sim |
| `? persist-credentials # c` (controle) | 358/400, primeiro vermelho `REL-FIX-039 (AC1)` | `True` | — | sim |
| **QM4** sem fonte nova | 400/400 (vivo) | — | — | sim |
| **QM4** com `QM4-FONTE` | 400/401, cai só `REL-FIX-039 (AC3): QM4-FONTE (burla, ci.yml) reprova` | — | — | sim |
| código real com `QM4-FONTE` | 401/401 | — | — | sim |

As duas divergências que o `@sm` contou por varredura, refeitas com `awk`, `grep` e um protótipo próprio do `@po` (descartável, fora da árvore): **4** linhas de comentário com aspa simples ímpar, todas no `ci.yml` (309, 310, 386, 387); **7** linhas terminadas em `{` dentro de corpo de `run:` (`backup-supabase.yml` 88, 151, 187, 206, 240; `ci.yml` 557, 665), nenhuma terminada em `[`. Sem pular comentário e bloco, a regra acusa exatamente essas 11; pulando, **0** nos 7 workflows. Nenhum U+FEFF; linha 1 de todos é `name:`. `npm test` da cópia: **2264/2264**, "Piso de cobertura: OK." (confere com o número do orquestrador).

### Burlas novas do `@po` contra a R1 e a R2 do rascunho (paridade)

Todas passam hoje no arquivo inteiro (**400/400**, no lugar real) e o PyYAML lê o `with` sem a chave ou com o valor de baixo. Com a R1 e a R2 escritas no rascunho ("sobra aspa depois de tirar os pares"; "`{` ou `[` sem `}` ou `]` na linha"), A1 a A4 **não** são acusadas em nenhuma linha (medido no protótipo de paridade do `@po`).

| Id | Forma | PyYAML 6.0.3 lê | `yaml` 2.9.0 |
|---|---|---|---|
| A1 | `it's: 'web` / `persist-credentials: false` / `a' # b'` (checkout) | `it's: 'web persist-credentials: false a'`, sem a chave | `MISSING_CHAR` |
| A2 | `x}: {` / `persist-credentials: false` / `}` | `x}: {persist-credentials: false}` | `BAD_INDENT` e outros |
| A3 | `x]: [` / `persist-credentials: false` / `]` | `x]: [{persist-credentials: false}]` | `BAD_INDENT` e outros |
| A4 | `it's: 'a` / `node-version: 22.18.0` / `b' # c'` (setup-node) | `it's: 'a node-version: 22.18.0 b'`, sem `node-version` | `MISSING_CHAR` |
| A5 | `? # c` / `  persist-credentials` / `: true` depois do `false` | `persist-credentials: True` | `DUPLICATE_KEY` |

A5 é o `?` com comentário no fim: a R3 do rascunho ("é só `?`") era ambígua. O protótipo do `@po` com a R1 e a R2 pela **posição de começo de nó** acusa A1 a A5, F1 (as duas linhas), F2, F3 (a linha de abertura), F4 e o `x: !!str 'a`, dá **0** nos 7 workflows e **0** nos controles `name: Don't`, `run: echo [x`, `run: echo {x`, `run: echo "it's"`, `run: echo 'a # b'`, `if: x == 'a' # it's`, `w: 'it''s'`, `y: { a: 1, b: [1, 2] }`, `${{ ... 'push' }}` e `? persist-credentials # c`. A regra "linha que começa por `}` ou `]`" dá 0 nos 7 workflows e acusa o fecho de A2, A3 e F2. O protótipo não é a implementação.

### Não executado pelo `@po`

`lint` e `typecheck`; as formas F1-pc a F5 nos outros workflows; CRLF com o detector novo; como o GitHub Actions lê cada forma; mutantes M1 a M15 (dependem da implementação).

## Decisões do `@po` (prevalecem sobre "Decisões abertas" e sobre o texto do `@sm`)

Os D1 a D7 abaixo são os da lista "Decisões abertas para o `@po`"; os D1 a D6 de "Desenho" são outra numeração (do desenho) e seguem valendo com as correções marcadas no texto.

- **D1/D2 — Detector novo por acréscimo, que reprova a forma; a R1 e a R2 pela posição de começo de nó, não por paridade.** Motivo: a linha pede "reprovar"; e a paridade deixa passar A1 a A4 (medido). A aspa ou o `{`/`[` só contam quando abrem nó (depois do recuo, `- `, `? `, `: `, propriedade, ou `{`, `[`, `,` de fluxo aberto na linha); linha que começa por `}` ou `]` reprova (fecho); o `#` só abre comentário fora de aspas. Efeito colateral bom: `name: Don't` e `run: echo [x` deixam de ser falso positivo. G2, G3 e `dupKeyProblems` não são editados; a D4 do desenho copia as expressões do G2 (`:839`) e do G3 (`:853`) no autoteste, sem tocar nos testes deles.
- **D3 — U+FEFF reprova em qualquer lugar do arquivo.** Motivo: é o texto da linha ("U+FEFF em qualquer lugar do arquivo"); a segunda amostra do AC6 fica.
- **D4 — A frase de `:723-724` é trocada (no máximo duas linhas `-`).** Motivo: é falsa (a linha de dentro é lida e fecha o mapa) e a DOC-RF39-01 pede a correção. A frase sai da lista "NÃO é lido" e o resto das linhas 723 e 724 (a chave entre aspas com escape; o MS1) fica igual; o texto novo vai no parágrafo acrescentado do item (x).
- **D5 — 0,2 d.** Motivo: 19 burlas (14 e A1 a A5), cerca de 15 controles, quatro regras com a posição de nó e 19 mutantes medidos um por vez.
- **D6 — Os cinco itens numa story só; (4) e (5) não se separam.** Motivo: mesmo detector e mesma mensagem; (4) e (5) são duas regras de uma linha cada (R3, R4); separar criaria mais uma story no mesmo arquivo numa fila que já tem B-88 e B-79 (mais um rebase) e a linha B-95 lista os cinco.
- **D7 — INFO-RF39-01 (`Persist-Credentials` com outra caixa) fica fora de escopo, sem linha nova.** Motivo: já está registrada como INFO no gate da `REL-FIX-039`; como o Actions trata a caixa do nome do input não foi conferido; não é forma "que o texto mostra e o YAML lê diferente".

## Texto proposto para o plano

Linha B-95 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula; revista pelo `@po` depois da validação, contagem de barras conferida por script):

| B-95 | Guardrails de texto dos workflows (G2 e G3 da `REL-FIX-004` e o detector de chave repetida da `REL-FIX-039`) enganados por formas que o texto mostra de um jeito e o YAML lê de outro (achado do `@po` na validação da `REL-FIX-039`, B-71, e do `@qa` no gate dela, `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml`; não é chave repetida escrita em linhas de chave, fica fora da B-71). Story `REL-FIX-073` (Ready, GO 8/10 do `@po`; escrita pelo `@sm` em 2026-12-09 sobre `03b4da1`). Medido pelo `@sm` e refeito pelo `@po` em cópia do repositório inteiro (PyYAML 6.0.3 e `yaml` 2.9.0; primeiro checkout e primeiro setup-node do `ci.yml`; arquivo `ci-workflows.test.ts` 400/400 em todas as formas): (1) aspas simples abertas numa linha e fechadas mais abaixo: o PyYAML lê `sparse-checkout` com o texto da linha de baixo e fica sem `persist-credentials` (ou sem `node-version`); a mesma forma com aspas duplas já reprova no AC22 da `REL-FIX-030` (341/400); (2) coleção em fluxo aberta no fim da linha (`x: {`, `x: [`): a chave vira filha de `x`; (3) as duas formas com a linha de dentro num recuo menor que o do `with`: o detector da `REL-FIX-039` fecha o mapa e o PyYAML lê o `persist-credentials: true` (ou o `node-version` de 18.0.0) escrito depois; (4) chave explícita em várias linhas (`?` sozinho, com comentário, com escalar em bloco ou só com tag): `persist-credentials: true` escrito depois do `false` passa e um segundo `with` assim escrito apaga o primeiro; o mutante QM4 segue vivo (400/400; morre com uma fonte `? k # comentário`, 400/401); (5) U+FEFF no início do arquivo esconde a chave da linha 1. O `@po` achou mais quatro formas de (1) e (2) que uma regra por paridade não vê (apóstrofo ou `}`/`]` em escalar simples antes da abertura, como `it's: 'web` e `x}: {`): a regra conta a aspa e o `{`/`[` só no começo de um nó. O `yaml` 2.9.0 recusa todas as formas. Hoje os 7 workflows não têm nenhuma delas; a regra tem que pular comentário (4 linhas de `ci.yml` com apóstrofo) e corpo de escalar em bloco (7 linhas de `run:` terminadas em `{`). Como o GitHub Actions lê as formas não foi conferido. Conserto: detector novo por acréscimo que reprova, fora de comentário e de corpo de escalar em bloco, aspa simples ou `{`/`[` que abrem nó sem fechamento na linha, linha que começa por `}` ou `]`, `?` sem a chave inteira na linha e U+FEFF em qualquer lugar; fonte `? k # comentário` no autoteste da `REL-FIX-039`; item (x) dos limites acertado (DOC-RF39-01; a frase errada sai, o resto por acréscimo). Só o arquivo de teste muda. Vai depois dela, no mesmo arquivo, a B-88 e depois a B-79. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-71 | 0,2 d | as 19 formas de (1) a (5) (14 do `@sm` e 5 do `@po`), com `persist-credentials` e, onde couber, com `node-version`, reprovam com mensagem que diz o arquivo, a linha e o conserto, e cada uma é aceita pelo G2, G3 ou detector de hoje (a amostra engana de fato); QM4 morre; o item (x) dos limites diz o que a regra nova cobre (DOC-RF39-01); nenhum falso positivo nos 7 workflows de hoje nem nos controles (comentário, corpo de bloco, aspas e fluxo fechados, apóstrofo e colchete no meio de escalar simples, `#` dentro de aspas, `? k` de uma linha); os testes da `REL-FIX-004`, `026`, `030` e `039` seguem sem afrouxar; lint, typecheck e test verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `03b4da1`) | OK |
| Relação com o plano e dependência (B-95 depende da B-71, já no `main`; B-88 e B-79 depois, mesmo arquivo) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, sem API, sem workflow | OK |
| Referências com seção (gate `issues:` e `mutations.proprios`, linhas do arquivo de teste, linha 149 do plano) e contexto de por que valem | OK |
| Autocontida: texto exato de cada forma, resultado medido por forma (arquivo, PyYAML, `yaml`), controles e falsos positivos medidos | OK |
| Casos de borda: comentário com apóstrofo (4 linhas), corpo de bloco com `{`/`[` (7 linhas), `?` de uma linha, aspa dupla (já coberta), CRLF e `#` entre aspas declarados como não medidos | OK |
| Teste: TDD, fontes B e C, D4 (a amostra engana de fato), mutantes a matar e formas legítimas que seguem verdes (AC8) | OK |
| Sem invenção (Art. IV): toda afirmação vem de leitura do arquivo e do gate ou de execução na cópia; o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D7 do `@po`; mutantes M1 a M11 não medidos; CRLF e `#` entre aspas a decidir pelo `@dev`; estimativa não medida |

`[AUTO-DECISION]` Detector novo que reprova a forma → proposta de desenho (motivo: a linha diz "reprovar"; ler a forma exigiria entender aspas e fluxo em várias linhas, que é o buraco).
`[AUTO-DECISION]` Cobrir os cinco itens da linha e não só os três do resumo do pedido → a linha é a fonte do escopo (motivo: a linha B-95 lista (1) a (5); D6 deixa (4) e (5) separáveis).
`[AUTO-DECISION]` D4 (a amostra tem que enganar de verdade) vira AC → motivo: sem ela o autoteste passaria pela razão errada (G2 já reprovando a amostra).
`[AUTO-DECISION]` Frase de `:723-724` trocada, em vez de só acrescentar → motivo: a frase é falsa (a linha de dentro é lida e fecha o mapa); a linha da DOC-RF39-01 pede "corrige a frase".
`[AUTO-DECISION]` Manter 0,15 d → coerência com a linha (motivo: palpite; D5).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-95 a partir do gate da `REL-FIX-039` e das formas medidas em `03b4da1`. |
| 2026-12-09 | `@po` (Pax) | Validated GO (8/10) — Status: Draft → Ready. Amostra refeita em cópia (F1-pc, F1-nv, F2-pc, F2s-pc, F3a-pc, F3b-nv, F4a-pc, F4c-pc, F4d, F5, QM4 e as duas varreduras); R1 e R2 corrigidas para posição de começo de nó; burlas A1 a A5, controles e mutantes M8b, M12 a M15 acrescentados; AC2 a AC5 e AC8 corrigidos; referências de linha corrigidas; estimativa 0,2 d; D1 a D7 decididas; linha do plano revista. |
| 2026-12-09 | `@dev` (Dex) | Implementada em TDD (vermelho 410/433 com o detector vazio, verde 434/434): `foldedFormProblems` (R1 a R4), 30 fontes, D4, AC7, `QM4-FONTE`, item (x); mutantes M1 a M15, M8b, M11d e QM4 mortos; lint, typecheck e `npm test` 2298/2298. Status: Ready → Ready for Review. |
| 2026-12-09 | `@dev` (Dex) | Correção pós-gate FAIL (iteração 2): TEST-RF73-01 fechada em TDD (7 fontes W vermelhas contra `8012762`; corpo de bloco medido pela coluna do nó que contém o cabeçalho; controle `C-COMPACTO`; frase do item (x) corrigida); TEST-RF73-02 (5 fontes: Q5, Q7, Q8 e Q11 morrem) e TEST-RF73-03 (cópia presa a G2, G3 e `stepsUsing` por leitura do arquivo; Q1, Q1b e Q4 morrem); G2, G3 e `dupKeyProblems` sem edição; mutantes refeitos (K3, mutante do conserto, vivo e equivalente; Q6, Q9, Q10, Q13, Q15 seguem equivalentes); lint, typecheck e `npm test` 2312/2312. Status: Ready for Review (re-gate do `@qa`). |
| 2026-12-09 | orquestrador (`@devops`) | PR #142 mesclado (`de373dc`); CI do PR: run `48405204430` (`pull_request`, cabeça `8ce079e`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2331 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48407049336` (`push`, `de373dc`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2331 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8423070602` success (21:16 UTC) no commit. Plano atualizado (B-95 concluída); Status: Ready for Review → Done |

## QA Results

### Iteração 2 (re-gate pós-correção)

**Gate:** **CONCERNS** (iteração 2) · Quinn (`@qa`), 2026-12-09 · arquivo `docs/qa/gates/REL-FIX-073-guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.yml` · cabeça `3c41ccc`, base `03b4da1`, delta revisto `8012762..3c41ccc`.

- **Escopo:** no delta, só o arquivo de teste (+104/-9, as 9 linhas `-` são do acréscimo da iteração 1) e esta story (mais o gate da iteração 1); nenhum hunk em G2, G3, `stepsUsing` ou `dupKeyProblems`. Contra `03b4da1`: teste +402/-2 (a frase do item (x)); `.github/`, `web/src`, `supabase/` e `.aiox-core/` sem diff; 43 para 47 `test(`; sem `skip`/`only`/`todo`/`console.`; 0 invisível literal.
- **Gate local (refeito pelo `@qa`):** lint 0, typecheck 0, `npm test` 2312/2312, "Piso de cobertura: OK."; base `03b4da1` remedida: 2264 (+48 = 448 - 400 do arquivo); `tests/unit/guardrails` 799/799.
- **TEST-RF73-01 fechada.** As 7 fontes W reprovam; K1 (voltar ao recuo da linha) mata 7, Q11 mata 8. Ataque novo do `@qa` (PyYAML 6.0.3 e `yaml` 2.9.0): 35 formas em volta de escalar em bloco e nó compacto (`|2`, `|1`, `>2-`, `|-2`, `|+`, `- - |`, `? - |`, tag e âncora antes da chave compacta, cabeçalho depois de comentário, bloco vazio, tabulação, fluxo, NBSP, chave compacta entre aspas) e 50000 formas aleatórias no `with` do checkout (14123 aceitas pelo detector, G2 e chave repetida): nenhuma lida pelo PyYAML sem `persist-credentials: false`. As que o detector não acusa são YAML inválido nos leitores ou lidas como o detector lê.
- **Falsos positivos:** nenhum nas 15 formas legítimas (inclui `- run: |`, `|-` e `>` como item de sequência com `{`, `'`, `[`, `]` e `}` no corpo, `github-script`, `run: |2`) nem nos 7 workflows em LF e CRLF.
- **Mutantes refeitos:** K1, K2, Q1, Q4, Q5, Q11, M1, M3, M4, M6, M7, M9, M10, M15 mortos com as contagens do Dev Agent Record; K3 vivo e equivalente (as formas que ele muda são recusadas pelo PyYAML e pelo `yaml` 2.9.0).
- **TEST-RF73-02 fechada; TEST-RF73-03 fechada com limite:** Q1 e Q4 morrem; Q1b e QT2 do `@qa` (`.replace` acrescentado ao valor no G3 ou no G2 originais) vivem, como o `@dev` declarou (amarração por texto).
- **Sobra, sem bloquear (proposta B-121 no gate):** TEST-RF73-04 (low), mutantes QK7 e QK7dq vivos e não equivalentes (chave compacta entre aspas sem fonte; o código acusa); SEC-RF73-01 (média, anterior à B-95 e fora do escopo dela): `node-version: 22.18.0` com uma continuação mais recuada na linha de baixo é lido como intervalo pelos dois leitores e passa em todos os guardrails, também na base.
- **Não executado:** CI do PR (COND-RF73-01: base do main mais 48 testes), como o Actions lê as formas, parte dos mutantes da story (amostragem), CodeRabbit (CLI só no WSL do dono), E2E.

### Iteração 1

**Gate:** **FAIL** (iteração 1) · Quinn (`@qa`), 2026-12-09 · arquivo `docs/qa/gates/REL-FIX-073-guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.yml` · cabeça `8012762`, base `03b4da1`.

- **Escopo:** `git diff --stat 03b4da1..HEAD` só com o arquivo de teste (+307/-2) e esta story; `.github/`, `web/src`, `supabase/` e `.aiox-core/` sem diff; as 2 linhas `-` são a frase do item (x). 43 para 46 `test(`; sem `skip`/`only`/`todo`, sem `console.`, imports iguais; 0 caractere invisível literal.
- **Gate local (refeito pelo `@qa`, raiz do worktree):** lint 0, typecheck 0, `npm test` 2298/2298 com "Piso de cobertura: OK."; arquivo isolado 434/434; `tests/unit/guardrails` 785/785.
- **Mutantes da story refeitos (12, em cópia do repositório inteiro, apagada):** M1, M2, M3, M5, M6, M7, M8, M8b, M9, M14, M15 e QM4, todos mortos, com os mesmos testes do Dev Agent Record (M6 só por `C-COMENT`, M14 por `name: 'a # b'`, como declarado).
- **Burla real, média (TEST-RF73-01, bloqueante):** o corpo de escalar em bloco é pulado pelo recuo da linha do cabeçalho, não pela coluna do nó que o contém. Com `? k` e `: a: |` (ou `: - |`, `>-`, `|-`), a linha de coluna 12 é chave para o YAML e é pulada pelo detector; uma aspa simples ou um `[` aberto nela engolem o `persist-credentials: false` da coluna 10. Resultado: 785/785 nos guardrails e o PyYAML 6.0.3 lê o checkout sem `persist-credentials` (W1, W4, W5, W6, W7) ou o setup-node sem `node-version` (W3b). O `yaml` 2.9.0 recusa. O item (x) diz "recuo maior que o da chave do cabeçalho", o que o código não faz.
- **Barradas por guardrails anteriores:** âncora e alias na chave ou no `with` (REL-FIX-026), aspa dupla com escape (AC22 da REL-FIX-030), tabulação, NEL e documento múltiplo (REL-FIX-039), CR no meio da aspa (G2 e REL-FIX-073).
- **Falsos positivos:** nenhum em 9 formas legítimas (`${{ }}`, `if:` entre aspas, `run: |` com `{`/`[`, `run: >-`, lista e mapa em fluxo de uma linha, JSON de uma linha entre aspas, comentário com aspa).
- **Low:** TEST-RF73-02 (mutantes próprios vivos por falta de fonte: aspa escapada dentro de aspa aberta, CR/CRLF, `? 'k` aberto, forma no mesmo recuo de um bloco anterior); TEST-RF73-03 (a cópia de G2/G3 em `foldedGuardAccepts` pode divergir dos originais sem teste acusar: afrouxar o G2 ou o G3 original deixa tudo verde).
- **Para o `@dev`:** corrigir a coluna do recorte do bloco (ou reprovar `? `/`: ` com nó compacto na mesma linha), fontes B W1, W4, W6 e W3b com D4, frase do item (x); de preferência TEST-RF73-02 e 03 na mesma volta. Depois, re-gate.
- **Não executado:** CI do PR, como o Actions lê as formas, M4, M10, M11, M12 e M13 (o `@dev` os declarou mortos), CodeRabbit (CLI só no WSL do dono), E2E.
