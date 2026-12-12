# REL-FIX-079 — Guardrails de workflow: a continuação de valor em `persist-credentials` e `node-version` reprova, e as fontes `QK7` e `QK7dq` do detector de formas (só teste)

**Status:** Done (2026-12-12; mesclada pelo PR #150, merge `1d4348e`; gate do `@qa` CONCERNS, não bloqueante; CI do PR: run `48987772587` (`pull_request`, cabeça `6f091f5`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2438 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-12
**Base da medição:** worktree `wt-b121`, branch `local/b121`, base `dbbffd5` (`origin/main`). Node v22.23.5; `web/node_modules` do repositório principal por link. Medido por mim na base: `ci-workflows.test.ts` isolado **479/479** (arquivo de 2408 linhas); pasta `web/tests/unit/guardrails/*.test.ts` **843/843**; `npm test` da raiz do `web/` **2364/2364**, "Piso de cobertura: OK.". Com o protótipo desta story aplicado na cópia: arquivo **529/529**, pasta **893/893**, `npm test` **2414/2414**, "Piso de cobertura: OK.", `eslint` do arquivo e `tsc --noEmit -p .` do `web/` com saída 0 (479 + 50; 843 + 50; 2364 + 50).
**Medição do `@po` (prevalece; D1):** o desenho A2 do protótipo acima deixava passar 21 formas medidas (ver "Validação do `@po`"). Com o texto exato desta story depois da D1, na cópia `git archive HEAD` de `79157ae`: arquivo **543/543**, pasta **907/907**, `npm test` do `web/` **2428/2428** com "Piso de cobertura: OK.", `eslint` do arquivo e `tsc --noEmit -p .` do `web/` com saída 0; `git diff -U0` do arquivo **181 linhas `+` e 0 `-`** (479 + 64; 843 + 64; 2364 + 64). Base refeita: 479/479, 843/843, 2364/2364. **Anotação do `@po` pós-gate:** implementado e medido pelo `@dev` e pelo `@qa` em `8b6195f`/`b8469e7`: arquivo **544/544**, pasta **908/908**, `npm test` **2429/2429** (base + **65**: 64 da story e 1 teste de reforço do `@dev`), `git diff -U0` **195 `+`** e 0 `-`; escopo igual.
**Origem:** item **B-121** de `docs/plano-conclusao-2026-12.md:171`; achados **SEC-RF73-01** (média, anterior à B-95), **TEST-RF73-04** (low) e o resto do **TEST-RF73-03** (low) do gate `docs/qa/gates/REL-FIX-073-guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.yml` (iteração 2, cabeça `3c41ccc`; `issues:` TEST-RF73-03, TEST-RF73-04 e SEC-RF73-01; mutantes `QK7`, `QK7dq`, `Q1b` e `QT2` em `mutations.proprios_do_qa`); story `docs/stories/REL-FIX-073.guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.md`. Modelo de formato: `REL-FIX-074` e `REL-FIX-075`.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,15 d** (a da linha B-121; palpite, não medido; ver D7). Média prioridade (pelo SEC-RF73-01).
**Dependência:** `REL-FIX-073` (B-95), `REL-FIX-074` (B-88) e `REL-FIX-075` (B-79), todas no `main` (`dbbffd5`). Mesmo arquivo e mesmo item (x) do comentário: ver Riscos.
**Numeração:** `REL-FIX-079` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src` e sem editar workflow.** Muda um arquivo de teste: `web/tests/unit/guardrails/ci-workflows.test.ts`. Nenhum arquivo de `.github/workflows/` muda: as formas entram como **amostras de texto em memória**.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** (o guardrail lê `.github/`, `web/package.json` e `docs/`) fora da árvore, com `web/node_modules` por link; as formas foram postas no `ci.yml` **da cópia** (troca da linha 42 ou 47, ou acréscimo ao fim), o arquivo e a pasta rodados inteiros, e o valor lido por **PyYAML 6.0.3** (`yaml.safe_load`, `python3 -I`) e pelo pacote **`yaml` 2.9.0** de `web/node_modules` (`parseDocument`, `toJS()`). Os mutantes foram aplicados um por vez em cópia do arquivo de teste, trecho único com contagem 1 conferida por script. O código dos dois `actions/*` foi lido nos **SHAs fixados** do `ci.yml` (`raw.githubusercontent.com`), e a página de metadados de ação em `docs.github.com`. A cópia e as sondas ficam fora da árvore.

## Problema

### Em linguagem simples (para o dono)

Os testes de proteção do CI (`G2` e `G3`, da `REL-FIX-004`) conferem duas promessas escritas nos workflows do GitHub: que todo passo que baixa o código (`actions/checkout`) diz `persist-credentials: false` (não deixa a chave de acesso gravada no disco do servidor de CI) e que todo passo que instala o Node (`actions/setup-node`) fixa `node-version` no mesmo número do `package.json` (hoje 22.18.0). Eles leem o arquivo **como texto, uma linha de cada vez**, e só olham a linha da chave. Só que, em YAML, um valor simples pode **continuar na linha de baixo**, se ela estiver mais recuada. Então:

- `node-version: 22.18.0` com `|| <19` na linha de baixo parece, para o teste, "22.18.0", e passa; para o YAML o valor é `22.18.0 || <19`, que é um **intervalo** ("22.18.0 ou qualquer coisa abaixo de 19"). O Node do CI poderia deixar de ser o fixado. Foi medido: os dois leitores de YAML leem o intervalo e os 843 testes da pasta passam.
- `persist-credentials: false` com `c'` na linha de baixo vira, para o YAML, o texto `false c'`, que **não é** `false`. O teste passa do mesmo jeito. Numa variante (`QK7`, abaixo) um dos leitores nem enxerga a chave; como o `actions/checkout` tem o valor padrão `true` quando a chave falta, o token ficaria gravado.

**Hoje nenhum workflow tem isso** (0 em 1493 linhas, nos 7 arquivos). A story não conserta workflow: ela **faz o teste reprovar** essa forma, com mensagem que diz arquivo, linha e conserto, para que uma edição futura (por descuido ou de propósito) não passe em silêncio. O risco real é baixo (a edição precisaria passar pela revisão do PR, e há `permissions` sem escrita como defesa de fundo), mas o teste hoje afirma uma garantia que o YAML não dá.

Junto vêm duas pendências de teste do mesmo gate: duas formas que faltam para provar que o detector de formas da `REL-FIX-073` está certo (`QK7` e `QK7dq`), e um limite que fica declarado por escrito (a amarração do teste novo aos originais G2 e G3 é por texto).

### No código (conferido em `dbbffd5`)

- **G2** (`web/tests/unit/guardrails/ci-workflows.test.ts:867-881`) exige `/^ {10}persist-credentials: false(?:\s+#.*)?$/m` (`:875`) sobre `stepWith(step.text)`; **G3** (`:883-899`) lê `stepWith(step.text).match(/^ {10}node-version:(.*)$/m)?.[1]` (`:889`), tira o comentário de fim de linha e as aspas (`:891`) e compara com o piso de `engines.node` (`:896`). `stepWith` (`:786`) devolve as linhas de recuo 10 ou mais do `with:`; a linha de continuação (recuo 12) entra no texto do `with`, mas as duas expressões só olham a linha da chave. **Nada lê a linha de baixo.**
- O item (ii) do comentário (`:611-613`) diz que, nas exigências (G2, G3, G4), "uma forma não reconhecida FALHA alto". A continuação **é reconhecida como se fosse o valor inteiro**: a promessa não vale para ela.
- `dupKeyProblems` (`:1737`) e `foldedFormProblems` (`:2048`) já dividem a linha por CR, U+0085, U+2028 e U+2029 (`DUP_KEY_BREAK`, `:1723`); G2 e G3 não: uma continuação depois de CR, U+2028 ou U+2029 passa hoje (tabela abaixo).
- **`QK7` e `QK7dq`** (TEST-RF73-04): no `foldedScan` (`:1960-2042`), os ramos da aspa simples (`:2000-2018`, `begin()` em `:2001`) e da aspa dupla (`:2019-2026`, `begin()` em `:2020`) marcam o nó (`entry`) com `begin()`. Sem essa chamada (só `fresh = false`), o corpo do escalar em bloco volta a ser medido pela coluna do `:` e esconde a linha de baixo. O código acusa a forma, mas **nenhuma fonte** a exercita: `FOLDED_SOURCES` (`:2118-2178`) não tem chave compacta entre aspas depois de `? k` / `: `.
- **Resto do TEST-RF73-03:** o teste `REL-FIX-073 (D4, TEST-RF73-03)` (`:2228-2266`) prende `foldedGuardAccepts` (`:2098-2109`, a cópia de G2 e G3) aos originais por texto: as mesmas expressões, e as mesmas contagens de `assert`, `if`, `return`, `continue` e `catch` (`:2260-2265`). Acrescentar um `.replace` ao valor no G2 ou no G3 original não muda nenhuma dessas contagens.

## Estado de hoje, medido

### (1) SEC-RF73-01: a continuação muda o valor lido e os guardrails passam

Troca da linha 47 do `ci.yml` da cópia (`          node-version: '22.18.0'`, primeiro `setup-node`, job `quality`) e da linha 42 (`          persist-credentials: false`, primeiro `checkout`). **Divergência com o plano:** a linha 171 do plano escreve `node-version: 22.18.0` sem aspas; no `ci.yml` real ela tem aspas simples e **aspas fechadas seguidas de continuação são YAML inválido** (PyYAML `ParserError`, `yaml` com `BAD_INDENT`); por isso a forma da burla troca a linha inteira por uma sem aspas.

| Forma (linhas postas no lugar da linha da chave) | PyYAML 6.0.3 | `yaml` 2.9.0 | `ci-workflows.test.ts` | pasta |
|---|---|---|---|---|
| `          node-version: 22.18.0` e `            \|\| <19` (12 espaços) (N1, a forma do plano) | `node-version` = `'22.18.0 \|\| <19'` | `"22.18.0 \|\| <19"` | **479/479** | **843/843** |
| `          persist-credentials: false` e `            c'` (12 espaços) (P1, a forma do gate) | `"false c'"` | `"false c'"` | **479/479** | não rodei |
| a mesma de N1 com linha em branco no meio (N2) | `'22.18.0\n\|\| <19'` | igual | **479/479** | não rodei |
| a mesma de N1 com 11 espaços na continuação (N5) | `'22.18.0 \|\| <19'` | igual | **479/479** | não rodei |
| a mesma de N1 com CR, U+2028 ou U+2029 no lugar do LF (N8) | valor com a continuação | valor com a continuação | **479/479** (as três) | não rodei |
| a mesma de N1 com U+0085 no lugar do LF (N8-NEL) | `'22.18.0 \|\| <19'` | valor com a continuação | **462/479** (o G3 de hoje reprova: o `.` do regex pega o U+0085) | não rodei |
| `          node-version: 22.18.0` e `            a: b` (N13) | `ScannerError` | erros e valor em **mapa** (`{"22.18.0 a":"b",...}`) | **479/479** | não rodei |

Contagens "hoje": o arquivo tem **479** testes (`# tests 479`, `# pass 479`), a pasta **843** e o `npm test` **2364**; o plano ainda cita 799/799 (em `3c41ccc`) e 751/751 (em `03b4da1`), números de antes de B-88 e B-79.

**Como o `actions/checkout` e o `actions/setup-node` leem esses valores (lido nos SHAs fixados, não executado):**

- `actions/checkout@34e1148…`: `src/input-helper.ts:149-150`, `persistCredentials = (core.getInput('persist-credentials') || 'false').toUpperCase() === 'TRUE'`. Então `"false c'"` **não** liga a persistência (o `persist-credentials: false` mais continuação não é perigoso por si); a chave **ausente** recebe o padrão do `action.yml:52-54` (`default: true`), e a página de metadados de ação em `docs.github.com` diz que "the default value is used when an input parameter isn't specified in a workflow file". Por isso a forma `QK7` (abaixo), em que o PyYAML lê o checkout **sem** a chave, é a que importa para o token.
- `actions/setup-node@49933ea…`: `src/main.ts:86` lê `core.getInput('node-version')` e o passa como `versionSpec` (`:46`); `src/distributions/official_builds/official_builds.ts:272` chama `tc.findFromManifest(versionSpec, …)`. O texto `22.18.0 || <19` chega como especificação de versão; **o que o `@actions/tool-cache` resolve para ele não foi lido nem executado.**
- **Como o runner do GitHub transforma o YAML em texto de entrada (junção de linha de escalar simples, erro em YAML inválido) NÃO foi conferido.**

### (2) TEST-RF73-04: `QK7` e `QK7dq` vivos, e a fonte que os mata

Mutantes aplicados em cópia do arquivo de teste (trecho único, contagem 1):

| Mutante | Troca | Arquivo de hoje | Com as fontes `QK7-*` e `QK7dq-*` |
|---|---|---|---|
| `QK7` | `:2001`, `begin()` do ramo da aspa simples vira `fresh = false` | **479/479 (vivo)** | **2 vermelhos** de 529 (`QK7-pc`, `QK7-nv`); 2 de 543 no texto da D1 (refeito pelo `@po`) |
| `QK7dq` | `:2020`, `begin()` do ramo da aspa dupla vira `fresh = false` | **479/479 (vivo)** | **2 vermelhos** de 529 (`QK7dq-pc`, `QK7dq-nv`); 2 de 543 no texto da D1 (refeito pelo `@po`) |

A fonte (texto exato no bloco abaixo): `? k` / `: 'a': |` (ou `: "a": |`) / `b: 'web` na coluna 12 / `persist-credentials: false` na coluna 10 / `c'` na coluna 12. Com `begin()`, o corpo do bloco `|` é medido pela coluna 12 do `'a'` e a linha `b: 'web` é lida (aspa aberta, acusada); sem ele, o corpo é medido pela coluna 10 do `:`, a linha das 12 colunas é pulada, a aspa aberta fica escondida e a linha `persist-credentials: false` fica **dentro** do texto entre aspas. Lida pelos dois leitores, com a fonte acrescentada ao fim do `ci.yml` da cópia: **PyYAML: o checkout fica sem `persist-credentials`** (e, pelo `action.yml`, com o padrão `true`); **`yaml` 2.9.0: `"false c'"`**; nenhum dos dois lê o literal `false`. `node-version`: PyYAML sem a chave (`None`), `yaml` 2.9.0 `"22.18.0 c'"`. G2/G3 (cópia) e chave repetida aceitam as quatro fontes hoje.

### (3) Resto do TEST-RF73-03: `.replace` no G2 e no G3 originais deixa o arquivo verde

| Mutante | Troca | Resultado |
|---|---|---|
| `QT2` | `:873`, `stepWith(step.text)` do G2 vira `stepWith(step.text).replace(': true', ': false')` | **479/479 (vivo)**: o G2 passa a aceitar `persist-credentials: true` |
| `Q1b` | `:891`, o `const version = …` do G3 ganha `.replace('18.0.0', floor)` no fim | **479/479 (vivo)**: o G3 passa a aceitar `18.0.0` |

### Levantamento nos workflows reais (regra candidata da linha B-121)

`.github/workflows/*.yml`: **7 arquivos**, **1493 linhas** (`backup-restore-test.yml`, `backup-supabase.yml`, `ci.yml`, `deploy-edge-function.yml`, `schema-drift.yml`, `staging.yml`, `supabase-keep-alive.yml`); nenhum tem CR, U+0085, U+2028, U+2029 nem U+FEFF (varredura por caractere). Linhas cuja chave é `persist-credentials:` ou `node-version:`: **26** (**15** `persist-credentials: false`, uma por `actions/checkout`; **11** `node-version: '22.18.0'`, uma por `actions/setup-node`; sem nenhuma outra linha com essas palavras fora delas). Para cada uma, a primeira linha de baixo que não é em branco nem comentário é uma chave irmã (recuo 10), o `- name:` do passo seguinte (recuo 6) ou o fim do bloco.

| Regra | Linhas reprovadas nos 7 workflows |
|---|---|
| **A2** (recomendada): primeira linha depois da chave que não seja em branco nem comentário de linha inteira, com recuo maior que o da chave | **0** |
| A1 (leitura literal da linha B-121): só a linha seguinte, sem pular nada, divisão só por LF | **0** |
| A3 (estilo da `REL-FIX-030`): a primeira linha não em branco tem de ser chave de mapa ou item | **0** |

Esperado 0; medido 0 nas três.

## Desenho: alternativas, prós e contras, recomendação

A regra reprova a **forma**, não lê o valor (decisão das `REL-FIX-025` a `075`). Alternativas medidas sobre as **27 fontes de burla** e as **15 de controle** abaixo (cada uma aplicada às duas chaves):

| Alternativa | Prós | Contras (medidos) |
|---|---|---|
| **A1** literal da linha B-121: a linha seguinte tem recuo maior, LF só | a mais curta | **perde 14 das 27 burlas**: linha em branco no meio (4), comentário no meio (2), CR, U+2028, U+2029 e U+0085 (8) |
| **A2** (recomendada): pula linhas em branco e comentários de linha inteira, olha a primeira que sobra; recuo maior que o da chave reprova; divide por CR, U+0085, U+2028 e U+2029 como o `dupKeyProblems` | 0 burla conhecida, 0 falso positivo nos 7 workflows e nos 15 controles; 12 linhas de código; falha fechado inclusive em YAML inválido (comentário no meio, chave `a: b`) | falso positivo conhecido: corpo de `run: |` que comece pela chave seguida de linha mais recuada (fixado como fonte); só vale para as duas chaves |
| **A3** estilo `REL-FIX-030` (`USES_NEXT`): a primeira linha não em branco tem de ser `chave:` ou item | reaproveita uma regra existente | **perde 2** (a continuação `a: b` é "chave": o `yaml` 2.9.0 a lê como mapa) e **dá 4 falsos positivos** (comentário depois da chave) |
| A4 ler o valor com um parser de YAML | exato | **proibido na pasta**: `guardrails-sem-import.test.ts:14` só aceita `node:*` e `typescript`; o pacote `yaml` fica para as sondas |
| A5 restringir à chave lida por G2/G3 (`with:` de `checkout` e de `setup-node`, recuo 10) | menos falso positivo teórico | depende de reconhecer o passo (a mesma fragilidade que G2/G3 têm); hoje as duas dão as mesmas 26 linhas |

**Recomendação: A2**, por nome de chave em qualquer recuo, sem pular corpo de bloco (nenhuma linha é pulada, como na `REL-FIX-025` e na `075`), e sem ler o valor.

**D1 do `@po` (prevalece sobre a recomendação acima): A2 sem dividir a linha física e com separador reprovando.** Dividir a linha por CR, U+0085, U+2028 e U+2029, como o `dupKeyProblems`, supõe que os leitores concordam onde a linha quebra; eles não concordam: o PyYAML 6.0.3 quebra nos quatro e o `yaml` 2.9.0 deixa U+2028, U+2029, U+0085 e o CR sozinho dentro do escalar. Medido: 21 formas em que o `yaml` 2.9.0 lê um valor diferente do literal e o arquivo com o protótipo A2 fica **529/529** (por exemplo `persist-credentials: false`, CR e `c'` na mesma linha física, lido como `"false\rc'"`; `node-version: 22.18.0` e, na linha de baixo, 12 espaços, U+2028 e `x`, lido como `22.18.0`, espaço, U+2028 e `x`; a chave seguida de CR e de um comentário, lida como `"22.18.0\r"`). Regra da D1: a janela vai da linha da chave até a primeira linha seguinte que não seja em branco nem comentário de linha inteira, inclusive; a primeira linha da janela com um dos quatro separadores é acusada em qualquer recuo; sem separador, vale a A2 (recuo maior que o da chave). Custo: CR no fim da linha da chave (CRLF) também reprova (falso positivo fixado `CRLF-na-chave`; um workflow inteiro em CRLF já reprova hoje em 202 dos 479 testes do arquivo, medido com o `ci.yml` da cópia em CRLF).

**Para o (3) (`.replace` no G2 e no G3 originais):**

| Alternativa | Prós | Contras |
|---|---|---|
| **3a** declarar o limite no item (x) do comentário (recomendada) | só linhas de comentário, nenhum teste antigo muda; o `.replace` exige editar o próprio guardrail, que a revisão do PR vê | o limite continua (declarado, não fechado) |
| 3b transformar G2 e G3 em funções chamadas pelos dois lados (o conserto do gate) | fecha a classe: a cópia some | **edita testes antigos** (G2, G3 e o teste `D4, TEST-RF73-03`, cujas contagens e textos dependem do corpo atual); o gate pediu "sem afrouxar" e a linha B-121 não pede refatoração; vira story própria |
| 3c fixar o corpo de G2, G3 e `stepsUsing` por soma de verificação em teste novo | mata `Q1b` e `QT2` sem editar teste antigo | **não prototipado**; qualquer ajuste legítimo (até de comentário) no corpo exige atualizar a soma; mais atrito que valor |

**Recomendação: 3a.** Quem acrescenta um `.replace` ao G2 está editando o guardrail; a defesa é a revisão, como em todo teste.

## Fontes novas e testes novos (texto exato)

Blocos **no fim do arquivo** (depois do último teste da `REL-FIX-075`, `:2408`), exceto as quatro linhas de `QK7`, que entram em `FOLDED_SOURCES` (`:2118-2178`), logo depois de `W3b-nv` (`:2155`), para usar o laço, a D4 e as asserções que já existem. Nenhum caractere invisível literal: U+0085, U+2028 e U+2029 vão como escape `\u{…}` do TypeScript (a forma `\uXXXX` de quatro dígitos virou caractere literal ao colar, duas vezes, ao escrever esta story; a varredura do AC12 é obrigatória). Texto da D1 do `@po` (prevalece sobre o protótipo do `@sm`), medido na cópia: arquivo **543/543**. O `@dev` copia o texto e ajusta só o que o `lint` pedir.

**QK7 e QK7dq (TEST-RF73-04), quatro linhas em `FOLDED_SOURCES` depois de `W3b-nv`:**

```ts
  { id: 'QK7-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          ? k', "          : 'a': |", "            b: 'web", DUP_PC, "            c'"], must: [5] },
  { id: 'QK7dq-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          ? k', '          : "a": |', "            b: 'web", DUP_PC, "            c'"], must: [5] },
  { id: 'QK7-nv', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, '          ? k', "          : 'a': |", "            b: 'web", FOLDED_NV, "            c'"], must: [5] },
  { id: 'QK7dq-nv', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, '          ? k', '          : "a": |', "            b: 'web", FOLDED_NV, "            c'"], must: [5] },
```

**Detector, fontes e testes da continuação (bloco único no fim do arquivo):**

```ts
// REL-FIX-079 (B-121; SEC-RF73-01 do gate da REL-FIX-073): G2 (`persist-credentials`) e G3 (`node-version`) leem só a
// linha da chave. Uma linha de baixo mais recuada que a chave, com ou sem linha em branco ou comentário no meio, junta-se
// ao valor: `node-version: 22.18.0` e `|| <19` na linha seguinte é lido pelo PyYAML 6.0.3 e pelo `yaml` 2.9.0 como o
// intervalo "22.18.0 || <19", e `persist-credentials: false` com `c'` embaixo vira "false c'" ou some; os guardrails
// de hoje aceitam as duas. Detector por acréscimo que REPROVA a continuação, sem ler o valor e sem dividir a linha física
// (por LF): janela = a linha cuja chave é `persist-credentials:` ou `node-version:` (qualquer recuo) e as seguintes até a
// primeira que não seja em branco nem comentário de linha inteira, inclusive. Acusada: a primeira linha da janela com CR,
// U+0085, U+2028 ou U+2029 (um leitor quebra a linha nelas e o outro não; decisão D1 do @po); sem elas, a última da
// janela, se o recuo dela for MAIOR que o da chave. Limites no item (x) acima.
type ContinuationProblem = { file: string, line: number, key: string, text: string }

const CONTINUATION_KEY = /^(persist-credentials|node-version):/
const CONTINUATION_SKIP = /^[ \t]*(?:#.*)?$/
const CONTINUATION_BREAKS = new RegExp(DUP_KEY_BREAK.source, 'g')
const continuationIndent = (text: string) => /^ */.exec(text)?.[0].length ?? 0

function continuationProblems(file: string, source: string): ContinuationProblem[] {
  const lines = source.split('\n')
  return lines.flatMap((text, index) => {
    const key = CONTINUATION_KEY.exec(text.slice(continuationIndent(text)))?.[1]
    if (key === undefined) return []
    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
    const broken = lines.slice(index, end < 0 ? lines.length : end + 1).findIndex((line) => DUP_KEY_BREAK.test(line))
    if (broken < 0 && (end < 0 || continuationIndent(lines[end]) <= continuationIndent(text))) return []
    const at = broken < 0 ? end : index + broken
    const shown = lines[at].replace(CONTINUATION_BREAKS, (char) => `<U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}>`)
    return [{ file, line: at + 1, key, text: shown.trim().slice(0, 120) }]
  })
}

const CONTINUATION_FIX = 'continuação de valor em chave que um guardrail de texto lê só na linha da chave (REL-FIX-079, B-121): '
  + 'G2 lê "persist-credentials: false" e G3 lê "node-version"; uma linha de baixo mais recuada junta-se ao valor '
  + '("node-version: 22.18.0" mais "|| <19" é lido pelo YAML como o intervalo "22.18.0 || <19"), e CR, U+0085, U+2028 '
  + 'ou U+2029 na linha da chave ou antes da linha seguinte quebram a linha para um leitor de YAML e não para outro. '
  + 'Conserto: apague a linha de continuação (ou o caractere, mostrado como <U+XXXX>) e deixe o valor inteiro na linha da chave; '
  + 'linha em branco e comentário entre a chave e a próxima chave não reprovam. '
  + 'Para uma continuação de propósito, abra uma story que crie a exceção.'

const workflowContinuationProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => continuationProblems(file, readFile(file)))

