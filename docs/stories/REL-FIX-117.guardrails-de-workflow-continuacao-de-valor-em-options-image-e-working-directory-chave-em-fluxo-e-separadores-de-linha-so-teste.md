# REL-FIX-117 — Guardrails de workflow: continuação de valor em `options:`, `image:` e `working-directory:`, chave em fluxo e separadores de linha (resto da B-144, pontos (1), (2) e (3)), só teste

**Status:** Done (2026-12-15; PR #190, `a9ab7ad`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Base da medição:** worktree `wt-b153`, branch `local/b153`, base `ddc6099f842096ac9db275818f40a4f84631ecdd` (`main` de hoje; contém a `REL-FIX-102`). SHA-256 do `ci-workflows.test.ts` na base: `c429c7fe437f34cd5aaeeed0d73d2280433c55d56cd8a89782d6df4c3fcab00f` (3130 linhas).
**Origem:** item **B-153** de `docs/plano-conclusao-2026-12.md:203` (linha que começa com `| B-153 |`), pontos (1), (2) e (3) da B-144, cortados pela `REL-FIX-102` (`docs/stories/REL-FIX-102.*.md`, D1; gate `docs/qa/gates/REL-FIX-102-*.yml`, PASS). Os pontos (4), (5) e (6) são da B-154 (`docs/plano-conclusao-2026-12.md:204`) e ficam **fora** (ver "Sobreposição com a B-154").
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d** (a da linha B-153; palpite, não medido).
**Dependência:** `REL-FIX-092` e `REL-FIX-102` (no `main`). Nenhuma outra story aberta mexe em `ci-workflows.test.ts` hoje (a `REL-FIX-100` foi cancelada; a B-154 ainda não tem story).
**Numeração:** `REL-FIX-117` indicada pelo orquestrador; linha nova proposta: **B-183** (texto abaixo). A B-184 **não** é proposta (ver "Texto proposto para o plano"); na reabertura, o `@po` abre a B-184 (seção "Reabertura do `@po`").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de teste (só linhas acrescentadas).
**Como foi conferido:** leitura mais **execução**, em cópias `git archive` de `ddc6099` fora da árvore (`.../scratchpad/x153`, uma cópia nova por amostra em `.../scratchpad/t153/c_*`), `web/node_modules` por link só nas cópias (a árvore do worktree não recebeu link), Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3 (com e sem libyaml, `SafeLoader` e `CSafeLoader`). Dois níveis de profundidade, ditos ao lado de cada número: **arquivo** (`node --experimental-strip-types --test web/tests/unit/guardrails/ci-workflows.test.ts`) e **suíte** (`npm test` da raiz da cópia). Cada mutante é uma troca de texto que falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos). Nenhum arquivo de `.github/workflows` foi alterado de verdade: as amostras são acréscimos ou trocas na cópia. Evidências em `.../scratchpad/t153/` (`run.py`, `m1.py` a `m8.py`, `y.mjs`, `y.py`, `block*.ts`, `suite-*.out`, pasta `v/`).

## Achado principal para o `@po` (leia primeiro): a escolha "fechar" ou "declarar", por ponto

A linha B-153 pede "desenho (reprovar ou declarar) por ponto". Medi o custo das duas saídas em cada um. **Proposta do `@sm`:** (1) fechar nas três chaves da linha, (2) declarar, (3) fechar. A decisão é do `@po` (D1 a D3).

| Ponto | Fechar (código novo no teste) | Declarar (só comentário) |
|---|---|---|
| (1) continuação de valor em `options:`, `image:`, `working-directory:` | **+10 testes** (arquivo 748 para 758), 82 linhas `+` (bloco A abaixo, com a linha em branco que o abre); 0 vermelho nos 7 workflows reais e 0 teste existente vermelho (detector novo, separado de `CONTINUATION_KEY`); 9 mutantes do detector mortos | **0 teste**, uns 6 linhas de comentário. As três burlas seguem passando (748/748 com cada uma) e o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem o valor juntado. Quem edita o `ci.yml` não é avisado |
| (2) chave em fluxo | **Nada a fechar:** 16 formas válidas tentadas, todas reprovam hoje (tabela abaixo); não achei forma que passe | **0 teste**, 3 linhas de comentário: a busca, o número e o "não prova que não exista" |
| (3) alternativa W (CR, U+0085, U+2028, U+2029 em qualquer linha) | **+7 testes** (arquivo 748 para 755), 56 linhas `+` (bloco B abaixo); 0 ocorrência nos 7 workflows reais (a regra passa sem editar workflow); 6 mutantes mortos (um por caractere, mais linha e rótulo) | **0 teste**. 19 de 20 posições medidas com os quatro caracteres passam hoje (tabela abaixo); fica a lacuna que a B-140 já declarou |

**Total se fechar (1) e (3) e declarar (2):** arquivo 748 para **765** e suíte 2751 para **2768** (medido: `# tests 765`, `ℹ tests 2768`, `ℹ fail 0`, "Piso de cobertura: OK.", `lint` 0, `typecheck` 0), **138 linhas `+` de código e 0 `-`**, mais as linhas do parágrafo de comentário (AC5). Se fechar só (1): +10, arquivo 758 (medido), suíte 2761 (conta 2751 + 10, **não medida**). Se fechar só (3): +7, arquivo 755 (medido), suíte 2758 (conta, não medida). Se declarar os três: +0.

**Descoberta que muda o tamanho do ponto (1) (para o `@po` ver antes de decidir):** a lista da linha (`options:`, `image:`, `uses:`, `working-directory:`) é só uma amostra. Medi **sete outras chaves** no `ci.yml` (`runs-on:`, `timeout-minutes:`, `name:` do job `quality`, `fetch-depth:`, `needs:`, `cache:` e `version:` do `supabase/setup-cli`) com uma linha `x` mais recuada embaixo: **as sete deixam o arquivo 748/748**. Fechar só as três da linha deixa essas sete abertas (proposta de linha **B-183**). Um detector genérico (qualquer `chave: valor` simples seguido de linha mais recuada) deu **0 ocorrência nos 7 workflows de hoje** e reprovou as nove chaves testadas (as sete e `options:`/`image:`), mas é mudança de política maior que a linha pede: uma continuação legítima futura de escalar simples (`run: echo a` com `b` embaixo) passaria a reprovar. Por isso o `@sm` propõe o fechamento **estreito** (as três da linha) e deixa o genérico como decisão D1 (alternativa C) e como B-183.

## Problema

### Em linguagem simples

O projeto tem testes que leem os arquivos de automação do GitHub (os "workflows") para garantir coisas importantes: a imagem do navegador de teste, o usuário com que ele roda, a pasta onde os comandos rodam. Esses testes leem **só a linha** da configuração. Pense numa receita conferida só pela primeira linha de cada instrução: se alguém escreve a instrução e emenda uma palavra na linha de baixo, o auxiliar aprova a primeira linha e a cozinha lê a instrução inteira, com a palavra a mais (`--user 1001` vira `--user 1001 x`).

Esta story trata de três pontos que a `REL-FIX-102` deixou de fora:

1. **Emenda na linha de baixo em três chaves** (`options:`, `image:`, `working-directory:`). Hoje passa. Outras chaves de valor simples (sete medidas) também passam; a story só fecha as três da linha e abre a B-183 para o resto.
2. **Chave escrita em outra forma de YAML (em "fluxo", entre chaves `{ }`).** Procurei uma forma válida que passe: **não achei** (16 tentativas). O que fazer é declarar o limite, com o número.
3. **Caracteres invisíveis que quebram a linha** (CR, U+0085, U+2028, U+2029). Dois leitores de YAML leem a quebra e o terceiro não; nenhum dos 7 workflows de hoje tem um desses caracteres. A regra proposta reprova qualquer um deles em qualquer linha.

Tudo é "falha alto": o teste fica vermelho e o conserto é reescrever a linha. Nenhum comportamento do site muda.

### No código (lido na base `ddc6099`, `web/tests/unit/guardrails/ci-workflows.test.ts` e `.github/workflows/ci.yml`)

| O quê | Onde | Fato |
|---|---|---|
| Leitor de `image:` e `options:` | `:246` e `:247` (`containerOf`) | `section.match(/^ {6}image: (\S+)$/m)` e `/^ {6}options: (.+)$/m`: leem só a linha da chave; `:282` exige `options` igual a `--user 1001` |
| Leitor de `working-directory:` | `:197` (REL-001) e `:367` (REL-FIX-002) | `/^ {8}working-directory: web$/m` e `/defaults:\s*\n\s+run:\s*\n\s+working-directory:\s*web\b/`: só a linha da chave |
| Linhas reais | `ci.yml:315` (`image:`), `:316` (`options: --user 1001`), `:36` e `:323` (`working-directory: web`), `:39` (`uses:` do primeiro checkout) | conferidas por `grep -n` na base |
| Regra de continuação | `CONTINUATION_KEY`, `:2531`; `continuationProblems`, `:2543` a `:2558`; `CONTINUATION_SKIP`, `:2532`; `continuationIndent`, `:2541` | cobre só `persist-credentials`, `node-version`, `project` e `shell` (`(persist-credentials\|node-version\|project\|shell)`) |
| `uses:` | `USES_FORM` e `USES_FIX`, `:1101` e `:1134` (REL-FIX-025, AC22) | já reprova linha de baixo depois de `uses:` aprovado ("a próxima linha que não seja em branco tem de ser outra chave ou outro item"); ver "Divergências" |
| Separador | `DUP_KEY_BREAK`, `:1828` (`/[\r\u0085\u2028\u2029]/`); `unicodeLabel`, `:2704`; `scanWorkflows`, `:2727`; `SEPARATORS_092`, `:2919`; `withWorkflowSource`, `:1906`; `workflowLineCount`, `:1902` | peças que o bloco novo reaproveita; nada delas muda |
| G5 (shell por passo) | `:1019` a `:1040` | busca não ancorada (`(?:^\|[\s{,])["']?shell["']?\s*:`): pega a forma em fluxo |
| Comentário do item (x) | `:850` e `:851` | diz que "a chave em fluxo (`{ shell: sh }`)" e "as outras chaves que os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência B-144)" **não são lidas**; a frase é inexata para `uses:` e para a forma em fluxo de `shell:` (ver "Divergências") |

## Estado de hoje, medido (cabeça `ddc6099`)

Arquivo isolado **748/748** (`# tests 748`, `# pass 748`, `# fail 0`); suíte **2751/2751** (`ℹ tests 2751`, `ℹ pass 2751`, `ℹ fail 0`), "Piso de cobertura: OK.", `exit 0` (coincide com a base dada pelo orquestrador).

### Ponto (1): continuação de valor

Uma linha `x` dois espaços mais recuada que a chave, logo depois da chave, no `ci.yml` da cópia.

| Chave (linha do `ci.yml`) | Arquivo com a amostra | Como os leitores de YAML leem |
|---|---|---|
| `options: --user 1001` (`:316`) | **748/748 (passa)** | PyYAML 6.0.3, libyaml e `yaml` 2.9.0 (0 erros): `--user 1001 x` |
| `image: mcr.microsoft.com/playwright:v1.61.1-resolute@sha256:...` (`:315`) | **748/748 (passa)** | os três: `<imagem>@sha256:... x` |
| `working-directory: web` (`:36`, job `quality`) | **748/748 (passa)** | os três: `web x` |
| `uses:` do primeiro checkout (`:39`) | **reprova: 98 vermelhos de 748** (650 passam; 96 `REL-FIX-025`, 1 `REL-FIX-030`, 1 `AC22`) | não relido; a causa **foi investigada agora**: o teste `AC22 (REL-FIX-025)` acusa `.github/workflows/ci.yml:40: x` com a mensagem "Depois de uma linha uses: aprovada, a próxima linha que não seja em branco tem de ser outra chave...", e as outras dezenas são os testes de fonte da REL-FIX-025 que varrem o `ci.yml` alterado |
| `runs-on:` (`:32`), `timeout-minutes:` (`:33`), `name:` do job (`:31`), `fetch-depth:` (`:41`), `needs:` (`:302`), `cache:` (`:48`), `version:` do `setup-cli` (`:166`) | **748/748 em cada uma (passam)** | não lido (fora da linha; base da B-183) |

Extensão ingênua da regra existente (trocar `(persist-credentials|node-version|project|shell)` por uma lista com as três chaves em `CONTINUATION_KEY`), medida para o `@po` ver o custo de "fechar dentro da regra velha":

| Variante | Resultado | Motivo (lido na saída) |
|---|---|---|
| só `image` | 748/748 | nenhum custo |
| só `working-directory` | **8 vermelhos** (`REL-FIX-092 (AC1): continuation {CR,U+0085,U+2028,U+2029}-antes-do-comentario-shell-defaults` e `...-com-continuacao-shell-defaults`) | a janela de `working-directory: web` alcança a linha `shell: bash` da fonte e o teste espera a chave `shell`, não `working-directory`: mudaria a atribuição de oito fontes existentes (conflita com "nenhum teste existente afrouxado") |
| só `options` | **146 vermelhos** | `backup-supabase.yml:21` tem `options:` sem valor com lista embaixo (entrada `workflow_dispatch`): a regra velha acusa a lista |
| `options`, `image` e `working-directory` exigindo valor na linha (`[^\s#]` depois do `:`) | 8 vermelhos (os de `working-directory` acima) | a exigência de valor tira o falso positivo de `options:`, mas a atribuição das oito fontes continua |

Conclusão: **não mexer em `CONTINUATION_KEY`.** O desenho proposto é um detector novo e separado (bloco A), que não altera nenhuma fonte existente (0 vermelho com ele, 764 e 765 verdes).

### Ponto (2): chave em fluxo

Dezesseis formas **válidas** (0 erros no `yaml` 2.9.0 e no PyYAML 6.0.3, conferido uma a uma) acrescentadas no fim do job `e2e-public` (`shell:` por passo) ou postas no lugar do bloco real (estruturais), `ci.yml` da cópia:

| Forma | Arquivo | Primeiro teste vermelho |
|---|---|---|
| `- { name: Flow, shell: sh, run: echo ok }` | 747/748 | REL-FIX-004 (G5) |
| `- { name: Flow, "shell": sh, run: echo ok }` | 747/748 | REL-FIX-004 (G5) |
| `- { name: Flow, run: echo ok, shell : sh }` | 747/748 | REL-FIX-004 (G5) |
| `- {name: Flow, run: echo ok, shell: sh}` | 747/748 | REL-FIX-004 (G5) |
| `shell: "sh"` em bloco | 747/748 | REL-FIX-004 (G5) |
| `env: { shell: sh }` (falso positivo do G5) | 747/748 | REL-FIX-004 (G5) |
| chave `"sh\x65ll"` (escape) em fluxo e em bloco | 687/748 | AC22 (REL-FIX-030) |
| `shell:` com o valor na linha de baixo | 601/748 | REL-FIX-004 (G5) e outros |
| fluxo de várias linhas com `shell:` | 552/748 | REL-FIX-004 (G5) e outros |
| `? shell` e `: sh` (chave explícita) | 727/748 | REL-FIX-004 (G5) e REL-FIX-092 (AC12) |
| `defaults: { run: { working-directory: web, shell: sh } }` no lugar do bloco | 747/748 | REL-FIX-002 |
| `container: { image: ..., options: --user 0 }` no lugar do bloco | 743/748 | REL-FIX-002 (a) |
| item do `include` em fluxo no lugar do item real | 746/748 | AC16/AC20 |
| item do `include` em fluxo acrescentado | 746/748 | AC16/AC20 |
| `with: { fetch-depth: 0, persist-credentials: true }` no lugar do bloco do checkout | 668/748 | REL-FIX-004 (G2) |

(15 linhas, 16 formas: a linha do escape cobre as duas.) **Nenhuma passa.** Isto **não prova** que não exista forma em fluxo que passe; é busca limitada (ver "Não conferido"). A amostra de `shell` em fluxo que já tinha na linha (`{ shell: bash }` com `x` mais recuado) é YAML inválido (`yaml` 2.9.0: 2 erros `MISSING_CHAR` e `IMPOSSIBLE`; PyYAML 6.0.3: `ScannerError`), medida pelo `@po` na `REL-FIX-102` e não refeita aqui.

### Ponto (3): alternativa W (separadores de linha)

Python sobre `.github/**`: **0** CR, **0** U+0085, **0** U+2028, **0** U+2029 em cada um dos 7 workflows (`backup-restore-test`, `backup-supabase`, `ci`, `deploy-edge-function`, `schema-drift`, `staging`, `supabase-keep-alive`), em `dependabot.yml`, `rulesets/main.json` e `copilot-instructions.md`. `git ls-files --eol .github/workflows`: `i/lf w/lf attr/text eol=lf` nos workflows (o `.gitattributes` tem `* text=auto eol=lf`).

