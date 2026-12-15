# REL-FIX-122 — Guardrails de workflow: TAB no recuo da continuação, formas sem fonte e mutantes vivos (resto da B-144, pontos (4), (5) e (6)), só teste

**Status:** Done (2026-12-15; PR #196, `1617445`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Base da medição:** worktree `wt-b154`, branch `local/b154`, base `477e044` (`main` de hoje; contém a `REL-FIX-102` e a `REL-FIX-117`). SHA-256 do `ci-workflows.test.ts` na base: `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6` (3303 linhas; é o arquivo final da `REL-FIX-117`).
**Origem:** item **B-154** de `docs/plano-conclusao-2026-12.md:204` (linha que começa com `| B-154 |`), pontos (4), (5) e (6) da B-144, cortados pela `REL-FIX-102` (`docs/stories/REL-FIX-102.*.md`; gate `docs/qa/gates/REL-FIX-102-*.yml`, PASS, `INFO-RF102-01`). Modelo de forma: `REL-FIX-117` (`docs/stories/REL-FIX-117.*.md`; gate `docs/qa/gates/REL-FIX-117-*.yml`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d** (a da linha B-154; palpite, não medido). O protótipo abaixo tem 92 linhas `+` e 20 testes.
**Dependência:** `REL-FIX-092`, `REL-FIX-102` e `REL-FIX-117` (no `main`). Nenhuma outra story aberta mexe em `ci-workflows.test.ts` hoje; as linhas B-183, B-184 e B-187 (sobras da B-153) também são desse arquivo e ficam **fora** (ver "Sobreposição").
**Numeração:** `REL-FIX-122` indicada pelo orquestrador. Linhas novas no plano: **nenhuma proposta** (ver "Texto proposto para o plano"); a B-190 fica livre.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de teste (só linhas acrescentadas, 0 `-`).
**Como foi conferido:** leitura mais **execução**, em cópia `git archive` de `477e044` fora da árvore (`.../scratchpad/x154`; uma cópia nova por amostra em `.../scratchpad/s154/<amostra>`), `web/node_modules` por link só nas cópias (a árvore do worktree não recebeu link), Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3 (`SafeLoader` e `CSafeLoader`, este com libyaml). Arquivo isolado com `node --experimental-strip-types --test --test-reporter=tap`; suíte com o mesmo comando sobre `tests/unit/**/*.test.ts`. Ferramentas em `.../scratchpad/tools154/` (`m.py` troca de texto que falha se o trecho não casar exatamente uma vez; `p4*.py` ponto (4); `p6*.py`, `pmut.py` e `reg.py` mutantes; `block-final.ts` protótipo).

## Achado principal para o `@po` (leia primeiro)

> **Decidido pelo `@po` (GO 9/10):** fechar (4) com o detector estreitado e mensagem própria, (5) com o corte de duas fontes e (6) por mutante; uma story só. O `@dev` aplica o **patch exato** da seção "Validação do `@po`" (arquivo final 792/792, suíte base + 22), não o protótipo abaixo.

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

## Desenho (protótipo do `@sm`; histórico, **substituído** pelo patch exato da "Validação do `@po`")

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

## Critérios de Aceitação (fixados pelo `@po`; substituem os do rascunho)

Valem para o patch exato da seção "Validação do `@po`" (fechar (4), (5) e (6); o protótipo do `@sm` acima é histórico e **não** é aplicado).

- **AC1 (B-154 (4), fechado e estreitado).** O teste `REL-FIX-122 (AC1)` (`tabContinuationProblems`, detector novo, com mensagem própria `TAB_CONTINUATION_FIX` e `assertNoTabContinuations`) reprova a primeira linha depois de `persist-credentials:`, `node-version:`, `project:` ou `shell:` (a que não é em branco nem comentário de linha inteira) que comece por zero ou mais espaços e TAB, **exceto** quando a linha da chave é mais recuada (em espaços) que um cabeçalho de escalar em bloco reconhecido por `BLOCK_SCALAR_HEADER` (mesma regra da `REL-FIX-117`). As 6 fontes `B` reprovam na linha da continuação (`start + lines.length`) com a `key` escrita (`shell` cinco vezes, `project` uma); as 4 `C` passam (entre elas `corpo-de-run-com-TAB`, o falso positivo do protótipo do `@sm`, agora controle); o teste sobre os 7 workflows passa **sem editar workflow**; o teste de mensagem passa.
- **AC2 (B-154 (6)).** As 8 fontes de (6) do bloco: as duas `B` de pedaço reprovam com a `key` do primeiro pedaço, as quatro `C` de aspa passam, as duas `B` de quatro e cinco níveis reprovam com `key` `shell`. Os mutantes M-ult, M-aspa, M-h3 e M-h4, vivos na base, morrem na cabeça (tabela "Lista fechada de mutantes").
- **AC3 (B-154 (5), corte fechado).** As duas fontes `FP` reprovam com `key` `NODE-VERSION` e `Persist-Credentials`, `file` `ci.yml` e linha na faixa da fonte; o mutante M-env2 (`MC2`) morre. Nenhum código novo para (5). Sem caça nova.
- **AC4 (mutantes).** A "Lista fechada de mutantes" dá, com cada "De" casando o número de vezes indicado, o resultado da coluna "Cabeça"; **nenhum mutante que morre na base vive na cabeça** (medido: 0 de 46 que rodam nos dois).
- **AC5 (comentário).** As 19 linhas exatas da seção "Texto exato do comentário" entram logo depois da linha 887 (`//     de fim de linha de um arquivo gravado em CRLF.`) e antes da linha em branco 888, viram as linhas 888 a 906, **sem alterar linha existente**.
- **AC6 (nada afrouxado).** `git diff --numstat` do arquivo: **132 `+` e 0 `-`**; SHA-256 do arquivo final `a4ba4d322fbd4a0ffba69206cbcf1636545ba96ea9896b889175fb6349f6b0cb`, 3435 linhas; arquivo isolado 770 para **792**; suíte **base + 22** (medido: 2778 para 2800 sobre `477e044`; 2779 para 2801 sobre `8cc1b12`); nenhuma asserção, `test(`, fonte ou laço existente alterado.
- **AC7 (gates).** `npm run lint`, `npm run typecheck` e `npm test` da raiz verdes, "Piso de cobertura: OK."; `guardrails-sem-import` verde (sem `import` novo); `npm run check:migrations` PASS.
- **AC8 (limpeza).** `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/`, o plano e `docs/STATUS.md` sem diff; varredura Python do arquivo tocado e da story: 0 Cf, 0 Zs fora de U+0020, 0 CR, 0 U+0085, U+2028, U+2029 crus; sem arquivo de experimento nem `web/node_modules` na árvore.
- **AC9 (limite declarado).** Não muda `CONTINUATION_KEY`, `continuationProblems`, `caseKeyProblems`, `CONTINUATION_FIX`, `CASE_KEY_FIX`, `BLOCK_SCALAR_HEADER` nem `valueContinuationProblems`; não afirma como o runner do GitHub Actions lê as formas; não toca B-183, B-184, B-185 nem B-187.
- **AC10 (falso positivo).** Nas formas da união medida (seção "Regra de parada"), nenhuma forma válida que passa na base é reprovada pelo detector novo sem estar declarada no comentário; as declaradas são o corpo de escalar em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- |` sem chave).

## Mutantes do protótipo do `@sm` (histórico; a lista fechada que vale está na "Validação do `@po`")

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

## Rascunho do comentário (**SUBSTITUÍDO** pelo texto exato da "Validação do `@po`"; o `@dev` não cola este rascunho)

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

## Regra de parada do gate do `@qa` (proposta do `@sm`; **substituída** pela da "Validação do `@po`")

1. **Confere:** AC1 a AC10; as fontes e o bloco letra a letra; as linhas do parágrafo iguais ao texto do `@po`; os mutantes da tabela com o mesmo resultado, cada "De" casando 1 vez; os 28 mortos da `REL-FIX-117` ainda mortos e os 7 vivos ainda vivos; `numstat` 0 `-`; suíte base + (o número da decisão do `@po`); lint, typecheck, piso, `check:migrations`, varredura de invisíveis; F1 a F8 por execução.
2. **Vai para linha nova sem iteração:** outra forma de burla ou de falso positivo em (5) (caça aberta); limite de níveis maior que cinco (`{0,5}` em diante); mutante novo além dos listados; falso positivo já declarado em F5.
3. **Itera só se:** frase F1 a F8 falsa por execução; comentário diferente do texto do `@po`; fonte diferente da letra; linha `-` ou teste, asserção, fonte ou laço existente alterado; mutante da tabela vivo com o bloco; mutante que morre na base vivo na cabeça; gate local vermelho; arquivo real de workflow editado.
4. **Volta ao `@po` (não ao `@dev`):** falso positivo novo de forma válida e plausível não declarado.
5. **Máximo de uma iteração do `@dev`**; depois, FAIL e volta ao `@po`.

## Tarefas (ordem TDD)

- [x] Ler a "Validação do `@po`" (decisões D1 a D6, patch exato, texto do comentário, lista fechada de mutantes, regra de parada).
- [x] Extrair o patch exato com o comando da seção "Patch exato", conferir o SHA-256 do patch e aplicar com `git apply` (AC1, AC2, AC3, AC5).
- [x] Conferir o SHA-256 do arquivo final e as 3435 linhas; `git diff --numstat`: 132 e 0 (AC6).
- [x] Vermelho: em cópia `git archive`, conferir que a base passa T1 a T3 (0 vermelho) e a cabeça os reprova; rodar a lista fechada de mutantes (AC4).
- [x] Contagens: arquivo 792/792, suíte base + 22 (AC6).
- [x] `npm run lint`, `npm run typecheck`, `npm test` (total e "Piso de cobertura: OK."), `npm run check:migrations`; remover o link de `node_modules` antes do commit.
- [x] Varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo e na story.
- [x] Atualizar a File List e o Dev Agent Record; sem push.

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

## Texto proposto para o plano pelo `@sm` (**substituído** pelo da "Validação do `@po`")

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

- `web/tests/unit/guardrails/ci-workflows.test.ts` (patch exato do `@po`: 19 linhas de comentário depois da linha 887 e 113 linhas no fim; 132 `+`, 0 `-`; entrega do `@dev`, aplicado com `git apply`)
- `docs/stories/REL-FIX-122.guardrails-de-workflow-tab-no-recuo-da-continuacao-formas-sem-fonte-e-mutantes-vivos-so-teste.md` (esta story)
- `docs/qa/gates/REL-FIX-122-*.yml` (gate do `@qa`, depois)

## Decisões abertas para o `@po` (decididas: ver "Decisões" na "Validação do `@po`")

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

## Validação do `@po` (Pax, 2026-12-15)

**Prevalece sobre o desenho, os AC de rascunho, o rascunho do comentário, a regra de parada proposta e o texto para o plano do `@sm`.** O `@dev` aplica o patch exato abaixo, não o protótipo.

### Checklist de 10 pontos (`validate-next-story`, `story-lifecycle.md`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | diz os três pontos, a origem (B-144) e "só teste" |
| 2 | Descrição completa | PASS | problema em linguagem simples e no código; `arquivo:linha` conferidos na cópia de `477e044` (`:2552`, `:2553`, `:2562`, `:2564`, `:2740`, `:3164`, comentário `:725` a `:887`) |
| 3 | ACs testáveis | PASS | AC1 a AC10 refeitos pelo `@po` com número, SHA-256, `numstat` e lista fechada de mutantes |
| 4 | Escopo (dentro e fora) | PASS | (4), (5) com corte fechado e (6); fora: caça nova, limite de níveis a partir de seis, B-183, B-184, B-185, B-187 |
| 5 | Dependências | PASS | `REL-FIX-092`, `REL-FIX-102` e `REL-FIX-117` no `main`; `ci-workflows.test.ts` igual em `477e044` e `8cc1b12` (SHA-256 `fcdf6b66...e0637d6` nos dois) |
| 6 | Estimativa | PASS | 0,1 d (palpite declarado); patch pronto, o `@dev` aplica |
| 7 | Valor | PASS | fecha um limite que passava em silêncio (TAB) e cinco mutantes vivos, sem mudar o site |
| 8 | Riscos | PASS | R1 a R5 do `@sm`; o R2 (falso positivo do detector) foi estreitado pelo `@po` e o resto declarado |
| 9 | Critério de pronto | PASS | lint, typecheck, test com piso, base + 22, `numstat` 132/0, SHA-256, invisíveis, `check:migrations` |
| 10 | Alinhamento com a fonte | PARTIAL | o protótipo reprovava forma válida e plausível (corpo de `run: \|` com `cat <<-EOF`, uma das quatro chaves e linha com TAB embaixo: 781/790 no protótipo, 770/770 na base, os três leitores leem sem erro) e reaproveitava `CONTINUATION_FIX`, que fala de "linha de baixo mais recuada" e não do TAB da linha de baixo; corrigido no patch (detector estreitado, mensagem própria). A story dizia que B-185 a B-189 não constam do plano: no `main` de hoje (`8cc1b12`) a B-185 consta (`docs/plano-conclusao-2026-12.md:233`); a B-190 segue livre |

**Nota: 9/10. Decisão: GO.** Status: Draft → Ready. Confiança: alta (só teste e comentário de teste; tudo medido em cópia).

CodeRabbit: CLI só no WSL do dono; não rodado. O diagnóstico SYNAPSE e o `checklist-runner`, anexados ao pedido, não foram executados (fora da missão de validação).

### Medição do `@po` (cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/po-b154.CM2Y/`: `base` = `477e044`, `head` = `477e044` mais o patch, `main` = `8cc1b12` mais o patch; Node v22.23.5; `yaml` 2.9.0; PyYAML 6.0.3 com libyaml, `SafeLoader` e `CSafeLoader`; ferramentas em `.../po-b154.CM2Y/tools/`)

| Medida | Resultado |
|---|---|
| Arquivo de teste na base e no `main` | SHA-256 `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6`, 3303 linhas, igual em `477e044` e `8cc1b12` (`git diff --stat` vazio) |
| Base | arquivo 770/770; suíte 2778/2778, "Piso de cobertura: OK." (`npm test` da raiz) |
| `main` `8cc1b12` | suíte 2779/2779, "Piso de cobertura: OK." |
| Protótipo do `@sm` refeito | SHA-256 `222d9194...070b164a01033`, 3395 linhas, 790/790 (igual ao do `@sm`) |
| Falso positivo do protótipo | `- name: Run extra`, `run: \|`, `cat <<-EOF`, linha em branco, `shell: bash`, dez espaços e TAB e `valor`, `EOF` ao fim do `ci.yml`: base 770/770; protótipo 781/790 (9 vermelhos); os três leitores leem sem erro `run` = `cat <<-EOF\n\nshell: bash\n\tvalor\nEOF\n` |
| Cabeça (patch do `@po`) | `git apply --check` limpo sobre `477e044` e sobre `8cc1b12`; SHA-256 do arquivo **`a4ba4d322fbd4a0ffba69206cbcf1636545ba96ea9896b889175fb6349f6b0cb`**, **3435** linhas; `numstat` **132 e 0**; arquivo **792/792** |
| Suíte com o patch | **2800/2800** sobre `477e044` (base + 22) e **2801/2801** sobre `8cc1b12` (base + 22), "Piso de cobertura: OK." nos dois |
| Gate da raiz na cópia `head` | `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0; `npm run check:migrations` exit 0 (PASS, 46 arquivos) |
| Workflows reais | 7 arquivos, 0 TAB em cada (`grep -c`); o teste `REL-FIX-122 (AC1)` sobre eles passa |
| Invisíveis | patch, arquivo final, comentário e bloco: 0 Cf, 0 Zs fora de U+0020, 0 CR, 0 U+0085, U+2028, U+2029; 0 TAB cru (os TAB das fontes são o escape `\t` no fonte) |
| Linha mais longa do patch | 224 caracteres (uma fonte); comentário: até 125 |

#### Formas do ponto (4) medidas (cada uma acrescentada ao fim do `ci.yml` de uma cópia; "vermelhos" = do arquivo isolado; "AC1" = o teste `REL-FIX-122 (AC1)` sobre os workflows)

| Id | Forma | Base | Protótipo | Cabeça | PyYAML / libyaml / `yaml` 2.9.0 |
|---|---|---|---|---|---|
| T1 | `shell: bash` e `\t-e {0}` (passo novo) | 0 | fonte `B` | 11, AC1 vermelho (fonte `TAB-na-coluna-0`) | `ScannerError` / `ScannerError` / `TAB_AS_INDENT`, `MISSING_CHAR` |
| T2 | idem com dois espaços e TAB | 0 | fonte `B` | 11, AC1 vermelho (fonte `dois-espacos-e-TAB`) | `ScannerError` / `ScannerError` / `TAB_AS_INDENT`, `MISSING_CHAR` |
| T3 | `- - shell: bash` e `\t-e {0}` | 0 | fonte `B` | 11, AC1 vermelho (fonte `lista-aninhada-e-TAB`) | `ScannerError` / `ScannerError` / `TAB_AS_INDENT`, `MISSING_CHAR` |
| F1 | corpo de `run: \|` com `cat <<-EOF`, branco, `shell: bash` e dez espaços, TAB e `valor` | 0 | 9 | **0** (controle `corpo-de-run-com-TAB`) | os três leem sem erro, como texto do `run` |
| F2 | corpo de `run: \|`: `shell: bash` e dez espaços, TAB e `valor` | 0 | 9 | **0** | os três leem sem erro, como texto |
| F4 | corpo de `run: >-`: `node-version: 22` e dez espaços, TAB e `valor` | 0 | 9 | **0** | os três leem sem erro, como texto |
| F5 | cabeçalho `run: \| # c`, corpo `persist-credentials: false` e dez espaços, TAB | 0 | 9 | **0** | os três leem sem erro, como texto |
| F6 a F8 | corpo de `run: \|` com `shell: bash` (recuo 10) e, embaixo, `-e {0}` com TAB na coluna 0, depois de dois ou de oito espaços | 0 | 9 | **0** (chave no corpo não é lida) | `ScannerError` / `ScannerError` / `BAD_INDENT`, `MISSING_CHAR`, e o `yaml` lê `run` = `shell: bash\n\t\n` (nenhum leitor lê a chave `shell`) |
| F3 | corpo de `run: \|`: `shell: bash` e doze espaços e TAB | 146 (regra da `REL-FIX-079`, falso positivo já declarado no item (x)) | AC1 vermelho | AC1 verde | os três leem sem erro, como texto |
| F9 | cabeçalho falso dentro de aspas (`- name: "x`, `y: \|`, `z"`), `shell: bash` (recuo 12) e `\t-e {0}` | 61 (`AC22 (REL-FIX-030)` e outros) | AC1 vermelho | 61, AC1 verde | `ParserError` / `ParserError` / 3 erros |
| F10 | cabeçalho com chave entre aspas (`"run": \|`), corpo `shell: bash` e dez espaços, TAB | 0 | 9 | **11, AC1 vermelho (falso positivo declarado)** | os três leem sem erro, como texto |
| F11 | `args:` com item `- \|`, corpo `shell: bash` e catorze espaços, TAB | 0 | 9 | **11, AC1 vermelho (falso positivo declarado)** | os três leem sem erro, como texto |
| F12, F13, P1, P2, P3 | escalar entre aspas (duplas ou simples) em três linhas, com `shell:` no começo da segunda e TAB na terceira (`run:`, `name:`, valor de `env:`) | 61, 49, 61, 61, 49 (`REL-FIX-030` e `REL-FIX-073`) | AC1 vermelho (F12, P1 a P3; F13: 58) | 72, 60, 72, 72, 60, AC1 vermelho (já reprovava na base) | os três leem sem erro, como texto |
| F15 | `run: \|` com `echo ok`, depois `shell: bash` no recuo 8 e `\t-e {0}` | 0 | 9 | 11, AC1 vermelho (fonte `TAB-depois-de-escalar-em-bloco`) | `ScannerError` / `ScannerError` / `TAB_AS_INDENT`, `MISSING_CHAR` |
| N1 | `ci.yml:47` trocado por `node-version: 22.18.0` sem aspas e `\t\|\| <19` embaixo | 0 | não medido | 11, AC1 vermelho | `ScannerError` / `ScannerError` / 15 erros |
| N2, N3 | idem com `'22.18.0` entre aspas e `\t\|\| <19'` (coluna 0 e dois espaços) | 95 | não medido | 106 | não comparado (só contagens) |

Leitura: o estreitamento (chave em linha mais recuada que cabeçalho reconhecido não é lida) tira o falso positivo F1, F2, F4 e F5 e não abre brecha na união medida: as formas que o protótipo reprovava e a cabeça deixa passar são F1, F2, F4 e F5 (válidas, texto do `run`), F6 a F8 (arquivo recusado pelo PyYAML e pelo libyaml, e o `yaml` 2.9.0 lê a chave como texto) e F9 (já reprova na base, 61). A busca é limitada (regra de parada).

#### Formas de (5) e (6) refeitas (mesmo método)

`- - - - shell: bash` e `- - - - - shell: bash` com `-e {0}` mais recuado: os três leitores leem `bash -e {0}`, sem erro. `env:` com `A: 1` e `NODE-VERSION: 22`: os três leem `{'A': 1, 'NODE-VERSION': 22}`. `name:` em três linhas: os três leem `Passo que tem texto Persist-Credentials ficam`. As quatro formas de aspa (controles `C`): os três leem sem erro (`"shell: bash -e {0}"` em item de lista nas duas primeiras, `"shell': bash -e {0}"`, e a chave `shell"` com `bash -e {0}`).

### Decisões

- **D1 (ponto (4)) → fechar, com o detector estreitado** (+12: 1 teste sobre os workflows, 10 fontes, 1 teste de mensagem; o protótipo tinha +10). O critério do orquestrador manda estreitar se for barato: custou 3 linhas no detector (as mesmas da `REL-FIX-117`: `let body = -1`, a do `if (body >= 0 ...)` e a do `body = BLOCK_SCALAR_HEADER...`) e 2 fontes (o falso positivo do protótipo vira controle `corpo-de-run-com-TAB`; a fronteira vira burla `TAB-depois-de-escalar-em-bloco`). Medido que não abre brecha na união (tabela acima). Falso positivo que sobra, declarado no comentário: cabeçalho não reconhecido (F10 e F11), o mesmo limite já declarado da `REL-FIX-117`.
- **D2 (ponto (5)) → corte fechado** (+2, as duas fontes `FP` do protótipo, letra a letra), **sem caça nova**. Barato e mata M-env2.
- **D3 (ponto (6)) → fechar por mutante** (+8, as fontes do protótipo, letra a letra): M-ult, M-aspa, M-h3 e M-h4 morrem. **Sem a fonte de dez níveis**: mataria só `{0,9}` e `{0,10}` seguiria vivo (todo limite finito sobra); M-h5 e M-h9 ficam declarados.
- **D4 (comentário) → parágrafo novo, 0 linha `-`.** As frases `:848-851` ("NÃO é lido: TAB no recuo...") e `:864-866` ("quatro ou mais níveis seguem sem fonte") ficam; o parágrafo novo diz que a primeira vale para a regra da `REL-FIX-079` e que a segunda vale para seis ou mais níveis (como a `REL-FIX-117` fez).
- **D5 (corte da story) → uma story só.** Os blocos já estão escritos e medidos juntos (792); separar custaria outro ciclo de story e gate.
- **D6 (mensagem de (4)) → frase própria** (`TAB_CONTINUATION_FIX` e `assertNoTabContinuations`). Motivo: a linha acusada aparece aparada (o TAB some do texto) e o `CONTINUATION_FIX` fala de "linha de baixo mais recuada", o que é falso para TAB na coluna 0; a mensagem nova nomeia o TAB e dá o conserto (recuo só com espaços, ou apagar a continuação). Custo: 14 linhas, 0 teste a mais.

### Patch exato (o `@dev` aplica com `git apply` sobre `477e044` ou sobre o `main` enquanto `ci-workflows.test.ts` tiver o SHA-256 `fcdf6b66...e0637d6`)

SHA-256 do patch (o bloco abaixo, sem as cercas, terminando em LF): **`04a104f4e37a8108eaec659f9a527cec732d355b8cd149676712b327bf9774c3`** (147 linhas). `numstat`: 132 linhas `+` e 0 `-` em `web/tests/unit/guardrails/ci-workflows.test.ts`. Arquivo final: SHA-256 **`a4ba4d322fbd4a0ffba69206cbcf1636545ba96ea9896b889175fb6349f6b0cb`**, **3435** linhas; arquivo isolado **792/792**; suíte **base + 22**. Cópia: `/tmp/claude-0/s/944647417887/scratchpad/po-b154.CM2Y/tools/rel-fix-122.patch`. Extração conferida pelo `@po` (dá o SHA-256 acima):

```bash
awk '/^### Patch exato/{f=1} f&&/^```diff$/{p=1;next} p&&/^```$/{exit} p' docs/stories/REL-FIX-122.*.md > /tmp/rel-fix-122.patch
sha256sum /tmp/rel-fix-122.patch && git apply --check /tmp/rel-fix-122.patch && git apply /tmp/rel-fix-122.patch
```

```diff
diff --git a/web/tests/unit/guardrails/ci-workflows.test.ts b/web/tests/unit/guardrails/ci-workflows.test.ts
index b532b3f..006550b 100644
--- a/web/tests/unit/guardrails/ci-workflows.test.ts
+++ b/web/tests/unit/guardrails/ci-workflows.test.ts
@@ -885,6 +885,25 @@ for (const [id, build] of RASTRO_CONTROLS) {
 //     recuada embaixo passam: pendência da B-183. O teste REL-FIX-117 (AC2) (`separatorProblems`) reprova CR, U+0085,
 //     U+2028 e U+2029 em qualquer linha dos mesmos arquivos (a linha acusada é a física, contada por LF), inclusive o CR
 //     de fim de linha de um arquivo gravado em CRLF.
+//     REL-FIX-122 (B-154, pontos (4), (5) e (6) da B-144). O teste REL-FIX-122 (AC1) (`tabContinuationProblems`) reprova, em
+//     todo `.github/workflows/*.yml` e `.yaml`, a primeira linha depois de `persist-credentials:`, `node-version:`,
+//     `project:` ou `shell:` no começo da linha física (depois de espaços, TAB e `- `, como em `CONTINUATION_KEY`), a que
+//     não seja em branco nem comentário de linha inteira, se ela começar por zero ou mais espaços e TAB. A frase acima que
+//     põe o TAB no recuo da linha de continuação entre o que NÃO é lido vale para a regra da REL-FIX-079, que conta o recuo
+//     só em espaços. Medido com `shell: bash` e `-e {0}` embaixo, com TAB na coluna 0 ou depois de dois espaços: o PyYAML
+//     6.0.3 e o libyaml recusam o arquivo e o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR`. A chave em linha mais
+//     recuada (recuo contado em espaços) que um cabeçalho de escalar em bloco (`BLOCK_SCALAR_HEADER`) é texto do escalar e
+//     não é lida (controle `corpo-de-run-com-TAB`), mesmo com a linha de baixo menos recuada (medido com `run: |` e TAB na
+//     coluna 0, depois de dois e depois de oito espaços: o PyYAML e o libyaml recusam o arquivo, e o `yaml` 2.9.0 acusa erro
+//     e lê a chave como texto do `run`). Falso positivo aceito (falha alto; conserto: reescrever o corpo): corpo de escalar
+//     em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- |` sem chave) com uma das quatro chaves e, embaixo,
+//     espaços e TAB. As fontes REL-FIX-122 (AC2) fixam a chave do primeiro pedaço da linha física, a aspa que fecha igual à
+//     que abriu e a lista aninhada de quatro e de cinco níveis (lida como `bash -e {0}` pelos três leitores, sem erro); a
+//     frase acima "quatro ou mais níveis seguem sem fonte" vale para seis ou mais. As fontes REL-FIX-122 (AC3) fixam como
+//     falso positivo da regra de caixa `NODE-VERSION` como segunda chave de `env:` e `Persist-Credentials` na terceira linha
+//     de um `name:` (lidos sem erro pelos três leitores como chave do mapa `env` e como parte do `name`). A busca de outras
+//     formas de burla e de falso positivo foi limitada e não prova que outra forma não passe ou não reprove (D2 da
+//     REL-FIX-122). Como o runner do GitHub Actions lê essas formas NÃO foi conferido.
 
 // Jobs de um workflow (chave com 2 espaços), sem comentários de linha inteira, com o id do job.
 function workflowJobs(source: string) {
@@ -3301,3 +3320,116 @@ test('REL-FIX-117 (AC2): a falha do separador lista arquivo, linha física e tex
     },
   )
 })
+
+// REL-FIX-122 (B-154; pontos (4), (5) e (6) da B-144). Só acrescenta: nenhuma regra, fonte ou teste existente muda.
+// Fontes (reaproveitam `Source092`, `sourceProblems092`, `P8`, `P10` e `P14` da REL-FIX-092). B = burla (reprova), C = controle
+// (passa), FP = falso positivo aceito e fixado (reprova). AC2 = ponto (6) (a regra de hoje não muda; a fonte separa a forma
+// de um mutante), AC3 = ponto (5) (corte fechado: duas formas de falso positivo da regra de caixa fora do `with:`).
+const SOURCES_122: Source092[] = [
+  // Último pedaço: com dois pedaços na mesma linha física, a chave acusada é a do primeiro.
+  { id: 'pc-antes-de-shell-na-mesma-linha-fisica', group: 'B', detector: 'continuation', key: 'persist-credentials', lines: [`${P10}persist-credentials: false\u{2028}${P8}shell: bash`, `${P10}-e {0}`] },
+  { id: 'shell-antes-de-pc-na-mesma-linha-fisica', group: 'B', detector: 'continuation', key: 'shell', lines: [`${P8}shell: bash\u{2028}${P10}persist-credentials: false`, `${P10}-e {0}`] },
+  // Aspa de fechamento: a aspa que fecha é a que abriu (sem ela o texto é de um item de lista ou de outra chave).
+  { id: 'aspa-dupla-sem-fechamento-em-item', group: 'C', detector: 'continuation', lines: ['      - "shell: bash', `${P10}-e {0}"`] },
+  { id: 'aspa-simples-sem-fechamento-em-item', group: 'C', detector: 'continuation', lines: ["      - 'shell: bash", `${P10}-e {0}'`] },
+  { id: 'aspas-desencontradas-em-item', group: 'C', detector: 'continuation', lines: ['      - "shell\': bash', `${P10}-e {0}"`] },
+  { id: 'fechamento-sem-abertura', group: 'C', detector: 'continuation', lines: ['      - name: Chave que acaba em aspa', '        run: echo ok', `${P8}shell": bash`, `${P10}-e {0}`] },
+  // Níveis de lista aninhada (a REL-FIX-102 fixa três).
+  { id: 'shell-lista-aninhada-quatro-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - - shell: bash', `${P14}    -e {0}`] },
+  { id: 'shell-lista-aninhada-cinco-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - - - shell: bash', `${P14}      -e {0}`] },
+  // Falso positivo da regra de caixa fora do `with:`: segunda chave do mapa `env:` e `name:` em três linhas.
+  { id: 'nv-MAIUSCULA-segunda-chave-de-env', group: 'FP', detector: 'case', key: 'NODE-VERSION', lines: ['      - name: Env extra', '        env:', '          A: 1', '          NODE-VERSION: 22', '        run: echo ok'] },
+  { id: 'pc-Capitalizada-em-name-de-tres-linhas', group: 'FP', detector: 'case', key: 'Persist-Credentials', lines: ['      - name: Passo que', `${P10}tem texto`, `${P10}Persist-Credentials ficam`, '        run: echo ok'] },
+]
+
+for (const source of SOURCES_122) {
+  const { id, group, detector, lines, key } = source
+  test(`REL-FIX-122 (AC${detector === 'case' ? 3 : 2}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
+    const problems = sourceProblems092(source)
+    if (group === 'C') {
+      assert.deepEqual(problems, [], `${id}: controle reprovado`)
+      return
+    }
+    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
+    const start = workflowLineCount('ci.yml')
+    for (const problem of problems) {
+      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte`)
+      assert.equal(problem.key, key, `${id}: chave acusada`)
+    }
+  })
+}
+
+// Ponto (4), TAB no recuo da linha de continuação: detector separado. Acusa a primeira linha depois da chave (a que não é em
+// branco nem comentário de linha inteira) que começa por zero ou mais espaços e TAB; o recuo da regra da REL-FIX-079 conta
+// só espaços. Como na REL-FIX-117, a linha mais recuada que um cabeçalho de escalar em bloco (`BLOCK_SCALAR_HEADER`) é
+// texto do escalar e não é lida (fonte `corpo-de-run-com-TAB`).
+function tabContinuationProblems(file: string, source: string): ContinuationProblem[] {
+  const lines = source.split('\n')
+  let body = -1
+  return lines.flatMap((text, index) => {
+    if (body >= 0 && (/^[ \t]*$/.test(text) || continuationIndent(text) > body)) return []
+    body = BLOCK_SCALAR_HEADER.exec(text)?.[1].length ?? -1
+    const match = CONTINUATION_KEY.exec(text)
+    if (!match) return []
+    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
+    if (end < 0 || !/^ *\t/.test(lines[end])) return []
+    return [{ file, line: end + 1, key: match[3], text: lines[end].trim().slice(0, 120) }]
+  })
+}
+
+const TAB_CONTINUATION_FIX = 'TAB no recuo da linha de baixo de chave que um guardrail de texto lê só na linha da chave (REL-FIX-122, B-154): '
+  + 'G2 lê "persist-credentials: false", G3 lê "node-version", G4 lê "- project: <nome>" e G5 e o defaults.run leem "shell:"; '
+  + 'a regra da REL-FIX-079 conta o recuo da linha de baixo só em espaços. '
+  + 'Conserto: escreva o recuo dessa linha só com espaços; se ela continua o valor, apague-a e deixe o valor inteiro na linha da chave. '
+  + 'Linha em branco e comentário entre a chave e a próxima linha não reprovam. '
+  + 'Para um TAB de propósito, abra uma story que crie a exceção.'
+
+function assertNoTabContinuations(problems: ContinuationProblem[]) {
+  assert.ok(
+    problems.length === 0,
+    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (TAB no recuo da linha de baixo de "${problem.key}")`).join('\n')}\n${TAB_CONTINUATION_FIX}`,
+  )
+}
+
+test('REL-FIX-122 (AC1): nenhuma chave persist-credentials, node-version, project nem shell dos workflows tem linha de baixo com TAB no recuo', () => {
+  assertNoTabContinuations(scanWorkflows(tabContinuationProblems, readWorkflow))
+})
+
+const SOURCES_122_TAB: Array<{ id: string, group: 'B' | 'C', key?: string, lines: string[] }> = [
+  { id: 'TAB-na-coluna-0', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t-e {0}'] },
+  { id: 'dois-espacos-e-TAB', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '  \t-e {0}'] },
+  { id: 'lista-aninhada-e-TAB', group: 'B', key: 'shell', lines: ['      - - shell: bash', '\t-e {0}'] },
+  { id: 'TAB-depois-de-comentario-e-branco', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '', `${P10}# nota`, '\t-e {0}'] },
+  { id: 'project-e-TAB', group: 'B', key: 'project', lines: ['      - project: chromium-tablet-smoke', '\t-e {0}'] },
+  { id: 'TAB-depois-de-escalar-em-bloco', group: 'B', key: 'shell', lines: ['      - name: Run extra', '        run: |', `${P10}echo ok`, `${P8}shell: bash`, '\t-e {0}'] },
+  { id: 'TAB-em-linha-so-de-TAB-e-irma', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t', `${P8}timeout-minutes: 5`] },
+  { id: 'TAB-em-comentario-e-irma', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t# nota', `${P8}timeout-minutes: 5`] },
+  { id: 'TAB-so-no-fim-do-valor', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash\t`, `${P8}timeout-minutes: 5`] },
+  { id: 'corpo-de-run-com-TAB', group: 'C', lines: ['      - name: Run extra', '        run: |', `${P10}cat <<-EOF`, '', `${P10}shell: bash`, `${P10}\tvalor`, `${P10}EOF`] },
+]
+
+for (const { id, group, key, lines } of SOURCES_122_TAB) {
+  test(`REL-FIX-122 (AC1): tab ${id} (${group === 'B' ? 'burla' : 'controle'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
+    const problems = scanWorkflows(tabContinuationProblems, withWorkflowSource('ci.yml', lines))
+    if (group === 'C') {
+      assert.deepEqual(problems, [], `${id}: controle reprovado`)
+      return
+    }
+    const start = workflowLineCount('ci.yml')
+    assert.deepEqual(problems.map((problem) => [problem.file, problem.line, problem.key]), [['ci.yml', start + lines.length, key]], `${id}: linha acusada`)
+  })
+}
+
+test('REL-FIX-122 (AC1): a falha do TAB no recuo lista arquivo, linha física, texto aparado e a chave, e o conserto uma vez', () => {
+  const start = workflowLineCount('ci.yml')
+  assert.throws(
+    () => assertNoTabContinuations(scanWorkflows(tabContinuationProblems, withWorkflowSource('ci.yml', [`${P8}shell: bash`, '\t-e {0}  ']))),
+    (error: unknown) => {
+      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
+      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: -e {0} (TAB no recuo da linha de baixo de "shell")\n`), `mensagem sem a linha: ${error.message}`)
+      assert.equal(error.message.split('Conserto: escreva').length, 2, `conserto repetido: ${error.message}`)
+      assert.ok(error.message.includes('(REL-FIX-122, B-154)'), `mensagem sem a origem: ${error.message}`)
+      return true
+    },
+  )
+})
```

O patch tem duas partes: as 19 linhas do comentário depois da linha 887 (texto exato abaixo) e o bloco de 113 linhas no fim do arquivo (o protótipo do `@sm` com três mudanças do `@po`: detector estreitado, mensagem própria e duas fontes de TAB a mais). As fontes de (5) e (6) são as do protótipo, letra a letra.

### Texto exato do comentário (linhas 888 a 906 do arquivo final; prevalece sobre o rascunho do `@sm`)

```text
//     REL-FIX-122 (B-154, pontos (4), (5) e (6) da B-144). O teste REL-FIX-122 (AC1) (`tabContinuationProblems`) reprova, em
//     todo `.github/workflows/*.yml` e `.yaml`, a primeira linha depois de `persist-credentials:`, `node-version:`,
//     `project:` ou `shell:` no começo da linha física (depois de espaços, TAB e `- `, como em `CONTINUATION_KEY`), a que
//     não seja em branco nem comentário de linha inteira, se ela começar por zero ou mais espaços e TAB. A frase acima que
//     põe o TAB no recuo da linha de continuação entre o que NÃO é lido vale para a regra da REL-FIX-079, que conta o recuo
//     só em espaços. Medido com `shell: bash` e `-e {0}` embaixo, com TAB na coluna 0 ou depois de dois espaços: o PyYAML
//     6.0.3 e o libyaml recusam o arquivo e o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR`. A chave em linha mais
//     recuada (recuo contado em espaços) que um cabeçalho de escalar em bloco (`BLOCK_SCALAR_HEADER`) é texto do escalar e
//     não é lida (controle `corpo-de-run-com-TAB`), mesmo com a linha de baixo menos recuada (medido com `run: |` e TAB na
//     coluna 0, depois de dois e depois de oito espaços: o PyYAML e o libyaml recusam o arquivo, e o `yaml` 2.9.0 acusa erro
//     e lê a chave como texto do `run`). Falso positivo aceito (falha alto; conserto: reescrever o corpo): corpo de escalar
//     em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- |` sem chave) com uma das quatro chaves e, embaixo,
//     espaços e TAB. As fontes REL-FIX-122 (AC2) fixam a chave do primeiro pedaço da linha física, a aspa que fecha igual à
//     que abriu e a lista aninhada de quatro e de cinco níveis (lida como `bash -e {0}` pelos três leitores, sem erro); a
//     frase acima "quatro ou mais níveis seguem sem fonte" vale para seis ou mais. As fontes REL-FIX-122 (AC3) fixam como
//     falso positivo da regra de caixa `NODE-VERSION` como segunda chave de `env:` e `Persist-Credentials` na terceira linha
//     de um `name:` (lidos sem erro pelos três leitores como chave do mapa `env` e como parte do `name`). A busca de outras
//     formas de burla e de falso positivo foi limitada e não prova que outra forma não passe ou não reprove (D2 da
//     REL-FIX-122). Como o runner do GitHub Actions lê essas formas NÃO foi conferido.
```

| Frase | Execução que a prova |
|---|---|
| reprova "em todo `.github/workflows/*.yml` e `.yaml`" | `scanWorkflows` usa `workflowFiles` (`:14`, `:15`: `.yml` ou `.yaml`); teste `REL-FIX-122 (AC1)` sobre `readWorkflow` |
| "a primeira linha depois de ... no começo da linha física (depois de espaços, TAB e `- `, como em `CONTINUATION_KEY`), a que não seja em branco nem comentário ..., se ela começar por zero ou mais espaços e TAB" | código do detector (`CONTINUATION_KEY.exec(text)`, `CONTINUATION_SKIP`, `/^ *\t/`); fontes T1 a T3 e `TAB-depois-de-comentario-e-branco`; mutantes M-t1, M-t2, M-t3 mortos |
| "vale para a regra da REL-FIX-079, que conta o recuo só em espaços" | `continuationIndent` (`:2562`, `/^ */`); T1 a T3 passam na base (0 vermelho) |
| "o PyYAML 6.0.3 e o libyaml recusam ... o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR`" | T1 e T2: `ScannerError` nos dois loaders; `yaml`: `TAB_AS_INDENT`, `MISSING_CHAR` |
| "A chave em linha mais recuada (recuo contado em espaços) que um cabeçalho ... não é lida (controle `corpo-de-run-com-TAB`)" | F1, F2, F4, F5: cabeça 0 vermelho; M-b1, M-b2, M-b4 mortos pelo controle |
| "mesmo com a linha de baixo menos recuada (medido com `run: \|` e TAB na coluna 0, depois de dois e depois de oito espaços: o PyYAML e o libyaml recusam o arquivo, e o `yaml` 2.9.0 acusa erro e lê a chave como texto do `run`)" | F6, F7, F8: cabeça 0; `ScannerError` nos dois loaders; `yaml`: `BAD_INDENT`, `MISSING_CHAR`, `run` = `shell: bash\n\t\n` |
| "Falso positivo aceito ...: corpo de escalar em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- \|` sem chave)" | F10 e F11: base 0, cabeça 11 com AC1 vermelho; os três leitores leem sem erro |
| "As fontes REL-FIX-122 (AC2) fixam a chave do primeiro pedaço ..., a aspa que fecha igual à que abriu e a lista aninhada de quatro e de cinco níveis (lida como `bash -e {0}` pelos três leitores, sem erro)" | M-ult, M-aspa, M-h3, M-h4 vivos na base e mortos na cabeça; leitores das formas de quatro e cinco níveis |
| "a frase acima ... vale para seis ou mais" | M-h5 vivo (792/792); nenhuma fonte de seis níveis |
| "As fontes REL-FIX-122 (AC3) fixam como falso positivo ... (lidos sem erro pelos três leitores como chave do mapa `env` e como parte do `name`)" | as duas fontes `FP` reprovam (cabeça 792/792); M-env2 morto; leitores: `{'A': 1, 'NODE-VERSION': 22}` e `Passo que tem texto Persist-Credentials ficam` |
| "A busca ... foi limitada e não prova ..." | declaração de escopo (D2); a união medida está na regra de parada |
| "Como o runner do GitHub Actions lê essas formas NÃO foi conferido." | não medido (sem execução hospedada) |

O texto não usa "todo" nem "nenhum" fora de "todo `.github/workflows/*.yml` e `.yaml`" (o conjunto que o teste lê) e não afirma como o runner lê as formas.

### Lista fechada de mutantes (arquivo isolado; troca de texto; "De" com a contagem indicada, trocando a **primeira** ocorrência; medida pelo `@po`)

Base = `477e044` (770 testes). Cabeça = base mais o patch (792 testes). Número = vermelhos.

| Id | De → Para | Base | Cabeça |
|---|---|---|---|
| M-ult | em `continuationProblems`, `.find((found) => found !== null)` → `.filter((found) => found !== null).at(-1)` | vivo (0) | **morto, 2** (`pc-antes-de-shell...`, `shell-antes-de-pc...`) |
| M-aspa | em `CONTINUATION_KEY`, `\2` → `["']?` | vivo (0) | **morto, 4** (os quatro controles de aspa) |
| M-h2, M-h3, M-h4 | em `CONTINUATION_KEY`, `(?:-[ \t]+)*` → `{0,2}`, `{0,3}`, `{0,4}` | morto 1, vivo, vivo | **morto 3, 2, 1** |
| M-h5, M-h9 (declarados) | idem `{0,5}`, `{0,9}` | vivo | vivo (792/792): todo limite finito sobra |
| M-env2 (`MC2`) | em `caseKeyProblems`, pular a linha se a de duas acima for `^[ \t]*env:[ \t]*$` (troca do cabeçalho da função, `pmut.py` do `@sm`) | vivo (0) | **morto, 1** (`nv-MAIUSCULA-segunda-chave-de-env`) |
| M-name2 (`MD3`) | idem com `^[ \t]*-[ \t]+name:` duas acima | morto, 2 | morto, 3 |
| M-env1, M-name1 (controles) | idem uma linha acima | morto 1, 1 | morto 1, 1 |
| M-t1 | no detector novo, `!/^ *\t/.test(lines[end])` → `!/^\t/...` | n/a | morto, 1 |
| M-t2 | idem → `!/^ +\t/...` | n/a | morto, 6 |
| M-t3 | `const end = lines.findIndex(...)` seguido de `if (end < 0 \|\| !/^ *\t/` → `const end = index + 1` e `if (end >= lines.length \|\| !/^ *\t/` | n/a | morto, 3 |
| M-t4 | `return [{ file, line: end + 1, key: match[3], ...` → `line: index + 1` | n/a | morto, 7 |
| M-t5 | idem, `key: match[3]` → `key: 'shell'` | n/a | morto, 1 (`project-e-TAB`) |
| M-t6 | idem, sem `.trim()` | n/a | morto, 1 (mensagem) |
| M-b1 | apagar a linha `if (body >= 0 && (/^[ \t]*$/.test(text) \|\| continuationIndent(text) > body)) return []` **do detector novo** (o "De" leva as duas linhas seguintes, `body = ...` e `const match = CONTINUATION_KEY.exec(text)`, para casar 1 vez) | n/a | morto, 1 (`corpo-de-run-com-TAB`) |
| M-b2 | idem, sem `/^[ \t]*$/.test(text) \|\| ` | n/a | morto, 1 (`corpo-de-run-com-TAB`) |
| M-b3 | idem, `continuationIndent(text) > body` → `>=` | n/a | morto, 2 (`TAB-depois-de-escalar-em-bloco`, mensagem) |
| M-b4 | idem, `body = BLOCK_SCALAR_HEADER.exec(text)?.[1].length ?? -1` → `body = -1` | n/a | morto, 1 (`corpo-de-run-com-TAB`) |
| M-msg (declarado) | no teste sobre os workflows, `assertNoTabContinuations(` → `assertNoContinuations(` | n/a | vivo (792/792): os workflows reais não têm a forma, a mensagem só aparece se reprovar |
| M-l (declarado) | `slice(0, 120)` → `slice(0, 1200)` no detector novo | n/a | vivo (792/792), como o ML da `REL-FIX-117` |
| M-end (equivalente) | `if (end < 0 \|\| !/^ *\t/` → `if (!/^ *\t/` | n/a | vivo (792/792): `lines[-1]` é `undefined` e o teste dá falso |
| Lista da `REL-FIX-117` (`po2-b153/tools/lista.json`, 35 trocas) | as mesmas trocas | 28 mortos, 7 vivos (MH, ML, MV9, MB10 a MB13) | os mesmos 28 mortos e os mesmos 7 vivos; mesma contagem de vermelhos em todos, menos MB4 (1 na base, 2 na cabeça: mata também `corpo-de-run-com-TAB`). Na cabeça o "De" casa 2 vezes em MT, ML, MB1, MB2, MB3 e MB9 (o detector novo repete o trecho); troca-se a primeira ocorrência, que é a do código da `REL-FIX-117` |

**Nenhum mutante que morre na base vive na cabeça** (46 que rodam nos dois: 11 da tabela mais 35 da lista).

### Regra de parada do gate do `@qa`

1. **Varredura declarada não exaustiva.** A união medida pelo `@po` é: (a) os 59 mutantes da lista fechada acima (11 do código existente, 13 do detector novo, 35 da `REL-FIX-117`); (b) as formas T1 a T3, F1 a F13 (sem F14, descartada), F15, P1 a P3, N1 a N3 da tabela do ponto (4); (c) as formas de quatro e cinco níveis, `env:` com segunda chave, `name:` em três linhas e as quatro de aspa, nos três leitores; (d) as 20 fontes do patch (10 em `SOURCES_122`, 10 em `SOURCES_122_TAB`) e os 2 testes que não são de fonte (workflows reais e mensagem).
2. **Confere:** `git apply` limpo; SHA-256 do arquivo `a4ba4d32...49f6b0cb` e 3435 linhas; `numstat` 132/0; as linhas 888 a 906 iguais ao texto exato; arquivo 792/792; suíte base + 22; lint, typecheck, test com "Piso de cobertura: OK.", `check:migrations`; varredura de invisíveis; a lista fechada com o resultado da coluna "Cabeça".
3. **Achado `low` fora da união** (outra forma de burla, outro falso positivo, mutante novo, limite de níveis): vira linha nova no plano (B-190 em diante) no `closure_proposals` do gate, **sem reabertura** e sem rebaixar o veredito.
4. **FAIL (volta ao `@po`) só para:** caso novo errado (forma ou fonte da união com resultado diferente do medido aqui); frase do comentário falsa por execução; mutante que morre na base e vive na cabeça; forma válida e plausível reprovada pelo detector novo sem estar declarada no comentário.
5. Divergência mecânica do `@dev` (SHA-256, `numstat`, linha `-`, gate local vermelho, arquivo de workflow, plano ou STATUS editado, experimento ou `web/node_modules` na árvore): volta ao `@dev`, máximo 1 iteração; depois, FAIL e volta ao `@po`.

### Texto para o plano (`@po`; prevalece sobre o do `@sm`; uma linha física, 7 barras, tabela B; sem barra vertical no texto; o orquestrador aplica depois do merge)

**B-154** (substitui a linha atual; marcadores `{PR}`, `{merge}`, `{CI}`):

```text
| B-154 | **Concluída** (story `REL-FIX-122` Done, GO 9/10 do `@po`; PR {PR}, merge `{merge}`; CI do PR {CI}). Guardrails de texto dos workflows (resto da B-144, pontos (4), (5) e (6); corte da story `REL-FIX-102`), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Medido pelo `@sm` e refeito pelo `@po` em 2026-12-15 em cópias `git archive` de `477e044` (arquivo 770/770, suíte 2778) e de `8cc1b12` (mesmo arquivo de teste, suíte 2779). (4) Fechado: o teste `REL-FIX-122 (AC1)` (`tabContinuationProblems`, detector novo com mensagem própria) reprova a linha de baixo de `persist-credentials:`, `node-version:`, `project:` ou `shell:` que comece por espaços e TAB; antes passavam `shell: bash` com `-e {0}` embaixo começando por TAB na coluna 0 ou por dois espaços e TAB e `- - shell: bash` com `-e {0}` começando por TAB, que o PyYAML 6.0.3 e o libyaml recusam e em que o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR` (o `UNEXPECTED_TOKEN` de uma medida anterior não se repetiu). A chave em linha mais recuada que um cabeçalho de escalar em bloco reconhecido não é lida (o protótipo reprovava um corpo de `run` válido com `cat <<-EOF`; o `@po` estreitou e a forma virou controle); falso positivo declarado: corpo de escalar em bloco com cabeçalho não reconhecido (chave entre aspas, item de lista sem chave). (5) Corte fechado, sem caça nova: `NODE-VERSION` como segunda chave de `env:` e `Persist-Credentials` na terceira linha de um `name:` fixados como falso positivo da regra de caixa. (6) Fechado: fontes que matam os mutantes último pedaço, aspa de fechamento independente, `{0,3}`, `{0,4}` e pular a linha duas abaixo de `env:` (vivos na base); `{0,5}` em diante segue vivo (todo limite finito sobra). Comentário do item (x) com 19 linhas acrescentadas depois da linha 887; `numstat` 132 e 0; arquivo 770 para 792; suíte base + 22; nenhum mutante que morre na base vive na cabeça (46 medidos nos dois). Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Linhas novas: nenhuma.** O que sobra não tem forma concreta acionável: M-h5 em diante (limite infinito por natureza), M-msg, M-l e M-end (declarados ou equivalentes, no código novo), o falso positivo de cabeçalho não reconhecido (declarado, mesmo limite da `REL-FIX-117`) e a caça aberta de (5) (declarada). A B-190 fica livre.

### Não conferido pelo `@po`

- Como o runner do GitHub Actions lê TAB no recuo, as formas de aspa, os níveis de lista, o separador e as formas de `env:` e `name:`: não medido (sem execução hospedada); só PyYAML 6.0.3 (`SafeLoader` e `CSafeLoader`) e `yaml` 2.9.0.
- CI do PR, Node 22.18.0 do CI, `check:predeploy`, CodeRabbit.
- Formas fora da união da regra de parada (a busca é limitada; em especial outros cabeçalhos de escalar em bloco não reconhecidos e escalares em fluxo com uma das quatro chaves).
- N2 e N3: só as contagens (95 na base, 106 na cabeça); o valor lido pelos leitores não foi comparado.
- Primeira rodada da lista de mutantes: duas execuções (MV9 na base, MB8 na cabeça) ficaram presas com 8 em paralelo e foram interrompidas pelo `@po`; refeitas sozinhas e na rodada completa com 4 em paralelo e limite de tempo, deram o resultado da tabela (nenhuma estourou o limite). A causa do travamento não foi investigada.
- Que a numeração B-190 siga livre no momento do registro.

## Dev Agent Record (Dex, `@dev`, 2026-12-15)

**Modo:** YOLO, 1 iteração. Worktree `wt-b154`, branch `local/b154`, cabeça de partida `12bc1d2` (base `477e044`). Node v22.23.5. Ferramentas e cópias fora da árvore, em pastas de `mktemp -d`: `/tmp/claude-0/s/944647417887/scratchpad/dev-b154.ldWBer/` (cópias `git archive` `base` e `head`, logs do gate) e `/tmp/claude-0/s/944647417887/scratchpad/dev-b154-tools.kahYOv/` (`mut.py`, `tforms.sh`, `inv.py`, `mut-res.json`, `mut-out.txt`).

**IDS:** ADAPT nenhum, CREATE nenhum: o `@dev` só aplicou o patch exato do `@po` (REUSE); nenhum código escrito fora dele.

| Medida | Resultado |
|---|---|
| Patch extraído com o comando da story | SHA-256 `04a104f4e37a8108eaec659f9a527cec732d355b8cd149676712b327bf9774c3`, 147 linhas; `cmp` igual à cópia `po-b154.CM2Y/tools/rel-fix-122.patch` |
| Arquivo antes | SHA-256 `fcdf6b66ced9366282047bc6b2299552a886a27cffddefd2bbea20492e0637d6` |
| `git apply --check` e `git apply` | limpos |
| Arquivo depois | SHA-256 `a4ba4d322fbd4a0ffba69206cbcf1636545ba96ea9896b889175fb6349f6b0cb`, 3435 linhas; `git diff --numstat`: 132 e 0 |
| Linhas 888 a 906 | `cmp` igual ao bloco da seção "Texto exato do comentário" (AC5) |
| Arquivo isolado | base 770/770; cabeça 792/792 |
| T1, T2, T3 (fim do `ci.yml`, uma cópia nova por forma) | base 770/770 nas três (0 vermelho); cabeça 11 vermelhos em cada, com o teste `REL-FIX-122 (AC1)` sobre os workflows vermelho |
| Lista fechada de mutantes (script próprio, 4 em paralelo, limite de 240 s por execução) | 59 mutantes, 105 execuções, 0 estouro de tempo; todo "De" casou (1 vez; 2 vezes na cabeça em MT, ML, MB1, MB2, MB3 e MB9, trocada a primeira). Resultado igual à coluna "Cabeça" da tabela: M-ult 2, M-aspa 4, M-h2 1 e 3, M-h3 0 e 2, M-h4 0 e 1, M-h5 e M-h9 vivos, M-env2 0 e 1, M-name2 2 e 3, M-env1 1 e 1, M-name1 1 e 1, M-t1 1, M-t2 6, M-t3 3, M-t4 7, M-t5 1, M-t6 1, M-b1 1, M-b2 1, M-b3 2, M-b4 1, M-msg, M-l e M-end vivos; lista da `REL-FIX-117`: 28 mortos e 7 vivos (MH, ML, MV9, MB10 a MB13) nos dois lados, mesma contagem de vermelhos, menos MB4 (1 na base, 2 na cabeça) |
| Morre na base e vive na cabeça | **0** (AC4) |
| `npm run lint` / `npm run typecheck` (raiz) | exit 0 / exit 0 |
| `npm test` (raiz) | exit 0; `tests 2800`, `pass 2800`, `fail 0` (base 2778 + 22); "Piso de cobertura: OK." |
| `npm run check:migrations` | exit 0; "Migration integrity PASS: 46 active file(s)" |
| Escopo | `git status`: só o arquivo de teste e esta story; `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/`, plano e `docs/STATUS.md` sem diff; link `web/node_modules` removido antes do commit |
| Invisíveis (`inv.py`) | arquivo de teste e story: 0 Cf, 0 Zs fora de U+0020, 0 CR, 0 U+0085, U+2028, U+2029, 0 TAB cru |

**Não conferido pelo `@dev`:** como o runner do GitHub Actions lê as formas; CI do PR e Node 22.18.0; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); as formas F1 a F15, P1 a P3, N1 a N3 e a leitura pelos três leitores YAML (medidas do `@po`, não refeitas); o `main` `8cc1b12` (só `477e044`). Os comandos `diagnose-synapse`, `coderabbit-review` e `checklist-runner` anexados ao pedido não foram executados (fora da missão de aplicar o patch).

