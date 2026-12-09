# REL-FIX-073 — Guardrails de texto dos workflows: formas que o texto mostra de um jeito e o YAML lê de outro (aspas simples e coleção em fluxo em várias linhas, `?` em várias linhas, U+FEFF) (só teste)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-95** de `docs/plano-conclusao-2026-12.md:149`; achados **TEST-RF39-01**, **TEST-RF39-02**, **TEST-RF39-03** (low) e **DOC-RF39-01** (low) e o mutante **QM4** do gate `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml` (`issues:` e `mutations.proprios`); G2 e G3 da `REL-FIX-004` (`docs/stories/REL-FIX-004.guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.md`) e detector de chave repetida da `REL-FIX-039` (`docs/stories/REL-FIX-039.guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.md`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,15 d** (a da linha; palpite, não medido). Baixa prioridade.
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
| F1-nv | **400/400** | `with` do setup-node = `x: 'a node-version: 22.18.0 '`; **sem** `node-version` | idem |
| F2-pc | **400/400** | `with` = `fetch-depth: 0` e `x: {persist-credentials: false}`; **sem** a chave | `BAD_INDENT`, `BLOCK_AS_IMPLICIT_KEY`, `DUPLICATE_KEY` |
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

1. **"cinco workflows"** na linha e no gate: hoje são **7** (`backup-restore-test.yml` e `backup-supabase.yml` são mais novos). A regra varre todo `workflowFiles` e dá 0 nos 7.
2. **Números de linha.** Os da linha (`ci.yml`, "primeiro checkout", "primeiro setup-node") são os de hoje: checkout nas linhas 38 a 42 e setup-node nas 44 a 48; `ci-workflows.test.ts` tem 1850 linhas (o gate falava em 400 testes, conferido: 400/400).
3. **O conserto candidato da linha diz "em toda linha de workflow fora de corpo de escalar em bloco".** Medido: precisa pular **também o comentário** (4 falsos positivos em `ci.yml`, acima). O `@dev` pula comentário de linha inteira e de fim de linha.
4. **A linha afirma "o `yaml` 2.9.0 recusa todas as formas".** Conferido nas formas de hoje (F1-pc, F2-pc, F3a, F3b, F4a, F4d, F5 por `parseDocument`): todas dão erro; F4 e F5 só `DUPLICATE_KEY`.
5. **Escopo do pedido do orquestrador x linha:** o pedido resume (1) a (3); a linha B-95 tem **cinco** itens. Esta story cobre os cinco (a linha é a fonte do escopo); (4) e (5) são separáveis se o `@po` preferir (D6).

## Valor

Um checkout sem `persist-credentials: false` grava o token do repositório no `.git/config` do job; um setup-node sem a versão fixa usa outro Node. Hoje essas defesas são texto lido linha a linha, e as formas acima as enganam com o CI verde. Depois desta story, quem escrever uma delas recebe, no teste, o arquivo, a linha e o que escrever no lugar.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**D1 (um detector novo por acréscimo, sem editar G2, G3 nem `dupKeyProblems`).** Uma função nova no mesmo arquivo (nome sugerido `foldedFormProblems`; o `@dev` decide), no estilo de `escapeKeyProblems` (`:1490`): `(file, source) => Array<{ file, line, text, reason }>`, lendo **toda** linha de **todo** workflow, sem recorte de passo. Pula **corpo de escalar em bloco** (mesmo critério de `dupKeyProblems`: `DUP_KEY_BLOCK` e recuo maior que o da chave) e **comentário** (linha inteira e fim de linha). Em cada linha restante, reprova:

1. **R1, aspa simples aberta:** sobra aspa simples depois de tirar os pares fechados `'...'` (e `"..."`) da linha (o `''` dentro de aspas simples fecha e abre; o `@dev` define o par). Reprova **as duas linhas** da forma (a que abre e a que fecha), porque as duas acabam com número ímpar.
2. **R2, coleção em fluxo aberta:** `{` ou `[` sem o `}` ou `]` da mesma linha (contando fora de aspas). `${{ ... }}` é balanceado e passa.
3. **R3, `?` sem a chave inteira na mesma linha:** linha que, tirado o marcador `- `, é só `?`, `?` com cabeçalho de escalar em bloco, ou `?` só com tag. `? k` e `? k # comentário` (de uma linha) seguem aceitos: já lê o `DUP_KEY_EXPLICIT`.
4. **R4, U+FEFF** em qualquer lugar do arquivo (escrito como escape no teste; nenhum literal).

