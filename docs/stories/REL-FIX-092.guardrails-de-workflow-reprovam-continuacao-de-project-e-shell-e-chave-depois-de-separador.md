# REL-FIX-092 — Guardrails de workflow: a continuação de valor em `- project:` e `shell:` reprova, e a chave em outra grafia depois de separador de linha no meio da linha física também (só teste)

**Status:** Draft
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-14
**Base da medição:** worktree `wt-b123`, branch `local/b123`, base `5d7b0cc` (`origin/main`, com a `REL-FIX-086` mesclada). Node v22.23.5; `web/node_modules` do repositório principal por link só em cópias `git archive` fora da árvore (nenhum link na árvore). Medido por mim na base: `ci-workflows.test.ts` isolado **624/624**; pasta `web/tests/unit/guardrails/*.test.ts` **1008/1008**; `npm test` do `web/` **2539/2539** com "Piso de cobertura: OK." (o total esperado; a raiz só delega: `package.json:11-13`); `npm run lint` e `npm run typecheck` do `web/` com saída 0. Com o protótipo desta story aplicado na cópia: arquivo **703/703**, pasta **1087/1087**, `npm test` **2618/2618** com "Piso de cobertura: OK.", `lint` e `typecheck` com saída 0, `guardrails-sem-import.test.ts` 3/3 (624 + 79; 1008 + 79; 2539 + 79). **Aviso do orquestrador (não medido por mim):** o `main` depois da B-129 (outro arquivo, +2 testes) tem `npm test` 2541; o arquivo de teste desta story segue igual a `5d7b0cc`, então o total esperado depois do rebase é 2541 + 79 = 2620 (conta, não execução). `git diff --numstat` do arquivo de teste contra a base: **148 linhas `+` e 13 `-`** (as 13 estão no AC9 e na D3).
**Origem:** itens **B-123** (`docs/plano-conclusao-2026-12.md:173`; achado do `@po` na validação da `REL-FIX-079`, D6, mais o que o `@po` mediu na validação da `REL-FIX-086`) e **B-140** (`:190`; achado SEC-RF86-02 do re-gate do `@qa`, `docs/qa/gates/REL-FIX-086-guardrails-de-workflow-reprovam-espaco-unicode-e-chave-em-outra-caixa.yml`, iteração 2). Modelos de formato: `REL-FIX-079` e `REL-FIX-086`.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,2 d** (palpite, não medido; a soma das linhas é 0,15 d + 0,1 d; D8). Baixa prioridade (as duas linhas do plano; teórico).
**Dependência:** `REL-FIX-079` (B-121) e `REL-FIX-086` (B-126), no `main` (`5d7b0cc`). Esta story herda delas `continuationProblems`, `scanWorkflows`, `withWorkflowSource` e o formato da tabela de fontes.
**Numeração:** `REL-FIX-092` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/` e sem `.aiox-core/`.** Muda um arquivo de teste: `web/tests/unit/guardrails/ci-workflows.test.ts`. Nenhum workflow muda: as formas entram como **amostras de texto em memória**.
**Como foi conferido:** leitura mais **execução**. Cópias `git archive` do **repositório inteiro** fora da árvore (o guardrail lê `.github/`, `web/package.json` e `docs/`), `web/node_modules` por link só nas cópias. Formas postas no `ci.yml` da cópia (troca ou inserção de linha na posição real: `- project:` do primeiro item do `include` de `e2e-cross-browser`, `shell: bash` de `defaults.run` e passo inserido em `e2e-public`) e o arquivo rodado inteiro; o valor lido por **PyYAML 6.0.3** (Python puro, `SafeLoader`), por **libyaml** (`CSafeLoader`, do mesmo PyYAML) e pelo pacote **`yaml` 2.9.0** de `web/node_modules` (`parseDocument`, `toJS()`), só em scripts de sonda fora da pasta de guardrails. Mutantes um por vez, trecho único com contagem 1 conferida por script, arquivo isolado rodado inteiro e restaurado. Os blocos `ts` e o diff desta story foram **gerados a partir dos arquivos que rodei** (o texto da story é o texto do protótipo). Nada foi aplicado na árvore.

## Problema

### Em linguagem simples (para o dono)

Os testes de proteção do CI conferem por texto, uma linha de cada vez, promessas escritas nos workflows. Duas delas ficam fora da regra da `REL-FIX-079` (a que reprova "o valor continua na linha de baixo"): (a) o navegador de cada item da matriz de testes de fumaça (`- project: chromium-tablet-smoke`, regra G4 da `REL-FIX-004`) e (b) o shell dos passos e do `defaults.run` dos jobs em contêiner (`shell: bash`, G5 e `REL-FIX-002`). Se uma linha mais recuada com `x` (ou `-e {0}`) vier logo abaixo, o YAML junta as duas linhas num valor só (`chromium-tablet-smoke x`, `bash -e {0}`) e os testes de hoje continuam verdes, porque leem só a primeira linha. A mesma coisa acontece com `shell: bash` seguido, na mesma linha, de CR, U+2028 ou U+2029 e `# c`.

O outro achado (B-140): a regra da `REL-FIX-086` que reprova a chave `persist-credentials` ou `node-version` escrita em outra grafia (`NODE-VERSION: '18.0.0'` ao lado da certa) lê a linha só até o fim da linha física (LF). Se a chave em outra grafia vier **depois** de CR, U+0085, U+2028 ou U+2029 no meio da linha, ela passa: um leitor de YAML (PyYAML) quebra a linha ali e lê duas chaves; outro (o pacote `yaml`) dá erro.

**Hoje nenhum workflow tem nada disso** (0 separadores de linha dos quatro tipos nos 7 workflows, 1493 linhas; 3 `shell:` e 3 `- project:`, todos sem continuação). O risco real é baixo e o efeito no servidor do GitHub **não foi demonstrado**. A story **não conserta workflow**: ela faz o teste reprovar essas formas, com mensagem que diz arquivo, linha e o que fazer.

### No código (conferido em `5d7b0cc`)

- **G4** (`smokeMatrixProjects`, `web/tests/unit/guardrails/ci-workflows.test.ts:886`, e o teste em `:961`) lê `^ {10}- project: (\S+)$` por linha; **G5** (`:974`) lê `shell: <valor>` por linha com `shellValue` (`:878-883`); o teste da **`REL-FIX-002`** (`:363-368`) lê `^ {8}shell: (\S+)$` do `defaults.run`. Nenhum dos três enxerga a linha de baixo.
- A regra da **`REL-FIX-079`** (`continuationProblems`, `:2497-2509`) abre a janela só nas chaves `persist-credentials:` e `node-version:` (`CONTINUATION_KEY`, `:2485`) e compara o recuo da linha final da janela com o da linha da chave (`:2504`); o CR, U+0085, U+2028 e U+2029 dentro da janela (inclusive na linha da chave) reprovam (`DUP_KEY_BREAK`, `:1783`).
- **`caseKeyProblems`** (`:2669-2675`) divide o texto só por LF (`source.split('\n')`).
- O comentário da `shellValue` (`:876-877`) e o item (x) (`:776`, `:802-803`) e o comentário de `YAML_NOT_SPACE` (`:2489`) falam em "pendência B-123": passam a ser falsos depois desta story (D3).

## Estado de hoje, medido (base `5d7b0cc`)

Leitura: `T` = leitor devolve o texto com a continuação ou o separador dentro, `L` = devolve o literal (`bash`, o nome do projeto), `R` = recusa (erro). "Passa hoje" = arquivo isolado **624/624**; "já reprova" = menos de 624.

### (1) Reprodução da linha B-123 (três leitores; cada forma na posição real do `ci.yml` da cópia)

