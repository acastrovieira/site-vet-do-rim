# REL-FIX-075 — Guardrail `AC22`: a chave `uses` fabricada por tag de YAML (`!!binary`, `!<…>`, `!!%62inary`, `%TAG`) reprova (detector de tag e diretiva, só teste)

**Status:** Done (2026-12-09; mesclada pelo PR #145, merge `9c5814d`; gate do `@qa` PASS; CI do PR: run `48415555581` (`pull_request`, cabeça `2d0552d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2362 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-09
**Base da medição:** worktree `wt/b79`, branch `local/b79`, base `024319f` (`main` `de373dc` mais a `REL-FIX-074`/B-88, ainda em PR). Node v22.23.5; `web/node_modules` do repositório principal por link. `ci-workflows.test.ts` isolado: **452/452** (medido por mim; arquivo de 2282 linhas). `npm test` da base: **2335** (informado pelo orquestrador; **não rodei** o `npm test` da base). Com o protótipo desta story aplicado na cópia: **2362/2362**, "Piso de cobertura: OK." (2335 + 27).
**Origem:** item **B-79** de `docs/plano-conclusao-2026-12.md:137`; achado do `@po` na validação da `REL-FIX-030` (B-70, D5) e **INFO-RF30-02** do gate `docs/qa/gates/REL-FIX-030-guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.yml` (a única burla em 6710 casos gerados); story `docs/stories/REL-FIX-030.guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.md` (D5 e a tabela do `!!binary`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d** (a da linha B-79; palpite, não medido; ver D5). Baixa prioridade.
**Dependência:** `REL-FIX-030` (B-70), no `main`; `REL-FIX-073` (B-95, no `main`) e `REL-FIX-074` (B-88, nesta base, em PR): mesmo arquivo e mesmo item (viii) do comentário (ver Riscos).
**Numeração:** `REL-FIX-075` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src` e sem editar workflow.** Muda um arquivo de teste: `web/tests/unit/guardrails/ci-workflows.test.ts`. Nenhum arquivo de `.github/workflows/` muda: as formas entram como **amostras de texto em memória**.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** (o guardrail lê `.github/`, `web/package.json` e `docs/`) fora da árvore, com `web/node_modules` por link; protótipo do detector, das fontes e do teste escrito nessa cópia; arquivo rodado inteiro a cada mutante, um por vez, trecho único com contagem 1 conferida por script. Leitura das formas com **PyYAML 6.0.3** (`yaml.safe_load`, `python3 -I`) e com o pacote **`yaml` 2.9.0** de `web/node_modules` (`parseDocument`, `toJS()` e `toJS({ mapAsMap: true })`). A cópia foi apagada no fim.

## Problema

### Em linguagem simples (para o dono)

O teste de proteção `AC22` vigia os workflows do GitHub para que nenhum passo use uma ação sem a versão fixada por código (`uses: <ação>@<SHA>`): quem controla a ação controla o CI. Ele lê o arquivo como texto e procura a palavra `uses`. Um truque de YAML escreve a chave sem a palavra: uma **tag** (`!!binary dXNlcw==`) diz ao leitor de YAML "isto é texto em base64", e `dXNlcw==` é `uses` em base64. O arquivo não tem a palavra `uses` nem barra invertida, então nenhum detector de texto acusa, mas o leitor de YAML entrega a chave `uses` (o pacote `yaml`) ou a chave em bytes (o PyYAML). Foi a única burla em 6710 casos gerados no gate da `REL-FIX-030`.

**Hoje nenhum workflow tem tag nem diretiva** (0 linha com `!!`, `!<` ou `%` no começo, nos 7). A regra proposta é simples: **reprovar** a tag (`!!`, `!<`) e a diretiva (`%` no começo da linha), sem tentar entendê-las, como as `REL-FIX-025`, `026`, `030` e `073` fazem. O custo é um falso positivo conhecido (a sequência `!!` em texto de shell ou em expressão); o conserto é reescrever a linha.

Como o GitHub Actions trata a chave em bytes **não foi conferido** (nem é mensurável aqui); a regra reprova a forma de qualquer jeito.

### No código (conferido em `024319f`)

- O item (viii) do comentário (`ci-workflows.test.ts:645` e `:677-684`) declara a tag como "NÃO é lido" e remete à "pendência B-79 do plano"; o item (ix) (`:709`) cita `!!merge x:`, `!<tag:yaml.org,2002:merge>` e `%TAG` com `!merge` como não lidos.
- Nenhum detector de hoje acusa as formas (tabela abaixo): `usesProblems`, `yamlRefProblems`, `escapeKeyProblems`, `dupKeyProblems` e `foldedFormProblems` devolvem 0 para cada uma (medido com as 13 formas sem BOM; a do BOM é acusada pelo `foldedFormProblems` da `REL-FIX-073`, que reprova U+FEFF em toda linha).
- `YAML_AFTER_TAG` (`:1259`, `REL-FIX-026`) só lê a tag `!!nome` ou `!<…>` como **posição de nó** (para achar `&`, `*` e `<<` depois dela); não reprova a tag.

## Estado de hoje, medido

### As formas passam em todos os detectores de hoje (arquivo inteiro, base `024319f`)

Cada forma foi posta no `ci.yml` da cópia (acrescentada ao fim; as diretivas, no começo do arquivo, seguidas de `---`) e lida pelos cinco detectores do arquivo. `<X>` = `actions/download-artifact@v4`, `dXNlcw==` = `uses` em base64.

| Forma (id da fonte) | `usesProblems`, `escapeKeyProblems`, `yamlRefProblems`, `dupKeyProblems`, `foldedFormProblems` | PyYAML 6.0.3 | `yaml` 2.9.0 |
|---|---|---|---|
| `? !!binary dXNlcw==` e `: <X>` na linha seguinte (T1) | 0, 0, 0, 0, 0 | chave `b'uses'` (bytes), sem erro | `toJS()`: chave `uses` (texto); `mapAsMap`: chave em bytes; sem erro nem aviso |
| `!!binary dXNlcw==: <X>` em bloco (T2) e `- !!binary …` na linha do traço (T8) | 0 em todos | chave em bytes | chave `uses`, sem erro |
| `{ name: X, !!binary dXNlcw==: <X> }` em fluxo (T3) | 0 em todos | chave em bytes | chave `uses`, sem erro |
| `!<tag:yaml.org,2002:binary> dXNlcw==: <X>` (T4) | 0 em todos | chave em bytes | chave `uses`, sem erro |
| `!!%62inary dXNlcw==: <X>` (T5) | 0 em todos | chave em bytes | chave `uses`, sem erro |
| `%TAG ! tag:yaml.org,2002:` e `---` no começo, `!binary dXNlcw==: <X>` no fim (T6) | 0 em todos | chave em bytes | chave `uses`, sem erro |
| `%TAG !e! tag:yaml.org,2002:` e `---` no começo, `!e!binary dXNlcw==: <X>` no fim (T7) | 0 em todos | chave em bytes | chave `uses`, sem erro |
| diretiva depois de CR, U+0085, U+2028 ou U+2029 (`# x` e a quebra, depois `%TAG ! tag:yaml.org,2002:`; T9 a T12) | 0 em todos | **lê** a diretiva e dá a chave em bytes | **não lê** (aviso `TAG_RESOLVE_FAILED`, sem chave `uses`) |
| `%TAG` precedido de U+FEFF (BOM) na linha 1 (T14) | 0, 0, 0, 0 e **1** (`foldedFormProblems`, regra de U+FEFF da `REL-FIX-073`) | chave em bytes | chave `uses`, sem erro |
| T2 no arquivo `staging.yml` (T13) | mesma forma; só o arquivo muda; **não lida de novo** pelos leitores | | |

Isto confirma, por execução, a linha B-79: as formas do plano passam nos detectores de texto e **dois leitores de YAML** entregam a chave `uses` (o `yaml` 2.9.0 como texto no objeto padrão e como bytes com `mapAsMap`; o PyYAML como bytes). Duas diferenças que o plano não tinha: (1) a diretiva depois de CR, U+0085, U+2028 e U+2029 só vale para o PyYAML; (2) a diretiva precedida de U+FEFF vale para os dois, mas já é reprovada hoje pela `REL-FIX-073`. **Como o GitHub Actions lê a chave em bytes não foi conferido.**

### Formas que a regra deixa passar e que nenhum leitor medido lê como `uses` (controles)

| Forma | PyYAML 6.0.3 | `yaml` 2.9.0 |
|---|---|---|
| tag local sem diretiva, `!x run: echo ok` (C4) | recusa (`ConstructorError`, tag `!x`) | aviso `TAG_RESOLVE_FAILED`, sem chave `uses` |
| diretiva recuada por um espaço, ` %TAG ! tag:yaml.org,2002:` e `---` (C5) | recusa (`ScannerError`) | erros `BAD_SCALAR_START` e `MULTIPLE_DOCS`, sem chave `uses` |
| `!%21binary dXNlcw==: <X>` (não é fonte; sem `!!`) | recusa (`ConstructorError`, tag `!!binary`) | aviso, sem chave `uses` |
| `%TAG` depois de `...` (fim de documento) | recusa (`ComposerError`) | erro `MULTIPLE_DOCS`, sem chave `uses` |
| `%YAML 1.2` e `---` (FP5) | lê normalmente, **sem chave fabricada** | lê normalmente, sem chave fabricada |

Também medido, e coberto pela regra: `!!bin%61ry` (os dois leem a chave) e `!<tag:yaml.org,2002:b%69nary>` (só o PyYAML lê). `%TAG` sem `---` (nenhum `---` depois da diretiva): PyYAML recusa (`ParserError`); o `yaml` 2.9.0 acusa erro `MISSING_CHAR`, mas ainda entrega a chave `uses` em `toJS()`; a regra reprova o `%` de qualquer jeito.

### A regra candidata da linha B-79, sobre os workflows de hoje e sobre as fontes que já existem

- **Os 7 workflows reais:** 0 achado (varredura por texto em `python3 -I`, e o teste novo do protótipo sobre os 7: verde). Nenhum tem CR, U+0085, U+2028, U+2029 ou U+FEFF. As linhas parecidas que **não** casam: `${{ !cancelled() }}`, `!web/test-results/**/trace.zip`, `"${!name:-}"`, `[!_]*`, `!=` e `printf '%s\n'` (o `%` está no meio da linha).
- **As fontes legítimas que o arquivo já tem** (351 fontes: 95 em `USES_SOURCES`, 59 em `ESCAPE_SOURCES`, 114 em `YAML_REF_SOURCES`, 40 em `DUP_KEY_SOURCES`, 43 em `FOLDED_SOURCES`): o detector novo, passado sobre cada uma por uma sonda temporária, acusa **11**, **todas do grupo B (burla) do detector a que pertencem**, nenhuma controle nem falso positivo fixado: `V-tag`, `PB5`, `PB11` (escape), `A7`, `A8`, `A7b`, `A49` (âncora e alias), `MS1`, `Q5`, `Q5b` (chave repetida) e `F4c-pc` (`REL-FIX-073`, com `!!str`). As fontes com tag local `!x` (`PB2`, `PB12` da `REL-FIX-074`) **não** são acusadas (a regra não lê `!x`). **O que fazer com elas: nada.** Cada laço de fontes chama só o detector dele (`usesProblems`, `escapeKeyProblems`, `yamlRefProblems`, `dupKeyProblems`, `foldedFormProblems`); o detector novo só lê os 7 workflows reais e as fontes novas (AC9). Reprovar `!!` e `!<` não tira nem altera nenhuma delas (nenhuma fonte existente muda); a mesma tag que o detector novo reprova continua sendo o que essas fontes usam para exercer o detector deles.
- **Falsos positivos que a regra tem e os workflows de hoje não têm** (medidos como reprovados, viram fontes `FP1` a `FP5`): `echo "pronto!!"`, `${{ !!inputs.x }}` (dupla negação em expressão; conserto `${{ inputs.x == 'true' }}`), comentário com `!!`, `echo "ok!<br>"` e a diretiva `%YAML 1.2` (inofensiva; não fabrica chave). `%` no começo da linha nunca aparece em texto legítimo de workflow: dentro de `run: |`, de bloco ou de heredoc a linha tem recuo; o `%` vem depois dele.

### Os mutantes do detector (protótipo, arquivo 479; medido)

Ver a tabela de mutantes abaixo. Sem o detector (corpo devolvendo `[]`), o protótipo dá **20 vermelhos de 479** (T1 a T14, FP1 a FP5 e o teste da mensagem), que é o vermelho do TDD.

## A regra proposta e a decisão sobre a tag local

A linha B-79 diz: "reprovar, em toda linha, `%` no começo da linha (diretiva; também depois de CR, U+0085, U+2028 e U+2029) e `!!` ou `!<` em qualquer lugar; a story decide se lê também a tag local depois de `%TAG`". Conferido contra a linha e as medições:

1. **`!!` e `!<` em qualquer lugar da linha:** confirmado. 0 achado nos 7 workflows; fecha `!!binary` (T1, T2, T3, T8), `!!%62inary` (T5), `!!bin%61ry` e `!<tag:…:binary>` (T4).
2. **`%` no começo da linha, também depois de CR, U+0085, U+2028 e U+2029:** confirmado (T9 a T12; só o PyYAML lê depois dessas quatro quebras). **Acréscimo desta story:** também depois de **U+FEFF** (T14): a diretiva com BOM na linha 1 é lida pelos dois leitores e hoje só a `REL-FIX-073` a barra; a classe fica `[CR, U+0085, U+2028, U+2029, U+FEFF]` para o detector se bastar (D2; custo de um caractere na classe, uma fonte e um mutante).
3. **Tag local depois de `%TAG`:** **não ler** (D3). Toda tag local que vira `!!binary` precisa de uma diretiva `%TAG` que a redefina, e a diretiva só vale com `%` na coluna 0 (medido: recuada por um espaço, os dois recusam); então `%` no começo da linha já a fecha (T6, T7), e a tag local **sem** diretiva não fabrica chave (C4: PyYAML recusa, `yaml` só avisa). Ler `!x` reprovaria `!web/test-results/**` e `${!name:-}` sem ganho.

O texto exato do detector e das fontes está no bloco abaixo (nenhum caractere invisível literal: CR, U+0085, U+2028, U+2029 e U+FEFF vão como **escape** do TypeScript).

## Fontes novas e testes novos (texto exato)

Bloco único, **no fim do arquivo** (depois do último teste da `REL-FIX-073`), porque usa `workflowFiles`, `readWorkflow`, `workflowLineCount` e a constante `X`, todas de módulo e declaradas antes (D6). Medido na cópia: arquivo **479/479** verde. O `@dev` copia o texto e ajusta só o que o `lint` pedir.

```ts
// REL-FIX-075 (B-79; INFO-RF30-02 do gate da REL-FIX-030): a chave `uses` fabricada por tag de YAML. `!!binary
// dXNlcw==` como chave (bloco, fluxo, `? `), `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` que redefine `!`
// dão a chave `uses` ao pacote `yaml` 2.9.0 e a chave em bytes ao PyYAML, sem a palavra `uses` e sem barra
// invertida: nenhum detector de texto acima as vê. Detector por acréscimo que REPROVA a tag e a diretiva, sem
// lê-las: `!!` e `!<` em qualquer lugar da linha e `%` no começo da linha (diretiva; também depois de CR, U+0085,
// U+2028 e U+2029, que o PyYAML conta como quebra, e de U+FEFF, o BOM). Nenhuma linha é pulada (nem comentário,
// nem `run:`). A tag local (`!x`) sem diretiva não fabrica chave e não é lida. Limites no item (viii) acima.
type TagProblem = { file: string, line: number, text: string }

const YAML_TAG_BREAK = String.raw`[\r\u0085\u2028\u2029\uFEFF]`
const YAML_FABRICATED_TAG = new RegExp(`!!|!<|(?:^|${YAML_TAG_BREAK})%`)

function tagProblems(file: string, source: string): TagProblem[] {
  return source.split('\n').flatMap((text, index) => {
    if (!YAML_FABRICATED_TAG.test(text)) return []
    return [{ file, line: index + 1, text: text.trim().slice(0, 120) }]
  })
}

const TAG_FIX = 'tag de YAML (!! ou !<) ou diretiva (% no começo da linha) em workflow (AC22, REL-FIX-075, B-79). Uma tag pode fabricar a chave '
  + '"uses" sem a palavra e sem barra invertida (por exemplo !!binary dXNlcw==: o pacote yaml dá a chave "uses" e o PyYAML dá a chave em bytes), '
  + 'e o detector de uses não a vê. Conserto: escreva a chave em texto puro, como o resto do arquivo, e apague a tag e a diretiva; se a linha é '
  + 'só texto (run:, name:, comentário, expressão), reescreva para que "!!" e "!<" não apareçam e nenhuma linha comece com "%". '
  + 'Nenhuma linha é pulada, nem comentário. Para usar tag de propósito, abra uma story que crie a exceção.'

const workflowTagProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => tagProblems(file, readFile(file)))

function assertNoTags(problems: TagProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${TAG_FIX}`,
  )
}

test('AC22 (REL-FIX-075): nenhum workflow tem tag de YAML (!!, !<) nem diretiva (%)', () => {
  assertNoTags(workflowTagProblems(readWorkflow))
})

// [id, grupo (B burla: reprova; FP falso positivo fixado: reprova; C controle: passa), arquivo, linhas ao fim, linhas no começo]
type TagSource = [id: string, group: 'B' | 'FP' | 'C', file: string, lines: string[], head?: string[]]
const TAG_KEY = `        !binary dXNlcw==: ${X}`
const TAG_SOURCES: TagSource[] = [
  ['T1', 'B', 'ci.yml', ['      - name: X', '        ? !!binary dXNlcw==', `        : ${X}`]],
  ['T2', 'B', 'ci.yml', ['      - name: X', `        !!binary dXNlcw==: ${X}`]],
  ['T3', 'B', 'ci.yml', [`      - { name: X, !!binary dXNlcw==: ${X} }`]],
  ['T4', 'B', 'ci.yml', ['      - name: X', `        !<tag:yaml.org,2002:binary> dXNlcw==: ${X}`]],
  ['T5', 'B', 'ci.yml', ['      - name: X', `        !!%62inary dXNlcw==: ${X}`]],
  ['T6', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['%TAG ! tag:yaml.org,2002:', '---']],
  ['T7', 'B', 'ci.yml', ['      - name: X', `        !e!binary dXNlcw==: ${X}`], ['%TAG !e! tag:yaml.org,2002:', '---']],
  ['T8', 'B', 'ci.yml', [`      - !!binary dXNlcw==: ${X}`]],
  ['T9', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\r%TAG ! tag:yaml.org,2002:', '---']],
  ['T10', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\u0085%TAG ! tag:yaml.org,2002:', '---']],
  ['T11', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\u2028%TAG ! tag:yaml.org,2002:', '---']],
  ['T12', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\u2029%TAG ! tag:yaml.org,2002:', '---']],
  ['T13', 'B', 'staging.yml', ['      - name: X', `        !!binary dXNlcw==: ${X}`]],
  ['T14', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['\uFEFF%TAG ! tag:yaml.org,2002:', '---']],
  ['FP1', 'FP', 'ci.yml', ['        run: echo "pronto!!"']],
  ['FP2', 'FP', 'ci.yml', ['        if: ${{ !!inputs.x }}']],
  ['FP3', 'FP', 'ci.yml', ['      # nota!! importante']],
  ['FP4', 'FP', 'ci.yml', ['        run: echo "ok!<br>"']],
  ['FP5', 'FP', 'ci.yml', ['      - name: X'], ['%YAML 1.2', '---']],
  ['C1', 'C', 'ci.yml', ['        if: ${{ !cancelled() }}', '        run: echo ok']],
  ['C2', 'C', 'ci.yml', ['        run: |', '          if [ -z "${!name:-}" ]; then echo x; fi', '          f=(a/[!_]*/b.json)']],
  ['C3', 'C', 'ci.yml', ['        run: printf \'%s\\n\' "$x" && [ "$a" != "$b" ]']],
  ['C4', 'C', 'ci.yml', ['      - name: X', '        !x run: echo ok']],
  ['C5', 'C', 'ci.yml', ['      - name: X'], [' %TAG ! tag:yaml.org,2002:', '---']],
  ['C6', 'C', 'ci.yml', ['      - name: X', `        run: echo "50%"`]],
]

const tagSourceText = (file: string, lines: string[], head: string[] = []) => (name: string) => {
  const text = readWorkflow(name)
  if (name !== file) return text
  return `${head.map((line) => `${line}\n`).join('')}${text}${text.endsWith('\n') ? '' : '\n'}${lines.join('\n')}\n`
}

for (const [id, group, file, lines, head = []] of TAG_SOURCES) {
  const label = { B: 'burla', FP: 'falso positivo fixado', C: 'controle' }[group]
  test(`REL-FIX-075 (${group === 'C' ? 'AC4' : group === 'FP' ? 'AC5' : 'AC2'}): ${id} (${label}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = workflowTagProblems(tagSourceText(file, lines, head))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file) + head.length
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(
        (problem.line <= head.length) || (problem.line > start && problem.line <= start + lines.length),
        `${id}: linha ${problem.line} acusada fora da fonte (começo: 1 a ${head.length}; fim: ${start + 1} a ${start + lines.length}): ${problem.text}`,
      )
    }
    if (head.length > 0 && head[0].includes('%TAG')) assert.equal(problems[0].line, 1, `${id}: diretiva da linha 1 não acusada`)
  })
}

