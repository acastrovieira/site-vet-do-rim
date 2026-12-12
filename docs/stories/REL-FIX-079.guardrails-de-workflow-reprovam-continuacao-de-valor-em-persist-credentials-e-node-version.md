# REL-FIX-079 — Guardrails de workflow: a continuação de valor em `persist-credentials` e `node-version` reprova, e as fontes `QK7` e `QK7dq` do detector de formas (só teste)

**Status:** Draft
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-12
**Base da medição:** worktree `wt-b121`, branch `local/b121`, base `dbbffd5` (`origin/main`). Node v22.23.5; `web/node_modules` do repositório principal por link. Medido por mim na base: `ci-workflows.test.ts` isolado **479/479** (arquivo de 2408 linhas); pasta `web/tests/unit/guardrails/*.test.ts` **843/843**; `npm test` da raiz do `web/` **2364/2364**, "Piso de cobertura: OK.". Com o protótipo desta story aplicado na cópia: arquivo **529/529**, pasta **893/893**, `npm test` **2414/2414**, "Piso de cobertura: OK.", `eslint` do arquivo e `tsc --noEmit -p .` do `web/` com saída 0 (479 + 50; 843 + 50; 2364 + 50).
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
| `QK7` | `:2001`, `begin()` do ramo da aspa simples vira `fresh = false` | **479/479 (vivo)** | **2 vermelhos** de 529 (`QK7-pc`, `QK7-nv`) |
| `QK7dq` | `:2020`, `begin()` do ramo da aspa dupla vira `fresh = false` | **479/479 (vivo)** | **2 vermelhos** de 529 (`QK7dq-pc`, `QK7dq-nv`) |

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

**Para o (3) (`.replace` no G2 e no G3 originais):**

| Alternativa | Prós | Contras |
|---|---|---|
| **3a** declarar o limite no item (x) do comentário (recomendada) | só linhas de comentário, nenhum teste antigo muda; o `.replace` exige editar o próprio guardrail, que a revisão do PR vê | o limite continua (declarado, não fechado) |
| 3b transformar G2 e G3 em funções chamadas pelos dois lados (o conserto do gate) | fecha a classe: a cópia some | **edita testes antigos** (G2, G3 e o teste `D4, TEST-RF73-03`, cujas contagens e textos dependem do corpo atual); o gate pediu "sem afrouxar" e a linha B-121 não pede refatoração; vira story própria |
| 3c fixar o corpo de G2, G3 e `stepsUsing` por soma de verificação em teste novo | mata `Q1b` e `QT2` sem editar teste antigo | **não prototipado**; qualquer ajuste legítimo (até de comentário) no corpo exige atualizar a soma; mais atrito que valor |

**Recomendação: 3a.** Quem acrescenta um `.replace` ao G2 está editando o guardrail; a defesa é a revisão, como em todo teste.

## Fontes novas e testes novos (texto exato)

Blocos **no fim do arquivo** (depois do último teste da `REL-FIX-075`, `:2408`), exceto as quatro linhas de `QK7`, que entram em `FOLDED_SOURCES` (`:2118-2178`), logo depois de `W3b-nv` (`:2155`), para usar o laço, a D4 e as asserções que já existem. Nenhum caractere invisível literal: U+0085, U+2028 e U+2029 vão como escape `\u{…}` do TypeScript (a forma `\uXXXX` de quatro dígitos virou caractere literal ao colar, duas vezes, ao escrever esta story; a varredura do AC12 é obrigatória). Medido na cópia: arquivo **529/529**. O `@dev` copia o texto e ajusta só o que o `lint` pedir.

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
// de hoje aceitam as duas. Detector por acréscimo que REPROVA a continuação, sem ler o valor: depois de uma linha cuja chave
// é `persist-credentials:` ou `node-version:` (qualquer recuo), a primeira linha que não seja em branco nem comentário
// de linha inteira e tenha recuo MAIOR que o da chave é a acusada. CR, U+0085, U+2028 e U+2029 dividem a linha, como em
// `dupKeyProblems`. Limites no item (x) acima.
type ContinuationProblem = { file: string, line: number, key: string, text: string }