Cada caractere acrescentado ao fim de cinco linhas do `ci.yml` (comentário de linha inteira, `runs-on:`, `timeout-minutes:`, `name:` do job e `name:` de passo): **19 das 20 posições deixam o arquivo 748/748**; a exceção é U+0085 no fim de `name: Quality Gates`, que deixa só o teste `AC16/AC20` vermelho (1 vermelho). Como os leitores leem `runs-on: ubuntu-latest` seguido do separador, de 4 espaços e de `evil: x` (cópia mínima, 0 do `ci.yml`):

| Separador | PyYAML 6.0.3 (e libyaml) | `yaml` 2.9.0 |
|---|---|---|
| CR, U+0085, U+2028, U+2029 | quebra a linha: `{'runs-on': 'ubuntu-latest', 'evil': 'x'}` | 1 erro em cada um; lê `runs-on` como mapa `{"ubuntu-latest<separador>    evil": "x"}` |

Como o runner do GitHub Actions lê essas formas **não foi conferido.**

## Valor

Fecha as pendências da B-153 que têm prova: duas burlas que passam e ficam reprovadas com fonte (as três chaves e os quatro separadores), declara o limite do fluxo com número, e desfaz uma frase inexata do comentário (`uses:` e `{ shell: sh }`). Zero mudança de comportamento do site.

## Comportamento esperado

Nenhum no site. No teste: dois detectores novos e separados (blocos A e B), cada um com teste sobre os workflows reais, fontes de burla, de controle e de falso positivo, e teste de mensagem. O código de `CONTINUATION_KEY`, `continuationProblems`, `caseKeyProblems`, `USES_FORM` e de todas as fontes existentes **não muda**.

## Desenho

**Recomendado (D1 A, D2, D3 fechar): dois blocos acrescentados ao fim do arquivo, depois do último teste (hoje `:3130`), sem alterar linha existente.** Protótipo medido na cópia (SHA-256 do arquivo resultante com A e B: `98e0ce9ca5b7e92c25c51d4e3fdc7875d4bab244ca2503b60e2b15598de5a7b3`, 3268 linhas; linha mais longa dos blocos: 201 caracteres, a mais longa do arquivo hoje tem 367). O `@po` pode renomear identificadores; o **comportamento** (as fontes, as chaves e os números) é o que o AC fixa.

### Bloco A (ponto (1)): `valueContinuationProblems`

Decisões embutidas, todas medidas: (a) detector **separado**, para não mexer em `CONTINUATION_KEY` (ver as quatro variantes acima); (b) exige valor na linha (`[ \t]+[^\s#]` depois do `:`), para `options:` seguido de lista (entrada `workflow_dispatch` de `backup-supabase.yml:21`) não ser acusado; sem a exigência: 756/765 (mutante MV5); (c) chave só em forma simples e sem `- ` na frente: as leituras de hoje (`^ {6}options: `, `^ {6}image: `, `^ {8}working-directory: web$`) já exigem a forma simples, então uma chave escrita de outro jeito deixa de ser lida e o teste de hoje fica vermelho por outro motivo (por leitura, não por amostra); (d) recuo contado só em espaços, como `continuationIndent` de hoje; TAB no recuo é a B-154 (4).

```ts
// REL-FIX-117 (B-153, ponto (1); resto da B-144). `valueContinuationProblems`: `options:` (do `container:`), `image:` e
// `working-directory:` com valor na linha e, depois, uma linha mais recuada (a primeira que não seja em branco nem
// comentário de linha inteira). O YAML junta essa linha ao valor ("--user 1001 x") e os testes que leem essas chaves
// só na linha não a veem. Valor vazio (`options:` seguido de lista) e valor que abre com `#` não são lidos.
type ValueProblem = { file: string, line: number, key: string, text: string }
const VALUE_KEY = /^([ \t]*)(options|image|working-directory):[ \t]+[^\s#]/

function valueContinuationProblems(file: string, source: string): ValueProblem[] {
  const lines = source.split('\n')
  return lines.flatMap((text, index) => {
    const match = VALUE_KEY.exec(text)
    if (!match) return []
    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
    if (end < 0 || continuationIndent(lines[end]) <= match[1].length) return []
    return [{ file, line: end + 1, key: match[2], text: lines[end].trim().slice(0, 120) }]
  })
}

const VALUE_FIX = 'continuação de valor em chave que um guardrail de texto lê só na linha da chave (REL-FIX-117, B-153): '
  + 'os testes do container e do defaults.run leem "options:", "image:" e "working-directory:" só na linha da chave; '
  + 'uma linha de baixo mais recuada junta-se ao valor ("options: --user 1001" mais "x" é lido pelo YAML como "--user 1001 x"). '
  + 'Conserto: apague a linha de continuação e deixe o valor inteiro na linha da chave; linha em branco e comentário entre a chave e a próxima chave não reprovam. '
  + 'Para uma continuação de propósito, abra uma story que crie a exceção.'

function assertNoValueContinuations(problems: ValueProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (continuação de "${problem.key}")`).join('\n')}\n${VALUE_FIX}`,
  )
}

const P6_117 = '      '
const IMAGE_117 = `${P6_117}image: mcr.microsoft.com/playwright:v1.0.0`
type ValueSource117 = { id: string, group: 'B' | 'C' | 'FP', lines: string[], key?: string }
const SOURCES_117_VALUE: ValueSource117[] = [
  { id: 'options-simples', group: 'B', key: 'options', lines: ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, `${P6_117}  x`] },
  { id: 'image-simples', group: 'B', key: 'image', lines: ['    container:', IMAGE_117, `${P6_117}  x`, `${P6_117}options: --user 1001`] },
  { id: 'working-directory-simples', group: 'B', key: 'working-directory', lines: ['    defaults:', '      run:', '        working-directory: web', '          x'] },
  { id: 'working-directory-branco-e-comentario', group: 'B', key: 'working-directory', lines: ['    defaults:', '      run:', '        working-directory: web', '', '          # nota', '          x'] },
  { id: 'irma-do-mesmo-recuo', group: 'C', lines: ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, '    env:', '      A: b'] },
  { id: 'comentario-recuado-e-irma', group: 'C', lines: ['    defaults:', '      run:', '        working-directory: web', '          # nota', '        shell: bash'] },
  { id: 'options-lista-sem-valor', group: 'C', lines: ['      options:', '        - completo', '        - parcial'] },
  { id: 'options-escalar-em-bloco', group: 'FP', key: 'options', lines: ['    container:', IMAGE_117, `${P6_117}options: |`, `${P6_117}  --user 1001`] },
]

const valueSourceProblems = ({ lines }: ValueSource117) => scanWorkflows(valueContinuationProblems, withWorkflowSource('ci.yml', lines))

test('REL-FIX-117 (AC1): nenhum workflow tem continuação de valor em options, image ou working-directory', () => {
  assertNoValueContinuations(scanWorkflows(valueContinuationProblems, readWorkflow))
})

for (const source of SOURCES_117_VALUE) {
  const { id, group, lines, key } = source
  test(`REL-FIX-117 (AC1): value ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = valueSourceProblems(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount('ci.yml')
    for (const problem of problems) {
      assert.equal(problem.file, 'ci.yml', `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
      assert.equal(problem.key, key, `${id}: chave acusada`)
    }
  })
}

test('REL-FIX-117 (AC1): a falha da continuação de valor lista arquivo, linha física, texto e chave, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoValueContinuations(scanWorkflows(valueContinuationProblems, withWorkflowSource('ci.yml', ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, `${P6_117}  x`]))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 4}: x (continuação de "options")\n`), `mensagem sem a linha: ${error.message}`)
      assert.equal(error.message.split('Conserto: apague').length, 2, `conserto repetido: ${error.message}`)
      return true
    },
  )
})
```

### Bloco B (ponto (3)): `separatorProblems`

```ts
// REL-FIX-117 (B-153, ponto (3); alternativa W da B-140). `separatorProblems`: CR, U+0085, U+2028 e U+2029 em qualquer
// linha de workflow (a linha acusada é a física, contada por LF). Os leitores de YAML divergem nesses caracteres (o PyYAML
// 6.0.3 e o libyaml quebram a linha; o `yaml` 2.9.0 acusa erro e junta o texto) e os guardrails de texto leem por LF.
type SeparatorProblem = { file: string, line: number, key: string, text: string }

function separatorProblems(file: string, source: string): SeparatorProblem[] {
  return source.split('\n').flatMap((physical, index) => DUP_KEY_BREAK.test(physical)
    ? [{ file, line: index + 1, key: 'separador', text: physical.replace(CONTINUATION_BREAKS, unicodeLabel).trim().slice(0, 120) }]
    : [])
}

const SEPARATOR_FIX = 'separador de linha no meio de uma linha de workflow (REL-FIX-117, B-153): CR, U+0085, U+2028 e U+2029 quebram a linha para um leitor de YAML e não para outro, '
  + 'e os guardrails de texto leem a linha física por LF. Conserto: apague o caractere (mostrado como <U+XXXX>) e, se for fim de linha CRLF, grave o arquivo com LF.'

