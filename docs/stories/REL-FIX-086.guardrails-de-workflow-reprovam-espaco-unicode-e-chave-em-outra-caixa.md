# REL-FIX-086 — Guardrails de workflow: espaço Unicode que o YAML não lê como espaço, chave em outra caixa e as lacunas de teste da `REL-FIX-079` (só teste)

**Status:** Draft
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-14
**Base da medição:** worktree `wt-b126`, branch `local/b126`, base `39552e2` (`origin/main`, PR #157 mesclado). Node v22.23.5; `web/node_modules` do repositório principal por link (removido no fim). Medido por mim na base: `ci-workflows.test.ts` isolado **544/544**; pasta `web/tests/unit/guardrails/*.test.ts` **924/924**; `npm test` do `web/` **2455/2455** com "Piso de cobertura: OK." (a raiz só delega: `package.json:11-13`). Com o protótipo desta story aplicado na cópia: arquivo **612/612**, pasta **992/992**, `npm test` **2523/2523** com "Piso de cobertura: OK.", `eslint` do `web/` e `tsc --noEmit` com saída 0, `guardrails-sem-import.test.ts` 3/3 (544 + 68; 924 + 68; 2455 + 68). `git diff -U0` do arquivo de teste contra a base: **229 linhas `+` e 4 `-`** (as 4 estão no AC10 e na D2).
**Origem:** item **B-126** de `docs/plano-conclusao-2026-12.md:176` (achados `SEC-RF79-01`, `SEC-RF79-02`, `TEST-RF79-01` e `TEST-RF79-02` do gate `docs/qa/gates/REL-FIX-079-guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.yml`, `issues:` em `:251-309`; decisão do `@po` pós-gate no mesmo gate, `po_pos_gate:` em `:393-403`, e na story `docs/stories/REL-FIX-079.guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.md`). Modelos de formato: `REL-FIX-079` e `REL-FIX-085`.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** a linha B-126 diz **0,15 d** (palpite, não medido); ver D7. Média prioridade (pelo `SEC-RF79-01`).
**Dependência:** `REL-FIX-079` (B-121, Done, PR #150, merge `1d4348e`, no `main`). A **B-123** (continuação de `- project:` e `shell:`) mexe no mesmo arquivo e vem **depois** desta (plano `:173` e `:176`: "uma de cada vez, a B-126 primeiro"); a fronteira está em "Fronteira com a B-123".
**Numeração:** `REL-FIX-086` indicada pelo orquestrador (`docs/stories/` termina em `REL-FIX-085`).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/` e sem `.aiox-core/`.** Muda um arquivo de teste: `web/tests/unit/guardrails/ci-workflows.test.ts`. Nenhum workflow muda: as formas entram como **amostras de texto em memória**.
**Como foi conferido:** leitura mais **execução**. Cópias `git archive HEAD` do **repositório inteiro** fora da árvore (o guardrail lê `.github/`, `web/package.json` e `docs/`), `web/node_modules` por link. Formas postas no `ci.yml` da cópia (troca ou inserção de linha) e o arquivo e a pasta rodados inteiros; o valor lido por **PyYAML 6.0.3** (Python puro, `SafeLoader`), por **libyaml** (`CSafeLoader`, do mesmo PyYAML) e pelo pacote **`yaml` 2.9.0** de `web/node_modules` (`parseDocument`, `toJS()`), só em scripts de sonda fora da pasta de guardrails. Mutantes um por vez, trecho único com contagem 1 conferida por script, arquivo isolado rodado inteiro e restaurado. Os blocos `ts` desta story foram **gerados a partir dos arquivos que rodei** (o texto da story é o texto do protótipo, sem digitar de novo). Nada foi aplicado na árvore.

## Problema

### Em linguagem simples (para o dono)

Os testes de proteção do CI (`G2`, `G3` e `G5`, da `REL-FIX-004`) conferem por texto, uma linha de cada vez, três promessas escritas nos workflows do GitHub: todo passo que baixa o código tem `persist-credentials: false` (a chave de acesso não fica gravada no disco do servidor), todo passo que instala o Node fixa `node-version` no mesmo número do `package.json` (hoje 22.18.0) e os passos dos jobs em contêiner usam o shell `bash`. Para aceitar um comentário no fim da linha (`persist-credentials: false # nota`), os três tiram o texto que vem depois de "espaço e `#`". O problema é a palavra "espaço": para o JavaScript, o espaço sem quebra (U+00A0) e mais 15 caracteres parecidos contam como espaço; para o YAML não contam. Então `persist-credentials: false`, U+00A0 e `# c` na mesma linha passa nos três testes, e o YAML lê o valor `false`, U+00A0, `# c` (um texto que **não é** `false`). Na revisão do PR (a defesa de fundo) esse caractere é invisível: parece um espaço comum.

Os outros achados do mesmo gate são menores: (a) a chave escrita em outra caixa ao lado da certa (`PERSIST-CREDENTIALS: true` depois de `persist-credentials: false`) passa em todos os testes e o YAML lê duas chaves; (b) três mutantes do detector da `REL-FIX-079` seguem vivos (o teste não notaria um defeito introduzido de propósito em três lugares); (c) quando a linha acusada pela `REL-FIX-079` só tem espaços e U+00A0, a mensagem de falha sai com o texto vazio.

**Hoje nenhum workflow tem nada disso** (0 dos 18 caracteres em 1493 linhas, nos 7 arquivos; 0 chave em outra caixa). O risco real é baixo e o efeito no servidor do GitHub **não foi demonstrado** (o `actions/checkout`, segundo a story `REL-FIX-079`, só liga a persistência com o valor `true`; como o `actions/setup-node` trata o texto não foi conferido). A story **não conserta workflow**: ela faz o teste reprovar essas formas, com mensagem que diz arquivo, linha e o que fazer, para que uma edição futura (por descuido ou de propósito) não passe em silêncio.

### No código (conferido em `39552e2`)

- **G2** (`web/tests/unit/guardrails/ci-workflows.test.ts:890-904`) exige `/^ {10}persist-credentials: false(?:\s+#.*)?$/m` (`:898`) sobre `stepWith(step.text)` (`:896`); **G3** (`:906-922`) lê `/^ {10}node-version:(.*)$/m` (`:912`) e tira o comentário com `raw?.replace(/\s+#.*$/, '').trim()` (`:914`); a **`shellValue`** do **G5** (`:841-846`) tira o comentário do mesmo jeito (`:842`) e o G5 a chama em `:947`. O `\s` do JavaScript casa 25 pontos de código; tirados espaço, TAB, LF, CR, U+2028, U+2029 e U+FEFF sobram **18** que o YAML não lê como espaço (medido por `/\s/` sobre 0 a 0x10FFFF: U+000B, U+000C, U+00A0, U+1680, U+2000 a U+200A, U+202F, U+205F e U+3000; é a lista da linha B-126). A cópia de G2 e G3 em `foldedGuardAccepts` (`:2121-2132`, `:2128` e `:2130`) tem a mesma leitura.
- A chave em outra caixa: o detector de chave repetida (`dupKeyProblems`, `:1760-1795`) guarda as chaves de cada mapa num `Map` por texto (`:1787-1789`), então `PERSIST-CREDENTIALS` e `persist-credentials` são duas chaves para ele, como para o YAML; G2 e G3 só procuram a minúscula (`:898`, `:912`).
- **Lacunas da `REL-FIX-079`** (`:2437-2603`): o texto da mensagem usa `shown.trim().slice(0, 120)` (`:2463`) e o `shown` troca só CR, U+0085, U+2028 e U+2029 por `<U+XXXX>` (`CONTINUATION_BREAKS`, `:2450`, `:2462`): a linha só com espaços e U+00A0 sai vazia, porque o `trim()` apaga o caractere (o teste de reforço do `@dev`, `:2600`, só confere a linha e a chave, não o texto). `CONTINUATION_SKIP` (`:2449`) pula o comentário `#nota` sem espaço depois do `#`, mas nenhuma fonte o exercita (os controles usam `# nota`, `:2517`, `:2522`). `workflowContinuationProblems` (`:2475`) varre `workflowFiles` (`:13`), que já inclui `.yaml`; nenhuma fonte tem arquivo `.yaml`.
- O item (x) do comentário (`:723-787`) já declara, no parágrafo da `REL-FIX-079` (`:765-781`), que a linha cujo recuo começa por tabulação, U+00A0, U+3000, U+000B ou U+000C "não é lida"; e o comentário da `shellValue` (`:840`) diz que ela lê o valor "como o YAML o leria", o que deixa de valer para as linhas com esses caracteres (ver "Texto exato dos comentários").

## Estado de hoje, medido (base `39552e2`)

Reprodução por execução, em cópia. Leitura: `T` = o leitor devolve o texto com o caractere e o comentário dentro (valor diferente do literal), `L` = devolve o literal (`false` ou `22.18.0`), `R` = recusa o arquivo (erro).

### (1) SEC-RF79-01: espaço Unicode antes de `#` (36 formas; `ci.yml:42` e `ci.yml:47` da cópia)

Forma `pc`: a linha 42 (`          persist-credentials: false`, primeiro `checkout`, 10 espaços) troca por ela mais o caractere e `# c`. Forma `nv`: a linha 47 (`          node-version: '22.18.0'`, primeiro `setup-node`) troca por `          node-version: 22.18.0` (sem aspas: com aspas fechadas, o que vem depois é YAML inválido), o caractere e `# || <19`. Em **todas as 36**: arquivo **544/544** e pasta **924/924** (0 teste vermelho).

| Caractere (nome Unicode) | Escape na fonte | `pc`: PyYAML / libyaml / `yaml` | `nv`: PyYAML / libyaml / `yaml` |
|---|---|---|---|
| U+000B (tabulação vertical) | `\u{000B}` | R / R / T | R / R / T |
| U+000C (avanço de página) | `\u{000C}` | R / R / T | R / R / T |
| U+00A0 (no-break space) | `\u{00A0}` | T / T / T | T / T / T |
| U+1680 (ogham space mark) | `\u{1680}` | T / T / T | T / T / T |
| U+2000 (en quad) | `\u{2000}` | T / T / T | T / T / T |
| U+2001 (em quad) | `\u{2001}` | T / T / T | T / T / T |
| U+2002 (en space) | `\u{2002}` | T / T / T | T / T / T |
| U+2003 (em space) | `\u{2003}` | T / T / T | T / T / T |
| U+2004 (three-per-em space) | `\u{2004}` | T / T / T | T / T / T |
| U+2005 (four-per-em space) | `\u{2005}` | T / T / T | T / T / T |
| U+2006 (six-per-em space) | `\u{2006}` | T / T / T | T / T / T |
| U+2007 (figure space) | `\u{2007}` | T / T / T | T / T / T |
| U+2008 (punctuation space) | `\u{2008}` | T / T / T | T / T / T |
| U+2009 (thin space) | `\u{2009}` | T / T / T | T / T / T |
| U+200A (hair space) | `\u{200A}` | T / T / T | T / T / T |
| U+202F (narrow no-break space) | `\u{202F}` | T / T / T | T / T / T |
| U+205F (medium mathematical space) | `\u{205F}` | T / T / T | T / L / T |
| U+3000 (ideographic space) | `\u{3000}` | T / T / T | T / T / T |

Totais das 36 formas: o `yaml` 2.9.0 lê `T` nas 36, sem erro; o PyYAML lê `T` em 32 e recusa 4 (`ReaderError`, U+000B e U+000C); o libyaml lê `T` em 31, `L` em 1 (**`node-version` com U+205F: lê `22.18.0`**) e recusa 4. A linha B-126 só medira U+00A0, U+1680, U+2000, U+202F, U+205F e U+3000; os outros 12 (U+2001 a U+200A, U+000B e U+000C) estão medidos aqui.

**`shell:` (G5; a linha B-126 diz "não medido").** `shellValue(' bash\u{00A0}# c')` devolve `bash` (também com U+202F e com U+3000 depois de aspas). No `ci.yml` da cópia, um passo do job `e2e-public` (job em contêiner, `CONTAINER_JOBS`, `:210`) com a linha `        shell: bash\u{00A0}# c` deixa o arquivo **544/544** e a pasta **924/924**; o PyYAML lê o `shell` do passo como `bash`, U+00A0, `# c` e o `yaml` 2.9.0 igual (0 erro). Com `        shell: sh\u{00A0}# bash` (controle) o G5 lê `sh` e o arquivo fica 543/544. **`defaults.run.shell`** com a mesma forma: o teste da `REL-FIX-002` (comparação exata) reprova (543/544 e 923/924); então o U+00A0 antes de `#` **não** é burla ali, só no `shell:` por passo.

**Fora do conjunto, medido (mesmas linhas 42 e 47, só o arquivo):** U+200B, U+2060, U+180E e U+00AD (o `\s` não os casa) deixam o arquivo em 490/544 (`pc`) e 507/544 (`nv`), com o G2 e o G3 de hoje entre os vermelhos: **já reprovam**, não são burla. U+0085: 449/544 e 466/544 (reprova). **TAB** (U+0009): arquivo 544/544; o libyaml e o `yaml` 2.9.0 leem o literal (`False`, `false`, `22.18.0`), o PyYAML em Python puro recusa (`ScannerError`): o TAB antes do `#` é separador de comentário válido, então a regra **não** o inclui (D6).

### (2) SEC-RF79-02: chave em outra caixa (8 formas medidas no `ci.yml` da cópia)

| Forma (inserida no `with:` do primeiro `checkout` ou do primeiro `setup-node`) | Arquivo / pasta | Leitores (PyYAML, libyaml, `yaml`) |
|---|---|---|
| `          PERSIST-CREDENTIALS: true` depois da linha 42 | 544/544 / 924/924 | as chaves `persist-credentials` e `PERSIST-CREDENTIALS`; valor da minúscula `false`; 0 erro |
| `          Persist-Credentials: true` depois da linha 42 | 544/544 / 924/924 | igual |
| `          Persist-Credentials: true` antes da linha 42 | 544/544 / 924/924 | igual (as duas chaves, ordem trocada) |
| `          PERSIST-CREDENTIALS: true` antes da linha 42 | 544/544 / 924/924 | igual |
| `          "PERSIST-CREDENTIALS": true` depois da linha 42 | 544/544 / 924/924 | igual |
| `          Node-Version: '18.0.0'` depois da linha 47 | 544/544 / 924/924 | as chaves `node-version` e `Node-Version`; valor da minúscula `22.18.0`; 0 erro |
| `          NODE-VERSION: '18.0.0'` antes da linha 47 | 544/544 / 924/924 | igual |
| `          ? NODE-VERSION` e `          : '18.0.0'` depois da linha 47 | 544/544 / 924/924 | igual |

Controles (já reprovam hoje): `          persist-credentials: true` repetida em minúscula: 421/544 e 801/924 (chave repetida, REL-FIX-039); só `          PERSIST-CREDENTIALS: false` no lugar da linha 42 (sem a minúscula): 490/544 e 870/924 (G2). Nos 7 workflows: **0** linha com `persist-credentials`/`node-version` em outra caixa e **0** mapa com duas chaves iguais sem diferença de caixa (PyYAML, varredura de todos os mapas). Qual valor o runner entrega à ação com as duas chaves **não foi conferido** (o gate da `REL-FIX-079` leu em `docs.github.com` que o nome do input vira variável de ambiente em maiúsculas; não refeito aqui).

### (3) TEST-RF79-01: três mutantes vivos (a linha B-126 os nomeia sem o trecho; os trechos abaixo são os meus)

Cada mutante aplicado sozinho ao arquivo da base (544 testes):

| Mutante | Troca | Arquivo de hoje |
|---|---|---|
| **Q09** | `:2463`, `shown.trim().slice(0, 120)` vira `shown.trimStart().slice(0, 120)` (texto aparado só no começo) | **544/544 (vivo)** |
| **Q13** | `:2449`, `CONTINUATION_SKIP` vira `/^[ \t]*(?:# .*)?$/` (comentário sem espaço depois do `#` conta como conteúdo) | **544/544 (vivo)** |
| **Q13b** | `:2449`, `/^[ \t]*(?:#.+)?$/` (`#` sozinho conta como conteúdo) | **544/544 (vivo)** |
| **Q17** | `:2475`, `workflowFiles.flatMap(` vira `workflowFiles.filter((file) => file.endsWith('.yml')).flatMap(` (varredor da `REL-FIX-079` só lê `.yml`) | **544/544 (vivo)** |
| **Q17b** | `:13`, o filtro de `workflowFiles` perde o `.yaml` (fica só `name.endsWith('.yml')`) | **544/544 (vivo)** |

**Precisão sobre o Q17** (divergência com a linha B-126, que escreve "só arquivos `.yml` varridos"): o código de hoje varre `.yaml` (`:13`); medido: um `.github/workflows/zz.yaml` de 8 linhas com `persist-credentials: false` e `c'` mais recuado, posto na cópia, deixa **61 dos 544 testes vermelhos** (o `REL-FIX-079 (AC4)` acusa a continuação do `.yaml`; os controles e as fontes da `REL-FIX-079` acusam o arquivo a mais; `AC12` e `AC22` não esperam um arquivo extra). Então não há furo hoje; o que falta é um teste que **derrube** o mutante.

### (4) TEST-RF79-02: mensagem vazia

Sonda em cópia: `assertNoContinuations(continuationProblems('ci.yml', <linha da chave>, <12 espaços e U+00A0>, <irmã>))` falha com a primeira linha `.github/workflows/ci.yml:2:  (continuação de "node-version")` (dois espaços e nada). Com 12 espaços, U+3000, U+00A0 e dois espaços: igual. `trimEnd`/`trimStart`: com `|| <19` e três espaços no fim, o texto sai `|| <19`.

### Levantamento nos workflows reais

`.github/workflows/*.yml`: **7 arquivos**, **1493 linhas** (`wc -l`). Os 18 caracteres: **0 linha**. Chave em outra caixa: **0**. Fora do ASCII: 15 pontos de código distintos, todos letra acentuada (`ç ã ê á ó é ú í Ç Ã õ à`), U+00B7 (8 vezes), U+2713 e U+2717 (2 cada); nenhum caractere de controle fora o LF. Linhas com a chave `persist-credentials:` ou `node-version:`: 26 (15 e 11), iguais às da `REL-FIX-079`.

## Desenho: alternativas, prós e contras, recomendação

A regra reprova a **forma**, não lê o valor (decisão das `REL-FIX-025` a `085`).

### (1) e (4): o que reprovar para o espaço Unicode

| Alternativa | Prós | Contras |
|---|---|---|
| **A (larga, recomendada; o `@po` pós-gate prefere):** em TODA linha dos workflows, reprovar qualquer um dos 18 caracteres | uma regra de uma expressão regular; cobre G2, G3, a `shellValue` do G5 e qualquer outro `\s` do arquivo sem medir um a um (o `\s+#` aparece em 3 guardrails, `:842`, `:898`, `:914`, e nas cópias `:2128`, `:2130`); 0 achado nos 7 workflows (medido); não edita G2, G3 nem `shellValue`; trata o `shell:` que a linha B-126 deixou "não medido" | falso positivo aceito: um desses caracteres em comentário, `name:` ou corpo de `run:` (hoje 0; fixado como fonte; conserto de uma linha) |
| **B (estreita):** só nas linhas que G2, G3 e G5 leem (chave `persist-credentials`, `node-version` e `shell`, do `:` até o fim da linha) | menos falso positivo teórico; também 0 nos 7 | cada guardrail futuro que leia por `\s` precisa da própria cópia da regra; o `G4` (`- project:`, da B-123) e a chave seguinte entram um a um; a mensagem de (4) segue sem o caractere nas linhas fora do alvo |
| **C:** trocar `\s+#` por `[ \t]+#` em G2, G3, `shellValue` e nas cópias | fecha na origem | edita 3 testes antigos e as 2 cópias presas por texto ao teste `REL-FIX-073 (D4, TEST-RF73-03)` (`:2267-2268`): 7 linhas `-` em testes, contra "sem afrouxar os testes de hoje" e o resto do TEST-RF73-03 |
| **D:** proibir pelo ESLint ou por `.editorconfig` | mais perto de quem digita | fora do escopo (só teste; nada em `.github/` nem em configuração) |

**Recomendação: A.** O conjunto exclui o que o YAML lê como espaço ou quebra de linha (espaço, TAB, LF), as quebras que a `REL-FIX-079` e os detectores de linha já tratam (CR, U+2028, U+2029) e o U+FEFF (R4 da `REL-FIX-073`). A mensagem de (4) passa a mostrar os 18 como `<U+XXXX>` (edita a constante `CONTINUATION_BREAKS`, `:2450`; D2).

### (2): a chave em outra caixa

| Alternativa | Prós | Contras |
|---|---|---|
| **A (recomendada):** reprovar a chave `persist-credentials` ou `node-version` escrita com qualquer letra em outra caixa, em qualquer linha que a abra (depois do recuo, de `? ` e de aspa opcionais) | uma expressão regular e uma comparação; sozinha ela já reprova em G2 e G3 (medido: 490/544), então o único caso novo é o par, que é o da burla; 0 achado nos 7 workflows | não reconhece o `with:`: a linha de corpo de `run:` em bloco que abra com `Node-Version:` reprova (falso positivo fixado); não lê outros inputs (`Cache:`) |
| **B:** repetição de chave sem diferença de caixa em todo `with:` de `checkout` e `setup-node` | cobre qualquer input | precisa reconhecer o bloco (`stepWith`, `:809`), o que é a fragilidade que G2 e G3 já têm; mais código; só as duas chaves têm guardrail |
| **C:** `dupKeyProblems` comparar sem diferença de caixa | uma linha | edita um detector antigo (`:1787-1789`) e muda a regra da `REL-FIX-039` para todo mapa (em `env`, `Path` e `PATH` seriam repetição); hoje 0 mapa assim nos 7, mas é regra mais larga que o achado |

**Recomendação: A**, sem aspas obrigatórias, aceitando `? chave` (a forma explícita medida).

### (3): as três lacunas de teste

- **Q09** (texto aparado dos dois lados): fonte com espaços no fim da linha acusada (`|| <19` e três espaços): o texto esperado é `|| <19`.
- **Q13** (`#nota`): controles com `#nota` e `#` mais recuados que a chave, entre ela e a irmã, para as duas chaves.
- **Q17** (`.yaml`): `workflowContinuationProblems` recebe a lista de arquivos (padrão `workflowFiles`); fonte `extra.yaml` em memória mata o varredor `.yml`-só. **Q17b** (o próprio filtro de `:13`): extrair `workflowFilesOf(names)` e testá-lo com nomes sintéticos. Alternativas para o Q17b: (b1) o texto do `:13` conferido por teste (a mesma amarração por texto que o gate criticou no TEST-RF73-03); (b2) declarar o limite no item (x). Recomendação: **Q17 e Q17b como acima** (cada um troca 1 linha de código de teste, sem afrouxar nada); ver D2 e D3.

### Fronteira com a B-123

A B-123 (plano `:173`) estende a regra de continuação da `REL-FIX-079` a `- project:` do include de `e2e-cross-browser` e a `shell:` (`defaults.run` e o por passo, G5). Esta story **não** acrescenta chave a `CONTINUATION_KEY` (`:2448`), **não** trata continuação de `shell:` nem de `- project:`, **não** mexe no G4. O que esta story toca no `shell:` é só o espaço Unicode antes de `#` (a `shellValue`, medido acima), que a regra larga cobre sem tocar a chave. O que a B-123 herda: a função `scanWorkflows` (varredura com lista de arquivos), a constante `YAML_NOT_SPACE` e a tabela de fontes (`SOURCES_086`) como modelo; e deve ser feita **depois** (rebase sobre esta; as duas editam a vizinhança de `:2448-:2475`).

## Texto do código e das fontes (texto exato, medido)

As quatro trocas e o bloco do fim estão nos arquivos de teste que rodei (612/612). O `@dev` copia o texto e ajusta só o que o `lint` pedir. **Nenhum caractere invisível literal:** os 18 caracteres vão como escape `\u{XXXX}` do TypeScript, e a expressão regular usa a flag `u`, porque a forma `\uXXXX` de quatro dígitos **virou caractere literal ao colar** (aconteceu, ao preparar esta story, em dois arquivos de rascunho; a varredura do AC12 é obrigatória).

**Troca 1** (`:13`; 1 linha `-`, 3 `+`):

```ts
// Arquivos de workflow lidos: `.yml` e `.yaml`, em ordem; função à parte para o teste REL-FIX-086 (AC8, Q17b) conferir o filtro.
const workflowFilesOf = (names: string[]) => names.filter((name) => name.endsWith('.yml') || name.endsWith('.yaml')).sort()
const workflowFiles = workflowFilesOf(readdirSync(workflowsDir))
```

**Troca 2** (`:2450`, a linha `const CONTINUATION_BREAKS = new RegExp(DUP_KEY_BREAK.source, 'g')`; 1 linha `-`):

```ts
// REL-FIX-086 (B-126, SEC-RF79-01): os espaços que o `\s` do JavaScript casa e o YAML não lê como espaço. É o `\s`
// menos espaço, tabulação e LF (o YAML os lê como espaço ou quebra de linha), menos CR, U+2028 e U+2029 (quebras de linha
// que a REL-FIX-079 e os detectores de linha já tratam) e menos U+FEFF (R4 da REL-FIX-073). `CONTINUATION_BREAKS` passa a
// mostrar esses caracteres como `<U+XXXX>` na mensagem da REL-FIX-079 (TEST-RF79-02).
const YAML_NOT_SPACE = /[\u{000B}\u{000C}\u{00A0}\u{1680}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/u
const YAML_NOT_SPACE_ALL = new RegExp(YAML_NOT_SPACE.source, 'gu')
const CONTINUATION_BREAKS = new RegExp(`${DUP_KEY_BREAK.source}|${YAML_NOT_SPACE.source}`, 'gu')
```

**Troca 3** (`:2475`; 1 linha `-`):

```ts
const workflowContinuationProblems = (readFile: (file: string) => string, files: string[] = workflowFiles) => files.flatMap((file) => continuationProblems(file, readFile(file)))
```

**Troca 4** (`:840`, comentário da `shellValue`; 1 linha `-`, 2 `+`): ver "Texto exato dos comentários".

**Bloco do fim** (depois do último teste da `REL-FIX-079`, `:2603`):

```ts
// REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079). Dois detectores por
// acréscimo, sem ler o valor: `unicodeSpaceProblems` reprova, em toda linha dos workflows, um dos 18 caracteres de
// `YAML_NOT_SPACE` (G2, G3 e a `shellValue` do G5 tiram o comentário de fim de linha por `\s+#` e o YAML não trata esses
// caracteres como espaço); `caseKeyProblems` reprova `persist-credentials` e `node-version` escritos com letra em outra
// caixa. Limites no item (x) acima.
const unicodeLabel = (char: string) => `<U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}>`
type UnicodeSpaceProblem = { file: string, line: number, text: string, chars: string[] }

function unicodeSpaceProblems(file: string, source: string): UnicodeSpaceProblem[] {
  return source.split('\n').flatMap((line, index) => {
    const found: string[] = []
    const text = line.replace(YAML_NOT_SPACE_ALL, (char) => { found.push(unicodeLabel(char)); return unicodeLabel(char) })
    return found.length === 0 ? [] : [{ file, line: index + 1, text: text.trim().slice(0, 120), chars: [...new Set(found)] }]
  })
}

const CASE_KEY_NAMES = ['persist-credentials', 'node-version']
const CASE_KEY = /^[ \t]*(?:\?[ \t]+)?["']?([A-Za-z-]+)["']?[ \t]*(?::|$)/
type CaseKeyProblem = { file: string, line: number, key: string, text: string }

function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
  return source.split('\n').flatMap((text, index) => {
    const key = CASE_KEY.exec(text)?.[1]
    if (key === undefined || key === key.toLowerCase() || !CASE_KEY_NAMES.includes(key.toLowerCase())) return []
    return [{ file, line: index + 1, key, text: text.trim().slice(0, 120) }]
  })
}

const scanWorkflows = <P>(detector: (file: string, source: string) => P[], readFile: (file: string) => string, files: string[] = workflowFiles) => files.flatMap((file) => detector(file, readFile(file)))

const UNICODE_SPACE_FIX = 'espaço que o YAML não lê como espaço (REL-FIX-086, B-126): o JavaScript o trata como espaço (`\\s`) e o YAML como parte do texto, '
  + 'então um guardrail que tira o comentário de fim de linha aprova a linha e o YAML lê o valor com o comentário dentro. '
  + 'Conserto: troque cada <U+XXXX> por um espaço comum (U+0020) ou apague o caractere.'
const CASE_KEY_FIX = 'chave de input com outra caixa (REL-FIX-086, B-126): os guardrails de texto leem só a chave em minúsculas e o YAML lê as duas como chaves diferentes. '
  + 'Conserto: escreva a chave em minúsculas e uma vez só.'

function assertNoUnicodeSpaces(problems: UnicodeSpaceProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (${problem.chars.join(', ')})`).join('\n')}\n${UNICODE_SPACE_FIX}`,
  )
}

function assertNoCaseKeys(problems: CaseKeyProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (chave "${problem.key}")`).join('\n')}\n${CASE_KEY_FIX}`,
  )
}