| Forma | Arquivo hoje | PyYAML / libyaml / `yaml` 2.9.0 |
|---|---|---|
| `          - project: chromium-tablet-smoke` e, embaixo, 14 espaços e `x` | **624/624** (passa) | `chromium-tablet-smoke x` nos três, 0 erro |
| `        shell: bash` do `defaults.run` de `e2e-public` e, embaixo, 10 espaços e `-e {0}` | **624/624** | `bash -e {0}` nos três, 0 erro |
| passo inserido em `e2e-public` com `        shell: bash` e, embaixo, 10 espaços e `-e {0}` (**G5; a linha B-123 diz "não medido"**) | **624/624** | `bash -e {0}` nos três, 0 erro |
| `shell: bash`, CR e `# c` (`defaults.run` e passo) | 624/624 nos dois | `bash` / `bash` / `bash\r` com **1 erro** |
| `shell: bash`, U+2028 e `# c` (nos dois) | 624/624 nos dois | `bash` / `bash` / `bash`, U+2028, `# c`, 0 erro |
| `shell: bash`, U+2029 e `# c` (nos dois) | 624/624 nos dois | idem, com U+2029 |
| `shell: bash`, U+0085 e `# c` (nos dois) | **623/624** (já reprova; 1 teste vermelho) | `bash` / `bash` / `bash`, U+0085, `# c`, 0 erro |

Variações medidas da continuação (base; entre parênteses o que os leitores fazem): **`- project:`**: linha em branco e `x` embaixo, ` # nota` no fim da linha da chave e todo separador (CR, U+0085, U+2028, U+2029, antes do `#` ou com a continuação) **já reprovam** (622/624; o G4 lê a linha); passam hoje `x` embaixo (acima), `# nota` mais recuado e `x` (PyYAML e libyaml recusam por `ParserError`; o `yaml` dá 2 erros e lê o nome sem o `x`) e `x` depois de TAB (PyYAML recusa por `ScannerError`; libyaml e `yaml` leem `chromium-tablet-smoke x`). **`shell:` do `defaults.run`**: passam hoje `-e {0}` embaixo, linha em branco e `-e {0}` (os três leem `bash`, quebra de linha e `-e {0}`: `bash\n-e {0}`), `# nota` no meio (`ParserError` nos dois primeiros; `yaml` 2 erros e lê `bash`), TAB (PyYAML recusa; libyaml e `yaml` leem `bash -e {0}`) e CR, U+2028 e U+2029, antes do `#` ou com a continuação (com a continuação em U+2028 e U+2029 os três leem um valor só com `bash`, o separador e `-e {0}`; com CR, PyYAML e libyaml leem `bash -e {0}` e o `yaml` lê `bash`, CR, os espaços e `-e {0}`, sem erro); já reprovam ` # nota` no fim da linha da chave (623/624) e U+0085 (623/624). **`shell:` por passo**: passam hoje as mesmas formas do `defaults.run` (inclusive ` # nota` no fim da linha), menos U+0085 (623/624) e a continuação com CR, U+2028 ou U+2029 (623/624).

Fora do escopo, medido (informativo): `options: --user 1001` do `container:` de `e2e-public` seguido de uma linha mais recuada com `x` passa hoje (624/624) e o PyYAML lê `--user 1001 x` (D6).

### (2) Reprodução da linha B-140 (SEC-RF86-02; `ci.yml` da cópia)

| Forma | Arquivo hoje | Leitores |
|---|---|---|
| fim da linha `          cache-dependency-path: web/package-lock.json` (1.º `setup-node`) + CR, U+0085, U+2028 ou U+2029 + 10 espaços + `NODE-VERSION: '18.0.0'` (4 formas) | **624/624** em cada | PyYAML e libyaml: as chaves `node-version`, `cache`, `cache-dependency-path` e `NODE-VERSION`, 0 erro; `yaml` 2.9.0: **1 erro** e só as três primeiras |
| o mesmo com CR e `node-ver`, U+017F, `ion: '18.0.0'` | 624/624 | igual |
| depois de `persist-credentials: false` do 1.º `checkout`: linha `          a: b` e `          c: d`, CR, 10 espaços e `PERSIST-CREDENTIALS: true` | 624/624 | PyYAML e libyaml: as chaves `persist-credentials`, `a`, `c` e `PERSIST-CREDENTIALS`; `yaml`: 1 erro |
| o mesmo com U+2028 e `Persist-Credentials: true` (e, medidas à parte, com U+2029 e com U+0085) | 624/624 | igual |

**Posição importa (divergência):** a linha B-140 diz "uma linha acrescentada fora da janela da `REL-FIX-079`" sem dizer onde. Pondo `PERSIST-CREDENTIALS: true` depois de CR **na linha `fetch-depth: 0`** (antes da chave) o G2 de hoje já reprova (80 vermelhos); depois das linhas `a: b` e `c: d` que seguem a chave (acima) o arquivo fica 624/624. Controles medidos na `REL-FIX-086`: a chave minúscula repetida na mesma forma já reprova (`REL-FIX-039`).

### (3) Os 7 workflows reais

`.github/workflows/*.yml`: **7 arquivos**, **1493 linhas** (`wc -l` do `@po` da `REL-FIX-086`; refeito aqui por contagem de LF: 73, 246, 699, 161, 95, 138 e 81). CR, U+0085, U+2028 e U+2029: **0** em cada arquivo (varredura em Python). `.gitattributes` tem `* text=auto eol=lf` e `*.yml text eol=lf` (CRLF não entra no repositório). Linhas que abrem com `shell:` ou `- project:` (depois do recuo): **6** (`ci.yml:264`, `:325` e `:413` para `shell: bash`; `:399`, `:401` e `:403` para `- project:`), nenhuma seguida de linha mais recuada.

## Divergências entre as linhas B-123 e B-140 do plano e a árvore de hoje

1. **Números:** a B-123 cita 529/529 (protótipo do `@sm` da `REL-FIX-079`), 544/544, 617/617 e 624/624; a B-140 cita 544/544 na base e 624/624 na cabeça. Hoje a base já tem a `REL-FIX-086`: arquivo **624/624**, pasta **1008/1008**, `npm test` **2539/2539** (o esperado).
2. **G5 por passo "não foi medido"** (B-123): medido; passa (624/624) e os três leitores leem `bash -e {0}`.
3. **`- project:` com separador:** a linha B-123 não diz que o G4 já reprova a forma com separador ou com linha em branco (622/624); o furo é a continuação sem separador (`x` embaixo, `x` depois de TAB, `# nota` mais recuado).
4. **U+0085 no `shell:`:** a B-123 lista CR, U+2028 e U+2029; U+0085 já reprova hoje (623/624), de modo que a regra nova o acusa por segunda vez (sem mudar o resultado).
5. **"herdando `scanWorkflows`, `YAML_NOT_SPACE` e `SOURCES_086`"** (B-123): o protótipo usa `scanWorkflows`, `withWorkflowSource`, `workflowLineCount`, `DUP_KEY_BREAK`, `FOLDED_CO`, `FOLDED_NODE`, `FOLDED_NV` e `DUP_PC`; **não** usa `YAML_NOT_SPACE` nem a tabela `SOURCES_086` (a tabela nova, `SOURCES_092`, só segue o formato).
6. **Onde pôr a linha acrescentada do `checkout`** (B-140): ver a nota "Posição importa" acima.
7. **"Decidir junto com a B-123"** (B-140): juntar é viável (mesmo arquivo; 79 testes, 13 linhas `-`, tudo medido abaixo); a divisão só serve se o `@po` preferir duas stories (D1).
8. **Uma regra que reprove os separadores "no meio de qualquer linha"** (B-140, "cobriria também o `shell:` da B-123"): cobre o separador, não a continuação por recuo (`x` embaixo de `- project:` ou `shell:`), que a B-123 também pede; por isso a regra larga **não** substitui a extensão da `REL-FIX-079` (D2).
9. **Fronteira da B-123/B-140 com o plano do `@po`:** o recuo da chave de `- project:` é o da letra depois do `- ` (coluna 12), não o do `-` (coluna 10): com o recuo do `-` o item seguinte `browser: chromium` (coluna 12) seria acusado (medido: o mutante M3 deixa 124 testes vermelhos, entre eles o teste real `REL-FIX-079 (AC4)`).