Cada problema sai como `arquivo:linha: texto (até 120 caracteres): motivo` e uma frase de conserto única (estilo `ESCAPE_FIX`, `:1498`), com `assertFindingShape`-equivalente do arquivo (as asserções do `REL-FIX-030 AC7`).

**D2 (reprovar a forma, não lê-la).** A linha pede "reprovar"; não pede um parser. Ler a forma por recuo exigiria entender aspas e fluxo em várias linhas, que é onde está o buraco. O custo é um **falso positivo aceito** (falha alto, conserto: reescrever na mesma linha): escalar simples com apóstrofo no meio (`name: Don't`) ou texto com `[`/`{` sem fecho fora de aspas e de bloco. Medido: **nenhum** nos 7 workflows de hoje.

**D3 (fonte e autoteste, mesmo estilo das `REL-FIX-030` e `039`).** Tabela de fontes em memória `[id, grupo, arquivo, linhas]` (B reprova, C controle passa) escrita no `ci.yml` real **ao fim** (como `withWorkflowSource`, `:1737`) ou no ponto que cada forma pede; os testes afirmam a **linha acusada dentro da fonte** (como o AC3 da `REL-FIX-039`). Caracteres invisíveis só por escape.

**D4 (a amostra tem que enganar de verdade).** Para cada burla B, o teste também confere que o **guardrail de hoje** a aceita: G2 e G3 (reutilizar `stepWith`, `usesAction` e as expressões de `:831` e `:847` sobre o passo da amostra) ou `dupKeyProblems` devolvendo `[]`. Sem isso o autoteste poderia passar com uma amostra que o G2 já reprova (a razão errada).

**D5 (item (x) por acréscimo; DOC-RF39-01).** O item (x) do comentário de limites (`:712` em diante) ganha um parágrafo que declara o que a regra nova cobre (R1 a R4) e o que fica fora (falso positivo aceito da D2; como o Actions lê as formas não foi conferido). A frase das linhas `:723-724` ("linha que parece chave dentro de aspas simples ou de coleção em fluxo abertas e fechadas em outra linha (pendência B-95)") é **substituída** por uma que diga que a linha de dentro **é lida e fecha o mapa** do detector e que a forma agora **reprova** pela regra nova. É a única linha de teste existente que muda (AC11).

