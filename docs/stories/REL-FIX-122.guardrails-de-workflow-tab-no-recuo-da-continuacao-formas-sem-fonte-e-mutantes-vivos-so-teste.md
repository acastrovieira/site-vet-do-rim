# REL-FIX-122 — Guardrails de workflow: TAB no recuo da continuação, formas sem fonte e mutantes vivos (resto da B-144, pontos (4), (5) e (6)), só teste

**Status:** Draft (2026-12-15)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Base da medição:** worktree `wt-b154`, branch `local/b154`, base `477e044` (`main` de hoje; contém a `REL-FIX-102` e a `REL-FIX-117`). SHA-256 do `ci-workflows.test.ts` na base: `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6` (3303 linhas; é o arquivo final da `REL-FIX-117`).
**Origem:** item **B-154** de `docs/plano-conclusao-2026-12.md:204` (linha que começa com `| B-154 |`), pontos (4), (5) e (6) da B-144, cortados pela `REL-FIX-102` (`docs/stories/REL-FIX-102.*.md`; gate `docs/qa/gates/REL-FIX-102-*.yml`, PASS, `INFO-RF102-01`). Modelo de forma: `REL-FIX-117` (`docs/stories/REL-FIX-117.*.md`; gate `docs/qa/gates/REL-FIX-117-*.yml`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d** (a da linha B-154; palpite, não medido). O protótipo abaixo tem 92 linhas `+` e 20 testes.
**Dependência:** `REL-FIX-092`, `REL-FIX-102` e `REL-FIX-117` (no `main`). Nenhuma outra story aberta mexe em `ci-workflows.test.ts` hoje; as linhas B-183, B-184 e B-187 (sobras da B-153) também são desse arquivo e ficam **fora** (ver "Sobreposição").
**Numeração:** `REL-FIX-122` indicada pelo orquestrador. Linhas novas no plano: **nenhuma proposta** (ver "Texto proposto para o plano"); a B-190 fica livre.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de teste (só linhas acrescentadas, 0 `-`).
**Como foi conferido:** leitura mais **execução**, em cópia `git archive` de `477e044` fora da árvore (`.../scratchpad/x154`; uma cópia nova por amostra em `.../scratchpad/s154/<amostra>`), `web/node_modules` por link só nas cópias (a árvore do worktree não recebeu link), Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3 (`SafeLoader` e `CSafeLoader`, este com libyaml). Arquivo isolado com `node --experimental-strip-types --test --test-reporter=tap`; suíte com o mesmo comando sobre `tests/unit/**/*.test.ts`. Ferramentas em `.../scratchpad/tools154/` (`m.py` troca de texto que falha se o trecho não casar exatamente uma vez; `p4*.py` ponto (4); `p6*.py`, `pmut.py` e `reg.py` mutantes; `block-final.ts` protótipo).

## Achado principal para o `@po` (leia primeiro)

1. **Base de hoje:** arquivo **770/770** (`# tests 770`, `# fail 0`), suíte **2778/2778**. Os números da linha B-154 (745 e 748) são de bases antigas; todos foram refeitos.
2. **(6) Os cinco mutantes citados seguem vivos com a `REL-FIX-117`** (770/770 cada): último pedaço, aspa de fechamento independente, `{0,3}`, `{0,4}` e pular a linha duas abaixo de `env:`. **Nenhum morreu**: a `REL-FIX-117` só acrescentou código (`git diff --numstat ddc6099 HEAD`: 173 `+` e 0 `-`), e não tocou `continuationProblems`, `CONTINUATION_KEY` nem `caseKeyProblems`. Cada um morre com fonte nova (tabela do ponto (6)); `{0,5}` em diante segue vivo por natureza (qualquer limite finito).
3. **(4) TAB no recuo:** as três formas da linha seguem passando (770/770 cada). Divergência com a linha: hoje o `yaml` 2.9.0 acusa **2 erros** (`TAB_AS_INDENT` e `MISSING_CHAR`), não 1 erro `UNEXPECTED_TOKEN`; o PyYAML 6.0.3 recusa (`ScannerError`), como a linha diz. É YAML inválido nos três leitores. Fechar custa +10 testes e 0 vermelho nos 7 workflows (nenhum tem TAB); declarar custa 0 teste.
4. **(5) caça aberta: não abri caça nova.** Proponho um corte fechado e pequeno com as duas formas que o gate da `REL-FIX-102` já cita com forma concreta (`NODE-VERSION` como segunda chave de `env:`; `name:` em três linhas): +2 testes. O resto fica declarado.
5. **Protótipo medido** (cópia de `477e044` com os blocos abaixo, SHA-256 `222d9194e5d719e5bf323f1af90d7e8f013687b4f557edf7bd8070b164a01033`, 3395 linhas): arquivo **790/790**, suíte **2798/2798**, `tsc --noEmit` 0, `eslint` do arquivo 0; 92 linhas `+`, 0 `-`. As 35 trocas de texto da lista da `REL-FIX-117` (`po2-b153/tools/lista.json`) dão o mesmo resultado na base e na cabeça (28 mortos nos dois, 7 vivos declarados nos dois; nenhum que morre na base vive na cabeça).
6. **A escolha é do `@po`:** D1 a D5 abaixo. O `@sm` não escolhe.

## Problema

### Em linguagem simples

O projeto tem testes que leem os arquivos de automação do GitHub (os "workflows") para garantir coisas importantes: que o passo de teste use o interpretador de comandos certo (`shell: bash`), que não se guarde credencial do GitHub no passo de baixar o código, qual versão do Node se usa. Esses testes leem **a linha da chave** e, depois, **a linha de baixo**, para ver se alguém "emendou" o valor (`shell: bash` e, embaixo, `-e {0}`, que o YAML junta em `bash -e {0}`). Pense numa receita conferida linha a linha: o guarda olha a próxima linha, mas só sabe medir o recuo dela em **espaços**. Uma linha que começa por TAB (o caractere de tabulação, que o editor mostra como um espaço largo) tem recuo "zero" para o guarda e passa.

Esta story trata de três pontos que a `REL-FIX-102` deixou de fora:

1. **TAB no recuo da linha de baixo.** O guarda não vê. Como o YAML não aceita TAB no recuo, o arquivo fica **inválido** (os dois leitores que testei recusam); o risco real é pequeno (arquivo quebrado costuma ser notado), mas o guarda hoje não diz nada. Dá para fechar (reprovar) ou manter declarado.
2. **Formas parecidas que o guarda ainda não distingue** (caça aberta, sem fim): proponho fechar só duas formas que um gate anterior já citou e declarar o resto, sem caçar mais.
3. **"Testes dos testes" (mutantes) que ainda sobrevivem.** Um mutante é uma pequena estragada de propósito no código do guarda; se nenhum teste fica vermelho, nenhum teste prova que aquele pedaço do guarda faz diferença. Cinco ainda sobrevivem. Cada um morre com um exemplo novo (uma "fonte") que o guarda precisa reprovar ou deixar passar.

Tudo é "falha alto" (o teste fica vermelho e o conserto é reescrever a linha) ou só acrescenta fontes. Nenhum comportamento do site muda.

### No código (lido na base `477e044`, `web/tests/unit/guardrails/ci-workflows.test.ts`)

| O quê | Onde | Fato |
|---|---|---|
| Regra de continuação | `CONTINUATION_KEY` `:2552`; `CONTINUATION_SKIP` `:2553`; `continuationIndent` `:2562`; `continuationProblems` `:2564` | `CONTINUATION_KEY = /^([ \t]*(?:-[ \t]+)*)(["']?)(persist-credentials\|node-version\|project\|shell)\2[ \t]*:/`; o recuo de baixo é `/^ */` (só espaços) |
| Primeiro pedaço da linha física | `:2567` | `text.split(DUP_KEY_BREAK).map((piece) => CONTINUATION_KEY.exec(piece)).find((found) => found !== null)` |
| Regra de caixa | `CASE_KEY` e `caseKeyProblems` `:2740` | olha cada pedaço da linha física; sem janela de `env:` nem de `name:` |
| Fontes e laço da `REL-FIX-092` | `SOURCES_092` `:2962`; `shell-lista-aninhada-tres-niveis` `:3004`; `nv-MAIUSCULA-em-env` `:3026`; `sourceProblems092` `:3030`; laço de teste `:3035` a `:3053` | o laço confere `file`, linha na faixa da fonte e `key`; o bloco novo reaproveita `Source092` e `sourceProblems092` |
| Comentário do item (x) | `:725` a `:887` | `:848` a `:851`: TAB no recuo da continuação "NÃO é lido"; `:857` a `:866`: parágrafo da `REL-FIX-102` (termina em "quatro ou mais níveis seguem sem fonte (pendência da B-154)"); `:867` a `:887`: parágrafo da `REL-FIX-117`; a linha em branco `:888` fecha o item |
| Rede de proteção já existente | `REL-FIX-030` | `shell: "bash` com continuação entre aspas reprova hoje (ver ponto (4)) |

## Estado de hoje, medido (cabeça `477e044`)

Arquivo isolado **770/770**; suíte **2778/2778** (`# tests 2778`, `# fail 0`). Os 7 workflows de `.github/workflows/` têm **0** TAB e **0** linha com TAB no recuo (Python, por arquivo).

### Ponto (4): TAB no recuo da linha de continuação

Linhas acrescentadas ao fim do `ci.yml` da cópia (as três primeiras são as da linha B-154; as outras mostram onde a fronteira está):

| Forma (linha de baixo) | Arquivo | `yaml` 2.9.0 | PyYAML `SafeLoader` | PyYAML `CSafeLoader` (libyaml) |
|---|---|---|---|---|
| `shell: bash` e `\t-e {0}` (TAB na coluna 0) | **770/770 (passa)** | `TAB_AS_INDENT`, `MISSING_CHAR` | `ScannerError` | `ScannerError` |
| `shell: bash` e `  \t-e {0}` (dois espaços e TAB) | **770/770** | `TAB_AS_INDENT`, `MISSING_CHAR` | `ScannerError` | `ScannerError` |
| `- - shell: bash` e `\t-e {0}` | **770/770** | `TAB_AS_INDENT`, `MISSING_CHAR` | `ScannerError` | `ScannerError` |
| quatro espaços e TAB (chave no recuo 8) | **770/770** | `TAB_AS_INDENT`, `MISSING_CHAR` | `ScannerError` | `ScannerError` |
| oito espaços e TAB (igual ao recuo da chave) | **770/770** | `TAB_AS_INDENT`, `MISSING_CHAR` | `ScannerError` | `ScannerError` |
| sete espaços e TAB | **770/770** | `MISSING_CHAR` | `ScannerError` | `ScannerError` |
| nove ou dez espaços e TAB (mais que o recuo da chave) | **624/770** (146 vermelhos: a regra de hoje acusa, pois conta 9 ou 10 espaços) | lê `bash -e {0}`, 0 erros | `ScannerError` | lê `bash -e {0}` |
| `shell: "bash` e `\t-e {0}"` (aspas, em duas linhas) | 709/770 (61 vermelhos; `AC22 (REL-FIX-030)`, `REL-FIX-030 (AC3)`, entre outros) | 3 erros | lê `bash -e {0}` | lê `bash -e {0}` |

Leitura: com TAB no recuo e espaços **até** o recuo da chave, o arquivo é inválido nos três leitores e a regra de hoje deixa passar; a partir de recuo maior ela já acusa; a forma entre aspas já é fechada pela `REL-FIX-030`. O `yaml` 2.9.0 lê, na primeira forma, o passo com `shell: bash` e uma chave solta `-e {0}` no topo do arquivo (medido no arquivo todo), não `bash -e {0}`.

**Divergência da linha:** a linha diz "1 erro `UNEXPECTED_TOKEN` e lê só `bash`"; refeito, os códigos são `TAB_AS_INDENT` e `MISSING_CHAR` (2 erros; em "dois espaços e TAB" no arquivo todo também são esses dois; num documento mínimo apareceu `BAD_INDENT`). A conclusão da linha (YAML inválido, passa hoje) se confirma; o código `UNEXPECTED_TOKEN` não se repetiu em nenhuma das amostras com TAB (as seis da tabela e as variantes em documento mínimo).

### Ponto (6): mutantes vivos citados, refeitos (arquivo isolado; troca de texto; cada "De" casou 1 vez)

| Mutante | Na base (770) | Protótipo (790) | O que o mata |
|---|---|---|---|
| último pedaço: `.find((found) => found !== null)` por `.filter((found) => found !== null).at(-1)` | **vivo**, 770/770 | **morto**, 2 vermelhos | duas fontes `B`: duas chaves na mesma linha física (separador U+2028), `key` esperada = a do primeiro pedaço |
| aspa de fechamento independente: `\2` por `["']?` em `CONTINUATION_KEY` | **vivo**, 770/770 | **morto**, 4 vermelhos | quatro controles `C`: aspa que abre e não fecha em item de lista (dupla e simples), aspas desencontradas, fechamento sem abertura (`shell": bash`, chave `shell"`) |
| `CONTINUATION_KEY` com no máximo três `-`: `(?:-[ \t]+)*` por `(?:-[ \t]+){0,3}` | **vivo**, 770/770 | **morto**, 2 vermelhos | fontes `B` de quatro e de cinco níveis |
| `{0,4}` | **vivo**, 770/770 | **morto**, 1 vermelho | fonte `B` de cinco níveis |
| `{0,5}` e `{0,9}` (não citados na linha; medidos) | vivos | **vivos**, 790/790 | só uma fonte de dez níveis mata `{0,9}` (medido: 790/791 com ela); `{0,10}` segue vivo: qualquer limite finito sobra |
| pular a linha duas abaixo de `env:` em `caseKeyProblems` (achado `INFO-RF102-01`, `MC2`) | **vivo**, 770/770 | **morto**, 1 vermelho | fonte `FP`: `NODE-VERSION` como segunda chave do mapa `env:` |

Controles que já morrem (a cabeça não afrouxa nada): pular a linha **uma** abaixo de `env:` morre na base (1) e na cabeça (1); pular a linha **uma** abaixo de `- name:` morre na base (1, `MD`) e na cabeça (1); `{0,2}` morre na base (1) e na cabeça (3). Pular a linha **duas** abaixo de `- name:` (`MD3`) já morre na base **por acaso** (2 vermelhos, `corpo-de-run-Node-Version` e `nv-MAIUSCULA-em-env`) e passa a morrer também de propósito (3).

Níveis de lista aninhada: `- - - - shell: bash`, a de cinco e a de dez níveis, cada uma com `-e {0}` embaixo, lidas como `bash -e {0}` pelos três leitores, sem erro (medido no fim do `ci.yml`).

### Ponto (5): corte fechado (sem caça nova)

A linha pede "outras formas sem fonte" e diz "caça aberta". Corte proposto: só o que a documentação existente já cita com forma concreta.

| Forma | Origem da citação | Hoje | Leitores (válida, 0 erros) |
|---|---|---|---|
| `NODE-VERSION: 22` como **segunda** chave do mapa `env:` (`env:` com `A: 1` e, embaixo, `NODE-VERSION: 22`) | gate da `REL-FIX-102`, `MC2` e `INFO-RF102-01`: "a fonte `nv-MAIUSCULA-em-env` fixa só a primeira chave" | reprova (falso positivo da regra de caixa; fonte só da primeira chave) | `yaml` 2.9.0, PyYAML e libyaml: `{'A': 1, 'NODE-VERSION': 22}` |
| `Persist-Credentials` na **terceira** linha de um `name:` (três linhas) | regra de parada da `REL-FIX-102`, item 2: "`name:` em três linhas" | reprova (falso positivo) | os três: `name` = `Passo que tem texto Persist-Credentials ficam` |

**Fora do corte (declarado, sem caça):** outras formas de burla de `shell:`, `- project:`, `persist-credentials` e `node-version` sem fonte (a linha não cita nenhuma com forma concreta; cada gate da `REL-FIX-092` achou uma variante); outras formas de falso positivo da regra de caixa (outro bloco, outra grafia). Se um gate achar forma concreta, vira linha nova com a forma e a medida, não iteração desta story.

## Valor

Fecha o que tem prova: um limite do guarda (TAB) que hoje passa em silêncio, cinco mutantes que mostram partes do guarda sem teste e duas formas de falso positivo sem fonte. Zero mudança de comportamento do site. Declarar também tem valor: troca "caça aberta" por números.

## Comportamento esperado

Nenhum no site. No teste: **uma lista de fontes** (`SOURCES_122`, 10 fontes) que reaproveita o laço e o detector de hoje (**sem código novo** para (5) e (6)), e **um detector novo e separado** para (4) (`tabContinuationProblems`, 11 linhas), com teste sobre os workflows reais, fontes de burla e de controle e teste de mensagem. O código de `CONTINUATION_KEY`, `continuationProblems`, `caseKeyProblems`, `CONTINUATION_FIX` e de todas as fontes existentes **não muda**.

## Opções por ponto (custo medido; o `@sm` não escolhe)

| Ponto | Fechar (código ou fonte nova) | Declarar (só comentário) |
|---|---|---|
| (4) TAB no recuo | **+10 testes** (arquivo 780, suíte 2788, medido só com este bloco): detector `tabContinuationProblems` (11 linhas), 1 teste sobre os 7 workflows (0 vermelho), 8 fontes (5 `B`, 3 `C`), 1 teste de mensagem; 5 mutantes do detector mortos (tabela). Falso positivo novo, declarado: corpo de `run: \|` com linha que comece por uma das quatro chaves e, embaixo, linha de espaços e TAB (texto válido para os três leitores; passa na base, reprova no protótipo) | **0 teste**; 3 a 4 linhas de comentário com o número (3 formas passam, 770/770; `yaml` 2 erros, PyYAML recusa). Fica passando em silêncio um arquivo inválido |
| (5) corte | **+2 testes** (arquivo 772, suíte 2780, estimado: 770 + 2; não medido isolado, mas o total de 790 do protótipo inclui os dois), 0 código | **0 teste**; as duas formas vão para o comentário com o número |
| (6) mutantes | **+8 testes** (arquivo 778, suíte 2786, medido só com este bloco): 2 (último pedaço), 4 (aspa), 2 (níveis); 0 código. Sub-opção: +1 fonte de dez níveis (mata `{0,9}`; `{0,10}` segue vivo; medido 791/791 com ela) | **0 teste**; o comentário diz que os mutantes vivem e por quê |
| (4)+(5)+(6) tudo | **+20** (arquivo **790**, suíte **2798**, medido) | 0 |

## Desenho

**Protótipo medido (nenhuma opção escolhida; o `@dev` aplica só o que o `@po` fixar):** um bloco acrescentado ao fim do arquivo, depois do último teste (hoje `:3303`), sem alterar linha existente. Linha mais longa do bloco: 224 caracteres (a mais longa do arquivo hoje tem 367). O bloco usa só peças que já existem no arquivo: `Source092`, `sourceProblems092`, `P8`, `P10`, `P14`, `workflowLineCount`, `withWorkflowSource`, `scanWorkflows`, `readWorkflow`, `assertNoContinuations`, `ContinuationProblem`, `CONTINUATION_KEY` e `CONTINUATION_SKIP`. **Não acrescenta `import`** (o teste `guardrails-sem-import` não muda).

Decisões embutidas, todas medidas: (a) detector de (4) **separado**, para não mexer em `continuationProblems` (mexer exigiria linha `-` e mudaria a atribuição de fontes existentes); (b) o detector não tem guarda para "TAB no recuo da própria chave" (a `REL-FIX-079` já acusa a linha da chave): sem a guarda o protótipo fica 790/790, então ela é código sem efeito, e foi omitida; a linha da chave e a de baixo podem aparecer nos dois testes e nada de pior acontece; (c) o texto da mensagem é o `CONTINUATION_FIX` de hoje (já diz "TAB no recuo ... reprova", "Conserto: apague a linha de continuação"); (d) (5) e (6) só reutilizam o laço da `REL-FIX-092` com uma fonte por forma; o laço novo copia o do `:3035` a `:3053` e muda só o rótulo `AC2` ou `AC3`.

```ts
// REL-FIX-122 (B-154; pontos (4), (5) e (6) da B-144). Só acrescenta: nenhuma regra, fonte ou teste existente muda.
// Fontes (reaproveitam `Source092`, `sourceProblems092`, `P8`, `P10` e `P14` da REL-FIX-092). B = burla (reprova), C = controle
// (passa), FP = falso positivo aceito e fixado (reprova). AC2 = ponto (6) (a regra de hoje não muda; a fonte separa a forma
// de um mutante), AC3 = ponto (5) (corte fechado: duas formas de falso positivo da regra de caixa fora do `with:`).
const SOURCES_122: Source092[] = [
  // Último pedaço: com dois pedaços na mesma linha física, a chave acusada é a do primeiro.
  { id: 'pc-antes-de-shell-na-mesma-linha-fisica', group: 'B', detector: 'continuation', key: 'persist-credentials', lines: [`${P10}persist-credentials: false\u{2028}${P8}shell: bash`, `${P10}-e {0}`] },
  { id: 'shell-antes-de-pc-na-mesma-linha-fisica', group: 'B', detector: 'continuation', key: 'shell', lines: [`${P8}shell: bash\u{2028}${P10}persist-credentials: false`, `${P10}-e {0}`] },
  // Aspa de fechamento: a aspa que fecha é a que abriu (sem ela o texto é de um item de lista ou de outra chave).
  { id: 'aspa-dupla-sem-fechamento-em-item', group: 'C', detector: 'continuation', lines: ['      - "shell: bash', `${P10}-e {0}"`] },
  { id: 'aspa-simples-sem-fechamento-em-item', group: 'C', detector: 'continuation', lines: ["      - 'shell: bash", `${P10}-e {0}'`] },
  { id: 'aspas-desencontradas-em-item', group: 'C', detector: 'continuation', lines: ['      - "shell\': bash', `${P10}-e {0}"`] },
  { id: 'fechamento-sem-abertura', group: 'C', detector: 'continuation', lines: ['      - name: Chave que acaba em aspa', '        run: echo ok', `${P8}shell": bash`, `${P10}-e {0}`] },
  // Níveis de lista aninhada (a REL-FIX-102 fixa três).
  { id: 'shell-lista-aninhada-quatro-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - - shell: bash', `${P14}    -e {0}`] },
  { id: 'shell-lista-aninhada-cinco-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - - - shell: bash', `${P14}      -e {0}`] },
  // Falso positivo da regra de caixa fora do `with:`: segunda chave do mapa `env:` e `name:` em três linhas.
  { id: 'nv-MAIUSCULA-segunda-chave-de-env', group: 'FP', detector: 'case', key: 'NODE-VERSION', lines: ['      - name: Env extra', '        env:', '          A: 1', '          NODE-VERSION: 22', '        run: echo ok'] },
  { id: 'pc-Capitalizada-em-name-de-tres-linhas', group: 'FP', detector: 'case', key: 'Persist-Credentials', lines: ['      - name: Passo que', `${P10}tem texto`, `${P10}Persist-Credentials ficam`, '        run: echo ok'] },
]

