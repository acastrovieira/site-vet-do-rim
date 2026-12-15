# REL-FIX-092 — Guardrails de workflow: a continuação de valor em `- project:` e `shell:` reprova, e a chave em outra grafia depois de separador de linha no meio da linha física também (só teste)

**Status:** Done
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-14
**Base da medição:** worktree `wt-b123`, branch `local/b123`, base `5d7b0cc` (`origin/main`, com a `REL-FIX-086` mesclada). Node v22.23.5; `web/node_modules` do repositório principal por link só em cópias `git archive` fora da árvore (nenhum link na árvore). Medido na base pelo `@sm` e refeito pelo `@po`: `ci-workflows.test.ts` isolado **624/624**; pasta `web/tests/unit/guardrails/*.test.ts` **1008/1008**; `npm test` do `web/` **2539/2539** com "Piso de cobertura: OK." (a raiz só delega: `package.json:11-13`); `npm run lint` e `npm run typecheck` do `web/` com saída 0 (medidos pelo `@sm`). **Texto final desta story** (protótipo do `@po` = o do `@sm` mais os ajustes da validação), medido pelo `@po` em cópia: arquivo **708/708**, pasta **1092/1092**, `npm test` **2623/2623** com "Piso de cobertura: OK.", `lint` e `typecheck` com saída 0, `guardrails-sem-import.test.ts` 3/3 (**base + 84**); `git diff --numstat` do arquivo de teste contra a base: **157 linhas `+` e 14 `-`**. Onde as seções Problema, Estado, Divergências, Desenho e Decisões abertas citarem 703, 1087, 2618, 79 testes, 148/13, 13 linhas `-` ou M1 a M16 com outras contagens, é o protótipo do `@sm` (histórico); valem as seções "Texto do código", "Critérios de Aceitação", "Mutantes" e "Textos exatos e regra de parada do gate". Totais no `main`: ver esta última.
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

_Nota do `@po`: os números desta seção são do protótipo do `@sm`; a decisão final (A nas duas partes, mais a busca da chave por pedaço da linha na continuação) está em "Validação do `@po`"._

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

O texto abaixo é o do **protótipo do `@po`** (o do `@sm` mais os ajustes da validação: a chave depois de separador no meio da linha abre a janela da continuação, 4 fontes B e 1 controle novos, os nomes de teste com o AC certo e 3 frases de comentário reescritas; ver "Validação do `@po`"). Rodado em cópia `git archive` de `5d7b0cc`: arquivo **708/708**, pasta **1092/1092**, `npm test` do `web/` **2623/2623** com "Piso de cobertura: OK.", `lint` e `typecheck` com saída 0. **Parte 1:** as linhas existentes que mudam e o parágrafo novo do item (x) (saída de `git diff -U0` do arquivo da base contra o protótipo, sem o bloco do fim; **14 linhas `-`**, todas código ou comentário, nenhuma dentro de teste ou asserção). **Parte 2:** o bloco novo, acrescentado ao **fim** do arquivo, depois da linha `})` que fecha o último teste da `REL-FIX-086` e de **uma linha em branco**. Os dois blocos foram gerados por script a partir do arquivo que rodou.

### Parte 1 — linhas existentes que mudam (antes `-`, depois `+`)