const CONTINUATION_KEY = /^(persist-credentials|node-version):/
const CONTINUATION_SKIP = /^[ \t]*(?:#.*)?$/
const continuationIndent = (text: string) => /^ */.exec(text)?.[0].length ?? 0

function continuationProblems(file: string, source: string): ContinuationProblem[] {
  const lines = source.split('\n').flatMap((physical, index) => physical.split(DUP_KEY_BREAK).map((text) => ({ text, line: index + 1 })))
  return lines.flatMap(({ text }, at) => {
    const key = CONTINUATION_KEY.exec(text.slice(continuationIndent(text)))?.[1]
    if (key === undefined) return []
    const next = lines.slice(at + 1).find((candidate) => !CONTINUATION_SKIP.test(candidate.text))
    if (next === undefined || continuationIndent(next.text) <= continuationIndent(text)) return []
    return [{ file, line: next.line, key, text: next.text.trim().slice(0, 120) }]
  })
}

const CONTINUATION_FIX = 'continuação de valor em chave que um guardrail de texto lê só na linha da chave (REL-FIX-079, B-121): '
  + 'G2 lê "persist-credentials: false" e G3 lê "node-version"; uma linha de baixo mais recuada junta-se ao valor '
  + '("node-version: 22.18.0" mais "|| <19" é lido pelo YAML como o intervalo "22.18.0 || <19"). '
  + 'Conserto: apague a linha de continuação e deixe o valor inteiro na linha da chave; linha em branco e comentário entre a chave e a próxima chave não reprovam. '
  + 'Para uma continuação de propósito, abra uma story que crie a exceção.'

const workflowContinuationProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => continuationProblems(file, readFile(file)))

function assertNoContinuations(problems: ContinuationProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (continuação de "${problem.key}")`).join('\n')}\n${CONTINUATION_FIX}`,
  )
}

test('AC22 (REL-FIX-079): nenhuma chave persist-credentials nem node-version dos workflows tem linha de continuação', () => {
  assertNoContinuations(workflowContinuationProblems(readWorkflow))
})