## Desenho: alternativas, prós e contras, recomendação

A regra reprova a **forma**, não lê o valor (decisão das `REL-FIX-025` a `086`). Lição da `REL-FIX-086` aplicada: sem terminação inventada (a chave é lida do começo da linha até os dois-pontos, com aspas e espaço opcionais; o que vem depois não conta) e cada frase de comentário amarrada a uma fonte (tabela "Cada frase do comentário e o que a sustenta").

### (1) B-123: continuação de `- project:` e `shell:`

| Alternativa | Prós | Contras |
|---|---|---|
| **A (recomendada):** estender `CONTINUATION_KEY` e `continuationProblems` da `REL-FIX-079` a `project` (depois de `- ` opcional) e `shell`, com aspas e espaço antes dos dois-pontos opcionais; o recuo da chave soma o do `- ` | a janela, o separador na linha da chave (CR, U+0085, U+2028, U+2029, inclusive antes do `#`) e a regra de recuo já existem e são testadas; 3 linhas de código, 0 falso positivo nos 7 workflows (medido: 703/703); cobre `defaults.run` e passo | edita linhas de código e uma de mensagem existentes, nenhuma dentro de teste ou asserção (D3); falso positivo aceito: corpo de `run: |` que abra com `shell:` ou `project:` seguido de linha mais recuada (fixado) |
| B: detector novo, só para as duas chaves | 0 linha `-` em código antigo | duplica a janela e o separador; duas regras para a mesma coisa; a mensagem de `CONTINUATION_FIX` (fala em G2 e G3) fica sem dono para as chaves novas |
| C: só `shell:` e `- project:` em forma simples (sem aspas, sem espaço antes dos dois-pontos, um espaço depois do `-`) | menor | G5 lê `"shell"` e `shell :` (a expressão de G5 aceita aspas e espaço); a `REL-FIX-086` mostrou que forma estreita demais deixa a variante passar |

**Recomendação: A.** Medido no protótipo: M4, M5 e M6 (um espaço depois do `-`, sem aspas, sem espaço antes dos dois-pontos) ficam vivos sem as fontes `project-varios-espacos-depois-do-hifen`, `shell-chave-entre-aspas`, `project-entre-aspas` e `shell-espaco-antes-dos-dois-pontos` (D4).

### (2) B-140: a chave em outra grafia depois de separador no meio da linha

| Alternativa | Prós | Contras |
|---|---|---|
| **A (recomendada; é o conserto candidato medido pelo `@qa`):** `caseKeyProblems` divide a linha física também em CR, U+0085, U+2028 e U+2029 e lê cada pedaço; a linha acusada segue a física (contada por LF) | 2 linhas de código; o mesmo jeito do `dupKeyProblems` e do detector de formas; 0 dos 624 testes de hoje vermelho (medido: 703/703); as 7 formas da B-140 reprovam | a mensagem mostra só o pedaço da chave (não a linha física inteira); outro guardrail que leia por `^` e `\s` fica sem esta regra |
| W: regra larga que reprove CR, U+0085, U+2028 e U+2029 em qualquer linha de workflow (a segunda alternativa da B-140) | fecha a classe inteira (qualquer chave, qualquer guardrail); 0 achado nos 7 workflows (medido: 0 de cada); CRLF não entra no repositório (`.gitattributes`) | acusa a linha por mais de uma regra (a da `REL-FIX-079` e a `REL-FIX-039` já tratam o separador); **não** cobre a continuação por recuo (divergência 8), então não dispensa o item (1); **não foi prototipada** nem medida em testes |
| C: A mais W | a mais forte | duas regras para o mesmo separador; mais testes |

**Recomendação: A** (D2). Motivo: cada regra da família `REL-FIX-079`/`086` nasceu de um guardrail que lê a linha de um jeito; W é a saída se o `@po` quiser fechar a classe de uma vez, com o custo de um detector novo e de medir o que ele acusa por mais de uma regra.

### (3) Mutantes vivos do `@qa` (TEST-RF86-02, na B-140)

QB1 (`?` seguido só de espaço, sem TAB) e QB3 (`trimStart` em `caseKeyProblems`) morrem com a fonte `nv-chave-explicita-com-TAB-depois-do-?` e o teste do texto aparado (M11, M12 e M13 do protótipo). O espaço no fim da linha da chave entra no mesmo teste.

## Texto do código, dos comentários e das fontes (texto exato, medido)

O texto abaixo é o do protótipo que rodei (703/703). **Parte 1:** as linhas existentes que mudam e o parágrafo novo do item (x) (saída de `git diff -U0` do arquivo da base contra o protótipo sem o bloco do fim; 13 linhas `-`, todas código ou comentário, nenhuma dentro de teste ou asserção). **Parte 2:** o bloco novo, acrescentado ao **fim** do arquivo (depois da linha `})` que fecha o último teste da `REL-FIX-086`).

### Parte 1 — linhas existentes que mudam (antes `-`, depois `+`)