for (const source of SOURCES_122) {
  const { id, group, detector, lines, key } = source
  test(`REL-FIX-122 (AC${detector === 'case' ? 3 : 2}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = sourceProblems092(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount('ci.yml')
    for (const problem of problems) {
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte`)
      assert.equal(problem.key, key, `${id}: chave acusada`)
    }
  })
}

// Ponto (4), TAB no recuo da linha de continuação: detector separado. Acusa a primeira linha depois da chave (a que não é em
// branco nem comentário de linha inteira) que começa por zero ou mais espaços e TAB. O YAML com TAB no recuo é inválido
// (PyYAML e `yaml` recusam) e o recuo da regra da REL-FIX-079 conta só espaços, então ela deixa passar.
function tabContinuationProblems(file: string, source: string): ContinuationProblem[] {
  const lines = source.split('\n')
  return lines.flatMap((text, index) => {
    const match = CONTINUATION_KEY.exec(text)
    if (!match) return []
    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
    if (end < 0 || !/^ *\t/.test(lines[end])) return []
    return [{ file, line: end + 1, key: match[3], text: lines[end].trim().slice(0, 120) }]
  })
}

test('REL-FIX-122 (AC1): nenhuma chave persist-credentials, node-version, project nem shell dos workflows tem linha de baixo com TAB no recuo', () => {
  assertNoContinuations(scanWorkflows(tabContinuationProblems, readWorkflow))
})