test('REL-FIX-075 (AC3): a falha lista arquivo, linha, texto aparado e conserto, uma linha por problema, na ordem', () => {
  const lines = ['      - name: X', `        !!binary dXNlcw==: ${X}`, `        !<tag:yaml.org,2002:binary> dXNlcw==: ${X} # ${'y'.repeat(120)}`]
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoTags(workflowTagProblems(tagSourceText('ci.yml', lines))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 2}: ${lines[1].trim()}\n`
      const second = `.github/workflows/ci.yml:${start + 3}: ${lines[2].trim().slice(0, 120)}\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(lines[2].trim().length > 120, 'a segunda linha acusada deveria ter mais de 120 caracteres sem os espaços das pontas')
      assert.ok(!message.includes('y'.repeat(120)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(second) < message.indexOf('Conserto: escreva'), `conserto antes das linhas: ${message}`)
      assert.ok(!message.includes(`ci.yml:${start + 1}: `), `a linha 1 da fonte não é problema: ${message}`)
      assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
      return true
    },
  )
})
```

Contagem: 14 burlas (`T1` a `T14`) + 5 falsos positivos fixados (`FP1` a `FP5`) + 6 controles (`C1` a `C6`) + 1 teste dos workflows reais + 1 teste da mensagem = **27** testes novos (452 → **479**; `npm test` 2335 → **2362** se nada entrar antes).

Notas sobre o texto:

- O rótulo do teste da fonte (`AC2` burla, `AC4` controle, `AC5` falso positivo) segue o número dos ACs desta story, como `REL-FIX-039` fez.
- `T9` a `T12` têm a quebra **dentro do mesmo elemento** do array (o `split('\n')` do detector não a divide); `# x` mais a quebra e `%TAG`: para o PyYAML o comentário termina na quebra e a diretiva é lida.
- `T6`, `T7` e `T9` a `T14` acusam **só a linha 1** (a diretiva); a linha `!binary dXNlcw==: <X>` do fim não é acusada (sem `!!`), o que mostra que a diretiva é o que fecha a forma (o teste confere que a primeira linha acusada é a 1 e que nenhuma fica fora da fonte).
- `T13` repete `T2` em `staging.yml` para pegar um detector que só leia o `ci.yml` ou que acuse sempre `ci.yml`.