type ContinuationSource = { id: string, group: 'B' | 'C' | 'FP', file: string, lines: string[], guards: FoldedGuard[], must: number[] }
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
      id: `${variant}-${name}`, group: 'B', file: 'ci.yml', lines: [...head, ...build(key, tail)], guards: guarded ? [guard, 'DUP'] : [], must: [],
    })),
    ...CONT_CONTROLS.map(([variant, build]): ContinuationSource => ({
      id: `${variant}-${name}`, group: 'C', file: 'ci.yml', lines: [...head, ...build(key)], guards: [], must: [],
    })),
  ]),
  { id: 'chave-parecida', group: 'C', file: 'ci.yml', lines: [...FOLDED_NODE, '          node-version-file: .nvmrc', `${CONT_PAD}x`, '          persist-credentials-extra: a', `${CONT_PAD}x`], guards: [], must: [] },
  { id: 'chave-em-comentario', group: 'C', file: 'ci.yml', lines: [...FOLDED_NODE, '          # node-version: 22.18.0', `${CONT_PAD}x`], guards: [], must: [] },
  { id: 'valor-entre-aspas', group: 'C', file: 'ci.yml', lines: [...DUP_NODE, "          cache: 'npm'"], guards: [], must: [] },
  { id: 'staging', group: 'B', file: 'staging.yml', lines: [...FOLDED_CO, DUP_PC, `${CONT_PAD}x`], guards: ['G2', 'DUP'], must: [] },
  { id: 'corpo-de-run-nv', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        run: |', '          node-version: x', `${CONT_PAD}y`], guards: [], must: [] },
  { id: 'corpo-de-run-pc', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        run: |', '          persist-credentials: x', `${CONT_PAD}y`], guards: [], must: [] },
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
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, DUP_PC, `${CONT_PAD}c'`, ...FOLDED_NODE, FOLDED_NV, long])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoContinuations(workflowContinuationProblems(read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 5}: c' (continuação de "persist-credentials")\n`
      const second = `.github/workflows/ci.yml:${start + 10}: ${'y'.repeat(120)} (continuação de "node-version")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(!message.includes('y'.repeat(121)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(second) < message.indexOf('Conserto: apague'), `conserto antes das linhas: ${message}`)
      assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
      assert.equal(message.split('Conserto: apague').length, 2, `conserto repetido: ${message}`)
      return true
    },
  )
})
```

### Fontes de burla (grupo B), texto exato e "hoje" medido

Cada variante vale para as **duas** chaves. Linha da chave: `pc` = 10 espaços e `persist-credentials: false`; `nv` = 10 espaços e `node-version: 22.18.0` (sem aspas). Continuação (`CONT_PAD`) = **12 espaços**; texto `tail`: `pc` = `c'`, `nv` = `|| <19`. Cada fonte vem depois de `FOLDED_CO` (`pc`) ou `FOLDED_NODE` (`nv`), os três primeiros passos de `DUP_CO`/`DUP_NODE`, e é acrescentada ao fim do `ci.yml` em memória. **Hoje:** os seis detectores de texto (`usesProblems`, `escapeKeyProblems`, `yamlRefProblems`, `dupKeyProblems`, `foldedFormProblems`, `tagProblems`) devolvem 0 e a cópia de G2/G3 (`foldedGuardAccepts`) aceita, em todas as 26 fontes `pc` e `nv`, **exceto** `U+0085-pc` (G2 reprova hoje) e `U+0085-nv` (G3 reprova hoje); por isso essas duas ficam sem `guards` (como `CRLF` e `CR-COMENT` da `REL-FIX-073`). A regra reprova a linha de continuação em **todas**.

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

Mais `staging` (grupo B, arquivo `staging.yml`): `FOLDED_CO`, `DUP_PC` e `x` com 12 espaços (prova que a varredura cobre os 7 arquivos e que `file` do problema é o da fonte). Total de burlas: 13 × 2 + 1 = **27**, mais as 4 de `QK7` (grupo B de `FOLDED_SOURCES`).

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

Controles únicos: `chave-parecida` (`          node-version-file: .nvmrc` e `x` com 12 espaços; depois `          persist-credentials-extra: a` e `x` com 12 espaços: o nome tem de acabar nos dois-pontos), `chave-em-comentario` (`          # node-version: 22.18.0` e `x` com 12 espaços) e `valor-entre-aspas` (`          node-version: '22.18.0'` e `          cache: 'npm'`, a forma real). Falsos positivos fixados (a regra é de texto): `corpo-de-run-nv` (`        run: |`, `          node-version: x`, `y` com 12 espaços) e `corpo-de-run-pc` (idem com `persist-credentials: x`). Nenhum aparece em workflow de hoje.

Nos 15 controles, A1 e A2 dão 0 achado; A3 dá 4 falsos positivos (`comentario-recuado-e-irma-*` e `comentario-na-coluna-0-*`).

## Texto novo do item (x) do comentário (só linhas `+`)

Acrescentar logo depois da linha `//     forma de qualquer modo, então não depende da resposta.` (`:764`), antes da linha em branco que abre `workflowJobs`; nenhuma linha existente muda:

```ts
//     REL-FIX-079 (B-121; SEC-RF73-01 do gate da REL-FIX-073): o teste REL-FIX-079 (AC1) (`continuationProblems`)
//     reprova, em todo `.github/workflows/*.yml` e `.yaml`, a linha de continuação de `persist-credentials:` e de
//     `node-version:` (qualquer recuo): depois da linha da chave, a primeira linha que não seja em branco nem
//     comentário de linha inteira e tenha recuo MAIOR que o da chave é a acusada. G2 e G3 leem só a linha da chave
//     e a de baixo junta-se ao valor (`node-version: 22.18.0` e `|| <19` embaixo é lido como o intervalo
//     "22.18.0 || <19"). CR, U+0085, U+2028 e U+2029 dividem a linha, como em `dupKeyProblems` (a linha acusada é
//     a da continuação, contada por LF). NÃO é lido: o valor; outras chaves que os guardrails leem só na linha
//     (`shell:` do G5, `- project:` do G4); linha só com tabulação no recuo (YAML inválido nos dois leitores).
//     Falso positivo aceito (falha alto; conserto: reescrever a linha): linha de corpo de `run: |` que comece
//     pela chave e seja seguida de linha mais recuada. Como o `actions/checkout` e o `actions/setup-node` leem o
//     valor só foi lido o código dos SHAs fixados; como o runner monta o texto do YAML NÃO foi conferido, e a
//     regra reprova a forma de qualquer modo.
//     Limite do TEST-RF73-03 (declarado na REL-FIX-079): a cópia de G2 e G3 em `foldedGuardAccepts` é presa aos
//     originais por texto (teste REL-FIX-073 (D4, TEST-RF73-03)); acrescentar ao valor, no G2 ou no G3 original,
//     uma chamada que mude o que ele aceita (`.replace('18.0.0', floor)`, `.replace(': true', ': false')`) mantém
//     as expressões e as contagens e deixa o arquivo verde. Fechar isso é fazer G2 e G3 chamarem funções que a
//     cópia também chama, o que edita testes antigos e fica fora da REL-FIX-079; quem mexe no G2 ou no G3 é visto
//     na revisão do PR.
```

## Mutantes que `@dev` e `@qa` devem matar

Medido na cópia com o protótipo (529 testes; cada mutante em trecho único com contagem 1 conferida por script; arquivo rodado inteiro e restaurado depois de cada um). Todos têm 0 vermelho no código real.

| # | Mutação | Vermelhos | Morre por |
|---|---|---|---|
| **QK7** | `foldedScan`, ramo da aspa simples: `begin()` vira `fresh = false` (`:2001`) | 2/529 | `QK7-pc`, `QK7-nv` |
| **QK7dq** | `foldedScan`, ramo da aspa dupla: `begin()` vira `fresh = false` (`:2020`) | 2/529 | `QK7dq-pc`, `QK7dq-nv` |
| **M1** | o comentário de linha inteira não é pulado | 2/529 | `comentario-recuado-e-irma-pc`, `-nv` |
| **M2** | o comentário encerra a busca (leitura "A" sem pular comentário) | 2/529 | `comentario-no-meio-pc`, `-nv` |
| **M3** | só a linha seguinte é olhada (nem branco nem comentário pulados) | 6/529 | `branco-*`, `branco-com-espaco-*`, `comentario-recuado-e-irma-*` |
| **M4** | recuo igual também reprova (`<=` vira `<`) | 45/529 | os 7 workflows reais e as fontes |
| **M5** | exige recuo maior que o da chave mais 1 | 2/529 | `recuo-mais-um-pc`, `-nv` |
| **M6** | só LF divide a linha | 8/529 | `CR-*`, `U+2028-*`, `U+2029-*`, `U+0085-*` |
| **M7** | a chave `persist-credentials` sai da expressão | 16/529 | as 13 `pc`, `staging`, `corpo-de-run-pc` e a mensagem |
| **M8** | a chave `node-version` sai da expressão | 15/529 | as 13 `nv`, `corpo-de-run-nv` e a mensagem |
| **M9** | a expressão da chave sem os dois-pontos | 1/529 | `chave-parecida` |
| **M10** | a chave vale em qualquer lugar da linha (sem `^`) | 1/529 | `chave-em-comentario` |
| **M11** | acusa a linha da chave, não a da continuação | 1/529 | teste da mensagem |
| **M12** | número de linha contado de 0 | 1/529 | teste da mensagem |
| **M13a, M13b** | texto da linha sem `trim()` (a); sem o corte em 120 (b) | 1/529 cada | teste da mensagem |
| **M14** | arquivo acusado sempre `ci.yml` | 1/529 | `staging` |
| **M15** | só o `ci.yml` varrido | 1/529 | `staging` |
| **M16** | linha em branco só se vazia (sem espaço) | 2/529 | `branco-com-espaco-pc`, `-nv` |
| **M17** | mensagem sem o conserto | 1/529 | teste da mensagem |
| **M18** | `chave: valor` na continuação não conta | 2/529 | `chave-valor-pc`, `-nv` |
| **M19** | mensagem sem a frase da exceção | 1/529 | teste da mensagem |
| **M20** | problemas unidos sem quebra de linha | 1/529 | teste da mensagem |

**Vivo e equivalente nas fontes, para o `@qa` não perder tempo:** `continuationIndent` contando TAB como recuo (`/^[ \t]*/` no lugar de `/^ */`) fica **0/529** (vivo): a fonte `tabulacao` tem 12 espaços antes do TAB. Uma linha só com TAB no recuo é YAML inválido nos dois leitores (PyYAML `ScannerError`; `yaml` 2.9.0 `TAB_AS_INDENT`, valor `22.18.0` intacto) e fica fora (Riscos, Fora de escopo). `DUP_KEY_BREAK` é constante compartilhada: não mutá-la aqui (afeta `dupKeyProblems` e `foldedFormProblems`).

**Vermelho antes do verde (T1 do TDD):** com as fontes e o teste da mensagem escritos **antes** do detector (corpo de `continuationProblems` devolvendo `[]`, medido): **30 vermelhos de 529** (as 27 fontes de burla, os 2 falsos positivos fixados e o teste da mensagem); ficam verdes os 15 controles, o teste dos 7 workflows e as quatro `QK7` (o código real do `foldedScan` já as acusa; elas só ficam vermelhas com o mutante).

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape `\u{…}`.

1. **AC1 (detector).** `continuationProblems(file, source)` devolve uma entrada (`file`, `line` contada de 1 e física por LF, `key`, `text` aparado e cortado a 120) para a linha de continuação de cada linha cuja chave, depois do recuo de espaços, seja `persist-credentials:` ou `node-version:` (os dois-pontos colados no nome): a **primeira** linha seguinte que não seja em branco (só espaço e tabulação) nem comentário de linha inteira (`#` depois de espaço e tabulação), quando o recuo dela, contado em espaços, é **maior** que o da chave. CR, U+0085, U+2028 e U+2029 dividem a linha como em `dupKeyProblems`. Nenhuma linha é pulada além de em branco e comentário (nem corpo de `run:`). Fica vermelho com M1 a M20.
2. **AC2 (burlas).** As 27 fontes de burla `<variante>-pc`, `<variante>-nv` (13 variantes × 2) e `staging`, e as quatro de `QK7`/`QK7dq` (`FOLDED_SOURCES`), reprovam: `workflowContinuationProblems` (ou `workflowFoldedProblems`) acusa **ao menos uma linha dentro da fonte** e **nenhuma fora dela**, no arquivo da fonte; as com `guards` (todas, menos `U+0085-pc` e `U+0085-nv`) têm de ser **aceitas hoje** pela cópia de G2 ou G3 e pelo detector de chave repetida (a burla engana o guardrail de hoje: asserção dentro do teste).
3. **AC3 (mensagem; lição do Q15 da `REL-FIX-074`).** Teste `REL-FIX-079 (AC3)`: a falha de `assertNoContinuations` sobre duas continuações (uma de `persist-credentials`, uma de `node-version` com mais de 120 caracteres) lista as **duas** linhas como `.github/workflows/ci.yml:<linha>: <texto aparado a 120> (continuação de "<chave>")` seguida de `\n`, **na ordem**, ambas **antes** do conserto (`Conserto: apague`), uma vez só, com a frase "abra uma story que crie a exceção". Fica vermelho com M11, M12, M13a, M13b, M17, M19 e M20.
4. **AC4 (os 7 workflows reais e controles).** `AC22 (REL-FIX-079)`: `assertNoContinuations(workflowContinuationProblems(readWorkflow))` verde sobre os 7 **sem editar workflow** (0 achado, medido). Os 15 controles passam (`[]`). Fica vermelho com M4, M9 e M10.
5. **AC5 (falsos positivos aceitos e fixados).** `corpo-de-run-nv` e `corpo-de-run-pc` reprovam (a regra é de texto; o limite é declarado, AC8); nenhum aparece em workflow de hoje.
6. **AC6 (os mutantes morrem).** Cada mutante da tabela é aplicado **um por vez** em cópia do repositório inteiro e deixa vermelho o teste da última coluna (o `@dev` registra `falhou/total` e o nome; o `@qa` refaz e tenta mutantes próprios); com o código real, verde. `QK7` e `QK7dq` morrem pelas fontes novas.
7. **AC7 (nada existente muda).** O detector novo **não** é chamado nos laços de `USES_SOURCES`, `ESCAPE_SOURCES`, `YAML_REF_SOURCES`, `DUP_KEY_SOURCES`, `FOLDED_SOURCES` nem `TAG_SOURCES`; os testes de `REL-FIX-004`, `026`, `030`, `039`, `073`, `074` e `075` seguem sem afrouxar. As quatro linhas de `QK7` em `FOLDED_SOURCES` são **acréscimo** (o laço e a D4 existentes as usam).
8. **AC8 (comentário de limites).** O item (x) ganha o texto do bloco acima (regra, divisão por CR e U+2028, o que não é lido, o falso positivo aceito, "como o runner lê NÃO foi conferido", e o limite do TEST-RF73-03). Só linhas `+`.
9. **AC9 (nada removido, pulado nem afrouxado).** `git diff -U0 dbbffd5` do arquivo mostra **só linhas `+`** (medido no protótipo: 146 `+`, 0 `-`); nenhum `skip`, `todo` ou `only`; os 479 testes de hoje seguem com os mesmos nomes; as contagens só crescem: arquivo **479 → 529**, pasta **843 → 893**, `npm test` **2364 → 2414** se nada entrar antes (medir de novo antes de começar).
10. **AC10 (nenhum falso positivo novo).** Os 7 workflows reais seguem com 0 achado em todos os testes de hoje; nenhum arquivo de `.github/workflows/` muda.
11. **AC11 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; o pacote `yaml` **não** entra; `guardrails-sem-import.test.ts` verde sem edição.
12. **AC12 (escopo e higiene).** `git diff --stat dbbffd5` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste. **Nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria: Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000; a story e o teste dão 0).
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 50.