test('REL-FIX-086 (AC7): nenhum workflow tem espaço Unicode que o YAML não lê como espaço', () => {
  assertNoUnicodeSpaces(scanWorkflows(unicodeSpaceProblems, readWorkflow))
})

test('REL-FIX-086 (AC7): nenhum workflow tem persist-credentials nem node-version escrito com letra em outra caixa', () => {
  assertNoCaseKeys(scanWorkflows(caseKeyProblems, readWorkflow))
})

// Fontes: o ci.yml real (ou o arquivo `file`) com as linhas ao fim, em memória. B = burla (reprova; G2, G3 e a chave
// repetida de hoje aceitam a amostra), C = controle (passa), FP = falso positivo aceito e fixado (reprova).
const UNICODE_SPACES = [0x000B, 0x000C, 0x00A0, 0x1680, ...Array.from({ length: 11 }, (_, i) => 0x2000 + i), 0x202F, 0x205F, 0x3000]
type Source086 = { id: string, group: 'B' | 'C' | 'FP', detector: 'space' | 'case', lines: string[], guards: FoldedGuard[], chars?: string[], file?: string }
const label086 = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
const SOURCES_086: Source086[] = [
  ...UNICODE_SPACES.flatMap((cp): Source086[] => {
    const ch = String.fromCodePoint(cp)
    return [
      { id: `${label086(cp)}-pc`, group: 'B', detector: 'space', lines: [...FOLDED_CO, `${DUP_PC}${ch}# c`], guards: ['G2', 'DUP'], chars: [`<${label086(cp)}>`] },
      { id: `${label086(cp)}-nv`, group: 'B', detector: 'space', lines: [...FOLDED_NODE, `${FOLDED_NV}${ch}# || <19`], guards: ['G3', 'DUP'], chars: [`<${label086(cp)}>`] },
    ]
  }),
  { id: 'staging-espaco', group: 'B', detector: 'space', file: 'staging.yml', lines: [...FOLDED_CO, `${DUP_PC}\u{00A0}# c`], guards: ['G2', 'DUP'], chars: ['<U+00A0>'] },
  { id: 'recuo-U+00A0-pc', group: 'B', detector: 'space', lines: [...FOLDED_CO, DUP_PC, `\u{00A0}${CONT_PAD}c'`], guards: ['G2', 'DUP'], chars: ['<U+00A0>'] },
  { id: 'recuo-U+00A0-nv', group: 'B', detector: 'space', lines: [...FOLDED_NODE, FOLDED_NV, `\u{00A0}${CONT_PAD}|| <19`], guards: ['G3', 'DUP'], chars: ['<U+00A0>'] },
  { id: 'shell-NBSP', group: 'B', detector: 'space', lines: ['      - name: Shell extra', '        run: echo ok', '        shell: bash\u{00A0}# c'], guards: [], chars: ['<U+00A0>'] },
  { id: 'espaco-comum-pc', group: 'C', detector: 'space', lines: [...FOLDED_CO, `${DUP_PC} # c`], guards: [] },
  { id: 'espaco-comum-nv', group: 'C', detector: 'space', lines: [...FOLDED_NODE, `${FOLDED_NV} # c`], guards: [] },
  { id: 'tabulacao-pc', group: 'C', detector: 'space', lines: [...FOLDED_CO, `${DUP_PC}\t# c`], guards: [] },
  { id: 'letra-acentuada-e-ponto-medio', group: 'C', detector: 'space', lines: ['      - name: Verificação \u{00B7} ação \u{2713} \u{2717}', '        run: echo ok'], guards: [] },
  { id: 'U+200B-no-comentario', group: 'C', detector: 'space', lines: ['      # a\u{200B}b', '      - name: Depois', '        run: echo ok'], guards: [] },
  { id: 'U+00A0-em-comentario', group: 'FP', detector: 'space', lines: ['      # nota\u{00A0}aqui', '      - name: Depois', '        run: echo ok'], guards: [], chars: ['<U+00A0>'] },
  { id: 'U+00A0-em-run', group: 'FP', detector: 'space', lines: ['      - name: Depois', '        run: echo\u{00A0}ok'], guards: [], chars: ['<U+00A0>'] },
  { id: 'pc-MAIUSCULA-depois', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-Capitalizada-antes', group: 'B', detector: 'case', lines: [...FOLDED_CO, '          Persist-Credentials: true', DUP_PC], guards: ['G2', 'DUP'] },
  { id: 'pc-entre-aspas', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          "PERSIST-CREDENTIALS": true'], guards: ['G2', 'DUP'] },
  { id: 'nv-Capitalizada-depois', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          Node-Version: '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-MAIUSCULA-antes', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          NODE-VERSION: '18.0.0'", "          node-version: '22.18.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-chave-explicita', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION', "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'staging-caixa', group: 'B', detector: 'case', file: 'staging.yml', lines: [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'minuscula-exata', group: 'C', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          cache: 'npm'"], guards: [] },
  { id: 'NODE_VERSION-env', group: 'C', detector: 'case', lines: ['      - name: Env extra', '        env:', '          NODE_VERSION: 22', '        run: echo ok'], guards: [] },
  { id: 'chave-parecida-caixa', group: 'C', detector: 'case', lines: [...FOLDED_NODE, '          Node-Version-File: .nvmrc'], guards: [] },
  { id: 'comentario-com-a-chave', group: 'C', detector: 'case', lines: [...FOLDED_NODE, '          # Node-Version: 18'], guards: [] },
  { id: 'corpo-de-run-Node-Version', group: 'FP', detector: 'case', lines: ['      - name: Run extra', '        run: |', '          Node-Version: x'], guards: [] },
]

const sourceProblems086 = ({ file, lines, detector }: Source086) => {
  const read = withWorkflowSource(file ?? 'ci.yml', lines)
  return detector === 'space' ? scanWorkflows(unicodeSpaceProblems, read) : scanWorkflows(caseKeyProblems, read)
}

for (const source of SOURCES_086) {
  const { id, group, detector, lines, guards, chars } = source
  const file = source.file ?? 'ci.yml'
  const ac = group === 'B' ? 3 : group === 'C' ? 4 : 5
  test(`REL-FIX-086 (AC${ac}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = sourceProblems086(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const text = withWorkflowSource(file, lines)(file)
    for (const guard of guards) assert.ok(foldedGuardAccepts(guard, text), `${id}: ${guard} de hoje já reprova a amostra (a burla tem de enganar o guardrail de hoje)`)
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
    }
    if (chars) assert.deepEqual(problems.map((problem) => ('chars' in problem ? problem.chars : [])), [chars], `${id}: caracteres acusados`)
  })
}

test('REL-FIX-086 (AC3): shell-NBSP: a shellValue de hoje (G5) lê "bash" em "shell: bash", U+00A0 e "# c"', () => {
  assert.equal(shellValue(' bash\u{00A0}# c'), 'bash')
})

test('REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, linha, texto com <U+XXXX> aparado a 120, os caracteres e o conserto uma vez', () => {
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, `${DUP_PC}\u{00A0}# c`, ...FOLDED_NODE, `${FOLDED_NV}\u{202F}# x\u{3000}y\u{202F}`, `          # ${'z'.repeat(130)}\u{00A0}`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoUnicodeSpaces(scanWorkflows(unicodeSpaceProblems, read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      assert.ok(message.includes(`.github/workflows/ci.yml:${start + 4}: persist-credentials: false<U+00A0># c (<U+00A0>)\n`), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(`.github/workflows/ci.yml:${start + 8}: node-version: 22.18.0<U+202F># x<U+3000>y<U+202F> (<U+202F>, <U+3000>)\n`), `mensagem sem a segunda linha (caracteres repetidos saem uma vez): ${message}`)
      assert.ok(message.includes(`.github/workflows/ci.yml:${start + 9}: # ${'z'.repeat(118)} (<U+00A0>)\n`), `mensagem sem a terceira linha (texto cortado a 120): ${message}`)
      assert.ok(!message.includes('z'.repeat(121)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(!YAML_NOT_SPACE.test(message), `mensagem com espaço Unicode cru: ${message}`)
      assert.equal(message.split('Conserto: troque').length, 2, `conserto repetido ou ausente: ${message}`)
      return true
    },
  )
})

test('REL-FIX-086 (AC6): a falha da chave em outra caixa lista arquivo, linha, texto aparado, a chave e o conserto uma vez', () => {
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true', ...FOLDED_NODE, "          Node-Version: '18.0.0'"])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoCaseKeys(scanWorkflows(caseKeyProblems, read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 5}: PERSIST-CREDENTIALS: true (chave "PERSIST-CREDENTIALS")\n`
      const second = `.github/workflows/ci.yml:${start + 9}: Node-Version: '18.0.0' (chave "Node-Version")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf('Conserto: escreva'), `linhas fora de ordem ou conserto antes delas: ${message}`)
      assert.equal(message.split('Conserto: escreva').length, 2, `conserto repetido ou ausente: ${message}`)
      return true
    },
  )
})

// TEST-RF79-02 e TEST-RF79-01 (Q09): a linha acusada pela REL-FIX-079 só com espaços e U+00A0 sai com o caractere
// mostrado (antes saía vazia) e o texto é aparado nos dois lados.
test('REL-FIX-086 (AC6): a mensagem da REL-FIX-079 mostra o espaço Unicode como <U+XXXX> e apara o texto nos dois lados', () => {
  const found = (lines: string[]) => continuationProblems('ci.yml', `${lines.join('\n')}\n`).map(({ line, key, text }) => [line, key, text])
  assert.deepEqual(found([FOLDED_NV, `${CONT_PAD}\u{00A0}`, '          cache: npm']), [[2, 'node-version', '<U+00A0>']])
  assert.deepEqual(found([FOLDED_NV, `${CONT_PAD}|| <19   `]), [[2, 'node-version', '|| <19']])
})

// TEST-RF79-01 (Q13): comentário sem espaço depois de `#` (e `#` sozinho) entre a chave e a irmã não é continuação.
test('REL-FIX-086 (AC8): comentário "#nota" e "#" mais recuados que a chave, entre ela e a irmã, passam', () => {
  for (const key of [DUP_PC, FOLDED_NV]) {
    for (const note of ['#nota', '#']) {
      assert.deepEqual(continuationProblems('ci.yml', [key, `${CONT_PAD}${note}`, '          fetch-depth: 0'].join('\n')), [], `${key.trim()} e ${note}`)
    }
  }
})

// TEST-RF79-01 (Q17): o varredor da REL-FIX-079 lê o arquivo `.yaml` da lista que recebe; `workflowFilesOf` guarda o filtro.
test('REL-FIX-086 (AC8): o varredor da REL-FIX-079 acusa a continuação num arquivo .yaml da lista', () => {
  const extra = `${DUP_PC}\n${CONT_PAD}c'\n`
  const read = (name: string) => (name === 'extra.yaml' ? extra : readWorkflow(name))
  assert.deepEqual(workflowContinuationProblems(read, [...workflowFiles, 'extra.yaml']).map(({ file, line }) => [file, line]), [['extra.yaml', 2]])
})

test('REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .yml e .yaml, ordenada, e nada mais', () => {
  assert.deepEqual(workflowFilesOf(['b.yaml', 'a.yml', 'c.txt', 'a.yml.bak', 'node.js.yml']), ['a.yml', 'b.yaml', 'node.js.yml'])
})
```

### Legenda das fontes (constantes que já existem no arquivo)

| Nome | Texto exato |
|---|---|
| `DUP_PC` (`:1830`) | 10 espaços e `persist-credentials: false` |
| `FOLDED_NV` (`:2140`) | 10 espaços e `node-version: 22.18.0` |
| `FOLDED_CO` (`:2138`) | `      - name: Checkout extra` (6 espaços), `        uses: <checkout do ci.yml, fixado por SHA>` (8) e `        with:` (8) |
| `FOLDED_NODE` (`:2139`) | `      - name: Node extra` (6), `        uses: <setup-node do ci.yml, fixado por SHA>` (8) e `        with:` (8) |
| `CONT_PAD` (`:2493`) | 12 espaços |

### Fontes (59: 47 burlas, 9 controles, 3 falsos positivos fixados), hoje e depois

Cada fonte é acrescentada ao fim do `ci.yml` (ou do `staging.yml`) **em memória**. **Hoje:** os sete detectores de texto (`usesProblems`, `escapeKeyProblems`, `yamlRefProblems`, `dupKeyProblems`, `foldedFormProblems`, `tagProblems`, `continuationProblems`) devolvem **0** nas 59 fontes e, nas 46 burlas com `guards`, a cópia de G2 ou G3 e a de chave repetida **aceitam** (medido por sonda na base: 59 fontes, 0 acusação, 46 de 46 aceitas por G2, G3 e chave repetida); a `shell-NBSP` não tem `guards` (a asserção é a `shellValue`, linha do AC3). **Depois:** o detector novo devolve o que a coluna diz.

| Fonte | Grupo | Linhas depois das de `FOLDED_*` / texto exato | Depois |
|---|---|---|---|
| `U+XXXX-pc` (18, um por caractere da tabela de hoje) | B | `FOLDED_CO`, e a linha `DUP_PC` + o caractere (`\u{XXXX}`) + `# c` | 1 entrada, `chars` = `<U+XXXX>` |
| `U+XXXX-nv` (18) | B | `FOLDED_NODE`, e a linha `FOLDED_NV` + o caractere + `# \|\| <19` (`# `, duas barras verticais, espaço, `<19`) | 1 entrada, `chars` = `<U+XXXX>` |
| `staging-espaco` | B | em `staging.yml`: `FOLDED_CO` e `DUP_PC` + `\u{00A0}` + `# c` | 1 entrada, arquivo `staging.yml` |
| `recuo-U+00A0-pc` | B | `FOLDED_CO`, `DUP_PC` e uma linha com `\u{00A0}`, 12 espaços e `c'` | 1 entrada (a forma de limite da `REL-FIX-079`: PyYAML e libyaml recusam; `yaml` 2.9.0 lê o literal com 10 erros; arquivo e pasta de hoje 544/544 e 924/924) |
| `recuo-U+00A0-nv` | B | `FOLDED_NODE`, `FOLDED_NV` e uma linha com `\u{00A0}`, 12 espaços e `\|\| <19` | 1 entrada (idem; `yaml` 2.9.0 com 4 erros) |
| `shell-NBSP` | B | `      - name: Shell extra` (6 espaços), `        run: echo ok` (8) e `        shell: bash` + `\u{00A0}` + `# c` (8 espaços) | 1 entrada; a `shellValue` de hoje lê `bash` (teste próprio) |
| `espaco-comum-pc` e `espaco-comum-nv` | C | `FOLDED_CO` e `DUP_PC` + espaço + `# c`; `FOLDED_NODE` e `FOLDED_NV` + espaço + `# c` | `[]` |
| `tabulacao-pc` | C | `FOLDED_CO` e `DUP_PC` + TAB + `# c` | `[]` (o TAB fica fora, D6) |
| `letra-acentuada-e-ponto-medio` | C | `      - name: Verificação \u{00B7} ação \u{2713} \u{2717}` (6 espaços) e `        run: echo ok` | `[]` (o texto de hoje dos workflows) |
| `U+200B-no-comentario` | C | `      # a\u{200B}b`, `      - name: Depois`, `        run: echo ok` | `[]` (limite declarado: o `\s` não o casa; G2 e G3 já reprovam a linha) |
| `U+00A0-em-comentario` | FP | `      # nota\u{00A0}aqui`, `      - name: Depois`, `        run: echo ok` | 1 entrada (falso positivo aceito) |
| `U+00A0-em-run` | FP | `      - name: Depois` e `        run: echo\u{00A0}ok` | 1 entrada (idem) |
| `pc-MAIUSCULA-depois` | B | `FOLDED_CO`, `DUP_PC` e `          PERSIST-CREDENTIALS: true` | 1 entrada, chave `PERSIST-CREDENTIALS` |
| `pc-Capitalizada-antes` | B | `FOLDED_CO`, `          Persist-Credentials: true` e `DUP_PC` | 1 entrada |
| `pc-entre-aspas` | B | `FOLDED_CO`, `DUP_PC` e `          "PERSIST-CREDENTIALS": true` | 1 entrada |
| `nv-Capitalizada-depois` | B | `FOLDED_NODE`, `          node-version: '22.18.0'` e `          Node-Version: '18.0.0'` | 1 entrada |
| `nv-MAIUSCULA-antes` | B | `FOLDED_NODE`, `          NODE-VERSION: '18.0.0'` e `          node-version: '22.18.0'` | 1 entrada |
| `nv-chave-explicita` | B | `FOLDED_NODE`, `          node-version: '22.18.0'`, `          ? NODE-VERSION` e `          : '18.0.0'` | 1 entrada (a linha do `? `) |
| `staging-caixa` | B | em `staging.yml`: `FOLDED_CO`, `DUP_PC` e `          PERSIST-CREDENTIALS: true` | 1 entrada, arquivo `staging.yml` |
| `minuscula-exata` | C | `FOLDED_NODE`, `          node-version: '22.18.0'` e `          cache: 'npm'` | `[]` |
| `NODE_VERSION-env` | C | `      - name: Env extra`, `        env:`, `          NODE_VERSION: 22` e `        run: echo ok` | `[]` (sublinhado não é a chave) |
| `chave-parecida-caixa` | C | `FOLDED_NODE` e `          Node-Version-File: .nvmrc` | `[]` (o nome tem de acabar nos dois-pontos) |
| `comentario-com-a-chave` | C | `FOLDED_NODE` e `          # Node-Version: 18` | `[]` |
| `corpo-de-run-Node-Version` | FP | `      - name: Run extra`, `        run: \|` e `          Node-Version: x` | 1 entrada (falso positivo aceito) |

Os testes de hoje que o AC3 e o AC4 nomeiam: o arquivo real de hoje com a forma posta nas linhas 42 e 47 já foi medido na tabela (1) e (2) (544/544 e 924/924); as 59 fontes acima são acrescentadas ao fim (a medição de "hoje" é a das sondas, 0 acusação).

## Texto exato dos comentários (limites declarados)

Cada comentário novo ou alterado, com o que afirma e como foi conferido. **Frase que fica falsa no `main` é o que mais custou rodadas de gate**: cada afirmação abaixo tem a medida ou o `arquivo:linha` que a sustenta, e o que **não** foi conferido está dito como "NÃO foi conferido".

**C1: parágrafo novo no fim do item (x)** (inserido depois da linha `//     na revisão do PR.`, `:787`, antes da linha em branco; só linhas `+`):

```ts
//     REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079): o teste
//     REL-FIX-086 (AC7) (`unicodeSpaceProblems`) reprova, em todo `.github/workflows/*.yml` e `.yaml` e em TODA linha
//     (comentário e corpo de `run:` inclusive), um destes 18 caracteres: U+000B, U+000C, U+00A0, U+1680, U+2000 a U+200A,
//     U+202F, U+205F e U+3000. O `\s` do JavaScript os trata como espaço e o YAML não: G2, G3 e a `shellValue` (G5) tiram o
//     comentário de fim de linha por `\s+#`, então `persist-credentials: false`, U+00A0 e `# c` na mesma linha passa nos
//     três e o `yaml` 2.9.0 lê o valor com o caractere e o comentário dentro (medido na story, nas 36 formas com `pc` e
//     `nv`; o PyYAML 6.0.3 lê assim em 32 e recusa as 4 com U+000B e U+000C). Não muda G2, G3 nem a `shellValue`, que
//     seguem lendo por `\s`: o que os protege é este teste, e ele vale também para todo guardrail deste arquivo que leia
//     workflow por `\s`, sem medir um a um. NÃO é reprovado: a tabulação (o `yaml` 2.9.0 e o libyaml a leem como separador
//     do comentário e o PyYAML em Python puro recusa; os testes de hoje aceitam), U+0085, CR, U+2028 e U+2029 (a
//     REL-FIX-079 os trata na janela da chave) e U+FEFF (R4 da REL-FIX-073); nem caracteres que o `\s` não casa (U+200B,
//     U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles (medido na story). Falso positivo aceito (falha alto;
//     conserto: trocar por espaço comum ou apagar): um desses caracteres em comentário, em `name:` ou em corpo de `run:`
//     (hoje 0 nos 7 workflows). O teste REL-FIX-086 (AC7) (`caseKeyProblems`) reprova, em todo workflow, a chave
//     `persist-credentials` ou `node-version` escrita com letra em outra caixa (`PERSIST-CREDENTIALS: true`,
//     `Node-Version: '18.0.0'`), com ou sem aspas e como `? chave`: o PyYAML 6.0.3 e o `yaml` 2.9.0 leem duas chaves, G2 e G3
//     leem só a minúscula e a chave repetida compara a caixa. Qual valor o runner entrega ao `actions/checkout` e ao
//     `actions/setup-node` com as duas chaves NÃO foi conferido, e a regra reprova a forma de qualquer modo. NÃO é lido:
//     outro input em outra caixa (`Cache:`), `- Node-Version:` em item de lista e o valor. Falso positivo aceito: linha de
//     corpo de `run: |` que abra com `Node-Version:` ou `persist-credentials:` em outra caixa. Desde a REL-FIX-086 a linha
//     acusada pela REL-FIX-079 mostra esses caracteres como `<U+XXXX>`, e a frase acima sobre recuo que começa por
//     U+00A0, U+3000, U+000B ou U+000C passou a ter dono: essas formas reprovam no teste REL-FIX-086 (AC7), e só a
//     tabulação no recuo segue sem leitura.
```

| Afirmação do C1 | Sustento |
|---|---|
| os 18 caracteres e que o `\s` os casa | `/\s/` sobre 0 a 0x10FFFF (25 pontos de código; menos os 7 excluídos, 18; igual à lista da linha B-126) |
| G2, G3 e `shellValue` tiram o comentário por `\s+#` | `:898`, `:914`, `:842` |
| o `yaml` 2.9.0 lê o valor com o caractere nas 36 formas; o PyYAML lê assim em 32 e recusa 4 (U+000B e U+000C) | tabela (1): `yaml` `T` 36; PyYAML `T` 32 e `R` 4 |
| a tabulação não é reprovada, e como é lida | tabela (1), fora do conjunto: libyaml e `yaml` literal, PyYAML Python puro recusa; arquivo 544/544 |
| U+200B, U+2060, U+180E e U+00AD já reprovam em G2 e G3 | tabela (1), fora do conjunto: 490/544 e 507/544, com o G2 ou o G3 entre os vermelhos (sondas) |
| "hoje 0 nos 7 workflows" | levantamento (0 linha; 1493 linhas) |
| os dois leitores leem duas chaves, G2 e G3 só a minúscula e a chave repetida compara a caixa | tabela (2); `:898`, `:912`, `:1787-1789` |
| "qual valor o runner entrega ... NÃO foi conferido" | verdade: não conferido (ver "Não conferido") |
| a frase de `:774-776` sobre recuo com U+00A0, U+3000, U+000B ou U+000C "passou a ter dono" | fontes `recuo-U+00A0-pc` e `recuo-U+00A0-nv` (reprovam pelo detector novo) e o AC1 (os 18 em qualquer linha); só o NBSP foi posto na fonte, os outros três seguem o mesmo `YAML_NOT_SPACE` |
| "a linha acusada pela REL-FIX-079 mostra esses caracteres como `<U+XXXX>`" | `CONTINUATION_BREAKS` (troca 2) e o teste `REL-FIX-086 (AC6)` da mensagem da `REL-FIX-079` |

O parágrafo da `REL-FIX-079` (`:765-787`) **não é editado**: a frase dele sobre o recuo com U+00A0 etc. continua verdadeira para o detector dele; o C1 diz que o conjunto passou a reprová-la.

**C2: comentário da `shellValue`** (`:840`; troca 4: 1 linha `-` e 2 `+`):

```ts
// Valor de `shell:` como o YAML o leria numa linha de bloco ou num item em fluxo, desde que a linha não tenha espaço Unicode
// (o teste REL-FIX-086 (AC7) o reprova nos workflows; o `\s` da função o trataria como espaço).
```

Sustento: a `shellValue` não muda; para linha com U+00A0, U+202F ou U+3000 antes de `#` ela devolve `bash` (sonda), e o YAML lê `bash`, o caractere e `# c` (tabela (1), `shell:`). A frase de hoje ("como o YAML o leria") é falsa para essas linhas; a nova diz a condição.

**C3 a C6: comentários dentro do código novo** (texto exato nos blocos acima): o da troca 1 (`workflowFilesOf`: "Arquivos de workflow lidos: `.yml` e `.yaml`, em ordem; ..."), o da troca 2 (os 18 caracteres e a mensagem), o do início do bloco do fim ("Dois detectores por acréscimo ...") e os três do meio do bloco (`// Fontes: ...`, `// TEST-RF79-02 e TEST-RF79-01 (Q09) ...`, `// TEST-RF79-01 (Q13) ...`, `// TEST-RF79-01 (Q17) ...`). Sustento: o `:13` já tem os dois sufixos (medido: `.yaml` é varrido); o `\s` menos os 7 é o conjunto (medido); os dois detectores e a regra são os do bloco.

**Não alterados de propósito** (ficam verdadeiros): o comentário do G2 (`:897`, "comentário de fim de linha (espaço + `#`) aceito; o valor continua literal") fala do espaço comum e continua certo para o que o teste aceita; a `CONTINUATION_FIX` (`:2467-2473`), cujo "ou o caractere, mostrado como <U+XXXX>" já valia para os separadores e passa a valer também para os 18 (o AC6 só confere o início "Conserto: apague" e a frase da exceção); o cabeçalho de `:2437-2445`, que descreve o detector da `REL-FIX-079`.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape `\u{…}`.

1. **AC1 (detector de espaço Unicode).** `unicodeSpaceProblems(file, source)` lê por **linha física** (divisão só por LF). Para cada linha que tenha um dos 18 caracteres (`YAML_NOT_SPACE`), devolve uma entrada `{ file, line (de 1), text, chars }`: `text` = a linha com cada um deles trocado por `<U+XXXX>` (quatro dígitos hexadecimais em caixa alta), aparada nos dois lados e cortada a 120; `chars` = os rótulos distintos, na ordem em que aparecem. Vale para **toda** linha (comentário e corpo de `run:` inclusive) de todo `workflowFiles`. **Não** acusa espaço, TAB, CR, U+0085, U+2028, U+2029, U+FEFF, U+200B, U+2060, U+180E nem U+00AD. Fica vermelho com MU1 a MU16, MU18, MU19, MS1 e MS2.
2. **AC2 (detector de caixa).** `caseKeyProblems(file, source)` lê por linha física (LF); depois do recuo (espaços e TAB), de um `? ` opcional e de uma aspa simples ou dupla opcional, lê letras e hifens, a aspa de fecho opcional, espaços opcionais e `:` ou o fim da linha; se o nome em minúsculas é `persist-credentials` ou `node-version` **e** o nome não é igual a ele mesmo em minúsculas, devolve `{ file, line, key, text }` (`key` = o nome como escrito; `text` = a linha aparada, cortada a 120). Fica vermelho com MC1 a MC10 e MC12 (MC13 é equivalente, declarado).
3. **AC3 (burlas).** As 47 fontes de burla reprovam: o detector acusa **ao menos uma linha dentro da fonte** e **nenhuma fora dela**, no arquivo da fonte (`ci.yml` ou `staging.yml`); nas de espaço, `chars` é exatamente o rótulo do caractere; as com `guards` têm de ser **aceitas hoje** pela cópia de G2 ou G3 e pela chave repetida (asserção dentro do teste). Mais o teste da `shellValue` (`shell-NBSP`): `shellValue(' bash\u{00A0}# c')` devolve `bash`.
4. **AC4 (controles).** Os 9 controles passam (`[]`).
5. **AC5 (falsos positivos aceitos e fixados).** `U+00A0-em-comentario`, `U+00A0-em-run` e `corpo-de-run-Node-Version` reprovam (a regra é de texto; o limite é declarado no C1); nenhum aparece em workflow de hoje.
6. **AC6 (mensagens).** Três testes. (a) A falha de `assertNoUnicodeSpaces` sobre três linhas lista `.github/workflows/ci.yml:<linha>: <texto aparado a 120, com <U+XXXX>> (<chars separados por vírgula e espaço>)` seguida de `\n`, na ordem, **antes** do conserto (`Conserto: troque`), uma vez só; sem caractere cru da lista; os caracteres repetidos na linha saem uma vez; texto cortado a 120 (118 `z` mais `# ` e espaço). (b) A de `assertNoCaseKeys` lista `.github/workflows/ci.yml:<linha>: <texto aparado> (chave "<chave>")` seguida de `\n`, na ordem, e o conserto (`Conserto: escreva`) uma vez, depois delas. (c) A mensagem da `REL-FIX-079`: a linha acusada só com 12 espaços e U+00A0 sai com o texto `<U+00A0>` (hoje vazio) e a linha `|| <19` com três espaços no fim sai `|| <19`. Fica vermelho com MU11 a MU14, MU18, MU19, MC9, MC10, MC12, MM1 e MQ9.
7. **AC7 (os 7 workflows reais).** `assertNoUnicodeSpaces(scanWorkflows(unicodeSpaceProblems, readWorkflow))` e `assertNoCaseKeys(scanWorkflows(caseKeyProblems, readWorkflow))` verdes **sem editar workflow** (0 achado, medido). Fica vermelho com MC3 e MC8.
8. **AC8 (lacunas do `TEST-RF79-01`).** Três testes: o `#nota` e o `#` mais recuados que a chave, entre ela e a irmã, passam para as duas chaves (Q13, Q13b); `workflowContinuationProblems(read, [...workflowFiles, 'extra.yaml'])` acusa a continuação de `extra.yaml` na linha 2 (Q17); `workflowFilesOf(['b.yaml', 'a.yml', 'c.txt', 'a.yml.bak', 'node.js.yml'])` devolve `['a.yml', 'b.yaml', 'node.js.yml']` (Q17b e a ordem). O Q09 é a segunda asserção do teste (c) do AC6.
9. **AC9 (comentários).** O C1 entra como linhas `+` depois de `:787`; o C2 troca `:840`; os comentários do código novo são os dos blocos. Nenhum outro comentário muda.
10. **AC10 (nada removido, pulado nem afrouxado).** `git diff -U0` do arquivo contra `39552e2`: **só 4 linhas `-`**, as da troca 1 (`:13`), da troca 4 (`:840`), da troca 2 (`:2450`) e da troca 3 (`:2475`), todas código ou comentário, **nenhuma dentro de um teste ou asserção**; medido no protótipo: **229 `+` e 4 `-`**. Nenhum `skip`, `todo` nem `only`; os 544 nomes de teste de hoje seguem, sem repetição; as contagens só crescem: arquivo **544 → 612**, pasta **924 → 992**, `npm test` **2455 → 2523** (**2455 + 68**; medir de novo antes de começar, se outra story entrar antes).
11. **AC11 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; o pacote `yaml` e o PyYAML **não** entram (só nas sondas); `guardrails-sem-import.test.ts` verde sem edição.
12. **AC12 (escopo e higiene).** `git diff --stat 39552e2` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste. **Nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria: Cc fora o LF, Cf, Zl, Zp, Zs fora o U+0020, e CR; os escapes ficam como escape; o protótipo e esta story dão 0, medido).
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 68 (protótipo: 2523/2523). No CI do PR, o total do "Quality Gates" é o da base do `main` mais 68 e "Piso de cobertura: OK.".

## Mutantes que `@dev` e `@qa` devem matar

Medidos por mim no protótipo (612 testes; cada mutante um por vez, trecho único com contagem 1 conferida por script; arquivo isolado e restaurado). Todos têm 0 vermelho no código real.

| # | Mutação (trecho trocado, contagem 1) | Vermelhos | Morre por |
|---|---|---|---|
| **MU1** | sem U+000B e U+000C | 4/612 | `AC3: space U+000B-pc`; `AC3: space U+000B-nv` |
| **MU2** | sem U+00A0 | 10/612 | `AC3: space U+00A0-pc`; `AC3: space U+00A0-nv` |
| **MU3** | sem U+1680 | 2/612 | `AC3: space U+1680-pc`; `AC3: space U+1680-nv` |
| **MU4** | faixa perde U+200A | 2/612 | `AC3: space U+200A-pc`; `AC3: space U+200A-nv` |
| **MU5** | faixa perde U+2000 | 2/612 | `AC3: space U+2000-pc`; `AC3: space U+2000-nv` |
| **MU6** | sem U+202F | 3/612 | `AC3: space U+202F-pc`; `AC3: space U+202F-nv` |
| **MU7** | sem U+205F | 2/612 | `AC3: space U+205F-pc`; `AC3: space U+205F-nv` |
| **MU8** | sem U+3000 | 3/612 | `AC3: space U+3000-pc`; `AC3: space U+3000-nv` |
| **MU9** | com U+200B | 1/612 | `AC4: space U+200B-no-comentario` |
| **MU10** | com tabulacao | 1/612 | `AC4: space tabulacao-pc` |
| **MU11** | texto cru (sem <U+XXXX>) | 1/612 | `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MU12** | sem o corte em 120 (espaco) | 1/612 | `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MU13** | sem trim (espaco) | 1/612 | `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MU14** | sem Set (espaco) | 1/612 | `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MU18** | conserto repetido por problema (espaco) | 1/612 | `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MU19** | sem o conserto (espaco) | 1/612 | `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MC1** | sem persist-credentials | 5/612 | `AC3: case pc-MAIUSCULA-depois`; `AC3: case pc-Capitalizada-antes` |
| **MC2** | sem node-version | 5/612 | `AC3: case nv-Capitalizada-depois`; `AC3: case nv-MAIUSCULA-antes` |
| **MC3** | sem a guarda da minuscula exata | 13/612 | `AC7: nenhum workflow tem persist-credentials nem node-ve`; `AC3: case pc-MAIUSCULA-depois` |
| **MC4** | sem aspas na chave | 1/612 | `AC3: case pc-entre-aspas` |
| **MC5** | sem chave explicita ? | 1/612 | `AC3: case nv-chave-explicita` |
| **MC6** | sem fim de linha como fecho | 1/612 | `AC3: case nv-chave-explicita` |
| **MC7** | sem ancora ^ (chave em qualquer lugar) | 1/612 | `AC4: case comentario-com-a-chave (controle, ci.yml) pass` |
| **MC8** | so a caixa alta (compara com toUpperCase) | 14/612 | `AC7: nenhum workflow tem persist-credentials nem node-ve`; `AC3: case pc-MAIUSCULA-depois` |
| **MC9** | linha contada de 0 (caixa) | 1/612 | `AC6: a falha da chave em outra caixa lista arquivo, linh` |
| **MC10** | sem trim (caixa) | 1/612 | `AC6: a falha da chave em outra caixa lista arquivo, linh` |
| **MC12** | sem o conserto (caixa) | 1/612 | `AC6: a falha da chave em outra caixa lista arquivo, linh` |
| **MC13** | a regra aceita chave com sublinhado (NODE_VERSION) | 0/612 | **vivo, equivalente** |
| **MM1** | mensagem da 079: CONTINUATION_BREAKS volta ao de antes | 1/612 | `AC6: a mensagem da REL-FIX-079 mostra o espaço Unicode c` |
| **MQ9** | trimStart na mensagem da 079 | 1/612 | `AC6: a mensagem da REL-FIX-079 mostra o espaço Unicode c` |
| **MQ13** | CONTINUATION_SKIP exige espaco depois de # | 1/612 | `AC8: comentário "\#nota" e "\#" mais recuados que a chav` |
| **MQ13b** | CONTINUATION_SKIP: # sozinho conta | 1/612 | `AC8: comentário "\#nota" e "\#" mais recuados que a chav` |
| **MQ17** | varredor da 079 so le .yml | 1/612 | `AC8: o varredor da REL-FIX-079 acusa a continuação num a` |
| **MQ17b** | filtro da lista so .yml | 1/612 | `AC8: a lista de arquivos de workflow aceita .yml e .yaml` |
| **MQ17c** | filtro da lista sem sort | 1/612 | `AC8: a lista de arquivos de workflow aceita .yml e .yaml` |
| **MU15** | linha contada de 0 (espaco) | 2/612 | `AC5: space U+00A0-em-comentario (falso positivo fixado, `; `AC6: a falha do espaço Unicode lista arquivo, linha, tex` |
| **MU16** | arquivo acusado sempre ci.yml (espaco) | 1/612 | `AC3: space staging-espaco` |
| **MS1** | scanWorkflows so ci.yml por padrao | 2/612 | `AC3: space staging-espaco`; `AC3: case staging-caixa` |
| **MS2** | scanWorkflows sem o arquivo no problema (readFile errado) | 50/612 | `AC3: space U+000B-pc`; `AC3: space U+000B-nv` |

Os mutantes `MQ9`, `MQ13`, `MQ13b`, `MQ17` e `MQ17b` são os `Q09`, `Q13`, `Q13b`, `Q17` e `Q17b` da tabela (3) de hoje (**544/544 vivos na base**). `MQ17c` (a lista sem `.sort()`) é extra. **`MC13` é equivalente:** aceitar `_` no nome da chave não muda o resultado, porque `node_version` não está em `CASE_KEY_NAMES` (a `NODE_VERSION-env` é o controle). `DUP_KEY_BREAK` é constante compartilhada: não mutá-la aqui (afeta `dupKeyProblems` e `foldedFormProblems`).

**Vermelho antes do verde (T3):** com os testes escritos **antes** (detectores devolvendo `[]`, `CONTINUATION_BREAKS`, `workflowContinuationProblems` e `:13` como estão): **55 vermelhos de 612** (47 burlas, 3 falsos positivos, as 3 mensagens e os 2 do AC8 que dependem de código novo, Q17 e Q17b); ficam verdes os 9 controles, os 2 testes dos 7 workflows, o da `shellValue` e o Q13.

## Tarefas (ordem TDD)

- [ ] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-079` (`issues:` `SEC-RF79-01`, `SEC-RF79-02`, `TEST-RF79-01`, `TEST-RF79-02`; `po_pos_gate`) e, em `ci-workflows.test.ts`, `:13`, `:723-787` (item (x)), `:840-846` e `:890-922` (G2, G3, `shellValue`), `:1760-1795` (`dupKeyProblems`), `:2121-2140` (`foldedGuardAccepts` e as constantes), `:2437-2603` (o bloco da `REL-FIX-079`).
- [ ] **T2.** Base: medir o arquivo (544), a pasta (924) e o `npm test` (2455) na cabeça do worktree **antes** de editar; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [ ] **T3 (vermelho).** Escrever as fontes, os testes das mensagens e os dois do AC8 (e só as constantes `YAML_NOT_SPACE`, `scanWorkflows`, `unicodeLabel` e as funções devolvendo `[]`); ver **55 vermelhos de 612** (AC3, AC5, AC6, AC8).
- [ ] **T4 (verde).** Implementar `unicodeSpaceProblems` e `caseKeyProblems` (AC1, AC2), as trocas 1 a 3, e ver 612/612; os 7 workflows com 0 achado (AC7).
- [ ] **T5 (comentários).** C1 e C2 (AC9); registrar as linhas `+` e `-` (AC10).
- [ ] **T6 (mutantes).** Aplicar os 39 mutantes da tabela (um por vez, em cópia do repositório inteiro, contagem 1 por script); registrar `falhou/total` e o nome; `MC13` fica vivo e equivalente; apagar a cópia (AC1 a AC8).
- [ ] **T7.** Conferir AC10 a AC13 (`git diff -U0`, contagens, workflows sem diff, varredura de invisíveis, `lint`, `typecheck` e `test` da raiz); marcar caixas, File List, Dev Agent Record e Change Log.

## Riscos

1. **Mesmo arquivo que a B-123.** As duas editam a vizinhança de `:2448-:2475` e o item (x). Esta vem primeiro (plano); a B-123 refaz o rebase e mede de novo (AC10). Conflito textual possível só se outra story acrescentar ao fim do arquivo antes.
2. **Quatro linhas `-` fora de teste.** As trocas 1 a 4 editam código e comentário de teste da `REL-FIX-079` e do arquivo-base; os 544 testes de hoje seguem verdes (medido no protótipo). Se o `@po` preferir 0 linha `-` (D2), o Q17 e o Q17b ficam vivos, a mensagem do (4) não muda e o comentário da `shellValue` fica como está.
3. **Falso positivo da regra larga.** Um dos 18 caracteres digitado sem querer (copiado de uma página) em comentário, `name:` ou `run:` reprova o arquivo. A falha diz o caractere como `<U+XXXX>`, a linha e o conserto (trocar por espaço comum). Hoje 0 nos 7 workflows.
4. **Caractere invisível ao escrever as fontes.** A forma `\uXXXX` de quatro dígitos vira caractere literal ao colar (também ao preparar esta story); o protótipo usa `\u{…}` e a flag `u`. A varredura do AC12 é obrigatória.
5. **Os leitores discordam.** U+000B e U+000C (PyYAML e libyaml recusam, o `yaml` 2.9.0 lê o texto), U+205F depois de `node-version` (o libyaml lê o literal) e o TAB (o PyYAML em Python puro recusa). A regra reprova os 18 de qualquer modo (falha fechada); o que o runner do GitHub faz **não foi conferido**.
6. **A regra de caixa mira só duas chaves.** Outro input em outra caixa (`Cache:`, `Token:`) não é lido; só essas duas têm guardrail.
7. **`CONTINUATION_BREAKS` agora é `'gu'`.** Muda a flag da expressão que a `REL-FIX-079` usa no `shown`; o `replace` com `g` e `u` troca CR, U+0085, U+2028 e U+2029 como antes (os 544 testes de hoje, entre eles o AC3 da `REL-FIX-079` com o `<U+2028>`, seguem verdes no protótipo).
8. **O protótipo não é a implementação.** O `@dev` escreve a dele e mede.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml`, em `web/src` e em `.aiox-core/`.
- **Ler** o valor, ou saber o que o runner faz com o texto (a regra reprova a forma).
- A **B-123**: continuação de `- project:` (G4) e de `shell:` (`defaults.run` e por passo, G5); a chave `shell:` e a `- project:` não entram em `CONTINUATION_KEY` aqui.
- Editar G2, G3, a `shellValue`, `dupKeyProblems` ou a cópia `foldedGuardAccepts` (TEST-RF73-03 segue declarado no item (x)); trocar `\s+#` por `[ \t]+#` (alternativa C do (1)).
- Reprovar TAB, U+0085, CR, U+2028 e U+2029 em geral, U+200B, U+2060, U+180E, U+00AD e outros invisíveis que o `\s` não casa (G2 e G3 já reprovam a linha com eles; medido); reprovar TAB em recuo (limite declarado da `REL-FIX-079`).
- Outros inputs em outra caixa, outros YAML (`.github/actions/`, `dependabot.yml`, ruleset).
- Editar o plano, os gates ou `docs/STATUS.md` (do orquestrador e do `@qa`).

## Não conferido (registro do `@sm`)

- **Como o runner do GitHub Actions lê** as formas (espaço Unicode antes de `#`, chave em outra caixa, YAML inválido) e o que entrega às ações; nenhuma execução no Actions. PyYAML 6.0.3 (Python puro e libyaml) e `yaml` 2.9.0 são só três leitores e discordam em formas inválidas.
- **Qual valor o runner entrega** ao `actions/checkout` e ao `actions/setup-node` quando há duas chaves que diferem só na caixa (o `INPUT_<NOME>` em maiúsculas vem do gate da `REL-FIX-079`, não refeito); o que o runner faz com `shell: bash\u{00A0}# c`.
- **O código dos dois `actions/*`** não foi relido nesta story.
- **O texto exato dos mutantes Q09, Q13 e Q17 do `@qa`:** o gate só os nomeia ("texto aparado só no começo", "comentário sem espaço depois de `#`", "só `.yml` varrido"); os trechos da tabela (3) são os meus.
- **Outras versões** do PyYAML, do libyaml e do `yaml`; outros leitores.
- **Formas fora das medidas:** U+0085, CR, U+2028 e U+2029 sozinhos antes de `#` (tratados pela `REL-FIX-079` só na janela das duas chaves); `shell:` com U+000B ou U+000C; mapas de fluxo (`with: { ... }`) com a chave em outra caixa (G2 e G3 já reprovam o fluxo).
- **`lint`, `typecheck` e `npm test`** rodei no `web/` da cópia (a raiz só delega, `package.json:11-13`); não rodei os três da **raiz** do repositório nem `check:predeploy`.
- **CI do PR, E2E, build, CodeRabbit** (CLI só no WSL do dono): não executados.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção. Sem PII: as amostras são sintéticas (`x`, `c`, `a`, `b`, `k`, `|| <19`, `22.18.0`, `18.0.0`, `bash`, `npm`). Nenhum dado clínico. O repositório é público: nenhuma credencial nem caminho de sistema na story. Invariante 7 (sem PII em logs): as mensagens do guardrail mostram só trechos de workflow.

## File List (prevista)

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Quatro trocas de linha existente (`:13`, `:840`, `:2450`, `:2475`); parágrafo C1 no item (x); bloco do fim: `unicodeLabel`, `unicodeSpaceProblems`, `CASE_KEY_NAMES`, `CASE_KEY`, `caseKeyProblems`, `scanWorkflows`, `UNICODE_SPACE_FIX`, `CASE_KEY_FIX`, `assertNoUnicodeSpaces`, `assertNoCaseKeys`, tabela `SOURCES_086`, laço das fontes e 9 testes soltos (2 dos 7 workflows, `shellValue`, 3 mensagens, Q13, Q17, Q17b). |
| `docs/stories/REL-FIX-086.guardrails-de-workflow-reprovam-espaco-unicode-e-chave-em-outra-caixa.md` | Esta story (status, tarefas, File List, Dev Agent Record e Change Log) |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (largura da regra do espaço Unicode).** **Proposta: A (larga)**, nos 18 caracteres, em toda linha. Motivo: a linha B-126 e o `@po` pós-gate a preferem; medido 0 achado nos 7 workflows; cobre `shellValue` e qualquer `\s` sem medir um a um; a estreita (B) deixa cada guardrail futuro com a própria cópia. Custo: o falso positivo fixado (caractere em comentário ou `run:`). Se o `@po` escolher a estreita, os testes `U+00A0-em-comentario` e `U+00A0-em-run` viram controles (menos 0 testes; muda o texto do C1).
- **D2 (linhas `-`).** **Proposta: aceitar 4 linhas `-`** (`:13`, `:840`, `:2450`, `:2475`), todas código ou comentário, nenhuma dentro de teste ou asserção. Motivo: sem a troca de `:2450` a mensagem do (4) não muda (o `shown` de `:2462` só troca os quatro separadores e o `trim()` de `:2463` apaga o U+00A0); sem a de `:2475` não há como pôr uma fonte `.yaml` no varredor; a de `:13` e a de `:840` fecham o Q17b e a frase falsa. A `REL-FIX-079` exigiu "só `+`"; esta story mostra que o plano não consegue o que pede nos itens (3) e (4) com 0 `-`. Alternativa: 0 `-` e declarar Q17, Q17b e a mensagem como limites (muda o AC6 (c), o AC8 e os totais).
- **D3 (Q17b: `workflowFilesOf`).** **Proposta: sim** (a linha `:13` vira função, 1 `-`). Motivo: único jeito de matar o mutante do filtro sem amarrar por texto (a crítica do TEST-RF73-03). Alternativa: só o Q17 (varredor), e declarar o filtro de `:13` no item (x).
- **D4 (comentário da `shellValue`, `:840`).** **Proposta: editar** (C2). Motivo: a frase de hoje fica falsa para a linha com espaço Unicode; trocar a frase é 1 `-` e evita uma frase falsa no `main`. Alternativa: deixar e só declarar no C1.
- **D5 (desenho da caixa).** **Proposta: A** (a chave `persist-credentials` ou `node-version` em outra caixa reprova, qualquer linha, `? ` e aspas aceitos). Motivo: mais curta; sozinha já reprova em G2 e G3, então só o par é novo. Alternativas B (todo `with:`) e C (`dupKeyProblems` sem diferença de caixa) na tabela.
- **D6 (TAB e quebras fora do conjunto).** **Proposta: fora** (TAB, CR, U+0085, U+2028, U+2029 e U+FEFF). Motivo: TAB antes de `#` é lido como comentário pelo libyaml e pelo `yaml` 2.9.0 (medido) e os testes de hoje o aceitam; as quatro quebras têm tratamento próprio (`REL-FIX-079`, detectores de linha); U+FEFF é o R4. Se o `@po` quiser TAB, vira um 19º caractere e quebra a fonte `tabulacao-pc` (vira burla).
- **D7 (estimativa).** **Proposta: 0,2 d** (palpite, não medido; a linha diz 0,15 d). Motivo: 68 testes, 39 mutantes e 4 trocas em código existente; o protótipo está medido, então a parte do `@dev` é copiar e refazer os mutantes.
- **D8 (36 fontes de espaço, duas chaves por caractere).** **Proposta: manter** `pc` e `nv` por caractere. Motivo: G2 e G3 leem de formas diferentes e o `nv` do U+205F tem um leitor que diverge (libyaml); custo: 18 testes a mais que só `pc`. Alternativa: só `pc` nos 18 e `nv` em U+00A0, U+202F e U+205F (menos 15 testes).
- **D9 (número da B-123 e ordem).** **Proposta: manter a ordem do plano** (esta primeiro) e anotar, na B-123, que `scanWorkflows`, `YAML_NOT_SPACE` e `SOURCES_086` já existem. Motivo: evita a B-123 reabrir o mesmo trecho.

## Divergências entre a linha B-126 do plano e o código desta árvore

1. **Números:** a linha cita 908/908 e 843/843 (pasta); hoje a pasta é **924/924** (outras stories entraram) e o arquivo **544/544**; o total da base é **2455**.
2. **Q17 não é um furo hoje:** a linha escreve "só arquivos `.yml` varridos"; `workflowFiles` (`:13`) já inclui `.yaml` e um `.yaml` com continuação reprova (medido). O que falta é matar o mutante (D2, D3).
3. **`shellValue` (G5):** a linha diz "não medido"; medido: lê `bash` com U+00A0, U+202F e U+3000, e o passo com `shell: bash\u{00A0}# c` passa o arquivo (544/544); o `defaults.run.shell` com a mesma forma já reprova na `REL-FIX-002` (543/544).
4. **U+2001 a U+200A, U+000B e U+000C:** a linha só mediu seis caracteres e dizia o `\s` casar os outros "não medidos"; medidos os 18: todos passam o arquivo (544/544) e o `yaml` 2.9.0 lê o texto em todos.
5. **Leitores:** a linha diz PyYAML, libyaml e `yaml` leem o texto nas formas medidas; com U+000B e U+000C o libyaml também recusa (não só o PyYAML) e com U+205F depois de `node-version` o libyaml lê o literal `22.18.0`.
6. **Edição de linha existente:** a linha pede mostrar os espaços como `<U+XXXX>` e "os três mutantes de (3) morrem", "sem afrouxar os testes de hoje"; isso só se obtém trocando 4 linhas de código ou comentário (D2), o que a linha não diz.
7. **`with:` de checkout e setup-node:** a linha pede a chave repetida "no `with:` de checkout e setup-node"; o desenho recomendado não reconhece o `with:` (a chave em outra caixa reprova em qualquer linha), porque sozinha já reprova em G2 e G3 (D5).
8. **Linha 47 do `ci.yml`:** a linha escreve `node-version: 22.18.0` sem aspas; o `ci.yml` real tem aspas simples e a forma com aspas fechadas seguidas de texto é YAML inválido; por isso a forma `nv` troca a linha inteira (como na `REL-FIX-079`).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Item | Resultado |
|---|---|---|
| 1. Objetivo e contexto | Objetivo, valor (linguagem simples e código com `arquivo:linha` conferido em `39552e2`), relação com o plano (B-126, `:176`) e dependência (B-121 Done; B-123 depois) | OK |
| 2. Guia técnico | Arquivo único identificado, trocas e bloco exatos, sem variável de ambiente, API nem workflow; exceção ao padrão (4 linhas `-`) declarada | OK |
| 3. Referências | Gate (`issues:`, `po_pos_gate`), story de origem, plano `:173` e `:176`, linhas do arquivo de teste | OK |
| 4. Autocontida | 36 formas de espaço e 8 de caixa medidas em três leitores, 5 mutantes de hoje vivos, 59 fontes com "hoje" e "depois", 39 mutantes do protótipo, casos de borda (TAB, U+0085, U+200B, `defaults.run.shell`, `.yaml`, `staging.yml`) | OK |
| 5. Testes | Vermelho antes do verde (55/612), verde no código real (612/612), controles, falsos positivos fixados, mutantes mortos (38 de 39, 1 equivalente) | OK |
| 6. CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) | N/A |
| Sem invenção (Art. IV) | Afirmações vêm de leitura ou de execução em cópia; o que não foi executado está em "Não conferido"; o texto dos mutantes do `@qa` não existe no gate e os trechos são declarados meus | OK |
| Pendências | D1 a D9 do `@po`; estimativa não medida; `lint`, `typecheck` e `npm test` da **raiz** não rodados pelo `@sm` (rodados no `web/` da cópia) | registradas |

`[AUTO-DECISION]` Regra larga (A) para o espaço Unicode → motivo: preferência do `@po` na linha; 0 achado nos 7 workflows; cobre G5 sem medir.
`[AUTO-DECISION]` Caixa só nas duas chaves, sem reconhecer o `with:` → motivo: sozinha já reprova em G2 e G3; só o par é novo.
`[AUTO-DECISION]` TAB fora do conjunto → motivo: medido, é comentário válido para dois dos três leitores e os testes de hoje o aceitam.
`[AUTO-DECISION]` Quatro linhas `-` em vez de zero → motivo: o plano pede a mensagem com o caractere e a morte dos mutantes do (3), impossíveis só com `+`; ficam em decisão do `@po` (D2).
`[AUTO-DECISION]` Escapes `\u{…}` com a flag `u` → motivo: `\uXXXX` de quatro dígitos virou caractere literal ao colar.
`[AUTO-DECISION]` Texto da story gerado a partir dos arquivos rodados → motivo: sem digitar de novo, sem divergência entre story e protótipo.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Story criada em Draft a partir da linha B-126 do plano e do gate da `REL-FIX-079` (SEC-RF79-01, SEC-RF79-02, TEST-RF79-01, TEST-RF79-02): 36 formas de espaço Unicode e 8 de caixa medidas em PyYAML, libyaml e `yaml` 2.9.0; protótipo descartável (612/612, 2523/2523); 39 mutantes; 9 decisões para o `@po`; 8 divergências com o plano. |