const SOURCES_122_TAB: Array<{ id: string, group: 'B' | 'C', key?: string, lines: string[] }> = [
  { id: 'TAB-na-coluna-0', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t-e {0}'] },
  { id: 'dois-espacos-e-TAB', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '  \t-e {0}'] },
  { id: 'lista-aninhada-e-TAB', group: 'B', key: 'shell', lines: ['      - - shell: bash', '\t-e {0}'] },
  { id: 'TAB-depois-de-comentario-e-branco', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '', `${P10}# nota`, '\t-e {0}'] },
  { id: 'project-e-TAB', group: 'B', key: 'project', lines: ['      - project: chromium-tablet-smoke', '\t-e {0}'] },
  { id: 'TAB-em-linha-so-de-TAB-e-irma', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t', `${P8}timeout-minutes: 5`] },
  { id: 'TAB-em-comentario-e-irma', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t# nota', `${P8}timeout-minutes: 5`] },
  { id: 'TAB-so-no-fim-do-valor', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash\t`, `${P8}timeout-minutes: 5`] },
]

for (const { id, group, key, lines } of SOURCES_122_TAB) {
  test(`REL-FIX-122 (AC1): tab ${id} (${group === 'B' ? 'burla' : 'controle'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = scanWorkflows(tabContinuationProblems, withWorkflowSource('ci.yml', lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const start = workflowLineCount('ci.yml')
    assert.deepEqual(problems.map((problem) => [problem.file, problem.line, problem.key]), [['ci.yml', start + lines.length, key]], `${id}: linha acusada`)
  })
}

test('REL-FIX-122 (AC1): a falha do TAB no recuo lista arquivo, linha física, texto aparado e a chave, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoContinuations(scanWorkflows(tabContinuationProblems, withWorkflowSource('ci.yml', [`${P8}shell: bash`, '\t-e {0}  ']))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: -e {0} (continuação de "shell")\n`), `mensagem sem a linha: ${error.message}`)
      assert.equal(error.message.split('Conserto: apague').length, 2, `conserto repetido: ${error.message}`)
      return true
    },
  )
})
```

(O texto do protótipo está em `.../scratchpad/tools154/block-final.ts`; é o bloco acima, com a linha em branco que o abre. As letras `\t` e `\u{2028}` são escapes no fonte, não caracteres invisíveis.)

### Alternativas de código para (4), medidas

| Variante | Resultado | Motivo |
|---|---|---|
| Estender `CONTINUATION_KEY`/`continuationProblems` com a regra de TAB (mudança de linha existente) | **não medida**; exigiria 1 a 2 linhas `-` | rompe "0 `-`" e muda função que 770 testes leem; por isso detector separado |
| Regra larga "nenhuma linha dos workflows começa por espaços e TAB" | **não proposta** | corpo de `run: \|` com TAB depois do recuo é texto válido (exemplo: `<<-EOF`); falso positivo previsível; a regra estreita (só depois das quatro chaves) já tem um, declarado |

## Critérios de Aceitação

Redigidos para o caminho "fechar tudo" (mede o máximo); as variantes por decisão estão abaixo.

- **AC1 (B-154 (4)).** O bloco do detector `tabContinuationProblems`, as oito fontes de TAB e o teste de mensagem entram ao fim do arquivo, caractere a caractere. **Hoje:** as formas `TAB-na-coluna-0`, `dois-espacos-e-TAB` e `lista-aninhada-e-TAB` passam (770/770 cada, ver tabela do ponto (4)). **Com o bloco:** as cinco fontes `B` reprovam na linha da continuação (`start + lines.length`) com `key` igual à escrita (`shell` quatro vezes e `project` uma); as três `C` passam; o teste sobre os 7 workflows passa **sem editar workflow**; o teste de mensagem passa. Arquivo 780/780 só com este bloco (790/790 com todos).
- **AC2 (B-154 (6)).** As oito fontes de (6) entram caractere a caractere. **Hoje:** os quatro mutantes (último pedaço, aspa, `{0,3}`, `{0,4}`) vivem (770/770 cada). **Com as fontes:** as duas `B` de pedaço reprovam com `key` do primeiro pedaço, as quatro `C` de aspa passam, as duas `B` de níveis reprovam com `key` `shell`; arquivo 778/778 só com este bloco; os mutantes morrem com os números da tabela do ponto (6).
- **AC3 (B-154 (5), corte).** As duas fontes `FP` entram caractere a caractere. **Com elas:** reprovam com `key` `NODE-VERSION` e `Persist-Credentials`, `file` `ci.yml` e linha na faixa da fonte; o mutante `MC2` morre (1 vermelho). Nenhum código novo.
- **AC4 (mutantes).** Os mutantes da tabela "Mutantes" abaixo **morrem** com os blocos (cada "De" casa exatamente uma vez); os 28 que morrem na base seguem mortos na cabeça (lista da `REL-FIX-117`: mesmos números). **Nenhum mutante que morre na base vive na cabeça.** Fora do AC: os "vivos declarados" e qualquer mutante novo (regra de parada).
- **AC5 (comentário).** Um parágrafo de comentário é acrescentado ao item (x), **logo depois da linha 887** e antes da linha em branco 888, **sem alterar linha existente**; texto fixado pelo `@po` a partir do rascunho abaixo; cada frase verdadeira por execução (F1 a F8). O parágrafo diz que duas frases anteriores deixam de valer conforme a decisão (ver "Riscos", R1). Não usa "todo", "sempre" nem "nenhum" onde a execução só mostra os 7 workflows de hoje, e não afirma como o runner do GitHub Actions lê as formas.
- **AC6 (nada afrouxado).** `git diff` do arquivo de teste: **0 linha `-`**; linhas `+` = as dos blocos (até 92) mais as do comentário (AC5); contagens só crescem: arquivo 770 para **790** (fechar tudo) e suíte **base + 20** (medido: 2778 para 2798; no CI vale a base do `main` no momento mais 20, não um total fixo); nenhuma asserção, `test(`, fonte ou laço existente alterado; os testes reais `REL-FIX-086 (AC7)`, `REL-FIX-079 (AC4)`, `REL-FIX-092 (AC1)` a `(AC13)`, `REL-FIX-117 (AC1)` e `(AC2)` e `REL-FIX-025 (AC22)` sobre os 7 workflows continuam verdes **sem editar workflow**.
- **AC7 (gates).** `lint`, `typecheck` e `test` da raiz verdes, "Piso de cobertura: OK."; `guardrails-sem-import` verde (sem `import` novo); `check:migrations` PASS.
- **AC8 (limpeza).** `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/CLAUDE.md`, o plano e `docs/STATUS.md` sem diff; varredura Python do arquivo tocado e da story: 0 caractere Cf, 0 Zs fora de U+0020, 0 CR; sem arquivo de experimento na árvore; sem `web/node_modules` no worktree.
- **AC9 (limite declarado).** Não pede conferência do runner do GitHub Actions; não muda `CONTINUATION_KEY`, `continuationProblems`, `caseKeyProblems`, `CONTINUATION_FIX` nem `CASE_KEY_FIX`; **não abre caça nova** em (5) e não toca as linhas B-183, B-184 e B-187.
- **AC10 (falso positivo).** O guardrail novo **não reprova forma válida e plausível sem declarar**: nos 7 workflows de hoje, 0 ocorrência; o falso positivo conhecido do detector de TAB (corpo de `run: \|` com linha que comece por uma das quatro chaves e, embaixo, espaços e TAB) está declarado no comentário (F5). Se o `@dev` achar outra forma válida e plausível reprovada, volta ao `@po` (não ao `@dev`).

### Variantes dos AC por decisão

- **D1 = declarar (4):** AC1 sai (sem detector; contagem −10); entra no comentário (AC5-alt) uma frase com as três formas medidas (770/770 cada), os códigos de erro do `yaml` e o `ScannerError` do PyYAML.
- **D2 = declarar (5):** AC3 sai (contagem −2); entra no comentário uma frase com as duas formas e o número.
- **D3 = declarar (6):** AC2 sai (contagem −8); entra no comentário a frase "os cinco mutantes vivem; nenhum morreu com a `REL-FIX-117`".
- **D3 = fechar com fonte de dez níveis:** AC2 ganha a fonte `shell-lista-aninhada-dez-niveis` (`['      - - - - - - - - - - shell: bash', `${P14}${P14}      -e {0}`]`, `key` `shell`; contagem +1; mata `{0,9}`, medido).
- **Fechar por mutante:** cada grupo de fontes de (6) é independente (último pedaço 2, aspa 4, níveis 2); o `@po` pode tirar qualquer um.

## Mutantes (troca de texto, cópia de `477e044` com o bloco; cada trecho "De" casou 1 vez)

Medidos no arquivo isolado (790 testes com o bloco; 770 na base).

| Id | Mutante (onde) | Base | Com o bloco |
|---|---|---|---|
| M-ult | `.find((found) => found !== null)` por `.filter((found) => found !== null).at(-1)` em `continuationProblems` | **vivo** 770/770 | **morto**, 2 (`pc-antes-de-shell...`, `shell-antes-de-pc...`) |
| M-aspa | `\2` por `["']?` em `CONTINUATION_KEY` | **vivo** | **morto**, 4 (os quatro controles de aspa) |
| M-h3 | `(?:-[ \t]+)*` por `(?:-[ \t]+){0,3}` | **vivo** | **morto**, 2 (quatro e cinco níveis) |
| M-h4 | `{0,4}` | **vivo** | **morto**, 1 (cinco níveis) |
| M-env2 (`MC2`) | em `caseKeyProblems`, `if (index >= 2 && /^[ \t]*env:[ \t]*$/.test(all[index - 2])) return []` | **vivo** | **morto**, 1 (`nv-MAIUSCULA-segunda-chave-de-env`) |
| M-name2 (`MD3`) | idem com `/^[ \t]*-[ \t]+name:/` | morto por acaso, 2 | morto, 3 (um de propósito: `pc-Capitalizada-em-name-de-tres-linhas`) |
| M-t1 | no detector novo, `/^ *\t/` por `/^\t/` | n/a | **morto**, 1 (`dois-espacos-e-TAB`) |
| M-t2 | `/^ *\t/` por `/^ +\t/` | n/a | **morto**, 5 |
| M-t3 | não pular linha em branco nem comentário (`end = index + 1`) | n/a | **morto**, 3 |
| M-t4 | acusar a linha da chave (`line: index + 1`) | n/a | **morto**, 6 |
| M-t5 | `key: match[3]` por `key: 'shell'` | n/a | **morto**, 1 (`project-e-TAB`) |
| M-t6 | tirar o `.trim()` do texto acusado | n/a | **morto**, 1 (a mensagem) |
| M-h5, M-h9 (declarados) | `{0,5}`, `{0,9}` | vivos | **vivos**, 790/790 (`{0,9}` morre só com a fonte de dez níveis, opcional) |
| Regressão | as 35 trocas da lista da `REL-FIX-117` (`MV1` a `MB13`) | 28 mortos, 7 vivos | os mesmos 28 mortos, os mesmos 7 vivos, com a mesma contagem de vermelhos |
| Controles | `env` uma linha abaixo, `name` uma linha abaixo, `{0,2}` | mortos (1, 1, 1) | mortos (1, 1, 3) |

M-t1 a M-t6 só valem se o `@po` fechar (4). O mutante "guarda de TAB na chave" (`match[1].includes('\t')`) foi medido **equivalente** (790/790 com e sem ela) e a guarda não está no desenho.

## Sobreposição com as linhas B-183, B-184 e B-187 (mesmo arquivo; FORA desta story)

| Linha | Escopo (lido em `docs/plano-conclusao-2026-12.md:231`, `:232`, `:233`) | Relação |
|---|---|---|
| B-183 | chaves de valor simples sem leitura de continuação (`runs-on:`, `timeout-minutes:` etc.), falsos positivos de `image:` e `working-directory:` com bloco, TAB depois dos espaços na linha de baixo de `options:`, `image:`, `working-directory:`, mutantes de `VALUE_KEY` e `BLOCK_SCALAR_HEADER` | **Detector diferente** (`valueContinuationProblems`, chaves `options`, `image`, `working-directory`); o TAB do ponto (4) desta story é da regra de `persist-credentials`, `node-version`, `project` e `shell` (`CONTINUATION_KEY`). Nenhuma fonte, regex ou mutante é repetido |
| B-184 | mutantes de `separatorProblems` e a frase "inclusive o CR de fim de linha" | **Sem relação**; esta story não mexe em `separatorProblems` nem nos separadores além das duas fontes de último pedaço (que usam U+2028 só para separar pedaços na regra da `REL-FIX-092`) |
| B-187 | `BLOCK_SCALAR_HEADER`, `options:` de `services:`, cabeçalho falso em escalar entre aspas, job em contêiner fora de `REL-FIX-002 (c)`, sete mutantes | **Sem relação** (bloco A da `REL-FIX-117`) |

- **Conflito de texto:** todas acrescentam ao fim do arquivo e ao comentário do item (x) depois da linha 887; quem entrar depois faz rebase e põe o parágrafo seguinte. Esta story **só acrescenta**; as outras também. Nomes novos desta story (`SOURCES_122`, `SOURCES_122_TAB`, `tabContinuationProblems`, `REL-FIX-122`): 0 ocorrência no arquivo de hoje (`grep -c`).
- **Peças lidas e não alteradas:** `CONTINUATION_KEY`, `CONTINUATION_SKIP`, `ContinuationProblem`, `Source092`, `sourceProblems092`, `scanWorkflows`, `withWorkflowSource`, `workflowLineCount`, `assertNoContinuations`, `P8`, `P10`, `P14`. Se uma outra story renomear uma delas, o bloco quebra no `tsc`, não em silêncio.

## Rascunho do comentário (AC5; **a ser fixado pelo `@po`**; o `@dev` não cola este rascunho)

Escrito para "fechar tudo"; cada frase tem a execução que a prova (F1 a F8). Entra depois da linha 887, 11 linhas de até 125 caracteres:

```text
//     REL-FIX-122 (B-154, pontos (4), (5) e (6) da B-144). O teste REL-FIX-122 (AC1) (`tabContinuationProblems`) reprova, em
//     todo `.github/workflows/*.yml` e `.yaml`, a primeira linha depois de `persist-credentials:`, `node-version:`, `project:`
//     ou `shell:` (a que não seja em branco nem comentário de linha inteira) que comece por zero ou mais espaços e TAB: com
//     TAB no recuo o PyYAML 6.0.3 recusa e o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR`, e a regra da REL-FIX-079
//     conta o recuo só em espaços. A frase acima que põe o TAB no recuo da continuação entre o que NÃO é lido vale para a
//     regra da REL-FIX-079. Falso positivo aceito (falha alto): corpo de `run: |` com uma dessas chaves e, embaixo, espaços
//     e TAB. As fontes REL-FIX-122 (AC2) fixam o primeiro pedaço da linha física, a aspa que fecha igual à que abriu e a
//     lista aninhada de quatro e de cinco níveis; a frase "quatro ou mais níveis seguem sem fonte" vale só para seis ou mais.
//     As fontes (AC3) fixam como falso positivo da regra de caixa `NODE-VERSION` como segunda chave de `env:` e
//     `Persist-Credentials` na terceira linha de um `name:`. Outras formas seguem sem fonte e sem caça. Como o runner do
//     GitHub Actions lê essas formas NÃO foi conferido.
```

| Frase | Execução que a prova |
|---|---|
| F1 "PyYAML 6.0.3 recusa" | `yaml.load(..., SafeLoader)` e `CSafeLoader` no `ci.yml` com as formas: `ScannerError` (tabela do ponto (4)) |
| F2 "`yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR`" | `parseDocument(...).errors.map(e => e.code)` nas formas coluna 0, dois espaços e TAB e `- - shell` (tabela) |
| F3 "a regra da `REL-FIX-079` conta o recuo só em espaços" | leitura de `continuationIndent` (`:2562`, `/^ */`) |
| F4 "reprova em todo workflow" | o teste `REL-FIX-122 (AC1)` sobre `readWorkflow` e os 7 arquivos |
| F5 "falso positivo: corpo de `run: \|` ... espaços e TAB" | fonte medida: passa na base (770/770) e reprova no protótipo (781/790) com o texto lido como conteúdo pelos três leitores |
| F6 "quatro e cinco níveis" | as fontes e os três leitores: `bash -e {0}`, 0 erros |
| F7 "`NODE-VERSION` ... `name:` em três linhas" | fontes `FP` e os leitores (0 erros, valores da tabela do ponto (5)) |
| F8 "seis ou mais níveis seguem sem fonte" | `{0,5}` vivo, 790/790 |

Se D1 = declarar (4), a segunda a quinta linha viram uma frase "TAB no recuo da continuação: passa hoje (770/770), o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR` e o PyYAML 6.0.3 recusa", sem a palavra "reprova".

## Regra de parada do gate do `@qa` (proposta; o `@po` fixa)

1. **Confere:** AC1 a AC10; as fontes e o bloco letra a letra; as linhas do parágrafo iguais ao texto do `@po`; os mutantes da tabela com o mesmo resultado, cada "De" casando 1 vez; os 28 mortos da `REL-FIX-117` ainda mortos e os 7 vivos ainda vivos; `numstat` 0 `-`; suíte base + (o número da decisão do `@po`); lint, typecheck, piso, `check:migrations`, varredura de invisíveis; F1 a F8 por execução.
2. **Vai para linha nova sem iteração:** outra forma de burla ou de falso positivo em (5) (caça aberta); limite de níveis maior que cinco (`{0,5}` em diante); mutante novo além dos listados; falso positivo já declarado em F5.
3. **Itera só se:** frase F1 a F8 falsa por execução; comentário diferente do texto do `@po`; fonte diferente da letra; linha `-` ou teste, asserção, fonte ou laço existente alterado; mutante da tabela vivo com o bloco; mutante que morre na base vivo na cabeça; gate local vermelho; arquivo real de workflow editado.
4. **Volta ao `@po` (não ao `@dev`):** falso positivo novo de forma válida e plausível não declarado.
5. **Máximo de uma iteração do `@dev`**; depois, FAIL e volta ao `@po`.

## Tarefas (ordem TDD)

- [ ] Ler as decisões D1 a D5 do `@po` e o texto do comentário fixado.
- [ ] Vermelho: com o bloco escolhido aplicado só ao teste (sem workflow), conferir que as fontes `B` reprovam e as `C` passam; conferir 0 vermelho nos 7 workflows (AC1, AC2, AC3).
- [ ] Rodar as trocas de texto da tabela "Mutantes" (cada "De" casa uma vez) e a lista da `REL-FIX-117` (28 mortos, 7 vivos).
- [ ] Acrescentar o parágrafo de comentário depois da linha 887 (AC5) sem editar linha existente.
- [ ] `git diff --numstat`: 0 `-`; contagens (arquivo e suíte) como no AC6.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` (total e "Piso de cobertura: OK."), `npm run check:migrations`; remover o link de `node_modules` antes do commit.
- [ ] Varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo e na story.
- [ ] Atualizar a File List e o Dev Agent Record; sem push.

## Riscos

- **R1 (frases do comentário que deixam de valer).** Três frases do comentário (item (x)) ficam falsas se a decisão fechar: `:848` a `:851` ("NÃO é lido: TAB no recuo da linha de continuação", se D1 = fechar), `:864` e `:866` ("Outra forma sem fonte é pendência da B-154", "quatro ou mais níveis seguem sem fonte (pendência da B-154)", se D3 = fechar). A `REL-FIX-117` resolveu o caso igual com um parágrafo que diz que a frase anterior "vale para" outra regra (0 `-`). Alternativa: editar as linhas (2 a 4 `-`; exige exceção ao "0 `-`" do AC6; decisão D4).
- **R2 (falso positivo do detector de TAB).** Corpo de `run: |` com linha que comece por uma das quatro chaves e, embaixo, linha de espaços e TAB: texto válido (os três leitores leem como conteúdo), passa na base, reprova no protótipo. 0 ocorrência nos 7 workflows. Falha alto; conserto: reescrever o corpo. Declarado em F5. A forma já tinha um falso positivo da mesma família na regra de hoje (comentário do item (x), "Falsos positivos aceitos").
- **R3 (fontes de aspa são itens de lista com texto).** `- "shell: bash` e `-e {0}"` é YAML válido (texto), mas não é um passo válido do GitHub Actions; serve só para o guarda de texto (YAML válido nos três leitores medidos). Não afeta workflow real.
- **R4 (fontes com U+2028).** As duas fontes de último pedaço usam U+2028 como separador de pedaços (escape no fonte, igual às da `REL-FIX-092`); os leitores divergem na leitura do separador (já declarado pelo item (x)); a regra reprova de qualquer modo.
- **R5 (número de testes).** Cada decisão muda a conta (tabela "Opções"); no CI vale a base do `main` no momento mais o delta escolhido.

## Fora de escopo

- As linhas B-183 (chaves de valor simples), B-184 (separadores) e B-187 (cabeçalho de escalar em bloco, `services:`).
- Caça nova de formas de burla ou de falso positivo em (5); como o runner do GitHub Actions lê as formas.
- Mudar `CONTINUATION_KEY`, `continuationProblems`, `caseKeyProblems` ou qualquer mensagem existente; editar workflow; qualquer mudança em `web/src`.
- Limite de níveis `{0,5}` em diante, que nenhuma fonte finita fecha.

## Não conferido

- **Como o runner do GitHub Actions lê** TAB no recuo, as formas de aspa, os níveis de lista, o separador e as formas de `env:` e `name:`: sem execução hospedada; só PyYAML 6.0.3 (`SafeLoader` e `CSafeLoader`) e `yaml` 2.9.0.
- **CI do PR e Node 22.18.0:** sem push nem PR; só v22.23.5. `check:predeploy`: não rodado. CodeRabbit: CLI só no WSL do dono; não rodado.
- **`npm run lint`, `npm run typecheck` e `npm test` da raiz com o protótipo:** não rodados como gate (o `@dev` roda). Medido: `eslint` do arquivo (exit 0), `tsc --noEmit` do `web/` (exit 0) e a suíte `tests/unit/**/*.test.ts` com o comando do runner, **sem** cobertura (2798/2798); o "Piso de cobertura" **não** foi medido. `check:migrations` não rodado.
- **Arquivo isolado com cada opção:** 780 (só (4)), 778 (só (6)), 780 (só (5) e (6)) e 790 (tudo) foram medidos; "só (5)" (772) **não** foi medido isolado (é 770 + 2 por contagem).
- **A forma `shell: "bash` multilinha com TAB** é fechada hoje por testes da `REL-FIX-030` (61 vermelhos); não investiguei qual é o mecanismo de cada um além dos dois nomes listados.
- **Código `UNEXPECTED_TOKEN` da linha B-154:** não reproduzido em nenhuma das amostras com TAB medidas (as da tabela do ponto (4) e variantes em documento mínimo); não sei em que forma de arquivo ele apareceu na medida anterior.
- **Plano:** o conteúdo das linhas B-185, B-186, B-188 e B-189 não consta de `docs/plano-conclusao-2026-12.md` na base (só a B-187 aparece); não verifiquei se outra branch as reservou. A B-190 em diante é a instrução do orquestrador.
- **`CONTINUATION_FIX` com TAB:** a mensagem existente diz "TAB no recuo da linha da chave ou depois do `-`"; para o detector novo a mensagem diz "Conserto: apague a linha de continuação" e a linha acusada é a de baixo; o texto não menciona TAB da linha de baixo. Se o `@po` quiser a frase própria, é uma constante nova (+0 teste, texto dele).

## Divergências da linha B-154 do plano (para o orquestrador; o `@sm` não edita o plano)

1. **Números de base:** a linha diz 745/745 e 748/748; hoje o arquivo tem **770** testes (`REL-FIX-117`) e a suíte **2778**.
2. **`UNEXPECTED_TOKEN`:** a linha diz "1 erro `UNEXPECTED_TOKEN`"; refeito, o `yaml` 2.9.0 acusa 2 erros (`TAB_AS_INDENT` e `MISSING_CHAR`).
3. **(6) "mutantes vivos":** os três da linha e o do gate (`MC2`) vivem; mais `{0,4}` (a linha já o cita). Nenhum morreu com a `REL-FIX-117`.
4. **(4) "lê só `bash`":** o `yaml` 2.9.0 lê o passo com `shell: bash` e uma chave solta `-e {0}`; a frase da linha continua verdadeira em substância (não lê `bash -e {0}`).
5. **(5):** a linha não traz forma concreta; as duas formas do corte vêm do gate e da regra de parada da `REL-FIX-102`, não da linha.

## Texto proposto para o plano (o `@sm` não edita; quem aplica é o orquestrador depois do gate)

Linhas com 7 barras (6 colunas, tabela B), uma linha física cada, sem barra vertical dentro do texto (conferido por script, `awk -F'|'`: 7 barras). **Linhas novas: nenhuma** (a B-190 fica livre). Motivo: o que sobra depois da story é infinito por natureza (limite de níveis a partir de seis, caça de formas) ou já tem dono (B-183, B-184, B-187); abrir linha nova para "caça" repetiria a B-154 (5).

**Linha B-154 enquanto a story estiver em Draft (substitui a de hoje; mesmas 6 colunas):**

```text
| B-154 | Guardrails de texto dos workflows (resto da B-144, pontos (4), (5) e (6); corte da story `REL-FIX-122`, em Draft), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Medido pelo `@sm` em 2026-12-15 em cópia `git archive` de `477e044` (arquivo 770/770, suíte 2778/2778; a escolha de fechar ou declarar por ponto é do `@po`). (4) TAB no recuo da linha de continuação: `shell: bash` com `-e {0}` embaixo começando por TAB na coluna 0 ou por dois espaços e TAB, e `- - shell: bash` com `-e {0}` começando por TAB, acrescentados ao fim do `ci.yml`, deixam o arquivo 770/770; o `yaml` 2.9.0 acusa 2 erros (`TAB_AS_INDENT` e `MISSING_CHAR`; o `UNEXPECTED_TOKEN` de uma medida anterior não se repetiu) e o PyYAML 6.0.3 recusa (`ScannerError`): YAML inválido; detector separado de protótipo, +10 testes, 0 vermelho nos 7 workflows. (5) Caça aberta, sem caça nova: corte fechado de duas formas de falso positivo da regra de caixa fora do `with:` (`NODE-VERSION` como segunda chave de `env:` e `Persist-Credentials` na terceira linha de um `name:`), +2 testes; o resto segue declarado. (6) Os mutantes citados seguem vivos com a `REL-FIX-117` (último pedaço, aspa de fechamento independente, `{0,3}`, `{0,4}` e pular a linha duas abaixo de `env:`; nenhum morreu, a `REL-FIX-117` só acrescentou código): fontes que os matam, +8 testes; `{0,5}` em diante segue vivo (qualquer limite finito). Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Linha B-154 depois do merge (modelo; escrita para "fechar tudo"; o `@po` troca "fechada" por "declarada" nos pontos que declarar e o orquestrador preenche `{PR}`, `{merge}` e `{CI}`):**

```text
| B-154 | **Implementada pela REL-FIX-122** (PR {PR}, merge {merge}, CI {CI}): (4) TAB no recuo da linha de continuação fechada por `tabContinuationProblems` (arquivo 770/770 antes; `yaml` 2.9.0 com `TAB_AS_INDENT` e `MISSING_CHAR`, PyYAML 6.0.3 com `ScannerError`; falso positivo declarado: corpo de `run:` em bloco literal com uma das quatro chaves e, embaixo, espaços e TAB); (5) corte fechado com duas fontes de falso positivo da regra de caixa (`NODE-VERSION` como segunda chave de `env:`, `Persist-Credentials` na terceira linha de `name:`), o resto declarado, sem caça; (6) fontes que matam os mutantes último pedaço, aspa de fechamento independente, `{0,3}`, `{0,4}` e pular a linha duas abaixo de `env:` (nenhum morreu antes com a `REL-FIX-117`), `{0,5}` em diante vivo por natureza. Medido pelo `@sm` em cópia de `477e044` (protótipo 790/790, suíte 2798/2798) e conferido pelo `@qa` no gate `docs/qa/gates/REL-FIX-122-*.yml`. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

| Decisão | Troca no texto do modelo |
|---|---|
| D1 = declarar (4) | "(4) TAB ... fechada por `tabContinuationProblems` (...)" vira "(4) TAB no recuo declarado no comentário do teste (passa hoje, 770/770; YAML inválido)"; some a frase do falso positivo |
| D2 = declarar (5) | "(5) corte fechado ..." vira "(5) declarado no comentário, sem corte" |
| D3 = declarar (6) | "(6) fontes que matam ..." vira "(6) declarado no comentário: os cinco mutantes vivem" |

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; migrations intactas. Sem PII (amostras sintéticas; `chromium-tablet-smoke` é o nome de um projeto do Playwright do `ci.yml` público). Sem service role, sem cron, sem produção. Artigo IV (No Invention): cada AC rastreia a um ponto da linha B-154 ou a uma medição em cópia; números só de execução; o que não foi conferido está declarado acima. Calculadoras e clínica: nenhum valor clínico envolvido.

## File List

- `web/tests/unit/guardrails/ci-workflows.test.ts` (blocos de (4), (5) e (6) ao fim; parágrafo de comentário depois da linha 887; até 92 linhas `+` de código mais as do comentário, 0 `-`; entrega do `@dev` depois da decisão do `@po`)
- `docs/stories/REL-FIX-122.guardrails-de-workflow-tab-no-recuo-da-continuacao-formas-sem-fonte-e-mutantes-vivos-so-teste.md` (esta story)
- `docs/qa/gates/REL-FIX-122-*.yml` (gate do `@qa`, depois)

## Decisões abertas para o `@po`

- **D1 (ponto (4)).** Fechar (+10; detector separado) ou declarar (0; comentário com o número). O `@sm` não escolhe. Dado a pesar: YAML inválido nos três leitores; 0 TAB nos 7 workflows; o falso positivo novo (R2) é de forma rara.
- **D2 (ponto (5)).** Corte fechado (+2) ou declarar (0). Em qualquer caso, **sem caça nova**.
- **D3 (ponto (6)).** Fechar por mutante (último pedaço +2, aspa +4, níveis +2; sub-opção +1 fonte de dez níveis) ou declarar.
- **D4 (comentário).** Parágrafo novo que diz que as frases anteriores "valem para" a regra da `REL-FIX-079` (0 `-`; proposta do desenho) ou editar `:848` a `:851`, `:864` e `:866` (2 a 4 `-`; exige exceção ao AC6).
- **D5 (corte da story).** Uma story só (como está) ou separar (4) das demais; os blocos são independentes (medido: 780, 778 e 780 isolados, 790 juntos).
- **D6 (mensagem de (4)).** Reutilizar `CONTINUATION_FIX` (proposta) ou criar frase própria para TAB na linha de baixo (constante nova).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (B-154 `:204`), dependência (092, 102 e 117 no `main`), valor em linguagem simples |
| 2. Guia técnico | PASS | arquivo:linha conferidos em `477e044`; protótipo medido (790/790, suíte 2798, `tsc` 0, `eslint` do arquivo 0) |
| 3. Referências | PASS | plano, stories e gates da `REL-FIX-102` e da `REL-FIX-117`, `REL-FIX-030`, linhas B-183, B-184 e B-187 |
| 4. Auto-contenção | PARTIAL | D1 a D6 abertas e texto do comentário a fixar pelo `@po`; "Piso de cobertura" e `check:migrations` não medidos com o protótipo |
| 5. Testabilidade | PASS | cada AC com número medido (770, 778, 780, 790, 2778, 2798) e mutantes com De/Para |

Resultado: **READY para o `@po`**, com a ressalva da seção 4. CodeRabbit: não rodado (CLI só no WSL do dono). Os comandos `diagnose-synapse` e `checklist-runner` anexados ao pedido não foram executados (fora da missão de redigir a story).

## Change Log

| Versão | Data | Mudança | Autor |
|---|---|---|---|
| 0.1 | 2026-12-15 | Draft: medidas refeitas sobre `477e044`, opções por ponto sem escolha, protótipo, mutantes, texto para o plano | River (`@sm`) |