## Tarefas (ordem TDD)

- [ ] **T1.** Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-073` (SEC-RF73-01, TEST-RF73-03 e 04, `proprios_do_qa`) e, em `ci-workflows.test.ts`, `:611-613` e `:723-764` (itens (ii) e (x)), `:867-899` (G2, G3), `:1723-1772` (`DUP_KEY_BREAK`, `dupKeyProblems`), `:1960-2042` (`foldedScan`), `:2098-2109` e `:2228-2266` (a cópia e a amarração), `:2291-2408` (o bloco da `REL-FIX-075`, o modelo).
- [ ] **T2.** Base: medir o arquivo (479), a pasta (843) e o `npm test` (2364) na cabeça do worktree **antes** de editar; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [ ] **T3 (vermelho).** Escrever as quatro linhas de `QK7` e o bloco (fontes, laços e teste da mensagem) com `continuationProblems` devolvendo `[]`; ver **30 vermelhos de 529** (27 burlas, 2 falsos positivos e a mensagem) (AC2, AC3, AC5).
- [ ] **T4 (verde).** Implementar `CONTINUATION_KEY`, `CONTINUATION_SKIP` e `continuationProblems` (AC1); arquivo 529/529; os 7 workflows com 0 achado (AC4, AC10).
- [ ] **T5 (comentário).** Item (x) (AC8); registrar o número de linhas `+` e `-` (AC9).
- [ ] **T6 (mutantes).** Aplicar `QK7`, `QK7dq`, M1 a M20 (um por vez, cópia do repositório inteiro, contagem 1 por script); registrar `falhou/total` e o nome do teste; apagar a cópia (AC6).
- [ ] **T7.** Conferir AC7 a AC13 (`git diff -U0`, contagens, workflows sem diff, varredura de invisíveis, `lint`, `typecheck` e `test` da raiz); marcar caixas, File List, Dev Agent Record e Change Log.

## Riscos

1. **Mesmo arquivo e mesmo item (x) que a `REL-FIX-073`, `074` e `075`.** As três estão no `main`; esta story só **acrescenta** (um parágrafo no item (x), quatro linhas em `FOLDED_SOURCES`, um bloco no fim). Conflito textual possível só se outra story acrescentar ao fim do arquivo antes: refazer o rebase e medir de novo (AC9).
2. **Falso positivo no corpo de `run: |` ou de heredoc.** Uma linha de script que comece pela chave (`node-version: 18` num `echo`/`cat <<EOF`) seguida de linha mais recuada reprova. Hoje 0 nos 7; a falha é alta e diz o conserto (reescrever a linha). Fixado em `corpo-de-run-nv` e `corpo-de-run-pc`; alternativa de pular corpo de bloco **não** foi medida (duplicaria a lógica do `foldedFormProblems`; ver D2).
3. **Caractere invisível ao escrever as fontes.** as formas de quatro dígitos de U+2028 e U+2029 viraram caractere literal ao colar (aconteceu duas vezes ao preparar esta story); o protótipo usa `\u{2028}`, `\u{2029}` e `\u{0085}`. A varredura do AC12 é obrigatória.
4. **Os dois leitores discordam em formas de YAML inválido** (`comentario-no-meio`, `comentario-de-fim`, `chave-valor`, `tabulacao`): o PyYAML recusa; o `yaml` 2.9.0 acusa erro e ainda entrega um valor. A regra reprova as quatro de qualquer jeito (falhar fechado); o que o runner do GitHub faz com YAML inválido **não foi conferido**.
5. **`DUP_KEY_BREAK` compartilhada** com `dupKeyProblems` e `foldedFormProblems`: mudar a constante muda os três detectores.
6. **A regra olha só o nome da chave.** `shell:` (G5) e `- project:` (G4) são lidos pelos guardrails de forma parecida (a linha da chave); **não medi** se uma continuação também os engana. Fica fora (D6).
7. **O protótipo não é a implementação.** O `@dev` escreve a dele e mede.

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml` e em `web/src`.
- **Ler** o valor ou resolver o intervalo de versões (a regra reprova a forma, não a interpreta).
- Transformar G2 e G3 em funções chamadas pelos dois lados (3b) e a soma de verificação (3c): o limite fica declarado no item (x) (D3).
- Outras chaves lidas por linha (`shell:` do G5, `- project:` do G4, `uses:`, que a `REL-FIX-030` já cobre com a regra "próxima linha não em branco tem de ser chave ou item") e outros YAML (`.github/actions/`, `dependabot.yml`, ruleset).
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
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Quatro linhas de `QK7`/`QK7dq` em `FOLDED_SOURCES`; bloco no fim: `CONTINUATION_KEY`, `CONTINUATION_SKIP`, `continuationProblems`, `CONTINUATION_FIX`, `workflowContinuationProblems`, `assertNoContinuations`, teste `AC22 (REL-FIX-079)`, tabelas `CONT_KEYS`, `CONT_VARIANTS`, `CONT_CONTROLS`, `CONT_SOURCES`, laço das fontes e teste da mensagem; parágrafo novo no item (x) do comentário. Só linhas `+`. |
| `docs/stories/REL-FIX-079.guardrails-de-workflow-reprovam-continuacao-de-valor-em-persist-credentials-e-node-version.md` | Esta story (status, tarefas, File List, Dev Agent Record e Change Log) |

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

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-121 a partir da linha do plano e do gate da `REL-FIX-073` (SEC-RF73-01, TEST-RF73-04, resto do TEST-RF73-03); reproduzido por execução em cópia de `dbbffd5` (479/479, 843/843, 2364; N1, P1 e 13 variantes com os dois leitores; `QK7`, `QK7dq`, `Q1b` e `QT2` vivos); levantamento nos 7 workflows (26 linhas de chave, 0 reprovada); protótipo na cópia (479 → 529; 22 mutantes mortos e 1 vivo equivalente; vermelho do detector vazio 30/529; `eslint`, `tsc` e `npm test` 2414/2414) |