## Mutantes que `@dev` e `@qa` devem matar

Medido na cópia com o protótipo (479 testes; cada mutante em trecho único com contagem 1; arquivo rodado inteiro e restaurado depois de cada um). Todos têm 0 vermelho no código real.

| # | Mutação | Vermelhos | Morre por |
|---|---|---|---|
| **M1** | detector sem a alternativa `!!` | 10/479 | `T1`, `T2`, `T3`, `T5`, `T8`, `T13`, `FP1`, `FP2`, `FP3`, mensagem |
| **M2** | detector sem a alternativa `!<` | 3/479 | `T4`, `FP4`, mensagem |
| **M3** | detector sem a alternativa da diretiva (`%`) | 8/479 | `T6`, `T7`, `T9`, `T10`, `T11`, `T12`, `T14`, `FP5` |
| **M3b** | `%` só no começo do texto da linha (sem as quebras e o BOM) | 5/479 | `T9`, `T10`, `T11`, `T12`, `T14` |
| **M4a a M4e** | a classe de quebras sem CR (a), sem U+0085 (b), sem U+2028 (c), sem U+2029 (d), sem U+FEFF (e) | 1/479 cada | `T9`, `T10`, `T11`, `T12`, `T14`, respectivamente |
| **M5** | `%` em qualquer lugar da linha | 26/479 | os 7 workflows reais (`%` no meio de `printf '%s'` e `date +%u`) e todas as fontes (a linha acusada cai fora da fonte); só o teste da mensagem sobrevive |
| **M6** | `%` depois de recuo (`^[ \t]*%`) | 1/479 | `C5` (a diretiva recuada) |
| **M7** | qualquer `!` (inclui tag local e `${{ !cancelled() }}`) | 26/479 | os 7 workflows reais e todas as fontes; só a mensagem sobrevive |
| **M7b** | `!` seguido de letra (tag local `!x`) | 26/479 | idem (`!web/test-results/**`, `${!name:-}`) |
| **M8** | linha de comentário de linha inteira pulada | 5/479 | `T9`, `T10`, `T11`, `T12` (a diretiva está depois de `# x` e da quebra), `FP3` |
| **M9a, M9b, M9c** | só a primeira linha acusada, só a última, ordem inversa | 1/479 cada | teste da mensagem (duas linhas acusadas) |
| **M10** | número de linha contado de 0 | 14/479 | `T3`, `T6` a `T12`, `T14`, `FP1` a `FP4`, mensagem |
| **M11a, M11b** | texto da linha sem `trim()` (a); sem o limite de 120 (b) | 1/479 cada | teste da mensagem (a linha longa) |
| **M12** | mensagem sem o conserto | 1/479 | teste da mensagem |
| **M13** | só o `ci.yml` varrido | 1/479 | `T13` |
| **M14** | arquivo acusado sempre `ci.yml` | 1/479 | `T13` |
| **M15** | `!!` só seguido de letra | 3/479 | `T5` (`!!%62inary`), `FP1`, `FP3` |
| **M16** | `!<` só com `tag:` depois | 1/479 | `FP4` |
| **M17** | só uma "linha" (sem `split('\n')`) | 12/479 | `T1` a `T5`, `T8`, `T13`, `FP1` a `FP4`, mensagem |