```diff
@@ -776 +776 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     linha (`shell:` do G5 e do `defaults.run`, `- project:` do G4; pendência B-123); linha cujo recuo começa por
+//     linha (outras chaves além de `persist-credentials:`, `node-version:`, `- project:` e `shell:`); linha cujo recuo começa por
@@ -802,2 +802,2 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     passo ou em `defaults.run`), CR, U+2028 e U+2029 ainda passam e o `yaml` 2.9.0 lê o valor com eles (pendência
-//     B-123); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
+//     passo ou em `defaults.run`), CR, U+2028 e U+2029 reprovam pelo teste REL-FIX-079 (AC4) desde a REL-FIX-092 (o
+//     `yaml` 2.9.0 lê o valor com eles); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
@@ -822,0 +823,10 @@ for (const [id, build] of RASTRO_CONTROLS) {
+//     REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086): o teste REL-FIX-079 (AC4) reprova também a
+//     continuação de `- project:` (G4) e de `shell:` (G5 por passo e `defaults.run.shell`), com a mesma janela e a mesma
+//     regra de recuo; o recuo da chave de `- project:` é o da letra depois do `- `, e a chave pode vir entre aspas e com
+//     espaço antes dos dois-pontos. Antes do `#` de `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves.
+//     `caseKeyProblems` (REL-FIX-086 (AC7)) lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029 (a
+//     linha acusada é a física, contada por LF): a chave em outra grafia depois de um desses separadores no meio da
+//     linha reprova. NÃO é lido: a chave em fluxo (`{ shell: sh }`) e as outras chaves que os guardrails leem só na
+//     linha. Falso positivo aceito (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por
+//     `shell:` ou `project:` e seja seguida de linha mais recuada. Como o runner do GitHub Actions lê a continuação e
+//     o separador NÃO foi conferido, e a regra reprova a forma de qualquer modo.
@@ -877 +887 @@ function nodeVersionFloor() {
-// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; pendência B-123).
+// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; o teste REL-FIX-079 (AC4) os reprova desde a REL-FIX-092).
@@ -2479 +2489 @@ test('REL-FIX-075 (AC3): a falha lista arquivo, linha, texto aparado e conserto,
-// (por LF): janela = a linha cuja chave é `persist-credentials:` ou `node-version:` (qualquer recuo) e as seguintes até a
+// (por LF): janela = a linha cuja chave é `persist-credentials:`, `node-version:`, `project:` ou `shell:` (qualquer recuo) e as seguintes até a
@@ -2485 +2495 @@ type ContinuationProblem = { file: string, line: number, key: string, text: stri
-const CONTINUATION_KEY = /^(persist-credentials|node-version):/
+const CONTINUATION_KEY = /^(- +)?(["']?)(persist-credentials|node-version|project|shell)\2[ \t]*:/
@@ -2489 +2499 @@ const CONTINUATION_SKIP = /^[ \t]*(?:#.*)?$/
-// os reprova na janela de `persist-credentials:` e `node-version:`; no `shell:`, pendência B-123) e menos U+FEFF (R4 da
+// os reprova na janela de `persist-credentials:`, `node-version:`, `- project:` e `shell:`) e menos U+FEFF (R4 da
@@ -2500,2 +2510,4 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    const key = CONTINUATION_KEY.exec(text.slice(continuationIndent(text)))?.[1]
-    if (key === undefined) return []
+    const match = CONTINUATION_KEY.exec(text.slice(continuationIndent(text)))
+    if (match === null) return []
+    const key = match[3]
+    const keyIndent = continuationIndent(text) + (match[1]?.length ?? 0)
@@ -2504 +2516 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    if (broken < 0 && (end < 0 || continuationIndent(lines[end]) <= continuationIndent(text))) return []
+    if (broken < 0 && (end < 0 || continuationIndent(lines[end]) <= keyIndent)) return []
@@ -2512 +2524 @@ const CONTINUATION_FIX = 'continuação de valor em chave que um guardrail de te
-  + 'G2 lê "persist-credentials: false" e G3 lê "node-version"; uma linha de baixo mais recuada junta-se ao valor '
+  + 'G2 lê "persist-credentials: false", G3 lê "node-version", G4 lê "- project: <nome>" e G5 e o defaults.run leem "shell:"; uma linha de baixo mais recuada junta-se ao valor '
@@ -2670 +2682 @@ function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
-  return source.split('\n').flatMap((text, index) => {
+  return source.split('\n').flatMap((physical, index) => physical.split(DUP_KEY_BREAK).flatMap((text) => {
@@ -2674 +2686 @@ function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
-  })
+  }))
```

### Parte 2 — bloco novo no fim do arquivo

```ts
// REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086). (1) A continuação de valor da REL-FIX-079 passa a valer
// também para `- project:` (G4, matriz de `e2e-cross-browser`) e `shell:` (G5 por passo e `defaults.run.shell`): a
// chave abre a janela de `continuationProblems` como `persist-credentials:` e `node-version:`, e o recuo da chave de
// `- project:` é o da letra depois do `- `. (2) `caseKeyProblems` lê cada pedaço da linha física dividida em CR, U+0085,
// U+2028 e U+2029 (a linha acusada segue a física, contada por LF). Limites no item (x) acima.
type Source092 = { id: string, group: 'B' | 'C' | 'FP', detector: 'continuation' | 'case', file?: string, lines: string[], key?: string }
const P8 = '        '
const P10 = '          '
const P14 = '              '
const SEPARATORS_092: Array<[name: string, char: string]> = [['CR', '\r'], ['U+0085', '\u{0085}'], ['U+2028', '\u{2028}'], ['U+2029', '\u{2029}']]
const CONT_092_KEYS = {
  'shell-passo': { name: 'shell', head: ['      - name: Shell extra', '        run: echo ok'], key: `${P8}shell: bash`, pad: P10, tail: '-e {0}', sibling: `${P8}timeout-minutes: 5` },
  'shell-defaults': { name: 'shell', head: ['    defaults:', '      run:', '        working-directory: web'], key: `${P8}shell: bash`, pad: P10, tail: '-e {0}', sibling: '    steps:' },
  project: { name: 'project', head: ['    strategy:', '      matrix:', '        include:'], key: `${P10}- project: chromium-tablet-smoke`, pad: P14, tail: 'x', sibling: `${P10}  browser: chromium` },
} as const
const CONT_092_VARIANTS: Array<[id: string, build: (key: string, tail: string, pad: string) => string[]]> = [
  ['simples', (key, tail, pad) => [key, `${pad}${tail}`]],
  ['branco', (key, tail, pad) => [key, '', `${pad}${tail}`]],
  ['comentario-no-meio', (key, tail, pad) => [key, `${pad}# nota`, `${pad}${tail}`]],
  ['comentario-de-fim', (key, tail, pad) => [`${key} # nota`, `${pad}${tail}`]],
  ['tabulacao', (key, tail, pad) => [key, `${pad}\t${tail}`]],
  ...SEPARATORS_092.map(([name, char]): [string, (key: string, tail: string, pad: string) => string[]] => [`${name}-antes-do-comentario`, (key) => [`${key}${char}# c`]]),
  ...SEPARATORS_092.map(([name, char]): [string, (key: string, tail: string, pad: string) => string[]] => [`${name}-com-continuacao`, (key, tail, pad) => [`${key}${char}${pad}${tail}`]]),
]
const CONT_092_CONTROLS: Array<[id: string, build: (key: string, sibling: string) => string[]]> = [
  ['irma', (key, sibling) => [key, sibling]],
  ['comentario-recuado-e-irma', (key, sibling) => [key, '            # nota', sibling]],
  ['branco-e-irma', (key, sibling) => [key, '', sibling]],
  ['fim-do-arquivo', (key) => [key]],
  ['comentario-de-fim-e-irma', (key, sibling) => [`${key} # nota`, sibling]],
]
const SOURCES_092: Source092[] = [
  ...Object.entries(CONT_092_KEYS).flatMap(([name, { head, key, pad, tail, sibling, name: chave }]): Source092[] => [
    ...CONT_092_VARIANTS.map(([variant, build]): Source092 => ({ id: `${variant}-${name}`, group: 'B', detector: 'continuation', key: chave, lines: [...head, ...build(key, tail, pad)] })),
    ...CONT_092_CONTROLS.map(([variant, build]): Source092 => ({ id: `${variant}-${name}`, group: 'C', detector: 'continuation', lines: [...head, ...build(key, sibling)] })),
  ]),
  { id: 'shell-chave-entre-aspas', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', '        "shell": bash', `${P10}-e {0}`] },
  { id: 'shell-espaco-antes-dos-dois-pontos', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', '        shell : bash', `${P10}-e {0}`] },
  { id: 'shell-abre-o-passo', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - shell: bash', `${P10}-e {0}`, '        run: echo ok'] },
  { id: 'project-varios-espacos-depois-do-hifen', group: 'B', detector: 'continuation', key: 'project', lines: [...CONT_092_KEYS.project.head, '          -   project: chromium-tablet-smoke', `${P14}  x`] },
  { id: 'project-entre-aspas', group: 'B', detector: 'continuation', key: 'project', lines: [...CONT_092_KEYS.project.head, '          - "project": chromium-tablet-smoke', `${P14}x`] },
  { id: 'staging-shell', group: 'B', detector: 'continuation', file: 'staging.yml', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, `${P10}-e {0}`] },
  { id: 'chave-parecida-shell', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', '        shell-extra: bash', `${P10}x`, '        project-id: a', `${P10}x`] },
  { id: 'chave-em-comentario-shell', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', '        # shell: bash', `${P10}x`] },
  { id: 'corpo-de-run-shell', group: 'FP', detector: 'continuation', key: 'shell', lines: ['      - name: Run extra', '        run: |', `${P10}shell: bash`, `${P14}x`] },
  { id: 'project-em-fluxo', group: 'C', detector: 'continuation', lines: [...CONT_092_KEYS.project.head, `${P10}- { project: chromium-tablet-smoke }`, `${P14}x`] },
  // B-140: a chave em outra grafia depois de separador de linha no meio da linha física.
  ...SEPARATORS_092.map(([name, char]): Source092 => ({ id: `nv-${name}-no-meio-da-linha`, group: 'B', detector: 'case', key: 'NODE-VERSION', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'${char}${P10}NODE-VERSION: '18.0.0'`] })),
  { id: 'nv-CR-s-longo', group: 'B', detector: 'case', key: 'node-ver\u{017F}ion', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'\r${P10}node-ver\u{017F}ion: '18.0.0'`] },
  { id: 'pc-CR-MAIUSCULA-no-meio', group: 'B', detector: 'case', key: 'PERSIST-CREDENTIALS', lines: [...FOLDED_CO, DUP_PC, `${P10}a: b`, `${P10}c: d\r${P10}PERSIST-CREDENTIALS: true`] },
  { id: 'pc-U+2028-Capitalizada-no-meio', group: 'B', detector: 'case', key: 'Persist-Credentials', lines: [...FOLDED_CO, DUP_PC, `${P10}a: b`, `${P10}c: d\u{2028}${P10}Persist-Credentials: true`] },
  { id: 'nv-dois-separadores', group: 'B', detector: 'case', key: 'Node-Version', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'\r${P10}cache-x: y\u{2029}${P10}Node-Version: '18.0.0'`] },
  { id: 'nv-chave-explicita-com-TAB-depois-do-?', group: 'B', detector: 'case', key: 'NODE-VERSION', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          ? \tNODE-VERSION", "          : '18.0.0'"] },
  { id: 'nv-separador-e-minuscula', group: 'C', detector: 'case', lines: [...FOLDED_NODE, `          cache: 'npm'\u{2028}${P10}node-version: '22.18.0'`] },
  { id: 'separador-sem-chave', group: 'C', detector: 'case', lines: [...FOLDED_NODE, `          cache: 'npm'\r${P10}cache-dependency-path: a\u{2029}${P10}Cache-X: y`] },
  { id: 'CRLF-no-fim-da-linha', group: 'C', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'\r", "          cache: 'npm'\r"] },
]

const sourceProblems092 = ({ file, lines, detector }: Source092) => {
  const read = withWorkflowSource(file ?? 'ci.yml', lines)
  return detector === 'continuation' ? workflowContinuationProblems(read) : scanWorkflows(caseKeyProblems, read)
}

for (const source of SOURCES_092) {
  const { id, group, detector, lines, key } = source
  const file = source.file ?? 'ci.yml'
  const ac = group === 'B' ? 1 : group === 'C' ? 2 : 3
  test(`REL-FIX-092 (AC${ac}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = sourceProblems092(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
      assert.equal(problem.key, key, `${id}: chave acusada`)
    }
  })
}

test('REL-FIX-092 (AC4): a falha da continuação de shell e de project lista arquivo, linha física, texto e a chave, e o conserto uma vez', () => {
  const read = withWorkflowSource('ci.yml', ['      - name: Shell extra', `${P8}shell: bash`, `${P10}-e {0}`, ...CONT_092_KEYS.project.head, `${P10}- project: chromium-tablet-smoke\u{2028}x`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoContinuations(workflowContinuationProblems(read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 3}: -e {0} (continuação de "shell")\n`
      const second = `.github/workflows/ci.yml:${start + 7}: - project: chromium-tablet-smoke<U+2028>x (continuação de "project")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf('Conserto: apague'), `linhas fora de ordem ou conserto antes delas: ${message}`)
      assert.ok(message.includes('G4 lê "- project: <nome>"'), `mensagem sem a frase de G4 e G5: ${message}`)
      assert.equal(message.split('Conserto: apague').length, 2, `conserto repetido: ${message}`)
      return true
    },
  )
})

test('REL-FIX-092 (AC4): a falha da chave em outra grafia depois de separador mostra a linha física e o pedaço da chave', () => {
  const read = withWorkflowSource('ci.yml', [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'\r${P10}NODE-VERSION: '18.0.0'`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoCaseKeys(scanWorkflows(caseKeyProblems, read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 5}: NODE-VERSION: '18.0.0' (chave "NODE-VERSION")\n`), `mensagem sem a linha física e o pedaço: ${error.message}`)
      return true
    },
  )
})

// TEST-RF86-02 (QB3): o texto da chave em outra grafia é aparado dos dois lados; (QB1): `?` seguido só de espaço.
test('REL-FIX-092 (AC5): o texto acusado da chave em outra grafia é aparado dos dois lados e "? " com espaço só também é lido', () => {
  assert.deepEqual(caseKeyProblems('ci.yml', '          PERSIST-CREDENTIALS: true   ').map(({ text }) => text), ['PERSIST-CREDENTIALS: true'])
  assert.deepEqual(caseKeyProblems('ci.yml', '          ? NODE-VERSION').map(({ line, key }) => [line, key]), [[1, 'NODE-VERSION']])
  assert.deepEqual(caseKeyProblems('ci.yml', '          ?\tNODE-VERSION').map(({ line, key }) => [line, key]), [[1, 'NODE-VERSION']])
})
```

### Cada frase do comentário novo e o que a sustenta

| Frase (no parágrafo novo do item (x) e nas linhas trocadas) | O que a sustenta |
|---|---|
| o teste `REL-FIX-079 (AC4)` reprova também a continuação de `- project:` e `shell:` (G5 por passo e `defaults.run.shell`) | fontes B `*-project`, `*-shell-passo`, `*-shell-defaults` e `staging-shell` (45 fontes B de continuação); AC4 real verde nos 7 workflows (703/703) |
| "o recuo da chave de `- project:` é o da letra depois do `- `" | controle `irma-project` (`browser: chromium` na coluna 12) passa; M3 deixa 124 testes vermelhos, entre eles o `REL-FIX-079 (AC4)` real |
| "a chave pode vir entre aspas e com espaço antes dos dois-pontos" | fontes `shell-chave-entre-aspas`, `project-entre-aspas` e `shell-espaco-antes-dos-dois-pontos`; M5 e M6 vivos sem elas (mortos com elas) |
| "antes do `#` de `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves" | fontes `CR-antes-do-comentario-*`, `U+2028-antes-do-comentario-*` e `U+2029-antes-do-comentario-*` (e `U+0085`) para as três chaves; medido hoje: 624/624 em `defaults.run` e passo |
| `caseKeyProblems` lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029; a linha acusada é a física | fontes `nv-*-no-meio-da-linha` (quatro separadores), `nv-CR-s-longo`, `pc-*-no-meio`, `nv-dois-separadores`; teste "mostra a linha física e o pedaço da chave"; M8, M9, M10 e M16 mortos |
| "NÃO é lido: a chave em fluxo (`{ shell: sh }`) e as outras chaves que os guardrails leem só na linha" | verdadeiro por construção (a expressão exige a chave no começo da linha, depois de recuo e `- `); controle `project-em-fluxo` (`- { project: ... }` com `x` embaixo passa, porque a chave não abre a linha; se o G4 de hoje reprova o fluxo não foi medido aqui); `options:` do `container:` com continuação passa hoje (medido, D6) |
| "falso positivo aceito: corpo de `run: |` que comece por `shell:` ou `project:` e seja seguido de linha mais recuada" | fonte FP `corpo-de-run-shell` |
| "Como o runner do GitHub Actions lê a continuação e o separador NÃO foi conferido" | registrado em "Não conferido" |
| a mensagem de `CONTINUATION_FIX` diz que G4 lê `- project: <nome>` e G5 e o `defaults.run` leem `shell:` | `G4` lê `^ {10}- project:`, `G5` lê `shell:` por passo e a `REL-FIX-002` lê `defaults.run.shell` (leitura do código, `:363`, `:886`, `:974`); teste da mensagem e M15 |
| comentário de `shellValue` e `YAML_NOT_SPACE`: CR, U+2028 e U+2029 antes do `#` "reprovam" pelo teste `REL-FIX-079 (AC4)` | as fontes `*-antes-do-comentario-shell-*` (e a medição de hoje da tabela (1)) |

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape `\u{…}`.

1. **AC1 (burlas de continuação; B-123).** As 45 fontes B de continuação reprovam: `workflowContinuationProblems` acusa **ao menos uma linha dentro da fonte** e **nenhuma fora dela**, no arquivo da fonte, com `key` igual a `project` ou `shell`. São 13 variantes (`simples`, `branco`, `comentario-no-meio`, `comentario-de-fim`, `tabulacao`, e CR, U+0085, U+2028 e U+2029 antes do comentário e com a continuação) para cada uma das três chaves (`shell-passo`, `shell-defaults`, `project`), mais `shell-chave-entre-aspas`, `shell-espaco-antes-dos-dois-pontos`, `shell-abre-o-passo`, `project-varios-espacos-depois-do-hifen`, `project-entre-aspas` e `staging-shell` (arquivo `staging.yml`). Fica vermelho com M1 a M6.
2. **AC2 (controles de continuação).** Os 18 controles passam (`[]`): `irma`, `comentario-recuado-e-irma`, `branco-e-irma`, `fim-do-arquivo` e `comentario-de-fim-e-irma` para as três chaves, mais `chave-parecida-shell`, `chave-em-comentario-shell` e `project-em-fluxo`. Fica vermelho com M3 e M7.
3. **AC3 (falso positivo aceito e fixado).** `corpo-de-run-shell` reprova (a regra é de texto; o limite é declarado no comentário); nenhum aparece em workflow de hoje.
4. **AC4 (mensagens).** Dois testes: (a) a falha de `assertNoContinuations` para `shell` e `project` lista `.github/workflows/ci.yml:<linha>: <texto aparado> (continuação de "<chave>")` seguida de `\n`, na ordem, **antes** do conserto (`Conserto: apague`), uma vez só, e contém a frase de G4 e G5; o separador na linha de `- project:` sai como `<U+2028>`; (b) a falha de `assertNoCaseKeys` para a chave depois de CR mostra a linha física e o pedaço (`NODE-VERSION: '18.0.0'`). Fica vermelho com M15 e M16.
5. **AC5 (B-140: chave em outra grafia depois de separador).** As 9 fontes B de caixa reprovam, com `key` igual à grafia escrita e a linha dentro da fonte: `nv-CR-no-meio-da-linha`, `nv-U+0085-no-meio-da-linha`, `nv-U+2028-no-meio-da-linha`, `nv-U+2029-no-meio-da-linha`, `nv-CR-s-longo` (`node-ver`, U+017F, `ion`), `pc-CR-MAIUSCULA-no-meio`, `pc-U+2028-Capitalizada-no-meio`, `nv-dois-separadores` e `nv-chave-explicita-com-TAB-depois-do-?`. Os 3 controles passam (`nv-separador-e-minuscula`, `separador-sem-chave`, `CRLF-no-fim-da-linha`). Fica vermelho com M8, M9, M10, M12 e M13.
6. **AC6 (TEST-RF86-02: QB1 e QB3).** O texto acusado da chave em outra grafia é aparado dos dois lados (`PERSIST-CREDENTIALS: true` com três espaços no fim sai sem eles) e `? NODE-VERSION` e `?`, TAB e `NODE-VERSION` são lidos. Fica vermelho com M11, M12 e M13.
7. **AC7 (os 7 workflows reais).** Os testes de hoje `REL-FIX-079 (AC4)` e `REL-FIX-086 (AC7)` (caixa) ficam verdes **sem editar workflow** (0 achado, medido: 703/703). O teste real `REL-FIX-079 (AC4)` fica vermelho com M3 e M7 (medido: 124 e 126 testes vermelhos, ele entre os primeiros).
8. **AC8 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; o pacote `yaml` e o PyYAML **não** entram (só nas sondas); `guardrails-sem-import.test.ts` verde sem edição (3/3).
9. **AC9 (nada removido, pulado nem afrouxado).** `git diff -U0` do arquivo contra `5d7b0cc`: **13 linhas `-`** (as da Parte 1: 6 de comentário, `CONTINUATION_KEY`, 2 de `continuationProblems` e 1 da condição de recuo, 1 de mensagem e 2 de `caseKeyProblems`), todas código ou comentário, **nenhuma dentro de um teste ou asserção**; medido: **148 `+` e 13 `-`**. Nenhum `skip`, `todo` nem `only`; os 624 nomes de teste de hoje seguem, sem repetição; as contagens só crescem: arquivo **624 → 703**, pasta **1008 → 1087**, `npm test` **2539 → 2618** (**base + 79**; medir de novo antes de começar, se outra story entrar antes).
10. **AC10 (escopo e higiene).** `git diff --stat 5d7b0cc` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste. **Nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria: Cf, Zs fora o U+0020, Zl, Zp e CR; os escapes ficam como escape; o protótipo e esta story dão 0, medido).
11. **AC11 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 79 (2618/2618 sobre `5d7b0cc`). No CI do PR, o total do "Quality Gates" é o da base do `main` mais 79 e "Piso de cobertura: OK.".

## Mutantes que `@dev` e `@qa` devem matar (medidos no protótipo, arquivo isolado, um por vez)

| Mutante | Troca (trecho único, contagem 1) | Testes vermelhos (de 703) |
|---|---|---|
| **M1** | tira `project` de `CONTINUATION_KEY` | 16 |
| **M2** | tira `shell` de `CONTINUATION_KEY` | 32 |
| **M3** | o recuo da chave deixa de somar o do `- ` (`keyIndent = continuationIndent(text)`) | 124 |
| **M4** | `(- +)?` vira `(- )?` (só um espaço depois do `-`) | 1 |
| **M5** | o grupo das aspas vira vazio (chave entre aspas não é lida) | 2 |
| **M6** | `[ \t]*:` vira `:` (espaço antes dos dois-pontos não é lido) | 1 |
| **M7** | `<= keyIndent` vira `< keyIndent` (irmã no mesmo recuo é acusada) | 126 |
| **M8** | `caseKeyProblems` não divide a linha física | 9 |
| **M9** | `caseKeyProblems` divide só em CR | 5 |
| **M10** | `caseKeyProblems` divide só em CR e U+2028 | 3 |
| **M11** | `trim()` do texto de `caseKeyProblems` vira `trimStart()` (QB3) | 1 |
| **M12** | `\?[ \t]+` vira `\?[ ]+` (sem TAB depois do `?`; QB1) | 2 |
| **M13** | `\?[ \t]+` vira `\? ` (um espaço só depois do `?`) | 2 |
| **M14** | a chave acusada é o grupo das aspas (`match[2]`) | 50 |
| **M15** | a mensagem perde a frase de G4 e G5 | 1 |
| **M16** | a linha acusada de `caseKeyProblems` soma 2 em vez de 1 | 20 |

Os 16 morrem (16/16). Não rodado: mutante que divide `caseKeyProblems` só em CR, U+2028 e U+2029 (sem U+0085); a fonte `nv-U+0085-no-meio-da-linha` o cobre por construção, mas não o apliquei.

**Vermelho antes do verde:** com o arquivo de teste de `5d7b0cc` e só o bloco da Parte 2 (detectores de hoje), **56 de 703** testes ficam vermelhos (as 45 fontes B de continuação, o falso positivo fixado `corpo-de-run-shell`, 8 das 9 fontes B de caixa e os 2 testes de mensagem: 45 + 1 + 8 + 2). A fonte `nv-chave-explicita-com-TAB-depois-do-?` é aceita pelo detector de hoje (só mata M12 e M13) e os 18 controles e o teste de QB1 e QB3 também passam sem o conserto.

**Formas reais (posição real no `ci.yml` da cópia), refeitas no protótipo:** as 17 formas abaixo deixam a base em 624/624 e o protótipo vermelho no teste real (`REL-FIX-079 (AC4)` para `shell:` e `- project:`; `REL-FIX-086 (AC7)` caixa para as de B-140): `- project:` + `x` (simples e com TAB), `defaults.run.shell` + `-e {0}`, passo `shell` + `-e {0}`, `shell: bash` + CR, U+2028 ou U+2029 + `# c` (`defaults.run` e passo: 6 formas), `NODE-VERSION` depois de CR, U+0085, U+2028 ou U+2029 (4), `node-ver`, U+017F, `ion` depois de CR, `PERSIST-CREDENTIALS` depois de CR e `Persist-Credentials` depois de U+2028 (as duas últimas no `checkout`, depois da chave e de duas linhas).

## Tarefas (ordem TDD)

- [ ] **T1.** Medir a base de novo (arquivo, pasta, `npm test`, `lint`, `typecheck`); se o total não for 2539, registrar o real e ajustar "base + 79".
- [ ] **T2.** Acrescentar o bloco da Parte 2 ao fim do arquivo **sem** a Parte 1 e rodar: 56 de 703 vermelhos (vermelho antes do verde).
- [ ] **T3.** Aplicar a Parte 1 (13 linhas `-`, as `+`, o parágrafo do item (x)); rodar: 703/703, pasta 1087/1087.
- [ ] **T4.** Conferir `git diff -U0`: 13 `-` só da Parte 1, 148 `+`; nenhum nome de teste repetido; 0 caractere invisível literal.
- [ ] **T5.** Refazer os 16 mutantes e as 17 formas reais em cópia (`@qa` refaz).
- [ ] **T6.** `npm run lint`, `npm run typecheck` e `npm test` da raiz; "Piso de cobertura: OK."
- [ ] **T7.** Dev Agent Record e File List.

## Riscos

- **Falso positivo futuro:** corpo de `run: |` que abra com `shell:` ou `project:` seguido de linha mais recuada reprova (fixado). Conserto: reescrever a linha.
- **Mensagem sem dono da chave nova:** a mensagem de `CONTINUATION_FIX` agora cita G4 e G5; se outro guardrail ganhar chave, a frase precisa mudar de novo (D3).
- **Largura:** `[ \t]*:` e aspas aceitos também em `persist-credentials` e `node-version`; só deixa a regra mais estrita (0 achado nos 7).
- **Divisão por separador em `caseKeyProblems`:** arquivo CRLF produz um pedaço vazio por linha (sem efeito); a linha acusada é a física por LF.
- **Mesmo arquivo de outra story:** qualquer story que edite `ci-workflows.test.ts` antes desta obriga rebase e nova medição da base.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml`, em `web/src`, em `supabase/` e em `.aiox-core/`.
- **Ler** o valor, ou saber o que o runner faz com o texto (a regra reprova a forma).
- Outras chaves que os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:` etc.): medido só `options:` (passa hoje com `x` embaixo); linha nova do plano, não esta story (D6).
- Chave em fluxo (`{ shell: sh }`, `- { project: x }`); regra larga de separador em toda linha (alternativa W, D2); mudar a mensagem "chave de input" de `CASE_KEY_FIX` para a chave fora de `with:` (INFO-RF86-02; D7).
- Editar G2, G3, G4, G5, a `shellValue` (só o comentário), `dupKeyProblems` ou `foldedGuardAccepts`.
- Editar o plano, os gates ou `docs/STATUS.md` (do orquestrador e do `@qa`).

## Não conferido (registro do `@sm`)

- **Como o runner do GitHub Actions lê** as formas (continuação de `shell:` e de `- project:`, separador antes de `#`, chave em outra grafia depois de separador) e o que entrega aos passos e às ações; nenhuma execução no Actions. PyYAML 6.0.3 (Python puro e libyaml) e `yaml` 2.9.0 são só três leitores e discordam em formas inválidas.
- **O que o `shell: bash -e {0}` faz no runner** (se o GitHub Actions aceita o valor, como monta o comando).
- **Outras versões** do PyYAML, do libyaml e do `yaml`; outros leitores.
- **Formas fora das medidas:** chave em fluxo; `shell:` e `- project:` com valor em bloco; `shell:` com U+000B ou U+000C; as 16 outras variantes de `staging.yml` e dos outros 5 workflows (só `ci.yml` e uma fonte de `staging.yml`); `image:`, `uses:`, `working-directory:` com continuação.
- **Não prototipado:** a alternativa W (regra larga de separador); só medi 0 achado dos quatro separadores nos 7 workflows. A divisão em duas stories (B-123 e B-140 separadas) também não foi medida (D1).
- **`lint`, `typecheck` e `npm test`** rodei no `web/` da cópia (a raiz só delega, `package.json:11-13`); não rodei os três da **raiz** do repositório, nem `check:migrations` nem `check:predeploy`.
- **CI do PR, E2E, build, CodeRabbit** (CLI só no WSL do dono): não executados.
- **`checklist-runner` e `story-draft-checklist` por ferramenta:** a validação abaixo foi feita por leitura da lista, sem executor.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção. Sem PII: as amostras são sintéticas (`x`, `c`, `a`, `b`, `bash`, `-e {0}`, `chromium-tablet-smoke`, `18.0.0`, `22.18.0`); `chromium-tablet-smoke` e os outros nomes de projeto são os de `ci.yml`. Nenhum dado clínico. O repositório é público: nenhuma credencial nem caminho de sistema na story. Invariante 7 (sem PII em logs): as mensagens do guardrail mostram só trechos de workflow.

## File List (prevista)

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Parte 1: 13 linhas trocadas (`CONTINUATION_KEY`, `continuationProblems`, `CONTINUATION_FIX`, `caseKeyProblems` e 6 linhas de comentário) e parágrafo novo no item (x); Parte 2: bloco do fim (`SOURCES_092`, laço das fontes, 3 testes soltos). |
| `docs/stories/REL-FIX-092.guardrails-de-workflow-reprovam-continuacao-de-project-e-shell-e-chave-depois-de-separador.md` | Esta story (status, tarefas, File List, Dev Agent Record e Change Log) |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (juntar B-123 e B-140).** **Proposta: juntar numa story** (`REL-FIX-092`). Motivo: o plano manda decidir junto; mesmo arquivo; juntar foi medido viável (79 testes, 13 linhas `-`, 703/703, 2618/2618); duas stories no mesmo arquivo pedem rebase entre si. Alternativa: duas stories (contagem por tipo de teste do protótipo, sem rodar separado: B-123 = 65 testes, 45 B + 18 controles + 1 falso positivo + 1 mensagem; B-140 = 14 testes, 9 B + 3 controles + 1 mensagem + 1 de QB1 e QB3; os totais de cada uma **não foram medidos**). Se o `@po` dividir, a B-140 pode ir primeiro (2 linhas de código).
- **D2 (como fechar o separador no meio da linha, B-140).** **Proposta: A (dividir `caseKeyProblems`)**, a alternativa que o `@qa` mediu. Motivo: menor, 0 linha `-` de teste, 0 dos 624 vermelho. Alternativa W (reprovar CR, U+0085, U+2028 e U+2029 em toda linha de workflow): fecha a classe para qualquer chave e dá 0 achado nos 7, mas não cobre a continuação por recuo e não foi prototipada; se escolhida, o conserto de `caseKeyProblems` fica de fora e a story ganha um detector e ~15 fontes (estimativa de contagem não medida).
- **D3 (linhas `-` em código e comentário existentes).** **Proposta: aceitar 13 linhas `-`** (`CONTINUATION_KEY`, 3 de `continuationProblems`, 1 de mensagem, 2 de `caseKeyProblems`, 6 de comentário que citam "pendência B-123" ou a lista de chaves), nenhuma dentro de teste ou asserção. Motivo: sem a troca da expressão e do recuo a regra não nasce, e deixar os comentários antigos faria a frase "pendência B-123" ficar falsa no `main` (a lição da `REL-FIX-086`). Alternativa: 0 `-` com detector novo (duplica janela e separador, e a mensagem de `CONTINUATION_FIX` continuaria dizendo só G2 e G3).
- **D4 (largura da chave).** **Proposta: aceitar aspas, espaço antes dos dois-pontos e vários espaços depois do `- `**, também nas duas chaves de hoje (só deixa mais estrito; 0 achado). Motivo: G5 lê `"shell"` e `shell :`; forma estreita deixaria a variante passar (lição SEC-RF86-01). Alternativa: só a forma simples (menos 4 fontes B; M4, M5 e M6 passam a viver).
- **D5 (provar que a burla engana o guardrail de hoje, dentro do teste).** **Proposta: não.** Motivo: as fontes de `shell` e `- project:` não passam por G4 e G5 (leem o `ci` do módulo, não o texto da fonte); copiar G4 e G5 como o `foldedGuardAccepts` copia G2 e G3 obriga a amarrar a cópia por texto (TEST-RF73-03); a medição de hoje fica na tabela (1) e (2) desta story, feita na posição real. Alternativa: cópia mínima de G4 e G5 e teste de amarração (mais ~2 testes e ~15 linhas `+`; não medido).
- **D6 (outras chaves lidas só na linha).** **Proposta: fora; abrir linha nova do plano** para `options:` (medido: a continuação passa, o PyYAML lê `--user 1001 x`), `image:`, `uses:` e `working-directory:` (estes três não medidos). Motivo: o plano da B-123 só nomeia `- project:` e `shell:`; cada chave nova pede fonte e controle próprios.
- **D7 (mensagem "chave de input" fora do `with:`, INFO-RF86-02).** **Proposta: manter a mensagem** de `CASE_KEY_FIX`. Motivo: a B-140 já registra o custo como coberto pelo "em todo workflow"; mudar a frase edita um texto que a `REL-FIX-086` fixou. Alternativa: acrescentar "(em qualquer linha do workflow)" à frase, com 1 linha `-` a mais e um teste de mensagem.
- **D8 (estimativa).** **Proposta: 0,2 d** (palpite, não medido; 0,15 d da B-123 mais 0,1 d da B-140, menos o que se divide: o rebase, as sondas e os mutantes são feitos uma vez só).
- **D9 (tamanho da matriz de fontes).** **Proposta: manter as 13 variantes por chave** (39 + 6 B de continuação). Motivo: as variantes de separador são as que a B-123 pede, `tabulacao`, `branco` e `comentario-*` são as que o `@po` mediu na `REL-FIX-079`; custo: 79 testes (a `REL-FIX-086` teve 80). Alternativa: só `shell-defaults` e `project` com 13 variantes e `shell-passo` com 5 (menos 8 testes, não medido).

## Texto proposto para o plano

O orquestrador edita `docs/plano-conclusao-2026-12.md`; trocar o trecho da esquerda pelo da direita (as duas linhas ficam separadas e a story vai nas duas, ou a B-140 fica "incluída na B-123", a critério do `@po` na D1).

**Linha B-123** (acrescentar antes de " Baixa prioridade |"):

- " Story `REL-FIX-092` (Draft do `@sm` em 2026-12-14, junta a B-140; protótipo medido em cópia de `5d7b0cc`: arquivo 624 → 703, pasta 1008 → 1087, `npm test` 2539 → 2618; 148 linhas `+` e 13 `-` em código e comentário, nenhuma dentro de teste; 16 mutantes mortos). Medido pelo `@sm` na base `5d7b0cc`: a continuação de `- project:` (`x` embaixo), de `shell:` do `defaults.run` e do `shell:` por passo (G5, antes "não medido") passa nos testes de hoje (624/624) e os três leitores leem `chromium-tablet-smoke x` e `bash -e {0}`; CR, U+2028 e U+2029 antes do `#` do `shell:` passam; U+0085 e todo separador na linha de `- project:` já reprovam; o recuo da chave de `- project:` é o da letra depois do `- `."
- Na coluna de dependência: "B-121" → "B-121, B-126 (mesclada)".
- Na coluna de critério: "reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje" → acrescentar "; no CI do PR, o total do "Quality Gates" é o da base do main mais 79 e "Piso de cobertura: OK."".

**Linha B-140** (acrescentar antes de " Baixa prioridade (teórico) |"):

- " Reproduzida pelo `@sm` na base `5d7b0cc`: as quatro formas com `NODE-VERSION` depois de CR, U+0085, U+2028 ou U+2029 no fim de `cache-dependency-path:`, a com U+017F e as duas do `checkout` (depois de `persist-credentials: false` e de duas linhas) deixam o arquivo 624/624; com a divisão de `caseKeyProblems` (estas formas e as fontes com TAB depois do `?` e com espaço no fim da linha) o protótipo dá 703/703 e as formas reprovam. Posição importa: `PERSIST-CREDENTIALS: true` depois de CR na linha `fetch-depth: 0` (antes da chave) o G2 de hoje já reprova (80 vermelhos). Incluída na story `REL-FIX-092` (D1 do `@sm`)."
- Na coluna de dependência: "B-126" → "B-126 (mesclada)".

**Linha nova:** nenhuma sugerida pela story; a D6 propõe uma linha para `options:`, `image:`, `uses:` e `working-directory:` a critério do `@po`.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Item | Resultado |
|---|---|---|
| 1. Objetivo e contexto | Objetivo (B-123 e B-140), valor em linguagem simples e no código com `arquivo:linha` conferido em `5d7b0cc`, relação com o plano (`:173`, `:190`), dependências (B-121 e B-126 no `main`) | OK |
| 2. Guia técnico | Arquivo único, trocas e bloco exatos (Parte 1 e Parte 2), sem variável de ambiente, API nem workflow; exceção ao padrão (13 linhas `-`) declarada (D3) | OK |
| 3. Referências | Linhas do plano, gate da `REL-FIX-086` (SEC-RF86-02, TEST-RF86-02, INFO-RF86-02), stories `REL-FIX-079` e `REL-FIX-086`, linhas do arquivo de teste | OK |
| 4. Autocontida | Formas medidas em três leitores, variações por chave, posição real, 16 mutantes, 79 fontes e testes com "hoje" e "depois", 0 achado nos 7 workflows, casos de borda (U+0085, TAB, linha em branco, aspas, `staging.yml`) | OK |
| 5. Testes | Vermelho antes do verde (56 de 703), verde no código real (703/703), controles, falso positivo fixado, mutantes mortos (16 de 16) | OK |
| 6. CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) | N/A |
| Sem invenção (Art. IV) | Afirmações vêm de leitura ou de execução em cópia; o que não foi executado está em "Não conferido" | OK |
| Pendências | D1 a D9 do `@po`; estimativa não medida; `lint`, `typecheck` e `npm test` da **raiz** não rodados pelo `@sm` (rodados no `web/` da cópia) | registradas |

`[AUTO-DECISION]` Juntar B-123 e B-140 → motivo: o plano manda decidir junto, mesmo arquivo, medido viável.
`[AUTO-DECISION]` Dividir `caseKeyProblems` (A) em vez de regra larga (W) → motivo: conserto medido pelo `@qa`, menor; W fica como alternativa na D2.
`[AUTO-DECISION]` Chave com aspas, espaço antes dos dois-pontos e `- ` com vários espaços → motivo: G5 lê essas formas; a `REL-FIX-086` mostrou que forma estreita deixa variante passar.
`[AUTO-DECISION]` Não copiar G4 e G5 para provar "a burla engana o guardrail" dentro do teste → motivo: obriga amarração por texto (TEST-RF73-03); a prova fica na medição da story.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Story criada em Draft a partir das linhas B-123 e B-140 do plano e do gate da `REL-FIX-086`: base `5d7b0cc` medida (624/624, 1008/1008, 2539/2539, lint e typecheck 0); reproduções por execução em três leitores; protótipo descartável (703/703, 1087/1087, 2618/2618; 148 `+` e 13 `-`); 16 mutantes mortos; 9 decisões para o `@po`; 9 divergências com o plano. |
