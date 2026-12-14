# REL-FIX-086 — Guardrails de workflow: espaço Unicode que o YAML não lê como espaço, chave em outra caixa e as lacunas de teste da `REL-FIX-079` (só teste)

**Status:** Done
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-14
**Base da medição:** worktree `wt-b126`, branch `local/b126`, base `39552e2` (`origin/main`, PR #157 mesclado). Node v22.23.5; `web/node_modules` do repositório principal por link (removido no fim). Medido por mim na base: `ci-workflows.test.ts` isolado **544/544**; pasta `web/tests/unit/guardrails/*.test.ts` **924/924**; `npm test` do `web/` **2455/2455** com "Piso de cobertura: OK." (a raiz só delega: `package.json:11-13`). Com o protótipo desta story aplicado na cópia: arquivo **612/612**, pasta **992/992**, `npm test` **2523/2523** com "Piso de cobertura: OK.", `eslint` do `web/` e `tsc --noEmit` com saída 0, `guardrails-sem-import.test.ts` 3/3 (544 + 68; 924 + 68; 2455 + 68). `git diff -U0` do arquivo de teste contra a base: **229 linhas `+` e 4 `-`** (as 4 estão no AC10 e na D2).
**Medição do `@po` (prevalece; D5 e textos exatos):** o texto desta story depois das decisões do `@po`, aplicado por script a partir dos blocos `ts` numa cópia `git archive HEAD` de `8d94e53`: arquivo **617/617**, pasta **997/997**, `npm test` do `web/` **2528/2528** com "Piso de cobertura: OK.", `npm run lint` e `npm run typecheck` **da raiz** com saída 0, `guardrails-sem-import.test.ts` 3/3; `git diff -U0` do arquivo **243 linhas `+` e 4 `-`** (544 + 73; 924 + 73; 2455 + 73). Base refeita: 544/544, 924/924, 2455/2455. Os números do `@sm` abaixo (612, 992, 2523, 229 `+`) são do protótipo anterior à D5.
**Iteração 2 (decisão do `@po` pós-gate; prevalece sobre as duas linhas acima):** protótipo do texto da subseção "Iteração 2 (decisão do `@po` pós-gate)" aplicado por script sobre `73dd077`: arquivo **624/624**, pasta **1004/1004**, `npm test` **2535/2535** com "Piso de cobertura: OK.", `npm run lint` e `npm run typecheck` da raiz com saída 0; `git diff --numstat` do arquivo contra `39552e2` **260 `+` e 4 `-`** e contra `73dd077` **23 `+` e 6 `-`** (544 + 80; 924 + 80; 2455 + 80).
**Origem:** item **B-126** de `docs/plano-conclusao-2026-12.md:176` (achados `SEC-RF79-01`, `SEC-RF79-02`, `TEST-RF79-01` e `TEST-RF79-02` do gate `docs/qa/gates/REL-FIX-079-guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.yml`, `issues:` em `:251-309`; decisão do `@po` pós-gate no mesmo gate, `po_pos_gate:` em `:393-403`, e na story `docs/stories/REL-FIX-079.guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.md`). Modelos de formato: `REL-FIX-079` e `REL-FIX-085`.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,2 d** (palpite, não medido; a linha B-126 dizia 0,15 d; D7 do `@po`). Média prioridade (pelo `SEC-RF79-01`).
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
| U+205F (medium mathematical space) | `\u{205F}` | T / T / T | T / T / T |
| U+3000 (ideographic space) | `\u{3000}` | T / T / T | T / T / T |

Totais das 36 formas: o `yaml` 2.9.0 lê `T` nas 36, sem erro; o PyYAML lê `T` em 32 e recusa 4 (`ReaderError`, U+000B e U+000C); o libyaml lê `T` em 32 e recusa 4 (*correção do `@po`*: o `@sm` registrara `L` no `nv` com U+205F; refeito pelo `@po` com o script de leitura do próprio `@sm` e com o do `@po`, o libyaml lê `22.18.0`, U+205F, `# || <19`, ou seja `T`). A linha B-126 só medira U+00A0, U+1680, U+2000, U+202F, U+205F e U+3000; os outros 12 (U+2001 a U+200A, U+000B e U+000C) estão medidos aqui.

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

**Recomendação: A.** O conjunto exclui o que o YAML lê como espaço ou quebra de linha (espaço, TAB, LF), as quebras que a `REL-FIX-079` já trata nas duas chaves (CR, U+2028, U+2029; no `shell:` elas passam hoje, medido pelo `@po`: B-123) e o U+FEFF (R4 da `REL-FIX-073`). A mensagem de (4) passa a mostrar os 18 como `<U+XXXX>` (edita a constante `CONTINUATION_BREAKS`, `:2450`; D2).

### (2): a chave em outra caixa

| Alternativa | Prós | Contras |
|---|---|---|
| **A (recomendada):** reprovar a chave `persist-credentials` ou `node-version` escrita com qualquer letra em outra caixa, em qualquer linha que a abra (depois do recuo, de `? ` e de aspa opcionais) | uma expressão regular e uma comparação; sozinha ela já reprova em G2 e G3 (medido: 490/544), então o único caso novo é o par, que é o da burla; 0 achado nos 7 workflows | não reconhece o `with:`: a linha de corpo de `run:` em bloco que abra com `Node-Version:` reprova (falso positivo fixado); não lê outros inputs (`Cache:`) |
| **B:** repetição de chave sem diferença de caixa em todo `with:` de `checkout` e `setup-node` | cobre qualquer input | precisa reconhecer o bloco (`stepWith`, `:809`), o que é a fragilidade que G2 e G3 já têm; mais código; só as duas chaves têm guardrail |
| **C:** `dupKeyProblems` comparar sem diferença de caixa | uma linha | edita um detector antigo (`:1787-1789`) e muda a regra da `REL-FIX-039` para todo mapa (em `env`, `Path` e `PATH` seriam repetição); hoje 0 mapa assim nos 7, mas é regra mais larga que o achado |

**Recomendação: A**, sem aspas obrigatórias, aceitando `? chave` (a forma explícita medida). *Ajuste do `@po` (D5):* o nome é lido como letras de qualquer alfabeto e hífens (`[\p{L}-]+`, flag `u`) e comparado em maiúsculas (`toUpperCase`), porque `pers`, U+0131, `st-credentials: true`, `per`, U+017F, `ist-credentials: true`, `persi`, U+FB06, `-credentials: true` e `node-ver`, U+017F, `ion: '18.0.0'` passavam no protótipo do `@sm` (612/612) e no `main` (544/544), e o `toUpperCase` do JavaScript leva as três grafias a `PERSIST-CREDENTIALS` e `NODE-VERSION` (medido; o que o runner faz não foi conferido).

### (3): as três lacunas de teste

- **Q09** (texto aparado dos dois lados): fonte com espaços no fim da linha acusada (`|| <19` e três espaços): o texto esperado é `|| <19`.
- **Q13** (`#nota`): controles com `#nota` e `#` mais recuados que a chave, entre ela e a irmã, para as duas chaves.
- **Q17** (`.yaml`): `workflowContinuationProblems` recebe a lista de arquivos (padrão `workflowFiles`); fonte `extra.yaml` em memória mata o varredor `.yml`-só. **Q17b** (o próprio filtro de `:13`): extrair `workflowFilesOf(names)` e testá-lo com nomes sintéticos. Alternativas para o Q17b: (b1) o texto do `:13` conferido por teste (a mesma amarração por texto que o gate criticou no TEST-RF73-03); (b2) declarar o limite no item (x). Recomendação: **Q17 e Q17b como acima** (cada um troca 1 linha de código de teste, sem afrouxar nada); ver D2 e D3.

### Fronteira com a B-123

A B-123 (plano `:173`) estende a regra de continuação da `REL-FIX-079` a `- project:` do include de `e2e-cross-browser` e a `shell:` (`defaults.run` e o por passo, G5). Esta story **não** acrescenta chave a `CONTINUATION_KEY` (`:2448`), **não** trata continuação de `shell:` nem de `- project:`, **não** mexe no G4. O que esta story toca no `shell:` é só o espaço Unicode antes de `#` (a `shellValue`, medido acima), que a regra larga cobre sem tocar a chave. *Medido pelo `@po`:* CR, U+2028 ou U+2029 antes do `#` de `shell:` (passo e `defaults.run`) passam no `main` e com esta story; é separador, da B-123 (texto proposto para a linha B-123 em "Texto proposto para o plano"). O que a B-123 herda: a função `scanWorkflows` (varredura com lista de arquivos), a constante `YAML_NOT_SPACE` e a tabela de fontes (`SOURCES_086`) como modelo; e deve ser feita **depois** (rebase sobre esta; as duas editam a vizinhança de `:2448-:2475`).

## Texto do código e das fontes (texto exato, medido)

*Iteração 2:* a `CASE_KEY`, as fontes novas e o teste do QA5 mudam conforme a subseção "Iteração 2 (decisão do `@po` pós-gate)", que prevalece sobre os blocos abaixo nessas linhas.

As quatro trocas e o bloco do fim estão nos arquivos de teste que rodei (612/612 do `@sm`; 617/617 com o texto do `@po`). O `@dev` copia o texto e ajusta só o que o `lint` pedir. **Nenhum caractere invisível literal:** os 18 caracteres vão como escape `\u{XXXX}` do TypeScript, e a expressão regular usa a flag `u`, porque a forma `\uXXXX` de quatro dígitos **virou caractere literal ao colar** (aconteceu, ao preparar esta story, em dois arquivos de rascunho; a varredura do AC12 é obrigatória).

**Troca 1** (`:13`; 1 linha `-`, 3 `+`):

```ts
// Arquivos de workflow lidos: `.yml` e `.yaml`, em ordem; função à parte para o teste REL-FIX-086 (AC8, Q17b) conferir o filtro.
const workflowFilesOf = (names: string[]) => names.filter((name) => name.endsWith('.yml') || name.endsWith('.yaml')).sort()
const workflowFiles = workflowFilesOf(readdirSync(workflowsDir))
```

**Troca 2** (`:2450`, a linha `const CONTINUATION_BREAKS = new RegExp(DUP_KEY_BREAK.source, 'g')`; 1 linha `-`):

```ts
// REL-FIX-086 (B-126, SEC-RF79-01): os espaços que o `\s` do JavaScript casa e o YAML não lê como espaço. É o `\s`
// menos espaço, tabulação e LF (o YAML os lê como espaço ou quebra de linha), menos CR, U+2028 e U+2029 (a REL-FIX-079
// os reprova na janela de `persist-credentials:` e `node-version:`; no `shell:`, pendência B-123) e menos U+FEFF (R4 da
// REL-FIX-073). `CONTINUATION_BREAKS` passa a mostrar esses caracteres como `<U+XXXX>` na mensagem da REL-FIX-079
// (TEST-RF79-02).
const YAML_NOT_SPACE = /[\u{000B}\u{000C}\u{00A0}\u{1680}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/u
const YAML_NOT_SPACE_ALL = new RegExp(YAML_NOT_SPACE.source, 'gu')
const CONTINUATION_BREAKS = new RegExp(`${DUP_KEY_BREAK.source}|${YAML_NOT_SPACE.source}`, 'gu')
```

**Troca 3** (`:2475`; 1 linha `-`):

```ts
const workflowContinuationProblems = (readFile: (file: string) => string, files: string[] = workflowFiles) => files.flatMap((file) => continuationProblems(file, readFile(file)))
```

**Troca 4** (`:840`, comentário da `shellValue`; 1 linha `-`, 3 `+`, texto do `@po`, D4): ver "Texto exato dos comentários".

**Bloco do fim** (depois do último teste da `REL-FIX-079`, `:2603`):

```ts
// REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079). Dois detectores por
// acréscimo, sem ler o valor: `unicodeSpaceProblems` reprova, em toda linha dos workflows, um dos 18 caracteres de
// `YAML_NOT_SPACE` (G2, G3 e a `shellValue` do G5 tiram o comentário de fim de linha por `\s+#` e o YAML não trata esses
// caracteres como espaço); `caseKeyProblems` reprova `persist-credentials` e `node-version` escritos de outro jeito que,
// em maiúsculas (`toUpperCase`), dá o mesmo nome: outra caixa, U+0131, U+017F, U+FB05 ou U+FB06. Limites no item (x) acima.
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
const CASE_KEY = /^[ \t]*(?:\?[ \t]+)?["']?([\p{L}-]+)["']?[ \t]*(?::|$)/u
type CaseKeyProblem = { file: string, line: number, key: string, text: string }

function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
  return source.split('\n').flatMap((text, index) => {
    const key = CASE_KEY.exec(text)?.[1]
    if (key === undefined || CASE_KEY_NAMES.includes(key) || !CASE_KEY_NAMES.some((name) => name.toUpperCase() === key.toUpperCase())) return []
    return [{ file, line: index + 1, key, text: text.trim().slice(0, 120) }]
  })
}

const scanWorkflows = <P>(detector: (file: string, source: string) => P[], readFile: (file: string) => string, files: string[] = workflowFiles) => files.flatMap((file) => detector(file, readFile(file)))

const UNICODE_SPACE_FIX = 'espaço que o YAML não lê como espaço (REL-FIX-086, B-126): o `\\s` do JavaScript trata o caractere como espaço e o YAML não, '
  + 'então um guardrail que tira o comentário de fim de linha por `\\s+#` aprova a linha e um leitor de YAML lê o valor com o comentário dentro. '
  + 'A regra vale para toda linha do workflow (comentário, `name:` e corpo de `run:` inclusive). '
  + 'Conserto: troque cada <U+XXXX> por um espaço comum (U+0020) ou apague o caractere.'
const CASE_KEY_FIX = 'chave de input escrita em outra caixa ou com letra que, em maiúsculas, vira a da chave (REL-FIX-086, B-126): '
  + 'os guardrails de texto leem só "persist-credentials" e "node-version" em minúsculas ASCII e o YAML lê a outra grafia como outra chave. '
  + 'Conserto: escreva a chave em minúsculas ASCII e uma vez só.'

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

test('REL-FIX-086 (AC7): nenhum workflow tem persist-credentials nem node-version em outra grafia que, em maiúsculas, dá o mesmo nome', () => {
  assertNoCaseKeys(scanWorkflows(caseKeyProblems, readWorkflow))
})

// Fontes: o ci.yml real (ou o arquivo `file`) com as linhas ao fim, em memória. B = burla (reprova; nas com `guards`, a
// cópia de G2 ou G3 e a chave repetida de hoje aceitam a amostra; a `shell-NBSP` tem o teste da `shellValue`), C =
// controle (passa), FP = falso positivo aceito e fixado (reprova).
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
  { id: 'U+202F-em-name', group: 'FP', detector: 'space', lines: ['      - name: Etapa 1\u{202F}de 2', '        run: echo ok'], guards: [], chars: ['<U+202F>'] },
  { id: 'pc-MAIUSCULA-depois', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-Capitalizada-antes', group: 'B', detector: 'case', lines: [...FOLDED_CO, '          Persist-Credentials: true', DUP_PC], guards: ['G2', 'DUP'] },
  { id: 'pc-entre-aspas', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          "PERSIST-CREDENTIALS": true'], guards: ['G2', 'DUP'] },
  { id: 'nv-Capitalizada-depois', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          Node-Version: '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-MAIUSCULA-antes', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          NODE-VERSION: '18.0.0'", "          node-version: '22.18.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-chave-explicita', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION', "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'staging-caixa', group: 'B', detector: 'case', file: 'staging.yml', lines: [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-i-sem-ponto', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          pers\u{0131}st-credentials: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-ligadura-st', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          persi\u{FB06}-credentials: true'], guards: ['G2', 'DUP'] },
  { id: 'nv-s-longo', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          node-ver\u{017F}ion: '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'minuscula-exata', group: 'C', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          cache: 'npm'"], guards: [] },
  { id: 'NODE_VERSION-env', group: 'C', detector: 'case', lines: ['      - name: Env extra', '        env:', '          NODE_VERSION: 22', '        run: echo ok'], guards: [] },
  { id: 'chave-parecida-caixa', group: 'C', detector: 'case', lines: [...FOLDED_NODE, '          Node-Version-File: .nvmrc'], guards: [] },
  { id: 'hifen-U+2010', group: 'C', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          persist\u{2010}credentials: true'], guards: [] },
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

### Fontes (64: 50 burlas, 10 controles, 4 falsos positivos fixados), hoje e depois

Cada fonte é acrescentada ao fim do `ci.yml` (ou do `staging.yml`) **em memória**. **Hoje:** os sete detectores de texto (`usesProblems`, `escapeKeyProblems`, `yamlRefProblems`, `dupKeyProblems`, `foldedFormProblems`, `tagProblems`, `continuationProblems`) devolvem **0** nas 64 fontes e, nas 49 burlas com `guards`, a cópia de G2 ou G3 e a de chave repetida **aceitam** (medido por sonda na base: 59 fontes, 0 acusação, 46 de 46 aceitas por G2, G3 e chave repetida; refeito pelo `@po` com as 64: 0 acusação dos sete detectores, 49 de 49 aceitas); a `shell-NBSP` não tem `guards` (a asserção é a `shellValue`, linha do AC3). **Depois:** o detector novo devolve o que a coluna diz.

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
| `U+202F-em-name` (`@po`) | FP | `      - name: Etapa 1\u{202F}de 2` (6 espaços) e `        run: echo ok` | 1 entrada, `chars` = `<U+202F>` (falso positivo aceito; sustenta o "em `name:`" do C1) |
| `pc-MAIUSCULA-depois` | B | `FOLDED_CO`, `DUP_PC` e `          PERSIST-CREDENTIALS: true` | 1 entrada, chave `PERSIST-CREDENTIALS` |
| `pc-Capitalizada-antes` | B | `FOLDED_CO`, `          Persist-Credentials: true` e `DUP_PC` | 1 entrada |
| `pc-entre-aspas` | B | `FOLDED_CO`, `DUP_PC` e `          "PERSIST-CREDENTIALS": true` | 1 entrada |
| `nv-Capitalizada-depois` | B | `FOLDED_NODE`, `          node-version: '22.18.0'` e `          Node-Version: '18.0.0'` | 1 entrada |
| `nv-MAIUSCULA-antes` | B | `FOLDED_NODE`, `          NODE-VERSION: '18.0.0'` e `          node-version: '22.18.0'` | 1 entrada |
| `nv-chave-explicita` | B | `FOLDED_NODE`, `          node-version: '22.18.0'`, `          ? NODE-VERSION` e `          : '18.0.0'` | 1 entrada (a linha do `? `) |
| `staging-caixa` | B | em `staging.yml`: `FOLDED_CO`, `DUP_PC` e `          PERSIST-CREDENTIALS: true` | 1 entrada, arquivo `staging.yml` |
| `pc-i-sem-ponto` (`@po`) | B | `FOLDED_CO`, `DUP_PC` e `          pers\u{0131}st-credentials: true` | 1 entrada (D5; `main` 544/544 e protótipo do `@sm` 612/612 com a forma no `ci.yml`) |
| `pc-ligadura-st` (`@po`) | B | `FOLDED_CO`, `DUP_PC` e `          persi\u{FB06}-credentials: true` | 1 entrada (D5; idem com U+FB06 e U+FB05) |
| `nv-s-longo` (`@po`) | B | `FOLDED_NODE`, `          node-version: '22.18.0'` e `          node-ver\u{017F}ion: '18.0.0'` | 1 entrada (D5; idem) |
| `minuscula-exata` | C | `FOLDED_NODE`, `          node-version: '22.18.0'` e `          cache: 'npm'` | `[]` |
| `NODE_VERSION-env` | C | `      - name: Env extra`, `        env:`, `          NODE_VERSION: 22` e `        run: echo ok` | `[]` (sublinhado não é a chave) |
| `chave-parecida-caixa` | C | `FOLDED_NODE` e `          Node-Version-File: .nvmrc` | `[]` (o nome tem de acabar nos dois-pontos) |
| `hifen-U+2010` (`@po`) | C | `FOLDED_CO`, `DUP_PC` e `          persist\u{2010}credentials: true` | `[]` (em maiúsculas não dá o nome; limite declarado no C1) |
| `comentario-com-a-chave` | C | `FOLDED_NODE` e `          # Node-Version: 18` | `[]` |
| `corpo-de-run-Node-Version` | FP | `      - name: Run extra`, `        run: \|` e `          Node-Version: x` | 1 entrada (falso positivo aceito) |

Os testes de hoje que o AC3 e o AC4 nomeiam: o arquivo real de hoje com a forma posta nas linhas 42 e 47 já foi medido na tabela (1) e (2) (544/544 e 924/924); as 64 fontes acima são acrescentadas ao fim (a medição de "hoje" é a das sondas, 0 acusação).

## Texto exato dos comentários (limites declarados)

Cada comentário novo ou alterado, com o que afirma e como foi conferido. **Frase que fica falsa no `main` é o que mais custou rodadas de gate**: cada afirmação abaixo tem a medida ou o `arquivo:linha` que a sustenta, e o que **não** foi conferido está dito como "NÃO foi conferido".

**C1: parágrafo novo no fim do item (x)** (inserido depois da linha `//     na revisão do PR.`, `:787`, antes da linha em branco; só linhas `+`):

```ts
//     REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079): o teste
//     REL-FIX-086 (AC7) (`unicodeSpaceProblems`) reprova, em todo `.github/workflows/*.yml` e `.yaml` e em TODA linha
//     (comentário, `name:` e corpo de `run:` inclusive), um destes 18 caracteres: U+000B, U+000C, U+00A0, U+1680,
//     U+2000 a U+200A, U+202F, U+205F e U+3000. O `\s` do JavaScript os trata como espaço e o YAML não: G2, G3 e a
//     `shellValue` (G5) tiram o comentário de fim de linha por `\s+#`, então `persist-credentials: false`, U+00A0 e `# c`
//     na mesma linha passa nos três e o `yaml` 2.9.0 lê o valor com o caractere e o comentário dentro (medido na
//     story, nas 36 formas com `persist-credentials` e `node-version`; o PyYAML 6.0.3 lê assim em 32 e recusa as 4 com
//     U+000B e U+000C). Não muda G2, G3 nem a `shellValue`, que seguem lendo por `\s`: o que os protege desses 18 é este
//     teste, e ele vale para todo guardrail deste arquivo que leia workflow por `\s`, sem medir um a um. NÃO é
//     reprovado aqui: a tabulação (o `yaml` 2.9.0 e o libyaml a leem como separador do comentário e o PyYAML em Python
//     puro recusa; os testes de hoje aceitam); U+FEFF (R4 da REL-FIX-073); U+0085, CR, U+2028 e U+2029, que a
//     REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:`, mas que, antes do `#` de um `shell:` (por
//     passo ou em `defaults.run`), CR, U+2028 e U+2029 ainda passam e o `yaml` 2.9.0 lê o valor com eles (pendência
//     B-123); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
//     Falso positivo aceito (falha alto; conserto: trocar por espaço comum ou apagar): um desses caracteres em
//     comentário, em `name:` ou em corpo de `run:` (hoje 0 nos 7 workflows). O teste REL-FIX-086 (AC7)
//     (`caseKeyProblems`) reprova, em todo workflow, a chave `persist-credentials` ou `node-version` escrita de outro
//     jeito que, em maiúsculas (`toUpperCase`), dá o mesmo nome: outra caixa (`PERSIST-CREDENTIALS: true`,
//     `Node-Version: '18.0.0'`) ou U+0131 no lugar de `i`, U+017F no lugar de `s`, U+FB05 ou U+FB06 no lugar de
//     `st`; com ou sem aspas e como `? chave`. O PyYAML 6.0.3 e o `yaml` 2.9.0 leem duas chaves, G2 e G3 leem só a minúscula ASCII e a chave
//     repetida compara o texto. Qual valor o runner entrega ao `actions/checkout` e ao `actions/setup-node` com as duas
//     chaves NÃO foi conferido, e a regra reprova a forma de qualquer modo. NÃO é lido: outro input (`Cache:`), grafia
//     que em maiúsculas não dá o nome (hífen U+2010, U+0130), `- Node-Version:` em item de lista e
//     o valor. Falso positivo aceito: linha de corpo de `run: |` que abra com uma dessas grafias e `:`. Desde a
//     REL-FIX-086 a linha acusada pela REL-FIX-079 mostra os 18 caracteres como `<U+XXXX>`, e a frase acima sobre recuo
//     que começa por U+00A0, U+3000, U+000B ou U+000C passou a ter dono: essas formas reprovam no teste REL-FIX-086
//     (AC7), e só a tabulação no recuo segue sem leitura.
```

| Afirmação do C1 | Sustento |
|---|---|
| os 18 caracteres e que o `\s` os casa | `/\s/` sobre 0 a 0x10FFFF (25 pontos de código; menos os 7 excluídos, 18; igual à lista da linha B-126) |
| G2, G3 e `shellValue` tiram o comentário por `\s+#` | `:898`, `:914`, `:842` |
| o `yaml` 2.9.0 lê o valor com o caractere nas 36 formas; o PyYAML lê assim em 32 e recusa 4 (U+000B e U+000C) | tabela (1): `yaml` `T` 36; PyYAML `T` 32 e `R` 4 |
| a tabulação não é reprovada, e como é lida | tabela (1), fora do conjunto: libyaml e `yaml` literal, PyYAML Python puro recusa; arquivo 544/544 (refeito pelo `@po`, também no `shell:`: `yaml` e libyaml `bash`, PyYAML `ScannerError`) |
| U+200B, U+2060, U+180E e U+00AD já reprovam em G2 e G3 | tabela (1), fora do conjunto: 490/544 e 507/544, com o G2 ou o G3 entre os vermelhos (sondas) |
| "hoje 0 nos 7 workflows" e os falsos positivos em comentário, `name:` e `run:` | levantamento (0 linha; 1493 linhas; refeito pelo `@po`); fontes FP `U+00A0-em-comentario`, `U+202F-em-name`, `U+00A0-em-run` e `corpo-de-run-Node-Version` |
| os dois leitores leem duas chaves, G2 e G3 só a minúscula ASCII e a chave repetida compara o texto | tabela (2); `:898`, `:912`, `:1787-1789`; para U+0131, U+017F, U+FB05 e U+FB06, sondas do `@po` (PyYAML 6.0.3, libyaml e `yaml` 2.9.0 leem duas chaves; `main` 544/544) |
| `toUpperCase` leva U+0131, U+017F, U+FB05 e U+FB06 às letras do nome; U+2010 e U+0130 não | sonda do `@po` no Node 22.23.5 (`'pers\u{0131}st-credentials'.toUpperCase()` = `PERSIST-CREDENTIALS`; idem U+017F, U+FB05, U+FB06; com U+2010 sai `PERSIST`, U+2010, `CREDENTIALS`; com U+0130 sai `PERS`, U+0130, `ST-CREDENTIALS`); fontes `pc-i-sem-ponto`, `pc-ligadura-st`, `nv-s-longo` e `hifen-U+2010` |
| U+0085, CR, U+2028 e U+2029 reprovados pela REL-FIX-079 na janela das duas chaves; no `shell:` CR, U+2028 e U+2029 antes do `#` passam e o `yaml` 2.9.0 lê o valor com eles | sondas do `@po` no `ci.yml` da cópia: `persist-credentials` e `node-version` com cada um antes de `#`: 485/544 (CR, U+2028, U+2029), 449/544 e 466/544 (U+0085); `shell: bash`, o caractere e `# c` num passo do `e2e-public` e em `defaults.run`: 544/544 (CR, U+2028, U+2029) e 543/544 (U+0085); `yaml` 2.9.0 lê `bash`, U+2028, `# c` (0 erro) e `bash` com CR (1 erro); PyYAML lê `bash` |
| U+FEFF não entra (R4 da REL-FIX-073) | sondas do `@po`: U+FEFF antes de `#` nas duas chaves 495/544; no `shell:` 495/544 e 494/544 |
| "qual valor o runner entrega ... NÃO foi conferido" | verdade: não conferido (ver "Não conferido") |
| a frase de `:774-776` sobre recuo com U+00A0, U+3000, U+000B ou U+000C "passou a ter dono" | fontes `recuo-U+00A0-pc` e `recuo-U+00A0-nv` (reprovam pelo detector novo) e o AC1 (os 18 em qualquer linha); só o NBSP foi posto na fonte, os outros três seguem o mesmo `YAML_NOT_SPACE` |
| "a linha acusada pela REL-FIX-079 mostra esses caracteres como `<U+XXXX>`" | `CONTINUATION_BREAKS` (troca 2) e o teste `REL-FIX-086 (AC6)` da mensagem da `REL-FIX-079` |

O parágrafo da `REL-FIX-079` (`:765-787`) **não é editado**: a frase dele sobre o recuo com U+00A0 etc. continua verdadeira para o detector dele; o C1 diz que o conjunto passou a reprová-la.

**C2: comentário da `shellValue`** (`:840`; troca 4: 1 linha `-` e 3 `+`; texto do `@po`, D4):

```ts
// Valor de `shell:` numa linha de bloco ou num item em fluxo, lido por texto (não é um leitor de YAML). O `\s` daqui trata
// como espaço os 18 caracteres de `YAML_NOT_SPACE` (o teste REL-FIX-086 (AC7) os reprova nos workflows) e CR, U+2028 e
// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; pendência B-123).
```

Sustento: a `shellValue` não muda; para linha com U+00A0, U+202F ou U+3000 antes de `#` ela devolve `bash` (sonda), e o YAML lê `bash`, o caractere e `# c` (tabela (1), `shell:`). Com CR, U+2028 ou U+2029 antes do `#` ela também devolve `bash` (o `\s` do JavaScript os casa) e o `yaml` 2.9.0 lê o valor com eles (sondas do `@po`, tabela do C1); a B-123 é a linha que estende a regra da `REL-FIX-079` ao `shell:`. "lido por texto (não é um leitor de YAML)": a função é `replace`, `match` e `split` (`:841-846`). A frase de hoje ("como o YAML o leria") é falsa para essas linhas; a nova não promete leitura de YAML e diz onde o `\s` diverge. *O texto do `@sm` ("desde que a linha não tenha espaço Unicode") ficava falso para CR, U+2028 e U+2029; trocado (D4).*

**C3 a C6: comentários dentro do código novo** (texto exato nos blocos acima): o da troca 1 (`workflowFilesOf`: "Arquivos de workflow lidos: `.yml` e `.yaml`, em ordem; ..."), o da troca 2 (os 18 caracteres e a mensagem), o do início do bloco do fim ("Dois detectores por acréscimo ...") e os três do meio do bloco (`// Fontes: ...`, `// TEST-RF79-02 e TEST-RF79-01 (Q09) ...`, `// TEST-RF79-01 (Q13) ...`, `// TEST-RF79-01 (Q17) ...`). Sustento: o `:13` já tem os dois sufixos (medido: `.yaml` é varrido); o `\s` menos os 7 é o conjunto (medido); os dois detectores e a regra são os do bloco.

**Não alterados de propósito** (ficam verdadeiros): o comentário do G2 (`:897`, "comentário de fim de linha (espaço + `#`) aceito; o valor continua literal") fala do espaço comum e continua certo para o que o teste aceita; a `CONTINUATION_FIX` (`:2467-2473`), cujo "ou o caractere, mostrado como <U+XXXX>" já valia para os separadores e passa a valer também para os 18 (o AC6 só confere o início "Conserto: apague" e a frase da exceção); o cabeçalho de `:2437-2445`, que descreve o detector da `REL-FIX-079`.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape `\u{…}`.

1. **AC1 (detector de espaço Unicode).** `unicodeSpaceProblems(file, source)` lê por **linha física** (divisão só por LF). Para cada linha que tenha um dos 18 caracteres (`YAML_NOT_SPACE`), devolve uma entrada `{ file, line (de 1), text, chars }`: `text` = a linha com cada um deles trocado por `<U+XXXX>` (quatro dígitos hexadecimais em caixa alta), aparada nos dois lados e cortada a 120; `chars` = os rótulos distintos, na ordem em que aparecem. Vale para **toda** linha (comentário e corpo de `run:` inclusive) de todo `workflowFiles`. **Não** acusa espaço, TAB, CR, U+0085, U+2028, U+2029, U+FEFF, U+200B, U+2060, U+180E nem U+00AD. Fica vermelho com MU1 a MU16, MU18, MU19, MS1 e MS2.
2. **AC2 (detector de caixa; D5 do `@po`; iteração 2).** `caseKeyProblems(file, source)` lê por linha física (LF); depois do recuo (espaços e TAB), de um `? ` opcional e de uma aspa simples ou dupla opcional, lê letras de qualquer alfabeto e hífens (`[\p{L}-]+`, flag `u`) e **para no primeiro caractere que não é letra nem hífen; o que vem depois não conta** (iteração 2: `:`, fim de linha, comentário, `#` colado na aspa ou outro texto; antes, a aspa de fecho opcional, espaços opcionais e `:` ou o fim da linha); se o nome **não** é exatamente `persist-credentials` nem `node-version` **e** o nome em maiúsculas (`toUpperCase`) é igual a um deles em maiúsculas, devolve `{ file, line, key, text }` (`key` = o nome como escrito; `text` = a linha aparada, cortada a 120). Acusa outra caixa e U+0131, U+017F, U+FB05 e U+FB06 no lugar das letras ASCII, com recuo de espaços ou TAB. Fica vermelho com MC1 a MC10, MC12, MC14, MC15, MC16, MC17 e MC19 da tabela da iteração 2 (MC13 vivo, fora da classe, declarado na iteração 2).
3. **AC3 (burlas).** As 55 fontes de burla (50 da iteração 1 e `pc-chave-explicita-comentario`, `nv-chave-explicita-comentario`, `nv-aspa-colada-no-comentario`, `nv-aspa-e-texto` e `pc-recuo-tabulacao` da iteração 2) reprovam: o detector acusa **ao menos uma linha dentro da fonte** e **nenhuma fora dela**, no arquivo da fonte (`ci.yml` ou `staging.yml`); nas de espaço, `chars` é exatamente o rótulo do caractere; as com `guards` têm de ser **aceitas hoje** pela cópia de G2 ou G3 e pela chave repetida (asserção dentro do teste). Mais o teste da `shellValue` (`shell-NBSP`): `shellValue(' bash\u{00A0}# c')` devolve `bash`.
4. **AC4 (controles).** Os 10 controles passam (`[]`).
5. **AC5 (falsos positivos aceitos e fixados).** `U+00A0-em-comentario`, `U+00A0-em-run`, `U+202F-em-name`, `corpo-de-run-Node-Version` e `nome-colado-no-comentario` (iteração 2) reprovam (a regra é de texto; o limite é declarado no C1); nenhum aparece em workflow de hoje.
6. **AC6 (mensagens).** Quatro testes (o (d) é da iteração 2). (a) A falha de `assertNoUnicodeSpaces` sobre três linhas lista `.github/workflows/ci.yml:<linha>: <texto aparado a 120, com <U+XXXX>> (<chars separados por vírgula e espaço>)` seguida de `\n`, na ordem, **antes** do conserto (`Conserto: troque`), uma vez só; sem caractere cru da lista; os caracteres repetidos na linha saem uma vez; texto cortado a 120 (118 `z` mais `# ` e espaço). (b) A de `assertNoCaseKeys` lista `.github/workflows/ci.yml:<linha>: <texto aparado> (chave "<chave>")` seguida de `\n`, na ordem, e o conserto (`Conserto: escreva`) uma vez, depois delas. (c) A mensagem da `REL-FIX-079`: a linha acusada só com 12 espaços e U+00A0 sai com o texto `<U+00A0>` (hoje vazio) e a linha `|| <19` com três espaços no fim sai `|| <19`. (d) A linha acusada da chave em outra caixa é aparada antes do corte a 120 (`PERSIST-CREDENTIALS: ` e 120 `z` com 10 espaços de recuo saem com 99 `z`). Fica vermelho com MU11 a MU14, MU18, MU19, MC9, MC10, MC12, MC18, MM1 e MQ9.
7. **AC7 (os 7 workflows reais).** `assertNoUnicodeSpaces(scanWorkflows(unicodeSpaceProblems, readWorkflow))` e `assertNoCaseKeys(scanWorkflows(caseKeyProblems, readWorkflow))` verdes **sem editar workflow** (0 achado, medido). Fica vermelho com MC3.
8. **AC8 (lacunas do `TEST-RF79-01`).** Três testes: o `#nota` e o `#` mais recuados que a chave, entre ela e a irmã, passam para as duas chaves (Q13, Q13b); `workflowContinuationProblems(read, [...workflowFiles, 'extra.yaml'])` acusa a continuação de `extra.yaml` na linha 2 (Q17); `workflowFilesOf(['b.yaml', 'a.yml', 'c.txt', 'a.yml.bak', 'node.js.yml'])` devolve `['a.yml', 'b.yaml', 'node.js.yml']` (Q17b e a ordem). O Q09 é a segunda asserção do teste (c) do AC6.
9. **AC9 (comentários e frases).** O C1 entra como linhas `+` depois de `:787`; o C2 troca `:840`; os comentários do código novo, as mensagens (`UNICODE_SPACE_FIX`, `CASE_KEY_FIX`) e os nomes de teste são os dos blocos, **letra a letra** (ver "Textos exatos e regra de parada do gate"). Nenhum outro comentário muda. Se o `lint` pedir quebra de linha diferente, só a quebra muda, não as palavras.
10. **AC10 (nada removido, pulado nem afrouxado).** `git diff -U0` do arquivo contra `39552e2`: **só 4 linhas `-`**, as da troca 1 (`:13`), da troca 4 (`:840`), da troca 2 (`:2450`) e da troca 3 (`:2475`), todas código ou comentário, **nenhuma dentro de um teste ou asserção**; medido no texto do `@po`: **243 `+` e 4 `-`** (o protótipo do `@sm` dava 229); **iteração 2: 260 `+` e 4 `-`** contra `39552e2` (as mesmas quatro `-`) e **23 `+` e 6 `-`** contra `73dd077` (as 6 `-` são só as autorizadas na subseção "Iteração 2"). Nenhum `skip`, `todo` nem `only`; os 544 nomes de teste de hoje seguem, sem repetição; as contagens só crescem: arquivo **544 → 617**, pasta **924 → 997**, `npm test` **2455 → 2528** (**2455 + 73**; medir de novo antes de começar, se outra story entrar antes); **iteração 2: arquivo 624, pasta 1004, `npm test` 2535 (base + 80)**, e os 617 nomes de `73dd077` seguem, sem repetição.
11. **AC11 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; o pacote `yaml` e o PyYAML **não** entram (só nas sondas); `guardrails-sem-import.test.ts` verde sem edição.
12. **AC12 (escopo e higiene).** `git diff --stat 39552e2` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste. **Nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria: Cc fora o LF, Cf, Zl, Zp, Zs fora o U+0020, e CR; os escapes ficam como escape; o protótipo e esta story dão 0, medido).
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 73 (texto do `@po`: 2528/2528); **iteração 2: base + 80 (2535/2535)**. No CI do PR, o total do "Quality Gates" é o da base do `main` mais 80 (iteração 2) e "Piso de cobertura: OK.".

## Mutantes que `@dev` e `@qa` devem matar

*Iteração 2:* esta tabela é a da iteração 1 (617 testes). A que vale para a iteração 2 (45 mutantes sobre 624 testes, com MC4, MC6, MC13 e MC14 reescritos e MC15 a MC19 novos) está na subseção "Iteração 2 (decisão do `@po` pós-gate)".

Refeitos pelo `@po` sobre o texto desta story depois das decisões (617 testes; cada mutante um por vez, trecho único com contagem 1 conferida por script, arquivo isolado rodado inteiro e restaurado; os trechos são os do `@sm`, com a classe `[\p{L}-]` e a flag `u` da D5). Todos têm 0 vermelho no código real. **40 mutantes: 39 mortos e 1 vivo equivalente (MC13).** O MC8 do `@sm` (comparar com `toUpperCase`) virou a regra (D5); o MC8 novo compara em minúsculas e o MC14 volta a classe a `[A-Za-z-]`: os dois só morrem pelas fontes novas `pc-i-sem-ponto`, `pc-ligadura-st` e `nv-s-longo`.

| # | Mutação (trecho trocado, contagem 1) | Vermelhos | Morre por |
|---|---|---|---|
| **MU1** | sem U+000B e U+000C | 4/617 | `AC3: space U+000B-pc`; `AC3: space U+000B-nv` |
| **MU2** | sem U+00A0 | 10/617 | `AC3: space U+00A0-pc`; `AC3: space U+00A0-nv` |
| **MU3** | sem U+1680 | 2/617 | `AC3: space U+1680-pc`; `AC3: space U+1680-nv` |
| **MU4** | faixa perde U+200A | 2/617 | `AC3: space U+200A-pc`; `AC3: space U+200A-nv` |
| **MU5** | faixa perde U+2000 | 2/617 | `AC3: space U+2000-pc`; `AC3: space U+2000-nv` |
| **MU6** | sem U+202F | 4/617 | `AC3: space U+202F-pc`; `AC3: space U+202F-nv` |
| **MU7** | sem U+205F | 2/617 | `AC3: space U+205F-pc`; `AC3: space U+205F-nv` |
| **MU8** | sem U+3000 | 3/617 | `AC3: space U+3000-pc`; `AC3: space U+3000-nv` |
| **MU9** | com U+200B | 1/617 | `AC4: space U+200B-no-comentario` |
| **MU10** | com tabulação | 1/617 | `AC4: space tabulacao-pc` |
| **MU11** | texto cru (sem <U+XXXX>) | 1/617 | `AC6: a falha do espaço Unicode lista arquivo, linha, texto c` |
| **MU12** | sem o corte em 120 (espaço) | 1/617 | `AC6: a falha do espaço Unicode lista arquivo, linha, texto c` |
| **MU13** | sem trim (espaço) | 1/617 | `AC6: a falha do espaço Unicode lista arquivo, linha, texto c` |
| **MU14** | sem Set (espaço) | 1/617 | `AC6: a falha do espaço Unicode lista arquivo, linha, texto c` |
| **MU15** | linha contada de 0 (espaço) | 3/617 | `AC5: space U+00A0-em-comentario (falso positivo fixado, ci.y`; `AC5: space U+202F-em-name (falso positivo fixado, ci.yml) re` |
| **MU16** | arquivo acusado sempre ci.yml (espaço) | 1/617 | `AC3: space staging-espaco` |
| **MU18** | conserto repetido por problema (espaço) | 1/617 | `AC6: a falha do espaço Unicode lista arquivo, linha, texto c` |
| **MU19** | sem o conserto (espaço) | 1/617 | `AC6: a falha do espaço Unicode lista arquivo, linha, texto c` |
| **MC1** | sem persist-credentials | 7/617 | `AC3: case pc-MAIUSCULA-depois`; `AC3: case pc-Capitalizada-antes` |
| **MC2** | sem node-version | 6/617 | `AC3: case nv-Capitalizada-depois`; `AC3: case nv-MAIUSCULA-antes` |
| **MC3** | sem a guarda da minúscula exata | 17/617 | `AC7: nenhum workflow tem persist-credentials nem node-versio`; `AC3: case pc-MAIUSCULA-depois` |
| **MC4** | sem aspas na chave | 1/617 | `AC3: case pc-entre-aspas` |
| **MC5** | sem chave explícita ? | 1/617 | `AC3: case nv-chave-explicita` |
| **MC6** | sem fim de linha como fecho | 1/617 | `AC3: case nv-chave-explicita` |
| **MC7** | sem âncora ^ (chave em qualquer lugar) | 1/617 | `AC4: case comentario-com-a-chave` |
| **MC8** | compara em minúsculas (toLowerCase) | 3/617 | `AC3: case pc-i-sem-ponto`; `AC3: case pc-ligadura-st` |
| **MC9** | linha contada de 0 (caixa) | 1/617 | `AC6: a falha da chave em outra caixa lista arquivo, linha, t` |
| **MC10** | sem trim (caixa) | 1/617 | `AC6: a falha da chave em outra caixa lista arquivo, linha, t` |
| **MC12** | sem o conserto (caixa) | 1/617 | `AC6: a falha da chave em outra caixa lista arquivo, linha, t` |
| **MC13** | a regra aceita chave com sublinhado (NODE_VERSION) | 0/617 | **vivo, equivalente** |
| **MC14** | nome só com letras ASCII | 3/617 | `AC3: case pc-i-sem-ponto`; `AC3: case pc-ligadura-st` |
| **MM1** | mensagem da 079: CONTINUATION_BREAKS volta ao de antes | 1/617 | `AC6: a mensagem da REL-FIX-079 mostra o espaço Unicode como ` |
| **MQ9** | trimStart na mensagem da 079 | 1/617 | `AC6: a mensagem da REL-FIX-079 mostra o espaço Unicode como ` |
| **MQ13** | CONTINUATION_SKIP exige espaço depois de # | 1/617 | `AC8: comentário "\#nota" e "\#" mais recuados que a chave, e` |
| **MQ13b** | CONTINUATION_SKIP: # sozinho conta | 1/617 | `AC8: comentário "\#nota" e "\#" mais recuados que a chave, e` |
| **MQ17** | varredor da 079 só lê .yml | 1/617 | `AC8: o varredor da REL-FIX-079 acusa a continuação num arqui` |
| **MQ17b** | filtro da lista só .yml | 1/617 | `AC8: a lista de arquivos de workflow aceita .yml e .yaml, or` |
| **MQ17c** | filtro da lista sem sort | 1/617 | `AC8: a lista de arquivos de workflow aceita .yml e .yaml, or` |
| **MS1** | scanWorkflows só ci.yml por padrão | 2/617 | `AC3: space staging-espaco`; `AC3: case staging-caixa` |
| **MS2** | scanWorkflows sem o arquivo no problema (readFile errado) | 54/617 | `AC3: space U+000B-pc`; `AC3: space U+000B-nv` |

Os mutantes `MQ9`, `MQ13`, `MQ13b`, `MQ17` e `MQ17b` são os `Q09`, `Q13`, `Q13b`, `Q17` e `Q17b` da tabela (3) de hoje (**544/544 vivos na base**). `MQ17c` (a lista sem `.sort()`) é extra. **`MC13` é equivalente** (refeito: 0/617): aceitar `_` no nome da chave não muda o resultado, porque `node_version` não está em `CASE_KEY_NAMES` (a `NODE_VERSION-env` é o controle). `DUP_KEY_BREAK` é constante compartilhada: não mutá-la aqui (afeta `dupKeyProblems` e `foldedFormProblems`).

**Vermelho antes do verde (T3):** com os testes escritos **antes** (detectores devolvendo `[]`, `CONTINUATION_BREAKS`, `workflowContinuationProblems` e `:13` como estão): **59 vermelhos de 617** (50 burlas, 4 falsos positivos, as 3 mensagens e os 2 do AC8 que dependem de código novo, Q17 e Q17b); ficam verdes os 10 controles, os 2 testes dos 7 workflows, o da `shellValue` e o Q13 (medido pelo `@po`; o `@sm` media 55 de 612).

## Tarefas (ordem TDD)

- [x] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-079` (`issues:` `SEC-RF79-01`, `SEC-RF79-02`, `TEST-RF79-01`, `TEST-RF79-02`; `po_pos_gate`) e, em `ci-workflows.test.ts`, `:13`, `:723-787` (item (x)), `:840-846` e `:890-922` (G2, G3, `shellValue`), `:1760-1795` (`dupKeyProblems`), `:2121-2140` (`foldedGuardAccepts` e as constantes), `:2437-2603` (o bloco da `REL-FIX-079`).
- [x] **T2.** Base: medir o arquivo (544), a pasta (924) e o `npm test` (2455) na cabeça do worktree **antes** de editar; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **T3 (vermelho).** Escrever as fontes, os testes das mensagens e os dois do AC8 (e só as constantes `YAML_NOT_SPACE`, `scanWorkflows`, `unicodeLabel` e as funções devolvendo `[]`); ver **59 vermelhos de 617** (AC3, AC5, AC6, AC8).
- [x] **T4 (verde).** Implementar `unicodeSpaceProblems` e `caseKeyProblems` (AC1, AC2), as trocas 1 a 3, e ver 617/617; os 7 workflows com 0 achado (AC7).
- [x] **T5 (comentários).** C1 e C2 (AC9); registrar as linhas `+` e `-` (AC10).
- [x] **T6 (mutantes).** Aplicar os 40 mutantes da tabela (um por vez, em cópia do repositório inteiro, contagem 1 por script); registrar `falhou/total` e o nome; `MC13` fica vivo e equivalente; apagar a cópia (AC1 a AC8).
- [x] **T7.** Conferir AC10 a AC13 (`git diff -U0`, contagens, workflows sem diff, varredura de invisíveis, `lint`, `typecheck` e `test` da raiz); marcar caixas, File List, Dev Agent Record e Change Log.
- [x] **T8 (iteração 2, vermelho).** Aplicar, por script a partir dos blocos da subseção "Iteração 2", as fontes (3) e (4) e o teste (5), com a `CASE_KEY` de `73dd077`; ver **5 vermelhos de 624** (as quatro fontes B com comentário ou texto depois do nome e a FP `nome-colado-no-comentario`).
- [x] **T9 (iteração 2, verde).** Trocar a `CASE_KEY` (2) e as 5 linhas do C1 (1); ver **624/624**, pasta **1004/1004**, `npm test` da raiz **2535/2535** com "Piso de cobertura: OK.", `lint` e `typecheck` da raiz com saída 0; os 7 workflows com 0 achado.
- [x] **T10 (iteração 2, mutantes e higiene).** Os 45 mutantes da tabela da iteração 2 (44 mortos, MC13 vivo e declarado); `git diff --numstat` do arquivo **260/4** contra `39552e2` e **23/6** contra `73dd077`, as 6 `-` só as autorizadas; varredura de invisíveis no teste e na story (0); Dev Agent Record (iteração 2), File List, Change Log; status InReview.

## Riscos

1. **Mesmo arquivo que a B-123.** As duas editam a vizinhança de `:2448-:2475` e o item (x). Esta vem primeiro (plano); a B-123 refaz o rebase e mede de novo (AC10). Conflito textual possível só se outra story acrescentar ao fim do arquivo antes.
2. **Quatro linhas `-` fora de teste.** As trocas 1 a 4 editam código e comentário de teste da `REL-FIX-079` e do arquivo-base; os 544 testes de hoje seguem verdes (medido no protótipo). Se o `@po` preferir 0 linha `-` (D2), o Q17 e o Q17b ficam vivos, a mensagem do (4) não muda e o comentário da `shellValue` fica como está.
3. **Falso positivo da regra larga.** Um dos 18 caracteres digitado sem querer (copiado de uma página) em comentário, `name:` ou `run:` reprova o arquivo. A falha diz o caractere como `<U+XXXX>`, a linha e o conserto (trocar por espaço comum). Hoje 0 nos 7 workflows.
4. **Caractere invisível ao escrever as fontes.** A forma `\uXXXX` de quatro dígitos vira caractere literal ao colar (também ao preparar esta story); o protótipo usa `\u{…}` e a flag `u`. A varredura do AC12 é obrigatória.
5. **Os leitores discordam.** U+000B e U+000C (PyYAML e libyaml recusam, o `yaml` 2.9.0 lê o texto) e o TAB (o PyYAML em Python puro recusa). A regra reprova os 18 de qualquer modo (falha fechada); o que o runner do GitHub faz **não foi conferido**. *(Correção do `@po`: o libyaml lê o texto, não o literal, com U+205F depois de `node-version`.)*
6. **A regra de caixa mira só duas chaves.** Outro input em outra caixa (`Cache:`, `Token:`) não é lido; só essas duas têm guardrail. Grafias que em maiúsculas dão o nome (U+0131, U+017F, U+FB05, U+FB06) entram (D5); as que não dão (U+2010, U+0130) ficam fora, declaradas.
7. **Separadores no `shell:` (medido pelo `@po`).** CR, U+2028 ou U+2029 antes do `#` de um `shell:` (por passo e em `defaults.run`) passam no `main` e com esta story, e o `yaml` 2.9.0 lê o valor com eles. Não é a classe desta story (é separador, não espaço Unicode): vai para a B-123, que estende ao `shell:` a regra da `REL-FIX-079`; o C1 e o C2 dizem isso.
8. **`CONTINUATION_BREAKS` agora é `'gu'`.** Muda a flag da expressão que a `REL-FIX-079` usa no `shown`; o `replace` com `g` e `u` troca CR, U+0085, U+2028 e U+2029 como antes (os 544 testes de hoje, entre eles o AC3 da `REL-FIX-079` com o `<U+2028>`, seguem verdes no protótipo).
9. **O protótipo não é a implementação.** O `@dev` escreve a dele e mede.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml`, em `web/src` e em `.aiox-core/`.
- **Ler** o valor, ou saber o que o runner faz com o texto (a regra reprova a forma).
- A **B-123**: continuação de `- project:` (G4) e de `shell:` (`defaults.run` e por passo, G5); a chave `shell:` e a `- project:` não entram em `CONTINUATION_KEY` aqui.
- Editar G2, G3, a `shellValue`, `dupKeyProblems` ou a cópia `foldedGuardAccepts` (TEST-RF73-03 segue declarado no item (x)); trocar `\s+#` por `[ \t]+#` (alternativa C do (1)).
- CR, U+2028 e U+2029 antes do `#` de `shell:` (B-123, medido pelo `@po`). Reprovar TAB, U+0085, CR, U+2028 e U+2029 em geral, U+200B, U+2060, U+180E, U+00AD e outros invisíveis que o `\s` não casa (G2 e G3 já reprovam a linha com eles; medido); reprovar TAB em recuo (limite declarado da `REL-FIX-079`).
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
5. **Leitores:** a linha diz PyYAML, libyaml e `yaml` leem o texto nas formas medidas; com U+000B e U+000C o libyaml também recusa (não só o PyYAML). *(Correção do `@po`: com U+205F depois de `node-version` o libyaml lê o texto, como os outros; o "literal" registrado pelo `@sm` não se reproduziu.)*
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

## Validação do `@po` (2026-12-14)

Base conferida: `local/b126` em `8d94e53` (story Draft sobre `39552e2`, `origin/main`). Cópias `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link só nas cópias, Node 22.23.5; leitores só em scripts de sonda fora da árvore: PyYAML 6.0.3 em Python puro (`SafeLoader`) e com libyaml (`CSafeLoader`), e o pacote `yaml` 2.9.0 de `web/node_modules`. Blocos `ts` da story aplicados **por script** à base (as quatro trocas, o C1, o C2 e o bloco do fim), sem digitar de novo; formas postas só no `ci.yml` **das cópias** e restauradas a cada caso; mutantes por trecho único (contagem 1 conferida) com o arquivo restaurado. Nenhum workflow, teste ou código da árvore foi tocado.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | claro: espaço Unicode, chave em outra caixa, lacunas da `REL-FIX-079`, só teste | 1 |
| 2 | Descrição | problema em linguagem simples e no código, com `arquivo:linha` conferidos; duas frases erradas: o libyaml "lê o literal" com U+205F (não se reproduziu: lê o texto) e, no C1 e no C2 do `@sm`, "CR, U+2028 e U+2029 a REL-FIX-079 já trata" e "como o YAML o leria, desde que a linha não tenha espaço Unicode", falsas para o `shell:` (medido abaixo). Corrigidas | 0,5 |
| 3 | ACs testáveis | AC1 a AC13 testáveis, cada um com mutante que o derruba; o AC2 deixava burla conhecida da classe (U+0131, U+017F, U+FB05, U+FB06 no nome da chave). Corrigido (D5) | 0,5 |
| 4 | Escopo | só `ci-workflows.test.ts` e a story; nada em `.github/`, `web/src`, `supabase/`; fronteira com a B-123 explícita | 1 |
| 5 | Dependências | `REL-FIX-079` no `main`; B-123 depois desta, no mesmo arquivo | 1 |
| 6 | Estimativa | 0,2 d (D7), palpite declarado | 1 |
| 7 | Valor | fecha SEC-RF79-01 (média) e as três lacunas low com custo de falso positivo declarado e fixado | 1 |
| 8 | Riscos | reais e com ação (mesmo arquivo, quatro linhas `-`, falso positivo, invisíveis, leitores que discordam, separadores no `shell:`) | 1 |
| 9 | Critério de pronto | AC1 a AC13, 40 mutantes com o teste que os mata, vermelho antes do verde medido, gate de saída, varredura de invisíveis, regra de parada | 1 |
| 10 | Alinhamento com o plano | cobre o critério da linha B-126: (1) e (2) reprovam com arquivo, linha e conserto e são aceitas pelos testes de hoje; os mutantes de (3) morrem; (4) mostra o caractere; 0 falso positivo nos 7 workflows; nada afrouxado. Desvio declarado: a regra de caixa não reconhece o `with:` (D5) e quatro linhas existentes mudam (D2) | 1 |

**Nota: 9/10. Decisão: GO**, com as decisões abaixo já aplicadas no texto exato, nos ACs, nas fontes, nos mutantes e nas tarefas.

Template e executor: formato da casa (`REL-FIX-079`, `REL-FIX-085`), executor `@dev`, gate `@qa`, diferentes. CodeRabbit: `coderabbit_integration.enabled: true` no `core-config.yaml`, mas a CLI só roda no WSL do dono; mesma prática das stories anteriores (revisão manual do `@qa`).

### Afirmações do `@sm` refeitas por execução

| Caso | Resultado do `@po` | Confere? |
|---|---|---|
| base: arquivo, pasta e `npm test` do `web/` | **544/544**, **924/924**, **2455/2455** com "Piso de cobertura: OK." | sim |
| 36 formas de espaço Unicode (linhas 42 e 47 do `ci.yml` da cópia) | arquivo **544/544** nas 36 | sim |
| leitura das 36 formas | `yaml` 2.9.0: texto nas 36, 0 erro; PyYAML em Python puro: texto em 32, `ReaderError` nas 4 com U+000B e U+000C; libyaml: **texto em 32** e recusa 4 | **não** no `nv` com U+205F e libyaml (o `@sm` registrou o literal; refeito com o script do `@sm` e com o meu: `22.18.0`, U+205F, `# \|\| <19`). Corrigido na tabela (1), no risco 5 e na divergência 5 |
| `shell:` por passo e `defaults.run` com U+00A0 antes de `#` | passo: 544/544, os dois leitores leem o texto; controle `sh` e U+00A0 e `# bash`: 543/544; `defaults.run`: 543/544 | sim |
| 8 formas de caixa e os dois controles | refeitas as de `PERSIST-CREDENTIALS` e `'Persist-Credentials'`: 544/544, duas chaves nos três leitores | sim |
| 7 workflows | 7 arquivos, 1493 linhas, **0** dos 18, **0** chave em outra grafia (também com a regra da D5), nenhum caractere invisível; fora do ASCII só os 15 pontos de código listados | sim |
| Q09, Q13, Q13b, Q17, Q17b na base | **544/544** cada (vivos) | sim |
| protótipo do `@sm` | arquivo **612/612**, pasta **992/992**, `npm test` **2523/2523** com "Piso de cobertura: OK.", `eslint` e `tsc` 0; `git diff -U0` **229 `+` e 4 `-`** | sim |
| `/\s/` sobre 0 a 0x10FFFF | 25 pontos de código; menos espaço, TAB, LF, CR, U+2028, U+2029 e U+FEFF, os 18 | sim |

### Ataque ao desenho

**(a) Burlas da mesma classe.** Cada forma posta no `ci.yml` da cópia, no `main` (544 testes), com o protótipo do `@sm` (612) e com o texto do `@po` (617), e lida pelos três leitores.

| Forma | `main` | `@sm` | `@po` | Leitores | Conclusão |
|---|---|---|---|---|---|
| `persist-credentials: false` seguida de linha `pers`, U+0131, `st-credentials: true` | 544/544 | **612/612** | 600/617 | três leitores: duas chaves | burla da classe da caixa: fechada pela D5 |
| idem com U+017F (`per`, U+017F, `ist-`), U+FB05 e U+FB06 (`persi`, ligadura, `-credentials`); `node-ver`, U+017F, `ion: '18.0.0'` antes ou depois de `node-version` | 544/544 | **612/612** | 600/617 | duas chaves | idem (o `toUpperCase` do JavaScript leva as quatro a `PERSIST-CREDENTIALS`/`NODE-VERSION`; o que o runner faz não foi conferido) |
| `persist`, U+2010, `credentials: true`; `pers`, U+0130, `st-credentials: true` | 544/544 | 612/612 | 617/617 | duas chaves | em maiúsculas não dá o nome: fora da classe (controle `hifen-U+2010`; limite no C1) |
| chave com escape: `"PERSIST\x2DCREDENTIALS": true`, `"PERSIST\u002DCREDENTIALS": true`, `"persist\x2dcredentials": true` | 483/544 | 551/612 | — | o YAML decodifica o escape | **já reprova** (detector de escape em chave da casa) |
| âncora `&a PERSIST-CREDENTIALS: true`; tag `!!str PERSIST-CREDENTIALS: true` | 428/544 e 518/544 | 496/612 e 586/612 | — | duas chaves | **já reprova** |
| TAB antes de `#` (`pc`, `nv`, `shell:` por passo) | 544/544 | 612/612 | — | `yaml` e libyaml: literal; PyYAML puro: `ScannerError` | não é burla (o valor é o literal); fica fora (D6) |
| U+FEFF antes de `#` (`pc`, `nv`, `shell:` por passo e em `defaults.run`) | 495/544, 495/544 e 494/544 | 563/612 e 562/612 | — | — | **já reprova** (R4 da `REL-FIX-073`) |
| U+0085 antes de `#` | `pc` 449/544, `nv` 466/544, `shell:` 543/544 | — | — | — | **já reprova** |
| CR, U+2028 ou U+2029 antes de `#` em `persist-credentials`/`node-version` | 485/544 | 552/612 | — | — | **já reprova** (`REL-FIX-079`) |
| **CR, U+2028 ou U+2029 antes de `#` em `shell: bash`** (passo do `e2e-public` e `defaults.run`) | **544/544** | **612/612** | **617/617** | `yaml` 2.9.0: `bash`, o separador e `# c` (CR com 1 erro); PyYAML e libyaml: `bash` | **burla aberta, de outra classe** (separador, não espaço Unicode): é a continuação/separador do `shell:` da **B-123**; o C1 e o C2 passam a dizer isso (D6) |
| U+200B, U+2060, U+180E, U+00AD antes de `#` | `pc` 490/544, `nv` 507/544 | — | — | — | **já reprova** (G2 e G3) |

O conjunto de 18 é exatamente o `\s` menos o que o YAML lê como espaço ou quebra (espaço, TAB, LF) e menos os separadores e o U+FEFF, que têm dono; os 18 em **qualquer** linha cobrem também os outros pontos em que um guardrail lê por `\s` (`trim()` do G3 com U+00A0 no fim, U+00A0 depois de `:` ou no recuo). Não achei caractere que o `\s` trate como espaço e o YAML como parte do texto fora dos 18 e dos já tratados. Uma execução do arquivo da base com `shell: bash`, U+2028 e `# c` travou uma vez (processo parado à mão); refeita três vezes, terminou em cerca de 1 s com 544/544: não se reproduziu e fica só registrada.

**(b) Falsos positivos plausíveis da regra larga.** Um espaço não separável colado de documentação num `name:` (`Etapa 1`, U+202F, `de 2`), num comentário ou no corpo de um `run:` reprova o arquivo. Aceito: hoje são 0 nas 1493 linhas; a mensagem dá arquivo, linha, o caractere como `<U+XXXX>` e o conserto de uma linha, e passa a dizer que a regra vale para toda linha (comentário, `name:` e `run:`), para quem cair num falso positivo entender que não é engano; no `run:`, o caractere também quebraria o comando no shell (o `bash` não o trata como separador; não medido no runner). Fonte nova `U+202F-em-name` fixa o caso do `name:`. A regra da caixa: o corpo de `run: |` que abra com `Node-Version:` já estava fixado; com a D5 vale também para as grafias U+0131/U+017F/ligadura, sem caso novo nos 7 workflows.

### Não executado pelo `@po`

`npm run check:predeploy`; CI do PR; E2E; CodeRabbit. Como o runner do GitHub Actions lê as formas e qual valor entrega às ações com duas chaves (inclusive se o nome do input em maiúsculas junta `persist-credentials` e a grafia com U+0131 ou U+017F): não conferido. O código do `actions/checkout` e do `actions/setup-node` não foi relido. Rodei da raiz, no texto do `@po`, `npm run lint` e `npm run typecheck` (0) e o `npm test` do `web/` (a raiz delega).

## Decisões do `@po` (prevalecem sobre "Decisões abertas" e sobre o texto do `@sm`)

- **D1 — Regra larga (A): os 18 caracteres em toda linha de todo workflow.** Motivo: falha fechada com uma expressão; cobre G2, G3, a `shellValue` e todo `\s` do arquivo sem medir um a um; 0 achado nos 7 workflows; os falsos positivos plausíveis (comentário, `name:`, `run:`) são raros, fixados e têm conserto de uma linha dito na mensagem. A estreita deixaria cada guardrail futuro com a própria cópia. Ajuste: `UNICODE_SPACE_FIX` ganha a frase "A regra vale para toda linha do workflow (comentário, `name:` e corpo de `run:` inclusive)." e a fonte FP `U+202F-em-name`.
- **D2 — Quatro linhas `-` autorizadas, só estas, linha por linha** (nenhuma dentro de teste ou asserção; a regra "só `+`" era o AC9 da `REL-FIX-079`, não regra geral, e esta story não consegue (3) e (4) sem elas):
  1. `:13`, antes: `const workflowFiles = readdirSync(workflowsDir).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml')).sort()`; depois: as três linhas da troca 1 (comentário, `const workflowFilesOf = (names: string[]) => names.filter((name) => name.endsWith('.yml') || name.endsWith('.yaml')).sort()` e `const workflowFiles = workflowFilesOf(readdirSync(workflowsDir))`). Necessária para matar o Q17b sem prender o código por texto. Mesmo valor: o teste de hoje que fixa a lista dos 7 arquivos (`:37`) segue verde.
  2. `:840`, antes: `` // Valor de `shell:` como o YAML o leria numa linha de bloco ou num item em fluxo. ``; depois: as três linhas do C2 (texto do `@po`). Necessária: a frase de hoje é falsa para as linhas com os 18 caracteres e com CR, U+2028 ou U+2029 antes do `#` (medido). Só comentário.
  3. `:2450`, antes: `const CONTINUATION_BREAKS = new RegExp(DUP_KEY_BREAK.source, 'g')`; depois: as cinco linhas de comentário da troca 2, `const YAML_NOT_SPACE = ...`, `const YAML_NOT_SPACE_ALL = ...` e `` const CONTINUATION_BREAKS = new RegExp(`${DUP_KEY_BREAK.source}|${YAML_NOT_SPACE.source}`, 'gu') ``. Necessária para o (4). A constante só é usada no `replace` do texto mostrado (`:2462`): muda a mensagem, não o que reprova.
  4. `:2475`, antes: `const workflowContinuationProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => continuationProblems(file, readFile(file)))`; depois: a linha da troca 3 (parâmetro `files` com padrão `workflowFiles`). Necessária para o Q17. As três chamadas de hoje passam um argumento só e leem a mesma lista.
  Nenhum teste existente fica mais fraco: os 544 nomes da base estão no texto do `@po`, sem repetição, e os 544 passam (617/617); as asserções antigas não mudam (as quatro linhas não estão dentro de `test(`); o detector da `REL-FIX-079` reprova o mesmo conjunto (só o texto da mensagem mostra mais caracteres). Qualquer outra linha `-` é regressão para o gate.
- **D3 — `workflowFilesOf` (sim).** Motivo: o único jeito medido de matar o Q17b sem amarrar por texto (a crítica do TEST-RF73-03); custo: a linha 1 da D2.
- **D4 — Editar o comentário da `shellValue`, com o texto do `@po`.** O texto do `@sm` ("como o YAML o leria ..., desde que a linha não tenha espaço Unicode") ficava falso para CR, U+2028 e U+2029 antes do `#` (medido: a função devolve `bash`, o `yaml` 2.9.0 lê o separador e o comentário). O novo diz que a leitura é por texto e onde o `\s` diverge, com a B-123 como dono.
- **D5 — Regra A da caixa, com o nome lido em qualquer alfabeto e comparado em maiúsculas.** `CASE_KEY` passa a `[\p{L}-]+` com a flag `u`, e a condição vira "não é exatamente o nome e, em maiúsculas, é igual ao nome em maiúsculas". Motivo: o protótipo do `@sm` deixava passar quatro grafias medidas (U+0131, U+017F, U+FB05, U+FB06) que os leitores leem como outra chave e que o `toUpperCase` do JavaScript leva ao nome; a página citada no gate diz que o input vira variável com o nome em maiúsculas (não refeito; o runner não foi conferido); falhar fechado é reprovar. Mesmo custo de código (uma comparação). Fontes novas: `pc-i-sem-ponto`, `pc-ligadura-st`, `nv-s-longo` (B) e `hifen-U+2010` (C). Mutantes novos: MC8 (comparar em minúsculas) e MC14 (classe ASCII), mortos por elas. Sem reconhecer o `with:`: sozinha a chave em outra grafia já reprova em G2 e G3, então só o par é novo.
- **D6 — Fora do conjunto: TAB, CR, U+0085, U+2028, U+2029 e U+FEFF.** Medido: TAB não é burla (literal ou recusa); U+FEFF e U+0085 já reprovam em toda forma medida; CR, U+2028 e U+2029 já reprovam nas duas chaves da `REL-FIX-079`, mas **passam no `shell:`** (passo e `defaults.run`): é separador, classe da B-123, que estende a regra da `REL-FIX-079` ao `shell:`. O C1, o comentário da troca 2 e o C2 dizem isso; texto para a B-123 em "Texto proposto para o plano".
- **D7 — Estimativa 0,2 d** (palpite, não medido). Motivo: 73 testes, 40 mutantes, quatro linhas existentes; o texto está pronto e medido.
- **D8 — Manter `pc` e `nv` para cada um dos 18 (36 fontes).** Motivo: G2 e G3 leem de jeitos diferentes (`match` com `$` contra `replace` e `trim`) e cada metade é um teste barato gerado por laço; o motivo do `@sm` ligado ao U+205F no libyaml não se sustenta (não se reproduziu), mas o resto basta.
- **D9 — Ordem: esta primeiro, a B-123 depois, com rebase.** A B-123 herda `scanWorkflows`, `YAML_NOT_SPACE` e `SOURCES_086`, e ganha as formas de separador no `shell:` medidas aqui e a obrigação de atualizar o C2.

`[AUTO-DECISION]` D1 → regra larga com a frase "vale para toda linha" na mensagem (motivo: falha fechada; 0 achado; falso positivo raro com conserto dito).
`[AUTO-DECISION]` D2 → quatro linhas `-`, exatamente as quatro (motivo: (3) e (4) impossíveis só com `+`; nenhuma dentro de teste; 544 nomes e asserções intactos).
`[AUTO-DECISION]` D3, D4 → sim, com o C2 reescrito (motivo: frase do `@sm` falsa para separadores, medido).
`[AUTO-DECISION]` D5 → `[\p{L}-]+` e comparação em maiúsculas (motivo: quatro burlas medidas da classe passavam).
`[AUTO-DECISION]` D6 → separadores no `shell:` para a B-123 (motivo: outra classe; a B-123 já é a extensão da regra de separador ao `shell:`).
`[AUTO-DECISION]` D7 → 0,2 d; D8 → 36 fontes; D9 → B-126 antes da B-123.

- **D10 — Iteração 2 (pós-gate, 2026-12-14).** SEC-RF86-01: opção A (falhar fechado), com a `CASE_KEY` **sem terminação** (o nome é lido até o primeiro caractere que não é letra nem hífen), e não com a expressão proposta pelo `@qa`, que deixava aberto o `#` colado na aspa de fecho (PyYAML e libyaml: duas chaves, sem erro) e a aspa seguida de outro texto (`yaml` 2.9.0: duas chaves, sem erro). TEST-RF86-01 entra (QA5 e QA7, uma fonte e um teste). Detalhes, texto exato e medições em "Iteração 2 (decisão do `@po` pós-gate)".

`[AUTO-DECISION]` SEC-RF86-01 → A com a regra mais curta (sem terminação) (motivo: a expressão do `@qa` deixava duas burlas medidas da classe; a regra sem terminação é a mais curta e fecha todas as formas medidas; falso positivo 0 nos 7 workflows).
`[AUTO-DECISION]` TEST-RF86-01 → entra na iteração 2 (motivo: uma fonte e um teste de uma asserção, sem mudar regra; evita a linha B-140).

## Textos exatos e regra de parada do gate

### (a) Textos exatos

Gerados por script a partir dos blocos `ts` desta story (os mesmos que rodei: 617/617), para que não haja segunda cópia digitada. O `@dev` copia letra a letra; se o `lint` pedir outra quebra de linha, muda só a quebra. Cada frase tem o sustento na tabela depois dos textos; o que não foi conferido está escrito como "NÃO foi conferido" ou não é afirmado.

**Comentários novos ou alterados (texto exato):**

K1 (troca 1, `:13`):

```text
// Arquivos de workflow lidos: `.yml` e `.yaml`, em ordem; função à parte para o teste REL-FIX-086 (AC8, Q17b) conferir o filtro.
```

K2 (troca 2, `:2450`):

```text
// REL-FIX-086 (B-126, SEC-RF79-01): os espaços que o `\s` do JavaScript casa e o YAML não lê como espaço. É o `\s`
// menos espaço, tabulação e LF (o YAML os lê como espaço ou quebra de linha), menos CR, U+2028 e U+2029 (a REL-FIX-079
// os reprova na janela de `persist-credentials:` e `node-version:`; no `shell:`, pendência B-123) e menos U+FEFF (R4 da
// REL-FIX-073). `CONTINUATION_BREAKS` passa a mostrar esses caracteres como `<U+XXXX>` na mensagem da REL-FIX-079
// (TEST-RF79-02).
```

K3 (C2, troca 4, `:840`):

```text
// Valor de `shell:` numa linha de bloco ou num item em fluxo, lido por texto (não é um leitor de YAML). O `\s` daqui trata
// como espaço os 18 caracteres de `YAML_NOT_SPACE` (o teste REL-FIX-086 (AC7) os reprova nos workflows) e CR, U+2028 e
// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; pendência B-123).
```

K4 (C1, depois de `:787`; *iteração 2:* as 5 linhas que começam em `` //     `st`; com ou sem aspas e como `? chave`. `` viram as 11 da subseção "Iteração 2", que prevalece):

```text
//     REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079): o teste
//     REL-FIX-086 (AC7) (`unicodeSpaceProblems`) reprova, em todo `.github/workflows/*.yml` e `.yaml` e em TODA linha
//     (comentário, `name:` e corpo de `run:` inclusive), um destes 18 caracteres: U+000B, U+000C, U+00A0, U+1680,
//     U+2000 a U+200A, U+202F, U+205F e U+3000. O `\s` do JavaScript os trata como espaço e o YAML não: G2, G3 e a
//     `shellValue` (G5) tiram o comentário de fim de linha por `\s+#`, então `persist-credentials: false`, U+00A0 e `# c`
//     na mesma linha passa nos três e o `yaml` 2.9.0 lê o valor com o caractere e o comentário dentro (medido na
//     story, nas 36 formas com `persist-credentials` e `node-version`; o PyYAML 6.0.3 lê assim em 32 e recusa as 4 com
//     U+000B e U+000C). Não muda G2, G3 nem a `shellValue`, que seguem lendo por `\s`: o que os protege desses 18 é este
//     teste, e ele vale para todo guardrail deste arquivo que leia workflow por `\s`, sem medir um a um. NÃO é
//     reprovado aqui: a tabulação (o `yaml` 2.9.0 e o libyaml a leem como separador do comentário e o PyYAML em Python
//     puro recusa; os testes de hoje aceitam); U+FEFF (R4 da REL-FIX-073); U+0085, CR, U+2028 e U+2029, que a
//     REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:`, mas que, antes do `#` de um `shell:` (por
//     passo ou em `defaults.run`), CR, U+2028 e U+2029 ainda passam e o `yaml` 2.9.0 lê o valor com eles (pendência
//     B-123); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
//     Falso positivo aceito (falha alto; conserto: trocar por espaço comum ou apagar): um desses caracteres em
//     comentário, em `name:` ou em corpo de `run:` (hoje 0 nos 7 workflows). O teste REL-FIX-086 (AC7)
//     (`caseKeyProblems`) reprova, em todo workflow, a chave `persist-credentials` ou `node-version` escrita de outro
//     jeito que, em maiúsculas (`toUpperCase`), dá o mesmo nome: outra caixa (`PERSIST-CREDENTIALS: true`,
//     `Node-Version: '18.0.0'`) ou U+0131 no lugar de `i`, U+017F no lugar de `s`, U+FB05 ou U+FB06 no lugar de
//     `st`; com ou sem aspas e como `? chave`. O PyYAML 6.0.3 e o `yaml` 2.9.0 leem duas chaves, G2 e G3 leem só a minúscula ASCII e a chave
//     repetida compara o texto. Qual valor o runner entrega ao `actions/checkout` e ao `actions/setup-node` com as duas
//     chaves NÃO foi conferido, e a regra reprova a forma de qualquer modo. NÃO é lido: outro input (`Cache:`), grafia
//     que em maiúsculas não dá o nome (hífen U+2010, U+0130), `- Node-Version:` em item de lista e
//     o valor. Falso positivo aceito: linha de corpo de `run: |` que abra com uma dessas grafias e `:`. Desde a
//     REL-FIX-086 a linha acusada pela REL-FIX-079 mostra os 18 caracteres como `<U+XXXX>`, e a frase acima sobre recuo
//     que começa por U+00A0, U+3000, U+000B ou U+000C passou a ter dono: essas formas reprovam no teste REL-FIX-086
//     (AC7), e só a tabulação no recuo segue sem leitura.
```

K5 (início do bloco do fim):

```text
// REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079). Dois detectores por
// acréscimo, sem ler o valor: `unicodeSpaceProblems` reprova, em toda linha dos workflows, um dos 18 caracteres de
// `YAML_NOT_SPACE` (G2, G3 e a `shellValue` do G5 tiram o comentário de fim de linha por `\s+#` e o YAML não trata esses
// caracteres como espaço); `caseKeyProblems` reprova `persist-credentials` e `node-version` escritos de outro jeito que,
// em maiúsculas (`toUpperCase`), dá o mesmo nome: outra caixa, U+0131, U+017F, U+FB05 ou U+FB06. Limites no item (x) acima.
```

K6 (antes de `UNICODE_SPACES`):

```text
// Fontes: o ci.yml real (ou o arquivo `file`) com as linhas ao fim, em memória. B = burla (reprova; nas com `guards`, a
// cópia de G2 ou G3 e a chave repetida de hoje aceitam a amostra; a `shell-NBSP` tem o teste da `shellValue`), C =
// controle (passa), FP = falso positivo aceito e fixado (reprova).
```

K7 (antes do teste da mensagem da REL-FIX-079):

```text
// TEST-RF79-02 e TEST-RF79-01 (Q09): a linha acusada pela REL-FIX-079 só com espaços e U+00A0 sai com o caractere
// mostrado (antes saía vazia) e o texto é aparado nos dois lados.
```

K8 (antes do teste do Q13):

```text
// TEST-RF79-01 (Q13): comentário sem espaço depois de `#` (e `#` sozinho) entre a chave e a irmã não é continuação.
```

K9 (antes do teste do Q17):

```text
// TEST-RF79-01 (Q17): o varredor da REL-FIX-079 lê o arquivo `.yaml` da lista que recebe; `workflowFilesOf` guarda o filtro.
```

**Mensagens de falha dos detectores (texto exato que sai no CI):**

M1 (`assertNoUnicodeSpaces`): uma linha por problema, `.github/workflows/<arquivo>:<linha>: <texto aparado a 120, com <U+XXXX>> (<rótulos separados por vírgula e espaço>)`, e depois, uma vez:

```text
espaço que o YAML não lê como espaço (REL-FIX-086, B-126): o `\s` do JavaScript trata o caractere como espaço e o YAML não, então um guardrail que tira o comentário de fim de linha por `\s+#` aprova a linha e um leitor de YAML lê o valor com o comentário dentro. A regra vale para toda linha do workflow (comentário, `name:` e corpo de `run:` inclusive). Conserto: troque cada <U+XXXX> por um espaço comum (U+0020) ou apague o caractere.
```

M2 (`assertNoCaseKeys`): uma linha por problema, `.github/workflows/<arquivo>:<linha>: <texto aparado a 120> (chave "<chave como escrita>")`, e depois, uma vez:

```text
chave de input escrita em outra caixa ou com letra que, em maiúsculas, vira a da chave (REL-FIX-086, B-126): os guardrails de texto leem só "persist-credentials" e "node-version" em minúsculas ASCII e o YAML lê a outra grafia como outra chave. Conserto: escreva a chave em minúsculas ASCII e uma vez só.
```

M3 (mensagem da `REL-FIX-079`, `CONTINUATION_FIX` sem mudança): a linha acusada passa a mostrar também os 18 caracteres como `<U+XXXX>` (troca 2), aparada nos dois lados; a frase `Conserto: apague a linha de continuação (ou o caractere, mostrado como <U+XXXX>) ...` já existia.

**Nomes de teste novos (texto exato):**

```text
REL-FIX-086 (AC7): nenhum workflow tem espaço Unicode que o YAML não lê como espaço
REL-FIX-086 (AC7): nenhum workflow tem persist-credentials nem node-version em outra grafia que, em maiúsculas, dá o mesmo nome
REL-FIX-086 (AC3): shell-NBSP: a shellValue de hoje (G5) lê "bash" em "shell: bash", U+00A0 e "# c"
REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, linha, texto com <U+XXXX> aparado a 120, os caracteres e o conserto uma vez
REL-FIX-086 (AC6): a falha da chave em outra caixa lista arquivo, linha, texto aparado, a chave e o conserto uma vez
REL-FIX-086 (AC6): a mensagem da REL-FIX-079 mostra o espaço Unicode como <U+XXXX> e apara o texto nos dois lados
REL-FIX-086 (AC8): comentário "#nota" e "#" mais recuados que a chave, entre ela e a irmã, passam
REL-FIX-086 (AC8): o varredor da REL-FIX-079 acusa a continuação num arquivo .yaml da lista
REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .yml e .yaml, ordenada, e nada mais
REL-FIX-086 (AC${ac}): ${detector} ${id} (${'burla' | 'controle' | 'falso positivo fixado'}, ${file}) ${'reprova' | 'passa'}   [laço sobre SOURCES_086: 64 nomes]
```

**Mensagens das asserções dos testes novos (texto exato):**

```text
${id}: controle reprovado
${id}: ${guard} de hoje já reprova a amostra (a burla tem de enganar o guardrail de hoje)
${id}: nenhuma linha acusada
${id}: problema acusado em ${problem.file}, fora do arquivo da fonte
${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})
${id}: caracteres acusados
esperava AssertionError, veio ${String(error)}
mensagem sem a primeira linha: ${message}
mensagem sem a segunda linha (caracteres repetidos saem uma vez): ${message}
mensagem sem a terceira linha (texto cortado a 120): ${message}
mensagem sem aparar a 120 caracteres: ${message}
mensagem com espaço Unicode cru: ${message}
conserto repetido ou ausente: ${message}
mensagem sem a segunda linha: ${message}
linhas fora de ordem ou conserto antes delas: ${message}
${key.trim()} e ${note}
```

**Sustento de cada frase** (o que a frase afirma e o que a sustenta; "sonda" = execução do `@po` em cópia, descrita em "Validação do `@po`"):

| Texto | Afirmação | Sustento |
|---|---|---|
| K1 | lê `.yml` e `.yaml`, em ordem; função à parte para o teste do Q17b | `workflowFilesOf` da troca 1; teste `REL-FIX-086 (AC8): a lista ...` e mutantes MQ17b e MQ17c (1/617 cada) |
| K2 | os 18 = `\s` menos espaço, TAB, LF, CR, U+2028, U+2029 e U+FEFF | `/\s/` sobre 0 a 0x10FFFF: 25 pontos de código (sonda) |
| K2 | CR, U+2028 e U+2029: a `REL-FIX-079` os reprova na janela de `persist-credentials:` e `node-version:`; no `shell:`, pendência B-123 | sondas: 485/544 nas duas chaves; 544/544 no `shell:`; linha B-123 (texto proposto abaixo) |
| K2 | U+FEFF é do R4 da `REL-FIX-073` | sondas: 495/544 e 494/544 com U+FEFF antes de `#` |
| K2, M3 | `CONTINUATION_BREAKS` mostra os 18 como `<U+XXXX>` | teste `REL-FIX-086 (AC6): a mensagem da REL-FIX-079 ...`; mutante MM1 (1/617) |
| K3 | a `shellValue` lê por texto, não é leitor de YAML | `:841-846` (`replace`, `match`, `split`) |
| K3 | o `\s` dela trata como espaço os 18 e CR, U+2028 e U+2029 antes do `#`; o `yaml` 2.9.0 lê o valor com eles | teste `shell-NBSP` e sondas (passo do `e2e-public` com cada um: `shellValue` dá `bash`; `yaml` 2.9.0 lê `bash`, o caractere e `# c`) |
| K3 | o teste REL-FIX-086 (AC7) reprova os 18 nos workflows | AC1, AC7 e as 36 fontes `U+XXXX-pc`/`-nv` |
| K4 | frases do C1 sobre os 18, G2, G3, `shellValue`, leitores, TAB, U+200B etc., falsos positivos, caixa e o "passou a ter dono" | tabela "Afirmação do C1" (com as linhas novas do `@po`) |
| K4 | "U+0131 no lugar de `i`, U+017F no lugar de `s`, U+FB05 ou U+FB06 no lugar de `st`" e "hífen U+2010, U+0130" fora | sonda do `toUpperCase` (tabela do C1); fontes `pc-i-sem-ponto`, `pc-ligadura-st`, `nv-s-longo`, `hifen-U+2010` |
| K4 | "Qual valor o runner entrega ... NÃO foi conferido" | verdade: não conferido |
| K5 | dois detectores por acréscimo, sem ler o valor; as grafias que, em maiúsculas, dão o nome | bloco do fim; mutantes MU1 a MU19, MC1 a MC14 |
| K6 | B com `guards` aceitas pela cópia de G2 ou G3 e pela chave repetida de hoje; `shell-NBSP` com teste próprio | asserção `foldedGuardAccepts` no laço (49 de 49 aceitas, sonda); teste `REL-FIX-086 (AC3): shell-NBSP ...` |
| K7 | a linha só com espaços e U+00A0 sai com o caractere (antes vazia) e o texto é aparado nos dois lados | teste `REL-FIX-086 (AC6): a mensagem da REL-FIX-079 ...`; mutantes MM1 e MQ9 |
| K8 | `#nota` e `#` entre a chave e a irmã não são continuação | teste do AC8; MQ13 e MQ13b (1/617 cada) |
| K9 | o varredor lê o `.yaml` da lista; `workflowFilesOf` guarda o filtro | testes do AC8; MQ17 e MQ17b |
| M1 | o `\s` trata o caractere como espaço e o YAML não; o guardrail que tira o comentário por `\s+#` aprova a linha e um leitor de YAML lê o valor com o comentário dentro | tabela (1): `yaml` 2.9.0 lê o texto nas 36 formas, G2 e G3 aprovam (544/544) |
| M1 | "A regra vale para toda linha do workflow (comentário, `name:` e corpo de `run:` inclusive)" | fontes FP `U+00A0-em-comentario`, `U+202F-em-name`, `U+00A0-em-run` |
| M1 | conserto: trocar por U+0020 ou apagar | depois do conserto a linha volta a ser a de hoje (controles `espaco-comum-pc`, `espaco-comum-nv`) |
| M2 | os guardrails de texto leem só as duas chaves em minúsculas ASCII; o YAML lê a outra grafia como outra chave | `:898`, `:912`; tabela (2) e sondas do `@po` (três leitores: duas chaves) |
| M2 | conserto: minúsculas ASCII e uma vez só | controle `minuscula-exata`; a chave repetida em minúscula já reprova (REL-FIX-039, tabela (2)) |
| nomes de teste | cada nome diz o que o teste confere | um teste por nome; os 64 do laço trazem grupo, arquivo e resultado da própria fonte |
| asserções | cada mensagem descreve a condição que falhou | a mensagem está na própria asserção |

### (b) Regra de parada do gate

Vale para o gate do `@qa` desta story e para o `@po` pós-gate. Máximo de **2 iterações** do `@dev` depois do primeiro gate; se a terceira revisão ainda pedir iteração, o `@qa` escala ao orquestrador, que decide (mescla com pendência ou devolve ao `@po`).

**Pede nova iteração do `@dev`** (gate FAIL, ou CONCERNS com retorno):

1. **Frase que vai para o `main` e fica falsa:** um comentário, mensagem de falha, nome de teste ou mensagem de asserção do arquivo de teste que o `@qa` desminta por medição ou leitura do código. Também: texto diferente do de "(a) Textos exatos" além de quebra de linha.
2. **Regressão contra o `main`:** algum dos 544 testes de hoje vermelho, ausente, renomeado ou repetido; total do arquivo, da pasta ou do `npm test` diferente de base + 73 sem motivo anotado; "Piso de cobertura" falho; `lint` ou `typecheck` com erro; algum dos 7 workflows acusado.
3. **Teste removido, pulado ou afrouxado:** qualquer linha `-` além das quatro da D2, ou uma delas com texto diferente do autorizado; `skip`, `todo` ou `only`; asserção antiga alterada; fonte da tabela ausente ou com grupo trocado.
4. **Burla da classe que a story diz fechar:** (i) uma linha de workflow com um dos 18 caracteres que `unicodeSpaceProblems` não acusa; (ii) uma chave escrita na forma que o AC2 lê (recuo, `? ` e aspa opcionais, letras e hífens; na iteração 2, seguidos de qualquer coisa) cujo `toUpperCase()` é `PERSIST-CREDENTIALS` ou `NODE-VERSION`, diferente do nome em minúsculas ASCII, que não é acusada; (iii) um dos mutantes Q09, Q13, Q13b, Q17, Q17b vivo, ou qualquer mutante da tabela vivo, exceto o MC13; (iv) a mensagem da `REL-FIX-079` com o texto vazio para a linha só de espaços e um dos 18; (v) caractere invisível literal no arquivo de teste ou na story.

**Não pede iteração** (vai para "Pendências" do gate ou para linha nova do plano, sem bloquear a mescla):

1. Cobertura que falta **sem frase falsa**: uma fonte a mais que o `@qa` gostaria, uma forma do mesmo detector já acusada por outro caminho.
2. Mutante vivo **fora da classe** (em código antigo, em constante compartilhada como `DUP_KEY_BREAK`) ou **equivalente** provado (o MC13 já é).
3. **Limites declarados** no C1 e nos riscos: TAB; U+0085, CR, U+2028 e U+2029 no `shell:` (B-123); outro input em outra grafia (`Cache:`); grafia que em maiúsculas não dá o nome (U+2010, U+0130); `- Node-Version:` em item de lista; corpo de `run:` (falsos positivos fixados); outros arquivos YAML (`.github/actions/`, `dependabot.yml`); o que o runner faz com cada forma (não conferido).
4. Burla de **outra classe** (continuação de `shell:` ou de `- project:`, B-123; formas que só o runner distingue).
5. Diferença de número que não muda o critério (por exemplo, outra story entrou no `main` antes e a base mudou): anotar, sem iterar.

### Iteração 2 (decisão do `@po` pós-gate)

**Data:** 2026-12-14. **Base:** `local/b126` em `73dd077` (gate do `@qa`), base do `main` `39552e2`. Cópias `git archive` fora da árvore (cabeça, `39552e2`, a expressão do `@qa`, duas variantes e o protótipo desta iteração), `web/node_modules` por link só nas cópias, Node v22.23.5; leitores só em scripts de sonda fora da árvore: PyYAML 6.0.3 (`SafeLoader`, Python puro), o mesmo com libyaml (`CSafeLoader`) e o pacote `yaml` 2.9.0 de `web/node_modules` (`parseDocument`, `toJS()`). As formas entram no `ci.yml` **da cópia** (inseridas depois de `ci.yml:42`, `persist-credentials: false`, ou de `ci.yml:47`, `node-version: '22.18.0'`) e o arquivo é restaurado a cada caso. O texto do protótipo foi aplicado **por script**; os blocos abaixo foram gerados do `git diff` do protótipo contra `73dd077`, sem redigitar. Esta subseção prevalece sobre os blocos `ts` de "Texto do código e das fontes", sobre o C1 de "Texto exato dos comentários" e sobre o K4 de "(a) Textos exatos" nas linhas que muda.

#### Reprodução do SEC-RF86-01 (por execução)

As três formas do gate, cada uma sozinha no `ci.yml` da cópia: `main` (`39552e2`) **544/544**, cabeça (`73dd077`) **617/617**; PyYAML, libyaml e `yaml` 2.9.0 leem **duas chaves** nas três, sem erro (linhas 1 a 3 da tabela do ataque). Reproduzido: o C1 diz que o teste reprova a chave "como `? chave`" e a forma passa.

#### Decisão: A (falha fechada), mas não a expressão proposta; a linha é lida só até o fim do nome

**A (falhar fechado) e não B (declarar).** A B deixaria aberta uma forma da classe que três leitores leem como duas chaves, sem erro, e que hoje passa: o critério da story é falhar fechado com a regra mais simples sem burla conhecida da classe.

**Ataque à expressão do `@qa` antes de aprová-la.** A expressão proposta (fim `(?:[ \t]*(?::|$)|[ \t]+#)`) fecha o comentário depois de espaço ou TAB, mas **deixa duas burlas novas da classe**, medidas:

1. **`#` colado na aspa de fecho** (`? 'NODE-VERSION'# c`, `? "NODE-VERSION"# c`, `#c`, a grafia com U+0131 entre aspas duplas): PyYAML e libyaml leem duas chaves **sem erro**, o `yaml` 2.9.0 lê duas chaves com 1 erro; a expressão do `@qa` deixa o arquivo 617/617. O "`#` colado ao nome é parte do escalar" vale para a chave sem aspa, não para a chave entre aspas.
2. **Aspa de fecho seguida de outro texto** (`? 'NODE-VERSION' x`, `? 'NODE-VERSION',`): o `yaml` 2.9.0 lê duas chaves (`NODE-VERSION` com valor nulo e uma chave vazia com `18.0.0`) **sem erro**; PyYAML e libyaml recusam. A expressão do `@qa` e a variante "`:`, `#` ou fim" (`[ \t]*(?::|#|$)`, o QA4 do gate) deixam 617/617.

Uma terceira variante ("`#` só depois de espaço ou da aspa de fecho") fecha o item 1 e deixa o item 2 aberto (medido: MC17 abaixo). **Regra escolhida:** a expressão perde a terminação: o nome é lido até o primeiro caractere que não é letra nem hífen, e o que vem depois **não conta** (`:`, fim de linha, comentário, `#` colado, aspa e texto, qualquer outra coisa). É a regra **mais curta** das quatro (a expressão fica menor que a de hoje) e a única que fecha todas as formas medidas. Custo: falso positivo quando a linha abre com uma dessas grafias e segue com algo que o YAML lê como **outra** chave (`? NODE-VERSION#c`: o PyYAML lê a chave `NODE-VERSION#c`; `? NODE-VERSION, x`; `NODE-VERSION_x`), formas sem uso plausível num `with:`; fixado pela fonte FP `nome-colado-no-comentario`.

**Tabela do ataque** (cada forma sozinha no `ci.yml` da cópia; "arquivo" = `ci-workflows.test.ts` rodado inteiro; colunas: `main` `39552e2`, cabeça `73dd077`, cabeça com só a expressão do `@qa`, cabeça com só a variante `:`/`#`/fim, cabeça com só a regra escolhida; "—" = não rodado; leitores: PyYAML / libyaml / `yaml` 2.9.0, "2 chaves" = um mapa com a chave minúscula e a outra grafia, "sem as 2" = nenhum mapa com as duas, "recusa" = erro):

| Forma (inserida depois da linha da chave) | `main` | cabeça | A do `@qa` | `:`/`#`/fim | escolhida | Leitores |
|---|---|---|---|---|---|---|
| `? PERSIST-CREDENTIALS # c` e `: true` (depois de `ci.yml:42`) | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `? NODE-VERSION # c` e `: '18.0.0'` (depois de `ci.yml:47`) | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `? 'pers`, U+0131, `st-credentials' # c` e `: true` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `? NODE-VERSION`, TAB, `# c` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | recusa / 2 chaves / 2 chaves |
| `? PERSIST-CREDENTIALS`, dois TAB, espaço, `# c` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | recusa / 2 chaves / 2 chaves |
| `? "PERSIST-CREDENTIALS"`, TAB, `# c` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | recusa / 2 chaves / 2 chaves |
| `? 'PERSIST-CREDENTIALS'`, TAB, `#` | — | 617/617 | 600/617 | 600/617 | 600/617 | recusa / 2 chaves / 2 chaves |
| `? PERSIST-CREDENTIALS #` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `? Node-Version  #c` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `? NODE-VERSION # c` e `: '18.0.0' # d` | 544/544 | 617/617 | 600/617 | — | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `? NODE-VERSION # c`, linha `# x`, `: ...` | 544/544 | 617/617 | 600/617 | — | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `?`, TAB, `PERSIST-CREDENTIALS # c` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | recusa / recusa / 2 chaves |
| TAB, `? PERSIST-CREDENTIALS # c`, TAB, `: true` | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | recusa / recusa / sem as 2 (9 erro) |
| `NODE-VERSION # c` e `: '18.0.0'` (sem `?`) | 544/544 | 617/617 | 600/617 | 600/617 | 600/617 | recusa / recusa / 2 chaves (1 erro) |
| `? 'NODE-VERSION'# c` (`#` colado na aspa) | 544/544 | 617/617 | 617/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves (1 erro) |
| `? "NODE-VERSION"# c` | 544/544 | 617/617 | 617/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves (1 erro) |
| `? 'NODE-VERSION'#c` | — | 617/617 | 617/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves (1 erro) |
| `? "pers`, U+0131, `st-credentials"# c` | — | 617/617 | 617/617 | 600/617 | 600/617 | 2 chaves / 2 chaves / 2 chaves (1 erro) |
| `'NODE-VERSION'# c` e `: '18.0.0'` (sem `?`) | — | 617/617 | 617/617 | 600/617 | 600/617 | recusa / recusa / 2 chaves (2 erro) |
| `? 'NODE-VERSION' x` (aspa e outro texto) | — | 617/617 | 617/617 | 617/617 | 600/617 | recusa / recusa / 2 chaves |
| `? 'NODE-VERSION',` | — | 617/617 | 617/617 | 617/617 | 600/617 | recusa / recusa / 2 chaves |
| `? NODE-VERSION#c` (`#` colado no nome, sem aspa) | 544/544 | 617/617 | 617/617 | 600/617 | 600/617 | sem as 2 / sem as 2 / sem as 2 |
| `? NODE-VERSION, x` | — | 617/617 | 617/617 | 617/617 | 600/617 | sem as 2 / sem as 2 / sem as 2 |
| `? NODE-VERSION : '18.0.0'` | 544/544 | 600/617 | 600/617 | — | 600/617 | recusa / recusa / sem as 2 |
| `NODE-VERSION : '18.0.0' # c` | 544/544 | 600/617 | 600/617 | — | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `NODE-VERSION: # c` e o valor embaixo | 544/544 | 600/617 | 600/617 | — | 600/617 | 2 chaves / 2 chaves / 2 chaves |
| `'NODE-VERSION':'18.0.0'` | — | 600/617 | 600/617 | 600/617 | 600/617 | recusa / recusa / 2 chaves (1 erro) |
| `NODE-VERSION:'18.0.0'` | — | 600/617 | 600/617 | 600/617 | 600/617 | recusa / recusa / sem as 2 (1 erro) |
| TAB, `PERSIST-CREDENTIALS: true` | 544/544 | 600/617 | 600/617 | — | 600/617 | recusa / recusa / sem as 2 (9 erro) |
| 10 espaços, TAB, `PERSIST-CREDENTIALS: true` | 544/544 | 600/617 | 600/617 | — | 600/617 | recusa / recusa / 2 chaves (1 erro) |
| TAB, 10 espaços, `PERSIST-CREDENTIALS: true` | 544/544 | 600/617 | 600/617 | — | 600/617 | recusa / recusa / sem as 2 (9 erro) |

**Já reprovadas por outro detector** (cabeça e regra escolhida com vermelhos de outro teste; não dependem desta iteração): U+00A0, U+000B e U+3000 antes do `#` (espaço Unicode, REL-FIX-086), CR, U+2028 e U+0085 antes do `#` (REL-FIX-079), U+FEFF (REL-FIX-073), âncora (REL-FIX-026), tag `!!str` (REL-FIX-075), escape `\x2D` (REL-FIX-030), chave em bloco literal ou dobrado (REL-FIX-073), chave entre aspas duplas partida com `\` no fim da linha (REL-FIX-030), e `? # c` com a chave na linha de baixo (REL-FIX-073).

**Falso positivo nos 7 workflows reais** (script Node sobre `.github/workflows/*.yml` da cópia; 1500 linhas lidas por `split('\n')`, as 1493 do `wc -l` mais a vazia do fim de cada arquivo): linhas em que a expressão lê um nome: **642 → 1199**; nome exatamente `persist-credentials` ou `node-version`: 26; **acusadas: 0 → 0**. Linhas plausíveis (sonda): `node-version-file: .nvmrc`, `Node-Version-File: x`, `NODE_VERSION: 22`, `node --version`, `"node-version": '22'`, `# Node-Version`, `persist-credentials: false # nota` e `- Node-Version: x` seguem sem acusação; passam a ser acusadas `Node-Version is 22` e `PERSIST-CREDENTIALS=false` em corpo de `run:` (o falso positivo de corpo de `run:` já era declarado), `? NODE-VERSION#c`, `NODE-VERSION, x` e `Node-Version.x: 1`.

#### O que entra na iteração 2

1. **SEC-RF86-01:** a nova `CASE_KEY` e o C1 reescrito nas frases da chave (o resto do C1 não muda); fontes B `pc-chave-explicita-comentario`, `nv-chave-explicita-comentario`, `nv-aspa-colada-no-comentario`, `nv-aspa-e-texto` e FP `nome-colado-no-comentario`; mutantes MC6 (redefinido), MC15, MC16 e MC17.
2. **TEST-RF86-01, entra** (custo de uma fonte e de um teste de uma asserção, sem mudar regra): **QA7** com a fonte B `pc-recuo-tabulacao` (mutante MC19) e **QA5** com o teste `REL-FIX-086 (AC6): a linha acusada da chave em outra caixa é aparada antes do corte a 120` (mutante MC18). Sem linha B-140.

Nada mais muda: nem `unicodeSpaceProblems`, nem as mensagens (`UNICODE_SPACE_FIX`, `CASE_KEY_FIX`), nem K1 a K3 e K5 a K9, nem as quatro trocas da D2.

#### Texto exato, letra a letra (antes → depois, contra `73dd077`)

**(1) C1, no item (x):** as 5 linhas abaixo (hoje `:809-813`) viram 11. As três linhas de cima (`:806-808`) e as de baixo (desde `//     REL-FIX-086 a linha acusada pela REL-FIX-079 ...`) não mudam.

Antes:

```text
//     `st`; com ou sem aspas e como `? chave`. O PyYAML 6.0.3 e o `yaml` 2.9.0 leem duas chaves, G2 e G3 leem só a minúscula ASCII e a chave
//     repetida compara o texto. Qual valor o runner entrega ao `actions/checkout` e ao `actions/setup-node` com as duas
//     chaves NÃO foi conferido, e a regra reprova a forma de qualquer modo. NÃO é lido: outro input (`Cache:`), grafia
//     que em maiúsculas não dá o nome (hífen U+2010, U+0130), `- Node-Version:` em item de lista e
//     o valor. Falso positivo aceito: linha de corpo de `run: |` que abra com uma dessas grafias e `:`. Desde a
```

Depois:

```text
//     `st`; com ou sem aspas, como `? chave` e com recuo de espaços ou tabulação. A linha é lida só até o fim do nome
//     (recuo, `? ` e aspa opcionais, letras e hífens) e o que vem depois não conta: `:`, fim de linha, comentário
//     (`? NODE-VERSION # c`), `#` colado na aspa (`? 'NODE-VERSION'# c`) ou outro texto (`? 'NODE-VERSION' x`).
//     Nas formas medidas na story o `yaml` 2.9.0 lê duas chaves (com erro de sintaxe no `#` colado na aspa e no recuo
//     com tabulação) e o PyYAML 6.0.3 também, menos na aspa seguida de outro texto e no recuo com tabulação, que ele
//     recusa; G2 e G3 leem só a minúscula ASCII e a chave repetida compara o texto. Qual valor o runner entrega ao
//     `actions/checkout` e ao `actions/setup-node` com as duas chaves NÃO foi conferido, e a regra reprova a forma de
//     qualquer modo. NÃO é lido: outro input (`Cache:`), grafia que em maiúsculas não dá o nome (hífen U+2010,
//     U+0130), `- Node-Version:` em item de lista e o valor. Falso positivo aceito: linha que abra com uma dessas
//     grafias seguida de texto que o YAML não lê como a chave (corpo de `run: |`; `? NODE-VERSION#c`, em que o `#`
//     sem espaço antes é parte do nome). Desde a
```

**(2) A expressão** (hoje `:2660`).

Antes:

```text
const CASE_KEY = /^[ \t]*(?:\?[ \t]+)?["']?([\p{L}-]+)["']?[ \t]*(?::|$)/u
```

Depois:

```text
const CASE_KEY = /^[ \t]*(?:\?[ \t]+)?["']?([\p{L}-]+)/u
```

**(3) Cinco fontes B**, logo depois da linha da fonte `nv-s-longo` (nenhuma linha `-`):

```text
  { id: 'pc-chave-explicita-comentario', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          ? PERSIST-CREDENTIALS # c', '          : true'], guards: ['G2', 'DUP'] },
  { id: 'nv-chave-explicita-comentario', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION # c', "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-aspa-colada-no-comentario', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          ? 'NODE-VERSION'# c", "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-aspa-e-texto', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          ? 'NODE-VERSION' x", "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'pc-recuo-tabulacao', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          \tPERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
```

**(4) Uma fonte FP**, logo depois da linha da fonte `corpo-de-run-Node-Version` (nenhuma linha `-`):

```text
  { id: 'nome-colado-no-comentario', group: 'FP', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION#c', "          : '18.0.0'"], guards: [] },
```

**(5) Um teste**, entre o teste `REL-FIX-086 (AC6): a falha da chave em outra caixa lista arquivo, linha, texto aparado, a chave e o conserto uma vez` e o comentário K7 (`// TEST-RF79-02 e TEST-RF79-01 (Q09): ...`): as linhas abaixo entram logo antes da linha do K7, e a última delas é vazia, para que a linha vazia que já existe depois do fecho do teste anterior fique antes do bloco (nenhuma linha `-`):

```text
// TEST-RF86-01 (QA5): a linha acusada da chave em outra caixa é aparada antes do corte a 120.
test('REL-FIX-086 (AC6): a linha acusada da chave em outra caixa é aparada antes do corte a 120', () => {
  assert.deepEqual(caseKeyProblems('ci.yml', `          PERSIST-CREDENTIALS: ${'z'.repeat(120)}`).map(({ text }) => text), [`PERSIST-CREDENTIALS: ${'z'.repeat(99)}`])
})

```

Os nomes dos 7 testes novos (texto exato; os 6 primeiros vêm do laço sobre `SOURCES_086`):

```text
REL-FIX-086 (AC3): case pc-chave-explicita-comentario (burla, ci.yml) reprova
REL-FIX-086 (AC3): case nv-chave-explicita-comentario (burla, ci.yml) reprova
REL-FIX-086 (AC3): case nv-aspa-colada-no-comentario (burla, ci.yml) reprova
REL-FIX-086 (AC3): case nv-aspa-e-texto (burla, ci.yml) reprova
REL-FIX-086 (AC3): case pc-recuo-tabulacao (burla, ci.yml) reprova
REL-FIX-086 (AC5): case nome-colado-no-comentario (falso positivo fixado, ci.yml) reprova
REL-FIX-086 (AC6): a linha acusada da chave em outra caixa é aparada antes do corte a 120
```

O TAB da fonte `pc-recuo-tabulacao` vai como o escape `\t` dentro da string TypeScript (dois caracteres no arquivo), nunca como TAB literal; nenhuma fonte nova precisa de `\u{…}`. Se o `lint` pedir outra quebra de linha, muda só a quebra.

#### Linhas `+` e `-` esperadas (medidas no protótipo aplicado por script)

- **Contra a base `39552e2`** (`git diff --numstat` do arquivo): **260 `+` e 4 `-`** (antes 243 e 4). As 4 `-` continuam **as mesmas quatro da D2**, com o mesmo "antes"; as linhas trocadas nesta iteração (C1 e `CASE_KEY`) não existem na base, então contra ela são só `+`. **Nenhuma linha `-` nova autorizada contra a base.**
- **Contra `73dd077`** (a cabeça do gate): **23 `+` e 6 `-`**. As 6 `-` autorizadas são exatamente as do "Antes" de (1) (5 linhas do C1) e de (2) (a `CASE_KEY`); as 23 `+` são as 11 de (1), 1 de (2), 5 de (3), 1 de (4) e 5 de (5) (uma vazia). Qualquer outra linha `-` é regressão para o gate.

#### Totais esperados (medidos no protótipo)

| Medição | Cabeça `73dd077` | Protótipo da iteração 2 |
|---|---|---|
| `ci-workflows.test.ts` isolado | 617/617 | **624/624** (617 + 7) |
| pasta `web/tests/unit/guardrails/*.test.ts` | 997/997 | **1004/1004** |
| `npm test` (raiz, na cópia) | 2528/2528, "Piso de cobertura: OK." | **2535/2535**, 0 falha, 0 `skipped`, 0 `todo`, "Piso de cobertura: OK." |
| `npm run lint` e `npm run typecheck` (raiz, na cópia) | saída 0 (gate) | saída 0 e 0 |

Contra o `main`: **base + 80** (2455 → 2535; 544 → 624; 924 → 1004). **Vermelho antes do verde:** o protótipo com a `CASE_KEY` de `73dd077` deixa **5 de 624** vermelhos (`pc-chave-explicita-comentario`, `nv-chave-explicita-comentario`, `nv-aspa-colada-no-comentario`, `nv-aspa-e-texto` e `nome-colado-no-comentario`); `pc-recuo-tabulacao` e o teste do QA5 já passam com o código de hoje (fixam comportamento certo e matam MC19 e MC18). **B-123 conferida de novo:** `shell: bash` seguido de CR, U+2028 ou U+2029 e `# c`, em `defaults.run` do `e2e-public` (`ci.yml:325`) e num passo novo do mesmo job, deixa o protótipo **624/624** nas seis formas (segue da B-123).

#### Mutantes (substitui a tabela de "Mutantes que `@dev` e `@qa` devem matar" para a iteração 2)

45 mutantes sobre o protótipo (624 testes), um por vez, trecho com contagem 1 conferida por script, arquivo isolado rodado inteiro e restaurado (SHA-256 igual no fim). Os 40 da tabela de antes, com o trecho de MC4, MC6, MC13 e MC14 reescrito para a nova expressão, e 5 novos. **44 mortos e 1 vivo (MC13).** A coluna "Morre por" traz os dois primeiros testes vermelhos (nome cortado a 60 caracteres, como na saída usada).

| # | Mutação | Vermelhos | Morre por |
|---|---|---|---|
| **MU1** | sem U+000B e U+000C | 4/624 | `REL-FIX-086 (AC3): space U+000B-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+000B-nv (burla, ci.yml) reprova` |
| **MU2** | sem U+00A0 | 10/624 | `REL-FIX-086 (AC3): space U+00A0-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+00A0-nv (burla, ci.yml) reprova` |
| **MU3** | sem U+1680 | 2/624 | `REL-FIX-086 (AC3): space U+1680-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+1680-nv (burla, ci.yml) reprova` |
| **MU4** | faixa perde U+200A | 2/624 | `REL-FIX-086 (AC3): space U+200A-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+200A-nv (burla, ci.yml) reprova` |
| **MU5** | faixa perde U+2000 | 2/624 | `REL-FIX-086 (AC3): space U+2000-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+2000-nv (burla, ci.yml) reprova` |
| **MU6** | sem U+202F | 4/624 | `REL-FIX-086 (AC3): space U+202F-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+202F-nv (burla, ci.yml) reprova` |
| **MU7** | sem U+205F | 2/624 | `REL-FIX-086 (AC3): space U+205F-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+205F-nv (burla, ci.yml) reprova` |
| **MU8** | sem U+3000 | 3/624 | `REL-FIX-086 (AC3): space U+3000-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+3000-nv (burla, ci.yml) reprova` |
| **MU9** | com U+200B | 1/624 | `REL-FIX-086 (AC4): space U+200B-no-comentario (controle, ci.` |
| **MU10** | com tabulacao | 1/624 | `REL-FIX-086 (AC4): space tabulacao-pc (controle, ci.yml) pas` |
| **MU11** | texto cru (sem <U+XXXX>) | 1/624 | `REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, ` |
| **MU12** | sem o corte em 120 (espaco) | 1/624 | `REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, ` |
| **MU13** | sem trim (espaco) | 1/624 | `REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, ` |
| **MU14** | sem Set (espaco) | 1/624 | `REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, ` |
| **MU18** | conserto repetido por problema (espaco) | 1/624 | `REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, ` |
| **MU19** | sem o conserto (espaco) | 1/624 | `REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, ` |
| **MC1** | sem persist-credentials | 10/624 | `REL-FIX-086 (AC3): case pc-MAIUSCULA-depois (burla, ci.yml) `; `REL-FIX-086 (AC3): case pc-Capitalizada-antes (burla, ci.yml` |
| **MC2** | sem node-version | 10/624 | `REL-FIX-086 (AC3): case nv-Capitalizada-depois (burla, ci.ym`; `REL-FIX-086 (AC3): case nv-MAIUSCULA-antes (burla, ci.yml) r` |
| **MC4** | sem aspas na chave | 3/624 | `REL-FIX-086 (AC3): case pc-entre-aspas (burla, ci.yml) repro`; `REL-FIX-086 (AC3): case nv-aspa-colada-no-comentario (burla,` |
| **MC5** | sem chave explicita ? | 6/624 | `REL-FIX-086 (AC3): case nv-chave-explicita (burla, ci.yml) r`; `REL-FIX-086 (AC3): case pc-chave-explicita-comentario (burla` |
| **MC6** | volta o fim da iteracao 1 (aspa, espacos e : ou fim) | 5/624 | `REL-FIX-086 (AC3): case pc-chave-explicita-comentario (burla`; `REL-FIX-086 (AC3): case nv-chave-explicita-comentario (burla` |
| **MC7** | sem ancora ^ (chave em qualquer lugar) | 1/624 | `REL-FIX-086 (AC4): case comentario-com-a-chave (controle, ci` |
| **MC9** | linha contada de 0 (caixa) | 1/624 | `REL-FIX-086 (AC6): a falha da chave em outra caixa lista arq` |
| **MC10** | sem trim (caixa) | 2/624 | `REL-FIX-086 (AC6): a falha da chave em outra caixa lista arq`; `REL-FIX-086 (AC6): a linha acusada da chave em outra caixa é` |
| **MC12** | sem o conserto (caixa) | 1/624 | `REL-FIX-086 (AC6): a falha da chave em outra caixa lista arq` |
| **MC13** | a regra aceita chave com sublinhado (NODE_VERSION) | 0/624 | **vivo** (fora da classe: ver nota) |
| **MM1** | mensagem da 079: CONTINUATION_BREAKS volta ao de antes | 1/624 | `REL-FIX-086 (AC6): a mensagem da REL-FIX-079 mostra o espaço` |
| **MQ9** | trimStart na mensagem da 079 | 1/624 | `REL-FIX-086 (AC6): a mensagem da REL-FIX-079 mostra o espaço` |
| **MQ13** | CONTINUATION_SKIP exige espaco depois de # | 1/624 | `REL-FIX-086 (AC8): comentário "\#nota" e "\#" mais recuados ` |
| **MQ13b** | CONTINUATION_SKIP: # sozinho conta | 1/624 | `REL-FIX-086 (AC8): comentário "\#nota" e "\#" mais recuados ` |
| **MQ17** | varredor da 079 so le .yml | 1/624 | `REL-FIX-086 (AC8): o varredor da REL-FIX-079 acusa a continu` |
| **MQ17b** | filtro da lista so .yml | 1/624 | `REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .y` |
| **MQ17c** | filtro da lista sem sort | 1/624 | `REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .y` |
| **MU15** | linha contada de 0 (espaco) | 3/624 | `REL-FIX-086 (AC5): space U+00A0-em-comentario (falso positiv`; `REL-FIX-086 (AC5): space U+202F-em-name (falso positivo fixa` |
| **MU16** | arquivo acusado sempre ci.yml (espaco) | 1/624 | `REL-FIX-086 (AC3): space staging-espaco (burla, staging.yml)` |
| **MS1** | scanWorkflows so ci.yml por padrao | 2/624 | `REL-FIX-086 (AC3): space staging-espaco (burla, staging.yml)`; `REL-FIX-086 (AC3): case staging-caixa (burla, staging.yml) r` |
| **MS2** | scanWorkflows sem o arquivo no problema (readFile errado) | 60/624 | `REL-FIX-086 (AC3): space U+000B-pc (burla, ci.yml) reprova`; `REL-FIX-086 (AC3): space U+000B-nv (burla, ci.yml) reprova` |
| **MC3** | sem a guarda da minuscula exata | 23/624 | `REL-FIX-086 (AC7): nenhum workflow tem persist-credentials n`; `REL-FIX-086 (AC3): case pc-MAIUSCULA-depois (burla, ci.yml) ` |
| **MC8** | compara em minusculas (toLowerCase) | 3/624 | `REL-FIX-086 (AC3): case pc-i-sem-ponto (burla, ci.yml) repro`; `REL-FIX-086 (AC3): case pc-ligadura-st (burla, ci.yml) repro` |
| **MC14** | nome so com letras ASCII | 3/624 | `REL-FIX-086 (AC3): case pc-i-sem-ponto (burla, ci.yml) repro`; `REL-FIX-086 (AC3): case pc-ligadura-st (burla, ci.yml) repro` |
| **MC15** | opcao A do @qa (: ou fim, ou espacos e #) | 3/624 | `REL-FIX-086 (AC3): case nv-aspa-colada-no-comentario (burla,`; `REL-FIX-086 (AC3): case nv-aspa-e-texto (burla, ci.yml) repr` |
| **MC16** | fim com :, # ou fim de linha | 1/624 | `REL-FIX-086 (AC3): case nv-aspa-e-texto (burla, ci.yml) repr` |
| **MC17** | # so depois de espaco ou de aspa | 2/624 | `REL-FIX-086 (AC3): case nv-aspa-e-texto (burla, ci.yml) repr`; `REL-FIX-086 (AC5): case nome-colado-no-comentario (falso pos` |
| **MC18** | corta a 120 antes de aparar (caixa; QA5) | 1/624 | `REL-FIX-086 (AC6): a linha acusada da chave em outra caixa é` |
| **MC19** | recuo da chave so com espaco (QA7) | 1/624 | `REL-FIX-086 (AC3): case pc-recuo-tabulacao (burla, ci.yml) r` |

Trechos dos mutantes que mudam (o resto é o da tabela de antes): **MC4** `(?:\?[ \t]+)?["']?([\p{L}-]+)/u` vira `(?:\?[ \t]+)?([\p{L}-]+)/u`; **MC6** (redefinido: o MC6 de antes, "sem fim de linha como fecho", deixou de existir com a terminação) `([\p{L}-]+)/u` vira `([\p{L}-]+)["']?[ \t]*(?::|$)/u` (a expressão de `73dd077`); **MC13** `([\p{L}-]+)/u` vira `([\p{L}_-]+)/u`; **MC14** `["']?([\p{L}-]+)/u` vira `["']?([A-Za-z-]+)/u`; **MC15** `([\p{L}-]+)/u` vira `([\p{L}-]+)["']?(?:[ \t]*(?::|$)|[ \t]+#)/u` (a opção A do `@qa`); **MC16** vira `([\p{L}-]+)["']?[ \t]*(?::|#|$)/u`; **MC17** vira `([\p{L}-]+)(?:["']?[ \t]*(?::|$)|(?:["']?[ \t]+|["'])#)/u`; **MC18** `key, text: text.trim().slice(0, 120) }]` vira `key, text: text.slice(0, 120).trim() }]` (o QA5); **MC19** `const CASE_KEY = /^[ \t]*` vira `const CASE_KEY = /^ *` (o QA7). O QA6 do gate ("sem aspa de fecho") deixou de existir: a nova expressão não lê a aspa de fecho.

**Nota do MC13 (deixa de ser "equivalente"):** sem a terminação, aceitar `_` no nome muda o resultado só numa linha cuja chave sem aspas tem `_` logo depois do nome (`? NODE-VERSION_x # c`): a regra acusa (falso positivo; PyYAML e libyaml leem a chave `NODE-VERSION_x`, e nenhum dos três leitores lê as duas chaves, medido) e o mutante não. Na chave entre aspas (`? 'NODE-VERSION'_x`, que o `yaml` 2.9.0 lê como duas chaves e o PyYAML recusa, medido) os dois acusam, porque o nome para na aspa (leitura da expressão; o mutante não foi rodado sobre essa forma). Então o MC13 vivo só tira um falso positivo e **não abre burla da classe**: é mutante vivo fora da classe, item 2 do "não pede iteração", e segue como a exceção nomeada no item 4 (iii) da regra de parada.

#### Cada frase do C1 novo e o que a sustenta

| Frase (C1 depois) | Sustento |
|---|---|
| reprova, em todo workflow, a chave em outra grafia que em maiúsculas dá o nome (outra caixa, U+0131, U+017F, U+FB05, U+FB06) | sem mudança; fontes `pc-MAIUSCULA-depois` a `nv-s-longo` e `staging-caixa`; MC1, MC2, MC3, MC8, MC14, MS1 |
| "com ou sem aspas, como `? chave`" | `pc-entre-aspas`, `nv-chave-explicita`, as quatro fontes novas com `?`; MC4, MC5 |
| "e com recuo de espaços ou tabulação" | fonte `pc-recuo-tabulacao` (10 espaços, TAB e a chave); MC19 |
| "A linha é lida só até o fim do nome (recuo, `? ` e aspa opcionais, letras e hífens) e o que vem depois não conta: `:`, fim de linha, comentário, `#` colado na aspa ou outro texto" | a expressão nova (sem terminação); fontes `nv-chave-explicita` (fim), `pc-`/`nv-chave-explicita-comentario` (comentário), `nv-aspa-colada-no-comentario`, `nv-aspa-e-texto`; MC6, MC15, MC16, MC17 |
| "Nas formas medidas na story o `yaml` 2.9.0 lê duas chaves (com erro de sintaxe no `#` colado na aspa e no recuo com tabulação)" | sonda do `@po` nas 15 fontes B de caixa do protótipo (texto que o teste monta: o `ci.yml` real com as linhas ao fim): `yaml` 2.9.0 com duas chaves nas 15; 1 erro em `nv-aspa-colada-no-comentario` e em `pc-recuo-tabulacao`, 0 nas outras 13 |
| "e o PyYAML 6.0.3 também, menos na aspa seguida de outro texto e no recuo com tabulação, que ele recusa" | mesma sonda: PyYAML (Python puro e libyaml) com duas chaves em 13 das 15; `ParserError` em `nv-aspa-e-texto` e `ScannerError` em `pc-recuo-tabulacao` |
| "G2 e G3 leem só a minúscula ASCII e a chave repetida compara o texto" | asserção de `guards` no laço: as 15 fontes B de caixa são aceitas pela cópia de G2 ou G3 e pela chave repetida (verde no protótipo) |
| "Qual valor o runner entrega ... NÃO foi conferido, e a regra reprova a forma de qualquer modo" | verdade: não conferido |
| "NÃO é lido: outro input (`Cache:`), grafia que em maiúsculas não dá o nome (hífen U+2010, U+0130), `- Node-Version:` em item de lista e o valor" | sem mudança; controle `hifen-U+2010`; sonda: `- Node-Version: x` sem acusação (a linha abre com `-`) |
| "Falso positivo aceito: linha que abra com uma dessas grafias seguida de texto que o YAML não lê como a chave (corpo de `run: \|`; `? NODE-VERSION#c`, em que o `#` sem espaço antes é parte do nome)" | fontes FP `corpo-de-run-Node-Version` e `nome-colado-no-comentario`; PyYAML lê `{'node-version': 'x', 'NODE-VERSION#c': 'y'}` (sonda); os três leitores sem as duas chaves na fonte |

As frases do C1 fora dessas linhas e K1 a K9, M1 e M2 não mudam e seguem com o sustento da tabela de "(a) Textos exatos". O K5 ("Limites no item (x) acima") volta a ser verdadeiro com o C1 novo. O M2 (`CASE_KEY_FIX`) não muda (o falso positivo de corpo de `run:` já saía com ele na iteração 1).

#### Regra de parada

A mesma de "(b) Regra de parada do gate", com o item 4 (ii) lido sobre a forma nova do AC2 (recuo, `? ` e aspa opcionais, letras e hífens, **seguidos de qualquer coisa**). **Esta é a última iteração do `@dev` antes de escalar:** se a revisão do `@qa` depois dela ainda pedir iteração, o `@qa` escala ao orquestrador (mescla com pendência ou devolve ao `@po`), sem iteração 3.

#### Não conferido pelo `@po` nesta iteração

Como o runner do GitHub Actions lê cada forma e que valor entrega às ações; o código do `actions/checkout` e do `actions/setup-node`; o comportamento de outras versões dos leitores; `check:predeploy`, CI do PR, E2E e CodeRabbit (CLI só no WSL do dono). Os 40 mutantes antigos foram refeitos sobre o protótipo (acima), não sobre a implementação do `@dev`, que mede de novo.

## Pendências registradas

- **B-123** (existente, baixa): passa a incluir, medido aqui, CR, U+2028 ou U+2029 antes do `#` de `shell:` (passo e `defaults.run`), que passam hoje e com esta story, e a atualização do comentário da `shellValue` (C2). Texto em "Texto proposto para o plano". Sem linha nova.
- **Iteração 2:** SEC-RF86-01 decidido (D10) e TEST-RF86-01 (QA5, QA7) incluído na iteração 2; **continua sem B-140**. O MC13 passa de "equivalente" a "vivo fora da classe" (só tira um falso positivo), registrado na subseção "Iteração 2", sem linha própria.
- **Sem B-140:** nenhuma decisão desta validação gerou pendência com linha própria. Os limites declarados (TAB, outro input em outra grafia, grafias que em maiúsculas não dão o nome, `- Node-Version:` em lista, outros YAML) seguem só no C1, sem linha, como na `REL-FIX-079`.
- **Não conferido, sem linha própria:** como o runner do GitHub Actions lê os 18 caracteres, os separadores e as chaves em outra grafia, e qual valor entrega às ações; o código do `actions/checkout` e do `actions/setup-node`. Registrado: uma execução da base com `shell: bash`, U+2028 e `# c` travou uma vez e não se reproduziu em três tentativas.

## Texto proposto para o plano

O orquestrador edita `docs/plano-conclusao-2026-12.md`; trocar o trecho da esquerda pelo da direita.

**Linha B-126** (frases corrigidas):

- "os testes de `tests/unit/guardrails` passam (908/908; 843/843 em `dbbffd5`)" → "os testes de `tests/unit/guardrails` passam (908/908; 843/843 em `dbbffd5`; 924/924 em `39552e2`, refeito pelo `@sm` e pelo `@po` na `REL-FIX-086`)".
- "medidos U+00A0, U+1680, U+2000, U+202F, U+205F e U+3000 (com U+000B e U+000C o PyYAML recusa e o `yaml` 2.9.0 lê o texto)" → "medidos os 18 nas duas chaves em `39552e2` (story `REL-FIX-086`): o `yaml` 2.9.0 lê o texto nas 36 formas, sem erro, e o PyYAML 6.0.3, em Python puro e com libyaml, lê o texto em 32 e recusa as 4 com U+000B e U+000C".
- "a `shellValue` do G5 tira o comentário do mesmo jeito (não medido)" → "a `shellValue` do G5 tira o comentário do mesmo jeito (medido na `REL-FIX-086`: `shell: bash`, U+00A0 e `# c` num passo do job em contêiner `e2e-public` passa nos testes e os leitores leem o texto inteiro; em `defaults.run` o teste da `REL-FIX-002` já reprova)".
- "só arquivos `.yml` varridos" → "varredor que lê só arquivos `.yml` (o código de hoje varre `.yml` e `.yaml`; falta o teste que derrube o mutante)".
- "e chave de input repetida sem diferença de caixa no `with:` de checkout e setup-node" → "e a chave `persist-credentials` ou `node-version` escrita em outra grafia que, em maiúsculas, dá o mesmo nome (outra caixa, ou U+0131, U+017F, U+FB05 e U+FB06 no lugar de letras ASCII), em qualquer linha (D5 do `@po` na `REL-FIX-086`)".
- "sem afrouxar os testes de hoje. Mesmo arquivo que a B-123" → "sem afrouxar os testes de hoje (quatro linhas existentes trocadas, nenhuma dentro de teste: D2 do `@po` na `REL-FIX-086`). Mesmo arquivo que a B-123".
- Antes de " Média prioridade (pelo (1):", acrescentar: " Story `REL-FIX-086` (validada pelo `@po` em 2026-12-14, GO 9/10; gate do `@qa` CONCERNS com retorno pelo SEC-RF86-01, iteração 2 decidida pelo `@po`: a chave em outra grafia é lida só até o fim do nome, o que fecha a chave explícita com comentário, o `#` colado na aspa e a aspa seguida de texto; texto medido da iteração 2: arquivo 544 → 624, pasta 924 → 1004, `npm test` 2455 → 2535; 45 mutantes, 44 mortos e 1 vivo fora da classe; CR, U+2028 e U+2029 antes do `#` do `shell:` ficam na B-123)."
- Na coluna de estimativa da linha B-126: "0,15 d (palpite, não medido)" → "0,2 d (palpite, não medido; D7 do `@po` na `REL-FIX-086`)".
- Na coluna de critério da linha B-126: "é o da base do main mais os testes novos" → "é o da base do main mais 80".

**Linha B-123** (ajuste):

- Antes de " Baixa prioridade |" da linha B-123, acrescentar: " Medido pelo `@po` na validação da `REL-FIX-086` (cópia de `8d94e53`): `shell: bash` seguido, na mesma linha, de CR, U+2028 ou U+2029 e `# c`, num passo do job `e2e-public` e em `defaults.run`, passa nos testes de hoje (544/544) e com a `REL-FIX-086` (617/617 na iteração 1; 624/624 no texto da iteração 2); o `yaml` 2.9.0 lê o valor com o separador e o comentário (com CR, com 1 erro), e o PyYAML 6.0.3 e o libyaml leem `bash`; a regra estendida deve reprovar essas formas (na `REL-FIX-079` o separador na linha da chave já entra na janela) e atualizar o comentário da `shellValue` (D4 da `REL-FIX-086`). Depois da B-126, com rebase, herdando `scanWorkflows`, `YAML_NOT_SPACE` e `SOURCES_086`."
- Na coluna de critério da linha B-123: "a continuação de `- project:` e de `shell:` reprova com mensagem" → "a continuação de `- project:` e de `shell:`, e CR, U+2028 ou U+2029 antes do `#` do `shell:`, reprovam com mensagem".

**Linha nova:** nenhuma (a B-140 não é usada por esta story).

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, TDD. **Worktree:** `wt-b126`, branch `local/b126`, a partir de `77bbd03` (story Ready). Node v22.23.5; `web/node_modules` do repositório principal por link temporário, removido antes de cada commit e no fim.

### Como o texto entrou no arquivo

Por script Python (fora da árvore), a partir dos seis blocos `ts` desta story, sem redigitar: troca 1 (`:13`), troca 2 (`:2450`), troca 3 (`:2475`), C2 (`:840`), C1 (depois de `:787`) e o bloco do fim. Antes de aplicar, o script conferiu que os blocos do C1 e do C2 são iguais aos textos K4 e K3; conferi também, por script, que cada linha de K1 a K9 está nos blocos e que `UNICODE_SPACE_FIX` e `CASE_KEY_FIX` concatenados são iguais a M1 e M2. **Nenhum desvio dos textos exatos**, nem de quebra de linha (o `lint` não pediu mudança). O arquivo resultante é byte a byte igual ao protótipo final do `@po` (`diff` vazio).

### Medições (números de saída de comando)

| Medição | Base (`77bbd03`, antes de editar) | Vermelho (T3) | Verde (`5386c81`) |
|---|---|---|---|
| `ci-workflows.test.ts` isolado | 544/544 | **558 de 617 passam, 59 falham** | **617/617** |
| pasta `web/tests/unit/guardrails/*.test.ts` | 924/924 | não rodada | **997/997** |
| `npm test` da raiz | 2455/2455, "Piso de cobertura: OK." | não rodado | **2528/2528**, 0 falha, 0 skip, 0 todo, "Piso de cobertura: OK." |
| `npm run lint` da raiz | — | — | saída 0 |
| `npm run typecheck` da raiz | — | — | saída 0 |
| `npm run check:migrations` da raiz | — | — | saída 0 ("Migration integrity PASS: 45 active file(s)") |
| `guardrails-sem-import.test.ts` | — | — | 3/3 |

**Vermelho antes do verde (T3):** o vermelho foi o bloco do fim com `unicodeSpaceProblems` e `caseKeyProblems` devolvendo `[]`, `YAML_NOT_SPACE` e `YAML_NOT_SPACE_ALL` acrescentadas, e `:13`, `:840`, `:2450` e `:2475` como estavam. Resultado: **59 vermelhos de 617** (igual ao do `@po`): 50 burlas (`AC3`: 40 de espaço, 10 de caixa), 4 falsos positivos (`AC5`), as 3 mensagens (`AC6`) e os 2 do `AC8` que dependem de código novo (Q17 e Q17b); 0 teste antigo vermelho. Ficaram verdes os 10 controles, os 2 dos 7 workflows, o da `shellValue` e o do Q13. O vermelho não foi commitado.

**AC10:** `git diff -U0 39552e2 -- web/tests/unit/guardrails/ci-workflows.test.ts`: **243 linhas `+` e 4 `-`**, as quatro da D2, com o antes exato (`:13`, `:840`, `:2450`, `:2475`). Nomes de teste (saída TAP): base 544, verde 617, 0 nome repetido, 0 nome da base ausente. 0 `skip`/`todo`/`only`.

**AC11:** imports só `node:assert/strict`, `node:fs`, `node:path`, `node:test`; 0 `console.` e 0 `writeFileSync` no arquivo.

**AC12:** `git diff --stat 39552e2` mostra só o arquivo de teste e esta story; 0 arquivo em `.github/`, `web/src`, `supabase/` e `.aiox-core/`. Varredura por Python (Cf, Zs fora do U+0020, Zl, Zp, Cc fora do LF, e CR) no arquivo de teste e nesta story: **0 e 0**.

### Mutantes (T6)

Cópia `git archive` de `5386c81` (o commit do teste) fora da árvore, `web/node_modules` por link; os 40 trechos do `@po` (conferi cada um contra a coluna "Mutação" da tabela) aplicados um por vez, com contagem 1 conferida pelo script, o arquivo rodado inteiro e restaurado (SHA-256 do arquivo da cópia igual ao do commit no fim). **39 mortos, 1 vivo equivalente (MC13)**; cada contagem é igual à da tabela.

| Mutante | Vermelhos | Mutante | Vermelhos | Mutante | Vermelhos |
|---|---|---|---|---|---|
| MU1 | 4/617 | MU16 | 1/617 | MC12 | 1/617 |
| MU2 | 10/617 | MU18 | 1/617 | **MC13** | **0/617 (vivo, equivalente)** |
| MU3 | 2/617 | MU19 | 1/617 | MC14 | 3/617 |
| MU4 | 2/617 | MC1 | 7/617 | MM1 | 1/617 |
| MU5 | 2/617 | MC2 | 6/617 | MQ9 | 1/617 |
| MU6 | 4/617 | MC3 | 17/617 | MQ13 | 1/617 |
| MU7 | 2/617 | MC4 | 1/617 | MQ13b | 1/617 |
| MU8 | 3/617 | MC5 | 1/617 | MQ17 | 1/617 |
| MU9 | 1/617 | MC6 | 1/617 (ver nota) | MQ17b | 1/617 |
| MU10 | 1/617 | MC7 | 1/617 | MQ17c | 1/617 |
| MU11 | 1/617 | MC8 | 3/617 | MS1 | 2/617 |
| MU12 | 1/617 | MC9 | 1/617 | MS2 | 54/617 |
| MU13 | 1/617 | MC10 | 1/617 | | |
| MU14 | 1/617 | | | | |
| MU15 | 3/617 | | | | |

Primeiro teste vermelho de cada um: o nome da coluna "Morre por" da tabela da story (conferido na saída). **Nota do MC6:** na primeira passada do laço dos 40, o MC6 voltou sem contagem (a saída do processo não trouxe as linhas de resumo; causa não identificada). Rodado de novo três vezes, sozinho (uma à mão e duas pelo mesmo laço): **1/617** nas três, morto por `REL-FIX-086 (AC3): case nv-chave-explicita`. Registrado como não reproduzido.

### Decisões

- `[AUTO-DECISION]` Usar os trechos de mutante do `@po` (`mut.json`) em vez de reescrevê-los → motivo: a story pede os mutantes "da tabela"; conferi cada trecho contra a descrição da tabela antes de rodar.
- `[AUTO-DECISION]` Commit só do estado verde (o vermelho foi medido, não commitado) → motivo: não deixar commit com teste vermelho na branch.

### Não conferido pelo `@dev`

As leituras de YAML (PyYAML, libyaml, `yaml` 2.9.0) e as sondas no `ci.yml` que sustentam o C1, o C2 e as tabelas (1) e (2): não refeitas, são do `@sm` e do `@po`. `npm run check:predeploy`, CI do PR, E2E, build e CodeRabbit (CLI só no WSL do dono): não rodados. Como o runner do GitHub Actions lê as formas: não conferido (como na story).

### Iteração 2 (T8 a T10)

**Base:** `local/b126` em `e2a653b` (o arquivo de teste igual ao de `73dd077`). Node v22.23.5; `web/node_modules` do repositório principal por link temporário, removido antes de cada commit e no fim.

**Como o texto entrou:** por script Python (fora da árvore) que lê os 8 blocos `text` da subseção "Texto exato, letra a letra" desta story, sem redigitar. Vermelho: fontes (3) depois de `nv-s-longo`, fonte (4) depois de `corpo-de-run-Node-Version`, teste (5) logo antes da linha do K7 (5 linhas, a última vazia). Verde: troca (2) e troca (1), cada "antes" com contagem 1 conferida pelo script. O TAB de `pc-recuo-tabulacao` ficou como o escape `\t` (dois caracteres). O arquivo resultante é byte a byte igual ao protótipo do `@po` (`diff` vazio). **Nenhum desvio dos textos exatos**, nem de quebra de linha (o `lint` não pediu mudança).

| Medição | Vermelho (T8) | Verde (T9, `b26060e`) |
|---|---|---|
| `ci-workflows.test.ts` isolado | **619 de 624 passam, 5 falham** | **624/624**, 0 `skipped`, 0 `todo` |
| pasta `web/tests/unit/guardrails/*.test.ts` | não rodada | **1004/1004** |
| `npm test` da raiz | não rodado | **2535/2535**, 0 falha, 0 `skipped`, 0 `todo`, "Piso de cobertura: OK." |
| `npm run lint` / `npm run typecheck` da raiz | — | saída 0 / saída 0 |
| `npm run check:migrations` da raiz | — | saída 0 ("Migration integrity PASS: 45 active file(s)") |

**Vermelho antes do verde (T8):** os 5 vermelhos são `pc-chave-explicita-comentario`, `nv-chave-explicita-comentario`, `nv-aspa-colada-no-comentario`, `nv-aspa-e-texto` (AC3) e `nome-colado-no-comentario` (AC5), iguais aos do `@po`; `pc-recuo-tabulacao` e o teste do QA5 passaram já no vermelho (como previsto). O vermelho não foi commitado. Os 7 workflows reais: os dois testes do AC7 verdes no verde (0 achado); `.github/` sem diff.

**AC10:** `git diff --numstat` do arquivo: contra `39552e2` **260 `+` e 4 `-`** (as quatro `-` da D2, inalteradas); contra `73dd077` **23 `+` e 6 `-`**, as 6 `-` exatamente as 5 linhas do C1 "antes" e a `CASE_KEY` de `73dd077`.

**Mutantes (T10):** cópia `git archive` de `b26060e` fora da árvore, `web/node_modules` por link; os 45 trechos de `mut.json` do `@po` (conferi os 9 reescritos ou novos, MC4, MC6, MC13 a MC19, contra os trechos desta story), um por vez, contagem 1 conferida pelo script, arquivo rodado inteiro e restaurado (SHA-256 igual ao do commit no fim). **44 mortos, 1 vivo (MC13, fora da classe, como declarado).** Cada contagem e os dois primeiros nomes vermelhos são iguais aos da tabela da iteração 2.

| Mutante | Vermelhos | Mutante | Vermelhos | Mutante | Vermelhos |
|---|---|---|---|---|---|
| MU1 | 4/624 | MC1 | 10/624 | MQ17 | 1/624 |
| MU2 | 10/624 | MC2 | 10/624 | MQ17b | 1/624 |
| MU3 | 2/624 | MC4 | 3/624 | MQ17c | 1/624 |
| MU4 | 2/624 | MC5 | 6/624 | MU15 | 3/624 |
| MU5 | 2/624 | MC6 | 5/624 | MU16 | 1/624 |
| MU6 | 4/624 | MC7 | 1/624 | MS1 | 2/624 |
| MU7 | 2/624 | MC9 | 1/624 | MS2 | 60/624 |
| MU8 | 3/624 | MC10 | 2/624 | MC3 | 23/624 |
| MU9 | 1/624 | MC12 | 1/624 | MC8 | 3/624 |
| MU10 | 1/624 | **MC13** | **0/624 (vivo, fora da classe)** | MC14 | 3/624 |
| MU11 | 1/624 | MM1 | 1/624 | MC15 | 3/624 |
| MU12 | 1/624 | MQ9 | 1/624 | MC16 | 1/624 |
| MU13 | 1/624 | MQ13 | 1/624 | MC17 | 2/624 |
| MU14 | 1/624 | MQ13b | 1/624 | MC18 | 1/624 |
| MU18 | 1/624 | MU19 | 1/624 | MC19 | 1/624 |

**Higiene:** varredura por Python (Cf, Zs fora do U+0020, Zl, Zp, CR) no arquivo de teste e nesta story: 0 e 0. `git diff --stat 39552e2` só com o arquivo de teste, esta story e o gate do `@qa`.

- `[AUTO-DECISION]` Aplicar o texto lendo os blocos da própria story por script, em vez de copiar o arquivo do protótipo → motivo: a story pede o texto "letra a letra" dela; o protótipo serviu só de conferência (`diff` vazio).
- `[AUTO-DECISION]` Usar os trechos de `mut.json` do `@po` → motivo: a tabela da iteração 2 é a referência; conferi os trechos que mudaram contra a story antes de rodar.

**Não conferido pelo `@dev` (iteração 2):** as leituras de YAML (PyYAML, libyaml, `yaml` 2.9.0) e as sondas que sustentam o C1 novo e a tabela do ataque (são do `@po`); o falso positivo nos 7 workflows por sonda de linha (só os dois testes do AC7); `check:predeploy`, CI do PR, E2E, build e CodeRabbit (CLI só no WSL do dono); como o runner do GitHub Actions lê as formas.

### File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Trocas 1 a 4 (`:13`, `:840`, `:2450`, `:2475`), parágrafo C1 no item (x) e bloco do fim (detectores, mensagens, 64 fontes, 9 testes soltos): 243 `+`, 4 `-`. **Iteração 2:** `CASE_KEY` sem terminação, C1 (5 linhas → 11), 5 fontes B, 1 FP e o teste do QA5: contra `39552e2` 260 `+`, 4 `-`; contra `73dd077` 23 `+`, 6 `-` |
| `docs/stories/REL-FIX-086.guardrails-de-workflow-reprovam-espaco-unicode-e-chave-em-outra-caixa.md` | Status InReview, tarefas T1 a T10, Dev Agent Record (com a iteração 2), Change Log |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-14, cabeça `f9b5c1b`, base `39552e2`. **Gate:** `docs/qa/gates/REL-FIX-086-guardrails-de-workflow-reprovam-espaco-unicode-e-chave-em-outra-caixa.yml`. **Decisão: CONCERNS com retorno** (iteração 2 do `@dev`, pela regra de parada desta story, item 1: frase que vai para o `main` e fica falsa).

Refeito por execução em cópias `git archive` fora da árvore (`web/node_modules` por link só nas cópias):

- **Gate local:** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2528/2528** (0 falha, 0 skipped, 0 todo) com "Piso de cobertura: OK.", `npm run check:migrations` PASS (45). Base `39552e2`: **2455/2455**. Arquivo isolado 617/617 (base 544/544); pasta 997/997 (base 924/924).
- **Diff:** só o arquivo de teste e a story; **243 `+` e 4 `-`**, as quatro da D2 com o "antes" letra a letra; 544 nomes da base presentes, 0 repetido; 0 `skip`/`todo`/`only`. Textos K1 a K9, M1, M2, nomes de teste e mensagens de asserção iguais aos da story (script).
- **Vermelho antes do verde:** detectores vazios 56/617; mais as trocas 1 a 3 desfeitas, **59/617**, todas as 54 fontes por "nenhuma linha acusada" (0 pela asserção de `guards`).
- **Mutantes:** 19 da tabela (MU1, MU2, MU11, MU16, MC3, MC5, MC6, MC7, MC8, MC13, MC14, MS1, MS2, MM1, MQ9, MQ13, MQ13b, MQ17, MQ17b) com a mesma contagem da story; MC13 vivo, equivalente. 8 próprios: 4 mortos, QA1 equivalente, QA5 e QA7 vivos (lacunas low, TEST-RF86-01), QA4 é a prova do conserto abaixo.
- **Leitores:** PyYAML 6.0.3 (Python e libyaml) e `yaml` 2.9.0 refeitos nas 36 formas (`yaml` texto em 36; PyYAML texto em 32, recusa 4), TAB, `shell:` e grafias da chave: batem com o C1, o K3 e o M2.
- **Classe da story:** 6 burlas próprias de espaço Unicode (U+3000 depois de `:`, U+000C no fim sem `#`, U+2007 no recuo, U+1680 no `shell:` por passo, U+205F em `defaults.run`, U+00A0 depois de aspa) e 5 de grafia (U+017F em chave explícita entre aspas, U+FB05, mistura com maiúsculas, U+0131 entre aspas duplas, TAB depois de `:`): todas acusadas. Varredura de 0x80 a 0x10FFFF: só U+00DF, U+0131, U+017F, U+FB05 e U+FB06 dão letras dos nomes em maiúsculas; o K de Kelvin fica fora da classe.
- **Achado SEC-RF86-01 (low, pede iteração):** a chave explícita com comentário de fim de linha (`? NODE-VERSION # c` e `: '18.0.0'` embaixo, depois de `node-version: '22.18.0'`; idem `? PERSIST-CREDENTIALS # c`) deixa 617/617 (base 544/544) e os três leitores leem duas chaves. O C1 promete reprovar a chave "como `? chave`" em todo workflow e não declara a exceção. Conserto: aceitar `[ \t]+#` depois do nome em `CASE_KEY` (medido: 0/617 vermelho) com fontes e mutante, ou declarar o limite no C1; escolha do `@po`.
- **TEST-RF86-01 (low, não pede iteração):** QA5 e QA7 vivos; pode entrar na iteração 2 ou ficar como pendência.
- **B-123:** CR, U+2028 e U+2029 antes do `#` de `shell:` (passo e `defaults.run`) passam na base (544/544) e na cabeça (617/617); o texto proposto para a linha B-123 está certo.
- **Higiene:** 0 caractere invisível literal no teste, na story e no gate; sem PII; `.github/` sem diff.
- **Não conferido:** CI do PR, rebase, E2E, `check:predeploy`, os outros 21 mutantes da tabela, o que o runner do GitHub Actions faz com as formas, CodeRabbit.

### Iteração 2 (re-gate)

**Revisor:** Quinn (`@qa`), 2026-12-14, cabeça `8619607` (teste em `b26060e`), base `39552e2`. **Decisão: CONCERNS sem retorno.** Nenhum achado pede iteração pela regra de parada; sem escalada ao orquestrador. Os dois achados low vão para o plano (linha nova B-140, texto no gate).

Refeito por execução em cópias `git archive` fora da árvore (`web/node_modules` por link só nas cópias):

- **Gate local:** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2535/2535** (0 falha, 0 skipped, 0 todo) com "Piso de cobertura: OK.", `npm run check:migrations` PASS (45). Arquivo isolado 624/624 (`73dd077` 617/617, base 544/544); pasta 1004/1004.
- **Rebase:** `git diff 39552e2 e3b035d -- web/tests/unit/guardrails/ci-workflows.test.ts .github/` vazio. Cópia de `e3b035d` com o arquivo desta cabeça: `npm test` **2539/2539** com "Piso de cobertura: OK.", `lint` e `typecheck` 0. **Total esperado no CI depois do rebase: 2539.**
- **Diff:** contra `39552e2` 260 `+` e 4 `-` (as da D2); contra `73dd077` 23 `+` e 6 `-` (as 5 do C1 "antes" e a `CASE_KEY`). Nomes: os 544 da base e os 617 de `73dd077` presentes, 0 repetido; os 7 novos são os da story. 0 `skip`/`todo`/`only`. Blocos da subseção "Texto exato, letra a letra" no arquivo, contíguos (script).
- **SEC-RF86-01 fechado:** as três formas do gate anterior e as seis do `@po` (`#` colado na aspa, simples e dupla, com e sem espaço, e com U+0131; aspa seguida de texto e de vírgula) reprovam no `REL-FIX-086 (AC7)` (601/624 cada, o resto dos vermelhos são as fontes que somam a forma ao `ci.yml` real).
- **C1 (11 linhas):** cada frase conferida; a dos leitores refeita sobre o texto que o teste monta para as 15 fontes B de caixa: `yaml` 2.9.0 com duas chaves nas 15 (1 erro só no `#` colado na aspa e no recuo com TAB); PyYAML e libyaml com duas chaves em 13 e recusa nas outras duas. `? NODE-VERSION#c`: os três leem `NODE-VERSION#c`. 0 frase desmentida.
- **Mutantes:** 17 da tabela (MC1, MC3 a MC8, MC13 a MC19, MS2, MU2, MQ13) com a mesma contagem da story; MC13 vivo, fora da classe. 7 próprios: 4 mortos (só aspa simples, `every`, sem a flag `u`, chave em maiúsculas na mensagem); **QB1** (`?` só com espaço) e **QB3** (`trimStart` em `caseKeyProblems`) vivos, sem frase falsa (TEST-RF86-02, low, B-140); QB7 é a prova do conserto da B-140 (0/624 vermelho).
- **Ataques (30 formas próprias, cada uma sozinha no `ci.yml` da cópia, mais 7 linhas de falso positivo):** todas as da forma do AC2 acusadas (TAB depois do `?`, vários espaços depois do `?`, TAB no recuo antes do `?`, U+017F e U+FB05 com texto ou espaços antes do `:`, documento extra em bloco); outras acusadas por regra antiga (tag, BOM, aspas partidas, escape, âncora, merge, `with:` em fluxo, separador dentro da janela da `REL-FIX-079`); não são burla: `- NODE-VERSION:` em lista e documento extra em fluxo.
- **SEC-RF86-02 (low, fora da classe, plano):** CR, U+0085, U+2028 ou U+2029 no meio de uma linha, fora da janela da `REL-FIX-079`, seguido de 10 espaços e da chave em outra grafia (por exemplo no fim de `cache-dependency-path:` com `NODE-VERSION: '18.0.0'`): 624/624 na cabeça e 544/544 na base nas sete formas; PyYAML e libyaml leem duas chaves sem erro, `yaml` 2.9.0 com 1 erro. O AC2 lê a linha física por LF, então a forma está fora da classe declarada; a minúscula repetida na mesma forma já reprova (`REL-FIX-039`). Proposta B-140.
- **Falso positivo:** 0 linha acusada nos 7 workflows; `- name:` e `run:` que citam `Node-Version` ou `PERSIST-CREDENTIALS` na mesma linha passam. Reprovam: corpo de `run: |` que abra com a grafia (declarado), continuação de `name:` simples (coberta pela frase do falso positivo) e `NODE-VERSION: 22` em `env:` (coberto pelo "em todo workflow"; a mensagem fala em "chave de input"; INFO-RF86-02, B-140).
- **Higiene:** 0 caractere invisível literal no teste, na story e no gate; sem PII; `.github/` sem diff.
- **Não conferido:** CI do PR, rebase de fato, E2E, `check:predeploy`, vermelho antes do verde da iteração 2, `npm test` da base nesta iteração, os 28 mutantes da tabela fora dos 17, o que o runner do GitHub Actions faz com as formas, CodeRabbit.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Story criada em Draft a partir da linha B-126 do plano e do gate da `REL-FIX-079` (SEC-RF79-01, SEC-RF79-02, TEST-RF79-01, TEST-RF79-02): 36 formas de espaço Unicode e 8 de caixa medidas em PyYAML, libyaml e `yaml` 2.9.0; protótipo descartável (612/612, 2523/2523); 39 mutantes; 9 decisões para o `@po`; 8 divergências com o plano. |
| 2026-12-14 | `@po` (Pax) | Validação: GO 9/10, Draft → Ready. Refeito por execução em cópia de `8d94e53`: base 544/544, 924/924, 2455/2455; 36 formas de espaço Unicode, `shell:` e caixa; 7 workflows (0 achado); Q09, Q13, Q13b, Q17, Q17b vivos; protótipo do `@sm` 612/612. Corrigido: libyaml lê o texto com U+205F (não o literal). Ataque ao desenho: U+0131, U+017F, U+FB05 e U+FB06 no nome da chave passavam (D5: `[\p{L}-]+` e comparação em maiúsculas); CR, U+2028 e U+2029 antes do `#` do `shell:` passam (outra classe, B-123; C1, troca 2 e C2 corrigidos). D1 a D9 decididas; D2 autoriza exatamente as quatro linhas `-`. Fontes 59 → 64, testes +68 → +73 (617, 997, 2528), 243 `+` e 4 `-`, 40 mutantes (39 mortos, MC13 equivalente), vermelho antes do verde 59/617. Seções novas: validação, decisões, textos exatos e regra de parada (máximo 2 iterações), pendências, texto para o plano (B-126 e B-123; sem B-140) |
| 2026-12-14 | `@dev` (Dex) | Implementada em TDD, Ready → InReview. Base 544/544, 924/924, 2455/2455; vermelho 59 de 617 (detectores devolvendo `[]`); verde 617/617, pasta 997/997, `npm test` da raiz 2528/2528 com "Piso de cobertura: OK."; `lint`, `typecheck` e `check:migrations` da raiz com saída 0. Texto aplicado por script a partir dos blocos da story (sem desvio dos textos exatos); `git diff -U0` 243 `+` e 4 `-` (as da D2). 40 mutantes: 39 mortos, MC13 vivo equivalente. Varredura de invisíveis: 0. Commit do teste `5386c81`. |
| 2026-12-14 | `@qa` (Quinn) | Gate CONCERNS com retorno (iteração 2 pedida pelo SEC-RF86-01: chave explícita em outra caixa com comentário de fim de linha passa e o C1 diz que reprova). Gate local refeito: 2528/2528 (base 2455), lint, typecheck e `check:migrations` 0; 243 `+` e 4 `-` da D2; vermelho 59/617; 19 mutantes da tabela e 8 próprios; linhas B-126 e B-123 propostas no gate. Status mantido em InReview. |
| 2026-12-14 | `@po` (Pax) | Iteração 2 decidida, InReview → InProgress. SEC-RF86-01 reproduzido (base 544/544, cabeça 617/617, três leitores com duas chaves). Ataque à expressão do `@qa`: deixa aberto o `#` colado na aspa (PyYAML e libyaml: duas chaves, sem erro) e a aspa seguida de texto (`yaml` 2.9.0: duas chaves, sem erro). Decisão D10: opção A com a `CASE_KEY` sem terminação (o nome é lido até o primeiro caractere que não é letra nem hífen); C1 reescrito em 5 linhas → 11; 5 fontes B, 1 FP e o teste do QA5 (TEST-RF86-01 entra, QA5 e QA7). Protótipo por script: 624/624, 1004/1004, `npm test` 2535/2535 com "Piso de cobertura: OK.", `lint` e `typecheck` 0; vermelho antes do verde 5/624; diff 260/4 contra `39552e2` e 23/6 contra `73dd077`; 45 mutantes, 44 mortos, MC13 vivo fora da classe; 0 achado nos 7 workflows. ACs 2, 3, 5, 6, 10 e 13, regra de parada 4 (ii), tarefas T8 a T10 e texto para o plano atualizados. Última iteração antes de escalar. |
| 2026-12-14 | `@dev` (Dex) | Iteração 2 em TDD, InProgress → InReview. Texto aplicado por script a partir dos blocos da subseção "Iteração 2" (sem desvio; igual ao protótipo do `@po`). Vermelho 5 de 624 (as quatro fontes B com comentário ou texto depois do nome e a FP `nome-colado-no-comentario`); verde 624/624, pasta 1004/1004, `npm test` da raiz 2535/2535 com "Piso de cobertura: OK."; `lint`, `typecheck` e `check:migrations` da raiz com saída 0. Diff do arquivo 260/4 contra `39552e2` e 23/6 contra `73dd077`. 45 mutantes: 44 mortos, MC13 vivo fora da classe. Invisíveis: 0. Commit do teste `b26060e`. |
| 2026-12-14 | `@qa` (Quinn) | Re-gate da iteração 2: CONCERNS sem retorno, sem escalada (nenhum achado pede iteração). Gate local refeito: 2535/2535 (base 2455, +80), lint, typecheck e `check:migrations` 0; 2539/2539 sobre `e3b035d` com o arquivo da cabeça (total esperado depois do rebase); diff 260/4 contra `39552e2` e 23/6 contra `73dd077`; SEC-RF86-01 fechado; C1 de 11 linhas sem frase desmentida; 17 mutantes da tabela e 7 próprios. Achados low para a nova B-140: SEC-RF86-02 (separador no meio da linha antes da chave em outra grafia, fora da classe do AC2), TEST-RF86-02 (QB1, QB3) e INFO-RF86-02. Linhas B-126, B-123 e B-140 propostas no gate. Status mantido em InReview. |
| 2026-12-14 | Orquestrador | Status: InReview → Done. PR #161 mesclado (`5d7b0cc`); CI do PR run `49301740161` (cabeça `3819efe`): um job repetido: na tentativa 1 o job "E2E Public" foi cancelado pelo limite de 20 min parado no passo "Initialize containers", sem rodar nenhum teste, e os outros 10 jobs passaram; repetido uma vez só esse job (tentativa 2): 11 jobs success e 1 skipped, 2539 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, nenhuma repetição de teste dentro dos jobs; CI do `main` run `49309520865`, tentativa 1, verde, 2539 testes, sem repetição; deployment de Production `8538138338` success. Linha B-140 criada no plano (SEC-RF86-02), a entrar no escopo da B-123. |