function assertNoContinuations(problems: ContinuationProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (continuação de "${problem.key}")`).join('\n')}\n${CONTINUATION_FIX}`,
  )
}

test('REL-FIX-079 (AC4): nenhuma chave persist-credentials nem node-version dos workflows tem linha de continuação', () => {
  assertNoContinuations(workflowContinuationProblems(readWorkflow))
})

type ContinuationSource = { id: string, group: 'B' | 'C' | 'FP', file: string, lines: string[], guards: FoldedGuard[] }
const CONT_KEYS = {
  pc: { head: FOLDED_CO, key: DUP_PC, tail: "c'", guard: 'G2' },
  nv: { head: FOLDED_NODE, key: FOLDED_NV, tail: '|| <19', guard: 'G3' },
} as const
const CONT_PAD = '            '
const CONT_VARIANTS: Array<[id: string, build: (key: string, tail: string) => string[], guarded: boolean]> = [
  ['simples', (key, tail) => [key, `${CONT_PAD}${tail}`], true],
  ['branco', (key, tail) => [key, '', `${CONT_PAD}${tail}`], true],
  ['branco-com-espaco', (key, tail) => [key, '        ', `${CONT_PAD}${tail}`], true],
  ['recuo-mais-um', (key, tail) => [key, `           ${tail}`], true],
  ['comentario-no-meio', (key, tail) => [key, `${CONT_PAD}# nota`, `${CONT_PAD}${tail}`], true],
  ['comentario-de-fim', (key, tail) => [`${key} # nota`, `${CONT_PAD}${tail}`], true],
  ['tabulacao', (key, tail) => [key, `${CONT_PAD}\t${tail}`], true],
  ['hifen', (key) => [key, `${CONT_PAD}- x`], true],
  ['chave-valor', (key) => [key, `${CONT_PAD}a: b`], true],
  ['CR', (key, tail) => [`${key}\r${CONT_PAD}${tail}`], true],
  ['U+2028', (key, tail) => [`${key}\u{2028}${CONT_PAD}${tail}`], true],
  ['U+2029', (key, tail) => [`${key}\u{2029}${CONT_PAD}${tail}`], true],
  ['U+0085', (key, tail) => [`${key}\u{0085}${CONT_PAD}${tail}`], false],
  // D1 do @po: o separador na linha da chave ou numa linha da janela reprova em qualquer recuo.
  ['CR-recuo-0', (key, tail) => [`${key}\r${tail}`], true],
  ['U+2028-recuo-0', (key, tail) => [`${key}\u{2028}${tail}`], true],
  ['CR-comentario', (key) => [`${key}\r${CONT_PAD}# nota`], true],
  ['U+2028-na-linha-de-baixo', (key, tail) => [key, `${CONT_PAD}\u{2028}${tail}`], true],
  ['U+2028-abre-a-linha', (key, tail) => [key, `\u{2028}${CONT_PAD}${tail}`], true],
  ['U+2029-linha-em-branco', (key) => [key, `${CONT_PAD}\u{2029}`, '          fetch-depth: 0'], true],
]
const CONT_CONTROLS: Array<[id: string, build: (key: string) => string[]]> = [
  ['comentario-recuado-e-irma', (key) => [key, `${CONT_PAD}# nota`, '          fetch-depth: 0']],
  ['branco-e-irma', (key) => [key, '', '          fetch-depth: 0']],
  ['proximo-passo', (key) => [key, '', '      - name: Depois', '        run: echo ok']],
  ['fim-do-arquivo', (key) => [key]],
  ['comentario-de-fim-e-irma', (key) => [`${key} # nota`, '          fetch-depth: 0']],
  ['comentario-na-coluna-0', (key) => [key, '# nota', '          fetch-depth: 0']],
]
const CONT_SOURCES: ContinuationSource[] = [
  ...Object.entries(CONT_KEYS).flatMap(([name, { head, key, tail, guard }]) => [
    ...CONT_VARIANTS.map(([variant, build, guarded]): ContinuationSource => ({
      id: `${variant}-${name}`, group: 'B', file: 'ci.yml', lines: [...head, ...build(key, tail)], guards: guarded ? [guard, 'DUP'] : [],
    })),
    ...CONT_CONTROLS.map(([variant, build]): ContinuationSource => ({
      id: `${variant}-${name}`, group: 'C', file: 'ci.yml', lines: [...head, ...build(key)], guards: [],
    })),
  ]),
  { id: 'chave-parecida', group: 'C', file: 'ci.yml', lines: [...FOLDED_NODE, '          node-version-file: .nvmrc', `${CONT_PAD}x`, '          persist-credentials-extra: a', `${CONT_PAD}x`], guards: [] },
  { id: 'chave-em-comentario', group: 'C', file: 'ci.yml', lines: [...FOLDED_NODE, '          # node-version: 22.18.0', `${CONT_PAD}x`], guards: [] },
  { id: 'valor-entre-aspas', group: 'C', file: 'ci.yml', lines: [...DUP_NODE, "          cache: 'npm'"], guards: [] },
  { id: 'staging', group: 'B', file: 'staging.yml', lines: [...FOLDED_CO, DUP_PC, `${CONT_PAD}x`], guards: ['G2', 'DUP'] },
  { id: 'corpo-de-run-nv', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        run: |', '          node-version: x', `${CONT_PAD}y`], guards: [] },
  { id: 'corpo-de-run-pc', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        run: |', '          persist-credentials: x', `${CONT_PAD}y`], guards: [] },
  { id: 'lista-em-bloco', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        env:', '          node-version:', `${CONT_PAD}- x`, '        run: echo ok'], guards: [] },
  { id: 'CRLF-na-chave', group: 'FP', file: 'ci.yml', lines: [...FOLDED_NODE, `${FOLDED_NV}\r`], guards: [] },
]

const continuationSourceText = ({ file, lines }: ContinuationSource) => withWorkflowSource(file, lines)

for (const source of CONT_SOURCES) {
  const { id, group, file, lines, guards } = source
  test(`REL-FIX-079 (${group === 'C' ? 'AC4' : group === 'FP' ? 'AC5' : 'AC2'}): ${id} (${group === 'C' ? 'controle' : group === 'FP' ? 'falso positivo fixado' : 'burla'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const read = continuationSourceText(source)
    const problems = workflowContinuationProblems(read)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const text = read(file)
    for (const guard of guards) assert.ok(foldedGuardAccepts(guard, text), `${id}: ${guard} de hoje já reprova a amostra (a burla tem de enganar o guardrail de hoje)`)
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length}): ${problem.text}`)
    }
  })
}