**D6 (QM4).** Uma fonte de grupo B com `? persist-credentials # c` e `: true`, no autoteste da `REL-FIX-039` (`DUP_KEY_SOURCES`, `:1749`); mata o QM4 (medido acima).

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts`; amostras sintéticas; qualquer caractere invisível só por escape.

1. **AC1 (varredura real).** Um teste `REL-FIX-073 (AC1)` roda o detector novo em **todo** `workflowFiles` (os 7 de hoje) e espera `[]`. Falha com uma linha por problema, arquivo, linha, texto e o conserto, nada além.
2. **AC2 (aspa simples aberta; B-95 (1)).** As fontes F1-pc e F1-nv (e as variantes com o mesmo texto sobre o setup-node) reprovam: o detector acusa **a linha de abertura e a do fecho** (o teste afirma as duas linhas **dentro da fonte**, como o AC3 da `REL-FIX-039`; no protótipo, com a forma no lugar real, saíram as linhas 42 e 44 em F1-pc e 47 e 49 em F1-nv). D4 vale: G2 e G3 aceitam a amostra. A mesma forma com aspa dupla continua reprovada pelo AC22 da `REL-FIX-030` (controle: o detector novo **não** precisa acusá-la).
3. **AC3 (coleção em fluxo aberta; B-95 (2)).** F2-pc, F2-nv e F2s-pc reprovam, acusando a linha de abertura (`x: {` e `x: [`) e a do fecho (`}` e `]` sozinhos). D4 vale.
4. **AC4 (recuo menor; B-95 (3)).** F3a-pc, F3b-pc, F3a-nv e F3b-nv reprovam, acusando a linha de abertura e a linha da col. 8. D4 vale **com `dupKeyProblems`**: nas amostras F3a-pc e F3b-pc o detector da `REL-FIX-039` devolve `[]` (o `persist-credentials: true` depois do `false` não é visto), o que a amostra tem de provar.
5. **AC5 (`?` em várias linhas; B-95 (4)).** F4a-pc, F4b-pc, F4c-pc e F4d reprovam, acusando a linha do `?`. F4b usa o cabeçalho de escalar em bloco com indicador de corte (QA02 do gate). D4 vale com `dupKeyProblems` (`[]` nas amostras). A chave explícita **de uma linha** (`? k`, `? k # c`) **não** é acusada pelo detector novo (segue com o `DUP_KEY_EXPLICIT`).
6. **AC6 (U+FEFF; B-95 (5)).** F5 reprova: o detector acusa o U+FEFF no início (linha 1) e o mesmo caractere no meio do arquivo (segunda amostra, U+FEFF no começo de uma linha do meio), e a mensagem diz que o caractere está ali (`U+FEFF`). A fonte escreve o caractere por escape (`\uFEFF`).
7. **AC7 (mensagem).** A falha diz **arquivo, linha (a física, contada por LF), texto aparado a 120 caracteres e o conserto**, uma linha por problema, o conserto uma vez, e nenhum trecho do workflow além das linhas acusadas (`assert.equal` na mensagem inteira, como o AC2 da `REL-FIX-039`, `:1818`). O conserto diz: escreva a aspa ou a coleção **inteira na mesma linha**, escreva a chave `?` na mesma linha ou use `chave:`, e tire o U+FEFF.
8. **AC8 (formas legítimas continuam verdes).** Fontes de grupo C, cada uma devolvendo `[]` do detector novo **e** do `dupKeyProblems` (e, quando houver `with`, G2/G3 sobre a amostra):
   - os 7 workflows reais (AC1);
   - aspas simples **fechadas na linha** (`name: 'a: b'`, `run: echo 'x'`, `'it''s'`), coleção em fluxo **fechada** (`with: { a: 1, b: [1, 2] }`) e `if: ${{ github.event_name == 'push' }}`;
   - **comentário** de linha inteira e de fim de linha com apóstrofo, `[` ou `{` soltos (a classe das linhas 309, 310, 386 e 387 do `ci.yml`);
   - **corpo de escalar em bloco** com `{`, `[`, aspa simples ímpar e `? k` sozinho no fim da linha (a classe das linhas de `run:` de `backup-supabase.yml` e `ci.yml`);
   - chave explícita de uma linha `? persist-credentials` e `: false`, e `? persist-credentials # c` (o QM4 prende o segundo; ver AC9);
   - o item `- ` na frente de cada regra (a forma `- x: {` também reprova; a forma fechada `- x: { a: 1 }` passa).
9. **AC9 (QM4).** A fonte de grupo B `QM4-FONTE` da D6 entra em `DUP_KEY_SOURCES`; com o `DUP_KEY_EXPLICIT` sem o trecho de comentário (mutante QM4), o teste `REL-FIX-039 (AC3)` dela fica vermelho; com o código real, verde. Nenhuma outra linha de `DUP_KEY_SOURCES` muda.
10. **AC10 (item (x), DOC-RF39-01).** O parágrafo novo do item (x) existe e cita R1 a R4, o falso positivo aceito (D2) e que o Actions não foi conferido; a frase de `:723-724` é trocada (D5). Um teste não confere comentário; a conferência é por `git diff` (AC11) e leitura do `@qa`.
11. **AC11 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo de teste mostra só linhas `+`, **exceto** as linhas da frase de `:723-724` (no máximo 2 `-`); nenhum `skip`, `todo` ou `only`; os 400 testes de hoje seguem com os mesmos nomes (`grep -c "^test("` e a contagem do `node --test`); `ci-workflows.test.ts` isolado: **400 + N** testes verdes, com N a contagem dos `test(` e das fontes novas (cada fonte do laço é um teste, como em `:1783`). Nenhum teste da `REL-FIX-004`, `026`, `030` ou `039` é editado ou enfraquecido.
12. **AC12 (mutantes do detector novo).** Cada mutante da tabela "Mutantes do detector novo" é aplicado **um por vez** em cópia do repositório inteiro e deixa vermelho **pelo menos um** teste `REL-FIX-073` (o `@dev` registra `falhou/total` e o nome do teste); com o detector devolvendo `[]`, os testes `REL-FIX-073` de B caem e os de C seguem verdes (vermelho antes do verde).
13. **AC13 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test` (cabeçalho `:1-9`), sem `console.`, sem escrever em disco; `guardrails-sem-import.test.ts` verde sem edição.
14. **AC14 (escopo).** `git diff --stat origin/main` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). **Nada** em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste.
15. **AC15 (gate de saída e higiene).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."), `npm test` = base + N (a base de hoje é 2264; medir de novo antes de começar, porque B-88 e B-79 podem entrar antes); nenhum caractere invisível literal (`rg -nP` por ponto de código no arquivo e na story, incluindo U+FEFF); sem PII; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

**1. Formas de hoje (tabela "Resultado medido").** Todas vivas hoje (400/400). Cada uma, escrita como fonte B, deve deixar vermelho o teste da própria fonte e (por D4) provar que G2, G3 ou `dupKeyProblems` a aceitam: F1-pc, F1-nv, F2-pc, F2-nv, F2s-pc, F3a-pc, F3b-pc, F3a-nv, F3b-nv, F4a-pc, F4b-pc, F4c-pc, F4d, F5. O mutante "apagar o detector novo" (devolver `[]`) deixa as 14 vermelhas.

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
| M8 | R1 acusa só a linha de abertura (não a do fecho) | F1-pc (linha 44), F3a-pc (linha da col. 8) |
| M9 | `?` aceito quando o `- ` vem antes (`- ?`) | uma fonte B com `- ?` sozinho |
| M10 | R3 acusa também `? k` de uma linha | o controle `? persist-credentials` e `? persist-credentials # c` |
| M11 | mensagem sem a linha, sem o texto ou sem o conserto | o teste da mensagem (AC7), um mutante para cada parte |