```diff
@@ -776 +776 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     linha (`shell:` do G5 e do `defaults.run`, `- project:` do G4; pendência B-123); linha cujo recuo começa por
+//     linha (além de `persist-credentials:`, `node-version:`, `- project:` e `shell:`); linha cujo recuo começa por
@@ -801,3 +801,3 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:`, mas que, antes do `#` de um `shell:` (por
-//     passo ou em `defaults.run`), CR, U+2028 e U+2029 ainda passam e o `yaml` 2.9.0 lê o valor com eles (pendência
-//     B-123); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
+//     REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:` e, desde a REL-FIX-092, também na de
+//     `- project:` e de `shell:` (inclusive antes do `#` de um `shell:` por passo ou em `defaults.run`, onde o `yaml`
+//     2.9.0 lê o valor com eles); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
@@ -822,0 +823,14 @@ for (const [id, build] of RASTRO_CONTROLS) {
+//     REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086): o teste REL-FIX-079 (AC4) reprova também a
+//     continuação de `- project:` (G4) e de `shell:` (G5 por passo e `defaults.run.shell`), com a mesma janela e a mesma
+//     regra de recuo; o recuo da chave de `- project:` é o da letra depois do `- `, e a chave pode vir entre aspas e com
+//     espaço antes dos dois-pontos. Antes do `#` de `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves.
+//     A chave abre a janela também quando começa um pedaço da linha física depois de CR, U+0085, U+2028 ou U+2029
+//     (`- name: Shell extra`, U+2028 e `shell: bash` na mesma linha e `-e {0}` embaixo: o G5 lê `bash` e o PyYAML 6.0.3
+//     lê `bash -e {0}`); a janela segue contada por LF e a linha reprova pelo separador.
+//     `caseKeyProblems` (REL-FIX-086 (AC7)) lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029 (a
+//     linha acusada é a física, contada por LF): a chave em outra grafia depois de um desses separadores no meio da
+//     linha reprova. NÃO é lido: a chave em fluxo (`{ shell: sh }`) e as outras chaves que os guardrails leem só na
+//     linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144). Falso positivo
+//     aceito (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por `shell:`, `project:` ou
+//     `- project:` e seja seguida de linha mais recuada. Como o runner do GitHub Actions lê a continuação e
+//     o separador NÃO foi conferido, e a regra reprova a forma de qualquer modo.
@@ -877 +891 @@ function nodeVersionFloor() {
-// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; pendência B-123).
+// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; o teste REL-FIX-079 (AC4) os reprova na linha de bloco desde a REL-FIX-092).
@@ -2479 +2493,2 @@ test('REL-FIX-075 (AC3): a falha lista arquivo, linha, texto aparado e conserto,
-// (por LF): janela = a linha cuja chave é `persist-credentials:` ou `node-version:` (qualquer recuo) e as seguintes até a
+// (por LF) para a janela: janela = a linha cuja chave é `persist-credentials:`, `node-version:`, `project:` ou `shell:` (qualquer
+// recuo, no começo da linha ou, desde a REL-FIX-092, no começo de um pedaço dela depois de CR, U+0085, U+2028 ou U+2029) e as seguintes até a
@@ -2485 +2500 @@ type ContinuationProblem = { file: string, line: number, key: string, text: stri
-const CONTINUATION_KEY = /^(persist-credentials|node-version):/
+const CONTINUATION_KEY = /^(- +)?(["']?)(persist-credentials|node-version|project|shell)\2[ \t]*:/
@@ -2489 +2504 @@ const CONTINUATION_SKIP = /^[ \t]*(?:#.*)?$/
-// os reprova na janela de `persist-credentials:` e `node-version:`; no `shell:`, pendência B-123) e menos U+FEFF (R4 da
+// os reprova na janela de `persist-credentials:`, `node-version:`, `- project:` e `shell:`) e menos U+FEFF (R4 da
@@ -2500,2 +2515,4 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    const key = CONTINUATION_KEY.exec(text.slice(continuationIndent(text)))?.[1]
-    if (key === undefined) return []
+    const match = text.split(DUP_KEY_BREAK).map((piece) => CONTINUATION_KEY.exec(piece.slice(continuationIndent(piece)))).find((found) => found !== null)
+    if (!match) return []
+    const key = match[3]
+    const keyIndent = continuationIndent(text) + (match[1]?.length ?? 0)
@@ -2504 +2521 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    if (broken < 0 && (end < 0 || continuationIndent(lines[end]) <= continuationIndent(text))) return []
+    if (broken < 0 && (end < 0 || continuationIndent(lines[end]) <= keyIndent)) return []
@@ -2512 +2529 @@ const CONTINUATION_FIX = 'continuação de valor em chave que um guardrail de te
-  + 'G2 lê "persist-credentials: false" e G3 lê "node-version"; uma linha de baixo mais recuada junta-se ao valor '
+  + 'G2 lê "persist-credentials: false", G3 lê "node-version", G4 lê "- project: <nome>" e G5 e o defaults.run leem "shell:"; uma linha de baixo mais recuada junta-se ao valor '
@@ -2670 +2687 @@ function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
-  return source.split('\n').flatMap((text, index) => {
+  return source.split('\n').flatMap((physical, index) => physical.split(DUP_KEY_BREAK).flatMap((text) => {
@@ -2674 +2691 @@ function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
-  })
+  }))
```

### Parte 2 — bloco novo no fim do arquivo

```ts
// REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086). (1) A continuação de valor da REL-FIX-079 passa a valer
// também para `- project:` (G4, matriz de `e2e-cross-browser`) e `shell:` (G5 por passo e `defaults.run.shell`): a
// chave abre a janela de `continuationProblems` como `persist-credentials:` e `node-version:` (também depois de
// separador no meio da linha física), e o recuo da chave de `- project:` é o da letra depois do `- `. (2) `caseKeyProblems` lê cada pedaço da linha física dividida em CR, U+0085,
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
  // A chave depois de separador no meio da linha física (o G5 lê o `shell:` ali; ataque do @po).
  ...SEPARATORS_092.map(([name, char]): Source092 => ({ id: `shell-depois-de-${name}-no-meio-da-linha`, group: 'B', detector: 'continuation', key: 'shell', lines: [`      - name: Shell extra${char}${P8}shell: bash`, `${P10}-e {0}`] })),
  { id: 'separador-sem-chave-shell', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', `${P8}timeout-minutes: 5\u{2028}${P8}shell-extra: bash`, `${P10}x`] },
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
  const ac = detector === 'case' ? 5 : group === 'B' ? 1 : group === 'C' ? 2 : 3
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
test('REL-FIX-092 (AC6): o texto acusado da chave em outra grafia é aparado dos dois lados e "? " com espaço só também é lido', () => {
  assert.deepEqual(caseKeyProblems('ci.yml', '          PERSIST-CREDENTIALS: true   ').map(({ text }) => text), ['PERSIST-CREDENTIALS: true'])
  assert.deepEqual(caseKeyProblems('ci.yml', '          ? NODE-VERSION').map(({ line, key }) => [line, key]), [[1, 'NODE-VERSION']])
  assert.deepEqual(caseKeyProblems('ci.yml', '          ?\tNODE-VERSION').map(({ line, key }) => [line, key]), [[1, 'NODE-VERSION']])
})
```

### Cada frase do comentário novo e o que a sustenta

| Frase (no parágrafo novo do item (x), no bloco e nas linhas trocadas) | O que a sustenta (medido pelo `@po` no protótipo final, salvo indicação) |
|---|---|
| o teste `REL-FIX-079 (AC4)` reprova também a continuação de `- project:` e `shell:` (G5 por passo e `defaults.run.shell`) | 49 fontes B de continuação (AC1); as 10 formas reais de `shell:` e `- project:` da tabela "Formas reais" na posição real do `ci.yml` (129 vermelhos cada, o `REL-FIX-079 (AC4)` real entre eles); 0 achado nos 7 workflows (708/708) |
| "o recuo da chave de `- project:` é o da letra depois do `- `" | controle `irma-project` (`browser: chromium` na coluna 12) passa; M3 deixa 129 vermelhos, o `REL-FIX-079 (AC4)` real entre eles |
| "a chave pode vir entre aspas e com espaço antes dos dois-pontos" | fontes `shell-chave-entre-aspas`, `project-entre-aspas` e `shell-espaco-antes-dos-dois-pontos`; M5 (2) e M6 (1) mortos |
| "Antes do `#` de `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves" | fontes `*-antes-do-comentario-shell-*` (e U+0085); 6 formas reais (`defaults.run` e passo, 3 separadores): 129 vermelhos cada |
| "A chave abre a janela também quando começa um pedaço da linha física depois de CR, U+0085, U+2028 ou U+2029 (`- name: Shell extra`, U+2028 e `shell: bash` na mesma linha e `-e {0}` embaixo: o G5 lê `bash` e o PyYAML 6.0.3 lê `bash -e {0}`); a janela segue contada por LF e a linha reprova pelo separador" | ataque A2 do `@po` (passo no fim de `e2e-public`, 4 separadores): base 624/624, protótipo do `@sm` 703/703, final 579/708; PyYAML e libyaml leem `bash -e {0}`, o `yaml` 2.9.0 dá 1 erro e não lê o `shell`; com `shell: sh` no mesmo lugar o G5 da base reprova (623/624), logo o G5 lê o valor ali; fontes `shell-depois-de-*-no-meio-da-linha`; M17 a M21 mortos |
| `caseKeyProblems` lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029; a linha acusada é a física | fontes `nv-*-no-meio-da-linha`, `nv-CR-s-longo`, `pc-*-no-meio`, `nv-dois-separadores`; 7 formas reais da B-140 (35 vermelhos cada, o `REL-FIX-086 (AC7)` real entre eles); M8, M9, M10, M10b e M16 mortos |
| "NÃO é lido: a chave em fluxo (`{ shell: sh }`) e as outras chaves que os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144)" | por construção (a expressão exige a chave no começo da linha ou do pedaço); controle `project-em-fluxo`; `options:` com `x` embaixo: 624/624, 703/703 e 708/708 (A10); as formas em fluxo medidas (F1, F1b, F2) já reprovam pelo `REL-FIX-073 (AC1)` na base (575/624); B-144 |
| "Falso positivo aceito: linha de corpo de `run: |` que comece por `shell:`, `project:` ou `- project:` e seja seguida de linha mais recuada" | fonte FP `corpo-de-run-shell`; a expressão aceita `- +` antes da chave (por construção) |
| "Como o runner do GitHub Actions lê a continuação e o separador NÃO foi conferido" | registrado em "Não conferido" |
| a mensagem de `CONTINUATION_FIX` diz que G4 lê `- project: <nome>` e G5 e o `defaults.run` leem `shell:` | leitura do código (`:363`, `:886`, `:974` da base); teste de mensagem (AC4); M15 morto |
| item (x): "a REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:` e, desde a REL-FIX-092, também na de `- project:` e de `shell:` (inclusive antes do `#` de um `shell:` por passo ou em `defaults.run`, onde o `yaml` 2.9.0 lê o valor com eles)" | fontes `*-antes-do-comentario-*`; medição do `@sm` (tabela (1)) |
| comentário da `shellValue`: "o teste REL-FIX-079 (AC4) os reprova na linha de bloco desde a REL-FIX-092" | as mesmas fontes; "na linha de bloco" porque o item em fluxo não é lido pela regra (as formas em fluxo medidas reprovam por outro teste, F1 e F1b) |
| comentário da janela: "(por LF) para a janela: janela = a linha cuja chave é ... (qualquer recuo, no começo da linha ou, desde a REL-FIX-092, no começo de um pedaço dela depois de CR, U+0085, U+2028 ou U+2029)" | código: `text.split(DUP_KEY_BREAK)` só para achar a chave; `lines` segue `source.split('\n')`; M17 a M21 |

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape `\u{…}`. O texto de cada teste, fonte, comentário e mensagem é o da seção "Texto do código" (letra a letra); a lista dos 84 nomes está em "Textos exatos e regra de parada do gate".

1. **AC1 (burlas de continuação; B-123).** As **49** fontes B de continuação reprovam: `workflowContinuationProblems` acusa **ao menos uma linha dentro da fonte** e **nenhuma fora dela**, no arquivo da fonte, com `key` igual a `project` ou `shell`. São 13 variantes (`simples`, `branco`, `comentario-no-meio`, `comentario-de-fim`, `tabulacao`, e CR, U+0085, U+2028 e U+2029 antes do comentário e com a continuação) para cada uma das três chaves (`shell-passo`, `shell-defaults`, `project`), mais `shell-chave-entre-aspas`, `shell-espaco-antes-dos-dois-pontos`, `shell-abre-o-passo`, `project-varios-espacos-depois-do-hifen`, `project-entre-aspas`, `staging-shell` (arquivo `staging.yml`) e as 4 do ataque do `@po`, `shell-depois-de-CR-no-meio-da-linha`, `shell-depois-de-U+0085-no-meio-da-linha`, `shell-depois-de-U+2028-no-meio-da-linha` e `shell-depois-de-U+2029-no-meio-da-linha`. Nomes com `(AC1)`. Fica vermelho com M1 a M6 e M17 a M21.
2. **AC2 (controles de continuação).** Os **19** controles passam (`[]`): `irma`, `comentario-recuado-e-irma`, `branco-e-irma`, `fim-do-arquivo` e `comentario-de-fim-e-irma` para as três chaves, mais `chave-parecida-shell`, `chave-em-comentario-shell`, `project-em-fluxo` e `separador-sem-chave-shell`. Nomes com `(AC2)`. Fica vermelho com M3 e M7.
3. **AC3 (falso positivo aceito e fixado).** `corpo-de-run-shell` reprova (a regra é de texto; o limite é declarado no comentário); nenhum aparece em workflow de hoje. Nome com `(AC3)`.
4. **AC4 (mensagens).** Dois testes: (a) a falha de `assertNoContinuations` para `shell` e `project` lista `.github/workflows/ci.yml:<linha>: <texto aparado> (continuação de "<chave>")` seguida de `\n`, na ordem, **antes** do conserto (`Conserto: apague`), uma vez só, e contém a frase de G4 e G5; o separador na linha de `- project:` sai como `<U+2028>`; (b) a falha de `assertNoCaseKeys` para a chave depois de CR mostra a linha física e o pedaço (`NODE-VERSION: '18.0.0'`). Fica vermelho com M15 e M16.
5. **AC5 (B-140: chave em outra grafia depois de separador).** As 9 fontes B de caixa reprovam, com `key` igual à grafia escrita e a linha dentro da fonte: `nv-CR-no-meio-da-linha`, `nv-U+0085-no-meio-da-linha`, `nv-U+2028-no-meio-da-linha`, `nv-U+2029-no-meio-da-linha`, `nv-CR-s-longo` (`node-ver`, U+017F, `ion`), `pc-CR-MAIUSCULA-no-meio`, `pc-U+2028-Capitalizada-no-meio`, `nv-dois-separadores` e `nv-chave-explicita-com-TAB-depois-do-?`. Os 3 controles passam (`nv-separador-e-minuscula`, `separador-sem-chave`, `CRLF-no-fim-da-linha`). Nomes com `(AC5)` (as 12). Fica vermelho com M8, M9, M10, M10b, M12, M13 e M16.
6. **AC6 (TEST-RF86-02: QB1 e QB3).** O texto acusado da chave em outra grafia é aparado dos dois lados (`PERSIST-CREDENTIALS: true` com três espaços no fim sai sem eles) e `? NODE-VERSION` e `?`, TAB e `NODE-VERSION` são lidos. Nome com `(AC6)`. Fica vermelho com M11, M12 e M13.
7. **AC7 (os 7 workflows reais).** Os testes de hoje `REL-FIX-079 (AC4)` e `REL-FIX-086 (AC7)` (caixa) ficam verdes **sem editar workflow** (0 achado, medido: 708/708). O teste real `REL-FIX-079 (AC4)` fica vermelho com M3 e M7 (medido: 129 e 131 vermelhos, ele entre os primeiros) e com cada uma das 10 formas reais de `shell:` e `- project:` e as 4 do ataque A2; o `REL-FIX-086 (AC7)` real fica vermelho com as 7 formas reais da B-140.
8. **AC8 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; o pacote `yaml` e o PyYAML **não** entram (só nas sondas); `guardrails-sem-import.test.ts` verde sem edição (3/3, medido).
9. **AC9 (nada removido, pulado nem afrouxado).** `git diff -U0` do arquivo contra `5d7b0cc`: **14 linhas `-`** (as da Parte 1, contadas no diff: 4 de comentário no item (x), 1 no comentário da `shellValue`, 1 no comentário da janela, 1 no comentário de `YAML_NOT_SPACE`, 1 em `CONTINUATION_KEY`, 3 em `continuationProblems` (2 da chave e 1 da condição de recuo), 1 em `CONTINUATION_FIX` e 2 em `caseKeyProblems`), todas código ou comentário, **nenhuma dentro de um teste ou asserção**; medido: **157 `+` e 14 `-`**. Nenhum `skip`, `todo` nem `only`; os 624 nomes de teste de hoje seguem (0 faltando, medido), sem repetição (708 nomes, 708 distintos); as contagens só crescem: arquivo **624 → 708**, pasta **1008 → 1092**, `npm test` **2539 → 2623** (**base + 84**).
10. **AC10 (escopo e higiene).** `git diff --stat` contra a base mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste. **Nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria: Cf, Zs fora o U+0020, Zl, Zp e CR; os escapes ficam como escape; o protótipo final e esta story dão 0, medido).
11. **AC11 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base do `main` no momento + 84 (2623/2623 sobre `5d7b0cc`). No CI do PR, o total do "Quality Gates" é o da base do `main` mais 84 e "Piso de cobertura: OK.".
12. **AC12 (iteração 2; SEC-RF92-01: chave explícita).** Ver "Iteração 2" em "Textos exatos e regra de parada do gate": 14 fontes B, 1 falso positivo e 3 controles do detector `explicitKeyProblems`, e o teste real `REL-FIX-092 (AC12)` verde nos 7 workflows. Na iteração 2 as contagens do AC1, AC2, AC3, AC9 e AC11 são as daquela subseção (737, 2652, base + 113, 254/15).
13. **AC13 (iteração 2: mensagens).** A falha da chave explícita lista arquivo, linha física e texto (`<U+2028>` no lugar do separador) antes do conserto, uma vez; a do TAB no recuo mostra a linha da chave e a frase do TAB.

## Mutantes que `@dev` e `@qa` devem matar (medidos no protótipo final, arquivo isolado, um por vez)

| Mutante | Troca (trecho único, contagem 1 conferida por script) | Vermelhos (de 708) |
|---|---|---|
| **M1** | tira `project` de `CONTINUATION_KEY` | 16 |
| **M2** | tira `shell` de `CONTINUATION_KEY` | 36 |
| **M3** | o recuo da chave deixa de somar o do `- ` (`keyIndent = continuationIndent(text)`) | 129 |
| **M4** | `(- +)?` vira `(- )?` | 1 |
| **M5** | o grupo das aspas vira vazio | 2 |
| **M6** | `[ \t]*:` vira `:` | 1 |
| **M7** | `<= keyIndent` vira `< keyIndent` | 131 |
| **M8** | `caseKeyProblems` não divide a linha física (`[physical]`) | 9 |
| **M9** | `caseKeyProblems` divide só em CR | 5 |
| **M10** | `caseKeyProblems` divide só em CR e U+2028 | 3 |
| **M10b** | `caseKeyProblems` divide em CR, U+2028 e U+2029 (sem U+0085; "não rodado" no Draft) | 1 |
| **M11** | `trim()` do texto de `caseKeyProblems` vira `trimStart()` (QB3) | 1 |
| **M12** | `\?[ \t]+` vira `\?[ ]+` (QB1) | 2 |
| **M13** | `\?[ \t]+` vira `\? ` | 2 |
| **M14** | a chave acusada é o grupo das aspas (`match[2]`) | 54 |
| **M15** | a mensagem perde a frase de G4 e G5 | 1 |
| **M16** | a linha acusada de `caseKeyProblems` soma 2 em vez de 1 | 20 |
| **M17** | a chave não é procurada nos pedaços (`[text].map(...)`) | 4 |
| **M18** | os pedaços só por CR (`text.split('\r')`) | 3 |
| **M19** | os pedaços sem U+0085 (`/[\r\u2028\u2029]/`) | 1 |
| **M20** | só o primeiro pedaço (`.slice(0, 1)`) | 4 |
| **M21** | o recuo do pedaço é o da linha (`piece.slice(continuationIndent(text))`) | 4 |

Os 22 morrem (22/22). Script: `mut.py` do `@po` (troca de texto com `assert count == 1`, arquivo restaurado depois).

**Vermelho antes do verde (medido):** com o arquivo de `5d7b0cc` e só o bloco da Parte 2 (detectores de hoje), **60 de 708** ficam vermelhos: as 49 fontes B de continuação, o falso positivo fixado `corpo-de-run-shell`, 8 das 9 fontes B de caixa e os 2 testes de mensagem (49 + 1 + 8 + 2). Passam sem o conserto: `nv-chave-explicita-com-TAB-depois-do-?` (só mata M12 e M13), os 19 controles de continuação, os 3 de caixa e o teste de QB1 e QB3.

**Formas reais (posição real no `ci.yml` da cópia), refeitas pelo `@po` no protótipo final:** as 17 formas do `@sm` (`- project:` + `x`, simples e com TAB; `defaults.run.shell` e passo `shell` + `-e {0}`; `shell: bash` + CR, U+2028 ou U+2029 + `# c` em `defaults.run` e passo; `NODE-VERSION` depois de CR, U+0085, U+2028 ou U+2029; `node-ver`, U+017F, `ion` depois de CR; `PERSIST-CREDENTIALS` depois de CR e `Persist-Credentials` depois de U+2028, no `checkout`) reprovam: 129 vermelhos nas 10 de `shell:` e `- project:` (o `REL-FIX-079 (AC4)` real entre eles) e 35 nas 7 da B-140 (o `REL-FIX-086 (AC7)` real entre eles). As 4 formas A2 (passo no fim de `e2e-public` com `- name: Shell extra`, separador e `shell: bash` na mesma linha e `-e {0}` embaixo): base 624/624, protótipo do `@sm` 703/703, final 579/708.

## Tarefas (ordem TDD)

- [x] **T1.** Medir a base de novo (arquivo, pasta, `npm test`, `lint`, `typecheck`); registrar os totais reais; o esperado é "base + 84" em cada um (arquivo e pasta só mudam por esta story se nenhuma outra tiver mexido neles). (medido pelo `@dev` em `wt-b123`, `5d7b0cc`: arquivo 624/624, pasta 1008/1008, `npm test` da raiz 2539/2539 com "Piso de cobertura: OK.", `lint` e `typecheck` da raiz com saída 0)
- [x] **T2.** Acrescentar o bloco da Parte 2 ao fim do arquivo (depois de uma linha em branco) **sem** a Parte 1 e rodar: 60 de 708 vermelhos sobre `5d7b0cc` (vermelho antes do verde; se a base do arquivo mudou, os 60 vermelhos devem ser os mesmos nomes). (medido: 60 de 708 vermelhos, 49 AC1 + 1 AC3 + 8 AC5 + 2 AC4, nenhum fora da REL-FIX-092; `nv-chave-explicita-com-TAB-depois-do-?` verde)
- [x] **T3.** Aplicar a Parte 1 (14 linhas `-`, as `+`, o parágrafo do item (x)); rodar: arquivo base + 84, pasta base + 84. (medido: arquivo 708/708, pasta 1092/1092)
- [x] **T4.** Conferir `git diff -U0`: 14 `-` só da Parte 1, 157 `+`; o texto igual, letra a letra, ao da story (diff do bloco da story contra o arquivo); nenhum nome de teste repetido; os 84 nomes iguais aos da lista em "Textos exatos"; 0 caractere invisível literal. (medido: `numstat` 157/14; as 14 `-` e as 157 `+` iguais, linha a linha, às da Parte 1 e da Parte 2; 708 nomes, 708 distintos, 0 dos 624 faltando; os 84 novos iguais à lista, na ordem; 0 `skip`/`todo`/`only`; 0 invisível literal no arquivo e na story; arquivo idêntico, byte a byte, ao protótipo do `@po`)
- [x] **T5.** Refazer os 22 mutantes e as 21 formas reais (17 do `@sm` e 4 do ataque A2) em cópia (`@qa` refaz). (`@dev`: 22 de 22 mutantes mortos em cópia, contagens iguais à tabela; as 21 formas reais na posição do `ci.yml` **não** foram refeitas pelo `@dev`, ficam com o `@qa`)
- [x] **T6.** `npm run lint`, `npm run typecheck` e `npm test` da raiz; "Piso de cobertura: OK." (medido: `lint` 0, `typecheck` 0, `npm test` 2623/2623 com "Piso de cobertura: OK.", `check:migrations` PASS)
- [x] **T7.** Dev Agent Record e File List.

## Riscos

- **Falso positivo futuro:** corpo de `run: |` que abra com `shell:` ou `project:` seguido de linha mais recuada reprova (fixado). Conserto: reescrever a linha.
- **Mensagem sem dono da chave nova:** a mensagem de `CONTINUATION_FIX` agora cita G4 e G5; se outro guardrail ganhar chave, a frase precisa mudar de novo (D3).
- **Largura:** `[ \t]*:` e aspas aceitos também em `persist-credentials` e `node-version`; só deixa a regra mais estrita (0 achado nos 7).
- **Separador na linha da chave (ajuste do `@po`):** `shell:` ou `- project:` no começo de um pedaço da linha física depois de CR, U+0085, U+2028 ou U+2029 abre a janela; a linha reprova pelo separador mesmo sem continuação (0 nos 7 workflows de hoje).
- **Divisão por separador em `caseKeyProblems`:** arquivo CRLF produz um pedaço vazio por linha (sem efeito); a linha acusada é a física por LF.
- **Mesmo arquivo de outra story:** qualquer story que edite `ci-workflows.test.ts` antes desta obriga rebase e nova medição da base.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml`, em `web/src`, em `supabase/` e em `.aiox-core/`.
- **Ler** o valor, ou saber o que o runner faz com o texto (a regra reprova a forma).
- Outras chaves que os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:` etc.): medido só `options:` (passa hoje com `x` embaixo, e no texto final); linha nova do plano **B-144**, não esta story (D6).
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

**Não conferido (registro do `@po`):**

- `lint`, `typecheck` e `npm test` da **raiz** do repositório (rodei os três no `web/` da cópia; a raiz só delega), `check:predeploy`, `check:migrations`, CI do PR, CodeRabbit e o `checklist-runner` por ferramenta (o checklist foi aplicado por leitura).
- O total do `main` depois da B-129, da B-130 e da B-124: 2541 é aviso do orquestrador e 2550/2634 são conta; não medi o `main` nem as outras stories.
- O ataque A8 (`? NODE-VERSION` entre CRs) não foi refeito no texto final (o `caseKeyProblems` final é o do `@sm`, em que ele reprova); a regra larga W e as chaves `image:`, `uses:` e `working-directory:` não foram prototipadas nem medidas (B-144); forma em fluxo que passe não foi procurada além das medidas.
- Como o runner do GitHub Actions lê as formas A2 (nenhuma execução no Actions); outras versões dos leitores.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção. Sem PII: as amostras são sintéticas (`x`, `c`, `a`, `b`, `bash`, `-e {0}`, `chromium-tablet-smoke`, `18.0.0`, `22.18.0`); `chromium-tablet-smoke` e os outros nomes de projeto são os de `ci.yml`. Nenhum dado clínico. O repositório é público: nenhuma credencial nem caminho de sistema na story. Invariante 7 (sem PII em logs): as mensagens do guardrail mostram só trechos de workflow.

## File List (prevista)

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Parte 1: 14 linhas trocadas (`CONTINUATION_KEY`, `continuationProblems`, `CONTINUATION_FIX`, `caseKeyProblems` e 7 linhas de comentário) e parágrafo novo no item (x); Parte 2: bloco do fim (`SOURCES_092`, laço das fontes, 3 testes soltos); 157 `+` e 14 `-`. |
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

## Textos exatos e regra de parada do gate

Fixado pelo `@po` na validação (lição da `B-122`). O `@dev` escreve **só** o texto abaixo; qualquer letra diferente é desvio e volta pela regra de parada.

**1. Comentários e código.** O texto exato é o dos dois blocos da seção "Texto do código": a Parte 1 (as 14 linhas `-` e as 31 `+` do `git diff -U0`, com o parágrafo novo do item (x)) e a Parte 2 (125 linhas, depois de uma linha em branco no fim do arquivo). Frases de comentário que o `@dev` escreve, todas nesses blocos: as linhas `+` do item (x) (`:776`, `:801-803` e o parágrafo `REL-FIX-092` de 14 linhas depois de `:822` da base), a linha da `shellValue` (`:877` da base), as duas da janela (`:2479` da base), a de `YAML_NOT_SPACE` (`:2489` da base), o cabeçalho de 5 linhas da Parte 2 e as duas linhas de comentário dentro de `SOURCES_092` (`// B-140: ...` e `// A chave depois de separador ...`). Nenhuma outra linha de comentário muda.

**2. Nomes de teste (84, exatos, na ordem em que rodam).** Os 81 do laço (49 + 19 + 1 + 12) saem do molde `` `REL-FIX-092 (AC${ac}): ${detector} ${id} (${rótulo}, ${file}) ${passa|reprova}` `` com `ac` = 5 para `detector === 'case'`, senão 1 (B), 2 (C) ou 3 (FP); mais 3 testes soltos. Lista medida (saída TAP do protótipo final):

```text
REL-FIX-092 (AC1): continuation simples-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation branco-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation comentario-no-meio-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation comentario-de-fim-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation tabulacao-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation CR-antes-do-comentario-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+0085-antes-do-comentario-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2028-antes-do-comentario-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2029-antes-do-comentario-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation CR-com-continuacao-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+0085-com-continuacao-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2028-com-continuacao-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2029-com-continuacao-shell-passo (burla, ci.yml) reprova
REL-FIX-092 (AC2): continuation irma-shell-passo (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation comentario-recuado-e-irma-shell-passo (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation branco-e-irma-shell-passo (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation fim-do-arquivo-shell-passo (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation comentario-de-fim-e-irma-shell-passo (controle, ci.yml) passa
REL-FIX-092 (AC1): continuation simples-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation branco-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation comentario-no-meio-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation comentario-de-fim-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation tabulacao-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation CR-antes-do-comentario-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+0085-antes-do-comentario-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2028-antes-do-comentario-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2029-antes-do-comentario-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation CR-com-continuacao-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+0085-com-continuacao-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2028-com-continuacao-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2029-com-continuacao-shell-defaults (burla, ci.yml) reprova
REL-FIX-092 (AC2): continuation irma-shell-defaults (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation comentario-recuado-e-irma-shell-defaults (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation branco-e-irma-shell-defaults (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation fim-do-arquivo-shell-defaults (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation comentario-de-fim-e-irma-shell-defaults (controle, ci.yml) passa
REL-FIX-092 (AC1): continuation simples-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation branco-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation comentario-no-meio-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation comentario-de-fim-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation tabulacao-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation CR-antes-do-comentario-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+0085-antes-do-comentario-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2028-antes-do-comentario-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2029-antes-do-comentario-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation CR-com-continuacao-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+0085-com-continuacao-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2028-com-continuacao-project (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation U+2029-com-continuacao-project (burla, ci.yml) reprova
REL-FIX-092 (AC2): continuation irma-project (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation comentario-recuado-e-irma-project (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation branco-e-irma-project (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation fim-do-arquivo-project (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation comentario-de-fim-e-irma-project (controle, ci.yml) passa
REL-FIX-092 (AC1): continuation shell-chave-entre-aspas (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-espaco-antes-dos-dois-pontos (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-abre-o-passo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation project-varios-espacos-depois-do-hifen (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation project-entre-aspas (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation staging-shell (burla, staging.yml) reprova
REL-FIX-092 (AC2): continuation chave-parecida-shell (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation chave-em-comentario-shell (controle, ci.yml) passa
REL-FIX-092 (AC3): continuation corpo-de-run-shell (falso positivo fixado, ci.yml) reprova
REL-FIX-092 (AC2): continuation project-em-fluxo (controle, ci.yml) passa
REL-FIX-092 (AC1): continuation shell-depois-de-CR-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-depois-de-U+0085-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-depois-de-U+2028-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-depois-de-U+2029-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC2): continuation separador-sem-chave-shell (controle, ci.yml) passa
REL-FIX-092 (AC5): case nv-CR-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-U+0085-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-U+2028-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-U+2029-no-meio-da-linha (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-CR-s-longo (burla, ci.yml) reprova
REL-FIX-092 (AC5): case pc-CR-MAIUSCULA-no-meio (burla, ci.yml) reprova
REL-FIX-092 (AC5): case pc-U+2028-Capitalizada-no-meio (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-dois-separadores (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-chave-explicita-com-TAB-depois-do-? (burla, ci.yml) reprova
REL-FIX-092 (AC5): case nv-separador-e-minuscula (controle, ci.yml) passa
REL-FIX-092 (AC5): case separador-sem-chave (controle, ci.yml) passa
REL-FIX-092 (AC5): case CRLF-no-fim-da-linha (controle, ci.yml) passa
REL-FIX-092 (AC4): a falha da continuação de shell e de project lista arquivo, linha física, texto e a chave, e o conserto uma vez
REL-FIX-092 (AC4): a falha da chave em outra grafia depois de separador mostra a linha física e o pedaço da chave
REL-FIX-092 (AC6): o texto acusado da chave em outra grafia é aparado dos dois lados e "? " com espaço só também é lido
```

**3. Mensagens.** As de asserção estão na Parte 2, letra a letra: `${id}: controle reprovado`, `${id}: nenhuma linha acusada`, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`, `${id}: chave acusada`, `esperava AssertionError, veio ${String(error)}`, `mensagem sem a primeira linha: ${message}`, `mensagem sem a segunda linha: ${message}`, `linhas fora de ordem ou conserto antes delas: ${message}`, `mensagem sem a frase de G4 e G5: ${message}`, `conserto repetido: ${message}` e `mensagem sem a linha física e o pedaço: ${error.message}`. A mensagem do guardrail que muda é uma linha de `CONTINUATION_FIX` (Parte 1): `  + 'G2 lê "persist-credentials: false", G3 lê "node-version", G4 lê "- project: <nome>" e G5 e o defaults.run leem "shell:"; uma linha de baixo mais recuada junta-se ao valor '`. `CASE_KEY_FIX` não muda (D7).

**4. Limites declarados na própria frase.** "NÃO é lido: a chave em fluxo (`{ shell: sh }`) e as outras chaves que os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144)"; "Falso positivo aceito ..."; "Como o runner do GitHub Actions lê a continuação e o separador NÃO foi conferido". Cada frase está amarrada a uma medição na tabela "Cada frase do comentário novo e o que a sustenta".

**5. Totais esperados.**

| Onde | Isolado sobre `5d7b0cc` (medido) | Regra |
|---|---|---|
| `ci-workflows.test.ts` | 624 → **708** | arquivo na base do `main` no momento + 84 |
| `web/tests/unit/guardrails/*.test.ts` | 1008 → **1092** | pasta na base do `main` no momento + 84 |
| `npm test` (raiz delega ao `web/`) | 2539 → **2623** | **base do `main` no momento + 84** |
| `git diff --numstat` do arquivo de teste | **157 `+` e 14 `-`** (a saída é `157`, TAB, `14`, TAB e o caminho) | contra a versão do arquivo em que a story for aplicada, desde que nenhuma das linhas da Parte 1 tenha mudado nela |

Conta, não execução: o `main` hoje tem 2541 (aviso do orquestrador, B-129 em outro arquivo); se a B-130 (+4) e a B-124 (+5) entrarem antes (pelas linhas do plano, mexem em `erros-nos-componentes.test.ts` e `support-componente-react-simulado.test.ts`, não neste arquivo), a base será 2550 e o esperado **2634**; a B-130 está na pasta de guardrails, então a pasta esperada passa a ser a medida no `main` + 84. O `@dev` mede a base no T1 e vale a regra, não a conta.

**6. Regra de parada do gate do `@qa`.** Volta ao `@dev` (no máximo **2 iterações**; na terceira, escala ao orquestrador), se houver qualquer um de:
- **frase falsa no `main`**: comentário, nome de teste ou mensagem que, depois do merge, diga algo que o código ou a medição não sustentam (inclusive frase que deixou de ser verdade por outra linha mudada);
- **regressão**: algum dos 624 nomes de hoje some, muda ou fica vermelho; total fora de "base + 84"; `lint`, `typecheck` ou "Piso de cobertura" vermelhos;
- **teste afrouxado**: linha `-` fora das 14 da Parte 1, `skip`, `todo`, `only`, asserção trocada por outra mais fraca, fonte B virando C, texto diferente do fixado aqui;
- **burla da mesma classe** que passe no texto entregue: continuação de valor (ou separador) numa linha de `- project:` ou `shell:` que G4, G5 ou o `defaults.run` leiam, ou chave `persist-credentials`/`node-version` em outra grafia depois de CR, U+0085, U+2028 ou U+2029 no meio da linha física, com o arquivo verde.

**Não volta ao `@dev`**: cobertura que falta **sem** frase falsa (chave fora das quatro, forma em fluxo, regra larga de separador, outra versão de leitor) vira **linha nova do plano** (B-145 em diante, a B-144 já recebe o que está listado nela).

### Iteração 2 (decisão do `@po` sobre o gate do `@qa`, 2026-12-14)

**Decisão: fechar** a SEC-RF92-01 e a SEC-RF92-02 (o `@qa` recomendou fechar), corrigir as frases da DOC-RF92-01 e matar os dois mutantes do TEST-RF92-01 com fontes. O conserto candidato do `@qa` (`?` e TAB dentro de `CONTINUATION_KEY`) **não** foi adotado. Ele só lê a chave explícita escrita na mesma linha do `?`. O conserto fixado aqui é mais simples e sem terminação:

- **(a) Chave explícita, regra larga:** a linha física (ou um pedaço dela depois de CR, U+0085, U+2028 ou U+2029) que, depois do recuo e de `- `, abre com `?` seguido de espaço, TAB ou fim reprova em **todo workflow**, com **qualquer chave**. A regra fica num detector novo, `explicitKeyProblems`, com teste real próprio `REL-FIX-092 (AC12)`.
- **(b) TAB antes da chave:** em `continuationProblems`, `CONTINUATION_KEY` lê o pedaço inteiro (recuo de espaço ou TAB e `-` seguido de espaço ou TAB). TAB nesse trecho reprova a linha da chave sem olhar a janela.

Para fechar a decisão, rodei em cópias `git archive` (base `5d7b0cc`, cabeça `f1be0af`/`671a6ca` e o candidato), sempre com `web/node_modules` por link só na cópia:

- **Arquivo e suíte:** arquivo isolado **737/737**; pasta **1121/1121**; `npm test` do `web/` **2652/2652** com "Piso de cobertura: OK."; `lint` e `typecheck` com saída 0; `guardrails-sem-import` 3/3. Os testes reais de hoje ficam verdes sem editar workflow, então há 0 falso positivo nos 7 workflows. Antes de escrever a regra conferi os workflows: 0 TAB e 0 linha com `?` explícito nos 7.
- **Nomes de teste:** os 624 da base e os 708 da cabeça seguem presentes; 737 nomes, todos distintos.
- **Regressão cabeça x candidato:** usei o corpus de 91.630 fontes do `@qa` (`qa-b123/corpus.json`). As linhas e chaves que a cabeça acusa em `continuationProblems` e `caseKeyProblems` seguem acusadas (0 perdida). O candidato acusa 22.764 fontes contra 16.100; as 6.664 a mais têm TAB na linha da chave.
- **Vermelho antes do verde:** com o texto abaixo mas o `CONTINUATION_KEY` e o `continuationProblems` da cabeça, 7 de 737 ficam vermelhos. São as 5 fontes B de TAB no recuo, o falso positivo `corpo-de-run-TAB-shell` e o teste AC13. O detector da chave explícita é novo, então não tem "antes".
- **22 mutantes**, todos mortos (tabela abaixo).

#### Ataque ao conserto fixado

As formas foram postas na posição real do `ci.yml` da cópia, com o passo novo no fim de `e2e-public` (`forms21.py` do `@qa`). Contagens do candidato, de 737.

| Forma | Base / cabeça | Candidato | Leitores |
|---|---|---|---|
| `? shell`, `: bash`, `-e {0}` (e: `? "shell"`, `- ? shell`, linha em branco, continuação na coluna 9, `? shell # k`, `?`+TAB, `: bash # c`, `: bash`+CR/U+2028/U+2029+`# c`) | 624/624 / 708/708 | **718/737** (o `REL-FIX-092 (AC12)` real entre os vermelhos, conferido em `? shell` e em TAB e `? shell`) | os três leem `bash -e {0}` sem erro na forma simples |
| TAB e `? shell` no recuo; `- - ? shell` | não medido na base | 718/737 | — |
| 8 espaços, TAB e `shell: bash`; `-`+TAB; `- `+TAB (com continuação) | 624/624 / 708/708 | **599/737** (o `REL-FIX-079 (AC4)` real entre eles) | PyYAML e libyaml recusam; `yaml` 2.9.0 lê `bash -e {0}` com erro |
| `- name: x`, U+2028, TAB e `shell: bash`, com continuação | 624/624 / 708/708 | 599/737 | — |
| `shell`, TAB e `: bash`; `'shell' : bash`; `shell:`, TAB e `bash` (com continuação) | 624/624 / 579/708 | 599/737 | — |
| `?` sozinho, `shell` embaixo; `? >-` e `shell` | 575/624 / 659/708 (`REL-FIX-073 (AC1)`) | 669/737 | os três leem `bash -e {0}`; já reprovavam |
| `? shell` em `defaults.run`; `- ? project`; TAB antes de `- project`; `? persist-credentials`; `? node-version` | já reprovam na base (`REL-FIX-002`, AC16/AC20, G2, G3) | reprovam | — |
| **`shell: bash` e continuação com TAB na coluna 0, ou 2 espaços e TAB** | 624/624 / 708/708 | **737/737 (passa)** | PyYAML recusa; `yaml` 2.9.0 acusa erro e não lê `bash -e {0}` (com TAB na coluna 0 o `yaml` perde a estrutura do job) |
| as 21 formas reais da iteração 1 (17 do `@sm` e 4 do A2) | 624/624 | 599/737 (shell, project e A2) e 702/737 (B-140) | iguais aos da iteração 1 |

A última linha que passa é a única que segue aberta: TAB no recuo da **linha de continuação**. Ela não junta o valor em nenhum dos três leitores (dois recusam e o terceiro acusa erro sem juntar), então fica como **limite declarado** na frase "NÃO é lido: TAB no recuo da linha de continuação..." e vai para a linha B-144. Não é burla da classe "o YAML lê o valor juntado".

#### Diff exato da iteração 2 contra `f1be0af` (texto letra a letra)

Saída de `git diff -U0` do arquivo de `f1be0af` contra o candidato, sem as linhas de cabeçalho de arquivo: 18 linhas `-` e 114 `+`. As 18 `-` são de código e comentário de `f1be0af` e das linhas do bloco da iteração 1 (tipo, despacho e AC das fontes); nenhuma está dentro de teste ou asserção. O `@dev` aplica este diff sobre `f1be0af` e não escreve nenhuma outra letra. Os TABs aparecem só como `\t` (escape) dentro de string TypeScript; o arquivo continua com 0 TAB literal e 0 caractere invisível (conferido).

```diff
@@ -802,2 +802,2 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     `- project:` e de `shell:` (inclusive antes do `#` de um `shell:` por passo ou em `defaults.run`, onde o `yaml`
-//     2.9.0 lê o valor com eles); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
+//     `- project:` e de `shell:` (inclusive antes do `#` da linha `shell:` por passo ou em `defaults.run`, onde o `yaml`
+//     2.9.0 lê o valor com eles; na chave explícita, `? shell` e `: bash`, reprova o teste REL-FIX-092 (AC12)); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
@@ -824,3 +824,11 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     continuação de `- project:` (G4) e de `shell:` (G5 por passo e `defaults.run.shell`), com a mesma janela e a mesma
-//     regra de recuo; o recuo da chave de `- project:` é o da letra depois do `- `, e a chave pode vir entre aspas e com
-//     espaço antes dos dois-pontos. Antes do `#` de `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves.
+//     continuação de `- project:` (G4) e de `shell:` (G5 por passo e `defaults.run.shell`) escritos como `chave: valor`,
+//     com a mesma janela e a mesma regra de recuo; o recuo da chave de `- project:` é o da letra depois do `- `, e a
+//     chave pode vir entre aspas (simples ou duplas) e com espaço ou TAB antes dos dois-pontos. Antes do `#` da linha
+//     `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves. Iteração 2 (SEC-RF92-01 e SEC-RF92-02 do gate do
+//     @qa): TAB no recuo da linha de uma das quatro chaves, ou depois do `-`, reprova a linha da chave sem olhar a
+//     janela (o PyYAML 6.0.3 recusa, o `yaml` 2.9.0 lê o valor juntado, com erro, e o G5 lê `bash`); e o teste
+//     REL-FIX-092 (AC12) reprova, em todo workflow, a linha que abre chave explícita (`?` seguido de espaço, TAB ou fim do pedaço, depois
+//     do recuo e de `- `), com qualquer chave: o G5 lê `shell` e `:` mesmo com quebra de linha no meio (`\s*`), e
+//     `? shell`, `: bash` e `-e {0}` mais recuado embaixo são lidos como `bash -e {0}` pelo PyYAML 6.0.3, pelo libyaml e pelo
+//     `yaml` 2.9.0, sem erro. NÃO é lido: TAB no recuo da linha de continuação, no começo ou depois de espaços
+//     (medido com `shell:`: o PyYAML recusa e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}`).
@@ -833,4 +841,5 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144). Falso positivo
-//     aceito (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por `shell:`, `project:` ou
-//     `- project:` e seja seguida de linha mais recuada. Como o runner do GitHub Actions lê a continuação e
-//     o separador NÃO foi conferido, e a regra reprova a forma de qualquer modo.
+//     linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144). Falsos positivos
+//     aceitos (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por `shell:`, `project:` ou
+//     `- project:` e seja seguida de linha mais recuada, ou que comece por `?` seguido de espaço, TAB ou fim; TAB no
+//     recuo antes de uma das quatro chaves em corpo de `run: |`. Como o runner do GitHub Actions lê a continuação,
+//     o separador, a chave explícita e o TAB no recuo NÃO foi conferido, e a regra reprova a forma de qualquer modo.
@@ -891 +900,2 @@ function nodeVersionFloor() {
-// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; o teste REL-FIX-079 (AC4) os reprova na linha de bloco desde a REL-FIX-092).
+// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; desde a REL-FIX-092 o teste REL-FIX-079 (AC4) os reprova na linha
+// `shell:` de bloco e o teste REL-FIX-092 (AC12) reprova a chave explícita, `? shell` e `: bash`, em que o G5 também lê o valor).
@@ -2500 +2510 @@ type ContinuationProblem = { file: string, line: number, key: string, text: stri
-const CONTINUATION_KEY = /^(- +)?(["']?)(persist-credentials|node-version|project|shell)\2[ \t]*:/
+const CONTINUATION_KEY = /^([ \t]*)(-[ \t]+)?(["']?)(persist-credentials|node-version|project|shell)\3[ \t]*:/
@@ -2515 +2525 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    const match = text.split(DUP_KEY_BREAK).map((piece) => CONTINUATION_KEY.exec(piece.slice(continuationIndent(piece)))).find((found) => found !== null)
+    const match = text.split(DUP_KEY_BREAK).map((piece) => CONTINUATION_KEY.exec(piece)).find((found) => found !== null)
@@ -2517,2 +2527,3 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    const key = match[3]
-    const keyIndent = continuationIndent(text) + (match[1]?.length ?? 0)
+    const key = match[4]
+    const lead = match[1] + (match[2] ?? '')
+    const keyIndent = lead.length
@@ -2520 +2531 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    const broken = lines.slice(index, end < 0 ? lines.length : end + 1).findIndex((line) => DUP_KEY_BREAK.test(line))
+    const broken = lead.includes('\t') ? 0 : lines.slice(index, end < 0 ? lines.length : end + 1).findIndex((line) => DUP_KEY_BREAK.test(line))
@@ -2531,0 +2543 @@ const CONTINUATION_FIX = 'continuação de valor em chave que um guardrail de te
+  + 'TAB no recuo da linha da chave ou depois do "-" também reprova a linha da chave (o recuo não é medido; o PyYAML recusa TAB no recuo e o yaml lê o valor assim mesmo). '
@@ -2883 +2895 @@ test('REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .yml e .yaml, or
-type Source092 = { id: string, group: 'B' | 'C' | 'FP', detector: 'continuation' | 'case', file?: string, lines: string[], key?: string }
+type Source092 = { id: string, group: 'B' | 'C' | 'FP', detector: 'continuation' | 'case' | 'explicit', file?: string, lines: string[], key?: string }
@@ -2926,0 +2939,26 @@ const SOURCES_092: Source092[] = [
+  // Iteração 2 (gate do @qa): TAB no recuo da linha da chave ou depois do `-` (SEC-RF92-02), TAB antes dos dois-pontos e
+  // aspas simples (TEST-RF92-01), e a chave explícita em todo workflow (SEC-RF92-01).
+  { id: 'shell-TAB-no-recuo', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}\tshell: bash`, `${P10}-e {0}`] },
+  { id: 'shell-TAB-no-recuo-sem-continuacao', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}\tshell: bash`, `${P8}run: echo ok`] },
+  { id: 'shell-hifen-e-TAB', group: 'B', detector: 'continuation', key: 'shell', lines: ['      -\tshell: bash', `${P10}-e {0}`, `${P8}run: echo ok`] },
+  { id: 'shell-hifen-espaco-e-TAB', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - \tshell: bash', `${P10}-e {0}`, `${P8}run: echo ok`] },
+  { id: 'project-hifen-e-TAB', group: 'B', detector: 'continuation', key: 'project', lines: [...CONT_092_KEYS.project.head, `${P10}-\tproject: chromium-tablet-smoke`, `${P14}x`] },
+  { id: 'shell-TAB-antes-dos-dois-pontos', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}shell\t: bash`, `${P10}-e {0}`] },
+  { id: 'shell-aspas-simples', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}'shell' : bash`, `${P10}-e {0}`] },
+  { id: 'corpo-de-run-TAB-shell', group: 'FP', detector: 'continuation', key: 'shell', lines: ['      - name: Run extra', '        run: |', `${P10}\tshell: x`] },
+  { id: 'TAB-depois-da-chave', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', `${P8}shell:\tbash`, `${P8}run: echo ok`] },
+  { id: 'explicita-shell', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? shell`, `${P8}: bash`, `${P10}-e {0}`] },
+  { id: 'explicita-sem-continuacao', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? shell`, `${P8}: bash`] },
+  { id: 'explicita-entre-aspas', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? "shell"`, `${P8}: bash`, `${P10}-e {0}`] },
+  { id: 'explicita-abre-o-passo', group: 'B', detector: 'explicit', key: '?', lines: ['      - ? shell', `${P8}: bash`, `${P10}-e {0}`] },
+  { id: 'explicita-com-TAB', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}?\tshell`, `${P8}: bash`, `${P10}-e {0}`] },
+  { id: 'explicita-sozinha', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}?`, `${P10}shell`, `${P8}: bash`] },
+  { id: 'explicita-com-comentario', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? shell # k`, `${P8}: bash`] },
+  { id: 'explicita-TAB-no-recuo', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}\t? shell`, `${P8}: bash`] },
+  { id: 'explicita-em-lista-aninhada', group: 'B', detector: 'explicit', key: '?', lines: ['      - - ? shell', `${P10}: bash`] },
+  { id: 'explicita-node-version', group: 'B', detector: 'explicit', key: '?', lines: [...FOLDED_NODE, `${P10}? node-version`, `${P10}: '22.18.0'`] },
+  ...SEPARATORS_092.map(([name, char]): Source092 => ({ id: `explicita-depois-de-${name}`, group: 'B', detector: 'explicit', key: '?', lines: [`      - name: Shell extra${char}${P8}? shell`, `${P8}: bash`] })),
+  { id: 'corpo-de-run-interrogacao', group: 'FP', detector: 'explicit', key: '?', lines: ['      - name: Run extra', '        run: |', `${P10}? x`] },
+  { id: 'interrogacao-colada', group: 'C', detector: 'explicit', lines: ['      - name: Shell extra', `${P8}?shell: bash`] },
+  { id: 'interrogacao-em-comentario', group: 'C', detector: 'explicit', lines: ['      - name: Shell extra', `${P8}# ? shell`, `${P8}run: echo ok`] },
+  { id: 'interrogacao-no-valor', group: 'C', detector: 'explicit', lines: ['      - name: Shell extra', `${P8}if: ? x`, `${P8}run: echo ok`] },
@@ -2941 +2979 @@ const sourceProblems092 = ({ file, lines, detector }: Source092) => {
-  return detector === 'continuation' ? workflowContinuationProblems(read) : scanWorkflows(caseKeyProblems, read)
+  return detector === 'continuation' ? workflowContinuationProblems(read) : detector === 'explicit' ? scanWorkflows(explicitKeyProblems, read) : scanWorkflows(caseKeyProblems, read)
@@ -2947 +2985 @@ for (const source of SOURCES_092) {
-  const ac = detector === 'case' ? 5 : group === 'B' ? 1 : group === 'C' ? 2 : 3
+  const ac = detector === 'explicit' ? 12 : detector === 'case' ? 5 : group === 'B' ? 1 : group === 'C' ? 2 : 3
@@ -3002,0 +3041,58 @@ test('REL-FIX-092 (AC6): o texto acusado da chave em outra grafia é aparado dos
+
+// REL-FIX-092, iteração 2 (SEC-RF92-01 do gate do @qa). Chave explícita: a linha que, depois do recuo e de `- `, abre com
+// `?` seguido de espaço, TAB ou fim do pedaço (a linha física dividida em CR, U+0085, U+2028 e U+2029) reprova, com
+// qualquer chave e em todo workflow. A regra não lê a chave nem o valor (o que vem depois do `?` não conta). Limites
+// no item (x) acima.
+const EXPLICIT_KEY = /^[ \t]*(?:-[ \t]+)*\?(?:[ \t]|$)/
+type ExplicitKeyProblem = { file: string, line: number, key: string, text: string }
+
+function explicitKeyProblems(file: string, source: string): ExplicitKeyProblem[] {
+  return source.split('\n').flatMap((physical, index) => physical.split(DUP_KEY_BREAK).some((piece) => EXPLICIT_KEY.test(piece))
+    ? [{ file, line: index + 1, key: '?', text: physical.replace(CONTINUATION_BREAKS, unicodeLabel).trim().slice(0, 120) }]
+    : [])
+}
+
+const EXPLICIT_KEY_FIX = 'chave explícita (`?`) em workflow (REL-FIX-092, SEC-RF92-01): o G5 lê "shell" e ":" mesmo com quebra de linha no meio, '
+  + 'e a regra de continuação da REL-FIX-079 só abre a janela na linha "chave: valor"; "? shell", ": bash" e "-e {0}" mais recuado embaixo '
+  + 'são lidos pelo YAML como "bash -e {0}". A regra vale para toda linha do workflow (corpo de `run:` inclusive). '
+  + 'Conserto: escreva "chave: valor" numa linha só, sem `?`.'
+
+function assertNoExplicitKeys(problems: ExplicitKeyProblem[]) {
+  assert.ok(
+    problems.length === 0,
+    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${EXPLICIT_KEY_FIX}`,
+  )
+}
+
+test('REL-FIX-092 (AC12): nenhum workflow tem chave explícita (? no começo da linha)', () => {
+  assertNoExplicitKeys(scanWorkflows(explicitKeyProblems, readWorkflow))
+})
+
+test('REL-FIX-092 (AC13): a falha da chave explícita e do TAB no recuo da chave lista arquivo, linha física e texto, e o conserto uma vez', () => {
+  const start = workflowLineCount('ci.yml')
+  const explicit = withWorkflowSource('ci.yml', ['      - name: Shell extra', `${P8}? shell`, `${P8}: bash`, `      - name: Outro\u{2028}${P8}? shell`])
+  assert.throws(
+    () => assertNoExplicitKeys(scanWorkflows(explicitKeyProblems, explicit)),
+    (error: unknown) => {
+      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
+      const message = error.message
+      const first = `.github/workflows/ci.yml:${start + 2}: ? shell\n`
+      const second = `.github/workflows/ci.yml:${start + 4}: - name: Outro<U+2028>        ? shell\n`
+      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
+      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
+      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf('Conserto: escreva'), `linhas fora de ordem ou conserto antes delas: ${message}`)
+      assert.equal(message.split('Conserto: escreva').length, 2, `conserto repetido: ${message}`)
+      return true
+    },
+  )
+  const tab = withWorkflowSource('ci.yml', ['      - name: Shell extra', `${P8}\tshell: bash`])
+  assert.throws(
+    () => assertNoContinuations(workflowContinuationProblems(tab)),
+    (error: unknown) => {
+      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
+      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: shell: bash (continuação de "shell")\n`), `mensagem sem a linha da chave: ${error.message}`)
+      assert.ok(error.message.includes('TAB no recuo da linha da chave'), `mensagem sem a frase do TAB: ${error.message}`)
+      return true
+    },
+  )
+})
```

**Frases corrigidas (DOC-RF92-01), todas no diff acima:**

1. Parágrafo `REL-FIX-092` do item (x). O teste reprova a continuação "escritos como `chave: valor`". A chave pode vir "entre aspas (simples ou duplas) e com espaço ou TAB antes dos dois-pontos". "Antes do `#` da linha `shell:`". E a frase nova da iteração 2 (TAB no recuo da chave; chave explícita pelo `REL-FIX-092 (AC12)`; NÃO é lido: TAB no recuo da linha de continuação).
2. Item (x), parágrafo `REL-FIX-086`: "inclusive antes do `#` da linha `shell:` ...; na chave explícita, `? shell` e `: bash`, reprova o teste REL-FIX-092 (AC12)".
3. Comentário da `shellValue`: "desde a REL-FIX-092 o teste REL-FIX-079 (AC4) os reprova na linha `shell:` de bloco e o teste REL-FIX-092 (AC12) reprova a chave explícita, `? shell` e `: bash`, em que o G5 também lê o valor".
4. Lista "NÃO é lido" e falsos positivos: TAB no recuo da linha de continuação passa a ser declarado. Os falsos positivos aceitos ganham `?` em corpo de `run: |` e TAB antes de uma das quatro chaves em corpo de `run: |`, com uma fonte FP para cada. O runner "NÃO foi conferido" passa a citar também a chave explícita e o TAB.

**O que sustenta cada frase nova:**

- **"o PyYAML 6.0.3 recusa, o `yaml` 2.9.0 lê o valor juntado, com erro, e o G5 lê `bash`":** formas Q04, Q07 e Q08 acima. O "G5 lê" é a medição do `@qa`: com `sh` no lugar, a base reprova, 623/624.
- **"o G5 lê `shell` e `:` mesmo com quebra de linha no meio (`\s*`)":** leitura do código do G5 (`["']?shell["']?\s*:`). Medição do `@qa`: `? shell` e `: sh` reprova na base, 623/624.
- **"`? shell`, `: bash` e `-e {0}` ... são lidos como `bash -e {0}` pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0, sem erro":** forma Q03, refeita por mim (0 erro nos três).
- **"(medido com `shell:`: o PyYAML recusa e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}`)":** formas N01 e N02.
- **Frases de mensagem (`CONTINUATION_FIX` e `EXPLICIT_KEY_FIX`):** testes AC13 e mutantes M35, M33 e M34.

#### Nomes de teste novos (29, exatos, na ordem em que rodam)

São 27 do laço `SOURCES_092`, no mesmo molde da iteração 1, com `ac` = 12 para `detector === 'explicit'`, e 2 testes soltos. Lista medida (saída TAP do candidato):

```text
REL-FIX-092 (AC1): continuation shell-TAB-no-recuo (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-TAB-no-recuo-sem-continuacao (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-hifen-e-TAB (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-hifen-espaco-e-TAB (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation project-hifen-e-TAB (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-TAB-antes-dos-dois-pontos (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-aspas-simples (burla, ci.yml) reprova
REL-FIX-092 (AC3): continuation corpo-de-run-TAB-shell (falso positivo fixado, ci.yml) reprova
REL-FIX-092 (AC2): continuation TAB-depois-da-chave (controle, ci.yml) passa
REL-FIX-092 (AC12): explicit explicita-shell (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-sem-continuacao (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-entre-aspas (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-abre-o-passo (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-com-TAB (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-sozinha (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-com-comentario (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-TAB-no-recuo (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-em-lista-aninhada (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-node-version (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-depois-de-CR (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-depois-de-U+0085 (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-depois-de-U+2028 (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-depois-de-U+2029 (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit corpo-de-run-interrogacao (falso positivo fixado, ci.yml) reprova
REL-FIX-092 (AC12): explicit interrogacao-colada (controle, ci.yml) passa
REL-FIX-092 (AC12): explicit interrogacao-em-comentario (controle, ci.yml) passa
REL-FIX-092 (AC12): explicit interrogacao-no-valor (controle, ci.yml) passa
REL-FIX-092 (AC12): nenhum workflow tem chave explícita (? no começo da linha)
REL-FIX-092 (AC13): a falha da chave explícita e do TAB no recuo da chave lista arquivo, linha física e texto, e o conserto uma vez
```

#### Critérios da iteração 2

- **AC1:** as 49 fontes ganham 7 (`shell-TAB-no-recuo`, `shell-TAB-no-recuo-sem-continuacao`, `shell-hifen-e-TAB`, `shell-hifen-espaco-e-TAB`, `project-hifen-e-TAB`, `shell-TAB-antes-dos-dois-pontos`, `shell-aspas-simples`), total **56**.
- **AC2:** 19 + `TAB-depois-da-chave`, total **20**.
- **AC3:** `corpo-de-run-shell` + `corpo-de-run-TAB-shell`, total **2**.
- **AC9:** contra `5d7b0cc`, **254 `+` e 15 `-`**. As 15 `-` são as 14 da Parte 1 mais a linha `const broken = ...` da base, que muda de novo; todas código ou comentário. Contra `f1be0af`: **114 `+` e 18 `-`**. Totais: arquivo **624 → 737**, pasta **1008 → 1121**, `npm test` **2539 → 2652** (base + 113).
- **AC11:** `npm test` = base do `main` no momento **+ 113**.
- **AC12 (novo):** as 14 fontes B de chave explícita reprovam (`detector` `explicit`, chave acusada `?`, linha dentro da fonte), o falso positivo `corpo-de-run-interrogacao` reprova, os 3 controles passam (`interrogacao-colada`, `interrogacao-em-comentario`, `interrogacao-no-valor`) e o teste real `REL-FIX-092 (AC12)` fica verde nos 7 workflows.
- **AC13 (novo):** a falha de `assertNoExplicitKeys` lista `.github/workflows/ci.yml:<linha>: <texto>` na ordem, com `<U+2028>` no lugar do separador, antes do conserto (`Conserto: escreva`), uma vez só. A falha de `assertNoContinuations` para TAB no recuo mostra a linha da chave e a frase `TAB no recuo da linha da chave`.

#### Mutantes da iteração 2 (texto do candidato, arquivo isolado, um por vez, trecho único com contagem 1 conferida por script; vermelhos de 737)

| Mutante | Troca | Vermelhos |
|---|---|---|
| M1 / M2 | tira `project` / tira `shell` de `CONTINUATION_KEY` | 17 / 44 |
| M3 | `keyIndent = match[1].length` (sem o `-`) | 138 |
| M4 | `(-[ \t]+)?` vira `(- )?` | 4 |
| M5 / M6 | aspas vazias / `\3:` sem espaço antes | 3 / 3 |
| M7 | `<= keyIndent` vira `<` | 140 |
| M8 / M9 / M10 / M10b | `caseKeyProblems` sem dividir / só CR / CR e U+2028 / sem U+0085 | 9 / 5 / 3 / 1 |
| M11 / M12 / M13 | `trimStart` / `\?[ ]+` / `\? ` | 1 / 2 / 2 |
| M14 | chave acusada = `match[3]` (aspas) | 63 |
| M15 / M16 | mensagem sem G4 e G5 / linha de caixa + 2 | 1 / 20 |
| M17 / M18 / M19 / M20 | continuação sem pedaços / só CR / sem U+0085 / só o 1.º pedaço | 4 / 3 / 1 / 4 |
| **M21** | recuo da chave só de espaços (`^( *)`) | 4 |
| **M22** | `-` só com espaços (`(- +)?`) | 3 |
| **M23** | TAB não reprova a linha da chave (`false ? 0 :`) | 3 |
| **M24 (O2)** | `[ \t]*:` vira `[ ]*:` | 1 |
| **M25 (O3)** | `["']?` vira `["]?` | 1 |
| **M26** | `EXPLICIT_KEY` sem TAB no recuo (`^ *`) | 1 |
| **M27** | `EXPLICIT_KEY` sem `- ` | 2 |
| **M28 / M29 / M30** | `\? ` só com espaço / sem fim de pedaço / sem terminação (`\?`) | 2 / 1 / 1 |
| **M31 / M32 / M37** | `explicitKeyProblems` sem dividir / só CR / só o 1.º pedaço | 5 / 4 / 5 |
| **M33 / M34** | linha + 2 / texto sem `<U+XXXX>` | 2 / 1 |
| **M35** | `CONTINUATION_FIX` sem a frase do TAB | 1 |
| **M36** | `(?:-[ \t]+)*` vira `?` (um `-` só) | 1 |

38 de 38 mortos (script `po-b123/i2/tools/mut2.py`). Os mutantes O2 e O3 do `@qa` são M24 e M25. O O4 e o O10 do `@qa` seguem equivalentes, sem frase que os negue.

#### Totais e numstat esperados

| Onde | Isolado sobre `5d7b0cc` (medido) | Regra |
|---|---|---|
| `ci-workflows.test.ts` | 624 → **737** | arquivo na base do `main` no momento + 113 |
| pasta `guardrails/` | 1008 → **1121** | pasta na base do `main` no momento + 113 |
| `npm test` | 2539 → **2652** | **base do `main` no momento + 113** |
| numstat contra `5d7b0cc` | **254 `+` e 15 `-`** | contra a versão do arquivo no `main`, se as linhas tocadas não tiverem mudado |
| numstat contra `f1be0af` | **114 `+` e 18 `-`** | o commit da iteração 2 do `@dev` |

Conta, não execução: o `@qa` mediu o `main` em `0e92097` com 2545. Com a B-124 (+5, outro arquivo) antes, a base seria 2550 e o esperado **2663**. Vale a regra, medida pelo `@dev` no T1.

#### Regra de parada (iteração 2)

É a mesma da seção acima, e esta é a **última** iteração. Se o re-gate do `@qa` achar frase falsa no `main`, regressão, teste afrouxado ou burla da mesma classe (o YAML lê junto o valor de uma das quatro chaves, numa linha que G2, G3, G4, G5 ou o `defaults.run` leem, com o arquivo verde), a story **escala ao orquestrador**; não há iteração 3. Cobertura que falta sem frase falsa vai para linha do plano (B-144, ou B-145 em diante).

#### Linha B-144 (texto atualizado; substitui o proposto antes)

"| B-144 | Guardrails de texto dos workflows depois da `REL-FIX-092` (B-123 e B-140), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. (1) Continuação de valor em outras chaves que os guardrails leem só na linha: `options: --user 1001` do `container:` de `e2e-public` seguido de linha mais recuada com `x` passa (medido pelo `@po` em cópias de `5d7b0cc`: 624/624 na base, 703/703 com o protótipo do `@sm` e 708/708 com a iteração 1; o PyYAML 6.0.3 lê `--user 1001 x`, medido pelo `@sm`); `image:`, `uses:` e `working-directory:` não medidos. (2) A chave em fluxo (`{ shell: sh }`) não é lida pela regra da `REL-FIX-079`; as formas em fluxo medidas pelo `@po` já reprovam na base pelo `REL-FIX-073 (AC1)` (575/624); falta procurar forma em fluxo que passe. (3) Alternativa W da B-140: reprovar CR, U+0085, U+2028 e U+2029 em toda linha de workflow (0 nos 7 workflows de hoje; não prototipada). (4) TAB no recuo da linha de continuação (`shell: bash` e `-e {0}` com TAB na coluna 0, ou dois espaços e TAB) passa na iteração 2 da `REL-FIX-092` (737/737); o PyYAML 6.0.3 recusa e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}` (limite declarado no comentário). (5) Mutantes equivalentes do gate do `@qa` da `REL-FIX-092` (último pedaço em vez do primeiro; aspas de fechamento independentes), sem frase que os negue. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-123 (REL-FIX-092) | 0,15 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |"

As linhas B-123 e B-140 seguem as do gate do `@qa`, com três trocas: "+ 84" passa a "+ 113", "708" a "737" e "157 `+` e 14 `-`" a "254 `+` e 15 `-`". O resumo do gate será o do re-gate; quem aplica é o orquestrador.

#### Não conferido (iteração 2)

- `lint`, `typecheck` e `npm test` da **raiz** do repositório (rodei no `web/` da cópia; a raiz só delega); `check:migrations` e `check:predeploy`; CI do PR.
- O total do `main` com a B-124 (2663 é conta).
- Como o runner do GitHub Actions lê as formas.
- Leitores nas formas TAB e `? shell` e `- - ? shell` (só o resultado do arquivo).
- Chave explícita dentro de fluxo (`{ ? shell : bash }`).
- A chave explícita e o TAB nos outros 6 workflows (só pelas fontes em memória e pelo teste real, que lê os 7).

### Iteração 3 (decisão do orquestrador na escalada do re-gate; texto fixado pelo `@po`, 2026-12-14)

O orquestrador autorizou uma iteração 3, **final e estreita**, depois do re-gate do `@qa` (CONCERNS com escalada: SEC-RF92-03, DOC-RF92-02 e os mutantes Q1 e Q6). Ela tem duas partes:

1. **Código.** Fecha a SEC-RF92-03 (`- - shell: bash` com `-e {0}` embaixo, passo em forma de lista aninhada).
2. **Frases.** As frases de cobertura passam a afirmar só o que foi medido, enumerando as formas que têm fonte de teste. Cada uma diz que outra forma de escrever a mesma chave pode existir sem fonte e é pendência da B-144. Uma variante achada depois vira "cobertura que falta", não "frase falsa".

#### Conserto fixado (o mais simples que sustentei)

- **`CONTINUATION_KEY`** passa a ser `/^([ \t]*(?:-[ \t]+)*)(["']?)(persist-credentials|node-version|project|shell)\2[ \t]*:/`.
  - O começo da linha é um grupo só: recuo de espaço ou TAB, mais zero ou mais `-` seguidos de espaço ou TAB, como já é no `EXPLICIT_KEY`.
  - `lead` é esse grupo. O recuo da chave é o comprimento dele.
  - TAB em qualquer ponto desse começo reprova a linha da chave.
  - É o candidato do `@qa`, reduzido a um grupo.
- **Fontes novas:** 6 fontes B e 2 controles, 8 testes. São as 4 formas da SEC-RF92-03, `-` e TAB sem continuação (mata o Q1), `-`, TAB e `?` (mata o Q6) e dois controles: `lista-aninhada-e-irma` e `hifen-colado-na-chave` (`- -shell:` não é a chave `shell`).

#### Medido no candidato

Rodado em cópias `git archive` de `5d7b0cc`, `f1be0af`, `3cef6d9` e do candidato, com `web/node_modules` por link só nas cópias.

- **Arquivo e suíte:** arquivo isolado **745/745**; pasta **1129/1129**; `npm test` do `web/` **2660/2660** com "Piso de cobertura: OK."; `lint` e `typecheck` com saída 0; `guardrails-sem-import` 3/3. Os testes reais ficam verdes sem editar workflow: 0 falso positivo nos 7 workflows.
- **Nomes de teste:** os 624 da base, os 708 de `f1be0af` e os 737 de `3cef6d9` seguem presentes; 745 nomes, todos distintos.
- **Regressão:** usei o corpus de 91.630 fontes do `@qa`. O candidato acusa todas as linhas e chaves que `5d7b0cc`, `f1be0af` e `3cef6d9` acusam (0 perdida em `continuationProblems` e em `caseKeyProblems` contra cada um). O corpus não tem lista aninhada; por isso as contagens de `3cef6d9` e do candidato são iguais (22.764).
- **Vermelho antes do verde:** com o texto abaixo mas o código de `3cef6d9`, ficam vermelhas exatamente as 4 fontes de lista aninhada (4 de 745).
- **Mutantes:** 42 de 42 mortos (tabela abaixo), entre eles o Q1 (M39), o Q6 (M40) e o "um `-` só" da SEC-RF92-03 (M38).
- **Leitores:** `- - shell: bash` com `-e {0}` embaixo é lido `[{"shell": "bash -e {0}"}]` pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0 (0 erro). Com U+2028 e `# c`, o PyYAML e o libyaml leem `bash` e o `yaml` lê `bash`, U+2028, `# c`. Com `- - shell: sh` a base reprova pelo G5 (623/624), então o G5 lê o valor.

#### Ataque ao conserto (posição real: passo novo no fim de `e2e-public`; `5d7b0cc` / `f1be0af` / `3cef6d9` / candidato)

| Forma | Base / `f1be0af` / `3cef6d9` | Candidato |
|---|---|---|
| `- - shell: bash` + continuação (coluna 12; com `- run:` embaixo; coluna 11; linha em branco; `# nota` no meio) | 624 / 708 / 737 (passa) | **600/745** (o `REL-FIX-079 (AC4)` real entre os vermelhos) |
| `-   - shell:`, `-  - shell:`, `- - - shell:` + continuação | 624 / 708 / 737 | 600/745 |
| `-`, TAB, `-`, TAB, `shell:`; `- -`, TAB, `shell:` + continuação | 624 / 708 / 737 | 600/745 |
| `- - "shell":`, `- - 'shell' :` + continuação | 624 / 708 / 737 | 600/745 |
| `- - shell: bash` + U+2028 ou CR + `# c` | 624 / 708 / 737 | 600/745 |
| `run: echo ok`, U+2028, `- - shell: bash` + continuação | 624 / 708 / 737 | 600/745 |
| `- - shell: bash` + continuação com TAB depois de espaços | 624 / 708 / 737 | 600/745 |
| `- ? - shell: bash` | 624 / 708 / 718 | 725/745 (`REL-FIX-092 (AC12)`) |
| **`- - shell: bash` + continuação com TAB na coluna 0** | 624 / 708 / 737 | **745/745 (passa)**: PyYAML recusa; `yaml` 2.9.0 com 5 erros e sem o job; limite já declarado (TAB no recuo da linha de continuação) |
| as 50 formas das iterações 1 e 2 refeitas no candidato (`po-b123/i3/prev-forms.out`) | — | 48 reprovam (600, 676, 710, 725/745 e outras); N01 e N02 passam (745/745): TAB no recuo da linha de continuação, limite já declarado |

Não achei outra forma que passe e em que um leitor leia o valor juntado.

#### Frases reescritas (DOC-RF92-01 e DOC-RF92-02)

**Antes** (em `3cef6d9`), as frases de cobertura (citações com as quebras de linha do comentário juntadas; o texto letra a letra está no diff abaixo):

1. Item (x), parágrafo `REL-FIX-092`: "o teste REL-FIX-079 (AC4) reprova também a continuação de `- project:` (G4) e de `shell:` (G5 por passo e `defaults.run.shell`) escritos como `chave: valor` ... a chave pode vir entre aspas (simples ou duplas) e com espaço ou TAB antes dos dois-pontos. Antes do `#` da linha `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves." E "`caseKeyProblems` ...: a chave em outra grafia depois de um desses separadores no meio da linha reprova."
2. Item (x), parágrafo `REL-FIX-086`: "... e, desde a REL-FIX-092, também na de `- project:` e de `shell:` (inclusive antes do `#` da linha `shell:` por passo ou em `defaults.run`, ...; na chave explícita, `? shell` e `: bash`, reprova o teste REL-FIX-092 (AC12));"
3. Comentário da `shellValue`: "desde a REL-FIX-092 o teste REL-FIX-079 (AC4) os reprova na linha `shell:` de bloco e o teste REL-FIX-092 (AC12) reprova a chave explícita, `? shell` e `: bash`, em que o G5 também lê o valor".
4. Cabeçalho do bloco do fim: "(1) A continuação de valor da REL-FIX-079 passa a valer também para `- project:` ... e `shell:` ...: a chave abre a janela ... (também depois de separador no meio da linha física), e o recuo da chave de `- project:` é o da letra depois do `- `."

**Depois** (texto letra a letra no diff abaixo):

1. O parágrafo `REL-FIX-092` separa **"O que a regra faz (código)"** (o que a expressão casa, verdadeiro por construção e preso pelos mutantes) de **"O que foi medido (uma fonte de `SOURCES_092` por forma ...)"**. A segunda parte é uma lista fechada das formas com fonte, seguida de: "Outra forma de escrever uma dessas chaves pode existir sem fonte e passar: é pendência da B-144, não promessa deste teste." O mesmo vale para `caseKeyProblems`: "medido nas fontes ...; outra grafia depois de separador sem fonte é pendência da B-144".
2. Item (x), parágrafo `REL-FIX-086`: "... também na de `project:` e de `shell:` nas formas medidas listadas no parágrafo REL-FIX-092 abaixo (outra forma sem fonte é pendência da B-144);".
3. `shellValue`: "desde a REL-FIX-092 os testes REL-FIX-079 (AC4) e REL-FIX-092 (AC12) os reprovam nas formas de `shell:` medidas listadas no item (x); outra forma sem fonte é pendência da B-144".
4. Cabeçalho do bloco: "(1) `continuationProblems` abre a janela também em `project:` ... e `shell:` .... (2) `caseKeyProblems` lê cada pedaço .... O que cada regra lê, o que foi medido (por fonte) e os limites estão no item (x) acima."

**O que sustenta cada item da lista "O que foi medido"** (uma fonte por forma):

| Forma | Fontes |
|---|---|
| continuação simples, com linha em branco, comentário no meio, comentário no fim, TAB, separador; separador antes do `#` (nas três chaves) | as 13 variantes de `CONT_092_VARIANTS` para `shell-passo`, `shell-defaults` e `project` |
| `shell:` entre aspas duplas / simples / espaço antes de `:` / TAB antes de `:` | `shell-chave-entre-aspas`, `shell-aspas-simples`, `shell-espaco-antes-dos-dois-pontos`, `shell-TAB-antes-dos-dois-pontos` |
| abrindo o passo / `staging.yml` | `shell-abre-o-passo`, `staging-shell` |
| depois de separador no meio da linha | `shell-depois-de-{CR,U+0085,U+2028,U+2029}-no-meio-da-linha` |
| TAB no recuo / depois do `-`, com e sem continuação | `shell-TAB-no-recuo`, `shell-TAB-no-recuo-sem-continuacao`, `shell-hifen-e-TAB`, `shell-hifen-espaco-e-TAB`, `shell-hifen-e-TAB-sem-continuacao` |
| lista aninhada | `shell-lista-aninhada`, `shell-lista-aninhada-varios-espacos`, `shell-lista-aninhada-coluna-11`, `shell-lista-aninhada-U+2028-antes-do-comentario` |
| `- project:` entre aspas / vários espaços / TAB depois do `-` | `project-entre-aspas`, `project-varios-espacos-depois-do-hifen`, `project-hifen-e-TAB` |
| chave explícita (as formas citadas entre parênteses) | `explicita-shell`, `explicita-sem-continuacao`, `explicita-entre-aspas`, `explicita-abre-o-passo`, `explicita-com-TAB`, `explicita-TAB-no-recuo`, `explicita-sozinha`, `explicita-com-comentario`, `explicita-depois-de-{CR,U+0085,U+2028,U+2029}`, `explicita-em-lista-aninhada`, `explicita-hifen-e-TAB`, `explicita-node-version` |
| "lidos como `bash -e {0}` ... sem erro" e "o G5 lê `shell` e `:` com quebra de linha" | forma Q03 (iteração 2) e `? shell`/`: sh` na base (623/624, medido pelo `@qa`) |
| "com TAB no recuo ... PyYAML recusa, `yaml` lê juntado com erro, G5 lê `bash`" | formas Q04, Q07 e Q08 (iteração 2) e `sh` na base (623/624, `@qa`) |
| "`- - shell: bash` e `-e {0}` ... lido `bash -e {0}` pelos três e o G5 lê `bash`" | leitura acima (N15) e `- - shell: sh` na base (623/624) |
| `caseKeyProblems`: as fontes citadas pelo nome | `nv-*-no-meio-da-linha`, `nv-CR-s-longo`, `pc-CR-MAIUSCULA-no-meio`, `pc-U+2028-Capitalizada-no-meio`, `nv-dois-separadores`, `nv-chave-explicita-com-TAB-depois-do-?` |

As frases que descrevem o código ("O que a regra faz", a janela, as mensagens `CONTINUATION_FIX` e `EXPLICIT_KEY_FIX`) são verdadeiras por construção e ficam presas pelos mutantes M1 a M41. Por isso não enumeram formas.

#### Diff exato da iteração 3 contra `3cef6d9` (texto letra a letra)

Saída de `git diff -U0` do arquivo de `3cef6d9` contra o candidato, sem o cabeçalho de arquivo: **35 linhas `-` e 54 `+`**. Todas são de código e comentário ou linhas novas de fonte; nenhuma linha `-` está dentro de teste ou asserção. Conferido: aplicado com `git apply --unidiff-zero` sobre o arquivo de `3cef6d9`, dá o arquivo idêntico ao medido. 0 TAB literal e 0 caractere invisível no arquivo (TAB e U+2028 só como escape).

```diff
@@ -802,2 +802,2 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     `- project:` e de `shell:` (inclusive antes do `#` da linha `shell:` por passo ou em `defaults.run`, onde o `yaml`
-//     2.9.0 lê o valor com eles; na chave explícita, `? shell` e `: bash`, reprova o teste REL-FIX-092 (AC12)); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
+//     `project:` e de `shell:` nas formas medidas listadas no parágrafo REL-FIX-092 abaixo (outra forma sem fonte é
+//     pendência da B-144); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
@@ -823,23 +823,34 @@ for (const [id, build] of RASTRO_CONTROLS) {
-//     REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086): o teste REL-FIX-079 (AC4) reprova também a
-//     continuação de `- project:` (G4) e de `shell:` (G5 por passo e `defaults.run.shell`) escritos como `chave: valor`,
-//     com a mesma janela e a mesma regra de recuo; o recuo da chave de `- project:` é o da letra depois do `- `, e a
-//     chave pode vir entre aspas (simples ou duplas) e com espaço ou TAB antes dos dois-pontos. Antes do `#` da linha
-//     `shell:`, CR, U+2028 e U+2029 reprovam como nas outras chaves. Iteração 2 (SEC-RF92-01 e SEC-RF92-02 do gate do
-//     @qa): TAB no recuo da linha de uma das quatro chaves, ou depois do `-`, reprova a linha da chave sem olhar a
-//     janela (o PyYAML 6.0.3 recusa, o `yaml` 2.9.0 lê o valor juntado, com erro, e o G5 lê `bash`); e o teste
-//     REL-FIX-092 (AC12) reprova, em todo workflow, a linha que abre chave explícita (`?` seguido de espaço, TAB ou fim do pedaço, depois
-//     do recuo e de `- `), com qualquer chave: o G5 lê `shell` e `:` mesmo com quebra de linha no meio (`\s*`), e
-//     `? shell`, `: bash` e `-e {0}` mais recuado embaixo são lidos como `bash -e {0}` pelo PyYAML 6.0.3, pelo libyaml e pelo
-//     `yaml` 2.9.0, sem erro. NÃO é lido: TAB no recuo da linha de continuação, no começo ou depois de espaços
-//     (medido com `shell:`: o PyYAML recusa e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}`).
-//     A chave abre a janela também quando começa um pedaço da linha física depois de CR, U+0085, U+2028 ou U+2029
-//     (`- name: Shell extra`, U+2028 e `shell: bash` na mesma linha e `-e {0}` embaixo: o G5 lê `bash` e o PyYAML 6.0.3
-//     lê `bash -e {0}`); a janela segue contada por LF e a linha reprova pelo separador.
-//     `caseKeyProblems` (REL-FIX-086 (AC7)) lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029 (a
-//     linha acusada é a física, contada por LF): a chave em outra grafia depois de um desses separadores no meio da
-//     linha reprova. NÃO é lido: a chave em fluxo (`{ shell: sh }`) e as outras chaves que os guardrails leem só na
-//     linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144). Falsos positivos
-//     aceitos (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por `shell:`, `project:` ou
-//     `- project:` e seja seguida de linha mais recuada, ou que comece por `?` seguido de espaço, TAB ou fim; TAB no
-//     recuo antes de uma das quatro chaves em corpo de `run: |`. Como o runner do GitHub Actions lê a continuação,
-//     o separador, a chave explícita e o TAB no recuo NÃO foi conferido, e a regra reprova a forma de qualquer modo.
+//     REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086; iterações 2 e 3 pelos gates do @qa). O que a
+//     regra faz (código): o teste REL-FIX-079 (AC4) abre a janela também em `project:` e `shell:` (G4, G5 por passo e
+//     `defaults.run.shell`) quando a linha, ou um pedaço dela depois de CR, U+0085, U+2028 ou U+2029, começa por recuo
+//     de espaço ou TAB, zero ou mais `-` seguidos de espaço ou TAB, aspa simples ou dupla opcional e a chave, com espaço
+//     ou TAB opcional antes dos dois-pontos; o recuo da chave é o comprimento desse começo, TAB nele reprova a linha da
+//     chave sem olhar a janela, e a janela segue contada por LF. O teste REL-FIX-092 (AC12) reprova, em todo workflow, a
+//     linha (ou o pedaço) que, depois do recuo e de zero ou mais `-` seguidos de espaço ou TAB, abre com `?` seguido de
+//     espaço, TAB ou fim, com qualquer chave. O que foi medido (uma fonte de `SOURCES_092` por forma; as formas reais
+//     estão na story): reprovam a continuação (`-e {0}` ou `x` mais recuado embaixo; com linha em branco, comentário
+//     no meio ou no fim da linha, TAB ou CR, U+0085, U+2028 ou U+2029 antes dela) de `shell:` por passo, de
+//     `defaults.run.shell` e de `- project:`; CR, U+0085, U+2028 e U+2029 antes do `#` na linha dessas três; a
+//     continuação de `shell:` entre aspas duplas ou simples, com espaço ou TAB antes dos dois-pontos, abrindo o passo
+//     (`- shell:`), em `staging.yml`, depois de CR, U+0085, U+2028 ou U+2029 no meio da linha, com TAB no recuo ou
+//     depois do `-` (com e sem continuação) e em lista aninhada (`- - shell:`, `-   - shell:`, continuação na coluna 11,
+//     e U+2028 antes do `#`); a de `- project:` entre aspas, com vários espaços depois do `-` e com TAB depois do `-`; e
+//     a chave explícita nas formas das fontes `explicita-*` (`? shell` e `: bash` embaixo, entre aspas, abrindo o
+//     passo, com TAB depois do `?` ou no recuo, `?` sozinho, com comentário, depois de separador, em lista aninhada,
+//     `-` e TAB antes do `?`, e `? node-version`). Medido também: `? shell`, `: bash` e `-e {0}` mais recuado são lidos
+//     como `bash -e {0}` pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0, sem erro, e o G5 lê `shell` e `:` com
+//     quebra de linha no meio (`\s*`); com TAB no recuo da chave o PyYAML 6.0.3 recusa, o `yaml` 2.9.0 lê o valor
+//     juntado, com erro, e o G5 lê `bash`; `- - shell: bash` e `-e {0}` embaixo é lido `bash -e {0}` pelos três e o G5
+//     lê `bash`. Outra forma de escrever uma dessas chaves pode existir sem fonte e passar: é pendência da B-144, não
+//     promessa deste teste. `caseKeyProblems` (REL-FIX-086 (AC7)) lê cada pedaço da linha física dividida em CR,
+//     U+0085, U+2028 e U+2029 (a linha acusada é a física, contada por LF); medido nas fontes `nv-*-no-meio-da-linha`,
+//     `nv-CR-s-longo`, `pc-CR-MAIUSCULA-no-meio`, `pc-U+2028-Capitalizada-no-meio`, `nv-dois-separadores` e
+//     `nv-chave-explicita-com-TAB-depois-do-?`; outra grafia depois de separador sem fonte é pendência da B-144. NÃO é
+//     lido: TAB no recuo da linha de continuação, no começo ou depois de espaços (medido com `shell:`: o PyYAML recusa
+//     e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}`); a chave em fluxo (`{ shell: sh }`); e as outras chaves que
+//     os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência
+//     B-144). Falsos positivos aceitos (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por
+//     `shell:`, `project:` ou `- project:` e seja seguida de linha mais recuada, ou que comece por `?` seguido de
+//     espaço, TAB ou fim; TAB no recuo antes de uma das quatro chaves em corpo de `run: |`. Como o runner do GitHub
+//     Actions lê a continuação, o separador, a chave explícita e o TAB no recuo NÃO foi conferido, e a regra reprova a
+//     forma de qualquer modo.
@@ -900,2 +911,2 @@ function nodeVersionFloor() {
-// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; desde a REL-FIX-092 o teste REL-FIX-079 (AC4) os reprova na linha
-// `shell:` de bloco e o teste REL-FIX-092 (AC12) reprova a chave explícita, `? shell` e `: bash`, em que o G5 também lê o valor).
+// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; desde a REL-FIX-092 os testes REL-FIX-079 (AC4) e REL-FIX-092
+// (AC12) os reprovam nas formas de `shell:` medidas listadas no item (x); outra forma sem fonte é pendência da B-144).
@@ -2510 +2521 @@ type ContinuationProblem = { file: string, line: number, key: string, text: stri
-const CONTINUATION_KEY = /^([ \t]*)(-[ \t]+)?(["']?)(persist-credentials|node-version|project|shell)\3[ \t]*:/
+const CONTINUATION_KEY = /^([ \t]*(?:-[ \t]+)*)(["']?)(persist-credentials|node-version|project|shell)\2[ \t]*:/
@@ -2527,2 +2538,2 @@ function continuationProblems(file: string, source: string): ContinuationProblem
-    const key = match[4]
-    const lead = match[1] + (match[2] ?? '')
+    const key = match[3]
+    const lead = match[1]
@@ -2890,5 +2901,4 @@ test('REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .yml e .yaml, or
-// REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086). (1) A continuação de valor da REL-FIX-079 passa a valer
-// também para `- project:` (G4, matriz de `e2e-cross-browser`) e `shell:` (G5 por passo e `defaults.run.shell`): a
-// chave abre a janela de `continuationProblems` como `persist-credentials:` e `node-version:` (também depois de
-// separador no meio da linha física), e o recuo da chave de `- project:` é o da letra depois do `- `. (2) `caseKeyProblems` lê cada pedaço da linha física dividida em CR, U+0085,
-// U+2028 e U+2029 (a linha acusada segue a física, contada por LF). Limites no item (x) acima.
+// REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086). (1) `continuationProblems` abre a janela também em
+// `project:` (G4, matriz de `e2e-cross-browser`) e `shell:` (G5 por passo e `defaults.run.shell`). (2) `caseKeyProblems`
+// lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029 (a linha acusada segue a física, contada por
+// LF). O que cada regra lê, o que foi medido (por fonte) e os limites estão no item (x) acima.
@@ -2958,0 +2969,9 @@ const SOURCES_092: Source092[] = [
+  // Iteração 3 (re-gate do @qa): lista aninhada (SEC-RF92-03) e `-` e TAB sem continuação e antes do `?` (Q1 e Q6).
+  { id: 'shell-lista-aninhada', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - shell: bash', `${P10}  -e {0}`] },
+  { id: 'shell-lista-aninhada-varios-espacos', group: 'B', detector: 'continuation', key: 'shell', lines: ['      -   - shell: bash', `${P14}-e {0}`] },
+  { id: 'shell-lista-aninhada-coluna-11', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - shell: bash', `${P10} -e {0}`] },
+  { id: 'shell-lista-aninhada-U+2028-antes-do-comentario', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - shell: bash\u{2028}# c'] },
+  { id: 'shell-hifen-e-TAB-sem-continuacao', group: 'B', detector: 'continuation', key: 'shell', lines: ['      -\tshell: bash', `${P8}run: echo ok`] },
+  { id: 'explicita-hifen-e-TAB', group: 'B', detector: 'explicit', key: '?', lines: ['      -\t? shell', `${P8}: bash`] },
+  { id: 'lista-aninhada-e-irma', group: 'C', detector: 'continuation', lines: ['      - - shell: bash', `${P10}run: echo ok`] },
+  { id: 'hifen-colado-na-chave', group: 'C', detector: 'continuation', lines: ['      - -shell: bash', `${P10}x`] },
```

#### Nomes de teste novos (8, exatos, na ordem em que rodam)

```text
REL-FIX-092 (AC1): continuation shell-lista-aninhada (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-lista-aninhada-varios-espacos (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-lista-aninhada-coluna-11 (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-lista-aninhada-U+2028-antes-do-comentario (burla, ci.yml) reprova
REL-FIX-092 (AC1): continuation shell-hifen-e-TAB-sem-continuacao (burla, ci.yml) reprova
REL-FIX-092 (AC12): explicit explicita-hifen-e-TAB (burla, ci.yml) reprova
REL-FIX-092 (AC2): continuation lista-aninhada-e-irma (controle, ci.yml) passa
REL-FIX-092 (AC2): continuation hifen-colado-na-chave (controle, ci.yml) passa
```

#### Mutantes da iteração 3 (candidato, arquivo isolado, um por vez, trecho único com contagem 1 conferida por script; vermelhos de 745)

| Mutante | Troca | Vermelhos |
|---|---|---|
| M1 / M2 | tira `project` / `shell` de `CONTINUATION_KEY` | 17 / 49 |
| M3 | `keyIndent = continuationIndent(text)` (sem o começo inteiro) | 145 |
| M4 | `(?:-[ \t]+)*` vira `(?:- )*` | 6 |
| M5 / M6 | aspas vazias / `\2:` sem espaço antes | 3 / 3 |
| M7 | `<= keyIndent` vira `<` | 147 |
| M8 / M9 / M10 / M10b | caixa sem dividir / só CR / CR e U+2028 / sem U+0085 | 9 / 5 / 3 / 1 |
| M11 / M12 / M13 | `trimStart` / `\?[ ]+` / `\? ` | 1 / 2 / 2 |
| M14 | chave = `match[2]` (aspas) | 68 |
| M15 / M16 | mensagem sem G4 e G5 / linha de caixa + 2 | 1 / 20 |
| M17 / M18 / M19 / M20 | continuação sem pedaços / só CR / sem U+0085 / só o 1.º pedaço | 4 / 3 / 1 / 4 |
| M21 / M22 | recuo só de espaços / `-` só com espaços | 4 / 4 |
| M23 | TAB não reprova a linha | 4 |
| M24 / M25 | `[ ]*:` / `["]?` | 1 / 1 |
| M26 / M27 / M28 / M29 / M30 | `EXPLICIT_KEY`: sem TAB no recuo / sem `-` / só espaço depois do `?` / sem fim / sem terminação | 1 / 3 / 2 / 1 / 1 |
| M31 / M32 / M37 | explícita: sem dividir / só CR / só o 1.º pedaço | 5 / 4 / 5 |
| M33 / M34 / M35 / M36 | explícita: linha + 2 / sem `<U+XXXX>` / `CONTINUATION_FIX` sem o TAB / um `-` só | 2 / 1 / 1 / 1 |
| **M38** | `CONTINUATION_KEY` com um `-` só (`(?:-[ \t]+)?`, a SEC-RF92-03) | 4 |
| **M39 (Q1)** | TAB só no recuo, não depois do `-` (`/^[ \t]*\t/.test(lead)`) | 1 |
| **M40 (Q6)** | `EXPLICIT_KEY` com `-` só seguido de espaços | 1 |
| **M41** | começo aceita `-` colado (`[ \t-]*`) | 1 |

42 de 42 mortos (script `po-b123/i3/tools/mut3.py`).

#### Totais e numstat esperados

| Onde | Isolado sobre `5d7b0cc` (medido) | Regra |
|---|---|---|
| `ci-workflows.test.ts` | 624 → **745** | arquivo do `main` no momento + 121 |
| pasta `guardrails/` | 1008 → **1129** | pasta do `main` no momento + 121 |
| `npm test` | 2539 → **2660** | **base do `main` no momento + 121** |
| numstat contra `5d7b0cc` | **273 `+` e 15 `-`** | as mesmas 15 linhas `-` da iteração 2 |
| numstat contra `3cef6d9` | **54 `+` e 35 `-`** | o commit da iteração 3 do `@dev` |

Conta, não execução: o `main` em `d471b5f` tem 2550 (aviso do orquestrador). Com a B-131 (+2) antes, a base seria 2552 e o esperado **2673**. Vale a regra, medida pelo `@dev` no T1.

#### Critérios da iteração 3

- **AC1:** as 56 fontes ganham 5 (`shell-lista-aninhada`, `shell-lista-aninhada-varios-espacos`, `shell-lista-aninhada-coluna-11`, `shell-lista-aninhada-U+2028-antes-do-comentario`, `shell-hifen-e-TAB-sem-continuacao`), total **61**.
- **AC2:** 20 + `lista-aninhada-e-irma` e `hifen-colado-na-chave`, total **22**.
- **AC12:** 14 + `explicita-hifen-e-TAB`, total **15** fontes B.
- **AC9:** **273 `+` e 15 `-`** contra `5d7b0cc`; arquivo 624 → 745.
- **AC11:** base + 121.

#### Regra de parada da iteração 3 (escrita por decisão do orquestrador)

O re-gate do `@qa` **só devolve** por:

- **regressão:** um dos 745 nomes some ou fica vermelho, total fora de "base + 121", `lint`, `typecheck` ou "Piso de cobertura" vermelhos, ou linha acusada por `5d7b0cc`, `f1be0af` ou `3cef6d9` que deixa de ser acusada;
- **teste afrouxado:** linha `-` fora das 35 deste diff, `skip`, `todo`, `only`, fonte B virando C;
- **texto diferente do fixado** acima, letra a letra;
- **mutante da tabela vivo** (M1 a M41 e M10b);
- **frase falsa como escrita:** uma forma **enumerada** na lista "O que foi medido" que não reprova, ou uma frase de "O que a regra faz" que o código desminta.

**Variante nova da classe sem frase falsa** (outra forma de escrever a chave, sem fonte) **não bloqueia** e vai para a B-144. **Não há iteração 4.** Se o re-gate devolver, o orquestrador decide entre retirar a parte que falhou e levar o caso ao dono.

#### Linha B-144 (texto atualizado; substitui os anteriores)

"| B-144 | Guardrails de texto dos workflows depois da `REL-FIX-092` (B-123 e B-140), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. (1) Continuação de valor em outras chaves que os guardrails leem só na linha: `options: --user 1001` do `container:` de `e2e-public` seguido de linha mais recuada com `x` passa (medido pelo `@po` em cópias de `5d7b0cc`: 624/624 na base, 703/703 com o protótipo do `@sm`, 708/708 e 737/737 nas iterações 1 e 2; o PyYAML 6.0.3 lê `--user 1001 x`, medido pelo `@sm`); `image:`, `uses:` e `working-directory:` não medidos. (2) A chave em fluxo (`{ shell: sh }`) não é lida pela regra da `REL-FIX-079`; as formas em fluxo medidas já reprovam pelo `REL-FIX-073 (AC1)` (575/624 na base); falta procurar forma em fluxo que passe. (3) Alternativa W da B-140: reprovar CR, U+0085, U+2028 e U+2029 em toda linha de workflow (0 nos 7 de hoje; não prototipada). (4) TAB no recuo da linha de continuação (`shell: bash` ou `- - shell: bash` e `-e {0}` com TAB na coluna 0, ou dois espaços e TAB) passa na iteração 3 da `REL-FIX-092` (745/745); o PyYAML 6.0.3 recusa e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}` (limite declarado). (5) Outras formas de escrever `shell:`, `- project:`, `persist-credentials` ou `node-version` sem fonte de teste: a `REL-FIX-092` enumera no comentário as formas medidas e declara que outra forma sem fonte é pendência daqui (cada gate da `REL-FIX-092` achou uma variante: separador no meio da linha, chave explícita, TAB no recuo, lista aninhada). (6) Mutantes equivalentes do gate do `@qa` da `REL-FIX-092` (último pedaço em vez do primeiro; aspas de fechamento independentes). Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-123 (REL-FIX-092) | 0,15 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |"

**Trocas para as linhas B-123 e B-140** (no texto proposto pelo gate do `@qa`; quem aplica é o orquestrador, depois do re-gate):

- "+ 84" e "+ 113" passam a "**+ 121**"; "708" e "737" passam a "**745**"; "2623" e "2652" passam a "**2660**"; "157 linhas `+` e 14 `-`" e "254 `+` e 15 `-`" passam a "**273 `+` e 15 `-`**"; "22 mutantes" e "38 mutantes" passam a "**42 mutantes**".
- Na B-123, acrescentar: "Iteração 3 (decisão do orquestrador na escalada): lista aninhada (`- - shell:`) fechada; as frases de cobertura passaram a enumerar as formas com fonte, e outra forma sem fonte vai para a B-144."
- O resumo do gate será o do re-gate da iteração 3.

#### Não conferido (iteração 3)

- `lint`, `typecheck` e `npm test` da **raiz** do repositório (rodei no `web/` da cópia; a raiz só delega); `check:migrations`, `check:predeploy` e CI do PR.
- O total do `main` com a B-131 (2673 é conta).
- Como o runner do GitHub Actions lê as formas.
- O valor lido pelos leitores nas variantes do ataque além de N15, N25 e `- - shell: sh`: das outras registrei só se o PyYAML recusa (recusa R02, R03, R07, R10, R12 e R13) e quantos erros o `yaml` 2.9.0 acusa.
- Lista aninhada em `defaults.run` e no `include` da matriz (não são listas no YAML de hoje).

## Validação do `@po` (Pax, 2026-12-14)

**Como validei:** leitura da story inteira e do `validate-next-story`; cópias `git archive` fora da árvore (base `5d7b0cc`, protótipo do `@sm` e protótipo final do `@po`), `web/node_modules` por link só nas cópias; os blocos de texto da story conferidos por script contra o arquivo do `@sm` (Parte 2 igual ao fim do arquivo; as 50 linhas do diff da Parte 1 presentes no `git diff -U0`) e regerados a partir do protótipo final. Medido por mim: base 624/624, pasta 1008/1008, `npm test` 2539/2539 com "Piso de cobertura: OK."; protótipo do `@sm` 703/703 e `numstat` 148/13; protótipo final 708/708, pasta 1092/1092, `npm test` 2623/2623 com "Piso de cobertura: OK.", `lint` e `typecheck` do `web/` com saída 0, `guardrails-sem-import` 3/3, 22 de 22 mutantes mortos, 60 de 708 vermelhos antes do conserto, 708 nomes distintos e os 624 de hoje presentes, 0 caractere invisível literal. Leitores: PyYAML 6.0.3 (Python puro e libyaml) e `yaml` 2.9.0 de `web/node_modules`, só nas sondas.

### Ataque ao protótipo do `@sm` (formas na posição real do `ci.yml` da cópia; base / `@sm` / final)

| Forma | Resultado | Destino |
|---|---|---|
| **A2**: `- name: Shell extra` (ou `timeout-minutes: 5`), CR, U+0085, U+2028 ou U+2029 e `shell: bash` na **mesma linha física**, `-e {0}` embaixo (passo de `e2e-public`) | **624/624 / 703/703 / 579/708** nos 4 separadores; PyYAML e libyaml leem `bash -e {0}`; `yaml` 2.9.0 dá 1 erro e não lê o `shell`; com `shell: sh` no mesmo lugar o G5 da base reprova (o G5 lê o valor depois do separador) | **burla da mesma classe, fechada na story**: a chave é procurada em cada pedaço da linha (`text.split(DUP_KEY_BREAK)`), 4 fontes B, 1 controle, M17 a M21 |
| A2 sem continuação (o separador e `shell: bash` na mesma linha) | 624 / 703 / reprova no final | coerente com a regra (separador na linha da chave reprova); declarado na frase "a linha reprova pelo separador" |
| `shell: bash` do `defaults.run` depois de separador, `-e {0}` embaixo | já reprova na base (623/624, `REL-FIX-002`) | nada |
| `persist-credentials: false` ou `node-version:` depois de separador, continuação embaixo | já reprova na base (544/624 e 561/624, G2 e G3) | nada |
| `-`, TAB e `shell: bash` abrindo o passo, com ou sem continuação | já reprova na base (543/624; PyYAML e libyaml recusam) | nada |
| continuação com recuo 13 (`- project:`) e 9 (`shell:` por passo) | 624 / reprova / reprova | nada (fechada pelo protótipo) |
| continuação com TAB na coluna 0 | já reprova na base (622/624) | nada |
| `shell:` em fluxo (`- { name: ..., run: echo ok, shell: bash` com CR, U+2028 ou U+2029 e `# c`, `}` na linha ou embaixo; e com continuação) | já reprova na base (575/624, `REL-FIX-073 (AC1)`) | limite declarado ("NÃO é lido: a chave em fluxo"); B-144 |
| `- { project: chromium-tablet-smoke }` | já reprova na base (622/624, G4) | nada |
| `"\x73hell": bash` e `"\x4eODE-VERSION"` (escape em aspas duplas) | já reprova na base (563/624, `REL-FIX-030`) | nada |
| `? NODE-VERSION` entre CRs | 624/624 / reprova (668/703) / não refeito no final (o `caseKeyProblems` final é o do `@sm`) | nada |
| `options: --user 1001` do `container:` com `x` embaixo (D6) | **624 / 703 / 708** (passa nos três) | limite declarado; **B-144** |

Nenhuma outra burla da classe achada nas formas acima; o que não tentei está em "Não conferido".

### Checklist de 10 pontos (`story-lifecycle`)

| # | Item | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (problema em linguagem simples e no código) | OK |
| 3 | ACs testáveis | OK depois dos ajustes (contagens, nomes com o AC certo, mutantes medidos) |
| 4 | Escopo (dentro e fora) | OK; fora de escopo aponta a B-144 |
| 5 | Dependências | OK (B-121, B-126 no `main`; B-130, B-124 e B-129 em outros arquivos) |
| 6 | Estimativa | OK (0,2 d, palpite declarado) |
| 7 | Valor | OK (baixa prioridade, teórico, declarado) |
| 8 | Riscos | OK (acrescido o do separador na linha da chave) |
| 9 | Critério de pronto | OK (AC11 e regra de parada) |
| 10 | Alinhamento com o plano | OK (divergências 1 a 9 listadas; linhas propostas abaixo) |

Achados que **corrigi na story** (antes eram: burla aberta, nome de teste com AC errado e frase quebrada): (a) A2, burla da mesma classe; (b) os nomes do laço diziam `(AC1)`/`(AC2)` para as fontes de caixa (AC5 na story) e `(AC5)` para o teste de QB1 e QB3 (AC6 na story); (c) a frase do item (x) "que a REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:`, mas que, antes do `#` de um `shell:` ..., CR, U+2028 e U+2029 reprovam pelo teste REL-FIX-079 (AC4) desde a REL-FIX-092" ficava com um "mas" sem sentido e omitia `- project:` e `shell:`; (d) "(outras chaves além de ...)" repetia "outras chaves"; (e) a janela "sem dividir a linha física (por LF)" ficaria imprecisa com a busca por pedaços: passou a "(por LF) para a janela"; (f) o comentário da `shellValue` dizia "os reprova" sem dizer que é só na linha de bloco.

**Nota: 9/10. Decisão: GO.** Status: Draft → **Ready**. Confiança: alta (todo número desta seção é de saída de comando; o que não rodou está em "Não conferido"). O ponto que falta para 10: o comportamento do runner do GitHub Actions não foi conferido (fora do alcance desta story).

### Decisões D1 a D9

- **D1 (juntar B-123 e B-140): juntar.** Medido junto: 708/708, 2623/2623, 22 mutantes; mesmo arquivo; a B-140 sozinha não foi medida (não precisa).
- **D2 (como fechar o separador no meio da linha): A, dividir `caseKeyProblems`, mais a busca da chave por pedaço na continuação (ajuste do `@po`).** Medido: as 7 formas da B-140 reprovam (35 vermelhos cada) e as 4 do A2 também (129 cada); 0 achado nos 7 workflows. A regra larga W (separador em toda linha) não foi prototipada; ela fecharia a classe para qualquer chave e guardrail e vai para a **B-144** como candidata.
- **D3 (linhas `-`): aceitar 14** (13 do `@sm` e 1 do `@po`, a primeira linha da frase do item (x) reescrita), todas código ou comentário, nenhuma dentro de teste ou asserção (conferido no diff).
- **D4 (largura da chave): aceitar** aspas, espaço antes dos dois-pontos e vários espaços depois do `- ` (M4, M5 e M6 mortos; 0 achado).
- **D5 (provar dentro do teste que a burla engana G4 e G5): não.** A prova fica na medição da story (base 624/624 nas formas reais).
- **D6 (outras chaves): fora; B-144.** `options:` medido (passa nas três versões); `image:`, `uses:`, `working-directory:` não medidos.
- **D7 (mensagem "chave de input"): manter** `CASE_KEY_FIX` (a B-140 já registra o custo; sem frase falsa).
- **D8 (estimativa): 0,2 d** (palpite, não medido).
- **D9 (matriz de fontes): manter as 13 variantes por chave** e acrescentar as 5 fontes do ataque (84 testes).

`[AUTO-DECISION]` A2 fechada na story em vez de ir para o plano → motivo: é da mesma classe (continuação em linha que o G5 lê), o conserto é 1 linha de código já medida, e deixá-la faria a frase "o teste REL-FIX-079 (AC4) reprova também a continuação de ... `shell:` (G5 por passo ...)" ser falsa no `main`.
`[AUTO-DECISION]` Nomes do laço com `ac = detector === 'case' ? 5 : ...` e o teste de QB1 e QB3 com `(AC6)` → motivo: nome de teste que cita o AC errado é frase falsa (lição da B-122).

## Texto proposto para o plano

O orquestrador edita `docs/plano-conclusao-2026-12.md` (o `@po` não edita o plano nem o `STATUS`).

**Linha B-123** (acrescentar antes de " Baixa prioridade |"):

- " Story `REL-FIX-092` (Ready em 2026-12-14, validada pelo `@po` com nota 9/10; junta a B-140): protótipo final medido em cópia de `5d7b0cc`: arquivo 624 → 708, pasta 1008 → 1092, `npm test` 2539 → 2623 (base do `main` + 84); 157 linhas `+` e 14 `-` em código e comentário, nenhuma dentro de teste; 22 mutantes mortos; 60 de 708 vermelhos antes do conserto. Medido pelo `@sm` na base: a continuação de `- project:` (`x` embaixo), do `shell:` do `defaults.run` e do `shell:` por passo (G5, antes "não medido") passa nos testes de hoje (624/624) e os três leitores leem `chromium-tablet-smoke x` e `bash -e {0}`; CR, U+2028 e U+2029 antes do `#` do `shell:` passam; U+0085 e todo separador na linha de `- project:` já reprovam; o recuo da chave de `- project:` é o da letra depois do `- `. Ataque do `@po`: `shell: bash` depois de CR, U+0085, U+2028 ou U+2029 no meio da linha física, com `-e {0}` embaixo, passava na base e no protótipo do `@sm` (624/624 e 703/703; o G5 lê `bash`, o PyYAML e o libyaml leem `bash -e {0}`, o `yaml` 2.9.0 dá 1 erro); fechado na story (a chave também abre a janela num pedaço da linha depois do separador). O resto vai para a B-144."
- Na coluna de dependência: "B-121" → "B-121, B-126 (mesclada)".
- Na coluna de critério: acrescentar "; no CI do PR, o total do "Quality Gates" é o da base do main mais 84 e "Piso de cobertura: OK."".

**Linha B-140** (acrescentar antes de " Baixa prioridade (teórico) |"):

- " Incluída na story `REL-FIX-092` (D1 e D2 do `@po`, 2026-12-14): `caseKeyProblems` divide a linha física em CR, U+0085, U+2028 e U+2029 e lê cada pedaço; as sete formas reprovam (refeito pelo `@po` no protótipo final: 35 vermelhos em cada, o `REL-FIX-086 (AC7)` real entre eles), mais as fontes com TAB depois do `?` e com espaço no fim da linha (QB1 e QB3 mortos; o mutante sem U+0085 também). Posição importa: `PERSIST-CREDENTIALS: true` depois de CR na linha `fetch-depth: 0` (antes da chave) o G2 de hoje já reprova (80 vermelhos, medido pelo `@sm`). A regra larga (separador em toda linha) não foi prototipada e foi para a B-144; a mensagem "chave de input" fica (D7)."
- Na coluna de dependência: "B-126" → "B-126 (mesclada)".

**Linha nova B-144** (depois da última linha da tabela de pendências):

"| B-144 | Guardrails de texto dos workflows depois da `REL-FIX-092` (B-123 e B-140), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. (1) Continuação de valor em outras chaves que os guardrails leem só na linha: `options: --user 1001` do `container:` de `e2e-public` seguido de linha mais recuada com `x` passa nos testes de hoje (medido pelo `@po` em cópias de `5d7b0cc`: 624/624 na base, 703/703 com o protótipo do `@sm` e 708/708 com o da `REL-FIX-092`; o PyYAML 6.0.3 lê `--user 1001 x`, medido pelo `@sm`); `image:`, `uses:` e `working-directory:` não medidos. (2) A chave em fluxo (`{ shell: sh }`) não é lida pela regra da `REL-FIX-079`; as formas em fluxo medidas pelo `@po` (passo `- { name: ..., run: echo ok, shell: bash` com CR, U+2028 ou U+2029 e `# c`, com `}` na mesma linha ou embaixo, e com continuação) já reprovam na base pelo `REL-FIX-073 (AC1)` (575/624); falta procurar forma em fluxo que passe. (3) Alternativa W da B-140: reprovar CR, U+0085, U+2028 e U+2029 em toda linha de workflow (0 nos 7 workflows de hoje, medido pelo `@sm`; não prototipada), que fecharia o separador para qualquer chave e qualquer guardrail. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-123 (REL-FIX-092) | 0,15 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |"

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

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, TDD. Worktree `wt-b123`, branch `local/b123`, base `5d7b0cc`. Node v22.23.5; `web/node_modules` por link temporário ao do repositório principal, removido antes de cada commit e no fim.

**Como apliquei:** por script, a partir dos blocos da story (o bloco `diff` da Parte 1 aplicado hunk a hunk, conferindo cada linha `-` contra a base; o bloco `ts` da Parte 2 acrescentado depois de uma linha em branco). Nenhum texto redigitado. O arquivo resultante é idêntico, byte a byte (`cmp`), ao protótipo final do `@po`.

**Números (todos de saída de comando):**

| Passo | Medido |
|---|---|
| Base (`5d7b0cc`) | arquivo 624/624; pasta de guardrails 1008/1008; `npm test` da raiz 2539/2539, "Piso de cobertura: OK."; `lint` e `typecheck` da raiz com saída 0 |
| Vermelho (só a Parte 2) | 60 de 708 vermelhos: 49 `(AC1)`, 1 `(AC3)`, 8 `(AC5)`, 2 `(AC4)`; nenhum teste fora da REL-FIX-092 vermelho |
| Verde (Parte 1 e Parte 2) | arquivo 708/708; pasta 1092/1092; `guardrails-sem-import.test.ts` 3/3 |
| Diff | `git diff --numstat 5d7b0cc`: 157 `+` e 14 `-` no arquivo de teste; as 14 `-` iguais às da Parte 1 e as 157 `+` iguais às da Parte 1 mais a linha em branco e a Parte 2 |
| Nomes | 708 nomes, 708 distintos; 0 dos 624 da base faltando; os 84 novos iguais à lista de "Textos exatos", na ordem |
| Mutantes (cópia `git archive`, arquivo isolado, um por vez, trecho com contagem 1) | 22 de 22 mortos, com as contagens da tabela: M1 16, M2 36, M3 129, M4 1, M5 2, M6 1, M7 131, M8 9, M9 5, M10 3, M10b 1, M11 1, M12 2, M13 2, M14 54, M15 1, M16 20, M17 4, M18 3, M19 1, M20 4, M21 4; vermelhos nos ACs que a story nomeia (AC1: M1 a M6 e M17 a M21; AC2: M3 e M7; AC4: M15 e M16; AC5: M8, M9, M10, M10b, M12, M13 e M16; AC6: M11, M12 e M13); o teste real `REL-FIX-079 (AC4)` vermelho com M3 e com M7; arquivo restaurado 708/708 |
| Falso positivo | 0 achado nos 7 workflows reais: os testes reais `REL-FIX-079 (AC4)` e `REL-FIX-086 (AC7)` verdes (708/708), sem editar workflow |
| Gate da raiz | `npm run lint` 0; `npm run typecheck` 0; `npm test` 2623/2623, 0 falha, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos ativos) |
| Invisíveis (Cf, Zs fora de U+0020, Zl, Zp, CR) | 0 no arquivo de teste e 0 na story |

**Desvios dos textos exatos:** nenhum.

**Observação (sem mudança, fora das linhas permitidas):** o nome do teste real `REL-FIX-079 (AC4): nenhuma chave persist-credentials nem node-version dos workflows tem linha de continuação` segue verdadeiro (o teste agora cobre também `project` e `shell`, e o nome não diz que cobre só aquelas); não foi editado (D3 e AC9).

**Não conferido pelo `@dev`:** as 21 formas reais (17 do `@sm` e 4 do ataque A2) na posição real do `ci.yml` (T5, fica com o `@qa`); leitores YAML (PyYAML, libyaml, `yaml`); runner do GitHub Actions; `check:predeploy`; CI do PR; E2E; build; CodeRabbit (CLI só no WSL do dono).

**IDS:** REUSE. O texto é o fixado na story; usa `continuationProblems`, `caseKeyProblems`, `scanWorkflows`, `withWorkflowSource`, `workflowLineCount`, `DUP_KEY_BREAK`, `FOLDED_CO`, `FOLDED_NODE` e `DUP_PC` existentes; nenhum arquivo novo.

### Iteração 2 (`@dev`, 2026-12-14)

Aplicado por script o bloco `diff` de "Diff exato da iteração 2 contra `f1be0af`" (hunk a hunk, cada linha `-` conferida contra `f1be0af`); nenhuma letra redigitada. Antes, conferi o candidato do `@po` (`po-b123/i2/cand`): cópia do repositório em que, fora artefatos gerados (cobertura e `tsbuildinfo`), só o arquivo de teste difere; `.github/` igual.

- [x] Vermelho antes do verde: o texto novo com `CONTINUATION_KEY` e `continuationProblems` de `f1be0af` (4 hunks de código pulados) deixa **7 de 737** vermelhos: as 5 fontes B de TAB no recuo (`shell-TAB-no-recuo`, `shell-TAB-no-recuo-sem-continuacao`, `shell-hifen-e-TAB`, `shell-hifen-espaco-e-TAB`, `project-hifen-e-TAB`), o falso positivo `corpo-de-run-TAB-shell` e o teste `(AC13)`.
- [x] Verde: arquivo **737/737**; pasta de guardrails **1121/1121**; `guardrails-sem-import.test.ts` 3/3. O arquivo é idêntico (`cmp`) ao do candidato do `@po`.
- [x] Diff: `git diff -U0 f1be0af` igual, linha a linha e com os cabeçalhos de hunk, ao bloco da story; `numstat` **114 `+` e 18 `-`** contra `f1be0af` e **254 `+` e 15 `-`** contra `5d7b0cc`.
- [x] Nomes: 737, todos distintos; 0 faltando dos 624 da base e dos 708 da iteração 1; os 29 novos iguais à lista, na ordem; 0 `skip`, `todo` ou `only`; 0 TAB literal no arquivo.
- [x] Mutantes (cópia `git archive` de `3cef6d9`, arquivo isolado, um por vez, trecho com contagem 1; script adaptado de `po-b123/i2/tools/mut2.py`): **38 de 38 mortos**, contagens iguais à tabela: M1 17, M2 44, M3 138, M4 4, M5 3, M6 3, M7 140, M8 9, M9 5, M10 3, M10b 1, M11 1, M12 2, M13 2, M14 63, M15 1, M16 20, M17 4, M18 3, M19 1, M20 4, M21 4, M22 3, M23 3, M24 1, M25 1, M26 1, M27 2, M28 2, M29 1, M30 1, M31 5, M32 4, M33 2, M34 1, M35 1, M36 1, M37 5.
- [x] Falso positivo: 0 nos 7 workflows reais (os testes reais `REL-FIX-079 (AC4)`, `REL-FIX-086 (AC7)` e `REL-FIX-092 (AC12)` verdes, sem editar workflow).
- [x] Gate da raiz: `npm run lint` 0; `npm run typecheck` 0; `npm test` **2652/2652**, 0 falha, "Piso de cobertura: OK." (base 2539 + 113); `npm run check:migrations` PASS (45 arquivos ativos).
- [x] Invisíveis (Cf, Zs fora de U+0020, Zl, Zp, CR): 0 no teste e 0 na story.

**Desvios dos textos exatos:** nenhum.

**Não conferido pelo `@dev` (iteração 2):** as formas reais na posição do `ci.yml` (ataque do `@po` e do `@qa`); leitores YAML; runner do GitHub Actions; corpus de 91.630 fontes do `@qa`; `check:predeploy`; CI do PR; E2E; build; CodeRabbit (CLI só no WSL do dono).

### Iteração 3 (`@dev`, 2026-12-14)

Aplicado por script o bloco `diff` de "Diff exato da iteração 3 contra `3cef6d9`" (hunk a hunk, cada linha `-` conferida contra `3cef6d9`); nenhuma letra redigitada. O arquivo é idêntico (`cmp`) ao do candidato do `@po` (`po-b123/i3/cand`), e o `git diff -U0 3cef6d9` é igual ao `po-b123/i3/i3-body.diff` e ao bloco da story (story e candidato não divergem).

- [x] Vermelho antes do verde: o texto novo com `CONTINUATION_KEY` e `key`/`lead` de `3cef6d9` (2 hunks de código pulados) deixa **4 de 745** vermelhos: `shell-lista-aninhada`, `shell-lista-aninhada-varios-espacos`, `shell-lista-aninhada-coluna-11` e `shell-lista-aninhada-U+2028-antes-do-comentario`.
- [x] Verde: arquivo **745/745**; pasta de guardrails **1129/1129**; `guardrails-sem-import.test.ts` 3/3.
- [x] Diff: `numstat` **273 `+` e 15 `-`** contra `5d7b0cc` e **54 `+` e 35 `-`** contra `3cef6d9`.
- [x] Nomes: 745, todos distintos; 0 faltando dos 624 da base, dos 708 de `f1be0af` e dos 737 de `3cef6d9`; os 8 novos iguais à lista, na ordem; 0 `skip`, `todo` ou `only`; 0 TAB literal.
- [x] Mutantes (cópia `git archive` de `2d15cf5`, arquivo isolado, um por vez, trecho com contagem 1; script adaptado de `po-b123/i3/tools/mut3.py`): **42 de 42 mortos**, contagens iguais à tabela: M1 17, M2 49, M3 145, M4 6, M5 3, M6 3, M7 147, M8 9, M9 5, M10 3, M10b 1, M11 1, M12 2, M13 2, M14 68, M15 1, M16 20, M17 4, M18 3, M19 1, M20 4, M21 4, M22 4, M23 4, M24 1, M25 1, M26 1, M27 3, M28 2, M29 1, M30 1, M31 5, M32 4, M33 2, M34 1, M35 1, M36 1, M37 5, **M38 4, M39 1, M40 1, M41 1**.
- [x] Falso positivo: 0 nos 7 workflows reais (os testes reais `REL-FIX-079 (AC4)`, `REL-FIX-086 (AC7)` e `REL-FIX-092 (AC12)` verdes, sem editar workflow).
- [x] Gate da raiz, base `5d7b0cc`: `npm run lint` 0; `npm run typecheck` 0; `npm test` **2660/2660**, 0 falha, "Piso de cobertura: OK." (2539 + 121); `npm run check:migrations` PASS (45 arquivos ativos).
- [x] Invisíveis (Cf, Zs fora de U+0020, Zl, Zp, CR): 0 no teste e 0 na story.

**Desvios dos textos exatos:** nenhum.

**Não conferido pelo `@dev` (iteração 3):** as formas do ataque na posição real do `ci.yml`; leitores YAML; corpus de 91.630 fontes do `@qa`; runner do GitHub Actions; total sobre o `main` atual (medi só sobre `5d7b0cc`); `check:predeploy`; CI do PR; E2E; build; CodeRabbit (CLI só no WSL do dono).

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Iteração 1: Parte 1 (14 linhas trocadas e parágrafo novo do item (x)) e Parte 2 (bloco do fim). Iteração 2: diff exato contra `f1be0af` (frases da DOC-RF92-01, `CONTINUATION_KEY` e `continuationProblems` com TAB, `CONTINUATION_FIX`, fontes novas, `explicitKeyProblems` e testes AC12 e AC13). Iteração 3: diff exato contra `3cef6d9` (`CONTINUATION_KEY` com começo de linha num grupo só, 8 fontes novas, comentários reescritos por enumeração). Contra `5d7b0cc`: 273 `+` e 15 `-` |
| `docs/stories/REL-FIX-092.guardrails-de-workflow-reprovam-continuacao-de-project-e-shell-e-chave-depois-de-separador.md` | Status InReview, tarefas, Dev Agent Record (iterações 1, 2 e 3), File List e Change Log |

## QA Results

**Revisor:** `@qa` (Quinn), 2026-12-14, iteração 1, cabeça `ed9082b` sobre `5d7b0cc`. Gate: `docs/qa/gates/REL-FIX-092-guardrails-de-workflow-reprovam-continuacao-de-project-e-shell-e-chave-depois-de-separador.yml`.

**Decisão: CONCERNS com retorno ao `@dev`** (iteração 1 de no máximo 2), pela regra de parada desta story: burla da mesma classe aberta e frase falsa no `main`. Status mantido em InReview.

**Conferido por execução (cópias `git archive` fora da árvore):**

| Item | Medido |
|---|---|
| Diff | `numstat` 157 `+` e 14 `-` no arquivo de teste, mais a story; nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/`, `.claude/`, plano ou STATUS |
| Texto | Parte 1 (45 linhas `-`/`+`) e Parte 2 (125 linhas) iguais, na ordem, ao `git diff -U0` (script) |
| Nomes | 708, 708 distintos; os 624 da base presentes e na mesma ordem; os 84 novos iguais à lista; 0 `skip`, `todo` ou `only` |
| Vermelho antes do verde | 60 de 708 (49 AC1, 8 AC5, 2 AC4, 1 AC3) |
| Formas reais (21) | base 624/624 em todas; cabeça 579/708 nas 14 de `shell:`, `- project:` e A2 e 673/708 nas 7 da B-140 (os testes reais entre os vermelhos) |
| Mutantes | 22 de 22 com as contagens da tabela; próprios: 6 mortos, O2 (TAB antes dos dois-pontos) e O3 (só aspas duplas) vivos, 2 equivalentes |
| Regressão base × cabeça | 0 em 91.630 fontes geradas (toda linha e chave acusada na base é acusada na cabeça) |
| Falso positivo nos 7 workflows | 0 |
| Gate local | `lint` 0, `typecheck` 0, `npm test` 2623/2623 com "Piso de cobertura: OK." (base 2539, +84), `check:migrations` PASS; pasta 1092/1092; `guardrails-sem-import` 3/3 |
| `main` no momento | `origin/main` local `0e92097`: 2545/2545; com este arquivo, 2629/2629 (2545 + 84), `lint` e `typecheck` 0 |
| Invisíveis e PII | 0 no teste, na story e no gate; sem PII |

**Achados:**

- **SEC-RF92-01 (low, volta ao `@dev`):** num passo de `e2e-public`, `? shell`, `: bash` e `-e {0}` embaixo passam na cabeça (708/708) e na base (624/624). O G5 lê o valor nessa forma (com `: sh` a base reprova pelo G5) e os três leitores leem `bash -e {0}` sem erro. Também passam `? "shell"`, `- ? shell`, uma linha em branco antes da continuação, `? shell # k`, `?` e TAB, e `: bash` com CR, U+2028 ou U+2029 e `# c`.
- **SEC-RF92-02 (low, volta junto):** TAB no recuo da linha da chave (8 espaços e TAB; `-` e TAB; `- ` e TAB) com `-e {0}` embaixo também passa. O G5 lê o valor, o PyYAML e o libyaml recusam e o `yaml` 2.9.0 lê `bash -e {0}` com erro. O `-` e TAB do `@po` (543/624) dependia da posição: no fim de `e2e-public` a forma passa.
- **DOC-RF92-01 (low):** por causa da SEC-RF92-01, ficam falsas as frases "reprova também a continuação de ... `shell:` (G5 por passo ...)", "Antes do `#` de `shell:`, CR, U+2028 e U+2029 reprovam", o parêntese "inclusive antes do `#` de um `shell:` por passo" e "os reprova na linha de bloco desde a REL-FIX-092" (`shellValue`).
- **TEST-RF92-01 (low):** O2 e O3 vivos; faltam fontes com `shell`, TAB e `:` e com aspas simples.
- **INFO-RF92-01:** o nome do teste real `REL-FIX-079 (AC4): nenhuma chave persist-credentials nem node-version ...` é estreito, mas verdadeiro: o teste garante o que o nome diz e mais, e renomear mudaria um dos 624 nomes, o que conta como regressão. Não pede retorno.

**Conserto candidato** (medido só em cópia, não é texto fixado): `CONTINUATION_KEY` aceita `?` e TAB, e a chave explícita ou o TAB no recuo reprovam a linha da chave. Arquivo 708/708; as 13 burlas e as 21 formas reprovam. Sobre ele não rodaram `lint`, `typecheck`, `npm test` nem mutantes. O `@po` decide entre fechar e declarar o limite.

**Não conferido:** runner do GitHub Actions, outras versões dos leitores, CI do PR, E2E, build, `check:predeploy`, CodeRabbit e o total com a B-124 (fora do `origin/main` local).

### Re-gate (iteração 2, `@qa`, 2026-12-14, cabeça `b644900`)

**Decisão: CONCERNS, escalada ao orquestrador** (a iteração 2 era a última; não há iteração 3). **Não libera a mescla.** Status mantido em InReview.

**Burla nova da mesma classe (SEC-RF92-03, low).** Ela já passava na base e segue aberta na cabeça. Num passo novo no fim de `e2e-public`, a linha `      - - shell: bash` (passo escrito como lista aninhada) seguida de `            -e {0}` deixa o arquivo 737/737 na cabeça e 624/624 na base.
- O G5 lê o valor: com `sh` no lugar, a base reprova pelo G5 (623/624).
- PyYAML 6.0.3, libyaml e `yaml` 2.9.0 leem o passo como `[{shell: "bash -e {0}"}]`, sem erro.
- Também passam `-   - shell: bash` com continuação e `- - shell: bash` com U+2028 e `# c` (o `yaml` lê o separador e o comentário dentro do valor, sem erro).
- `CONTINUATION_KEY` aceita um só `-` antes da chave.

Por causa dela, as quatro frases corrigidas da DOC-RF92-01 voltam a ficar falsas (DOC-RF92-02).
- **Conserto candidato**, medido só em cópia: `((?:-[ \t]+)*)` no lugar de `(-[ \t]+)?`. Arquivo 737/737; as 5 formas da burla, as 13 da iteração 1 e as 21 reais reprovam.
- **Ressalva:** um passo em forma de lista provavelmente não é aceito pelo GitHub Actions (runner não conferido).

**Conferido e certo:**

| Item | Medido |
|---|---|
| Diff | 254 `+` e 15 `-` contra `5d7b0cc`; 114 `+` e 18 `-` contra `f1be0af`, igual byte a byte ao bloco da story |
| Nomes | 737 distintos; os 624 e os 708 presentes; os 29 novos iguais à lista |
| SEC-RF92-01, SEC-RF92-02, TEST-RF92-01 | fechados: as 13 burlas reprovam (AC12 ou `REL-FIX-079 (AC4)` real) |
| 21 formas reais | 599/737 e 702/737 (base 624/624) |
| Pedidas | TAB e `? shell`: reprova; PyYAML e libyaml recusam, `yaml` lê `bash -e {0}` com erro. `- - ? shell`: reprova; os três leem `bash -e {0}`. `{ ? shell : bash }` em fluxo: passa sem continuação, os três leem `bash`; com continuação ou separador já reprova (`REL-FIX-073 (AC1)`) |
| Limite declarado | confirmado: TAB no recuo da linha de continuação passa e nenhum leitor junta o valor |
| Mutantes | 38 de 38 com as contagens da story; próprios: 6 mortos, Q1 e Q6 vivos (TEST-RF92-02, fontes que faltam) |
| Regressão | 0 contra `5d7b0cc` e 0 contra `f1be0af` (corpus de 91.630 fontes); 0 falso positivo nos 7 workflows |
| Gate local | `lint` 0, `typecheck` 0, `npm test` 2652/2652 (+113) com "Piso de cobertura: OK.", `check:migrations` PASS; pasta 1121/1121 |
| `main` | `d471b5f`: 2550; com o arquivo da cabeça, 2663/2663 (2550 + 113) |
| Invisíveis e PII | 0 |

**Não conferido:** runner do GitHub Actions, CI do PR, E2E, build, `check:predeploy`, CodeRabbit, o conserto candidato fora do arquivo isolado e o total com a B-131.

### Gate final (iteração 3, `@qa`, 2026-12-14, cabeça `a73fe18`)

**Decisão: CONCERNS sem retorno.** Libera a mescla depois do CI do PR. Nenhum item da regra de parada da iteração 3 foi acionado. Status mantido em InReview.

| Item | Medido |
|---|---|
| SEC-RF92-03 | fechado: as formas de lista aninhada reprovam na posição real (600/745; base 624/624). Os três leitores leem `- - shell: bash` e `-e {0}` como `[{"shell": "bash -e {0}"}]`. Q1 e Q6 reprovam |
| DOC-RF92-01/02 | sem frase falsa: "o que a regra faz" bate com o código; as 85 formas enumeradas têm cada uma uma fonte B verde (script sobre o TAP); frases de leitura refeitas por execução |
| Limite declarado | confirmado: TAB no recuo da linha de continuação passa (745/745), e nenhum leitor junta o valor |
| Formas anteriores | as 21 reais e as 13 da iteração 1 reprovam |
| Texto e nomes | diff igual byte a byte ao bloco fixado; 745 nomes distintos; 624, 708 e 737 presentes; 0 `skip`/`todo`/`only` |
| Mutantes | 42 de 42 com as contagens da story; próprios: R1 a R4 mortos, R5 vivo (no máximo dois `-`; TEST-RF92-03, B-144) |
| Regressão e falso positivo | 0 contra `5d7b0cc`, `f1be0af` e `3cef6d9` (91.630 fontes); 0 nos 7 workflows |
| Gate local | `lint` 0, `typecheck` 0, `npm test` 2660/2660 (+121) com "Piso de cobertura: OK.", `check:migrations` PASS; arquivo 745/745; pasta 1129/1129 |
| `main` | `a347f49`: 2552; com o arquivo da cabeça, 2673/2673 (2552 + 121) |
| numstat contra `5d7b0cc` | 273 `+` e 15 `-` |

**Não conferido:** runner do GitHub Actions, CI do PR, E2E, build, `check:predeploy`, CodeRabbit e outras versões dos leitores.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Story criada em Draft a partir das linhas B-123 e B-140 do plano e do gate da `REL-FIX-086`: base `5d7b0cc` medida (624/624, 1008/1008, 2539/2539, lint e typecheck 0); reproduções por execução em três leitores; protótipo descartável (703/703, 1087/1087, 2618/2618; 148 `+` e 13 `-`); 16 mutantes mortos; 9 decisões para o `@po`; 9 divergências com o plano. |
| 2026-12-14 | `@po` (Pax) | Validação GO, nota 9/10; Status: Draft → Ready. D1 a D9 decididas (juntar; A em `caseKeyProblems`; 14 linhas `-`; largura aceita; sem cópia de G4 e G5; `options:` e outras chaves, forma em fluxo e regra larga na B-144; mensagem mantida; 0,2 d; matriz mantida). Ataque ao protótipo: burla A2 (`shell:` depois de separador no meio da linha com continuação; 624/624 e 703/703) fechada na story com a busca da chave por pedaço, 4 fontes B, 1 controle e M17 a M21; nomes de teste com o AC certo; 3 frases de comentário reescritas. Texto final medido: 708/708, 1092/1092, 2623/2623, `lint` e `typecheck` 0, 22/22 mutantes, 157 `+` e 14 `-`. Seção "Textos exatos e regra de parada do gate" fixada; linhas B-123, B-140 e B-144 propostas ao orquestrador. |
| 2026-12-14 | `@dev` (Dex) | Implementada por script a partir dos blocos da story (arquivo idêntico ao protótipo do `@po`). Vermelho 60/708 antes do conserto; verde 708/708, pasta 1092/1092; `npm test` 2623/2623 com "Piso de cobertura: OK."; `lint`, `typecheck` 0; `check:migrations` PASS; 157 `+` e 14 `-`; 22/22 mutantes mortos; 0 invisível literal. Status: Ready → InReview. |
| 2026-12-14 | `@qa` (Quinn) | Gate iteração 1: CONCERNS com retorno ao `@dev` (regra de parada: SEC-RF92-01 chave explícita `? shell` com continuação, SEC-RF92-02 TAB no recuo da chave, DOC-RF92-01 quatro frases falsas). Refeito: 21 formas reais, 22/22 mutantes, 60/708 antes do conserto, 2623/2623 (2629/2629 sobre `0e92097`), `lint` e `typecheck` 0, `check:migrations` PASS, 0 regressão, 0 falso positivo. Status mantido em InReview. |
| 2026-12-14 | `@po` (Pax) | Decisão sobre o gate do `@qa` (iteração 1, CONCERNS): fechar SEC-RF92-01 (chave explícita, regra larga em todo workflow, detector `explicitKeyProblems` e teste real AC12) e SEC-RF92-02 (TAB no recuo da linha da chave ou depois do `-` reprova a linha); DOC-RF92-01 corrigida (quatro frases); TEST-RF92-01 morto (fontes de TAB antes dos dois-pontos e aspas simples). Conserto atacado: só o TAB no recuo da linha de continuação passa e não junta o valor em nenhum leitor (limite declarado, B-144). Medido no candidato: 737/737, 1121/1121, 2652/2652, `lint` e `typecheck` 0, 38/38 mutantes, 0 perdida no corpus de 91.630 fontes, numstat 254/15 contra `5d7b0cc` e 114/18 contra `f1be0af`. Seção "Iteração 2" fixada; Status: InReview → InProgress (volta ao `@dev`, iteração 2 de 2). |
| 2026-12-14 | `@dev` (Dex) | Iteração 2: diff exato aplicado por script sobre `f1be0af` (arquivo idêntico ao candidato do `@po`). Vermelho 7/737 com o código antigo da continuação; verde 737/737, pasta 1121/1121; `npm test` 2652/2652 com "Piso de cobertura: OK."; `lint` e `typecheck` 0; `check:migrations` PASS; numstat 254/15 contra `5d7b0cc` e 114/18 contra `f1be0af`; 38/38 mutantes mortos; 0 falso positivo; 0 invisível literal. Status: InProgress → InReview. |
| 2026-12-14 | `@qa` (Quinn) | Re-gate da iteração 2: CONCERNS, escalada ao orquestrador (SEC-RF92-03: passo como lista aninhada, `- - shell: bash` com continuação, verde na base e na cabeça, lido como `bash -e {0}` pelos três leitores; DOC-RF92-02). SEC-RF92-01, SEC-RF92-02 e TEST-RF92-01 fechados; 38/38 mutantes; 2652/2652 (2663/2663 sobre `d471b5f`); `lint` e `typecheck` 0; `check:migrations` PASS; 0 regressão; 0 falso positivo. Status mantido em InReview. |
| 2026-12-14 | `@po` (Pax) | Iteração 3, decisão do orquestrador na escalada do re-gate (CONCERNS, `40fa034`): única, final e estreita; não haverá iteração 4. Código: `CONTINUATION_KEY` aceita zero ou mais `-` seguidos de espaço ou TAB num grupo só com o recuo (fecha SEC-RF92-03, lista aninhada `- - shell:`); 8 fontes novas (6 B, 2 C) matam Q1 e Q6. Frases (DOC-RF92-01/02): o item (x), o parágrafo REL-FIX-086, a `shellValue` e o cabeçalho do bloco passam a enumerar as formas medidas, cada uma com fonte, e declaram que outra forma sem fonte é pendência da B-144. Medido no candidato: 745/745, 1129/1129, 2660/2660, `lint` e `typecheck` 0, 42/42 mutantes, 4/745 vermelhos com o código de `3cef6d9`, 0 perdida no corpus de 91.630 fontes contra `5d7b0cc`, `f1be0af` e `3cef6d9`, numstat 273/15 contra `5d7b0cc` e 54/35 contra `3cef6d9`. Subseção "Iteração 3" fixada com a regra de parada ditada pelo orquestrador; linha B-144 e trocas de B-123 e B-140 propostas. Status: InReview → InProgress. |
| 2026-12-14 | `@dev` (Dex) | Iteração 3: diff exato aplicado por script sobre `3cef6d9` (arquivo idêntico ao candidato do `@po`). Vermelho 4/745 com o código de `3cef6d9`; verde 745/745, pasta 1129/1129; `npm test` 2660/2660 com "Piso de cobertura: OK." (base `5d7b0cc`); `lint` e `typecheck` 0; `check:migrations` PASS; numstat 273/15 contra `5d7b0cc` e 54/35 contra `3cef6d9`; 42/42 mutantes mortos (M38 a M41 inclusos); 0 falso positivo; 0 invisível literal. Status: InReview. |
| 2026-12-14 | `@qa` (Quinn) | Gate final (iteração 3): CONCERNS sem retorno, libera a mescla depois do CI. SEC-RF92-03 e DOC-RF92-02 fechados; 85/85 formas enumeradas com fonte verde; 42/42 mutantes; 2660/2660 (2673/2673 sobre `a347f49`); `lint` e `typecheck` 0; `check:migrations` PASS; 0 regressão; 0 falso positivo; R5 vivo para a B-144. Status mantido em InReview. |
| 2026-12-14 | Orquestrador | Status: InReview → Done. PR #166 mesclado (`0603c18`); CI do PR run `49365089406` (cabeça `a7d9ba8`): o job "E2E Public" foi cancelado nas tentativas 1 e 2 em "Initialize containers" (o runner parou no download da imagem do Playwright, nenhum teste rodou) e passou na tentativa 3, repetição autorizada pelo dono no chat; 11 jobs success e 1 skipped, 2673 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de teste; CI do `main`, run `49421867503`, tentativa 1, verde, 2673 testes, sem repetição; deployment de Production `8552304420` success. Sobra do gate final (TEST-RF92-03 e limites declarados) na linha B-144, criada no plano. |