test('REL-FIX-079 (AC3): a falha lista arquivo, linha, texto aparado, a chave e o conserto, uma linha por problema, na ordem', () => {
  const long = `${CONT_PAD}${'y'.repeat(130)}`
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, DUP_PC, `${CONT_PAD}c'`, ...FOLDED_NODE, FOLDED_NV, long, ...FOLDED_CO, `${DUP_PC}\u{2028}c'`, `${CONT_PAD}d`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoContinuations(workflowContinuationProblems(read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 5}: c' (continuação de "persist-credentials")\n`
      const second = `.github/workflows/ci.yml:${start + 10}: ${'y'.repeat(120)} (continuação de "node-version")\n`
      const third = `.github/workflows/ci.yml:${start + 14}: persist-credentials: false<U+2028>c' (continuação de "persist-credentials")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.includes(third), `mensagem sem a terceira linha (separador mostrado como <U+2028>): ${message}`)
      assert.ok(!DUP_KEY_BREAK.test(message), `mensagem com separador de linha cru: ${message}`)
      assert.ok(!message.includes('y'.repeat(121)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf(third), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(third) < message.indexOf('Conserto: apague'), `conserto antes das linhas: ${message}`)
      assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
      assert.equal(message.split('Conserto: apague').length, 2, `conserto repetido: ${message}`)
      return true
    },
  )
})
```

### Fontes de burla (grupo B), texto exato e "hoje" medido

Cada variante vale para as **duas** chaves. Linha da chave: `pc` = 10 espaços e `persist-credentials: false`; `nv` = 10 espaços e `node-version: 22.18.0` (sem aspas). Continuação (`CONT_PAD`) = **12 espaços**; texto `tail`: `pc` = `c'`, `nv` = `|| <19`. Cada fonte vem depois de `FOLDED_CO` (`pc`) ou `FOLDED_NODE` (`nv`), os três primeiros passos de `DUP_CO`/`DUP_NODE`, e é acrescentada ao fim do `ci.yml` em memória. **Hoje:** os seis detectores de texto (`usesProblems`, `escapeKeyProblems`, `yamlRefProblems`, `dupKeyProblems`, `foldedFormProblems`, `tagProblems`) devolvem 0 e a cópia de G2/G3 (`foldedGuardAccepts`) aceita, em todas as 38 fontes `pc` e `nv` (as 12 das variantes da D1 refeitas pelo `@po`: cada uma acrescentada ao fim do `ci.yml` da cópia deixa o arquivo de hoje **479/479**), **exceto** `U+0085-pc` (G2 reprova hoje) e `U+0085-nv` (G3 reprova hoje); por isso essas duas ficam sem `guards` (como `CRLF` e `CR-COMENT` da `REL-FIX-073`). A regra reprova a linha de continuação em **todas**.

| Variante | Linhas depois da chave | Valor lido: `nv` (PyYAML / `yaml`) | Valor lido: `pc` (PyYAML / `yaml`) |
|---|---|---|---|
| `simples` | `tail` com 12 espaços | `22.18.0 \|\| <19` / igual | `false c'` / igual |
| `branco` | linha vazia e `tail` com 12 espaços | `22.18.0\n\|\| <19` / igual | `false\nc'` / igual |
| `branco-com-espaco` | linha de 8 espaços e `tail` com 12 espaços | igual a `branco` | igual a `branco` |
| `recuo-mais-um` | `tail` com **11** espaços | igual a `simples` | igual a `simples` |
| `comentario-no-meio` | `# nota` com 12 espaços e `tail` com 12 espaços | `ScannerError` / erros e valor `22.18.0` | `ParserError` / erros e valor `false` |
| `comentario-de-fim` | `<chave> # nota` e `tail` com 12 espaços | `ScannerError` / erros e valor `22.18.0` | `ParserError` / erros e valor `false` |
| `tabulacao` | 12 espaços, TAB e `tail` | `ScannerError` / `22.18.0 \|\| <19` | `ScannerError` / `false c'` |
| `hifen` | `- x` com 12 espaços | `22.18.0 - x` / igual | `false - x` / igual |
| `chave-valor` | `a: b` com 12 espaços | `ScannerError` / mapa `{"22.18.0 a":"b"}` | `ScannerError` / mapa `{"false a":"b"}` |
| `CR` | `<chave>`, CR, 12 espaços e `tail` **na mesma linha física** | continuação lida | continuação lida |
| `U+2028` | idem com U+2028 | continuação lida (U+2028 no valor) | idem |
| `U+2029` | idem com U+2029 | continuação lida | idem |
| `U+0085` | idem com U+0085 | continuação lida | idem |
| `CR-recuo-0` (D1) | `<chave>`, CR e `tail` sem recuo, na mesma linha física | `ScannerError` / `"22.18.0\r\|\| <19"` | `ScannerError` / `"false\rc'"` |
| `U+2028-recuo-0` (D1) | idem com U+2028 | `ScannerError` / `22.18.0`, U+2028 e `\|\| <19` | `ScannerError` / `false`, U+2028 e `c'` |
| `CR-comentario` (D1) | `<chave>`, CR, 12 espaços e `# nota` na mesma linha física | `22.18.0` / `"22.18.0\r"` | `False` / `"false\r"` |
| `U+2028-na-linha-de-baixo` (D1) | `<chave>`; na linha de baixo, 12 espaços, U+2028 e `tail` | `ScannerError` / `22.18.0`, espaço, U+2028 e `\|\| <19` | `ScannerError` / `false`, espaço, U+2028 e `c'` |
| `U+2028-abre-a-linha` (D1) | `<chave>`; na linha de baixo, U+2028, 12 espaços e `tail` | `22.18.0`, U+2028 e `\|\| <19` / erro (`MISSING_CHAR`) e `22.18.0` | `false`, U+2028 e `c'` / erro e `false` |
| `U+2029-linha-em-branco` (D1) | `<chave>`; linha de 12 espaços e U+2029; `          fetch-depth: 0` | `22.18.0` / `22.18.0`, espaço e U+2029 | `False` / `false`, espaço e U+2029 |

Mais `staging` (grupo B, arquivo `staging.yml`): `FOLDED_CO`, `DUP_PC` e `x` com 12 espaços (prova que a varredura cobre os 7 arquivos e que `file` do problema é o da fonte). Total de burlas: 19 × 2 + 1 = **39**, mais as 4 de `QK7` (grupo B de `FOLDED_SOURCES`).

### Controles (grupo C) e falsos positivos fixados (grupo FP)

Controles por chave (`pc` e `nv`, 6 × 2 = 12), todos com a regra devolvendo `[]`:

| Controle | Linhas depois da chave |
|---|---|
| `comentario-recuado-e-irma` | `# nota` com 12 espaços e `          fetch-depth: 0` |
| `branco-e-irma` | linha vazia e `          fetch-depth: 0` |
| `proximo-passo` | linha vazia, `      - name: Depois`, `        run: echo ok` |
| `fim-do-arquivo` | nenhuma (a chave é a última linha) |
| `comentario-de-fim-e-irma` | `<chave> # nota` e `          fetch-depth: 0` |
| `comentario-na-coluna-0` | `# nota` na coluna 0 e `          fetch-depth: 0` |

Controles únicos: `chave-parecida` (`          node-version-file: .nvmrc` e `x` com 12 espaços; depois `          persist-credentials-extra: a` e `x` com 12 espaços: o nome tem de acabar nos dois-pontos), `chave-em-comentario` (`          # node-version: 22.18.0` e `x` com 12 espaços) e `valor-entre-aspas` (`          node-version: '22.18.0'` e `          cache: 'npm'`, a forma real). Falsos positivos fixados (a regra é de texto; grupo FP, todos reprovam): `corpo-de-run-nv` (`        run: |`, `          node-version: x`, `y` com 12 espaços), `corpo-de-run-pc` (idem com `persist-credentials: x`), `lista-em-bloco` (D2 do `@po`: `        env:`, `          node-version:` e `- x` com 12 espaços: a chave com valor em bloco aninhado, a forma de uma matriz `node-version:` em lista; conserto: a lista em fluxo na mesma linha, `node-version: [x]`) e `CRLF-na-chave` (D1 do `@po`: `FOLDED_NODE` e a linha da chave terminada em CR; os dois leitores leem `22.18.0`). Nenhum aparece em workflow de hoje.

Nos 15 controles, A1 e A2 dão 0 achado; A3 dá 4 falsos positivos (`comentario-recuado-e-irma-*` e `comentario-na-coluna-0-*`).

## Texto novo do item (x) do comentário (só linhas `+`)

Texto da D1 do `@po`. Acrescentar logo depois da linha `//     forma de qualquer modo, então não depende da resposta.` (`:764`), antes da linha em branco que abre `workflowJobs`; nenhuma linha existente muda:

```ts
//     REL-FIX-079 (B-121; SEC-RF73-01 do gate da REL-FIX-073): o teste REL-FIX-079 (AC4) (`continuationProblems`)
//     reprova, em todo `.github/workflows/*.yml` e `.yaml`, a continuação de `persist-credentials:` e de
//     `node-version:` (qualquer recuo). G2 e G3 leem só a linha da chave e a de baixo junta-se ao valor
//     (`node-version: 22.18.0` e `|| <19` embaixo é lido como o intervalo "22.18.0 || <19"). A linha física (por LF)
//     não é dividida: a janela vai da linha da chave até a primeira linha seguinte que não seja em branco nem
//     comentário de linha inteira, inclusive; reprova a primeira linha da janela com CR, U+0085, U+2028 ou U+2029
//     (o PyYAML 6.0.3 quebra a linha nelas e o `yaml` 2.9.0 não: dividir como em `dupKeyProblems` deixava passar
//     `false` seguido de CR e `c'`, lido pelo `yaml` 2.9.0 como "false\rc'") e, sem elas, a última linha da janela
//     se o recuo dela for MAIOR que o da chave. NÃO é lido: o valor; outras chaves que os guardrails leem só na
//     linha (`shell:` do G5 e do `defaults.run`, `- project:` do G4; pendência B-123); linha cujo recuo começa por
//     tabulação, U+00A0, U+3000, U+000B ou U+000C, com o resto mais recuado (YAML inválido no PyYAML; o `yaml`
//     2.9.0 acusa erro e mantém o valor da linha da chave). Falsos positivos aceitos (falha alto; conserto:
//     reescrever): linha de corpo de `run: |` que comece pela chave e seja seguida de linha mais recuada; a chave
//     com valor em bloco aninhado (`node-version:` e `- x` embaixo); CR no fim da linha da chave (arquivo CRLF,
//     que os guardrails de hoje já reprovam). Como o `actions/checkout` e o `actions/setup-node` leem o valor só
//     foi lido o código dos SHAs fixados; como o runner monta o texto do YAML NÃO foi conferido, e a regra reprova
//     a forma de qualquer modo.
//     Limite do TEST-RF73-03 (declarado na REL-FIX-079): a cópia de G2 e G3 em `foldedGuardAccepts` é presa aos
//     originais por texto (teste REL-FIX-073 (D4, TEST-RF73-03)); acrescentar ao valor, no G2 ou no G3 original,
//     uma chamada que mude o que ele aceita (`.replace('18.0.0', floor)`, `.replace(': true', ': false')`) mantém
//     as expressões e as contagens e deixa o arquivo verde. Fechar isso é fazer G2 e G3 chamarem funções que a
//     cópia também chama, o que edita testes antigos e fica fora da REL-FIX-079; quem mexe no G2 ou no G3 é visto
//     na revisão do PR.
```

## Mutantes que `@dev` e `@qa` devem matar

Medido pelo `@po` na cópia com o texto da D1 (543 testes; cada mutante em trecho único com contagem 1 conferida por script; arquivo rodado inteiro e restaurado depois de cada um). Todos têm 0 vermelho no código real. Substitui a tabela do protótipo do `@sm` (M1 a M20 sobre o A2; os números dele eram de 529).

| # | Mutação (trecho do bloco da D1) | Vermelhos | Morre por |
|---|---|---|---|
| **QK7** | `foldedScan`, ramo da aspa simples: `begin()` vira `fresh = false` (`:2001` na base) | 2/543 | `QK7-pc`, `QK7-nv` |
| **QK7dq** | idem no ramo da aspa dupla (`:2020` na base) | 2/543 | `QK7dq-pc`, `QK7dq-nv` |
| **M1** | `CONTINUATION_SKIP` vira `/^[ \t]*$/` (comentário de linha inteira não é pulado) | 2/543 | `comentario-recuado-e-irma-pc`, `-nv` |
| **M2** | comentário entre a chave e a linha desfaz a continuação (acréscimo de `\|\| lines.slice(index + 1, end).some((line) => line.trim().startsWith('#'))` à condição) | 2/543 | `comentario-no-meio-pc`, `-nv` |
| **M3** | só a linha seguinte (`const end = index + 1 < lines.length ? index + 1 : -1`) | 6/543 | `branco-*`, `branco-com-espaco-*`, `comentario-recuado-e-irma-*` |
| **M4** | `<=` vira `<` na comparação de recuo | 59/543 | o teste dos 7 workflows (AC4), as fontes e os controles |
| **M5** | `<= continuationIndent(text) + 1` | 2/543 | `recuo-mais-um-pc`, `-nv` |
| **M6** | separador ignorado (`.findIndex(() => false)` no lugar de `DUP_KEY_BREAK.test`) | 18/543 | `CR-*`, `U+2028-*`, `U+2029-*`, `U+0085-*`, `CR-recuo-0-*`, `U+2028-recuo-0-*`, `CR-comentario-*`, `U+2028-abre-a-linha-*`, `CRLF-na-chave` e AC3 |
| **M6b** | separador só na linha da chave (`lines.slice(index, index + 1)`) | 2/543 | `U+2028-abre-a-linha-pc`, `-nv` |
| **M7** | `persist-credentials` sai da expressão da chave | 22/543 | as 19 `-pc`, `staging`, `corpo-de-run-pc` e AC3 |
| **M8** | `node-version` sai da expressão da chave | 23/543 | as 19 `-nv`, `corpo-de-run-nv`, `lista-em-bloco`, `CRLF-na-chave` e AC3 |
| **M9** | a expressão da chave sem os dois-pontos | 1/543 | `chave-parecida` |
| **M10** | a chave vale em qualquer lugar da linha (sem `^`) | 1/543 | `chave-em-comentario` |
| **M11** | acusa sempre a linha da chave (`const at = index`) | 1/543 | AC3 |
| **M12** | número de linha contado de 0 | 1/543 | AC3 |
| **M13a**, **M13b** | texto sem `trim()` (a); sem o corte em 120 (b) | 1/543 cada | AC3 |
| **M14** | arquivo acusado sempre `ci.yml` | 1/543 | `staging` |
| **M15** | só o `ci.yml` varrido | 1/543 | `staging` |
| **M16** | linha em branco só se vazia (`/^(?:[ \t]*#.*)?$/`) | 2/543 | `branco-com-espaco-pc`, `-nv` |
| **M17** | mensagem sem o conserto | 1/543 | AC3 |
| **M18** | `chave: valor` na linha de baixo não conta (acréscimo de `\|\| /^ *[A-Za-z0-9_-]+: /.test(lines[end])` à condição) | 2/543 | `chave-valor-pc`, `-nv` |
| **M19** | mensagem sem a frase da exceção | 1/543 | AC3 |
| **M20** | problemas unidos por espaço, não por quebra de linha | 1/543 | AC3 |
| **M21** | separador cru no texto (`const shown = lines[at]`) | 1/543 | AC3 |
| **M22** | com separador na linha da chave e linha de baixo mais recuada, acusa a de baixo (`const at = end < 0 ? index + broken : end`) | 1/543 | AC3 |
| **M23** | janela sem a última linha (`end` no lugar de `end + 1`) | 2/543 | `U+2028-abre-a-linha-pc`, `-nv` |
| **M25** | janela vazia quando não há linha depois (`lines.slice(index, end + 1)`) | 15/543 | `CR-*`, `U+2028-*`, `U+2029-*`, `U+0085-*`, `CR-recuo-0-*`, `U+2028-recuo-0-*`, `CR-comentario-*`, `CRLF-na-chave` |

**Vivo e equivalente nas fontes, para o `@qa` não perder tempo:** **M24**, `continuationIndent` contando TAB como recuo (`/^[ \t]*/` no lugar de `/^ */`), fica **0/543**: a fonte `tabulacao` tem 12 espaços antes do TAB. Uma linha cujo recuo começa por TAB (ou por U+00A0, U+3000, U+000B, U+000C) com o resto mais recuado é YAML inválido no PyYAML (`ScannerError` ou `ReaderError`) e o `yaml` 2.9.0 acusa erro e mantém o valor `22.18.0` da linha da chave (medido pelo `@po`: 9 formas); fica fora (item (x), Fora de escopo). `DUP_KEY_BREAK` é constante compartilhada: não mutá-la aqui (afeta `dupKeyProblems` e `foldedFormProblems`).

**Vermelho antes do verde (T1 do TDD):** com as fontes e o teste da mensagem escritos **antes** do detector (corpo de `continuationProblems` sobre lista vazia, medido pelo `@po`): **44 vermelhos de 543** (as 39 fontes de burla, os 4 falsos positivos fixados e o teste da mensagem); ficam verdes os 15 controles, o teste dos 7 workflows e as quatro `QK7` (o código real do `foldedScan` já as acusa; elas só ficam vermelhas com o mutante).

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape `\u{…}`. Texto da D1 do `@po` (prevalece sobre o do protótipo).

1. **AC1 (detector, D1).** `continuationProblems(file, source)` lê o texto por **linha física** (divisão só por LF; nenhuma linha é dividida por CR, U+0085, U+2028 ou U+2029). Para cada linha cuja chave, depois do recuo de espaços, seja `persist-credentials:` ou `node-version:` (os dois-pontos colados no nome), a **janela** vai dessa linha até a primeira linha seguinte que não seja em branco (só espaço e tabulação) nem comentário de linha inteira (`#` depois de espaço e tabulação), inclusive, ou até o fim do arquivo se não houver. Devolve uma entrada (`file`, `line` contada de 1, `key`, `text`) para: (a) a **primeira linha da janela que tenha CR, U+0085, U+2028 ou U+2029**, em qualquer recuo (inclusive a da chave); senão (b) a **última linha da janela**, quando o recuo dela, contado em espaços, é **maior** que o da chave. `text`: a linha com cada separador trocado por `<U+XXXX>` (quatro dígitos hexadecimais em caixa alta), aparada e cortada a 120 caracteres. Nenhuma linha é pulada além de em branco e comentário (nem corpo de `run:`). Fica vermelho com M1 a M23 e M25 (M24 vivo equivalente, registrado).
2. **AC2 (burlas).** As 39 fontes de burla (`<variante>-pc` e `<variante>-nv` das 19 variantes de `CONT_VARIANTS`, e `staging`) e as quatro de `QK7`/`QK7dq` (`FOLDED_SOURCES`) reprovam: `workflowContinuationProblems` (ou `workflowFoldedProblems`) acusa **ao menos uma linha dentro da fonte** e **nenhuma fora dela**, no arquivo da fonte; as com `guards` (todas, menos `U+0085-pc` e `U+0085-nv`) têm de ser **aceitas hoje** pela cópia de G2 ou G3 e pelo detector de chave repetida (asserção dentro do teste).
3. **AC3 (mensagem; lição do Q15 da `REL-FIX-074`).** Teste `REL-FIX-079 (AC3)`: a falha de `assertNoContinuations` sobre três continuações (uma de `persist-credentials`; uma de `node-version` com mais de 120 caracteres; uma de `persist-credentials` com U+2028 na linha da chave e linha mais recuada embaixo) lista as **três** linhas como `.github/workflows/ci.yml:<linha>: <texto aparado a 120> (continuação de "<chave>")` seguida de `\n`, **na ordem**, a terceira com `<U+2028>` no lugar do separador e acusando a linha da chave; nenhum separador cru na mensagem; todas **antes** do conserto (`Conserto: apague`), uma vez só, com a frase "abra uma story que crie a exceção". Fica vermelho com M11, M12, M13a, M13b, M17, M19, M20, M21 e M22.
4. **AC4 (os 7 workflows reais e controles).** Teste `REL-FIX-079 (AC4)`: `assertNoContinuations(workflowContinuationProblems(readWorkflow))` verde sobre os 7 **sem editar workflow** (0 achado, medido). Os 15 controles passam (`[]`). Fica vermelho com M1, M4, M9 e M10.
5. **AC5 (falsos positivos aceitos e fixados).** `corpo-de-run-nv`, `corpo-de-run-pc`, `lista-em-bloco` e `CRLF-na-chave` reprovam (a regra é de texto; o limite é declarado, AC8); nenhum aparece em workflow de hoje.
6. **AC6 (os mutantes morrem).** Cada mutante da tabela é aplicado **um por vez** em cópia do repositório inteiro e deixa vermelho o teste da última coluna (o `@dev` registra `falhou/total` e o nome; o `@qa` refaz e tenta mutantes próprios); com o código real, verde. `QK7` e `QK7dq` morrem pelas fontes novas; M24 fica registrado como vivo equivalente.
7. **AC7 (nada existente muda).** O detector novo **não** é chamado nos laços de `USES_SOURCES`, `ESCAPE_SOURCES`, `YAML_REF_SOURCES`, `DUP_KEY_SOURCES`, `FOLDED_SOURCES` nem `TAG_SOURCES`; os testes de `REL-FIX-004`, `026`, `030`, `039`, `073`, `074` e `075` seguem sem afrouxar. As quatro linhas de `QK7` em `FOLDED_SOURCES` são **acréscimo** (o laço e a D4 existentes as usam).
8. **AC8 (comentário de limites).** O item (x) ganha o texto do bloco acima (regra da D1, janela sem dividir a linha, separador reprovando, o que não é lido e a pendência B-123, os falsos positivos aceitos, "como o runner lê NÃO foi conferido", e o limite do TEST-RF73-03). Só linhas `+`.
9. **AC9 (nada removido, pulado nem afrouxado).** `git diff -U0 dbbffd5` do arquivo mostra **só linhas `+`** (medido pelo `@po` com o texto da D1: 181 `+`, 0 `-`); nenhum `skip`, `todo` ou `only`; os 479 testes de hoje seguem com os mesmos nomes; as contagens só crescem: arquivo **479 → 543**, pasta **843 → 907**, `npm test` **2364 → 2428** se nada entrar antes (medir de novo antes de começar). *Anotação do `@po` pós-gate: medido **544**, **908** e **2429** (base + 65; o teste de reforço do `@dev` em `8b6195f`), e **195 `+`** e 0 `-`; o critério (só `+`, nada pulado, nomes mantidos) não muda.*
10. **AC10 (nenhum falso positivo novo).** Os 7 workflows reais seguem com 0 achado em todos os testes de hoje; nenhum arquivo de `.github/workflows/` muda.
11. **AC11 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; o pacote `yaml` **não** entra; `guardrails-sem-import.test.ts` verde sem edição.
12. **AC12 (escopo e higiene).** `git diff --stat dbbffd5` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste. **Nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria: Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000; a story e o teste da D1 dão 0, medido pelo `@po`).
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 64. *Anotação do `@po` pós-gate: medido base + **65** (2364 → **2429**; 64 da story e 1 de reforço do `@dev`); no CI do PR e na cabeça rebaseada, conferir contra base do `main` + 65 (COND-RF79-01, COND-RF79-02).*

## Tarefas (ordem TDD)

- [x] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-073` (SEC-RF73-01, TEST-RF73-03 e 04, `proprios_do_qa`) e, em `ci-workflows.test.ts`, `:611-613` e `:723-764` (itens (ii) e (x)), `:867-899` (G2, G3), `:1723-1772` (`DUP_KEY_BREAK`, `dupKeyProblems`), `:1960-2042` (`foldedScan`), `:2098-2109` e `:2228-2266` (a cópia e a amarração), `:2291-2408` (o bloco da `REL-FIX-075`, o modelo).
- [x] **T2.** Base: medir o arquivo (479), a pasta (843) e o `npm test` (2364) na cabeça do worktree **antes** de editar; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **T3 (vermelho).** Escrever as quatro linhas de `QK7` e o bloco (fontes, laços e teste da mensagem) com `continuationProblems` devolvendo `[]`; ver **44 vermelhos de 543** (39 burlas, 4 falsos positivos e a mensagem; medido pelo `@po`) (AC2, AC3, AC5).
- [x] **T4 (verde).** Implementar `CONTINUATION_KEY`, `CONTINUATION_SKIP`, `CONTINUATION_BREAKS` e `continuationProblems` (AC1); arquivo 543/543; os 7 workflows com 0 achado (AC4, AC10).
- [x] **T5 (comentário).** Item (x) (AC8); registrar o número de linhas `+` e `-` (AC9).
- [x] **T6 (mutantes).** Aplicar `QK7`, `QK7dq`, M1 a M25 (um por vez; M24 é o vivo equivalente, cópia do repositório inteiro, contagem 1 por script); registrar `falhou/total` e o nome do teste; apagar a cópia (AC6).
- [x] **T7.** Conferir AC7 a AC13 (`git diff -U0`, contagens, workflows sem diff, varredura de invisíveis, `lint`, `typecheck` e `test` da raiz); marcar caixas, File List, Dev Agent Record e Change Log.

## Riscos

1. **Mesmo arquivo e mesmo item (x) que a `REL-FIX-073`, `074` e `075`.** As três estão no `main`; esta story só **acrescenta** (um parágrafo no item (x), quatro linhas em `FOLDED_SOURCES`, um bloco no fim). Conflito textual possível só se outra story acrescentar ao fim do arquivo antes: refazer o rebase e medir de novo (AC9).
2. **Falso positivo no corpo de `run: |` ou de heredoc.** Uma linha de script que comece pela chave (`node-version: 18` num `echo`/`cat <<EOF`) seguida de linha mais recuada reprova. Hoje 0 nos 7; a falha é alta e diz o conserto (reescrever a linha). Fixado em `corpo-de-run-nv` e `corpo-de-run-pc` (e, pela D2 do `@po`, `lista-em-bloco` e `CRLF-na-chave`); alternativa de pular corpo de bloco **não** foi medida (duplicaria a lógica do `foldedFormProblems`; ver D2).
3. **Caractere invisível ao escrever as fontes.** as formas de quatro dígitos de U+2028 e U+2029 viraram caractere literal ao colar (aconteceu duas vezes ao preparar esta story); o protótipo usa `\u{2028}`, `\u{2029}` e `\u{0085}`. A varredura do AC12 é obrigatória.
4. **Os dois leitores discordam em formas de YAML inválido** (`comentario-no-meio`, `comentario-de-fim`, `chave-valor`, `tabulacao`): o PyYAML recusa; o `yaml` 2.9.0 acusa erro e ainda entrega um valor. A regra reprova as quatro de qualquer jeito (falhar fechado); o que o runner do GitHub faz com YAML inválido **não foi conferido**.
5. **`DUP_KEY_BREAK` compartilhada** com `dupKeyProblems` e `foldedFormProblems`: mudar a constante muda os três detectores.
6. **A regra olha só o nome da chave.** `shell:` (G5) e `- project:` (G4) são lidos pelos guardrails de forma parecida (a linha da chave); **não medi** se uma continuação também os engana. Fica fora (D6). **Medido pelo `@po`:** engana o G4 e o `defaults.run.shell` (pendência B-123).
7. **O protótipo não é a implementação.** O `@dev` escreve a dele e mede.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml` e em `web/src`.
- **Ler** o valor ou resolver o intervalo de versões (a regra reprova a forma, não a interpreta).
- Transformar G2 e G3 em funções chamadas pelos dois lados (3b) e a soma de verificação (3c): o limite fica declarado no item (x) (D3).
- Outras chaves lidas por linha (pendência B-123: `shell:` do G5 e do `defaults.run`, `- project:` do G4; `uses:`, que a `REL-FIX-030` já cobre com a regra "próxima linha não em branco tem de ser chave ou item") e outros YAML (`.github/actions/`, `dependabot.yml`, ruleset).
- Linha só com TAB no recuo (YAML inválido nos dois leitores, valor intacto).
- Editar o plano, os gates ou `docs/STATUS.md` (do orquestrador e do `@qa`); reabrir limites das `REL-FIX-004`, `025`, `026`, `030`, `039`, `073`, `074` e `075` além do que o AC8 pede.

## Não conferido (registro do `@sm`)

- **Como o runner do GitHub Actions junta as linhas de um escalar simples em `with:` e o que faz com YAML inválido:** nenhuma execução no Actions; PyYAML 6.0.3 e `yaml` 2.9.0 são só dois leitores, e eles discordam em formas inválidas.
- **O que o `@actions/tool-cache` resolve para `22.18.0 || <19`:** li `main.ts:86`, `:46` e `official_builds.ts:272` do `actions/setup-node` no SHA fixado; não li o `tool-cache` nem executei a ação.
- **O código dos dois `actions/*` foi lido nos SHAs do `ci.yml` de hoje** (`34e1148…` e `49933ea…`); outras versões não.
- **`persist-credentials` ausente e o padrão `true`:** vem de `action.yml:52-54` do checkout e da página de metadados em `docs.github.com`; o efeito no runner não foi executado.
- **`lint`, `typecheck` e `npm test` da raiz com o protótipo:** rodei `npm test` do `web/` (2414/2414, "Piso de cobertura: OK."), `eslint` do arquivo de teste e `tsc --noEmit -p .` do `web/` (saída 0 nos dois) na cópia; **não** rodei `npm run lint`, `npm run typecheck` nem `npm test` da raiz do repositório.
- **Tabulação, U+000B e U+000C no recuo; outras versões do PyYAML e do `yaml`; outros leitores** (o do runner do GitHub): não medidos.
- **`QK7` e `QK7dq` em formas fora das quatro fontes** (`: 'a': >`, `: 'a': |-`, chave dupla entre aspas com escape): não medidas.
- **Outras versões do Node, outros sistemas operacionais, CI e CodeRabbit** (CLI só no WSL do dono): não executados.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção. Sem PII: as amostras são sintéticas (`x`, `c'`, `a`, `b`, `k`, `web`, `|| <19`, `22.18.0`). Nenhum dado clínico. O repositório é público: nenhuma credencial nem caminho de sistema na story.

## File List

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Quatro linhas de `QK7`/`QK7dq` em `FOLDED_SOURCES`; bloco no fim: `CONTINUATION_KEY`, `CONTINUATION_SKIP`, `CONTINUATION_BREAKS`, `continuationProblems`, `CONTINUATION_FIX`, `workflowContinuationProblems`, `assertNoContinuations`, teste `REL-FIX-079 (AC4)` (D9 do `@po`), tabelas `CONT_KEYS`, `CONT_VARIANTS`, `CONT_CONTROLS`, `CONT_SOURCES`, laço das fontes e teste da mensagem; parágrafo novo no item (x) do comentário. Só linhas `+`. |
| `docs/stories/REL-FIX-079.guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.md` | Esta story (status, tarefas, File List, Dev Agent Record e Change Log) |

**Feito pelo `@dev`:** `web/tests/unit/guardrails/ci-workflows.test.ts` com tudo o que a linha acima prevê, mais um teste de reforço no fim (`REL-FIX-079 (AC1, AC3): reforço do @dev: ...`, 14 linhas `+`), em commit separado, para os mutantes próprios vivos (ver Dev Agent Record). `git diff -U0 dbbffd5` do arquivo: **195 linhas `+` e 0 `-`** (181 do texto da D1 e 14 do reforço). Nenhum outro arquivo do repositório mudou além desta story.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (desenho da regra).** **Proposta: A2** (pular em branco e comentário, olhar a primeira linha que sobra, recuo maior reprova, dividir por CR/U+0085/U+2028/U+2029). Motivo: a leitura literal da linha B-121 (A1) perde 14 das 27 burlas medidas e o estilo da `REL-FIX-030` (A3) perde 2 e dá 4 falsos positivos; A2 dá 0 e 0, e falha fechado em YAML inválido.
- **D2 (escopo da regra: por nome de chave, sem pular corpo de bloco).** **Proposta: por nome, em qualquer recuo, sem pular `run: |`**, com o falso positivo fixado (`corpo-de-run-*`). Motivo: "nenhuma linha é pulada" é a postura das `REL-FIX-025` a `075`; hoje as 26 linhas por nome são as mesmas que G2 e G3 leem; custo: um falso positivo conhecido, com conserto de uma linha.
- **D3 (o (3): `.replace` no G2 e no G3 originais).** **Proposta: 3a, declarar no item (x)**; 3b (funções compartilhadas) e 3c (soma de verificação, não prototipada) ficam para outra story se o `@po` quiser. Motivo: 3b edita testes antigos, o que o gate e a linha B-121 pedem para não fazer ("sem afrouxar"); o `.replace` exige editar o próprio guardrail, que a revisão do PR vê.
- **D4 (as duas chaves em todas as variantes).** **Proposta: sim** (13 variantes × `pc` e `nv`, 26 fontes). Motivo: G2 e G3 leem de formas diferentes e os mutantes M7 (16/529) e M8 (15/529) morrem por metades diferentes; custo: 13 testes a mais que só `pc`.
- **D5 (`QK7` e `QK7dq`: quatro fontes, em `FOLDED_SOURCES`).** **Proposta: quatro** (`pc` e `nv`, aspa simples e dupla) nas `FOLDED_SOURCES`, junto de `W3b-nv`. Motivo: reaproveitam o laço e a D4 da `REL-FIX-073`; o gate pediu só as de `pc` (duas bastam para matar os mutantes); as de `nv` custam 2 testes e espelham `W3b-nv`.
- **D6 (outras chaves lidas por linha: `shell:` do G5, `- project:` do G4).** **Proposta: fora desta story; o `@po` decide se abre linha no plano.** Motivo: a linha B-121 nomeia só G2 e G3; não medi se uma continuação engana G4 e G5, então não afirmo.
- **D7 (estimativa).** **Proposta: manter 0,15 d** da linha (palpite, não medido). Motivo: o protótipo está pronto e medido (50 testes, 22 mutantes com receita); o custo do `@dev` é copiar, ajustar o `lint` e refazer os mutantes; o do `@qa`, refazer os 22.
- **D8 (YAML inválido como burla: `comentario-no-meio`, `comentario-de-fim`, `chave-valor`, `tabulacao`).** **Proposta: manter como burla (reprovar).** Motivo: o `yaml` 2.9.0 ainda entrega um valor (mapa em `chave-valor`) e o que o runner faz **não foi conferido**; falhar fechado custa 8 fontes e nenhuma linha nos workflows reais.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `dbbffd5`) | OK |
| Relação com o plano e dependência (B-95, B-88 e B-79 no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, sem API, sem workflow | OK |
| Referências com seção (gate: `issues:` e `proprios_do_qa`; plano `:171`; linhas do arquivo de teste) | OK |
| Autocontida: texto exato do bloco, leituras por PyYAML 6.0.3 e `yaml` 2.9.0, regra medida contra os 7 workflows, as 27 burlas e os 15 controles, mutantes medidos | OK |
| Casos de borda: linha em branco, comentário no meio, recuo mais um, tabulação, CR, U+0085, U+2028, U+2029, outro arquivo que não o `ci.yml`, corpo de `run:`, nome parecido, comentário com o nome da chave, YAML inválido | OK |
| Teste: vermelho pelo detector vazio (30/529), verde no código real (529/529), controles verdes, mutantes mortos | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D8 do `@po`; estimativa não medida; `lint`, `typecheck` e `npm test` da **raiz** não rodados pelo `@sm` |

`[AUTO-DECISION]` Regra A2 e não a leitura literal da linha → motivo: A1 perde 14 de 27 burlas medidas.
`[AUTO-DECISION]` Declarar o (3) em vez de refatorar G2 e G3 → motivo: o conserto de verdade edita testes antigos, que a linha B-121 e o gate pedem para não afrouxar.
`[AUTO-DECISION]` QK7 em `FOLDED_SOURCES` → motivo: reaproveita o laço e a D4 existentes; só acrescenta linhas.
`[AUTO-DECISION]` Fontes para as duas chaves → motivo: M7 e M8 morrem por metades diferentes do conjunto.
`[AUTO-DECISION]` Escapes `\u{…}` nas fontes → motivo: `\uXXXX` de quatro dígitos virou caractere literal duas vezes ao colar.

## Validação do `@po` (2026-12-12)

Base conferida: `local/b121` em `79157ae` (story Draft sobre `dbbffd5`, `origin/main`). Cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link, Node 22.23.5, PyYAML 6.0.3 (`python3 -I`) e pacote `yaml` 2.9.0 de `web/node_modules` só nos scripts de sonda. Blocos `ts` da story copiados **por script** da própria story; formas postas só no `ci.yml` **da cópia** (troca de linha ou acréscimo ao fim) e restauradas depois de cada caso; mutantes por substituição de trecho único (contagem 1 conferida) com o arquivo restaurado. Nenhum workflow da árvore foi tocado.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | claro: diz as duas chaves, que a continuação reprova, os mutantes `QK7`/`QK7dq` e que é só teste | 1 |
| 2 | Descrição | problema em linguagem simples e no código; linhas conferidas (G2 `:867-881`, G3 `:883-899`, `DUP_KEY_BREAK` `:1723`, `foldedScan` `:1960-2042`, `begin()` em `:2001` e `:2020`, `W3b-nv` `:2155`, âncora do item (x) `:764`; arquivo de 2408 linhas). A afirmação "A2: 0 burla conhecida" estava errada (21 formas medidas, D1) | 0,5 |
| 3 | ACs testáveis | AC1 a AC13 testáveis, com mutante e teste que o mata; AC1 descrevia uma regra com burla, e o AC4 citava um nome de teste (`AC22 (REL-FIX-079)`) diferente do comentário (`REL-FIX-079 (AC1)`). Corrigidos (D1, D9) | 0,5 |
| 4 | Escopo | só `ci-workflows.test.ts` e a story; nada em `.github/workflows/`, `web/src`, `supabase/`; ler o valor e outras chaves fora (B-123) | 1 |
| 5 | Dependências | `REL-FIX-073`, `074` e `075` no `main` (`dbbffd5`); risco de rebase declarado | 1 |
| 6 | Estimativa | 0,15 d da linha mantida (D7), palpite | 1 |
| 7 | Valor | honesto: fecha SEC-RF73-01 e TEST-RF73-04 com custo de falso positivo declarado e fixado; o resto do TEST-RF73-03 fica declarado | 1 |
| 8 | Riscos | reais e com ação (mesmo arquivo, falso positivo de corpo de `run:`, caractere invisível, leitores que discordam, constante compartilhada, outras chaves) | 1 |
| 9 | Critério de pronto | AC1 a AC13, mutantes com o teste que os mata, vermelho antes do verde medido, gate de saída, varredura de invisíveis | 1 |
| 10 | Alinhamento com o plano | cobre o critério da linha B-121 (`docs/plano-conclusao-2026-12.md:171`): a continuação das duas chaves reprova com arquivo, linha e conserto; `QK7` e `QK7dq` morrem; 0 falso positivo nos 7 workflows; nada afrouxado; o (3) declarado, como a linha permite. Vai além do "conserto" literal da linha só nos separadores (D1), que a própria linha não mediu | 1 |

**Nota: 9/10. Decisão: GO**, com a D1 e a D9 já aplicadas no texto exato, nos ACs, nos mutantes e nas tarefas.

Template e executor: formato da casa (`REL-FIX-074`, `075`), executor `@dev`, gate `@qa`, diferentes. CodeRabbit: `coderabbit_integration.enabled: true` no `core-config.yaml`, mas a CLI só roda no WSL do dono; mesma prática das stories anteriores (revisão manual do `@qa`).

### Afirmações do `@sm` refeitas por execução

| Caso | Resultado do `@po` | Confere? |
|---|---|---|
| base: arquivo e pasta | **479/479** e **843/843**; `npm test` do `web/` **2364/2364**, "Piso de cobertura: OK." | sim |
| N1 (linha 47 do `ci.yml` da cópia: `node-version: 22.18.0` e `\|\| <19` com 12 espaços) | PyYAML `'22.18.0 \|\| <19'`, `yaml` `"22.18.0 \|\| <19"`; pasta **843/843** | sim |
| P1 (linha 42: `persist-credentials: false` e `c'` com 12 espaços) | os dois leem `"false c'"`; pasta **843/843** | sim |
| `QK7` e `QK7dq` na base | **479/479** cada (vivos) | sim |
| levantamento dos 7 workflows | 7 arquivos, 1493 linhas, 26 linhas de chave (15 `persist-credentials: false`, 11 `node-version: '22.18.0'`), nenhuma outra menção às duas palavras; 0 CR, U+0085, U+2028, U+2029, U+FEFF, U+00A0 e TAB; A2 do protótipo e regra da D1: **0** achado | sim |
| protótipo A2 do `@sm` (blocos da story) | arquivo **529/529**, pasta **893/893**; `git diff -U0` com **157** linhas `+` (a story dizia 146) | sim, menos o 146 (corrigido no AC9) |
| `Q1b` e `QT2` com o texto da D1 | **543/543** cada (vivos; limite declarado, D3) | sim |

### Ataque ao desenho A2 (o pulo de linha)

Cada forma posta no `ci.yml` da cópia com o protótipo A2 (529 testes) e lida pelos dois leitores; depois refeita com o texto da D1 (543 testes).

| Classe | Formas | Leitores | A2 (529) | D1 (543) |
|---|---|---|---|---|
| separador na linha da chave, resto em qualquer recuo: CR, U+2028 ou U+2029 e a continuação com 0 ou 10 espaços (`pc` e `nv`) | 8 | PyYAML `ScannerError`; `yaml` 2.9.0 lê o valor com o separador e a continuação (`"false\rc'"`, `22.18.0`, U+2028 e `\|\| <19`) | **passa** | reprova |
| separador no fim da linha da chave ou seguido só de espaço ou de comentário (`"22.18.0\r"`, `false` e U+2028) | 8 | PyYAML lê o literal; `yaml` 2.9.0 lê o valor com CR, U+2028 ou U+2029 no fim | **passa** | reprova |
| linha "em branco" com separador depois de 12 espaços (U+2028, U+2029, U+0085), e 12 espaços, U+2028 e `x` | 5 | PyYAML lê o literal ou recusa; `yaml` 2.9.0 lê `22.18.0`, espaço, separador (e `x`) | **passa** | reprova |
| separador que abre a linha de baixo (U+2028, CR, U+0085 antes dos 12 espaços) | 4 | PyYAML lê a continuação; `yaml` 2.9.0 erro e literal | reprova | reprova |
| comentário de linha inteira no meio (com 12 espaços, começado por TAB, ou com CR, U+2028 ou U+0085 antes da continuação) | 5 | PyYAML `ScannerError`/`ParserError`; `yaml` 2.9.0 literal (com ou sem erro) | reprova | reprova |
| recuo começado por TAB, U+00A0, U+3000, U+000B ou U+000C, resto mais recuado | 9 | PyYAML `ScannerError`/`ReaderError`; `yaml` 2.9.0 erro e literal | passa | passa (limite declarado) |
| continuação com o mesmo recuo da chave (10) ou menor (9), sem separador | 4 | PyYAML `ScannerError`; `yaml` 2.9.0 erro e literal | passa | passa (não é continuação para nenhum dos dois) |
| fluxo (`with: { node-version: 22.18.0,` e `x }`, também com `, x: y }` no recuo 8) | 2 | PyYAML `ParserError`; `yaml` erro e literal | reprova (G3 e `REL-FIX-073`) | reprova |
| valor vazio com o valor embaixo; escalar em bloco `\|` e `>-`; chave entre aspas simples ou duplas; `? node-version`; âncora `&v`; tag `!!str`; aspa aberta fechada embaixo | 12 | os dois leem a chave e, em parte, a continuação | reprova (G2/G3 não acham o literal, ou `REL-FIX-026`, `030`, `039`, `073`) | reprova |
| separador antes da chave na mesma linha física (`fetch-x: a`, CR ou U+2028, a chave) | 4 | PyYAML lê a chave; `yaml` 2.9.0 lê a chave **ausente** | reprova (G2/G3: o recorte do `with:` para no separador) | reprova |

A A2 dividia a linha por separador como o `dupKeyProblems`; o pulo de "linha em branco" e o pedaço da linha da chave depois do separador escondiam o que o `yaml` 2.9.0 lê como continuação. Isso fecha pela D1. O pulo de comentário em si não abriu burla: um comentário de linha inteira encerra o escalar simples nos dois leitores, e a regra continua até a linha seguinte (falha fechada).

**Falsos positivos procurados:** `node-version: ${{ matrix.node-version }}` seguida de chave irmã, `with:` com mapa aninhado depois da chave, irmã menos recuada, `- node-version:` em `include:` e lista em fluxo `node-version: [22.18.0]`: 0 achado. Reprovam: a chave com valor em bloco aninhado (`node-version:` e `- x` embaixo, forma de matriz em lista; fixado `lista-em-bloco`), linha de `run: |`/heredoc que comece pela chave (já fixado), chave seguida de outra chave mais recuada (YAML inválido; correto reprovar) e CR no fim da linha da chave (fixado `CRLF-na-chave`).

### Não executado pelo `@po`

`npm run lint`, `npm run typecheck` e `npm test` **da raiz** (rodados: `npm test` do `web/`, `eslint` do arquivo, `tsc --noEmit -p .` do `web/`); os mutantes M1 a M20 do protótipo A2 (substituído); a leitura do código do `actions/checkout` e do `actions/setup-node` nos SHAs fixados e a página de `docs.github.com` (aceitas como lidas pelo `@sm`); como o runner do GitHub Actions lê CR, U+0085, U+2028 e U+2029 e YAML inválido.

## Decisões do `@po` (prevalecem sobre "Decisões abertas" e sobre o texto do `@sm`)

- **D1 — A2 sem dividir a linha física, com separador reprovando na janela.** A janela vai da linha da chave até a primeira seguinte que não seja em branco nem comentário de linha inteira, inclusive; a primeira linha dela com CR, U+0085, U+2028 ou U+2029 é acusada em qualquer recuo; sem separador, vale a A2. Motivo: a A2 deixava passar 21 formas medidas em que o `yaml` 2.9.0 lê um valor diferente do literal (tabela acima); os dois leitores discordam se esses caracteres quebram a linha, e falhar fechado é reprová-los onde a regra olha. É a regra mais simples que medi sem burla conhecida: uma janela e duas condições, sem dividir linha. Custo: `CRLF-na-chave` (falso positivo; o `ci.yml` inteiro em CRLF já reprova hoje em 202 dos 479 testes do arquivo, medido).
- **D2 — Por nome de chave, em qualquer recuo, sem pular corpo de bloco (sim).** Motivo: o que o `@sm` propôs, e nenhuma linha pulada além de em branco e comentário (lição da `REL-FIX-025`/`026`). Falsos positivos fixados: `corpo-de-run-nv`, `corpo-de-run-pc`, `lista-em-bloco` (novo) e `CRLF-na-chave` (novo); conserto de uma linha em cada; 0 nos 7 workflows.
- **D3 — O (3) fica declarado no item (x) (3a).** Motivo: 3b edita testes antigos, o que a linha B-121 e o gate pedem para não fazer; 3c não foi prototipado e cobra atrito a cada ajuste. `Q1b` e `QT2` refeitos: vivos (543/543), limite real e declarado.
- **D4 — As duas chaves em todas as variantes (sim).** Motivo: M7 (22/543) e M8 (23/543) morrem por metades diferentes; custo de 19 testes a mais.
- **D5 — Quatro fontes `QK7`/`QK7dq` em `FOLDED_SOURCES` (sim).** Motivo: reaproveitam o laço e a D4 da `REL-FIX-073`; `QK7` e `QK7dq` refeitos: 2/543 cada, só por elas.
- **D6 — `shell:` e `- project:` fora desta story; pendência B-123.** Motivo: a linha B-121 nomeia G2 e G3. Medido pelo `@po` (PyYAML 6.0.3, arquivo 529/529): `- project: chromium-tablet-smoke` com `x` mais recuado embaixo é lido `chromium-tablet-smoke x` e o G4 passa; `shell: bash` de `defaults.run` do `e2e-public` com `-e {0}` embaixo é lido `bash -e {0}` e o teste da `REL-FIX-002` passa. O `shell:` por passo (G5) não foi medido.
- **D7 — Estimativa mantida em 0,15 d** (a da linha; palpite, não medido). Motivo: o texto exato está pronto e medido (543/543, 27 mutantes com receita); o trabalho do `@dev` é copiar, ajustar o `lint` e refazer os mutantes.
- **D8 — YAML inválido como burla (reprovar) (sim).** Motivo: o `yaml` 2.9.0 ainda entrega um valor (mapa em `chave-valor`) e o runner não foi conferido. O que fica fora é a classe que o `yaml` 2.9.0 lê com o valor literal e o PyYAML recusa (recuo começado por TAB, U+00A0, U+3000, U+000B, U+000C; continuação com recuo igual ou menor), declarada no item (x).
- **D9 — Correções do `@po`.** (a) Nome do teste dos 7 workflows: `REL-FIX-079 (AC4)` (o protótipo usava `AC22 (REL-FIX-079)` e o comentário citava `REL-FIX-079 (AC1)`). (b) AC9: 181 linhas `+` (o protótipo dava 157, não 146). (c) Campo `must` tirado de `ContinuationSource` (não era lido). (d) AC3 com a terceira linha (separador mostrado como `<U+2028>`, mata M21 e M22).

`[AUTO-DECISION]` D1 → janela sem dividir a linha e separador reprovando (motivo: 21 burlas medidas na A2; leitores discordam sobre os separadores).
`[AUTO-DECISION]` D2 → por nome, com `lista-em-bloco` e `CRLF-na-chave` fixados (motivo: falha alta com conserto de uma linha; 0 nos workflows).
`[AUTO-DECISION]` D3 → 3a (motivo: 3b edita testes antigos).
`[AUTO-DECISION]` D4, D5 → sim (motivo: M7/M8 e QK7/QK7dq medidos).
`[AUTO-DECISION]` D6 → B-123 (motivo: medido que G4 e `defaults.run.shell` são enganados; fora do nome da linha B-121).
`[AUTO-DECISION]` D7 → 0,15 d (motivo: texto e receita prontos).
`[AUTO-DECISION]` D8 → reprovar YAML inválido que um leitor ainda lê; declarar o que os dois leem com o literal.

## Pendências registradas

- **B-123** (nova, baixa): continuação de valor em `- project:` (G4) e em `shell:` (`defaults.run` e G5). Linha pronta em "Texto proposto para o plano".
- Resto do TEST-RF73-03 (`Q1b`, `QT2`): declarado no item (x); fechar exige G2 e G3 como funções (3b), sem linha própria por enquanto.
- Não conferido, sem linha própria: como o runner do GitHub Actions lê CR, U+0085, U+2028, U+2029 e YAML inválido; o que o `@actions/tool-cache` resolve para `22.18.0 || <19`.

## Texto proposto para o plano

Frases corrigidas da linha B-121 (o orquestrador edita; trocar o trecho da esquerda pelo da direita):

- "`node-version: 22.18.0` no primeiro setup-node do `ci.yml` seguido de uma linha com duas barras verticais e `<19`" → "a linha `node-version: '22.18.0'` do primeiro setup-node do `ci.yml` trocada por `node-version: 22.18.0` (sem aspas: com aspas fechadas a continuação é YAML inválido) e seguida de uma linha mais recuada com duas barras verticais e `<19`".
- "(799/799 em `3c41ccc`, 751/751 em `03b4da1`)" → "(799/799 em `3c41ccc`, 751/751 em `03b4da1`; 843/843 em `dbbffd5`, refeito pelo `@sm` e pelo `@po`)".
- "deixa o arquivo 448/448" → "deixa o arquivo 448/448 em `3c41ccc` (479/479 em `dbbffd5`)".
- "Conserto: reprovar a continuação da linha que G2 e G3 leem (não vazia, não comentário, recuo maior que o da chave)" → "Conserto: reprovar a continuação da linha que G2 e G3 leem (não vazia, não comentário, recuo maior que o da chave) e, como o PyYAML e o `yaml` 2.9.0 discordam se CR, U+0085, U+2028 e U+2029 quebram a linha, esses caracteres da linha da chave até a linha seguinte (D1 do `@po` na `REL-FIX-079`)".
- Acrescentar ao fim da descrição: "Story `REL-FIX-079` (Ready, validada pelo `@po` em 2026-12-12, GO 9/10; protótipo medido: arquivo 479 → 543, pasta 843 → 907, `npm test` 2364 → 2428; 27 mutantes mortos e 1 vivo equivalente)". *Superado depois do gate: a linha B-121 inteira vai pelo texto final em "Decisão do `@po` pós-gate" (544, 908, 2429).*

Linha nova (6 colunas, 7 barras, sem barra dentro de célula; contagem conferida por script):

| B-123 | Guardrails de texto dos workflows, continuação de valor em outras chaves que os testes leem só na linha (achado do `@po` na validação da `REL-FIX-079`, B-121, D6), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Medido pelo `@po` em cópia de `79157ae` (PyYAML 6.0.3; arquivo 529/529 com o protótipo do `@sm`): o item `- project: chromium-tablet-smoke` do include de `e2e-cross-browser` no `ci.yml`, seguido de uma linha mais recuada com `x`, é lido como `chromium-tablet-smoke x` e o G4 da `REL-FIX-004` passa; `shell: bash` de `defaults.run` do job `e2e-public`, seguido de uma linha mais recuada com `-e {0}`, é lido como `bash -e {0}` e o teste da `REL-FIX-002` (`defaults.run.shell: bash`) passa. O `shell:` por passo (G5) não foi medido; como o GitHub Actions lê esses valores não foi conferido. Conserto candidato: estender a regra da `REL-FIX-079` (janela até a primeira linha seguinte que não seja em branco nem comentário; separador CR, U+0085, U+2028 ou U+2029 reprova; recuo maior que o da chave reprova) a `project:` depois de `- ` e a `shell:`, com fontes e mutantes próprios, sem afrouxar os testes de hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-121 | 0,15 d (palpite, não medido) | a continuação de `- project:` e de `shell:` reprova com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |


## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO. **Worktree:** branch `local/b121` sobre `0066dc2` (story validada; base de código `dbbffd5`). Node v22.23.5; `web/node_modules` por link (sem `npm ci`).

### Commits

| Commit | Mensagem | Conteúdo |
|---|---|---|
| `184c9d6` | `test(ci): autoteste do detector de continuação de valor em persist-credentials e node-version [B-121]` | Vermelho: as quatro fontes `QK7`/`QK7dq` em `FOLDED_SOURCES` e o bloco do fim com `continuationProblems` devolvendo `[]` |
| `3f6635c` | `test(ci): guardrails reprovam continuação de valor em persist-credentials e node-version [B-121]` | Verde: `CONTINUATION_KEY`, `CONTINUATION_SKIP`, `CONTINUATION_BREAKS`, `continuationIndent`, `continuationProblems` (regra da D1) e o parágrafo do item (x) |
| `8b6195f` | `test(ci): reforço do detector de continuação para mutantes próprios do @dev [B-121]` | Um teste a mais (reforço; ver Mutantes) |
| (este) | `docs(story): REL-FIX-079 implementada, aguardando gate do @qa [B-121]` | Esta story |

O texto de `3f6635c` foi conferido contra os blocos da story linha a linha e é **idêntico** ao arquivo medido pelo `@po` (comparação byte a byte com a cópia dele); o `lint` não pediu ajuste.

### Contagens (medidas na cabeça do worktree)

| Medida | Antes (`0066dc2`) | Depois (`8b6195f`) |
|---|---|---|
| `ci-workflows.test.ts`, testes executados | **479/479** | **544/544** (479 + 64 da story + 1 de reforço) |
| linhas com `test(` no arquivo | 94 | 101 |
| ocorrências de `assert.` no arquivo | 270 | 294 |
| linhas do arquivo | 2408 | 2603 |
| pasta `web/tests/unit/guardrails/*.test.ts` | **843/843** | **908/908** |
| `npm test` da raiz | **2364/2364**, "Piso de cobertura: OK." | **2429/2429**, "Piso de cobertura: OK." |
| cobertura `src/lib/**` (linhas, branches, funções) | 95,06%, 94,40%, 94,87% | 95,06%, 94,40%, 94,87% (inalterada; arquivo de guardrail não conta) |
| cobertura `src/app/api/**` | 93,95%, 91,94%, 95,12% | 93,95%, 91,94%, 95,12% |
| `git diff -U0 dbbffd5` do arquivo | — | **195 `+`, 0 `-`** |

### Vermelho e verde

- **Vermelho (`184c9d6`):** arquivo **44 vermelhos de 543** (499 verdes), igual ao medido pelo `@po`: as 39 burlas e os 4 falsos positivos fixados falham por `nenhuma linha acusada` (43; nenhuma pela asserção de `guards`, ou seja, todas enganam a cópia de G2/G3 e o detector de chave repetida de hoje), e o teste da mensagem (AC3) por `Missing expected exception`. Verdes: os 15 controles, o teste dos 7 workflows (AC4) e as quatro `QK7`/`QK7dq` (o `foldedScan` real já as acusa).
- **Verde (`3f6635c`):** arquivo **543/543**; `eslint` do arquivo e `tsc --noEmit -p .` com saída 0.

### Provas em cópia

Cópia `git archive HEAD` (cabeça `8b6195f`) do repositório inteiro, fora da árvore, com `web/node_modules` por link. Sem edição: arquivo **544/544** e pasta **908/908** com os 7 workflows reais (0 achado do detector novo). Cada forma trocou uma linha de um workflow **da cópia** (ou duas, a chave e a de baixo), o arquivo foi rodado inteiro e o workflow restaurado e conferido por comparação (`diff -r` do `.github` da cópia contra o da árvore: igual no fim). A mesma bateria em cópia `git archive dbbffd5` dá o "hoje".

| Forma | Onde | `dbbffd5` (479) | Cabeça (detector novo) |
|---|---|---|---|
| N1, a burla SEC-RF73-01: `node-version: 22.18.0` e `\|\| <19` com 12 espaços | `ci.yml:47` | 0 falha | vermelho, `REL-FIX-079 (AC4)` acusa `.github/workflows/ci.yml:48: \|\| <19 (continuação de "node-version")` e o conserto |
| P1: `persist-credentials: false` e `c'` com 12 espaços | `ci.yml:42` | 0 falha | vermelho (AC4) |
| N2 (linha em branco no meio), N5 (11 espaços), N13 (`a: b`), comentário no meio | `ci.yml:47` | 0 falha cada | vermelho (AC4) em todas |
| N8 com CR, U+2028 e U+2029 na linha da chave | `ci.yml:47` | 0 falha cada | vermelho (AC4) em todas |
| N8 com U+0085 | `ci.yml:47` | 17 falhas (o G3 de hoje já reprova) | vermelho (AC4 e mais 77) |
| `CR-recuo-0-pc`, `U+2028-abre-a-linha-pc` | `ci.yml:42` | 0 falha cada | vermelho (AC4) |
| N1 e P1 | `staging.yml:69` e `:64` | 0 falha cada | vermelho (AC4) |
| N1 | `deploy-edge-function.yml:81` | 0 falha | vermelho (AC4) |
| P1 | `backup-supabase.yml:46` | 0 falha | vermelho (AC4) |

Com a forma no workflow real, as 58 fontes do autoteste (que acrescentam ao mesmo arquivo) também ficam vermelhas, porque o detector acusa uma linha fora da fonte; esperado. O texto aparece na mensagem com arquivo e linha, sem o workflow.

### Mutantes

Um por vez, na cópia, trecho único com contagem 1 conferida por script, arquivo rodado inteiro, restaurado e conferido depois de cada um; nenhum travou (cada execução em cerca de 1 s; limite de 300 s). Primeiro rodada sobre `3f6635c` (543 testes), depois sobre `8b6195f` (544).

| Mutante | 543 | 544 | Morre por |
|---|---|---|---|
| `QK7` | 2 | 2 | `QK7-pc`, `QK7-nv` |
| `QK7dq` | 2 | 2 | `QK7dq-pc`, `QK7dq-nv` |
| M1 | 2 | 2 | `comentario-recuado-e-irma-pc`, `-nv` |
| M2 | 2 | 2 | `comentario-no-meio-pc`, `-nv` |
| M3 | 6 | 6 | `branco-*`, `branco-com-espaco-*`, `comentario-recuado-e-irma-*` |
| M4 | 59 | 60 | AC4 (7 workflows), fontes, controles |
| M5 | 2 | 3 | `recuo-mais-um-*` (e o reforço) |
| M6 | 18 | 19 | as de separador, `CRLF-na-chave`, AC3 |
| M6b | 2 | 3 | `U+2028-abre-a-linha-*` |
| M7 | 22 | 23 | as `-pc`, `staging`, `corpo-de-run-pc`, AC3 |
| M8 | 23 | 24 | as `-nv`, `corpo-de-run-nv`, `lista-em-bloco`, `CRLF-na-chave`, AC3 |
| M9 | 1 | 1 | `chave-parecida` |
| M10 | 1 | 1 | `chave-em-comentario` |
| M11, M12, M13a | 1 | 2 | AC3 (e o reforço) |
| M13b, M17, M19, M20, M22 | 1 | 1 | AC3 |
| M14, M15 | 1 | 1 | `staging` |
| M16 | 2 | 2 | `branco-com-espaco-*` |
| M18 | 2 | 2 | `chave-valor-*` |
| M21 | 1 | 2 | AC3 (e o reforço) |
| M23 | 2 | 2 | `U+2028-abre-a-linha-*` |
| M25 | 15 | 16 | as de separador (a story diz 15/543; conferido) |
| **M24** | **0** | **0** | **vivo equivalente**, como a story registra (fonte `tabulacao` tem 12 espaços antes do TAB; recuo começado por TAB fica fora, item (x)) |
| `Q1b`, `QT2` | — | **0** | **vivos**, limite declarado no item (x) (D3), como a story prevê |

**Próprios do `@dev` (14):** O1 chave só na coluna 0 (sem `text.slice(continuationIndent(text))`): 44/543; O2 `at > index` vira `>=`: 29/543; O3 `CONTINUATION_BREAKS` sem `g`: **0/543 (vivo)**; O4 sem `padStart(4, '0')`: **0/543 (vivo)**; O5 sem `toUpperCase()`: **0/543 (vivo)**; O6 corte a 121: 1/543 (AC3); O7 `key` fixo em `node-version`: 1/543 (AC3); O8 janela sem a linha da chave (`slice(index + 1, …)`): 16/543; O9 `&&` vira `||` na condição: 40/543; O10 recuo da chave trocado pela coluna fixa 10: **0/543 (vivo)**; O11 `assertNoContinuations` aceita um problema (`<= 1`): **0/543 (vivo)**; O12 linha em branco medida depois de `trim()`: **0/543 (vivo)**; O13 sem linha que encerre a janela, janela só com a linha da chave: **0/543 (vivo)**; O14 `key` sempre `persist-credentials`: 1/543 (AC3).

Nenhum dos 7 vivos é equivalente: O3, O4 e O5 mostram o separador cru ou fora de `<U+XXXX>` em caixa alta com quatro dígitos (AC1); O10 mede pela coluna 10 e não pelo recuo da chave ("qualquer recuo", AC1); O11 deixa um workflow com **uma** continuação passar o AC4; O12 trata U+00A0 (e outros caracteres que o `trim()` do JavaScript apaga) como linha em branco, e a linha de 12 espaços e U+00A0 depois de `node-version: 22.18.0` junta-se ao valor nos dois leitores (sonda: `yaml` 2.9.0 `"22.18.0  "` com o U+00A0, sem erro; PyYAML **6.0.1** do sistema `'22.18.0 \xa0'`); O13 perde U+0085 dentro de comentário entre a chave e o fim do arquivo (o `.` da expressão de comentário aceita U+0085). **Reforço** em commit separado (`8b6195f`): um teste, `REL-FIX-079 (AC1, AC3): reforço do @dev: ...`, com seis asserções diretas sobre `continuationProblems` e `assertNoContinuations`. Com ele os sete morrem (1/544 cada) e todos os mutantes da story seguem mortos (tabela acima). Mortos: 2 (`QK7`, `QK7dq`) + 26 da tabela M (M1 a M25 com M6b, M13a e M13b, menos M24) + 14 próprios = **42**; vivos: M24 (equivalente) e `Q1b`/`QT2` (limite declarado).

### Gate local (raiz do worktree, cabeça `8b6195f`)

`npm run lint` saída 0 (sem aviso); `npm run typecheck` saída 0; `npm test` **2429/2429**, "Piso de cobertura: OK." (`src/lib/**` 95,06% / 94,40% / 94,87%; `src/app/api/**` 93,95% / 91,94% / 95,12%); `npm run check:migrations` "Migration integrity PASS: 45 active file(s)". `guardrails-sem-import.test.ts` verde sem edição (na pasta 908/908); imports do arquivo iguais (`node:assert/strict`, `node:fs`, `node:path`, `node:test`); 0 `console.`, `skip`, `todo`, `only` ou escrita em disco nas linhas novas. Varredura de invisíveis (Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000, TAB) no arquivo de teste e nesta story: **0**. `git diff --stat dbbffd5`: só o arquivo de teste e esta story; nenhum workflow mudou.

### Desvios em relação à story

1. **Um teste a mais (reforço do `@dev`)**, em commit separado: arquivo **544** (não 543), pasta **908** (não 907), `npm test` **2429** (não 2428), `git diff -U0` **195 `+`** (não 181), por causa dos 7 mutantes próprios vivos e não equivalentes (acima). O texto da D1 entrou sem mudança; nenhum teste existente mudou.
2. Nenhum outro desvio. ACs, escopo e título intocados.

### Achados para o `@qa` e o `@po` (não implementados)

- **Mensagem com texto vazio para U+00A0:** quando a linha acusada só tem espaços e U+00A0 (forma do reforço), o `trim()` do JavaScript apaga o U+00A0 e a mensagem diz `ci.yml:<linha>:  (continuação de "node-version")`, com arquivo e linha mas sem mostrar o caractere. A regra reprova; só a mensagem não diz o quê. Mostrar U+00A0 como `<U+00A0>` mudaria o texto da D1; fica para decisão.

### Não conferido

- Como o runner do GitHub Actions junta as linhas de um escalar simples, o que faz com CR, U+0085, U+2028, U+2029 e com YAML inválido: nenhuma execução no Actions.
- O que o `@actions/tool-cache` resolve para `22.18.0 || <19`; o código dos `actions/*` não foi relido pelo `@dev` (aceito da story).
- As leituras de PyYAML 6.0.3 e `yaml` 2.9.0 da story não foram refeitas pelo `@dev`, salvo a sonda do U+00A0 (com o PyYAML 6.0.1 instalado aqui, não o 6.0.3).
- CodeRabbit (CLI só no WSL do dono); CI do PR; outras versões do Node e outros sistemas.

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-12 · **Cabeça revisada:** `b8469e7` (base `0066dc2`, código de `dbbffd5`) · **Gate:** `docs/qa/gates/REL-FIX-079-guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.yml`

**Veredito: CONCERNS** (iteração 1, não bloqueante). AC1 a AC13 cumpridos, conferidos por execução própria; o CONCERNS vem de um achado anterior e fora do escopo da B-121 (SEC-RF79-01).

- **Escopo:** `git diff 0066dc2..HEAD` só no arquivo de teste (195 linhas `+`, 0 `-`; só inserções, G2, G3 e os testes antigos byte a byte iguais) e nesta story; `.github/`, `web/src` e `package.json` sem diff. Os 479 nomes da base estão na cabeça; 65 novos; `test(` 94 → 101, `assert.` 270 → 294; sem `skip`, `only`, `todo` nem `console.`. Os três blocos `ts` da story estão no arquivo letra a letra. 0 caractere invisível ou de controle literal no teste e na story. `guardrails-sem-import` 3/3.
- **Gate local (raiz do worktree):** lint 0, typecheck 0, `npm test` **2429/2429**, "Piso de cobertura: OK." (`src/lib/**` 95,06% de linhas, `src/app/api/**` 93,95%), `check:migrations` PASS. Base `0066dc2` remedida: 2364 (+65).
- **Vermelho e verde:** `184c9d6` 44/543 (43 por "nenhuma linha acusada", 1 por "Missing expected exception"); detector vazio na cabeça 45/544; cabeça 544/544.
- **SEC-RF73-01 refeita:** N1 e P1 no `ci.yml`, no `deploy-edge-function.yml`, no `backup-restore-test.yml` e no `schema-drift.yml` (e com linha em branco, duas continuações, fim sem LF, U+2028 no fim): pasta 908 com 59 falhas na cabeça (a mensagem diz arquivo, linha e conserto) e 843/843 na base.
- **Comparação em massa:** 12000 formas geradas (posição, recuo, separador, forma da chave, valor, fim do arquivo), lidas pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0: **0 continuação aceita**. 59 formas passam e são lidas com outro valor, todas da classe "valor, espaço Unicode, `#`" na linha da chave (SEC-RF79-01, média, anterior: passa também em `dbbffd5`). Falso positivo: só com CR, U+0085, U+2028 ou U+2029 (custo da D1); 0 sem separador.
- **Limites declarados (item (x)):** recuo começado por TAB, U+00A0, U+3000, U+000B ou U+000C e recuo 10 ou 9: PyYAML e libyaml recusam, `yaml` 2.9.0 acusa erro e lê o literal; não são burla.
- **Falsos positivos:** os 4 fixados são aceitáveis; nas formas legítimas do `@qa` só reprova a lista em bloco de matriz (o `lista-em-bloco` fixado). `node-version: ${{ matrix.node }}` e `node-version-file` no `with` do setup-node reprovam pelo G3 de hoje, não pelo detector novo.
- **Mutantes:** 71 aplicados, 60 mortos. Da story, QK7, QK7dq e M1 a M25 mortos com as contagens do Dev Agent Record; M24 vivo e equivalente em segurança (provado: só acusa a mais); `Q1b` e `QT2` vivos (limite declarado). Do `@dev`, os 14 mortos. Próprios do `@qa` (25): 17 mortos, 5 equivalentes (Q24 e Q35 provados; Q02, Q03, Q29 só acusam a mais) e 3 lacunas low (TEST-RF79-01).
- **Reforço do `@dev`:** coerente com a D1 e com AC1 e AC3; o total +65 em vez de +64 não pede nova validação, mas pede anotação do `@po` ou do orquestrador (números 544, 908, 2429).
- **Achados:** SEC-RF79-01 (média, fora do escopo); SEC-RF79-02 (low, teórico: chave em outra caixa ao lado da certa); TEST-RF79-01 (low, mutantes Q09, Q13, Q17); TEST-RF79-02 (low, achado do `@dev`: linha só com espaços e U+00A0 sai vazia na mensagem). Todos para uma linha nova B-NN, separada da B-123.
- **Condições:** COND-RF79-01 (CI do PR verde, base do main mais 65, piso OK) e COND-RF79-02 (rebase sobre o `main` e gate local refeito).
- **Não executado:** CI, rebase, leitura das formas pelo runner do GitHub Actions, código das ações relido, mutantes com a suíte inteira, formas da B-123, E2E e build, CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Status mantido em Ready for Review (motivo: o `@qa` só edita QA Results; o orquestrador põe Done depois do merge).
`[AUTO-DECISION]` Achados do `@qa` numa linha B-NN e não na B-123 (motivo: não são continuação; outra natureza).

## Decisão do `@po` pós-gate (2026-12-12)

**Revisor:** Pax (`@po`). Entrada: gate CONCERNS (iteração 1, não bloqueante), QA Results acima e as evidências do `@qa` (só leitura). Nada de código nem de teste mudou nesta etapa: só esta story e o gate (`closure_proposals` e `po_pos_gate`).

**Decisão 1: mescla como está, sem iteração 2 do `@dev`.** Motivo: AC1 a AC13 cumpridos e refeitos pelo `@qa`; 0 continuação aceita nas 12000 formas lidas por três leitores, que é a classe da B-121. Os quatro achados não são continuação: SEC-RF79-01 e SEC-RF79-02 passam também em `dbbffd5` (a story não os cria nem os piora); TEST-RF79-01 é lacuna low de teste, e TEST-RF79-02 muda a mensagem da D1. Pôr qualquer um aqui aumentaria o escopo da B-121 sem fechar nada da classe dela. Nenhum teste é afrouxado; os achados viram linha nova, como manda a regra da casa.

**Ataque ao desenho e prioridade da SEC-RF79-01: média, não baixa nem alta.**
- Não é baixa: o caractere (U+00A0, U+202F e afins) fica na própria linha que o G2 ou o G3 aprova e se parece com espaço comum ao ler o diff, então a revisão do PR, que é a defesa de fundo das stories anteriores, dificilmente o vê (como o GitHub mostra esses caracteres no diff não foi conferido). Do lado do `node-version`, o texto inteiro chega ao `actions/setup-node`, e o que ele faz com isso não foi conferido.
- Não é alta: o efeito no runner não foi demonstrado; do lado do `persist-credentials`, o `actions/checkout` só liga a persistência com `true` (`input-helper.ts:149-150`, lido pelo `@sm` no SHA fixado), então `false` seguido de espaço Unicode e `#` não grava o token; e a forma ainda precisa passar por um PR mesclado.
- Desenho: a recomendação do gate (reprovar o espaço Unicode só nas linhas que G2 e G3 leem) deixa de fora a `shellValue` do G5, que tira o comentário do mesmo jeito e não foi medida, e qualquer guardrail de texto futuro. Prefiro a forma larga: reprovar, em todo workflow, os espaços que o `\s` do JavaScript casa e o YAML não trata como espaço (U+000B, U+000C, U+00A0, U+1680, U+2000 a U+200A, U+202F, U+205F, U+3000). Varredura minha por caractere em `b8469e7`: os 7 workflows têm 0 deles (fora do ASCII só há letra acentuada, U+00B7, U+2713 e U+2717), então o custo esperado é 0 achado hoje. A story da B-126 mede as duas formas antes; se a larga der falso positivo medido, volta para a estreita.
- TEST-RF79-02: aprovo, para a B-126, mostrar os espaços Unicode como `<U+XXXX>` na mensagem (acréscimo à mensagem da D1, mesma convenção dos separadores).

**Decisão 2: linha separada da B-123, número B-126.** Motivo: a B-123 (D6) é continuação em outras chaves (`- project:` do G4, `shell:`), baixa; os achados do gate são outra natureza (espaço Unicode, caixa da chave, lacunas do detector novo) e têm outra prioridade (média). As duas mexem no mesmo arquivo de teste: uma de cada vez, a B-126 primeiro. A B-123 fica com o texto da D6, sem mudança.

**Decisão 3: números reais anotados** no cabeçalho ("Medição do `@po`"), no AC9 e no AC13: arquivo **544**, pasta **908**, `npm test` **2429** (base + **65**: 64 da story e 1 teste de reforço do `@dev` em `8b6195f`), `git diff -U0` **195 `+`** e 0 `-`. Escopo, título e ACs sem mudança; o reforço não pede nova validação (só afirma o que AC1 e AC3 já dizem; concordo com o gate).

**Decisão 4: `closure_proposals.linha_implementada` conferida e ajustada.** Conferido contra o gate, o Dev Agent Record e a linha original (`docs/plano-conclusao-2026-12.md:171`, igual à cópia do `@qa`): 195 `+`, 0 `-`; 2429 e base 2364 (+65); 71 mutantes, 60 mortos, 11 vivos (M24, cinco próprios equivalentes, `Q1b`, `QT2` e três lacunas); as quatro formas do (1) nos quatro workflows; frases corrigidas pela story aplicadas. Ajustes: `B-NN` virou `B-126` (duas vezes) e entrou a decisão pós-gate ("mescla como está, sem iteração 2"). O mesmo texto está no gate.

### Linhas para o plano (texto final, uma por linha, 6 colunas e 7 barras; contagem conferida por script)

B-121 (troca a linha atual), B-123 (nova, texto da D6 sem mudança) e B-126 (nova, achados do gate):

```text
| B-121 | **Implementada em 2026-12-12, aguardando CI do PR e merge** (story `REL-FIX-079`, GO 9/10 do `@po`; gate do `@qa` `docs/qa/gates/REL-FIX-079-guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.yml`: CONCERNS, cabeça `b8469e7`, não bloqueante, pelo achado SEC-RF79-01, anterior e fora do escopo; decisão do `@po` pós-gate: mescla como está, sem iteração 2, e os quatro achados do gate vão para a linha B-126; só `web/tests/unit/guardrails/ci-workflows.test.ts` (195 linhas `+`, 0 `-`) e a story mudam, `.github/` e `web/src` sem diff; `npm test` 2429/2429 no worktree (base 2364, medida pelo `@qa`; +65, 64 da story e 1 teste de reforço do `@dev`), "Piso de cobertura: OK.", lint e typecheck 0). Guardrails de texto dos workflows, o que sobra do gate da `REL-FIX-073` (B-95), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts` (gate `docs/qa/gates/REL-FIX-073-guardrails-de-workflow-formas-que-o-texto-mostra-e-o-yaml-le-diferente.yml`, iteração 2, medido pelo `@qa` em cópia de `3c41ccc`). (1) SEC-RF73-01 (média, anterior à B-95 e fora do escopo dela): G2 e G3 da `REL-FIX-004` leem só a linha da chave, e uma continuação de escalar simples na linha de baixo, mais recuada, muda o valor que o YAML lê; a linha `node-version: '22.18.0'` do primeiro setup-node do `ci.yml` trocada por `node-version: 22.18.0` (sem aspas: com aspas fechadas a continuação é YAML inválido) e seguida de uma linha mais recuada com duas barras verticais e `<19` é lida pelo PyYAML 6.0.3 e pelo `yaml` 2.9.0 como um intervalo de versões, e os testes de `tests/unit/guardrails` passam (799/799 em `3c41ccc`, 751/751 em `03b4da1`; 843/843 em `dbbffd5`, refeito pelo `@sm` e pelo `@po`); com `persist-credentials: false` o valor lido vira um texto que não é o literal; como o `actions/setup-node` e o `actions/checkout` leem esses valores não foi conferido. (2) TEST-RF73-04 (low): os mutantes QK7 e QK7dq (sem marcar o nó na aspa simples ou dupla em `foldedScan`) vivem e não são equivalentes: a chave compacta entre aspas depois de `: ` com escalar em bloco voltaria a esconder a linha de baixo (o PyYAML lê o checkout sem `persist-credentials`); o código acusa, falta a fonte. (3) resto da TEST-RF73-03 (low): a amarração de `foldedGuardAccepts` ao G2 e ao G3 é por texto; acrescentar um `.replace` ao valor no G2 ou no G3 originais (aceitar `true` ou 18.0.0) deixa o arquivo 448/448 em `3c41ccc` (479/479 em `dbbffd5`). Conserto: reprovar a continuação da linha que G2 e G3 leem (não vazia, não comentário, recuo maior que o da chave) e, como o PyYAML e o `yaml` 2.9.0 discordam se CR, U+0085, U+2028 e U+2029 quebram a linha, esses caracteres da linha da chave até a linha seguinte (D1 do `@po` na `REL-FIX-079`), com mensagem e conserto, sem afrouxar os testes de hoje; fontes B com chave compacta entre aspas simples e duplas; o (3) fica declarado no item (x) ou some se G2 e G3 virarem funções chamadas pelos dois lados. Story `REL-FIX-079` (validada pelo `@po` em 2026-12-12, GO 9/10; implementada pelo `@dev`: arquivo 479 para 544, pasta 843 para 908, `npm test` 2364 para 2429, um teste de reforço a mais que o previsto; medido pelo `@qa`: a forma do (1) no `ci.yml`, no `deploy-edge-function.yml`, no `backup-restore-test.yml` e no `schema-drift.yml` reprova na cabeça e passa na base; 0 continuação aceita em 12000 formas geradas e lidas pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0; 71 mutantes aplicados, 60 mortos, QK7 e QK7dq entre eles; vivos M24 e cinco próprios equivalentes, `Q1b` e `QT2` do limite declarado e três lacunas low na B-126). Média prioridade (pelo (1)) | `@sm` `@po` `@dev` `@qa` | B-95 | 0,15 d (palpite, não medido) | a continuação do `node-version` e do `persist-credentials` reprova com mensagem que diz o arquivo, a linha e o conserto; os mutantes QK7 e QK7dq do gate da `REL-FIX-073` morrem; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; no CI do PR, o total do "Quality Gates" é o da base do main mais 65 e "Piso de cobertura: OK."; lint, typecheck e test verdes |
| B-123 | Guardrails de texto dos workflows, continuação de valor em outras chaves que os testes leem só na linha (achado do `@po` na validação da `REL-FIX-079`, B-121, D6), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Medido pelo `@po` em cópia de `79157ae` (PyYAML 6.0.3; arquivo 529/529 com o protótipo do `@sm`): o item `- project: chromium-tablet-smoke` do include de `e2e-cross-browser` no `ci.yml`, seguido de uma linha mais recuada com `x`, é lido como `chromium-tablet-smoke x` e o G4 da `REL-FIX-004` passa; `shell: bash` de `defaults.run` do job `e2e-public`, seguido de uma linha mais recuada com `-e {0}`, é lido como `bash -e {0}` e o teste da `REL-FIX-002` (`defaults.run.shell: bash`) passa. O `shell:` por passo (G5) não foi medido; como o GitHub Actions lê esses valores não foi conferido. Conserto candidato: estender a regra da `REL-FIX-079` (janela até a primeira linha seguinte que não seja em branco nem comentário; separador CR, U+0085, U+2028 ou U+2029 reprova; recuo maior que o da chave reprova) a `project:` depois de `- ` e a `shell:`, com fontes e mutantes próprios, sem afrouxar os testes de hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-121 | 0,15 d (palpite, não medido) | a continuação de `- project:` e de `shell:` reprova com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
| B-126 | Guardrails de texto dos workflows, achados do gate da `REL-FIX-079` (B-121) que não são continuação, só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts` (gate `docs/qa/gates/REL-FIX-079-guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.yml`, medido pelo `@qa` em cópia de `b8469e7`; decisão do `@po` pós-gate na story `REL-FIX-079`). (1) SEC-RF79-01 (média, anterior à B-121: passa também em `dbbffd5`): G2 e G3 da `REL-FIX-004` tiram o comentário de fim de linha por espaço seguido de `#`, mas o espaço do JavaScript inclui espaços Unicode que o YAML não trata como espaço; `persist-credentials: false` seguido de U+00A0 e `# c` na mesma linha, no primeiro checkout do `ci.yml`, é lido pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0, sem erro, como o texto `false`, U+00A0, `# c`, e `node-version: 22.18.0` seguido de U+202F, `#`, duas barras verticais e `<19` como esse texto inteiro; os testes de `tests/unit/guardrails` passam (908/908; 843/843 em `dbbffd5`); medidos U+00A0, U+1680, U+2000, U+202F, U+205F e U+3000 (com U+000B e U+000C o PyYAML recusa e o `yaml` 2.9.0 lê o texto); efeito prático não demonstrado (o `actions/checkout` só liga a persistência com `true`; como o `actions/setup-node` trata o texto não foi conferido); a `shellValue` do G5 tira o comentário do mesmo jeito (não medido). (2) SEC-RF79-02 (low, teórico): a chave em outra caixa ao lado da certa (`PERSIST-CREDENTIALS: true` depois de `persist-credentials: false`) deixa os 908 testes verdes; os leitores de YAML leem duas chaves, e a página de metadados de ação em `docs.github.com` diz que o nome do input vira variável de ambiente em maiúsculas; qual valor o runner entrega não foi conferido. (3) TEST-RF79-01 (low): mutantes vivos do detector da `REL-FIX-079`: texto aparado só no começo, comentário sem espaço depois de `#` contado como conteúdo, só arquivos `.yml` varridos. (4) TEST-RF79-02 (low, achado do `@dev`): a linha acusada só com espaços e U+00A0 sai vazia na mensagem. Conserto candidato (o `@po` pós-gate da `REL-FIX-079` prefere a forma larga; a story da B-126 mede as duas antes): reprovar, em todo `.github/workflows/*.yml` e `.yaml`, qualquer espaço que o `\s` do JavaScript case e o YAML não trate como espaço (U+000B, U+000C, U+00A0, U+1680, U+2000 a U+200A, U+202F, U+205F, U+3000; o U+FEFF já é acusado pela `REL-FIX-073`), o que cobre também a `shellValue` do G5 sem medir guardrail a guardrail (varredura do `@po` em `b8469e7`: 0 desses caracteres nos 7 workflows, cujo texto fora do ASCII é só letra acentuada, U+00B7, U+2713 e U+2717), ou, se a forma larga der falso positivo medido, a forma estreita do gate (só nas linhas que G2 e G3 leem); e chave de input repetida sem diferença de caixa no `with:` de checkout e setup-node; controle com `#nota`, fonte com espaço no fim da linha acusada e fonte em arquivo `.yaml`; mostrar os espaços Unicode como `<U+XXXX>` na mensagem (muda a mensagem da D1; aprovado pelo `@po` pós-gate da `REL-FIX-079`); sem afrouxar os testes de hoje. Mesmo arquivo que a B-123: uma de cada vez, a B-126 primeiro. Média prioridade (pelo (1): o caractere fica na linha que o guardrail aprova e se parece com espaço ao ler o diff, então a revisão do PR, a defesa de fundo, dificilmente o vê; não sobe para alta porque o efeito no runner não foi demonstrado e o `actions/checkout` só liga a persistência com `true`) | `@sm` `@po` `@dev` `@qa` | B-121 | 0,15 d (palpite, não medido) | as formas de (1) e (2) reprovam com mensagem que diz o arquivo, a linha e o conserto, e cada uma é aceita pelos testes de hoje; os três mutantes de (3) morrem; a mensagem de (4) mostra o caractere; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; no CI do PR, o total do "Quality Gates" é o da base do main mais os testes novos e "Piso de cobertura: OK."; lint, typecheck e test verdes |
```

`[AUTO-DECISION]` Iteração 2 ou mescla → mescla como está (motivo: achados fora da classe da B-121 e anteriores a ela; nenhum bloqueia; a regra da casa manda linha nova).
`[AUTO-DECISION]` Prioridade da SEC-RF79-01 → média (motivo: invisível na revisão, efeito no `setup-node` não conferido; não alta porque o efeito não foi demonstrado e o `checkout` só liga com `true`).
`[AUTO-DECISION]` B-126 separada da B-123 → sim (motivo: outra natureza e outra prioridade; mesmo arquivo, B-126 primeiro).
`[AUTO-DECISION]` Conserto candidato da B-126 → forma larga (arquivo inteiro), com a estreita do gate como recuo se houver falso positivo medido (motivo: cobre G5 e guardrails futuros; 0 desses caracteres nos 7 workflows hoje).
`[AUTO-DECISION]` Mensagem com `<U+XXXX>` para espaços Unicode (TEST-RF79-02) → aprovada para a B-126 (motivo: mesma convenção dos separadores da D1; só acrescenta).

**Não conferido pelo `@po` nesta etapa:** nada foi reexecutado (lint, typecheck, `npm test`, mutantes e as formas da SEC-RF79-01 são do `@dev` e do `@qa`); como o GitHub mostra U+00A0 e afins no diff de um PR; como o runner e o `actions/setup-node` tratam o texto da SEC-RF79-01; o rebase sobre o `main` (COND-RF79-02) e o CI do PR (COND-RF79-01). Medido por mim: só a varredura por caractere dos 7 workflows em `b8469e7` e a contagem de barras das três linhas.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-121 a partir da linha do plano e do gate da `REL-FIX-073` (SEC-RF73-01, TEST-RF73-04, resto do TEST-RF73-03); reproduzido por execução em cópia de `dbbffd5` (479/479, 843/843, 2364; N1, P1 e 13 variantes com os dois leitores; `QK7`, `QK7dq`, `Q1b` e `QT2` vivos); levantamento nos 7 workflows (26 linhas de chave, 0 reprovada); protótipo na cópia (479 → 529; 22 mutantes mortos e 1 vivo equivalente; vermelho do detector vazio 30/529; `eslint`, `tsc` e `npm test` 2414/2414) |
| 2026-12-12 | `@po` (Pax) | Validação: GO 9/10, Draft → Ready. Refeito por execução em cópia de `79157ae`: base 479/479, 843/843, 2364; N1 e P1 com os dois leitores; `QK7`, `QK7dq`, `Q1b` e `QT2` vivos; levantamento dos 7 workflows (26 linhas, 0 achado); protótipo A2 529/529. Ataque ao desenho: 21 formas com separador (CR, U+0085, U+2028, U+2029) passam na A2 e são lidas pelo `yaml` 2.9.0 com valor diferente do literal; D1 troca a regra por janela sem dividir a linha, com separador reprovando (arquivo 543/543, pasta 907/907, `npm test` 2428/2428, 181 `+` e 0 `-`, 27 mutantes mortos e M24 vivo equivalente, vermelho do detector vazio 44/543). D2 a D9 decididas; texto exato, fontes, ACs, mutantes e tarefas ajustados; pendência B-123 (G4 e `defaults.run.shell`, medido) com linha pronta para o plano |
| 2026-12-12 | `@dev` (Dex) | Implementada, Ready → Ready for Review. Vermelho `184c9d6` (44/543), verde `3f6635c` (543/543, texto da D1 sem mudança), reforço `8b6195f` (1 teste, 544/544) para 7 mutantes próprios vivos e não equivalentes. Provas em cópia: N1 (SEC-RF73-01), P1 e variantes no `ci.yml`, `staging.yml`, `deploy-edge-function.yml` e `backup-supabase.yml` reprovam (0 falha em `dbbffd5`). Mutantes: 42 mortos, M24 vivo equivalente, `Q1b`/`QT2` vivos e declarados. Gate local: lint, typecheck, `npm test` 2429/2429 com "Piso de cobertura: OK.", `check:migrations` PASS |
| 2026-12-12 | `@po` (Pax) | Decisão pós-gate (CONCERNS, não bloqueante): mescla como está, sem iteração 2. Achados SEC-RF79-01 (média, mantida; conserto candidato em todo workflow), SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 na linha nova B-126, separada da B-123 (D6, sem mudança), B-126 antes da B-123. Números reais anotados no cabeçalho, no AC9 e no AC13 (544, 908, 2429; base + 65; 195 `+`). Texto final das linhas B-121 (implementada), B-123 e B-126 nesta story e em `closure_proposals` do gate (mais `po_pos_gate`) |
| 2026-12-12 | orquestrador (`@devops`) | PR #150 mesclado (`1d4348e`); CI do PR: run `48987772587` (`pull_request`, cabeça `6f091f5`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2438 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48988740478` (`push`, `1d4348e`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2438 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8497207236` success (15:00 UTC) no commit. Plano atualizado (B-121 concluída; linhas novas B-123 e B-126); anotação de fechamento no gate da REL-FIX-073; Status: Ready for Review → Done |