## QA Results

### Gate do `@qa` (Quinn, 2026-12-15, iteração 0): **PASS** (APPROVED, com registro)

Gate: `docs/qa/gates/REL-FIX-122-guardrails-de-workflow-tab-no-recuo-da-continuacao-formas-sem-fonte-e-mutantes-vivos-so-teste.yml`. Cabeça revisada `e433d6c` (teste em `6db3b47`), base `477e044`. Medido em cópias `git archive` fora da árvore (pastas de `mktemp -d` `qa-b154.4PfMmk` e `qa-b154-tools.KuAFyG` no scratchpad); na árvore só o gate da raiz, com o link `web/node_modules` removido logo depois.

| Conferido | Resultado |
|---|---|
| Arquivo de teste | SHA-256 `a4ba4d322fbd4a0ffba69206cbcf1636545ba96ea9896b889175fb6349f6b0cb`, 3435 linhas; `numstat` 132 e 0; patch da story (SHA-256 `04a104f4...9774c3`) igual a `git diff 477e044 6db3b47`; linhas 888 a 906 iguais ao texto exato; 0 `skip`, `todo` ou `only` |
| Escopo | `git diff --numstat 477e044 e433d6c`: só o teste e esta story; `.github/`, `web/src`, `supabase/`, `.aiox-core/`, `.claude/`, plano e STATUS sem diff |
| `main` atual `bfd0709` | `ci-workflows.test.ts` idêntico ao de `477e044` (blob `b532b3f`); `.github/` sem diff; suíte do `main` com o patch não rodada |
| Gate da raiz | `lint` exit 0; `typecheck` exit 0; `npm test` 2800/2800, "Piso de cobertura: OK."; `check:migrations` PASS (46 arquivos) |
| Arquivo isolado | base 770/770; cabeça 792/792 |
| Lista fechada (59) | refeita com script próprio: resultado igual à coluna "Cabeça"; morre na base e vive na cabeça: 0 |
| Mutantes do `@qa` (41) | 23 no código comum (base e cabeça): 0 morre na base e vive na cabeça; 18 no detector novo: 8 mortos, 10 vivos (INFO-RF122-01) |
| Falso positivo | união refeita (T1, T2, F1, F6 a F8, F10, F11, níveis, `env:`, `name:`) com o resultado do `@po`; 27 formas fora da tabela do `@po` tentadas; 3 grafias de cabeçalho não reconhecido válidas que a cabeça reprova (INFO-RF122-02, categoria declarada, raras) |
| Comentário | as 10 frases verdadeiras por execução ou leitura; só "NÃO foi conferido" fala do runner |