function assertNoSeparators(problems: SeparatorProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${SEPARATOR_FIX}`,
  )
}

type SeparatorSource117 = { id: string, group: 'B' | 'C', lines: string[] }
const SOURCES_117_SEPARATOR: SeparatorSource117[] = [
  ...SEPARATORS_092.map(([name, char]): SeparatorSource117 => ({ id: `${name}-no-meio-da-linha`, group: 'B', lines: ['      - name: Extra', `        run: echo a${char}b`] })),
  { id: 'sem-separador', group: 'C', lines: ['      - name: Extra', '        run: echo ab'] },
]

test('REL-FIX-117 (AC2): nenhum workflow tem CR, U+0085, U+2028 ou U+2029 em linha alguma', () => {
  assertNoSeparators(scanWorkflows(separatorProblems, readWorkflow))
})

for (const { id, group, lines } of SOURCES_117_SEPARATOR) {
  test(`REL-FIX-117 (AC2): separator ${id} (${group === 'B' ? 'burla' : 'controle'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = scanWorkflows(separatorProblems, withWorkflowSource('ci.yml', lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const start = workflowLineCount('ci.yml')
    assert.deepEqual(problems.map(({ file, line }) => [file, line]), [['ci.yml', start + 2]], `${id}: linha acusada`)
  })
}

test('REL-FIX-117 (AC2): a falha do separador lista arquivo, linha física e texto com o caractere em <U+XXXX>, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoSeparators(scanWorkflows(separatorProblems, withWorkflowSource('ci.yml', ['      - name: Extra', '        run: echo a\u{2028}b']))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: run: echo a<U+2028>b\n`), `mensagem sem a linha: ${error.message}`)
      assert.equal(error.message.split('Conserto: apague').length, 2, `conserto repetido: ${error.message}`)
      return true
    },
  )
})
```

**Decisão de desenho do bloco B:** reaproveita `DUP_KEY_BREAK` (já exigido pelo teste da REL-FIX-039 e pelas fontes de 092), `CONTINUATION_BREAKS` e `unicodeLabel` só para mostrar o caractere como `<U+XXXX>` (o CR vira `<U+000D>`). Os controles `CRLF-no-fim-da-linha` e as fontes de 092 continuam como estão: não passam por este detector.

### Alternativas por ponto (custo medido)

- **(1) B, declarar:** 0 teste, comentário no AC5-alt. Custo: as três burlas seguem passando (748/748); o leitor do `ci.yml` real continua sem aviso de que `options: --user 1001` mais `x` embaixo vira `--user 1001 x`.
- **(1) C, genérico:** trocar `(options|image|working-directory)` por `[A-Za-z0-9_.-]+` e o `[^\s#]` por `[^\s#|>]`. Medido na cópia: 0 vermelho nos 7 workflows reais; reprova as nove chaves testadas (`runs-on`, `timeout-minutes`, `name`, `fetch-depth`, `needs`, `cache`, `version`, `options`, `image`); o único vermelho do arquivo (763/764) é a fonte `options-escalar-em-bloco`, que deixa de ser falso positivo (virar controle). **Custo:** uma continuação legítima futura de escalar simples reprova; mudança de política que a B-153 não pede; também deixaria a B-183 sem objeto. Não recomendado agora.
- **(2) só declarar:** não há o que fechar.
- **(3) B, declarar:** 0 teste. Custo: 19 de 20 posições passam; a lacuna que a B-140 já declarou segue.

## Critérios de Aceitação

Redigidos para o caminho recomendado (fechar (1), declarar (2), fechar (3)); as variantes por decisão do `@po` estão em "Variantes dos AC por decisão".

- **AC1 (B-153 (1)).** O bloco A entra, caractere a caractere, ao fim de `web/tests/unit/guardrails/ci-workflows.test.ts` (as fontes e o texto de `VALUE_FIX` são o do bloco). **Hoje:** as três burlas passam (748/748 com cada uma). **Com o bloco:** arquivo 758/758; as quatro fontes `B` reprovam com `key` igual à escrita (`options`, `image`, `working-directory`, `working-directory`), `file` `ci.yml` e linha dentro da faixa da fonte; as três `C` passam; a `FP` (`options-escalar-em-bloco`) reprova; o teste sobre os 7 workflows reais passa **sem editar workflow**; o teste de mensagem passa (linha `ci.yml:<start+4>: x (continuação de "options")` e o conserto uma vez).
- **AC2 (B-153 (3)).** O bloco B entra, caractere a caractere. **Hoje:** 19 de 20 posições passam (tabela do ponto (3)). **Com o bloco:** arquivo 755/755 isolado (ou 765/765 junto com o A); as quatro fontes `B` reprovam na linha `start + 2`, a `C` passa; o teste sobre os 7 workflows passa sem editar workflow; o teste de mensagem passa (`run: echo a<U+2028>b` e o conserto uma vez).
- **AC3 (B-153 (2)).** Nenhum código. O parágrafo de comentário do AC5 diz o número medido (16 formas, nenhuma passa) e que a busca é limitada.
- **AC4 (mutantes).** Os mutantes da tabela "Mutantes" abaixo **morrem** com os blocos (1 vermelho ou mais cada, com os nomes previstos); cada "De" casa exatamente uma vez. `@dev` e `@qa` os repetem. **Fora do AC:** MH, ML e qualquer mutante novo além dos listados (regra de parada).
- **AC5 (comentário).** Um parágrafo de comentário é acrescentado ao item (x), **logo depois da linha 866** (fim do parágrafo da REL-FIX-102) e antes da linha em branco 867, **sem alterar linha existente**; texto fixado pelo `@po` a partir do rascunho abaixo; cada frase verdadeira por execução (lista F1 a F9). A frase não usa "todo", "sempre" nem "nenhum" onde a execução só mostra os 7 workflows de hoje, e não afirma como o runner do GitHub Actions lê as formas.
- **AC6 (nada afrouxado).** `git diff` do arquivo de teste: **0 linha `-`**; linhas `+` = as dos blocos (138) mais as do comentário (AC5); contagens só crescem: arquivo 748 para **765** e suíte **base + 17** (medido: 2751 para 2768; no CI vale a base do `main` no momento, mais 17, não um total fixo); nenhuma asserção, `test(`, fonte existente ou laço alterado; os testes reais `REL-FIX-086 (AC7)`, `REL-FIX-079 (AC4)`, `REL-FIX-092 (AC1)` a `(AC13)` e `REL-FIX-025 (AC22)` sobre os 7 workflows continuam verdes **sem editar workflow**.
- **AC7 (gates).** `lint`, `typecheck` e `test` da raiz verdes, "Piso de cobertura: OK."; o teste `guardrails-sem-import` verde (o bloco não acrescenta `import`); `check:migrations` PASS.
- **AC8 (limpeza).** `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/CLAUDE.md`, o plano e `docs/STATUS.md` sem diff; varredura Python do arquivo tocado e da story: 0 caractere Cf, 0 Zs fora de U+0020, 0 CR; sem arquivo de experimento na árvore; sem `web/node_modules` no worktree.
- **AC9 (limite declarado).** Não pede conferência do runner do GitHub Actions, não muda `CASE_KEY_FIX`, `CONTINUATION_KEY`, `USES_FORM` nem a regra da REL-FIX-079, e não abre os pontos (4), (5) e (6) da B-154.

### Variantes dos AC por decisão

- **D1 = declarar (1):** AC1 sai (sem bloco A; contagem −10); entra no comentário (AC5-alt) uma frase com as três burlas medidas e a linha `ci.yml` de cada uma.
- **D1 = genérico (C):** AC1 fica com o regex trocado e a fonte `options-escalar-em-bloco` vira controle (contagem igual, +10); o `@dev` repete a varredura nos 7 workflows (0 ocorrência hoje) e as nove chaves.
- **D3 = declarar (3):** AC2 sai (sem bloco B; contagem −7); entra no comentário (AC5-alt) a frase "19 de 20 posições medidas passam; a B-140 já declarou a lacuna".

## Mutantes (troca de texto, cópia de `ddc6099` com os blocos A e B; cada trecho "De" casou 1 vez)

Medidos na cópia com A e B (765 testes no arquivo). "Vivo na base" não se aplica: o código mutado é o novo; o que a base mostra é a lacuna (três burlas e 19 posições passam, tabelas acima).

| Id | Mutante (onde) | Resultado com os blocos |
|---|---|---|
| MV1 | `continuationIndent(lines[end]) <= match[1].length` trocado por `<` | **morto**, 9 vermelhos (o teste dos workflows reais e as fontes `B`) |
| MV2 | tira `options` da regex | **morto**, 3 vermelhos (`options-simples`, `options-escalar-em-bloco` e a mensagem) |
| MV3 | tira `image` | **morto**, 1 vermelho (`image-simples`) |
| MV4 | tira `working-directory` | **morto**, 2 vermelhos (as duas fontes de `working-directory`) |
| MV5 | tira a exigência de valor (`[ \t]+[^\s#]` vira nada) | **morto**, 9 vermelhos (o teste dos workflows reais acusa `backup-supabase.yml:21` e as fontes) |
| MV6 | não pula linha em branco nem comentário (`!CONTINUATION_SKIP.test(line)` vira nada) | **morto**, 2 vermelhos (`working-directory-branco-e-comentario` e `comentario-recuado-e-irma`) |
| MV8 | acusa a linha da chave (`end + 1` vira `index + 1`) | **morto**, 1 vermelho (a mensagem) |
| MC1 | `CONTINUATION_SKIP` trocado por só-branco (comentário deixa de ser pulado) | **morto**, 1 vermelho (`comentario-recuado-e-irma`) |
| MT | tira o `trim()` do texto acusado | **morto**, 1 vermelho (a mensagem) |
| MS1 a MS4 | o separador deixa de reconhecer CR, U+0085, U+2028 ou U+2029 (um por caractere) | **mortos**, 1 vermelho cada (a fonte do caractere); MS3 também derruba a mensagem (2) |
| MS5 | `line: index + 1` vira `index` | **morto**, 5 vermelhos (as quatro fontes `B` e a mensagem) |
| MS6 | tira o rótulo `<U+XXXX>` (`replace(CONTINUATION_BREAKS, unicodeLabel)`) | **morto**, 1 vermelho (a mensagem) |
| MH (declarado) | `[^\s#]` vira `[^\s]` (valor que abre com `#` passa a ser lido) | **vivo**, 765/765: nenhuma fonte com valor que abra com `#`; não é burla (o teste de hoje lê `# nota` como valor de `options` e reprova por outro motivo) |
| ML (declarado) | `slice(0, 120)` vira `slice(0, 1200)` no texto do valor | **vivo**, 765/765: nenhuma fonte com linha acusada de mais de 120 caracteres |

MH e ML ficam vivos de propósito (regra de parada). A numeração pula MV7 (mutante descartado na medição, sem resultado a registrar).

## Sobreposição com a B-154 (mesmo arquivo)

A B-154 (`docs/plano-conclusao-2026-12.md:204`) toca o mesmo arquivo e fica **fora**. O que se sobrepõe:

- **Conflito de texto:** as duas acrescentam ao fim do arquivo (blocos novos) e ao comentário do item (x) depois da linha 866; quem entrar depois faz rebase e põe o parágrafo seguinte. Esta story **só acrescenta**; a B-154 também (0 `-`). Os blocos A e B não usam o nome de nenhuma peça que a B-154 vai mexer (`continuationProblems`, `CONTINUATION_KEY`, `caseKeyProblems`) além de **ler** `CONTINUATION_SKIP`, `continuationIndent`, `DUP_KEY_BREAK`, `CONTINUATION_BREAKS`, `unicodeLabel`, `scanWorkflows`, `SEPARATORS_092`, `withWorkflowSource` e `workflowLineCount`: se a B-154 renomear uma delas, o bloco A ou B quebra no `tsc`, não em silêncio.
- **(4) TAB no recuo:** o detector do bloco A conta o recuo só em espaços (como `continuationIndent`), então o mesmo limite vale aqui (linha de continuação começando por TAB não é lida); é YAML inválido pelo PyYAML (B-154 (4)). **Não** é fechado aqui.
- **(5) caça aberta:** o item "outras formas de `shell:`, `- project:`, `persist-credentials`, `node-version`" fica na B-154. A caça de **outras chaves** de valor simples com continuação (sete medidas passam) vira a B-183, não a B-154.
- **(6) mutantes:** `último pedaço`, `aspa de fechamento independente` e `{0,3}`/`{0,4}` ficam na B-154; nenhum deles é tocado pelo bloco A ou B.
- **Ponto (2) × B-154 (5):** a B-154 (5) cita "outras formas sem fonte de escrever `shell:`..." como caça aberta; a busca de 16 formas em fluxo desta story pode ser contada como parte dela, sem reabrir.

## Rascunho do comentário (AC5; **SUBSTITUÍDO** pelo texto que o `@po` fixar; o `@dev` não cola este rascunho)

Dez linhas `+`, depois da 866, sem alterar linha existente. Cada afirmação tem execução atrás (F1 a F9). As crases estão como no arquivo.

```text
//     REL-FIX-117 (B-153, pontos (1), (2) e (3); resto da B-144). O teste REL-FIX-117 (AC1) (`valueContinuationProblems`) reprova,
//     nos workflows lidos, `options:`, `image:` e `working-directory:` com valor na linha e linha mais recuada embaixo (a primeira
//     que não seja em branco nem comentário de linha inteira): o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem `--user 1001 x`, a
//     imagem seguida de ` x` e `web x`, sem erro. NÃO é lido: valor vazio (`options:` com lista embaixo), valor que abre com `#`, chave
//     fora da forma simples, e TAB no recuo (B-154). `options: |` com linha mais recuada reprova (falso positivo aceito, fonte
//     `options-escalar-em-bloco`). A frase acima que põe `uses:` entre as chaves não lidas vale só para a regra da REL-FIX-079: o teste
//     REL-FIX-025 (AC22) reprova `uses:` com linha mais recuada embaixo. Sete outras chaves de valor simples (`runs-on:`,
//     `timeout-minutes:`, `name:` do job, `fetch-depth:`, `needs:`, `cache:` e `version:`) com `x` mais recuado passam: pendência da B-183.
//     Chave em fluxo: 16 formas válidas (`{ shell: sh }` em passo, `defaults`, `container`, `include`, `with`) reprovam hoje; a busca é
//     limitada e não prova que outra não passe. O teste REL-FIX-117 (AC2) reprova CR, U+0085, U+2028 e U+2029 em qualquer linha dos workflows lidos.
```

Frases por execução: **F1** os três leitores leem as três chaves juntando a linha (tabela do ponto (1)); **F2** `uses:` + `x` reprova (98 vermelhos, `AC22 (REL-FIX-025)`); **F3** as sete chaves passam com `x` (748/748 cada); **F4** `options: |` com linha mais recuada reprova (fonte `FP`); **F5** valor vazio não é lido (controle `options-lista-sem-valor`); **F6** "chave fora da forma simples" e "TAB no recuo" são leitura do código (`VALUE_KEY` e `continuationIndent`), não amostra; **F7** as 16 formas reprovam (tabela do ponto (2)); **F8** o AC2 reprova as quatro (fontes); **F9** o texto não afirma como o runner lê. O texto do `@po` pode enxugar. **Não dizer** "nenhum" nem "todo" sobre os workflows além do que o teste confere.

**AC5-alt (se D1 = declarar (1) ou D3 = declarar (3)):** no lugar da frase de cada ponto declarado, uma frase com a forma medida e o número (por exemplo: "`options: --user 1001` com `x` mais recuado embaixo, `image:` e `working-directory:` idem: o arquivo passa 748/748 e o YAML lê `--user 1001 x`; pendência declarada, não promessa deste teste"). Sem código.

## Regra de parada do gate do `@qa` (proposta; o `@po` fixa)

1. **Confere:** AC1 a AC9; as fontes e os dois blocos letra a letra; as linhas do parágrafo iguais ao texto do `@po`; MV1 a MV6, MV8, MC1, MT e MS1 a MS6 mortos, cada "De" casando 1 vez; MH e ML vivos (declarados); `numstat` 0 `-`; suíte base + 17; lint, typecheck, piso, `check:migrations`, varredura de invisíveis; F1 a F9 por execução.
2. **Vai para B-183 ou B-154 sem iteração:** outras chaves de valor simples; TAB no recuo; chave entre aspas ou em fluxo com continuação; forma em fluxo que passe (se o `@qa` achar uma: linha nova, não iteração); mutante novo além dos listados; limite finito de `-`.
3. **Itera só se:** frase F1 a F9 falsa por execução; comentário diferente do texto do `@po`; fonte diferente da letra; linha `-` ou teste, asserção, fonte ou laço existente alterado; mutante da tabela vivo com os blocos; gate local vermelho; arquivo real de workflow editado.
4. **Máximo de uma iteração do `@dev`**; depois, FAIL e volta ao `@po`.

## Tarefas (ordem TDD)

- [x] `@po` decide D1 a D6 e fixa o texto do comentário e a regra de parada (seção "Validação do `@po`").
- [x] `@dev` repete as amostras da base (748/748 com cada burla de (1); 19 de 20 posições de (3)) e registra o vermelho que o teste novo prova.
- [x] `@dev` acrescenta o bloco A (se D1 fechar) e confere 758/758 e MV1 a MV6, MV8, MC1 e MT mortos.
- [x] `@dev` acrescenta o bloco B (se D3 fechar) e confere 755/755 (ou 765/765 com A) e MS1 a MS6 mortos.
- [x] `@dev` acrescenta o parágrafo de comentário (AC5) e roda `eslint` do arquivo.
- [x] `@dev` roda `lint`, `typecheck`, `test` da raiz, `check:migrations` e a varredura de invisíveis; confere 0 linha `-`.
- [ ] `@qa` repete mutantes e confere AC6 e AC8.
- [ ] Orquestrador aplica o texto do plano abaixo (B-183; ajuste da B-153) no PR de registro.
- [x] Reabertura (INFO-RF117-01): `@dev` aplica o diff da seção "Reabertura do `@po`" com `git apply`, confere SHA-256 `fcdf6b66...37d6`, 770/770, suíte base + 22, lint, typecheck, `check:migrations` e invisíveis; Ready → InReview.
- [ ] Reabertura: `@qa` refaz o gate pela regra de parada da reabertura; o orquestrador aplica as linhas B-153, B-183 e B-184 da reabertura (prevalecem).

## Riscos

- **Falso positivo de edição legítima futura (bloco A):** `options:`, `image:` ou `working-directory:` com valor e linha mais recuada embaixo reprova (por exemplo `options: |`, medido como falso positivo aceito). Conserto: valor numa linha só.
- **Falso positivo do bloco B:** qualquer CR, U+0085, U+2028 ou U+2029 em qualquer linha (inclusive comentário e corpo de `run: |`) reprova. Quem editar o workflow num editor que grave CRLF vê vermelho; o `.gitattributes` fixa `eol=lf` nos workflows, o que reduz o risco, mas não o elimina para quem cola texto de fora.
- **Conflito de merge com a B-154** (mesmo arquivo, mesmo fim de arquivo): ver "Sobreposição".
- **Dependência das versões dos leitores:** a frase cita só `yaml` 2.9.0, PyYAML 6.0.3 e libyaml medidos; outra versão pode ler diferente.
- **A estimativa de 0,1 d é palpite;** a família já gastou rodadas de gate. A regra de parada é o freio.
- **Escopo que cresce:** a descoberta das sete chaves convida a fechar o genérico; a story não o faz (D1 C).

## Fora de escopo

- Os pontos (4), (5) e (6) da B-154, inclusive TAB no recuo, outras grafias de `shell:`/`project:`/`persist-credentials`/`node-version`, e os mutantes `último pedaço`, `aspa de fechamento independente`, `{0,3}` e `{0,4}`.
- As outras sete chaves de valor simples (B-183).
- Mudar `CASE_KEY_FIX`, `CONTINUATION_KEY`, `continuationProblems`, `caseKeyProblems`, `USES_FORM` ou qualquer fonte existente.
- Alterar workflow de verdade (`.github/`), conferir o runner do GitHub Actions, corrigir linhas existentes do comentário (a frase inexata de `:850` e `:851` é **complementada**, não editada, para o diff ter 0 linha `-`).

## Não conferido

- Como o runner do GitHub Actions lê `options:`/`image:`/`working-directory:` com linha de baixo, a forma em fluxo e os quatro separadores (sem execução hospedada).
- CI, Node 22.18.0 do CI (medi com Node v22.23.5), `check:predeploy`, CodeRabbit (CLI só no WSL do dono; não rodado).
- A suíte com **só** o bloco A (2761) e **só** o bloco B (2758): contas, não medidas; medi a suíte com A e B (2768) e o arquivo isolado com A (758), com B (755) e com A e B (765).
- A variante genérica (C) com a fonte `options-escalar-em-bloco` virada controle: medi só 763/764 com a fonte como está.
- Chave entre aspas e TAB no recuo no bloco A: só por leitura do código, sem amostra.
- A busca em fluxo: 16 formas, escolhidas por mim; não é prova de inexistência. Cada forma foi conferida como YAML válido no `yaml` 2.9.0 e no PyYAML 6.0.3, mas só no `ci.yml`.
- As sete chaves da B-183: medi uma por chave, em uma posição, só no `ci.yml`; se o `name:` do job (`Quality Gates x`) quebraria o check obrigatório do ruleset no GitHub, não conferi.
- Se o `uses:` seguido de `x` já tinha causa documentada fora do teste `AC22 (REL-FIX-025)`: li a mensagem do teste; não li a story da REL-FIX-025.
- Que a numeração B-183 siga livre no plano no momento do registro (hoje o plano termina na B-175, e o orquestrador usa B-176 a B-182 em outras frentes).

## Divergências da linha B-153 do plano (para o orquestrador; o `@sm` não edita o plano)

1. **Base de testes:** a linha cita 745/745 (base `13cad93`, antes da `REL-FIX-102`); hoje o arquivo tem **748/748** e a suíte **2751**. "98 vermelhos de 745" é **98 de 748** (medido hoje).
2. **`uses:` não é lacuna:** a linha trata `uses:` como "reprova, causa não investigada"; investigado: é a regra `AC22 (REL-FIX-025)` (já fecha a continuação de `uses:`). O comentário de `:851` ("NÃO é lido: ... `uses:`") é inexato para essa regra. A story complementa o comentário, sem editar a linha.
3. **Ponto (2):** a linha diz "falta procurar forma em fluxo válida que passe". Procurei: **16 formas válidas, nenhuma passa** (G5 não é ancorado e pega o fluxo; REL-FIX-002, REL-FIX-004 e REL-FIX-030 pegam o resto). O comentário de `:850` diz que `{ shell: sh }` "NÃO é lido"; para o G5 isso é inexato (a forma em fluxo reprova).
4. **Ponto (1) é só uma amostra da classe:** sete outras chaves passam (tabela); a linha cita quatro.
5. **Ponto (3) "0 de cada nos 7 workflows"** confirmado; **"não prototipada"**: prototipada aqui (bloco B, 7 testes).
6. **Estimativa:** 0,1 d da linha (palpite); a story fechando (1) e (3) tem +17 testes e 138 linhas, maior que a REL-FIX-102 (3 fontes e 10 linhas). Se o `@po` achar demais, a saída é D1 B ou D3 B (declarar), 0 teste.
7. **Linha B-154 diz que os mutantes vivos foram "refeitos em 748/748":** não os refiz (fora de escopo).

## Texto proposto para o plano (o `@sm` não edita; quem aplica é o orquestrador depois do gate)

Linhas com 7 barras (6 colunas, tabela B), uma linha física cada, sem barra vertical dentro do texto.

**Linha nova B-183** (outras chaves de valor simples com continuação; só entra se D1 = A estreito):

```text
| B-183 | Guardrails de texto dos workflows (resto da B-153, ponto (1); story `REL-FIX-117`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Chaves de valor simples que nenhum guardrail lê além da linha da chave: medido pelo `@sm` em 2026-12-15 em cópia de `ddc6099`, uma linha `x` dois espaços mais recuada logo depois de `runs-on:` (`ci.yml:32`), `timeout-minutes:` (`:33`), `name:` do job `quality` (`:31`), `fetch-depth:` (`:41`), `needs:` (`:302`), `cache:` (`:48`) e `version:` do `supabase/setup-cli` (`:166`) deixa o arquivo 748/748 em cada uma. Um detector genérico (qualquer `chave: valor` simples seguido de linha mais recuada, valor que não abra com `#`, com o indicador de bloco literal ou com `>`) deu 0 ocorrência nos 7 workflows de hoje e reprovou as nove chaves testadas; custo: uma continuação legítima futura de escalar simples reprova. Pede decisão (reprovar o genérico ou declarar) e conferir se `name:` do job com continuação quebra o check obrigatório do ruleset. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-153 (REL-FIX-117) | 0,1 d (palpite, não medido) | a forma reprova com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**B-184:** não proposta (nada mais sobra: o ponto (2) fecha declarado e o ponto (3) fecha ou declara, ambos sem resíduo com dono).

**Ajuste da B-153** (acrescentar logo antes de ` Baixa prioridade (teórico) |` da linha B-153, depois do merge da story):

```text
 Pontos (1), (2) e (3) tratados pela `REL-FIX-117` (medido pelo `@sm` em 2026-12-15 em cópia de `ddc6099`, arquivo 748/748 e suíte 2751): (1) `options:`, `image:` e `working-directory:` seguidos de linha mais recuada passam em 748/748 e o `yaml` 2.9.0, o PyYAML 6.0.3 e o libyaml leem o valor juntado; `uses:` já reprova pela `REL-FIX-025` (AC22); as outras sete chaves de valor simples medidas passam e vão para a B-183; (2) 16 formas válidas em fluxo tentadas, todas reprovam hoje, limite declarado; (3) CR, U+0085, U+2028 e U+2029: 0 nos 7 workflows, 19 de 20 posições medidas passam hoje.
```

(O texto do bloco "Ajuste" assume D1 A e D3 fechar; o `@po` troca "tratados" por "implementados" ou "declarados" conforme decidir.)

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; migrations intactas. Sem PII (amostras sintéticas; a imagem do Playwright é a do `ci.yml` público). Sem service role, sem cron, sem produção. Artigo IV (No Invention): cada AC rastreia a um ponto da linha B-153 ou a uma medição em cópia; números só de execução; o que não foi conferido está declarado acima. Calculadoras e clínica: nenhum valor clínico envolvido.

## File List

- `web/tests/unit/guardrails/ci-workflows.test.ts` (blocos A e B ao fim; parágrafo de comentário depois da linha 866; 154 linhas `+`, 0 `-`; entregue pelo `@dev` no commit `8e2b1e1`; na reabertura, diff de 23 `+` e 4 `-` sobre `8e2b1e1`, 173 `+` e 0 `-` sobre `ddc6099`, SHA-256 final `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6`, 3303 linhas, aplicado pelo `@dev` com `git apply` no commit `6550c27`)
- `docs/stories/REL-FIX-117.guardrails-de-workflow-continuacao-de-valor-em-options-image-e-working-directory-chave-em-fluxo-e-separadores-de-linha-so-teste.md` (esta story; Status, tarefas, File List, Dev Agent Record e Change Log atualizados pelo `@dev`)
- `docs/qa/gates/REL-FIX-117-*.yml` (gate do `@qa`, depois)

## Decisões abertas para o `@po`

- **D1 (ponto (1)).** **Proposta: A, fechar estreito** (bloco A, três chaves, +10). Alternativas: **B** declarar (0 teste); **C** genérico (mesma contagem; mudança de política). Motivo da proposta: é o que a linha pede, 0 falso positivo e 0 teste existente tocado; a classe maior vai para B-183 com a decisão separada.
- **D2 (ponto (2)).** **Proposta: declarar** com o número medido (16 formas, nenhuma passa). Alternativa: pedir mais busca antes de declarar (custo: caça sem fim, como a B-154 (5)).
- **D3 (ponto (3)).** **Proposta: fechar** (bloco B, +7): regra simples, 0 ocorrência hoje, fecha a classe inteira dos separadores em qualquer linha. Alternativa: declarar (0 teste). Risco de fechar: ver "Riscos".
- **D4 (comentário).** **Proposta:** complementar o texto de `:850` e `:851` com o parágrafo do AC5 (0 linha `-`), em vez de editá-las. Alternativa: editar as duas linhas (1 ou 2 linhas `-` no diff; exige exceção ao "0 `-`" do AC6).
- **D5 (estimativa e corte).** **Proposta: 0,1 d** (palpite) para (1) e (3) juntos; se o `@po` achar o bloco B grande, separar (3) numa story própria é possível (blocos independentes).
- **D6 (B-183).** **Proposta:** abrir a B-183 só se D1 = A; se D1 = C, a B-183 não é necessária.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (B-153 `:203`), dependência (092 e 102 no `main`), valor em linguagem simples |
| 2. Guia técnico | PASS | arquivo:linha conferidos em `ddc6099`; blocos A e B prototipados e medidos (765/765, suíte 2768, lint 0, tsc 0) |
| 3. Referências | PASS | plano, story e gate da REL-FIX-102, REL-FIX-025 (AC22), B-154 |
| 4. Auto-contenção | PARTIAL | texto do comentário e regra de parada a fixar pelo `@po`; D1 a D6 abertas; suítes parciais não medidas |
| 5. Testabilidade | PASS | cada AC com número medido (748, 758, 755, 765, 2751, 2768) e mutantes com De/Para |

Resultado: **READY para o `@po`**, com a ressalva da seção 4. CodeRabbit: não rodado (CLI só no WSL do dono). Os comandos `diagnose-synapse` e `checklist-runner` anexados ao pedido não foram executados (fora da missão de redigir a story).

## Validação do `@po` (Pax, 2026-12-15)

### Checklist de 10 pontos (`validate-next-story`, `story-lifecycle.md`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | longo, mas diz as três chaves, a chave em fluxo, os separadores e "só teste" |
| 2 | Descrição completa | PASS | problema em linguagem simples e no código; `arquivo:linha` conferidos na cópia (dois ajustes abaixo: `backup-supabase.yml:20` e a ordem `:197`/`:367`) |
| 3 | ACs testáveis | PASS | AC1 a AC9 com número, fonte letra a letra e mutante com De/Para; AC5 e AC6 completados pelo `@po` (texto exato e `numstat` 154/0) |
| 4 | Escopo (dentro e fora) | PASS | (1) estreito, (2) declarado, (3) fechado; genérico e TAB do bloco A na B-183; (4), (5), (6) na B-154 |
| 5 | Dependências | PASS | `REL-FIX-092` e `REL-FIX-102` no `main`; nenhuma outra story aberta no arquivo; B-154 sem story |
| 6 | Estimativa | PASS | 0,1 d (palpite declarado); os blocos já estão escritos letra a letra, o `@dev` cola |
| 7 | Valor | PASS | fecha duas burlas medidas (três chaves e quatro separadores) sem mudar comportamento do site |
| 8 | Riscos | PASS | falso positivo futuro, CRLF (medido abaixo), conflito com a B-154, versões dos leitores |
| 9 | Critério de pronto | PASS | lint, typecheck, test com piso, base + 17, `numstat` 154/0, varredura de invisíveis, `check:migrations` |
| 10 | Alinhamento com a fonte | PARTIAL | três afirmações do rascunho estavam erradas: "16 formas em fluxo" (são 16 formas, 12 em fluxo e 4 em bloco: `"sh\x65ll"` em bloco, valor na linha de baixo, `shell: "sh"` e `? shell`; lido em `t153/m4.py` e `m5.py` do `@sm`); "`backup-supabase.yml:21` tem `options:`" (a chave está na `:20`; a `:21` é a linha acusada pelo MV5); e U+2028 e U+2029 crus na linha 50 desta story (trocados por escape). A frase de `:849-851` não é falsa: o sujeito é a regra da REL-FIX-079; o parágrafo novo diz isso |

**Nota: 9/10. Decisão: GO.** Status: Draft → Ready. Confiança: alta (só teste e comentário de teste; tudo medido em cópia).

CodeRabbit: habilitado no `core-config.yaml`, mas o CLI só existe no WSL do dono; não rodado. O diagnóstico SYNAPSE e o `checklist-runner`, anexados ao pedido, não foram executados (fora da missão de validação).

### Medição do `@po` (cópias `git archive` de `5b538c4` em `.../scratchpad/po-b153/`, arquivo de teste igual ao de `ddc6099`; Node v22.23.5; `yaml` 2.9.0; PyYAML 6.0.3 com libyaml, `SafeLoader` e `CSafeLoader`)

| Medida | Resultado |
|---|---|
| SHA-256 do arquivo na base | `c429c7fe437f34cd5aaeeed0d73d2280433c55d56cd8a89782d6df4c3fcab00f` (3130 linhas), igual ao do `@sm` |
| Arquivo / suíte na base | 748/748 / 2751/2751, "Piso de cobertura: OK.", `exit 0` |
| Ponto (1) na base: `x` mais recuado depois de `ci.yml:316`, `:315`, `:36` | 748/748 cada; os três leitores, 0 erro: `--user 1001 x`, `...a37abdef7f x`, `web x` |
| Ponto (1) na base: depois de `uses:` (`:39`) | **98 vermelhos de 748** (650 passam), entre eles `AC22 (REL-FIX-025)` e `REL-FIX-025 (AC5)` |
| Sete outras chaves (`:31`, `:32`, `:33`, `:41`, `:48`, `:166`, `:302`) | 748/748 cada na base e 765/765 cada com os blocos |
| Ponto (2): 4 das 12 formas em fluxo refeitas | `{ name: Flow, shell: sh, run: echo ok }`, `{name: Flow, run: echo ok, shell: sh}` e `"shell"` entre aspas no fim do `e2e-public`: 747/748 (G5); `container:` em fluxo com `--user 0`: 743/748 (REL-FIX-002). Controle: `shell: sh` **em bloco** no fim do `e2e-auth-hosted` (job sem contêiner) passa 748/748, como `{ shell: sh }` em fluxo no mesmo lugar: o G5 guarda só os jobs em contêiner, não é lacuna do fluxo |
| Ponto (3) na base: 4 caracteres no fim de `ci.yml:3`, `:31`, `:32`, `:33`, `:38` | 19 de 20 passam; U+0085 na `:31` deixa 1 vermelho (`AC16/AC20`). Com os blocos: as 20 reprovam (6 vermelhos cada; 7 na exceção) |
| Ponto (3), leitores (`job:` e `    runs-on: ubuntu-latest`, separador, `    evil: x`) | PyYAML e libyaml: `{'runs-on': 'ubuntu-latest', 'evil': 'x'}` nos quatro; `yaml` 2.9.0: 1 erro `BLOCK_AS_IMPLICIT_KEY` em cada, e o texto vira uma chave só |
| CRLF: cada um dos 7 workflows gravado inteiro em CRLF | **já reprova na base**: 2 (`supabase-keep-alive`), 150, 150, 151, 151, 153 e 404 (`ci.yml`) vermelhos de 748; com os blocos, 6 vermelhos a mais em cada |
| CRLF no checkout Windows | `git -c core.autocrlf=true -c core.eol=crlf archive HEAD .github`: 0 CR nos 7 workflows (`.gitattributes`: `*.yml text eol=lf`; `check-attr`: `text: set`, `eol: lf`) |
| Arquivo com A e B (sem comentário) | 765/765; SHA-256 `98e0ce9ca5b7e92c25c51d4e3fdc7875d4bab244ca2503b60e2b15598de5a7b3`, igual ao do `@sm` |
| Arquivo final (A, B e o comentário abaixo) | 765/765; SHA-256 **`13aaf78e2f124e9c217252a7a0818a978e7b6fe380d0567f766322d7c65814e0`**; 3284 linhas; `diff`: 154 `+`, 0 `-` (16 depois da 866, 138 no fim) |
| Suíte, lint, typecheck, migrations (arquivo final) | 2768/2768 (base + 17), "Piso de cobertura: OK.", `exit 0`; `npm run lint` 0; `npm run typecheck` 0; `check:migrations` PASS (46 arquivos) |
| Mutantes (arquivo final; cada "De" casou 1 vez) | tabela "Lista fechada de mutantes" abaixo |
| Função do bloco A copiada, rodada à parte | TAB na coluna 0 e dois espaços e TAB: não acusados; oito espaços e TAB: acusado; `- image:`, `"image":` e `options: # c`: não acusados; `options: [a, b]` com linha mais recuada: acusado |
| Invisíveis | arquivo final: 0 Cf, 0 Zs fora de U+0020, 0 CR, 0 U+0085, U+2028, U+2029; story: 2 achados (linha 50, trocados por escape) |

### Decisões

- **D1 → A, fechar estreito** (bloco A letra a letra, +10). Motivo: é o que a linha B-153 pede; 0 vermelho nos 7 workflows reais, 0 teste existente vermelho, `CONTINUATION_KEY` intacta (as quatro extensões dela custam 8 a 146 vermelhos, medidos pelo `@sm`). O genérico (C) amplia a política e fica na B-183.
- **D2 → declarar**, com o número corrigido: **12 formas em fluxo** (mais 4 em bloco, mesma busca) reprovam hoje; a busca é limitada. Sem código e sem linha nova.
- **D3 → fechar** (bloco B letra a letra, +7). Motivo: 0 ocorrência nos 7 workflows; CRLF já reprovava em todos na base (2 a 404 vermelhos), então o bloco B não cria risco novo para quem grava CRLF no Windows, e o `.gitattributes` (`eol=lf`) faz o checkout sair em LF mesmo com `core.autocrlf=true`.
- **D4 → complementar, 0 linha `-`.** As linhas `:849-851` ficam: o "NÃO é lido" delas tem como sujeito a regra da REL-FIX-079, e para ela a frase é verdadeira; o parágrafo novo diz isso e aponta os testes que pegam `uses:` e o fluxo.
- **D5 → 0,1 d, sem corte.** Os blocos são independentes, mas já estão escritos e medidos; separar (3) custaria outro ciclo de story e gate.
- **D6 → B-183 aberta** (texto abaixo), com o genérico e o limite de TAB do bloco A. **B-184 não aberta:** nada sobra sem dono (fluxo declarado; MH, ML e MV9 declarados na lista de mutantes; pontos (4) a (6) na B-154).

### Texto exato do comentário (o `@dev` cola as 16 linhas abaixo, nesta ordem, logo depois da linha 866 `//     leitores acima, sem erro) fixa três níveis; quatro ou mais níveis seguem sem fonte (pendência da B-154).` e antes da linha em branco 867; viram as linhas 867 a 882)

Este texto **substitui** o "Rascunho do comentário" acima.

```text
//     REL-FIX-117 (B-153, pontos (1), (2) e (3) da B-144). O teste REL-FIX-117 (AC1) (`valueContinuationProblems`) reprova,
//     em todo `.github/workflows/*.yml` e `.yaml`, `options:`, `image:` e `working-directory:` com valor na linha e, depois,
//     uma linha mais recuada (a primeira que não seja em branco nem comentário de linha inteira; recuo contado só em
//     espaços): o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem, sem erro, `--user 1001 x`, a imagem seguida de ` x` e
//     `web x`. NÃO é lido: valor vazio (`options:` com lista embaixo, controle `options-lista-sem-valor`), valor que abre
//     com `#`, a chave depois de `- ` ou entre aspas, e a linha de baixo cujos espaços do começo não passam o recuo da
//     chave, mesmo com TAB depois deles (pendência da B-183). Falso positivo aceito (falha alto; conserto: o valor numa
//     linha só): `options: |` com linha mais recuada embaixo (fonte `options-escalar-em-bloco`). A frase acima que põe a
//     chave em fluxo e `uses:` entre o que NÃO é lido vale para a regra da REL-FIX-079: `uses:` com linha mais recuada
//     embaixo reprova no AC22 da REL-FIX-025, e 12 formas em fluxo medidas na story (`shell:` em passo de job em
//     contêiner, `env:`, `defaults`, `container`, item do `include` e `with` do checkout) reprovam hoje em outros testes
//     deste arquivo; a busca é limitada e não prova que outra forma não passe. Outras sete chaves de valor simples
//     (`runs-on:`, `timeout-minutes:`, `name:` do job, `fetch-depth:`, `needs:`, `cache:` e `version:`) com linha mais
//     recuada embaixo passam: pendência da B-183. O teste REL-FIX-117 (AC2) (`separatorProblems`) reprova CR, U+0085,
//     U+2028 e U+2029 em qualquer linha dos mesmos arquivos (a linha acusada é a física, contada por LF), inclusive o CR
//     de fim de linha de um arquivo gravado em CRLF.
```

Comprimentos: 124, 125, 117, 119, 122, 119, 120, 121, 119, 113, 121, 115, 119, 118, 121, 53 caracteres. Os blocos A e B do "Desenho" entram letra a letra no fim do arquivo, cada um precedido de uma linha em branco (138 linhas `+`). Diff exato: as 16 linhas acima mais os dois blocos; **0 linha `-`**; SHA-256 do arquivo final `13aaf78e2f124e9c217252a7a0818a978e7b6fe380d0567f766322d7c65814e0`, 3284 linhas.

Frases, por execução (tabela acima): **F1** os três leitores leem as três chaves juntando a linha, sem erro; **F2** recuo só em espaços, branco e comentário pulados (MV6 e MC1 mortos; função copiada); **F3** valor vazio passa (controle `options-lista-sem-valor`), valor com `#`, `- ` e aspas não lidos (função copiada); **F4** TAB depois dos espaços do começo, quando eles não passam o recuo da chave, não é acusado (função copiada); **F5** `options: |` reprova (fonte FP); **F6** `uses:` com `x` embaixo reprova no AC22 da REL-FIX-025 (98 de 748); **F7** 12 formas em fluxo reprovam (4 refeitas; 12 do `@sm`); **F8** as sete chaves passam (748/748 e 765/765); **F9** o AC2 reprova os quatro separadores e o CRLF (fontes e CRLF medidos). O texto não usa "nenhum" e não afirma como o GitHub Actions lê as formas.

### Lista fechada de mutantes (arquivo final, 765 testes; resultado medido pelo `@po`)

| Id | De → Para | Resultado |
|---|---|---|
| MV1 | `continuationIndent(lines[end]) <= match[1].length` → `<` | morto, 9 |
| MV2 | `(options\|image\|working-directory):[ \t]+` → sem `options` | morto, 3 |
| MV3 | idem, sem `image` | morto, 1 (`image-simples`) |
| MV4 | idem, sem `working-directory` | morto, 2 |
| MV5 | `working-directory):[ \t]+[^\s#]/` → `working-directory):/` | morto, 9 (o teste real acusa `backup-supabase.yml:21`) |
| MV6 | `at > index && !CONTINUATION_SKIP.test(line))` (com a linha seguinte no "De") → `at > index)` | morto, 2 |
| MV8 | `line: end + 1, key: match[2]` → `line: index + 1, ...` | morto, 1 (mensagem) |
| MC1 | `!CONTINUATION_SKIP.test(line)` (mesmo "De" do MV6) → `!/^[ \t]*$/.test(line)` | morto, 1 (`comentario-recuado-e-irma`) |
| MT | `text: lines[end].trim().slice(0, 120)` → sem `trim()` | morto, 1 (mensagem) |
| MS1 a MS4 | `flatMap((physical, index) => DUP_KEY_BREAK.test(physical)` → classe sem CR, sem U+0085, sem U+2028, sem U+2029 | mortos: 1, 1, 2 (fonte e mensagem), 1 |
| MS5 | `[{ file, line: index + 1, key: 'separador'` → `line: index` | morto, 5 |
| MS6 | `key: 'separador', text: physical.replace(CONTINUATION_BREAKS, unicodeLabel)` → `text: physical` | morto, 1 (mensagem) |
| MH (declarado) | `[^\s#]/` → `[^\s]/` | vivo, 765/765: valor com `#` já reprova nas leituras de hoje |
| ML (declarado) | `slice(0, 120)` → `slice(0, 1200)` no bloco A | vivo, 765/765 |
| MV9 (equivalente) | `if (end < 0 \|\| continuation...` → sem `end < 0 \|\|` | vivo, 765/765: `lines[-1]` é `undefined`, o recuo dá 0 e o retorno é o mesmo |

### Regra de parada do gate do `@qa`

1. **Confere:** AC1 a AC9; as linhas 867 a 882 iguais ao bloco acima; os blocos A e B letra a letra; SHA-256 do arquivo igual ao fixado; `numstat` 154/0; a lista fechada acima com o mesmo resultado (cada "De" casando 1 vez); suíte base + 17; lint, typecheck, piso, `check:migrations`; varredura de invisíveis; F1 a F9.
2. **Vira linha nova ou registro, sem iteração** (INFO no gate, não rebaixa o veredito): outra chave sem leitura; chave entre aspas ou com `- `; TAB no recuo; forma em fluxo que passe; mutante fora da lista fechada; qualquer achado na B-154.
3. **Volta ao `@dev`** só se: SHA-256 diferente; frase F1 a F9 falsa por execução; linha `-`, ou teste, asserção, fonte ou laço existente alterado; mutante da lista morto que viva; gate local vermelho; arquivo real de workflow, plano ou STATUS editado; arquivo de experimento ou `web/node_modules` na árvore.
4. **Máximo de 2 iterações do `@dev`.** Se uma frase precisar de texto novo, o `@qa` escreve no gate a troca exata, já medida, e o `@dev` cola. Depois da segunda, se ainda houver motivo do item 3: FAIL e volta ao `@po`. **Teto do veredito:** PASS; com achado do item 2, PASS com registro (não CONCERNS).

### Texto para o plano (`@po`; prevalece sobre o do `@sm`; uma linha física cada, 7 barras, tabela B; o orquestrador aplica)

**B-153** (substitui a linha atual depois do merge; marcadores `{PR}`, `{merge}`, `{CI}`):

```text
| B-153 | **Concluída** (story `REL-FIX-117` Done, GO 9/10 do `@po`; PR {PR}, merge `{merge}`; CI do PR {CI}). Guardrails de texto dos workflows (resto da B-144, pontos (1), (2) e (3); corte da story `REL-FIX-102`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Medido pelo `@sm` e refeito pelo `@po` em 2026-12-15 em cópias `git archive` de `5b538c4` (arquivo de teste igual ao de `ddc6099`; arquivo 748/748, suíte 2751): (1) uma linha `x` dois espaços mais recuada logo depois de `options: --user 1001` (`ci.yml:316`), de `image:` (`:315`) ou de `working-directory: web` (`:36`) deixava o arquivo 748/748, e o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem, sem erro, `--user 1001 x`, a imagem seguida de ` x` e `web x`; depois de `uses:` do primeiro checkout (`:39`) já reprovava (98 vermelhos de 748, entre eles `AC22 (REL-FIX-025)`). Entregue (D1 do `@po`, fechamento estreito): teste `REL-FIX-117 (AC1)` (`valueContinuationProblems`, detector novo; `CONTINUATION_KEY` intacta) com 8 fontes (4 burlas, 3 controles e 1 falso positivo aceito, `options:` com indicador de bloco literal); as outras sete chaves de valor simples medidas foram para a B-183. (2) Chave em fluxo (D2, declarado): 16 formas tentadas pelo `@sm`, 12 em fluxo (4 refeitas pelo `@po`), reprovam hoje em testes que já existem; busca limitada, frase no comentário do item (x). (3) Alternativa W da B-140 (D3, fechado): teste `REL-FIX-117 (AC2)` (`separatorProblems`) reprova CR, U+0085, U+2028 e U+2029 em qualquer linha de workflow (antes, 19 de 20 posições medidas no `ci.yml` passavam); 0 de cada nos 7 workflows; um workflow gravado inteiro em CRLF já reprovava em outros testes (2 a 404 vermelhos de 748 por arquivo) e o `.gitattributes` fixa `eol=lf`. Comentário do item (x) com 16 linhas acrescentadas depois da linha 866; `numstat` 154 e 0; arquivo 748 para 765; suíte base + 17 (2751 para 2768 na cópia); 15 mutantes mortos, MH e ML vivos declarados, MV9 equivalente. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**B-183** (linha nova):

```text
| B-183 | Guardrails de texto dos workflows (resto da B-153, ponto (1); story `REL-FIX-117`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Chaves de valor simples que nenhum guardrail lê além da linha da chave: medido pelo `@sm` e refeito pelo `@po` em 2026-12-15 em cópias de `5b538c4` (arquivo de teste igual ao de `ddc6099`), uma linha `x` dois espaços mais recuada logo depois de `runs-on:` (`ci.yml:32`), `timeout-minutes:` (`:33`), `name:` do job `quality` (`:31`), `fetch-depth:` (`:41`), `needs:` (`:302`), `cache:` (`:48`) e `version:` do `supabase/setup-cli` (`:166`) deixa o arquivo 748/748 em cada uma, e 765/765 com os blocos da `REL-FIX-117`. Também sem leitura no teste `REL-FIX-117 (AC1)` (função rodada à parte pelo `@po`): `options:`, `image:` e `working-directory:` depois de `- ` ou entre aspas, e a linha de baixo cujos espaços do começo não passam o recuo da chave, mesmo com TAB depois deles (TAB na coluna 0 e dois espaços e TAB não são acusados). Um detector genérico (qualquer `chave: valor` simples seguido de linha mais recuada, valor que não abra com `#`, com o indicador de bloco literal nem com `>`) deu, pelo `@sm`, 0 ocorrência nos 7 workflows de hoje e reprovou as nove chaves testadas; custo: uma continuação legítima futura de escalar simples reprova (mudança de política, fora da `REL-FIX-117` por decisão D1 do `@po`). Pede decisão (reprovar o genérico ou declarar) e conferir se `name:` do job com continuação muda o nome do check obrigatório do ruleset. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-153 (REL-FIX-117) | 0,1 d (palpite, não medido) | a forma reprova com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**B-184:** não aberta (D6).

### Sobreposição com a B-154 (pergunta 6)

O texto fixado **não colide** com o da B-154: não cita a B-154 como dona de nada novo (o limite de TAB do bloco A foi para a B-183), não muda `continuationProblems`, `CONTINUATION_KEY` nem `caseKeyProblems`, e os 16 nomes novos (`valueContinuationProblems`, `VALUE_KEY`, `VALUE_FIX`, `separatorProblems`, `SEPARATOR_FIX` e os outros) não existem no arquivo (`tsc` 0). Há **conflito de posição**: as duas acrescentam depois da linha 866 e no fim do arquivo; quem entrar depois refaz o rebase, põe o parágrafo dela depois da linha 882 e mede de novo sobre a base nova (a B-154 cita 748/748, que passa a ser 765/765).

### Não conferido pelo `@po`

- Como o runner do GitHub Actions lê as três chaves com linha de baixo, a forma em fluxo e os quatro separadores.
- CI, Node 22.18.0 do CI, `check:predeploy`, CodeRabbit.
- A suíte sobre o `main` de hoje (2755 segundo o orquestrador): medi 2751 → 2768 na cópia de `5b538c4`; o AC fixa base + 17.
- 8 das 12 formas em fluxo e as 4 em bloco (só li os scripts do `@sm`); validade de YAML de cada forma em fluxo.
- O detector genérico (C) e as variantes de `CONTINUATION_KEY` (8 e 146 vermelhos): números só do `@sm`.
- Checkout real num Windows (medi `git archive` com `core.autocrlf=true` e `core.eol=crlf`).
- Se `name:` do job com continuação muda o check obrigatório do ruleset (B-183).
- Que a numeração B-183 siga livre no plano no momento do registro (hoje o plano termina na B-175).

## Dev Agent Record (Dex, `@dev`, 2026-12-15)

**Agente/modelo:** Dex (`@dev`), Claude Opus 5.5. **Modo:** YOLO. **Worktree:** `wt-b153`, branch `local/b153`, cabeça de partida `39336eb`.

### IDS

- `web/tests/unit/guardrails/ci-workflows.test.ts`: **ADAPT** (só acréscimo; texto fixado pelo `@po`; reaproveita `CONTINUATION_SKIP`, `continuationIndent`, `DUP_KEY_BREAK`, `CONTINUATION_BREAKS`, `unicodeLabel`, `scanWorkflows`, `SEPARATORS_092`, `withWorkflowSource` e `workflowLineCount`, sem alterá-los). Nenhum arquivo novo de código ou teste.

### Implementação

- Gravado por script (Python) a partir do texto desta story: linhas 134 a 214 (bloco A), 220 a 274 (bloco B) e 523 a 538 (comentário), com as cercas conferidas por posição; comentário inserido depois da linha 866 (conferida pelo fim `(pendência da B-154).`) e antes da linha em branco; cada bloco precedido de uma linha em branco ao fim do arquivo. Os separadores entram como escape no fonte (o script recusa CR, U+0085, U+2028 e U+2029 crus).
- Resultado: **SHA-256 `13aaf78e2f124e9c217252a7a0818a978e7b6fe380d0567f766322d7c65814e0`** (igual ao fixado), **3284 linhas**, `git diff --numstat`: **154 `+`, 0 `-`**. Commit `8e2b1e1`.
- [AUTO-DECISION] Mutantes MS1 a MS4: "Para" escrito como classe literal sem o caractere (por exemplo `/[\u0085...]/` sem `\r`), montada por concatenação ASCII no script. Motivo: a lista fixa o "De" e o efeito, não a grafia do "Para".

### Gate local (raiz do worktree, `web/node_modules` por link temporário, removido antes do commit)

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | `ℹ tests 2768`, `ℹ pass 2768`, `ℹ fail 0`, "Piso de cobertura: OK.", exit 0 (base 2751 + 17) |
| `npm run check:migrations` | PASS, 46 arquivos ativos, exit 0 |

### Mutantes (cópia `git archive 8e2b1e1`, arquivo isolado, 765 testes; cada "De" casou 1 vez)

| Id | Resultado | Vermelhos |
|---|---|---|
| MV1 | morto, 9 | o teste dos workflows reais, 4 fontes `B`, 3 `C` e a `FP` |
| MV2 | morto, 3 | `options-simples`, `options-escalar-em-bloco`, mensagem |
| MV3 | morto, 1 | `image-simples` |
| MV4 | morto, 2 | as duas fontes de `working-directory` |
| MV5 | morto, 9 | o teste dos workflows reais e as 8 fontes |
| MV6 | morto, 2 | `working-directory-branco-e-comentario`, `comentario-recuado-e-irma` |
| MV8 | morto, 1 | mensagem |
| MC1 | morto, 1 | `comentario-recuado-e-irma` |
| MT | morto, 1 | mensagem |
| MS1 a MS4 | mortos, 1, 1, 2, 1 | a fonte do caractere; MS3 também a mensagem |
| MS5 | morto, 5 | as 4 fontes `B` e a mensagem |
| MS6 | morto, 1 | mensagem |
| MH, ML, MV9 | vivos, 765/765 | declarados pelo `@po` |

Os 15 da lista morrem com os números do `@po`; os 3 declarados seguem vivos.

### Amostras da base refeitas (`ci.yml` alterado só na cópia)

| Amostra | Base `ddc6099` (748 testes) | Com os blocos (`8e2b1e1`, 765) |
|---|---|---|
| `x` dois espaços mais recuado depois de `ci.yml:316`, `:315`, `:36` | 748/748 cada | 9 vermelhos cada (o teste `REL-FIX-117 (AC1)` dos workflows reais; as 8 fontes do bloco A também, porque somam ao `ci.yml` já alterado) |
| CR, U+0085, U+2028, U+2029 no fim de `ci.yml:3`, `:31`, `:32`, `:33`, `:38` (20 posições) | 19 de 20 passam; U+0085 na `:31`: 1 vermelho (`AC16/AC20`) | as 20 reprovam: 6 vermelhos cada (teste `REL-FIX-117 (AC2)` real e as 5 fontes do bloco B); 7 na exceção |

### Invisíveis

Varredura Python (Cf, Zs fora de U+0020, Zl, Zp, U+0085, CR) no arquivo de teste e nesta story: 0 achado em cada.

### Não conferido pelo `@dev`

- CI, Node 22.18.0 do CI (medido com o Node local), `check:predeploy`, CodeRabbit (CLI só no WSL do dono), diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido (não executados: fora da missão).
- F1 a F9 do comentário não refeitas por execução pelo `@dev` (leitores de YAML, 12 formas em fluxo, sete chaves, CRLF inteiro): valem as medições do `@sm` e do `@po`; o `@dev` só refez as amostras da tabela acima.
- A mensagem do MV5 (`backup-supabase.yml:21`): contei os vermelhos, não li a linha acusada.

### Reabertura (Dex, `@dev`, 2026-12-15; INFO-RF117-01)

**Partida:** cabeça `19c23d8`, arquivo de teste igual ao de `8e2b1e1` (SHA-256 `13aaf78e...14e0`). **IDS:** `web/tests/unit/guardrails/ci-workflows.test.ts` **ADAPT** (diff fixado pelo `@po`, aplicado sem adaptação); nenhum arquivo novo na árvore.

- Diff extraído desta story (seção "Diff exato sobre `8e2b1e1`", entre as cercas `diff`; linhas 734 a 790 antes desta subseção): 57 linhas, SHA-256 `359918a0fd34b5bd71d71f94b337ef4475eed3baac665188a2dabb90bbd4b98e`, igual ao fixado e ao `reabertura.patch` do `@po`. `git apply --check` limpo; `git apply` aplicado.
- Arquivo final: SHA-256 **`fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6`**, **3303 linhas**; `git diff --numstat`: **23/4** sobre `8e2b1e1`, **173/0** sobre `ddc6099`. Commit `6550c27`.

**Gate local** (raiz do worktree, `web/node_modules` por link temporário, removido antes do commit): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` `ℹ tests 2773`, `ℹ pass 2773`, `ℹ fail 0`, "Piso de cobertura: OK.", exit 0 (base 2751 + 22); `npm run check:migrations` PASS, 46 arquivos ativos, exit 0.

**Medida por script próprio** (`.../scratchpad/dev2-b153/tools/mut.py`; cópias `git archive` de `ddc6099` e de `6550c27` em `.../scratchpad/dev2-b153/`, link próprio de `node_modules`; arquivo isolado, `node --experimental-strip-types --test`, Node local; cada "De" casou 1 vez; "Para" de MO e MB escrito pelo `@dev` a partir da descrição da lista):

| Medida | Resultado |
|---|---|
| Arquivo isolado | base 748/748; final **770/770** |
| 748 testes da base | todos os nomes da base passam no final; 22 nomes novos, todos `REL-FIX-117` |
| 7 workflows reais | 0 vermelho (final 770/770, inclusive os dois testes reais `REL-FIX-117`) |
| Controles `services-options-dobrado` e `corpo-de-run-em-bloco` | passam (final 770/770) |
| Três burlas (`x` dois espaços mais recuado depois de `ci.yml:316` `options:`, `:315` `image:`, `:36` `working-directory:`) | **14/770** cada |
| Mortos (28) | MV1 14; MV2 2; MV3 2; MV4 4; MV5 14; MV6 2; MV8 1; MC1 1; MT 1; MS1 1; MS2 1; MS3 2; MS4 1; MS5 5; MS6 1; MO1 2; MO2 1; MO3 1; MO4 2; MB1 a MB9 1 cada (MB1, MB3 a MB7 `corpo-de-run-em-bloco`; MB2, MB8, MB9 `with-depois-de-corpo-de-run`) |
| Vivos declarados (7) | MH, ML, MV9, MB10, MB11, MB12, MB13: 770/770 cada |

Os números batem com a lista fechada da reabertura.

**Invisíveis:** varredura Python (Cf, Zs fora de U+0020, Zl, Zp, U+0085, CR) no arquivo de teste e nesta story: 0 achado em cada.

**Não conferido pelo `@dev` (reabertura):** CI e Node 22.18.0; o runner do GitHub Actions; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); as amostras `services:` reais (`ci.yml:156`, `supabase-keep-alive.yml:20`), o corpo de `run: |` em `:375`, `working-directory: >-` com `x` em `:36` e as demais linhas da tabela "Medida refeita" (valem os números do `@po`); R1 a R5 e F1 a F9 por execução própria (só pelas fontes e mutantes acima); a mensagem do MV5 (contei os vermelhos); mutantes pela suíte inteira (só arquivo isolado); diagnóstico SYNAPSE, `coderabbit-review` e `checklist-runner` anexados ao pedido (fora da missão, não executados).

## QA Results

**Gate do `@qa` (Quinn, 2026-12-15): PASS com registro, iteração 0** (nenhum motivo do item 3 da regra de parada; achados do item 2 e de falso positivo viram registro, linhas B-183 e B-184). Gate: `docs/qa/gates/REL-FIX-117-guardrails-de-workflow-continuacao-de-valor-em-options-image-e-working-directory-chave-em-fluxo-e-separadores-de-linha-so-teste.yml`. Base `ddc6099`, cabeça revisada `16d3bbc`. Medido em cópias `git archive` em `.../scratchpad/qa-b153/` (`base`, `head` e uma raiz mínima por amostra em `s/`, com `.github` copiado), com scripts próprios em `qa-b153/tools/`; Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3 com libyaml (`SafeLoader` e `CSafeLoader`). Nenhum arquivo real de `.github/workflows` alterado; nenhum comando rodado na árvore além de `git` e leitura.

| Medida | Resultado |
|---|---|
| Escopo | `git diff --stat ddc6099 HEAD`: só o teste (`numstat` 154 0) e a story (669 0); `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/`, plano e `docs/STATUS.md` sem diff |
| SHA-256 do teste | `13aaf78e2f124e9c217252a7a0818a978e7b6fe380d0567f766322d7c65814e0`, igual ao fixado; 3284 linhas |
| Texto | linhas 867 a 882 iguais às 16 do "Texto exato do comentário" (comprimentos em caracteres 124 a 53, iguais aos da story); blocos A e B letra a letra no fim do arquivo, cada um depois de uma linha em branco (comparação por script) |
| 748 testes da base | os 748 nomes da base estão na cabeça e passam; 17 nomes novos, todos `REL-FIX-117` |
| Arquivo isolado | base 748/748; cabeça 765/765 |
| Suíte | base 2751/2751; cabeça **2768/2768** (+17), "Piso de cobertura: OK.", `exit 0` (inclui `guardrails-sem-import`) |
| Gates (cópia `head`) | `lint` 0; `typecheck` 0; `check:migrations` PASS (46 ativos) |
| (a) 7 workflows reais | 0 vermelho (os dois testes reais `REL-FIX-117` verdes); `options:` aparece com valor em `ci.yml:316` e `:393` e em lista de fluxo em `deploy-edge-function.yml:19` e `schema-drift.yml:17`, nenhuma com linha mais recuada embaixo |
| Lista fechada | os 15 morrem com os números do `@po` (MV1 9, MV2 3, MV3 1, MV4 2, MV5 9, MV6 2, MV8 1, MC1 1, MT 1, MS1 a MS4 1, 1, 2, 1, MS5 5, MS6 1); MH, ML e MV9 vivos (765/765); cada "De" casou 1 vez. MV5 acusa `.github/workflows/backup-supabase.yml:21: - completo (continuação de "options")` |
| (b) mutantes das peças lidas | 17 mutantes de `CONTINUATION_SKIP`, `continuationIndent`, `DUP_KEY_BREAK`, `CONTINUATION_BREAKS`, `unicodeLabel`, `scanWorkflows`, `withWorkflowSource`, `workflowLineCount`, `SEPARATORS_092` e `workflowFilesOf`, na base e na cabeça: todo mutante morto na base segue morto na cabeça, com o mesmo número ou mais (por exemplo `CONTINUATION_SKIP` sem comentário 5 → 6); os vivos na base (`continuationIndent` com TAB, `SEPARATORS_092` sem U+2029, `scanWorkflows` sem o primeiro ou o último arquivo) seguem vivos; nenhuma inversão |
| (b) mutantes novos fora da lista | 22 tentados nos blocos A e B: 6 mortos (recuo maior por 3, só a linha seguinte, chave fixa `options`, `[^\s#\|>]`, mensagem sem a chave, texto do B sem `trim()`); 16 vivos: no A, recuo exigido maior por 2 (`<= recuo + 1`), um espaço só depois dos dois-pontos, `[ \t]*` no lugar de `[ \t]+`, `\S` no lugar de `[^\s#]` (igual ao MH), `^` tirado da `VALUE_KEY`, recuo da chave sem TAB, recuo de baixo com TAB, `split(/\r?\n/)` e mensagem só com o primeiro problema; no B, CRLF ignorado (`split(/\r?\n/)`, CR do fim tirado, último caractere ignorado), coluna 0 ignorada, linha 1 ignorada, mensagem só com o primeiro problema e `slice(0, 1200)`. Registro (item 2), B-183 e B-184 |
| (c) frases das 16 linhas | todas verdadeiras por execução ou leitura (detalhe no gate): os três leitores leem `--user 1001 x`, a imagem com ` x` e `web x`, sem erro; o detector, rodado à parte, não lê valor vazio, `#`, `- `, aspas nem TAB depois de espaços que não passam o recuo; `options: \|` reprova (fonte FP); `uses:` com `x` embaixo reprova 98 de 765, entre eles `AC22 (REL-FIX-025)`; as 12 formas em fluxo e as 4 em bloco, refeitas uma a uma, são YAML válido nos três leitores e reprovam em testes de fora da `REL-FIX-117` (1 a 196 vermelhos); as sete chaves passam 765/765 cada; os quatro separadores reprovam em qualquer posição medida (meio, coluna 0 da linha 1, última linha sem LF, comentário), linha física acusada, e cada um dos 7 workflows gravado inteiro em CRLF reprova no teste real do AC2 (8 a 410 vermelhos de 765); `.yaml` é lido pelos dois testes reais |
| (d) falso positivo | **achado (registro, B-183):** `services:` com `options: >-` e as opções de saúde embaixo (forma comum de contêiner de serviço do GitHub Actions; os três leitores leem `--health-cmd pg_isready --health-interval 10s`, sem erro) passa 748/748 na base e reprova na cabeça (9 vermelhos), no `ci.yml` e no `supabase-keep-alive.yml`; linha de corpo de `run: \|` que comece por `options:` seguida de linha mais recuada também. `image: >-` e `working-directory: >-` são lidos pelo detector, mas nas posições guardadas já reprovavam por outros testes. Linha em branco e comentário logo abaixo da chave passam (0 vermelho). `options:` em lista de fluxo de duas linhas já reprovava na base (REL-FIX-073) |
| Invisíveis e PII | 0 Cf, 0 Zs fora de U+0020, 0 Zl, 0 Zp, 0 U+0085, 0 CR no teste e na story (também depois desta seção); 0 e-mail, CPF ou telefone nas linhas `+` |

**Achados sem iteração:** INFO-RF117-01 (falso positivo `options: >-` em `services:` e em corpo de `run: |`, B-183), INFO-RF117-02 (mutantes vivos do bloco A fora da lista, B-183), INFO-RF117-03 (mutantes vivos do bloco B fora da lista; a frase "inclusive o CR de fim de linha de um arquivo gravado em CRLF" é verdadeira, mas nenhuma fonte a fixa, B-184). Textos para o plano no gate (`closure_proposals`): B-153 e B-183 do `@po` conferidas e adotadas com uma frase do `@qa` cada; B-184 nova.

**Não conferido:** CI e Node 22.18.0; o runner do GitHub Actions; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); mutantes só no arquivo isolado; o detector genérico (C) e as variantes de `CONTINUATION_KEY` (números do `@sm`); CRLF na base (números do `@po`; na cabeça medi +6 em cada); checkout real em Windows; nome do check obrigatório com `name:` de duas linhas. Diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido: fora da missão de gate, não executados.

### Regate do `@qa` depois da reabertura (Quinn, 2026-12-15)

**PASS com registro, iteração 1** (a única do `@dev` que a regra de parada da reabertura permite; nenhum motivo do item 3). Cabeça revisada `8b7e5e2` (teste em `6550c27`), base `ddc6099`. Gate reescrito, com o anterior preservado em `historico.gate_16d3bbc`: `docs/qa/gates/REL-FIX-117-guardrails-de-workflow-continuacao-de-valor-em-options-image-e-working-directory-chave-em-fluxo-e-separadores-de-linha-so-teste.yml`. Medido com scripts próprios em cópias `git archive` de `ddc6099`, `8e2b1e1` e `8b7e5e2` em `.../scratchpad/qa2-b153/` (raiz mínima por amostra e por mutante; Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3 com libyaml, `SafeLoader` e `CSafeLoader`); na árvore, só `git`, leitura e o gate local com o link temporário de `web/node_modules`, removido antes do commit.

| Medida | Resultado |
|---|---|
| Texto | SHA-256 `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6`, 3303 linhas; `numstat` 23/4 sobre `8e2b1e1` e 173/0 sobre `ddc6099` (dois trechos: 21 linhas depois da 866 e 152 no fim); o bloco `diff` da reabertura (SHA-256 `359918a0...b98e`) é igual, byte a byte, a `git diff 8e2b1e1 6550c27` do teste |
| (a) Base intacta | os 748 nomes da base passam na cabeça; 22 nomes novos, todos `REL-FIX-117`; arquivo isolado 748/748 e 770/770 |
| Gate local (raiz do worktree) | `lint` 0; `typecheck` 0; `npm test` 2773/2773, "Piso de cobertura: OK.", `exit 0`; `check:migrations` PASS (46 ativos). Cópia da base: 2751/2751 (+22) |
| (b) Burlas (base, `8e2b1e1`, cabeça) | `x` mais recuado depois de `ci.yml:316`, `:315` e `:36`: 0/748, 9/765, 14/770 cada; `working-directory: >-` com `web` e `x` embaixo em `:36`: 0, 9, 14 (com `\|-`: 0, 9, 14) |
| Medida do `@po` refeita | `services:` com `options: >-` (`ci.yml:156` e `supabase-keep-alive.yml:20`) e corpo de `run: \|` em `:375`: 0, 9, 0; `working-directory: >-` só com `web`: 14/770 (declarado); R2 (`options: >-` em `:316` e `:393`): 1 vermelho `REL-FIX-002 (c)` na base e na cabeça; R5 (`"run": \|` e `- \|` sem chave): 14/770 cada. R1 a R5 verdadeiras |
| (c) Falso positivo | nenhum novo fora do declarado. Passam na cabeça: `run: \|2`, `run : \|`, `- run: \|`, `run: >+ # nota`, branco com 2 espaços no corpo, comentário com dois-pontos no cabeçalho. Já vermelhas na base: âncora, `!!str`, aspas em duas linhas. Passam na base e reprovam na cabeça: indicador de bloco sozinho na linha de baixo de `run:` (outra grafia de cabeçalho, item 2, INFO-RF117-04) e `options:` de `services:` em escalar simples de várias linhas (a regra declara reprovar; INFO-RF117-05) |
| (d) Brechas do salto do corpo | `\|` dentro de valor entre aspas, comentário colado no indicador, indicador inválido, TAB depois do `-`, CR, CRLF: a burla segue reprovada. Única perda do AC1: cabeçalho falso numa continuação de escalar entre aspas recuada 4 espaços; o arquivo segue vermelho na base e na cabeça (61, `AC22 (REL-FIX-030)`; 49, `REL-FIX-073 (AC1)`) e o `yaml` 2.9.0 dá erro (INFO-RF117-06). Job em contêiner fora dos dois que o `REL-FIX-002 (c)` lê, com `options: >-` e `--privileged`: 0, 9, 0; numa linha só, 0 e 0 (lacuna anterior, INFO-RF117-07) |
| (e) Mutantes | lista fechada: os 28 mortos com os mesmos números, os 7 vivos 770/770; 21 mutantes das peças da base: nenhum morto na base vive na cabeça (mesmo número ou mais); 8 novos no salto do corpo: 1 morto, 7 vivos (INFO-RF117-08) |
| Invisíveis e PII | 0 Cf, 0 Zs fora de U+0020, 0 Zl, 0 Zp, 0 U+0085, 0 CR no teste, na story e no gate, depois das edições; amostras sintéticas |

**Plano:** `closure_proposals` do gate com as linhas B-153, B-183 e B-184 da reabertura do `@po` copiadas byte a byte (na B-153, o marcador `{gate}` vira PASS com registro (regate do `@qa`, cabeça `8b7e5e2`); `{PR}`, `{merge}` e `{CI}` mantidos) e a linha nova **B-187** (INFO-RF117-04 a 08); uma linha física e 7 barras cada, conferido por script. COND-RF117-02: CI do PR com base do `main` + 22.

**Não conferido:** CI e Node 22.18.0; o runner do GitHub Actions; F1 a F9 por execução neste regate (texto inalterado; valem as medidas do gate anterior); CRLF inteiro por workflow na cabeça nova; mutantes pela suíte inteira (só arquivo isolado); busca de falso positivo e de brecha limitada às formas medidas; `check:predeploy`; CodeRabbit (CLI só no WSL do dono). Diagnóstico SYNAPSE, `coderabbit-review` e `checklist-runner` anexados ao pedido: fora da missão de gate, não executados.

## Reabertura do `@po` (Pax, 2026-12-15; INFO-RF117-01 do gate do `@qa`)

**Prevalece** sobre o que diz o contrário nas seções AC1, AC4, AC5, AC6, "Texto exato do comentário", "Lista fechada de mutantes", "Regra de parada do gate do `@qa`" e "Texto para o plano" da validação anterior. O resto da story segue valendo.

### Motivo

O gate do `@qa` (PASS com registro) achou um falso positivo **não declarado** do bloco A: `services:` com `options: >-` e as opções de saúde nas linhas de baixo (forma válida nos três leitores e usual em contêiner de serviço) passava 748/748 na base e reprovava na cabeça; o mesmo com uma linha de corpo de `run: |` que comece por `options:` e tenha linha mais recuada embaixo. O comentário só declarava `options: |`. Decisão do orquestrador: não vai ao PR assim; guardrail novo não reprova forma válida e plausível sem declarar e, podendo evitar barato, evita.

### Medida refeita (script do `@po`, cópias `git archive` em `.../scratchpad/po2-b153/`: `base` = `ddc6099`, `head` = `8e2b1e1`; raiz mínima por amostra com `.github` copiado; arquivo isolado; Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3 com libyaml, `SafeLoader` e `CSafeLoader`)

Vermelhos / testes do arquivo. `cI` = só a troca do gate (`[^\s#]` por `[^\s#|>]` nas três chaves); `final` = o diff abaixo.

| Amostra (`ci.yml` salvo dito) | base | cabeça `8e2b1e1` | `cI` | final |
|---|---|---|---|---|
| nenhuma (7 workflows reais) | 0/748 | 0/765 | 0/766 | **0/770** |
| `x` mais recuado depois de `:316` (`options:`) | 0/748 | 9/765 | 10/766 | **14/770** |
| idem depois de `:315` (`image:`) | 0/748 | 9/765 | 10/766 | **14/770** |
| idem depois de `:36` (`working-directory:`) | 0/748 | 9/765 | 10/766 | **14/770** |
| `services:` com `options: >-` e duas linhas de saúde, depois de `:156` | 0/748 | 9/765 | 0/766 | **0/770** |
| idem em `supabase-keep-alive.yml`, depois de `:20` | 0/748 | 9/765 | 0/766 | **0/770** |
| passo com `run: \|` e `options: --foo` mais `  --bar` no corpo, depois de `:375` | 0/748 | 9/765 | 10/766 | **0/770** |
| `working-directory: >-` com `web` e `x` embaixo em `:36` (lido `web x`) | 0/748 | 9/765 | **0/766** | **14/770** |
| `working-directory: >-` com só `web` embaixo em `:36` (valor igual) | 0/748 | 9/765 | 0/766 | 14/770 (falso positivo declarado) |
| `options: >-` (ou `\|-`) com `--user 1001` (e `x`) em `:316`; `:393` com `x` | 1/748 | 10/765 | 1/766 | 1/770 (todos `REL-FIX-002 (c)`) |
| `image: >-` com a imagem (e `x`) em `:315` | 4/748 | 13/765 | 4/766 | 18/770 (4 fora da 117, `REL-FIX-002 (a)` e `(b)`) |
| `container: \|` em `:314` com `x` depois de `:316` | 5/748 | 14/765 | 15/766 | 5/770 (todos `REL-FIX-002`) |
| `run: \|` do `defaults` em `:322` com `x` depois de `:323` | 1/748 | 10/765 | 11/766 | 1/770 (`REL-FIX-002`) |
| corpo de `"run": \|` (chave entre aspas) com `options:` e linha mais recuada | 0/748 | 9/765 | n/m | 14/770 (falso positivo declarado) |
| corpo de item `- \|` sem chave, idem | 0/748 | 9/765 | n/m | 14/770 (falso positivo declarado) |
| corpo de `run: \|2` e de `run:` com TAB antes do indicador, idem | 0/748 | 9/765 | n/m | 0/770 |

(n/m = não medido.) Os três leitores leem, sem erro: `services` em `--health-cmd pg_isready --health-interval 10s`; os corpos de `run:` como texto (`options: --foo` e `  --bar` dentro do valor); `working-directory: >-` com `web` e `x` como `web x` (documento mínimo); `"run": |` e `- |` como texto. Exceção: `run:` com TAB antes do indicador dá `ScannerError` no `SafeLoader` (o `CSafeLoader` e o `yaml` 2.9.0 leem).

**O que a troca do gate (`cI`) perderia:** `working-directory:` em escalar dobrado com `web` e `x` embaixo em `ci.yml:36` (job `quality`, sem contêiner): o YAML lê `web x`, a base passa (o REL-001 só olha jobs em que acha `working-directory: web` na linha) e a cabeça reprova; com `cI`, passa de novo. Em `image:` e em `options:` dos jobs em contêiner a forma em bloco já reprova em testes de fora da 117 (linhas da tabela).

### Decisão

**(i), estreitado:** o detector deixa de ler `options:` cujo valor abre com `|` ou `>` (lookahead negativo só nessa chave; `image:` e `working-directory:` continuam lidos em bloco, porque o valor delas é um token só e a forma em bloco com mais de uma linha muda o valor) e deixa de ler as linhas mais recuadas que a chave de um cabeçalho de escalar em bloco reconhecido (`BLOCK_SCALAR_HEADER`: chave sem aspas, depois de zero ou mais `- `, `|` ou `>` com `-`, `+` ou dígito, e só comentário depois). Critério do orquestrador conferido: as três burlas do ponto (1) seguem reprovando (14/770 cada) e os 7 workflows reais seguem com 0 vermelho. **O que fica declarado** (comentário, fonte FP e B-183): `image:` e `working-directory:` com `|` ou `>` e linha mais recuada reprovam mesmo com valor igual ao de uma linha só (fonte `image-escalar-em-bloco`); corpo de escalar em bloco cujo cabeçalho não é reconhecido (chave entre aspas, item `- |` sem chave) segue lido. O detector lê texto, não YAML: o corte de corpo é por recuo e vale para YAML válido; não confere o esquema do GitHub Actions.

[AUTO-DECISION] (i) puro ou estreitado → estreitado (motivo: o puro perde uma burla medida, `working-directory: >-` com `x` em `ci.yml:36`, que nenhum outro teste pega). [AUTO-DECISION] corpo de `run: |` → corte por recuo depois do cabeçalho (motivo: 1 regex e 2 linhas, mata o falso positivo medido sem perder burla medida; alternativa "declarar" ficaria com falso positivo de forma válida).

### Diff exato sobre `8e2b1e1` (o `@dev` aplica com `git apply`; conferido em cópia: aplica limpo e dá o SHA-256 abaixo)

```diff
diff --git a/web/tests/unit/guardrails/ci-workflows.test.ts b/web/tests/unit/guardrails/ci-workflows.test.ts
index 7338277..b532b3f 100644
--- a/web/tests/unit/guardrails/ci-workflows.test.ts
+++ b/web/tests/unit/guardrails/ci-workflows.test.ts
@@ -870,8 +870,13 @@ for (const [id, build] of RASTRO_CONTROLS) {
 //     espaços): o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem, sem erro, `--user 1001 x`, a imagem seguida de ` x` e
 //     `web x`. NÃO é lido: valor vazio (`options:` com lista embaixo, controle `options-lista-sem-valor`), valor que abre
 //     com `#`, a chave depois de `- ` ou entre aspas, e a linha de baixo cujos espaços do começo não passam o recuo da
-//     chave, mesmo com TAB depois deles (pendência da B-183). Falso positivo aceito (falha alto; conserto: o valor numa
-//     linha só): `options: |` com linha mais recuada embaixo (fonte `options-escalar-em-bloco`). A frase acima que põe a
+//     chave, mesmo com TAB depois deles (pendência da B-183). Também NÃO é lido `options:` com `|` ou `>` (escalar em
+//     bloco, como as opções de saúde de um contêiner de `services:`; fontes `options-escalar-em-bloco` e
+//     `services-options-dobrado`; nos jobs em contêiner o teste REL-FIX-002 (c) já reprova esse `options:`), nem a linha
+//     mais recuada que a chave de um cabeçalho de escalar em bloco (`run: |`, fonte `corpo-de-run-em-bloco`), que é texto
+//     do escalar. Falso positivo aceito (falha alto; conserto: o valor numa linha só): `image:` e `working-directory:` com
+//     `|` ou `>` e linha mais recuada, mesmo de valor igual ao de uma linha só (fonte `image-escalar-em-bloco`), e o corpo
+//     de escalar em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- |` sem chave). A frase acima que põe a
 //     chave em fluxo e `uses:` entre o que NÃO é lido vale para a regra da REL-FIX-079: `uses:` com linha mais recuada
 //     embaixo reprova no AC22 da REL-FIX-025, e 12 formas em fluxo medidas na story (`shell:` em passo de job em
 //     contêiner, `env:`, `defaults`, `container`, item do `include` e `with` do checkout) reprovam hoje em outros testes
@@ -3149,12 +3154,21 @@ test('REL-FIX-092 (AC13): a falha da chave explícita e do TAB no recuo da chave
 // `working-directory:` com valor na linha e, depois, uma linha mais recuada (a primeira que não seja em branco nem
 // comentário de linha inteira). O YAML junta essa linha ao valor ("--user 1001 x") e os testes que leem essas chaves
 // só na linha não a veem. Valor vazio (`options:` seguido de lista) e valor que abre com `#` não são lidos.
+// `options:` com `|` ou `>` (escalar em bloco, a forma usual das opções de saúde de um contêiner de `services:`) não é
+// lido: nos jobs em contêiner, o teste REL-FIX-002 (c) já reprova o `options:` que não seja `--user 1001` na linha.
+// `image:` e `working-directory:` com `|` ou `>` e linha mais recuada continuam acusados. As linhas mais recuadas que
+// a chave de um cabeçalho de escalar em bloco (`run: |`, `options: >-` e afins; `BLOCK_SCALAR_HEADER`) são o texto do
+// escalar, não chaves: não são lidas. Cabeçalho com a chave entre aspas ou `- |` sem chave não é reconhecido.
 type ValueProblem = { file: string, line: number, key: string, text: string }
-const VALUE_KEY = /^([ \t]*)(options|image|working-directory):[ \t]+[^\s#]/
+const VALUE_KEY = /^([ \t]*)(options(?!:[ \t]+[|>])|image|working-directory):[ \t]+[^\s#]/
+const BLOCK_SCALAR_HEADER = /^([ \t]*(?:-[ \t]+)*)[^\s#'"-][^:#]*:[ \t]+[|>][-+0-9]*[ \t]*(?:#.*)?$/
 
 function valueContinuationProblems(file: string, source: string): ValueProblem[] {
   const lines = source.split('\n')
+  let body = -1
   return lines.flatMap((text, index) => {
+    if (body >= 0 && (/^[ \t]*$/.test(text) || continuationIndent(text) > body)) return []
+    body = BLOCK_SCALAR_HEADER.exec(text)?.[1].length ?? -1
     const match = VALUE_KEY.exec(text)
     if (!match) return []
     const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
@@ -3187,7 +3201,12 @@ const SOURCES_117_VALUE: ValueSource117[] = [
   { id: 'irma-do-mesmo-recuo', group: 'C', lines: ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, '    env:', '      A: b'] },
   { id: 'comentario-recuado-e-irma', group: 'C', lines: ['    defaults:', '      run:', '        working-directory: web', '          # nota', '        shell: bash'] },
   { id: 'options-lista-sem-valor', group: 'C', lines: ['      options:', '        - completo', '        - parcial'] },
-  { id: 'options-escalar-em-bloco', group: 'FP', key: 'options', lines: ['    container:', IMAGE_117, `${P6_117}options: |`, `${P6_117}  --user 1001`] },
+  { id: 'working-directory-escalar-em-bloco', group: 'B', key: 'working-directory', lines: ['    defaults:', '      run:', '        working-directory: >-', '          web', '          x'] },
+  { id: 'with-depois-de-corpo-de-run', group: 'B', key: 'working-directory', lines: ['      - run: |', '          echo a', '        with:', '          working-directory: web', '            x'] },
+  { id: 'options-escalar-em-bloco', group: 'C', lines: ['    container:', IMAGE_117, `${P6_117}options: |`, `${P6_117}  --user 1001`] },
+  { id: 'services-options-dobrado', group: 'C', lines: ['    services:', '      postgres:', '        image: postgres:16', '        options: >-', '          --health-cmd pg_isready', '          --health-interval 10s'] },
+  { id: 'corpo-de-run-em-bloco', group: 'C', lines: ['      - name: Extra', '        run: |', '          cat > c.yml <<EOF', '', '          options: --foo', '            --bar', '          EOF', '      - name: Extra2', '        run: >- # nota', '          echo', '          image: a', '            b'] },
+  { id: 'image-escalar-em-bloco', group: 'FP', key: 'image', lines: ['    container:', `${P6_117}image: >-`, `${P6_117}  mcr.microsoft.com/playwright:v1.0.0`, `${P6_117}options: --user 1001`] },
 ]
 
 const valueSourceProblems = ({ lines }: ValueSource117) => scanWorkflows(valueContinuationProblems, withWorkflowSource('ci.yml', lines))
```

| Medida | Valor |
|---|---|
| SHA-256 do arquivo final | **`fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6`**, 3303 linhas |
| SHA-256 do patch acima (57 linhas, com LF final) | `359918a0fd34b5bd71d71f94b337ef4475eed3baac665188a2dabb90bbd4b98e` |
| `numstat` sobre `8e2b1e1` | 23 `+`, 4 `-` (as 4 `-` são linhas da própria 117: 2 do parágrafo, `VALUE_KEY` e a fonte `options-escalar-em-bloco`) |
| `numstat` sobre `ddc6099` | **173 `+`, 0 `-`** (nenhuma linha da base tocada) |
| Arquivo isolado | **770/770** (765 + 5 fontes) |
| Testes da base | os 748 nomes da base passam no arquivo final; 22 nomes novos, todos `REL-FIX-117`; o nome `value options-escalar-em-bloco (falso positivo fixado, ci.yml) reprova` vira `value options-escalar-em-bloco (controle, ci.yml) passa` |
| Suíte (cópia completa de `8e2b1e1` com o arquivo final) | **2773/2773** (`ℹ tests 2773`, `ℹ fail 0`), "Piso de cobertura: OK.", `exit 0`. **Muda de 2768:** base + 22 (era base + 17) |
| `lint`, `typecheck`, `check:migrations` (mesma cópia) | `exit 0`, `exit 0`, PASS (46 ativos) |
| Invisíveis no arquivo final | 0 Cf, 0 Zs fora de U+0020, 0 Zl, 0 Zp, 0 U+0085, 0 CR |
| Validade das fontes novas | as cinco válidas no `yaml` 2.9.0 (0 erro) e no PyYAML 6.0.3 (`SafeLoader` e `CSafeLoader`); `working-directory-escalar-em-bloco` dá `DUPLICATE_KEY` no `yaml` 2.9.0 só porque o último job do `ci.yml` já tem `defaults:` (o mesmo vale para as fontes antigas de `working-directory`); em documento mínimo, 0 erro e `web x` |

### Frases novas do comentário, por execução

**R1** `options:` com `|` ou `>` não é lido: fontes `options-escalar-em-bloco` e `services-options-dobrado` passam; MO2 e MO3 mortos. **R2** nos jobs em contêiner o REL-FIX-002 (c) reprova: `options: >-` em `:316` e `:393`, 1 vermelho `REL-FIX-002 (c)` na base e no final. **R3** linha mais recuada que a chave de cabeçalho não é lida: fonte `corpo-de-run-em-bloco` passa; amostra do `run: |` em `:375`, 0/770. **R4** `image:` e `working-directory:` em bloco reprovam mesmo de valor igual: fonte FP `image-escalar-em-bloco`; `working-directory: >-` só com `web`, 14/770. **R5** cabeçalho com chave entre aspas e `- |` sem chave não são reconhecidos: 14/770 cada, YAML válido nos três leitores. As frases F1 a F9 da validação anterior seguem verdadeiras (não mudaram de texto).

### Lista fechada de mutantes (arquivo final, 770 testes; arquivo isolado; cada "De" casou 1 vez; medida pelo `@po`)

Mortos (28; número de vermelhos): MV1 14; MV2 2; MV3 2; MV4 4; MV5 14 (o teste real acusa `backup-supabase.yml:21: - completo (continuação de "options")`); MV6 2; MV8 1; MC1 1; MT 1; MS1 1; MS2 1; MS3 2; MS4 1; MS5 5; MS6 1; **MO1** lookahead de `options` tirado, 2 (`options-escalar-em-bloco`, `services-options-dobrado`); **MO2** sem `|` no lookahead, 1; **MO3** sem `>` no lookahead, 1; **MO4** indicador excluído nas três chaves (a troca do gate), 2 (`working-directory-escalar-em-bloco`, `image-escalar-em-bloco`); **MB1** sem o corte de corpo, 1 (`corpo-de-run-em-bloco`); **MB2** `continuationIndent(text) > body` vira `>=`, 1 (`with-depois-de-corpo-de-run`); **MB3** linha em branco deixa de continuar o corpo, 1 (`corpo-de-run-em-bloco`); **MB4** cabeçalho sem `|`, 1; **MB5** sem `>`, 1; **MB6** sem `[-+0-9]*`, 1; **MB7** sem o comentário depois do indicador, 1 (os quatro, `corpo-de-run-em-bloco`); **MB8** recuo do corpo contado do `-` (`^([ \t]*)(?:-[ \t]+)*`), 1; **MB9** `?? -1` vira `?? body`, 1 (os dois, `with-depois-de-corpo-de-run`).

Vivos declarados (7, 770/770 cada): MH, ML, MV9 (como antes); **MB10** `[-+0-9]*` vira `[-+]*` (sem fonte com dígito; `run: |2` medido acima); **MB11** `[^\s#'"-]` vira `[^\s#'"]`; **MB12** `[^:#]*` vira `[^:]*`; **MB13** `^` tirado de `BLOCK_SCALAR_HEADER`. Sem fonte que os separe; registro na B-183.

Mutantes do `@qa` fora da lista, refeitos no arquivo final: os 15 que viviam (bloco A: recuo exigido maior por 2, um espaço só depois dos dois-pontos, `[ \t]*`, `^` tirado da `VALUE_KEY`, recuo da chave só em espaços, recuo de baixo com TAB, divisão por CR e LF, mensagem só com o primeiro problema; bloco B: divisão por CR e LF, CR do fim tirado, primeiro e último caractere ignorados, linha 1 ignorada, mensagem só com o primeiro problema, `slice(0, 1200)`) seguem vivos, 770/770 cada (registro: B-183 e B-184).

### Regra de parada do gate do `@qa` (reabertura)

1. **Confere:** o arquivo com SHA-256 `fcdf6b66...37d6` e 3303 linhas; `numstat` 23/4 sobre `8e2b1e1` e 173/0 sobre `ddc6099`; os 748 testes da base verdes; 770/770; suíte base + 22; lint, typecheck, piso, `check:migrations`; a lista fechada acima com o mesmo resultado; R1 a R5 e a tabela da medida (as três burlas, os dois `services:`, o corpo de `run: |`, `working-directory: >-` com `x`); invisíveis.
2. **Registro, sem iteração** (PASS com registro): falso positivo ou forma sem fonte já declarados acima ou na B-183; cabeçalho de escalar em bloco não reconhecido em outra grafia; mutante novo fora da lista; qualquer achado da B-154.
3. **Volta ao `@dev`** só se: SHA-256 diferente; frase R1 a R5 ou F1 a F9 falsa por execução; linha `-` sobre `ddc6099`; teste da base alterado; mutante morto da lista vivo; gate local vermelho; workflow, plano ou STATUS editado; experimento ou `web/node_modules` na árvore; **falso positivo novo de forma válida e plausível não declarado** (volta ao `@po`, não ao `@dev`).
4. **Máximo de 1 iteração do `@dev`**; depois, FAIL e volta ao `@po`. Teto: PASS; com achado do item 2, PASS com registro.

### Texto para o plano (prevalece sobre o da validação anterior e sobre o `closure_proposals` do gate; uma linha física cada, 7 barras, tabela B; sem barra vertical no texto; o orquestrador aplica)

**B-153** (substitui a linha atual depois do merge; marcadores `{gate}`, `{PR}`, `{merge}`, `{CI}`):

```text
| B-153 | **Concluída** (story `REL-FIX-117` Done, GO 9/10 do `@po`; reaberta pelo `@po` depois do primeiro gate do `@qa`, PASS com registro, por um falso positivo não declarado, INFO-RF117-01; gate final {gate}; PR {PR}, merge `{merge}`; CI do PR {CI}). Guardrails de texto dos workflows (resto da B-144, pontos (1), (2) e (3); corte da story `REL-FIX-102`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Medido pelo `@sm` e refeito pelo `@po` em 2026-12-15 em cópias `git archive` (arquivo de teste igual ao de `ddc6099`; arquivo 748/748, suíte 2751): (1) uma linha `x` dois espaços mais recuada logo depois de `options: --user 1001` (`ci.yml:316`), de `image:` (`:315`) ou de `working-directory: web` (`:36`) deixava o arquivo 748/748, e o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem, sem erro, `--user 1001 x`, a imagem seguida de ` x` e `web x`; depois de `uses:` do primeiro checkout (`:39`) já reprovava (98 vermelhos de 748, entre eles `AC22 (REL-FIX-025)`). Entregue (D1 do `@po`, fechamento estreito): teste `REL-FIX-117 (AC1)` (`valueContinuationProblems`, detector novo; `CONTINUATION_KEY` intacta) com 13 fontes (6 burlas, 6 controles e 1 falso positivo aceito). Reabertura: `services:` com `options:` em escalar dobrado e as opções de saúde nas linhas de baixo (forma válida nos três leitores e usual em contêiner de serviço) passava 748/748 na base e reprovava na primeira entrega (9 vermelhos), e o mesmo com linha de corpo de `run:` em bloco literal; agora `options:` com indicador de bloco literal ou dobrado não é lido (nos jobs em contêiner o teste `REL-FIX-002 (c)` já o reprova, medido em `ci.yml:316` e `:393`) e as linhas do corpo de um escalar em bloco com cabeçalho reconhecido não são lidas; as duas formas passam (0 vermelho), as três burlas seguem reprovadas (14 de 770 cada) e os 7 workflows seguem com 0 vermelho. Tirar o indicador de bloco das três chaves, como no mutante do gate, deixaria passar `working-directory:` em escalar dobrado com `web` e `x` embaixo em `ci.yml:36` (lido `web x`, 0 vermelho na base); essa forma segue reprovada. Falso positivo declarado no comentário: `image:` e `working-directory:` em escalar em bloco com linha mais recuada, mesmo de valor igual, e corpo de escalar em bloco com cabeçalho não reconhecido (chave entre aspas, item sem chave); resto na B-183. (2) Chave em fluxo (D2, declarado): 16 formas tentadas pelo `@sm`, 12 em fluxo, reprovam hoje em testes que já existem (refeitas pelo `@qa`); busca limitada, frase no comentário do item (x). (3) Alternativa W da B-140 (D3, fechado): teste `REL-FIX-117 (AC2)` (`separatorProblems`) reprova CR, U+0085, U+2028 e U+2029 em qualquer linha de workflow (antes, 19 de 20 posições medidas no `ci.yml` passavam); 0 de cada nos 7 workflows; um workflow gravado inteiro em CRLF já reprovava em outros testes e o `.gitattributes` fixa `eol=lf`; resto na B-184. Arquivo final SHA-256 `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6`; `numstat` 173 e 0 sobre `ddc6099`; arquivo 748 para 770; suíte base + 22 (2751 para 2773 na cópia); lista fechada com 28 mutantes mortos e 7 vivos declarados. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**B-183** (linha nova; vale):

```text
| B-183 | Guardrails de texto dos workflows (resto da B-153, ponto (1); story `REL-FIX-117`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Chaves de valor simples que nenhum guardrail lê além da linha da chave: medido pelo `@sm` e refeito pelo `@po` em 2026-12-15 em cópias de `ddc6099` e da `REL-FIX-117`, uma linha `x` dois espaços mais recuada logo depois de `runs-on:` (`ci.yml:32`), `timeout-minutes:` (`:33`), `name:` do job `quality` (`:31`), `fetch-depth:` (`:41`), `needs:` (`:302`), `cache:` (`:48`) e `version:` do `supabase/setup-cli` (`:166`) deixa o arquivo 748/748 em cada uma, e 765/765 com a primeira entrega da `REL-FIX-117`. Também sem leitura no teste `REL-FIX-117 (AC1)` (função rodada à parte pelo `@po`): `options:`, `image:` e `working-directory:` depois de `- ` ou entre aspas, e a linha de baixo cujos espaços do começo não passam o recuo da chave, mesmo com TAB depois deles. Falso positivo declarado no comentário da `REL-FIX-117` (arquivo final 770/770, medido pelo `@po`): `image:` e `working-directory:` com indicador de bloco literal ou dobrado e linha mais recuada reprovam mesmo com valor igual ao de uma linha só (fonte `image-escalar-em-bloco`; `working-directory:` dobrado só com `web` em `ci.yml:36`, 14 vermelhos), e o corpo de escalar em bloco cujo cabeçalho a regex `BLOCK_SCALAR_HEADER` não reconhece (chave entre aspas; item de lista com o indicador e sem chave) segue lido (14 vermelhos cada, YAML válido nos três leitores). Mutantes vivos, 770/770 cada, sem fonte que os separe: do `@qa` (recuo exigido maior por 2, um espaço só depois dos dois-pontos, espaço opcional depois dos dois-pontos, âncora de começo tirada da `VALUE_KEY`, recuo da chave só em espaços, recuo de baixo contado com TAB, divisão por CR e LF, mensagem só com o primeiro problema) e do `@po` na `BLOCK_SCALAR_HEADER` (sem dígito no indicador, `-` aceito no começo da chave, `#` aceito na chave, âncora de começo tirada). Um detector genérico (qualquer `chave: valor` simples seguido de linha mais recuada) deu, pelo `@sm`, 0 ocorrência nos 7 workflows e reprovou as nove chaves testadas; custo: uma continuação legítima futura de escalar simples reprova (mudança de política, fora da `REL-FIX-117` por decisão D1 do `@po`). Pede decisão (reprovar o genérico ou declarar) e conferir se `name:` do job com continuação muda o nome do check obrigatório do ruleset. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-153 (REL-FIX-117) | 0,1 d (palpite, não medido) | a forma reprova com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**B-184** (linha nova; **vale, linha própria**: é o detector do ponto (3), separado do bloco A; o texto do `@qa` é adotado com os números refeitos no arquivo final):

```text
| B-184 | Guardrails de texto dos workflows (resto da B-153, ponto (3); story `REL-FIX-117`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Mutantes vivos do teste `REL-FIX-117 (AC2)` (`separatorProblems`) fora da lista fechada, achados pelo gate do `@qa` em 2026-12-15 (cópias de `16d3bbc`, 765/765 com cada um) e refeitos pelo `@po` no arquivo final da `REL-FIX-117` (770/770 com cada um): dividir a fonte por CR e LF em vez de LF, tirar o CR do fim da linha ou ignorar o último caractere (o CRLF deixa de ser acusado pelo AC2), ignorar o primeiro caractere da linha, ignorar a linha 1 do arquivo, mostrar só o primeiro problema na mensagem e cortar o texto em 1200 caracteres. O comportamento de hoje foi medido pelo `@qa` e está certo (cada um dos 7 workflows gravado inteiro em CRLF reprova no teste real do AC2, 8 a 410 vermelhos de 765; separador na coluna 0 da linha 1 e na última linha sem LF reprova, com a linha física acusada), mas nenhuma fonte fixa a frase "inclusive o CR de fim de linha de um arquivo gravado em CRLF" do comentário do item (x); um workflow gravado em CRLF segue reprovado por outros testes (2 a 404 vermelhos de 748 na base, medido pelo `@po`). Pede fonte para cada forma ou declarar. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-153 (REL-FIX-117) | 0,1 d (palpite, não medido) | a forma reprova com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

### Não conferido pelo `@po` (reabertura)

- CI e Node 22.18.0; o runner do GitHub Actions (como lê `services.options` em bloco e os corpos); `check:predeploy`; CodeRabbit (CLI só no WSL do dono).
- O esquema do GitHub Actions: as amostras são YAML válido nos três leitores, não workflows aceitos pelo GitHub (por exemplo `with:` num passo `run:`).
- `cI` nas amostras de cabeçalho não reconhecido; mutantes pela suíte inteira (só arquivo isolado).
- `working-directory:` sem valor na linha e o valor na linha de baixo (`web` e `x`): não medido; o comentário já diz que valor vazio não é lido.
- CRLF inteiro por workflow no arquivo final (números do `@qa` em `16d3bbc`, 8 a 410 de 765; o bloco B não mudou).
- Que B-183 e B-184 sigam livres no plano no momento do registro.
- Diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido: fora da missão, não executados.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-153): pontos (1), (2) e (3) reproduzidos em `ddc6099`; (1) três burlas passam e sete outras chaves também; (2) 16 formas em fluxo, nenhuma passa; (3) 19 de 20 posições passam; blocos A e B prototipados (+10 e +7 testes; 748 para 765; suíte 2751 para 2768); fechar ou declarar por ponto com custo medido; texto proposto da B-183 | River (`@sm`) |
| 2026-12-15 | 0.2 | Validação do `@po`: GO 9/10, Draft → Ready; D1 A (estreito), D2 declarar (12 formas em fluxo, não 16), D3 fechar (CRLF já reprovava na base; checkout `eol=lf`), D4 complementar (0 `-`), D5 0,1 d sem corte, D6 B-183 aberta e B-184 não; comentário de 16 linhas fixado; SHA-256 final `13aaf78e...`; lista fechada de mutantes e regra de parada; linhas B-153 e B-183; U+2028 e U+2029 crus da linha 50 trocados por escape | Pax (`@po`) |
| 2026-12-15 | 0.3 | Implementação (`@dev`): blocos A e B e comentário de 16 linhas gravados por script a partir da story; SHA-256 `13aaf78e...` igual ao fixado, 3284 linhas, 154/0; commit `8e2b1e1`; 15 mutantes mortos, MH, ML e MV9 vivos; amostras da base refeitas; lint, typecheck, test (2768, piso OK) e `check:migrations` verdes; Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.4 | Gate do `@qa`: PASS com registro, iteração 0, cabeça `16d3bbc`; SHA-256 e texto conferidos, 748 testes da base intactos, 765/765, suíte 2751 → 2768, lint, typecheck e `check:migrations` verdes; lista fechada refeita (15 mortos; MH, ML, MV9 vivos); 17 mutantes das peças lidas sem inversão base/cabeça; frases das 16 linhas medidas; falso positivo `options: >-` em `services:` e 16 mutantes vivos fora da lista registrados (B-183 e B-184); QA Results e gate em `docs/qa/gates/`; Status não alterado | Quinn (`@qa`) |
| 2026-12-15 | 0.5 | Reabertura do `@po` (INFO-RF117-01): medida refeita com script próprio em cópias de `ddc6099` e `8e2b1e1`; decisão (i) estreitada: `options:` com indicador de bloco não é lido e o corpo de escalar em bloco com cabeçalho reconhecido não é lido (`BLOCK_SCALAR_HEADER`); a troca do gate nas três chaves perderia `working-directory:` dobrado com `x` em `ci.yml:36`; 5 fontes novas, `options-escalar-em-bloco` vira controle, FP `image-escalar-em-bloco`; diff exato sobre `8e2b1e1` (23/4; 173/0 sobre `ddc6099`), SHA-256 `fcdf6b66...37d6`, 770/770, suíte 2773 (base + 22), lint, typecheck e `check:migrations` verdes na cópia; lista fechada refeita (28 mortos, 7 vivos declarados); regra de parada nova; linhas B-153, B-183 e B-184 (vale, linha própria); InReview → Ready | Pax (`@po`) |
| 2026-12-15 | 0.6 | Reabertura aplicada (`@dev`): patch extraído da story com SHA-256 `359918a0...b98e` igual ao fixado, `git apply` limpo; arquivo final `fcdf6b66...37d6`, 3303 linhas, 23/4 sobre `8e2b1e1` e 173/0 sobre `ddc6099`; commit `6550c27`; 770/770, 748 da base verdes, suíte 2773 (base + 22, piso OK), lint, typecheck e `check:migrations` verdes; 28 mortos e 7 vivos com os números da lista; três burlas 14/770; Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.7 | Regate do `@qa`: PASS com registro, iteração 1, cabeça `8b7e5e2`; SHA-256 `fcdf6b66...37d6`, patch igual ao da story, 173/0 sobre `ddc6099`, 748 da base intactos, 770/770, suíte 2751 → 2773, lint, typecheck e `check:migrations` verdes; burlas (inclusive `working-directory: >-` com `x`) 14/770; medida do `@po` e R1 a R5 refeitas; lista fechada igual (28 mortos, 7 vivos); 21 mutantes das peças da base sem inversão; nenhum falso positivo novo fora do declarado e nenhuma brecha que deixe o workflow verde; INFO-RF117-04 a 08 e linha nova B-187; gate reescrito com o anterior em `historico`; Status não alterado | Quinn (`@qa`) |
| 2026-12-15 | 0.8 | Status: InReview → Done. PR #190 mesclado (`a9ab7ad`); CI do PR run `49614244016` (cabeça `3ad433f`), tentativa 1: 11 jobs success e 1 skipped, 2777 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49616310111` (`a9ab7ad`), tentativa 1, 11 jobs success e 1 skipped, 2777 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8577149108` success. Total do CI do PR = base do `main` (2755) + 22. O status `Vercel` do commit do PR ficou `failure` por limite da conta (mais de 100 deployments no dia), sem Preview; o CI do repositório não depende do Preview e o PR só muda teste e documento. Sobras nas linhas B-183, B-184 e B-187 do plano | Orquestrador |