**Vermelho antes do verde (T1 do TDD):** com as fontes e o teste escritos **antes** do detector (corpo de `tagProblems` devolvendo `[]`): 20 vermelhos de 479 (`T1` a `T14`, `FP1` a `FP5` e a mensagem), 459 verdes (os 452 de hoje, os 6 controles e o teste dos 7 workflows). Depois do detector: 479/479.

## Formas legítimas (controles, devem continuar verdes)

- `C1` (`if: ${{ !cancelled() }}`), `C2` (`"${!name:-}"` e `[!_]*` em `run:`), `C3` (`printf '%s\n'` e `!=`), `C6` (`50%` no texto): a regra não lê `!` isolado nem `%` no meio da linha.
- `C4` (tag local `!x` sem diretiva) e `C5` (` %TAG` recuada): passam; nenhum leitor medido as lê como chave `uses` (tabela acima).
- Os 7 workflows reais (`AC22 (REL-FIX-025)`, `(REL-FIX-026)`, `(REL-FIX-030)`, os da `REL-FIX-039` e da `REL-FIX-073` e o novo `AC22 (REL-FIX-075)`): 0 achado, sem editar workflow.
- As 351 fontes existentes: nenhuma muda, e nenhuma é lida pelo detector novo.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ci-workflows.test.ts` (e na story); amostras sintéticas; caractere invisível só por escape.

1. **AC1 (detector).** `tagProblems(file, source)` devolve uma entrada (`file`, `line` contada de 1, `text` aparado e cortado a 120) por linha do `source.split('\n')` que case a regra: `!!` ou `!<` em qualquer lugar da linha, ou `%` no começo da linha, também depois de CR, U+0085, U+2028, U+2029 ou U+FEFF (D2). **Nenhuma linha é pulada** (nem comentário de linha inteira, nem corpo de `run:`). Não lê a tag local (`!x`) nem `%` no meio da linha. Fica vermelho com M1, M2, M3, M3b, M4a a M4e, M5, M6, M7, M7b, M8, M15, M16 e M17.
2. **AC2 (burlas).** As fontes `T1` a `T14` do bloco acima (texto exato) reprovam: `workflowTagProblems` acusa **ao menos uma linha dentro da fonte** (começo ou fim), no arquivo da fonte (`ci.yml`; `staging.yml` em `T13`); nas fontes com diretiva no começo a **primeira linha acusada é a 1**. Antes do detector, as 14 ficam vermelhas.
3. **AC3 (mensagem; lição do Q15 da `REL-FIX-074`).** Teste `REL-FIX-075 (AC3)`: a falha de `assertNoTags` sobre três linhas (a primeira sem problema, as duas outras acusadas, a segunda com mais de 120 caracteres) lista as **duas** linhas acusadas, cada uma como `.github/workflows/ci.yml:<linha>: <texto aparado a 120>` seguida de `\n`, **na ordem**, ambas **antes** do conserto (`Conserto: escreva`), com a frase "abra uma story que crie a exceção" e sem a linha que não é problema. Fica vermelho com M9a, M9b, M9c, M10, M11a, M11b e M12.
4. **AC4 (os 7 workflows reais).** `AC22 (REL-FIX-075)`: `assertNoTags(workflowTagProblems(readWorkflow))` verde sobre os 7 sem editar workflow. Os controles `C1` a `C6` passam (`workflowTagProblems` devolve `[]`). Fica vermelho com M5, M7 e M7b (e a classe `C5` com M6).
5. **AC5 (falsos positivos aceitos e fixados).** `FP1` a `FP5` reprovam (a regra é de texto; o limite é declarado, AC8). Nenhum deles aparece em workflow de hoje.
6. **AC6 (os mutantes morrem).** Cada mutante da tabela é aplicado **um por vez** em cópia do repositório inteiro e deixa vermelho **o teste da última coluna** (o `@dev` registra `falhou/total` e o nome; o `@qa` refaz e tenta mutantes próprios); com o código real, verde.
7. **AC7 (as fontes existentes ficam como estão).** Nenhuma fonte, laço ou teste existente é editado; o detector novo **não** é chamado nos laços de `USES_SOURCES`, `ESCAPE_SOURCES`, `YAML_REF_SOURCES`, `DUP_KEY_SOURCES` nem `FOLDED_SOURCES` (as 11 fontes com `!!` ou `!<` seguem exercendo só o detector delas).
8. **AC8 (comentário de limites).** Atualizar o que o comentário diz da tag (só linhas de comentário): **(vii)** (`:644-645`): trocar "e só a chave fabricada por tag (`!!binary`) não é lida (limite (viii))" por "e a chave fabricada por tag (`!!binary`) também reprova, no detector de tag (`tagProblems`, REL-FIX-075)"; **(viii)** (`:677-684`): trocar o trecho "NÃO é lido: a tag que produz a chave … pendência B-79 do plano" pela regra nova (`!!` ou `!<` em qualquer lugar e `%` no começo da linha, também depois de CR, U+0085, U+2028, U+2029 e U+FEFF, em toda linha, inclusive comentário e `run:`), os **falsos positivos aceitos** (falha alto; `FP1` a `FP5` fixados, hoje 0: `!!` ou `!<` em texto, como `echo "pronto!!"` e `${{ !!inputs.x }}`, e a diretiva `%YAML 1.2`; o conserto é reescrever a linha) e o que **segue não lido** (tag local sem diretiva, `!x`, que não fabrica a chave; as posições de nó do item (ix)); trocar "a regra reprova todas, menos a tag, então não depende da resposta" por "a regra reprova todas, então não depende da resposta"; **(ix)** (`:709`): acrescentar que `!!merge x:`, `!<tag:yaml.org,2002:merge>` e `%TAG` com `!merge` agora reprovam no AC22 da REL-FIX-075 (continuam inertes como chave de merge). Conferência por `git diff` e leitura do `@qa`; teste não confere comentário.
9. **AC9 (nada removido, pulado nem afrouxado).** `git diff -U0 024319f` do arquivo mostra só linhas `+`, **exceto** as linhas de comentário dos itens (vii), (viii) e (ix) do AC8 (toda linha `-` é de comentário e fica dentro dos itens (vii) a (ix), hoje `:640-715`; reembrulhar as linhas vizinhas do mesmo item é permitido; o `@dev` registra o número de linhas `-`; D7 do `@po`); nenhum `skip`, `todo` ou `only`; os 452 testes de hoje seguem com os mesmos nomes; `ci-workflows.test.ts` isolado: **452 + 27** = **479** verde. Nenhum teste das `REL-FIX-025`, `026`, `030`, `039`, `073` e `074` é editado nem enfraquecido; nenhuma fonte existente muda.
10. **AC10 (nenhum falso positivo novo).** Os 7 workflows reais seguem com 0 achado nos testes de hoje; nenhum arquivo de `.github/workflows/` muda.
11. **AC11 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.`, sem escrever em disco; `guardrails-sem-import.test.ts` verde sem edição.
12. **AC12 (escopo).** `git diff --stat 024319f` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (mais o gate do `@qa` e o plano, do orquestrador). Nada em `.github/`, `web/src`, `supabase/`, `.aiox-core/` nem em outro teste.
13. **AC13 (gate de saída e higiene).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); `npm test` = base + 27 (a base de hoje é 2335, informada pelo orquestrador; **medir de novo antes de começar**: outra story pode entrar antes), então **2362** se nada entrar antes; **nenhum caractere invisível literal** no arquivo de teste e na story (varredura por categoria de caractere: Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000; os dois arquivos têm letras acentuadas, então não vale varrer por "não ASCII"); sem PII; `git status --porcelain` limpo ao fim.

## Tarefas (ordem TDD)