**Regra de parada:** nenhum dos quatro motivos de FAIL. Achados low fora da união viram a linha nova B-190 no `closure_proposals` do gate (sem reabertura). A linha B-154 do gate é cópia byte a byte da seção "Texto para o plano" do `@po`.

**Não conferido pelo `@qa`:** CI do PR e Node 22.18.0; suíte sobre `bfd0709` com o patch; como o runner do GitHub Actions lê as formas; N1 a N3, F2 a F5, F9, F12 a F15 e P1 a P3 uma a uma; `check:predeploy`; CodeRabbit (CLI só no WSL do dono); os comandos `diagnose-synapse`, `coderabbit-review` e `checklist-runner` anexados ao pedido (fora da missão de gate).

## Change Log

| Versão | Data | Mudança | Autor |
|---|---|---|---|
| 0.1 | 2026-12-15 | Draft: medidas refeitas sobre `477e044`, opções por ponto sem escolha, protótipo, mutantes, texto para o plano | River (`@sm`) |
| 0.2 | 2026-12-15 | Validação: GO 9/10, Ready; D1 a D6 decididas, detector de TAB estreitado e mensagem própria, patch exato (SHA-256 do arquivo `a4ba4d32...49f6b0cb`, 792/792, base + 22), texto do comentário, lista fechada de 59 mutantes, regra de parada, linha B-154 | Pax (`@po`) |
| 0.3 | 2026-12-15 | Implementação: patch exato aplicado (SHA-256 do arquivo `a4ba4d32...49f6b0cb`, 3435 linhas, `numstat` 132 e 0), arquivo 792/792, suíte 2800/2800, 59 mutantes iguais à tabela, gate da raiz verde; InReview | Dex (`@dev`) |
| 0.4 | 2026-12-15 | Gate do `@qa`: PASS (com registro), iteração 0; lista fechada refeita, 41 mutantes do `@qa`, 0 que morre na base e vive na cabeça; INFO-RF122-01 a 04; linha nova B-190 proposta no gate | Quinn (`@qa`) |
| 1.0 | 2026-12-15 | Status: InReview → Done. PR #196 mesclado (`1617445`); CI do PR run `49655014419` (cabeça `184c9cf`), tentativa 1: 11 jobs success e 1 skipped, 2808 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49656759555` (`1617445`), tentativa 1, 11 jobs success e 1 skipped, 2808 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; **deployment de Production não ocorreu**: o status `Vercel` do commit ficou `failure` com a mensagem "Deployment rate limited — retry in 24 hours." (limite de deployments da Vercel, de novo); a produção segue no deployment `8581393876` (`bfd0709`), e este PR só muda teste e documento. Total do CI do PR = base do `main` (2786) + 22. Sobra na linha B-190 do plano | Orquestrador |