## Tarefas (ordem TDD)

- [ ] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-039` (`issues:`, `ataques.burlas_que_passam`) e o trecho `:690-740` (item (x)), `:750-870` (G2, G3), `:1490-1530` (AC22 da `REL-FIX-030`), `:1660-1850` (`REL-FIX-039`) de `ci-workflows.test.ts`.
- [ ] **T2.** Cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); confirmar a base: `ci-workflows.test.ts` 400/400 e `npm test` da cabeça (medir; a base de hoje é 2264).
- [ ] **T3 (vermelho).** Escrever as fontes B e C (D3) e o teste de varredura real (AC1) **antes** do detector; ver as 14 burlas vermelhas e os controles verdes contra o detector vazio; e a fonte `QM4-FONTE` (AC9) verde no código e vermelha no mutante.
- [ ] **T4 (verde).** Escrever o detector (R1 a R4, D1), a mensagem (AC7) e o parágrafo do item (x) com a frase trocada (D5); rodar o arquivo isolado e o `npm test`.
- [ ] **T5 (mutantes).** Refazer os mutantes do AC12 na cópia, um por vez (trecho único, contagem 1 conferida); registrar `falhou/total` e o teste; apagar a cópia.
- [ ] **T6.** Conferir AC11 a AC15 (`git diff -U0`, contagens, `rg` dos invisíveis, nenhum arquivo fora do previsto, lint, typecheck e test da raiz); marcar as caixas, File List, Dev Agent Record e Change Log.

## Riscos

1. **Mesmo arquivo que a B-88 e a B-79, em sequência.** Esta story (B-95), a **B-88** (lacunas do AC22 da `REL-FIX-030`: fontes `CT4` e `PB12`, teste da mensagem do escape, frase no item (viii)) e a **B-79** (chave `uses` fabricada por tag de YAML, `%` no começo da linha e `!!`/`!<` em qualquer lugar, também no item (viii)) editam `ci-workflows.test.ts` e **entram uma depois da outra** (esta primeiro, pela ordem do lote). Consequências: (a) a base muda: as contagens 400 (arquivo) e 2264 (`npm test`) são **de hoje**; quem vier depois mede de novo, e os `+N` de cada story somam; (b) risco de conflito textual no comentário de limites (a B-95 mexe no item (x), a B-88 e a B-79 no (viii)) e no fim das tabelas de fontes (`DUP_KEY_SOURCES` aqui; `ESCAPE_SOURCES` e `USES_SOURCES` lá): rebase e resolução ficam com quem entrar depois; (c) **interação de regra**: a B-79 reprova `!!` e `!<` em **toda** linha de workflow e esta story acrescenta fontes de texto com `!!str` (F4c). o `@dev` da B-79 confere se a regra dela alcança as amostras desta story (não medido); (d) o item (x) e o (viii) são parágrafos separados do comentário: nenhuma das três mexe no mesmo parágrafo.
2. **Falso positivo aceito (D2).** Escalar simples com apóstrofo no meio, ou `{`/`[` sem fecho fora de aspas, bloco e comentário, passa a reprovar. Hoje: 0 nos 7 workflows. O conserto está na mensagem.
3. **Comentário e bloco têm que ser pulados** (4 linhas de comentário e 7 de corpo de bloco que a regra ingênua acusaria, medido). Quem mexer no recorte do bloco tem o M6 e o M7.
4. **Quebra de linha que não é LF.** `dupKeyProblems` divide por `\r`, U+0085, U+2028 e U+2029 (`DUP_KEY_BREAK`, `:1655`); o detector novo conta a linha física por LF. Com CRLF, `\r` no fim da linha não pode virar aspa nem fluxo aberto. O `@dev` decide e declara no item (x); não medi CRLF com o detector novo (o gate da `REL-FIX-039` mediu que 162 testes antigos já caem com CRLF no arquivo inteiro).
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

## Texto proposto para o plano

Linha B-95 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula):

| B-95 | Guardrails de texto dos workflows (G2 e G3 da `REL-FIX-004` e o detector de chave repetida da `REL-FIX-039`) enganados por formas que o texto mostra de um jeito e o YAML lê de outro (achado do `@po` na validação da `REL-FIX-039`, B-71, e do `@qa` no gate dela, `docs/qa/gates/REL-FIX-039-guardrail-chave-repetida-no-mesmo-mapa-e-fonte-com-alias-na-coluna-0.yml`; não é chave repetida escrita em linhas de chave, fica fora da B-71). Story `REL-FIX-073` (Draft; escrita pelo `@sm` em 2026-12-09 sobre `03b4da1`). Medido pelo `@sm` em cópia do repositório inteiro (PyYAML 6.0.3 e `yaml` 2.9.0; primeiro checkout e primeiro setup-node do `ci.yml`; arquivo `ci-workflows.test.ts` 400/400 em todas as formas): (1) aspas simples abertas numa linha e fechadas mais abaixo: o PyYAML lê `sparse-checkout` com o texto da linha de baixo e fica sem `persist-credentials` (ou sem `node-version`); a mesma forma com aspas duplas já reprova no AC22 da `REL-FIX-030` (341/400); (2) coleção em fluxo aberta no fim da linha (`x: {`, `x: [`): a chave vira filha de `x`; (3) as duas formas com a linha de dentro num recuo menor que o do `with`: o detector da `REL-FIX-039` fecha o mapa e o PyYAML lê o `persist-credentials: true` (ou o `node-version` de 18.0.0) escrito depois; (4) chave explícita em várias linhas (`?` sozinho, `?` com escalar em bloco, `?` só com tag): `persist-credentials: true` escrito depois do `false` passa e um segundo `with` assim escrito apaga o primeiro; o mutante QM4 segue vivo (400/400; morre com uma fonte `? k # comentário`); (5) U+FEFF no início do arquivo esconde a chave da linha 1. O `yaml` 2.9.0 recusa todas as formas. Hoje os 7 workflows não têm nenhuma delas; a regra tem que pular comentário (4 linhas de `ci.yml` com apóstrofo) e corpo de escalar em bloco (7 linhas de `run:` terminadas em `{` ou `[`). Como o GitHub Actions lê as formas não foi conferido. Conserto: detector novo por acréscimo que reprova, fora de comentário e de corpo de escalar em bloco, aspa simples aberta, `{` ou `[` sem fechamento na linha, `?` sem a chave inteira na linha e U+FEFF; fonte `? k # comentário` no autoteste da `REL-FIX-039`; item (x) dos limites acertado por acréscimo (DOC-RF39-01). Só o arquivo de teste muda. Vai depois dela, no mesmo arquivo, a B-88 e depois a B-79. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-71 | 0,15 d | as 14 formas (1) a (5), com `persist-credentials` e, onde couber, com `node-version`, reprovam com mensagem que diz o arquivo, a linha e o conserto, e cada uma é aceita pelo G2, G3 ou detector de hoje (a amostra engana de fato); QM4 morre; o item (x) dos limites diz o que a regra nova cobre (DOC-RF39-01); nenhum falso positivo nos 7 workflows de hoje nem nos controles (comentário, corpo de bloco, aspas e fluxo fechados, `? k` de uma linha); os testes da `REL-FIX-004`, `026`, `030` e `039` seguem sem afrouxar; lint, typecheck e test verdes |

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