- [x] **T1.** (parcial: ver Dev Agent Record) Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-030` (INFO-RF30-02) e a `REL-FIX-030` (D5 e a tabela do `!!binary`), a `REL-FIX-073` (`foldedFormProblems`, fontes com `!!str`) e a `REL-FIX-074` (item (viii), frase da classe `": "`); e, em `ci-workflows.test.ts`, `:640-715` (itens (vii) a (ix)), `:1250-1265` (`YAML_NODE`), `:1510-1545` (`escapeKeyProblems`), `:1770-1800` (`readWorkflow`, `workflowLineCount`, `withWorkflowSource`) e o fim do arquivo.
- [x] **T2.** Base: medir `ci-workflows.test.ts` (452) e `npm test` na cabeça do worktree antes de editar; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **T3 (vermelho).** Escrever o bloco do arquivo (fontes, laços e teste da mensagem) com `tagProblems` devolvendo `[]`; ver **20 vermelhos de 479** (`T1` a `T14`, `FP1` a `FP5`, mensagem) (AC2, AC3, AC5).
- [x] **T4 (verde).** Implementar `YAML_FABRICATED_TAG` e `tagProblems` (AC1); arquivo 479/479; os 7 workflows com 0 achado (AC4, AC10).
- [x] **T5 (comentário).** Itens (vii), (viii) e (ix) (AC8); registrar o número de linhas `-` (AC9).
- [x] **T6 (mutantes).** Aplicar M1 a M17 (um por vez, cópia do repositório inteiro, contagem 1 por script); registrar `falhou/total` e o nome do teste; apagar a cópia (AC6).
- [x] **T7.** Conferir AC7 a AC13 (`git diff -U0`, contagens, workflows sem diff, varredura de invisíveis, lint, typecheck e test da raiz); marcar caixas, File List, Dev Agent Record e Change Log.

## Riscos

1. **Mesmo arquivo e mesmo item (viii) que a `REL-FIX-074` (B-88) e a `REL-FIX-073` (B-95).** A B-88 (nesta base, em PR) acrescentou a frase da classe `": "` (FP12) e reescreveu as linhas `:669-676` do item (viii); a B-95 está no `main`. Esta story mexe nas linhas seguintes do (viii) (`:677-684`) e em uma linha do (vii) (`:645`) e uma do (ix) (`:709`), e acrescenta um bloco **no fim** do arquivo (nenhum ponto de contato com as tabelas da B-88). Conflito textual possível só no comentário do (viii) se a B-88 mudar no rebase; quem entrar depois mede de novo as contagens (452, 2335) e resolve.
2. **Falso positivo de `!!` em texto.** `${{ !!inputs.x }}`, `echo "pronto!!"` e comentário com `!!` passam a reprovar. É a troca proposta pela linha B-79 ("`!!` ou `!<` em qualquer lugar") e a falha é alta e diz o conserto. Alternativa mais estreita (só `!!` ou `!<` em posição de nó, via `YAML_NODE`) **não** foi medida: a `REL-FIX-026` evitou ler `${{ !cancelled() }}` como tag, e uma regra por posição teria de repetir essa lógica; fica como alternativa se o falso positivo aparecer (D1).
3. **Caractere invisível literal ao escrever as fontes `T9` a `T12` e `T14`.** O erro é fácil: ao colar o protótipo, **dois** dos escapes (U+2028 e U+2029) viraram caractere literal no meu primeiro texto (a varredura por categoria pegou os dois: 2 de cada). Um U+2028 literal no arquivo de teste é quebra de linha para vários editores. A varredura do AC13 é obrigatória.
4. **A diretiva depois de U+0085, U+2028 e U+2029 só vale para o PyYAML.** O `yaml` 2.9.0 não a lê (aviso, sem chave `uses`). A regra reprova assim mesmo (decisão da linha B-79: ser mais larga que o leitor mais estrito é a postura das `REL-FIX-025` a `073`).
5. **U+FEFF na classe (D2).** A `REL-FIX-073` já reprova U+FEFF em toda linha; incluí-lo aqui faz o detector se bastar. Se o `@po` preferir não duplicar, `T14` e `M4e` saem e o resto não muda (27 vira 26 testes).
6. **Como o GitHub Actions lê a chave em bytes não foi conferido** (nem é mensurável aqui). A regra reprova a forma de qualquer jeito; a defesa de fundo é o `permissions` sem escrita e a revisão do PR.
7. **Outros arquivos de YAML** (`.github/actions/`, subpasta de `workflows`, `dependabot.yml`, ruleset): o detector, como os outros, lê só `.github/workflows/*.yml` e `.yaml` (`workflowFiles`).

## Fora de escopo

- Qualquer edição em `.github/workflows/*.yml` e em `web/src`.
- **Ler** a tag ou a diretiva (resolver `%TAG`, decodificar base64): a regra reprova, não interpreta (decisão das `REL-FIX-025` a `073`).
- Tag local `!x` sem diretiva (não fabrica a chave: C4) e `%` no meio da linha.
- Os mutantes e achados de outras stories (`Q02`, `Q07`, `Q08`, `Q16` do gate da `REL-FIX-030`, INFO-RF30-01; INFO-RF74-01 do gate da `REL-FIX-074`).
- Editar o plano, os gates ou `docs/STATUS.md` (do orquestrador e do `@qa`); reabrir limites das `REL-FIX-004`, `025`, `026`, `030`, `039`, `073` e `074` além do que o AC8 pede.

## Não conferido (registro do `@sm`)

- **Como o GitHub Actions trata a chave em bytes** (e se recusa a tag `!!binary`): nenhuma execução no Actions; PyYAML 6.0.3 e `yaml` 2.9.0 são só dois leitores.
- **`npm run lint`, `npm run typecheck` e o `npm test` da base:** não rodei os três da raiz na base. Na cópia com o protótipo rodei `npm test` (2362/2362, "Piso de cobertura: OK."), `tsc --noEmit -p .` do `web/` e `eslint` do arquivo de teste (sem saída, exit 0 nos dois).
- **Tabulação, U+000B e U+000C antes de `%`; outras versões do PyYAML e do `yaml`; outros leitores** (o do runner do GitHub): não medidos.
- **T13** foi lido pelos detectores como forma de `ci.yml`; o arquivo `staging.yml` com a forma **não** passou pelos leitores de YAML (só o texto muda).
- **O texto de `FP1` a `FP5`** foi medido contra o detector, não contra o GitHub Actions (a tag em texto é inofensiva; a falha é pelo limite declarado).
- **Outras versões do Node, outros sistemas operacionais, CI e CodeRabbit** (CLI só no WSL do dono): não executados. O protótipo não é a implementação; o `@dev` escreve a dele e mede.

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem edição de workflow, sem credencial, sem produção. Sem PII: as amostras são sintéticas (`x`, `X`, `a`, `b`, `pronto`, `inputs.x`, `dXNlcw==`).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | (commit `349ab83`; +138 linhas, -12, todas as `-` de comentário em `:644-646`, `:677-684` e `:711`) Bloco no fim: `YAML_TAG_BREAK`, `YAML_FABRICATED_TAG`, `tagProblems`, `TAG_FIX`, `workflowTagProblems`, `assertNoTags`, teste `AC22 (REL-FIX-075)`, tabela `TAG_SOURCES` (`T1` a `T14`, `FP1` a `FP5`, `C1` a `C6`), laço das fontes e teste da mensagem; itens (vii), (viii) e (ix) do comentário (só linhas de comentário). Só linhas `+`, exceto as de comentário |
| `docs/stories/REL-FIX-075.guardrail-ac22-reprova-tag-de-yaml-e-diretiva-que-fabricam-a-chave-uses.md` | Status (Ready for Review), tarefas, File List, Dev Agent Record, Change Log |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (reprovar, em vez de só declarar o limite).** A linha B-79 aceita as duas saídas ("ou o limite segue declarado no item (viii), por decisão escrita do `@po`"). **Proposta: reprovar.** Motivo: 0 achado nos 7 workflows, a regra tem uma linha de código, o `yaml` 2.9.0 entrega a chave `uses` (a diferença que a `REL-FIX-030` D5 apontou em relação à B-52: o limite não é inerte) e o efeito no GitHub Actions não é mensurável. Custo: o falso positivo de `!!`/`!<` em texto (FP1 a FP4) e da diretiva `%YAML` (FP5). Se for "declarar", a story vira só comentário e some o resto.
- **D2 (U+FEFF na classe de começo de linha).** **Proposta: sim** (T14, M4e): a diretiva com BOM é lida pelos dois leitores e hoje só a `REL-FIX-073` a barra. Se for não, 27 vira 26 testes.
- **D3 (ler a tag local depois de `%TAG`?).** **Proposta: não** (a linha deixa a story decidir): o `%` no começo da linha já fecha toda tag local que vira `!!binary`; `!x` sem diretiva não fabrica (C4).
- **D4 (falsos positivos como fontes fixadas).** **Proposta: sim** (`FP1` a `FP5`): prendem a frase do item (viii) por teste, como a `FP12` da `REL-FIX-074`; sem elas o comentário pode ficar falso sem ninguém ver. Custo: 5 testes.
- **D5 (estimativa).** Manter **0,1 d** da linha ou subir: 27 testes, um detector de uma linha e 17 mutantes com receita pronta; **proposta: manter 0,1 d** (palpite, não medido; a B-88, com 4 testes, é 0,05 d).
- **D6 (lugar do bloco).** **Proposta:** fim do arquivo, com tabela própria (`TAG_SOURCES`) e detector próprio (`tagProblems`), não dentro de `escapeKeyProblems`: a regra, a mensagem e o conserto são outros, e as fontes precisam de linhas **no começo** do arquivo (diretiva), que as tabelas existentes não têm.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `024319f`) | OK |
| Relação com o plano e dependência (B-70 no `main`; B-95 no `main`; B-88 nesta base, em PR) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, sem API, sem workflow | OK |
| Referências com seção (gate `INFO-RF30-02`, story da `REL-FIX-030` D5, linhas do arquivo de teste, linha 137 do plano) | OK |
| Autocontida: texto exato do bloco, formas lidas por PyYAML 6.0.3 e `yaml` 2.9.0, regra medida contra os 7 workflows e as 351 fontes, mutantes medidos | OK |
| Casos de borda: diretiva depois de quatro quebras e do BOM, tag local, diretiva recuada, `%YAML`, `!%21`, `%TAG` sem `---`, ordem e corte da mensagem, outro arquivo que não o `ci.yml` | OK |
| Teste: vermelho pelo detector vazio (20/479), verde no código real (479/479), controles verdes, mutantes mortos | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D6 do `@po`; estimativa não medida; `lint`, `typecheck` e `npm test` da base não rodados pelo `@sm` na raiz |

`[AUTO-DECISION]` Reprovar `!!`, `!<` e `%` (D1) → motivo: a linha dá o conserto candidato medido pelo `@po` e 0 falso positivo nos workflows; custo de uma linha de código.
`[AUTO-DECISION]` Incluir U+FEFF na classe de começo de linha (D2) → motivo: medido, os dois leitores leem `%TAG` com BOM; a `REL-FIX-073` o barra hoje, mas um detector que depende de outro é frágil.
`[AUTO-DECISION]` Não ler a tag local depois de `%TAG` (D3) → motivo: `%` na coluna 0 fecha a diretiva; `!x` sem diretiva não fabrica (C4, medido).
`[AUTO-DECISION]` Fontes `FP1` a `FP5` (D4) → motivo: prendem o limite declarado por teste.
`[AUTO-DECISION]` Bloco no fim do arquivo (D6) → motivo: evita conflito com a B-88 e usa só constantes de módulo já declaradas.
`[AUTO-DECISION]` Mensagem com duas linhas acusadas desde o início (AC3) → motivo: a lição do Q15 da `REL-FIX-074` (o detector que devolve só a primeira linha vivia).

## Validação do `@po` (2026-12-09)

Base conferida: `local/b79` em `56096c4` (base `024319f`). `origin/main` local aponta `112b9eb` (merge do PR #143), com **árvore idêntica** a `024319f` (`git diff --stat 024319f origin/main` vazio): a B-88 já está no `main` do clone, não "em PR" (D7). Cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link, Node 22.23.5; bloco `ts` da story copiado **por script** da própria story e acrescentado ao fim de `ci-workflows.test.ts`; arquivo rodado inteiro com `node --experimental-strip-types --test`; cada mutante por substituição de trecho único (contagem 1 conferida) e arquivo restaurado depois. Cópia apagada no fim.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | claro: diz as formas (`!!binary`, `!<…>`, `!!%62inary`, `%TAG`), que reprovam e que é só teste | 1 |
| 2 | Descrição | problema em linguagem simples e no código; linhas conferidas (`:644-645`, `:677-684`, `:709`, `X` em `:1046`, `readWorkflow` em `:1770`, `workflowLineCount` em `:1790`; arquivo com 2282 linhas), todas certas | 1 |
| 3 | ACs testáveis | AC1 a AC13 testáveis, com mutante e teste que o mata; o teto "no máximo 10 linhas `-`" do AC9 era frágil (o texto novo do (vii) e do (ix) é mais longo e pode reembrulhar linhas vizinhas, e o AC falharia sem culpa do `@dev`). Corrigido (D7) | 0,5 |
| 4 | Escopo | só `web/tests/unit/guardrails/ci-workflows.test.ts` e a story; nada em `.github/workflows/`, `web/src`, `supabase/`; ler a tag ou resolver `%TAG` fora | 1 |
| 5 | Dependências | `REL-FIX-030` (B-70) no `main`; B-95 e B-88 no mesmo arquivo (risco 1). "B-88 em PR" está velho no clone (D7); não muda nada do que o `@dev` faz | 0,5 |
| 6 | Estimativa | 0,1 d da linha mantida (D5) | 1 |
| 7 | Valor | honesto: fecha a única burla dos 6710 casos do gate da `REL-FIX-030`, com custo de falso positivo declarado e fixado | 1 |
| 8 | Riscos | reais e com ação (conflito no (viii), falso positivo de `!!`, caractere invisível literal, U+FEFF duplicado com a B-95, leitura do Actions não conferida) | 1 |
| 9 | Critério de pronto | AC1 a AC13, mutantes com o teste que os mata, gate de saída, varredura de invisíveis | 1 |
| 10 | Alinhamento com o plano | cobre o critério da linha B-79 (`docs/plano-conclusao-2026-12.md:137`): as formas reprovam com arquivo, linha e conserto; 0 falso positivo nos workflows; nada afrouxado; a tag local fica a critério da story, como a linha permite (D3) | 1 |

**Nota: 9/10. Decisão: GO**, com a correção do AC9 (D7) já aplicada no texto.

Template e executor: formato da casa (REL-FIX-062/064/073/074), sem os campos `executor`/`quality_gate` do template do AIOX; executor `@dev`, gate `@qa`, diferentes. CodeRabbit: `coderabbit_integration.enabled: true` no `core-config.yaml`, mas a CLI só roda no WSL do dono; mesma prática das stories anteriores (revisão manual do `@qa`).

### Afirmações do `@sm` refeitas por execução

| Caso | `ci-workflows.test.ts` | Confere com o `@sm`? |
|---|---|---|
| bloco da story, código real | **479/479** verdes (452 + 27) | sim |
| `tagProblems` devolvendo `[]` (vermelho do TDD) | **20/479** vermelhos, 459 verdes | sim |
| M4e (classe sem U+FEFF) | 1/479: `REL-FIX-075 (AC2): T14 (burla, ci.yml) reprova` | sim |
| M6 (`%` depois de recuo) | 1/479: `REL-FIX-075 (AC4): C5 (controle, ci.yml) passa` | sim |
| M7b (`!` seguido de letra) | vermelhos a partir do teste dos 7 workflows e das fontes `T1` em diante (saída cortada nas 8 primeiras) | sim (a contagem 26 não foi refeita) |
| os 7 workflows: linhas com `!!`, `!<` ou `%` no começo | 0 (`grep`) | sim |
| os 7 workflows: CR, U+0085, U+2028, U+2029, U+FEFF | 0 (`python3 -I`) | sim |
| bloco `ts` da story: caractere invisível literal (CR, U+0085, U+2028, U+2029, U+FEFF) | 0 | sim |

### Não executado pelo `@po`

`npm test`, `lint` e `typecheck` da raiz; os outros 14 mutantes da tabela (M1 a M3b, M4a a M4d, M5, M7, M8 a M17); a leitura das formas pelo PyYAML e pelo `yaml` 2.9.0 (aceita como medida pelo `@sm`); como o GitHub Actions lê a chave em bytes.

## Decisões do `@po` (prevalecem sobre "Decisões abertas" e sobre o texto do `@sm`)

- **D1 — Reprovar (sim), não só declarar o limite.** Motivo: é o "conserto candidato" da linha B-79, com 0 achado nos 7 workflows (refeito: `grep` e o teste do protótipo verde); o `yaml` 2.9.0 entrega a chave `uses` no objeto, então o limite não é inerte; o efeito no Actions não é mensurável aqui. O custo (FP1 a FP5) é aceito e declarado no (viii).
- **D2 — U+FEFF na classe de começo de linha (sim).** Motivo: medido pelo `@sm` que os dois leitores leem `%TAG` depois do BOM; não é requisito novo, é a mesma forma `%TAG` da linha B-79 com outro prefixo, e o detector não fica dependendo da regra de U+FEFF da `REL-FIX-073`. `T14` e `M4e` ficam (M4e refeito: mata só `T14`).
- **D3 — Não ler a tag local depois de `%TAG`.** Motivo: a linha B-79 deixa a decisão à story; `%` na coluna 0 já reprova toda diretiva que redefine `!` (`T6`, `T7`), a diretiva recuada não é lida por nenhum dos dois leitores (`C5`) e `!x` sem diretiva não fabrica a chave (`C4`). Ler `!x` reprovaria `!web/test-results/**` e `${!name:-}`, que existem nos workflows de hoje (M7b refeito: vermelho nos 7 workflows).
- **D4 — `FP1` a `FP5` fixados como fontes (sim).** Motivo: prendem por teste a frase de falsos positivos do item (viii), como a `FP12` da `REL-FIX-074`; custo de 5 testes. Nenhum aparece em workflow de hoje.
- **D5 — Estimativa mantida em 0,1 d** (a da linha). Motivo: o bloco é texto exato já medido (479/479) e a receita dos 17 mutantes está pronta; o trabalho do `@dev` é copiar, escrever o comentário do AC8 e refazer os mutantes. Palpite, não medido.
- **D6 — Bloco novo no fim do arquivo, com `tagProblems` e `TAG_SOURCES` próprios (sim).** Motivo: regra, mensagem e conserto diferentes dos de `escapeKeyProblems`; as fontes precisam de linhas no começo do arquivo (`head`), que as tabelas existentes não têm; o fim do arquivo não toca as tabelas da B-88 e da B-95. O laço novo chama só `tagProblems`, então as 11 fontes antigas com `!!`/`!<` não mudam de resultado (AC7).
- **D7 — Correções do `@po`.** (a) AC9: o teto "no máximo 10 linhas `-`" sai; vale "toda linha `-` é de comentário dentro dos itens (vii) a (ix), hoje `:640-715`", com o número registrado pelo `@dev` (o texto novo do (vii) e do (ix) é mais longo e pode reembrulhar linhas vizinhas). (b) Dependência: no clone, `origin/main` (`112b9eb`) tem a mesma árvore de `024319f`, então a B-88 já está no `main`; a base do AC9 e do AC12 continua `024319f` (= `origin/main` hoje). Se o `main` andar antes do `@dev`, quem fizer o rebase mede de novo 452 e a contagem do `npm test`.

`[AUTO-DECISION]` D1 reprovar → sim (motivo: conserto candidato da linha B-79, 0 achado, chave `uses` entregue pelo `yaml` 2.9.0).
`[AUTO-DECISION]` D2 U+FEFF → sim (motivo: medido pelo `@sm`, detector se basta; M4e refeito).
`[AUTO-DECISION]` D3 tag local → não ler (motivo: a linha deixa à story; `%` na coluna 0 fecha; M7b refeito).
`[AUTO-DECISION]` D4 FP1 a FP5 → sim (motivo: prende o limite declarado por teste).
`[AUTO-DECISION]` D5 → 0,1 d (motivo: texto exato e receita prontos).
`[AUTO-DECISION]` D6 → fim do arquivo, detector e tabela próprios (motivo: regra diferente e linhas no começo).
`[AUTO-DECISION]` D7 → AC9 sem teto numérico, confinado a `:640-715` (motivo: reembrulho de comentário faria o AC falhar sem culpa do `@dev`).

## Texto proposto para o plano

Linha B-79 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula; contagem de barras conferida por script):

| B-79 | Guardrail `AC22`: a chave `uses` fabricada por tag de YAML (achado do `@po` na validação da `REL-FIX-030`, B-70, D5; INFO-RF30-02 do gate da `REL-FIX-030`: a única burla em 6710 casos gerados). Story `REL-FIX-075` (Draft; escrita pelo `@sm` em 2026-12-09 sobre `024319f`, só teste). Medido em cópia do repositório inteiro (PyYAML 6.0.3 e `yaml` 2.9.0; `ci-workflows.test.ts` 452/452): `? !!binary dXNlcw==` com `: actions/download-artifact@v4` na linha seguinte (também em bloco e em fluxo, `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` que redefine `!`) passa nos cinco detectores de texto e é lida como chave `uses` pelo `yaml` 2.9.0 (texto no objeto padrão, bytes com `mapAsMap`) e como bytes pelo PyYAML; a diretiva depois de CR, U+0085, U+2028 e U+2029 só o PyYAML lê; com BOM os dois leem (a `REL-FIX-073` já a barra). Como o GitHub Actions trata a chave em bytes não foi conferido. Hoje nenhum dos 7 workflows tem `!!`, `!<` nem `%` no começo da linha (0 achado). Conserto, só em `web/tests/unit/guardrails/ci-workflows.test.ts`: detector novo `tagProblems` que reprova, em toda linha, `!!` ou `!<` em qualquer lugar e `%` no começo da linha (também depois de CR, U+0085, U+2028, U+2029 e U+FEFF); a tag local `!x` sem diretiva não é lida (não fabrica a chave: o PyYAML recusa e o `yaml` só avisa); falsos positivos aceitos e fixados: `!!` ou `!<` em texto (`${{ !!inputs.x }}`) e `%YAML 1.2`. Protótipo: +27 testes no arquivo (452 → 479; `npm test` 2362), 17 mutantes medidos. Mesmo arquivo e mesmo item (viii) que a B-88: quem entrar depois mede de novo e resolve no rebase. Baixa prioridade | `@po` `@dev` `@qa` | B-70 | 0,1 d | `!!binary dXNlcw==` como chave (bloco, fluxo e `? `), `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` reprovam com mensagem que diz o arquivo, a linha e o conserto; os 7 workflows de hoje com 0 achado; as fontes que o arquivo já tem e os testes das `REL-FIX-025`, `026`, `030`, `073` e `074` seguem sem afrouxar; os mutantes do detector morrem, cada um por um teste novo; o (viii) declara a regra, os falsos positivos aceitos e o limite da tag local; lint, typecheck e test verdes |

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-09, worktree `wt/b79`, branch `local/b79`, base `024319f`, cabeça antes de editar `d6549e9`. Node v22.23.5; `web/node_modules` por link.

### Base medida antes de editar

- `ci-workflows.test.ts` isolado (`node --experimental-strip-types --test`): **452/452**; arquivo de 2282 linhas.
- `npm test` da raiz: **2335/2335**, "Piso de cobertura: OK." (a base informada pelo orquestrador confere).

### TDD

- **Vermelho (T3):** bloco `ts` da story copiado **por script** da própria story (conferido: 0 CR, U+0085, U+2028, U+2029 e U+FEFF literal no bloco) e acrescentado ao fim do arquivo, com o corpo de `tagProblems` trocado por `return []`: **20 de 479 vermelhos** (`T1` a `T14`, `FP1` a `FP5` e `REL-FIX-075 (AC3)`), 459 verdes.
- **Verde (T4):** corpo real de `tagProblems`; o fim do arquivo é, byte a byte, o bloco da story (conferido por script); **479/479**. O `lint` não pediu ajuste.

### Comentário (T5, AC8, AC9)

- (vii): "e só a chave fabricada por tag (`!!binary`) não é lida (limite (viii))" virou "e a chave fabricada por tag (`!!binary`) também reprova, no detector de tag (`tagProblems`, REL-FIX-075)"; reembrulho das duas linhas vizinhas do mesmo item.
- (viii): o trecho "NÃO é lido: a tag … pendência B-79 do plano" virou a regra nova (`!!` ou `!<` em qualquer lugar, `%` no começo da linha, também depois de CR, U+0085, U+2028, U+2029 e U+FEFF, em toda linha, inclusive comentário e `run:`), os falsos positivos aceitos (`FP1` a `FP5`, hoje 0; conserto: reescrever a linha) e o que segue não lido (tag local `!x` sem diretiva; posições de nó do item (ix)); "a regra reprova todas, menos a tag, então" virou "a regra reprova todas, então".
- (ix): acrescentado que `!!merge x:`, `!<tag:yaml.org,2002:merge>` e `%TAG` com `!merge` agora reprovam no AC22 da REL-FIX-075 e continuam inertes como chave de merge.
- `git diff -U0 024319f` do arquivo: **12 linhas `-`, todas de comentário** (`-//`), nos trechos `:644-646` (vii), `:677-684` (viii) e `:711` (ix), dentro de `:640-715`; 0 linha `-` fora de comentário. Linhas `+`: **138** (19 de comentário nos itens: 4, 12 e 3; e o bloco de 119 linhas no fim, com a linha em branco que o separa).

### Mutantes (T6, AC6)

Cópia `git archive HEAD` do repositório inteiro fora da árvore, com o arquivo de teste novo por cima e `web/node_modules` por link; cada mutante por script, trecho com contagem 1 conferida (`assert`), arquivo inteiro rodado e restaurado depois. Código real antes e depois: **0/479**. Cópia apagada no fim.

| # | Vermelhos | Testes que caíram |
|---|---|---|
| M1 (sem `!!`) | 10/479 | T1, T2, T3, T5, T8, T13, FP1, FP2, FP3, AC3 (mensagem) |
| M2 (sem `!<`) | 3/479 | T4, FP4, AC3 |
| M3 (sem `%`) | 8/479 | T6, T7, T9, T10, T11, T12, T14, FP5 |
| M3b (`^%` só) | 5/479 | T9, T10, T11, T12, T14 |
| M4a a M4e (classe sem CR, U+0085, U+2028, U+2029, U+FEFF) | 1/479 cada | T9, T10, T11, T12, T14, respectivamente |
| M5 (`%` em qualquer lugar) | 26/479 | `AC22 (REL-FIX-075)` dos 7 workflows e todas as 25 fontes |
| M6 (`^[ \t]*%`) | 1/479 | C5 |
| M7 (qualquer `!`) | 26/479 | `AC22 (REL-FIX-075)` e as 25 fontes |
| M7b (`!` + letra) | 26/479 | `AC22 (REL-FIX-075)` e as 25 fontes |
| M8 (comentário de linha inteira pulado) | 5/479 | T9, T10, T11, T12, FP3 |
| M9a, M9b, M9c (só a primeira, só a última, ordem inversa) | 1/479 cada | AC3 |
| M10 (linha contada de 0) | 14/479 | T3, T6 a T12, T14, FP1 a FP4, AC3 |
| M11a (sem `trim()`), M11b (sem o corte de 120) | 1/479 cada | AC3 |
| M12 (mensagem sem o conserto) | 1/479 | AC3 |
| M13 (só `ci.yml`), M14 (arquivo sempre `ci.yml`) | 1/479 cada | T13 |
| M15 (`!!` + letra) | 3/479 | T5, FP1, FP3 |
| M16 (`!<tag:`) | 1/479 | FP4 |
| M17 (sem `split`) | 12/479 | T1 a T5, T8, T13, FP1 a FP4, AC3 |

Todas as contagens e todos os testes batem com a tabela da story. Nos trechos de M9a a M11b e M17 a âncora inclui a linha do `YAML_FABRICATED_TAG` (a linha do `return` se repete em outros detectores do arquivo).

### Conferências (T7)

- AC7: nenhum laço existente chama `tagProblems` (o detector só aparece no bloco novo); nenhuma fonte nem teste existente mudou (só linhas `-` de comentário).
- AC9: sem `skip`, `todo` nem `only`; os 452 testes de antes seguem com os mesmos nomes (nenhuma linha `-` fora de comentário); arquivo **479/479**.
- AC10 e AC12: `git diff --stat 024319f -- .github web/src supabase .aiox-core` vazio; diff só no arquivo de teste e nesta story.
- AC11: imports seguem `node:assert/strict`, `node:fs`, `node:path` e `node:test`; sem `console.` nem escrita em disco; `guardrails-sem-import.test.ts` verde no `npm test`, sem edição.
- AC13: da raiz, `npm run lint` (exit 0), `npm run typecheck` (exit 0) e `npm test`: **2362/2362** (2335 + 27), 0 skipped, 0 todo, "Piso de cobertura: OK.". Varredura por categoria (Cc fora o LF, Cf, Zl, Zp, U+00A0, U+0085, U+FEFF, U+3000) no arquivo de teste e nesta story: **0** caractere.

### Não executado pelo `@dev`

- Leitura de `web/AGENTS.md`, do gate e da story da `REL-FIX-030` e das stories `REL-FIX-073` e `REL-FIX-074` (T1 parcial): li esta story inteira, os itens (vii) a (ix) do comentário e o fim do arquivo; o bloco veio pronto e medido da story.
- Leitura das formas pelo PyYAML e pelo `yaml` 2.9.0 (aceita como medida pelo `@sm`); como o GitHub Actions lê a chave em bytes; E2E (não se aplica); CodeRabbit (CLI só no WSL do dono); CI.

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-09 · **Cabeça revisada:** `ecc3fa8` (base `024319f`) · **Gate:** `docs/qa/gates/REL-FIX-075-guardrail-ac22-reprova-tag-de-yaml-e-diretiva-que-fabricam-a-chave-uses.yml`

**Veredito: PASS** (iteração 1). AC1 a AC13 cumpridos, conferidos por execução própria.

- **Escopo:** `git diff --stat 024319f..HEAD` mostra só `web/tests/unit/guardrails/ci-workflows.test.ts` (+138, -12) e esta story; `.github/`, `web/src`, `supabase/` e `.aiox-core/` sem diff. As 12 linhas `-` são comentário dos itens (vii), (viii) e (ix). Os 452 nomes de teste da base estão todos na cabeça; 27 novos; o detector novo só é chamado no bloco novo. 0 caractere invisível no teste e na story.
- **Gate local (raiz do worktree, Node v22.23.5):** lint 0, typecheck 0, `npm test` **2362/2362**, "Piso de cobertura: OK.". Arquivo isolado 479/479; sem o detector, 20/479 vermelhos (os esperados).
- **Mutantes da story (script próprio, cópia do repositório inteiro, apagada):** M1, M2, M3, M3b, M4c, M4e, M6, M8, M13 e M17 refeitos; contagens e testes iguais aos do Dev Agent Record. Os outros 17 não refeitos (amostra).
- **Mutantes próprios (15):** 11 mortos (flag `g` na regex, corte em 119 e 121, só `%TAG`, `!!` seguido de não espaço, split por todas as quebras, mensagem com espaço ou sem conserto, leitor ignorado, `trimStart` antes do teste, texto depois de `#` ignorado); 4 vivos sem burla (INFO-RF75-01).
- **Tentativas de burla (16 formas fora da story), pelos dois leitores:** diretiva depois de tabulação, U+000B, U+000C, NBSP, U+200B ou NUL; BOM no meio; `!< tag:...>`, `!! binary`, `! !binary`, `!%21binary`, `!tag:...`, `!binary` sem diretiva: nenhuma fabrica a chave `uses`. A única que fabrica e o detector não vê é o arquivo inteiro em UTF-16 (PyYAML lê `b'uses'`); a suíte reprova por acaso em 3 outros testes. Limite anterior, de todos os detectores de texto: INFO-RF75-02.
- **Falso positivo:** 0 nos 7 workflows; as 38 linhas com `!` ou `%` recuado conferidas uma a uma.
- **Documentação:** DOC-RF75-01 (low): o item (viii) usa `FP1 a FP12` (escape) e `FP1 a FP5` (tag) no mesmo item; leitura ambígua, sem erro.
- **Condição:** COND-RF75-01 (CI do PR verde, base do main mais 27, piso OK).
- **Não executado:** CI, rebase, `npm test` da base pelo `@qa`, 17 mutantes da story, GitHub Actions lendo as formas (bytes e UTF-16), E2E/build, CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Status mantido em Ready for Review (motivo: o `@qa` só edita QA Results; o orquestrador põe Done depois do merge).
`[AUTO-DECISION]` Sem `linha_nova` B-123 (motivo: achados info e low; a forma UTF-16 já faz a suíte falhar alto e é limite anterior, fora da B-79).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-79 a partir da linha do plano, do gate da `REL-FIX-030` (INFO-RF30-02) e da D5 da `REL-FIX-030`; formas lidas por PyYAML 6.0.3 e `yaml` 2.9.0; regra medida contra os 7 workflows e as 351 fontes existentes; protótipo na cópia (452 → 479; `npm test` 2362/2362); 17 mutantes medidos; Status Draft. |
| 2026-12-09 | `@po` (Pax) | Validated GO (9/10) — Status: Draft → Ready. Refeito em cópia de `56096c4`: bloco da story 479/479; vermelho do TDD 20/479; M4e (T14), M6 (C5) e M7b mortos; 0 linha com `!!`, `!<`, `%` no começo e 0 caractere invisível nos 7 workflows; 0 caractere invisível literal no bloco. D1 (reprovar), D2 (U+FEFF sim), D3 (tag local não lida), D4 (FP1 a FP5 sim), D5 (0,1 d), D6 (fim do arquivo, detector e tabela próprios), D7 (AC9 sem teto de 10 linhas `-`, confinado a `:640-715`; B-88 já no `origin/main` do clone). |
| 2026-12-09 | `@dev` (Dex) | Implementada (commit `349ab83`): bloco da story no fim de `ci-workflows.test.ts` e itens (vii), (viii) e (ix) do comentário (12 linhas `-`, todas de comentário). Vermelho do TDD 20/479; verde 479/479; M1 a M17 (27 mutantes) refeitos, todos batem com a tabela; `npm test` 2335 → 2362, "Piso de cobertura: OK."; lint e typecheck verdes; 0 caractere invisível. Status: Ready → Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #145 mesclado (`9c5814d`); CI do PR: run `48415555581` (`pull_request`, cabeça `2d0552d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2362 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48417273776` (`push`, `9c5814d`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2362 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8424377466` success (22:10 UTC) no commit. Plano atualizado (B-79 concluída); Status: Ready for Review → Done |
