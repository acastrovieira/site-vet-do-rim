# REL-FIX-102 — Guardrails de workflow: fixar com fonte os falsos positivos da chave em outra grafia (`env:` e `name:` em duas linhas, resíduo da B-140) e a lista aninhada de três níveis (`- - - shell:`), só teste

**Status:** Draft
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Base da medição:** worktree `wt-b144`, branch `local/b144`, base `6860232` (`origin/main`; contém a `REL-FIX-092`). Último commit do arquivo de teste: `076348b`; o arquivo é o mesmo de `d7eba56` (a única diferença de `web/tests` entre as duas cabeças é outro arquivo, `hook-migration-existente.test.ts`). SHA-256 do `ci-workflows.test.ts` na base: `a80f729cd6e9ccbf4b864e15d56734aa5d9e23e9ef5e525680751570deed24fd`.
**Origem:** item **B-144** de `docs/plano-conclusao-2026-12.md` (linha que começa com `| B-144 |`), **pontos (7) e (8)**. O ponto (8) (resíduo da B-140, `INFO-RF86-02` do gate da `REL-FIX-086`) vem da decisão do `@po` de 2026-12-15 ao cancelar a story `REL-FIX-100` (D1 (b), sem PR); o texto dele ainda **não está escrito no plano** (a linha B-144 de hoje termina no ponto (7)); o texto proposto está em "Texto proposto para o plano". A D7 da `REL-FIX-092` (manter a mensagem "chave de input") não é reaberta.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d** (palpite, não medido; três fontes de teste e dez linhas de comentário; o plano dá 0,15 d à linha inteira e o `@po` propôs 0,2 d com o ponto (8); com o corte, o resto vai para B-153 e B-154). Baixa prioridade (teórico).
**Dependência:** `REL-FIX-092` (B-123 e B-140, no `main`). Nenhuma outra story mexe em `ci-workflows.test.ts` agora (a `REL-FIX-100` foi cancelada).
**Numeração:** `REL-FIX-102` indicada pelo orquestrador; linhas novas **B-153** e **B-154** (texto proposto abaixo).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de teste.
**Como foi conferido:** leitura mais **execução**, em cópias `git archive HEAD` do repositório inteiro fora da árvore (`.../scratchpad/x144` e `.../scratchpad/x144m`), `web/node_modules` por link só nas cópias (a árvore não recebeu link), Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.3. Dois níveis de profundidade, ditos ao lado de cada número: **arquivo** (`node --experimental-strip-types --test web/tests/unit/guardrails/ci-workflows.test.ts`) e **suíte** (`npm test`). Cada mutante é uma troca de texto que falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos). Evidências em `.../scratchpad/t144/` (`orig.ts`, `p102.ts`, `p102.diff`, `comment.txt`, `mut.py`, `run.sh`, `p8.py`, `y.mjs`, `y2.mjs`, `y3.mjs`).

## Achado principal para o `@po` (leia primeiro): o corte

A linha B-144 tem oito pontos e a família já custou muitas rodadas de gate (cada gate da `REL-FIX-092` achou uma variante nova). **Proposta de corte pequeno** (decisão do `@po`, D1):

| Entra agora (esta story) | Vai para linha nova |
|---|---|
| **(8)** resíduo da B-140: duas fontes de falso positivo fixado (`NODE-VERSION: 22` em `env:` e `Persist-Credentials` na continuação de `name:`) e frase no comentário | **B-153** (pontos 1, 2 e 3): continuação de valor em outras chaves (`options:`, `image:`, `working-directory:`, `uses:`), chave em fluxo e a regra larga de separador em toda linha. Todos pedem **desenho novo** (leitor de chaves a mais, ou regra nova) |
| **(7)** `CONTINUATION_KEY` com no máximo dois `-`: uma fonte `- - - shell:` (mutante vivo em 745/745, uma linha `+` de fonte e uma frase) | **B-154** (pontos 4, 5 e 6): TAB no recuo da continuação, outras grafias sem fonte, mutantes `último pedaço` e `aspa de fechamento independente` (e o limite de níveis maior que três). Dependem de decisão sobre YAML inválido ou de caça aberta |

**Por que esse corte:** (7) e (8) são os dois pontos que têm **mutante vivo medido e fechado por fonte de uma linha, sem mudar código de verificador**; os demais pedem desenho (reprovar ou declarar), leitor novo, ou são caça aberta sem fim (outra forma sem fonte). Zero mudança de comportamento: o código de `caseKeyProblems` e de `CONTINUATION_KEY` **não muda**. A regra de parada do gate (proposta no "Requisito para o `@po`") impede que o gate abra uma quarta rodada por variante.

## Problema

### Em linguagem simples

O projeto tem um teste que confere os arquivos de automação do GitHub (os "workflows") e barra formas de escrever duas coisas críticas de forma que o conferidor "não leia" e o GitHub "leia" de outro jeito: a chave que impede o `git` de guardar a credencial e a que fixa a versão do Node. Pense numa receita que o auxiliar confere só pela primeira linha: se alguém escreve a mesma instrução em outra grafia, ou a emenda numa linha de baixo, o auxiliar aprova e a cozinha lê outra coisa.

Esta story fecha duas lacunas pequenas, **sem mudar o conferidor**:

1. **(8) Falso alarme que ninguém decidiu.** O conferidor acusa também dois casos inocentes: `NODE-VERSION: 22` dentro de `env:` (para o YAML é só uma variável de ambiente) e uma frase de `name:` partida em duas linhas cuja segunda linha comece por `Persist-Credentials`. Acusar demais é aceitável (o teste "falha alto" e o conserto é reescrever), mas **nenhum teste prova que isso é de propósito**: se alguém "consertar" o conferidor para ignorar esses casos, nada avisa. Hoje dois mutantes (pular a linha depois de `env:`; pular a linha depois de `- name:`) passam com o arquivo todo verde. A story dá uma fonte de teste a cada forma e escreve a verdade no comentário.
2. **(7) Lista de três níveis sem prova.** O conferidor lê `- - shell: bash` (lista dentro de lista) e acusa a linha de baixo mais recuada. A regra aceita qualquer quantidade de `-`, mas as fontes só chegam a **dois** níveis: se alguém limitar a regra a dois `-`, o arquivo continua verde (745/745). A forma `- - - shell: bash` é lida como `bash -e {0}` pelo YAML. A story acrescenta uma fonte de três níveis.

### No código (lido na base `6860232`, `web/tests/unit/guardrails/ci-workflows.test.ts`)

| O quê | Onde | Fato |
|---|---|---|
| Regra de caixa | `caseKeyProblems`, `:2709-2715`; `CASE_KEY`, `:2706`; `DUP_KEY_BREAK`, `:1818` | lê cada pedaço da linha física (dividida em CR, U+0085, U+2028, U+2029) e acusa a chave que, em maiúsculas, dá `PERSIST-CREDENTIALS` ou `NODE-VERSION` e não é a minúscula exata. **Não olha o bloco em volta** (nem `with:`, nem `env:`, nem `name:`) |
| Mensagem | `CASE_KEY_FIX`, `:2723-2725` | começa por "chave de input"; só `Conserto: escreva` e "uma vez" são asseridos; a frase "chave de input" não é asserida |
| Regra de continuação | `CONTINUATION_KEY`, `:2521`; `continuationProblems`, `:2533-2551` | `^([ \t]*(?:-[ \t]+)*)(["']?)(persist-credentials\|node-version\|project\|shell)\2[ \t]*:`; o `(?:-[ \t]+)*` aceita qualquer número de `-` |
| Fontes | `SOURCES_092`, `:2931-2994`; laço `:3001-3017` | último `shell-lista-aninhada-*` é `coluna-11` (`:2972`); última fonte do arquivo `CRLF-no-fim-da-linha` (`:2993`); o laço confere arquivo, faixa de linha e `key` |
| Controle existente | `NODE_VERSION-env` (`:2791`) | fonte de grupo C: `NODE_VERSION` com sublinhado em `env:` passa |
| Comentário do item (x) | até `:856` ("forma de qualquer modo."), seguido de linha em branco (`:857`) | lista os falsos positivos de `run: \|` e `? NODE-VERSION#c`; **não nomeia** `env:` nem `name:` em duas linhas; a lista aninhada aparece em `:836` ("em lista aninhada (`- - shell:`, `-   - shell:`, continuação na coluna 11") |

## Estado de hoje, medido (cabeça `6860232`)

Arquivo isolado **745/745** (`# tests 745`, `# pass 745`, `# fail 0`); suíte **2705/2705** (`ℹ tests 2705`, `ℹ pass 2705`, `ℹ fail 0`), "Piso de cobertura: OK.", `exit 0`. Divergência da base do roteiro: o `main` de hoje tem **2705** testes, não 2680 (o brief e o `regras-comuns.md` citam 2680).

### Pontos da linha B-144: situação medida (todos os oito reproduzidos ou declarados)

| # | Ponto da linha | Hoje, medido | Vai para |
|---|---|---|---|
| 1 | continuação de valor em outras chaves (`options:`, `image:`, `uses:`, `working-directory:`) | **`options:` do `e2e-public` (`ci.yml:316`) seguido de `x` mais recuado: arquivo 745/745 (passa).** `image:` (`ci.yml:315`) + `x` mais recuado: 745/745 (passa). `working-directory: web` (`ci.yml:36`) + `x` mais recuado: 745/745 (passa). `uses:` do `actions/checkout` (`ci.yml:39`) + `x` mais recuado: **reprova (98 vermelhos de 745)**; a causa não foi investigada. Que o PyYAML 6.0.3 leia `--user 1001 x` é medição da linha do plano, não refeita aqui | B-153 |
| 2 | chave em fluxo (`{ shell: sh }`) | amostra `{ shell: bash }` com `x` mais recuado embaixo passa (como fonte de burla numa sonda de 749 testes, fica vermelha), **mas o YAML é inválido** nos dois leitores (`yaml` 2.9.0: 2 erros `MISSING_CHAR`; PyYAML 6.0.3: `ScannerError`), então **não é "forma em fluxo que passe" de verdade**; o ponto segue em aberto | B-153 |
| 3 | alternativa W (reprovar CR, U+0085, U+2028 e U+2029 em toda linha) | Python sobre `.github/workflows/*.{yml,yaml}`: **0** de cada em cada um dos 7 arquivos (`backup-restore-test`, `backup-supabase`, `ci`, `deploy-edge-function`, `schema-drift`, `staging`, `supabase-keep-alive`). Não prototipada | B-153 |
| 4 | TAB no recuo da linha de continuação | três fontes de burla de teste (`shell: bash` com `\t-e {0}` na coluna 0; `shell: bash` com `  \t-e {0}`; `- - shell: bash` com `\t-e {0}`) **passam** no código de hoje (as três ficam vermelhas como fontes de burla numa sonda de 749 testes). O `yaml` 2.9.0 acusa 1 erro `UNEXPECTED_TOKEN` e **não lê** `bash -e {0}` (lê `shell: "bash"`); o PyYAML 6.0.3 recusa (`ScannerError`) nas três: YAML inválido, limite declarado como na linha | B-154 |
| 5 | outras formas de `shell:`, `- project:`, `persist-credentials`, `node-version` sem fonte | caça aberta; não há como medir "todas" | B-154 |
| 6 | mutantes do gate do `@qa` da `REL-FIX-092` | **vivos** em 745/745: `último pedaço` (`.find(...)` trocado por `.filter(...).at(-1)`, casou 1 vez) e `aspa de fechamento independente` (`\2` trocado por `["']?`, casou 1 vez) | B-154 |
| 7 | `CONTINUATION_KEY` com no máximo dois `-` | **vivo em 745/745** (`(?:-[ \t]+){0,2}`, casou 1 vez). Com `{0,1}`: **morto** (4 vermelhos, as 4 fontes `shell-lista-aninhada*`). Com `{0,3}`: **vivo**, 745/745, e continua vivo com a fonte nova (746/746): limite maior que três segue sem fonte. A forma `- - - shell: bash` + `-e {0}` é lida como `bash -e {0}` pelo `yaml` 2.9.0 e pelo PyYAML 6.0.3, sem erro (`[[[{shell: 'bash -e {0}'}]]]`). A frase da linha "reprova na cabeça na posição real, 600/745" **não foi refeita** (ver "Divergências") | **esta story** |
| 8 | resíduo da B-140 (`NODE-VERSION` em `env:` e `Persist-Credentials` em continuação de `name:`) | as duas formas **reprovam** hoje (`caseKeyProblems`); `yaml` 2.9.0 lê, 0 erros: `env: {"NODE-VERSION": 22}` e `name: "Passo que Persist-Credentials ficam"`; PyYAML 6.0.3 lê igual, sem erro; **nenhuma fonte** as fixa. Mutantes MC e MD **vivos** em 745/745 (tabela abaixo) | **esta story** |

### Mutantes dos pontos (7) e (8) (troca de texto, cópia de `6860232`; cada trecho "De" casou 1 vez)

| Id | Mutante (onde) | Base (745) | Com as fontes novas (748) |
|---|---|---|---|
| MC | em `caseKeyProblems` (`:2709`): `const all = source.split('\n')` e, antes de `const key`, `if (/^\s*env:\s*$/.test(all[index - 1] ?? '')) return []` | **vivo**, 0 vermelhos | **morto**, 1 vermelho: `REL-FIX-092 (AC5): case nv-MAIUSCULA-em-env (falso positivo fixado, ci.yml) reprova` |
| MD | idem com `if (/^\s*-\s+name:/.test(all[index - 1] ?? '')) return []` | **vivo**, 0 vermelhos | **morto**, 1 vermelho: `REL-FIX-092 (AC5): case pc-Capitalizada-em-name-de-duas-linhas (falso positivo fixado, ci.yml) reprova` |
| M2 | `CONTINUATION_KEY` (`:2521`): `(?:-[ \t]+)*` trocado por `(?:-[ \t]+){0,2}` | **vivo**, 0 vermelhos | **morto**, 1 vermelho: `REL-FIX-092 (AC1): continuation shell-lista-aninhada-tres-niveis (burla, ci.yml) reprova` |
| M1 (controle) | idem `{0,1}` | morto (4 vermelhos) | morto (5 vermelhos: as 4 de hoje e a nova) |
| M3 (declarado) | idem `{0,3}` | **vivo** | **vivo** (748/748 é o esperado): limite finito maior que três não tem fonte; ver "Fora de escopo" |

MC, MD e M2 são **os mutantes que só as fontes novas matam** e são o motivo da story.

## Valor

Fecha as duas pendências da B-144 que têm prova de uma linha, deixa a regra de caixa com fonte para tudo o que o comentário passa a afirmar e encerra de verdade a linha B-140 (que o plano marca "Concluída" com um resíduo sem dono). Zero mudança de comportamento.

## Comportamento esperado

Nenhum. O código de `caseKeyProblems`, `CONTINUATION_KEY` e as mensagens **não mudam**. Entram três fontes em `SOURCES_092` e um parágrafo de comentário no item (x).

## Desenho

**Ponto (8): reprovar ou declarar (a linha do `@po` pede declarar).**

- **A (recomendada, decisão D2 do `@po` já tomada): declarar.** Manter a regra (reprova) e fixar as duas formas como falso positivo aceito, com fonte e frase. Custo: nenhum teste muda; uma edição legítima futura que use `NODE-VERSION` em `env:` precisa trocar o nome (`NODE_VERSION`, controle `NODE_VERSION-env` existente) em vez de passar; a mensagem diz "chave de input", imprecisa nesses dois casos (D7 da `REL-FIX-092`: mantida). Hoje 0 ocorrência nos 7 workflows (o gate real `REL-FIX-086 (AC7)` fica verde sem editar workflow).
- B: estreitar a regra ao `with:`. Não recomendada: exige leitor de blocos no teste, risco de reabrir burla fechada pela `REL-FIX-086` e a regra deixaria de valer "em todo workflow".

**Ponto (7): só fonte, sem mudar `CONTINUATION_KEY`.** Alternativa: trocar o `*` por limite explícito. Não recomendada (muda código de verificador; o `*` já cobre qualquer nível e a lacuna é só a prova). Custo da fonte: nenhum falso positivo, porque `- - -` não aparece em nenhum dos 7 workflows (0 ocorrências em cada um, `grep -c`) e o arquivo de 748 testes passa sem editar workflow.

**Código (diff exato; 3 linhas `+` de fonte, em `SOURCES_092`):**

Depois de `shell-lista-aninhada-coluna-11` (`:2972`):

```text
  { id: 'shell-lista-aninhada-tres-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - shell: bash', `${P14}-e {0}`] },
```

Depois de `CRLF-no-fim-da-linha` (`:2993`), antes do `]` que fecha `SOURCES_092`:

```text
  { id: 'nv-MAIUSCULA-em-env', group: 'FP', detector: 'case', key: 'NODE-VERSION', lines: ['      - name: Env extra', '        env:', '          NODE-VERSION: 22', '        run: echo ok'] },
  { id: 'pc-Capitalizada-em-name-de-duas-linhas', group: 'FP', detector: 'case', key: 'Persist-Credentials', lines: ['      - name: Passo que', '          Persist-Credentials ficam', '        run: echo ok'] },
```

Nomes de teste gerados: `REL-FIX-092 (AC1): continuation shell-lista-aninhada-tres-niveis (burla, ci.yml) reprova`, `REL-FIX-092 (AC5): case nv-MAIUSCULA-em-env (falso positivo fixado, ci.yml) reprova`, `REL-FIX-092 (AC5): case pc-Capitalizada-em-name-de-duas-linhas (falso positivo fixado, ci.yml) reprova`.

**Frases de comentário (rascunho do `@sm`; o `@po` fixa o texto exato).** Dez linhas `+` de comentário, acrescentadas logo depois de `:856` ("forma de qualquer modo."), sem alterar linha existente. Cada linha tem até 129 caracteres (a maior linha do arquivo hoje tem 367):

1. `//     REL-FIX-102 (B-144, pontos (7) e (8); resíduo da B-140, INFO-RF86-02 do gate da REL-FIX-086). \`caseKeyProblems\` reprova`
2. `//     também, nas duas formas medidas, a chave em outra grafia fora do \`with:\` (\`NODE-VERSION: 22\` em \`env:\`, fonte`
3. `//     \`nv-MAIUSCULA-em-env\`) e na linha de continuação de um \`name:\` em duas linhas que abra com ela (fonte`
4. `//     \`pc-Capitalizada-em-name-de-duas-linhas\`). O \`yaml\` 2.9.0 e o PyYAML 6.0.3 leem, sem erro, a primeira como a chave`
5. `//     \`NODE-VERSION\` do mapa \`env\` e a segunda como parte do \`name\`. São falsos positivos aceitos (falha alto; conserto:`
6. `//     trocar o nome, por exemplo \`NODE_VERSION\`, ou reescrever o texto) e a mensagem diz "chave de input" também neles (D7`
7. `//     da REL-FIX-092). Outra forma fora do \`with:\` sem fonte não foi medida. \`CONTINUATION_KEY\` lê qualquer número de \`-\``
8. `//     antes de \`shell:\`, \`project:\`, \`persist-credentials:\` e \`node-version:\`; a fonte \`shell-lista-aninhada-tres-niveis\``
9. `//     (\`- - - shell: bash\` e \`-e {0}\` embaixo, lido como \`bash -e {0}\` pelo \`yaml\` 2.9.0 e pelo PyYAML 6.0.3) fixa três níveis`
10. `//     e mais níveis seguem sem fonte.`

(No arquivo as crases saem sem a barra invertida; o texto exato está em `.../scratchpad/t144/comment.txt`.) Cada afirmação é verdadeira **por execução**: (a) as duas formas de (8) reprovam e as fontes confirmam `key` (`NODE-VERSION`, `Persist-Credentials`); (b) `yaml` 2.9.0 e PyYAML 6.0.3: 0 erros, `env: {"NODE-VERSION": 22}` e `name: "Passo que Persist-Credentials ficam"`; (c) o controle `NODE_VERSION-env` (`:2791`) passa; (d) `CASE_KEY_FIX` começa por "chave de input" (`:2723`); (e) o `*` de `CONTINUATION_KEY` aceita qualquer número de `-`; (f) `- - - shell: bash` e `-e {0}` embaixo é lido `bash -e {0}` pelos dois leitores, sem erro; (g) `{0,3}` segue vivo (a frase "mais níveis seguem sem fonte" é verdadeira). A frase **não** diz "todo", "sempre" nem "nenhum" (lição da `REL-FIX-096`) e **não** afirma que o GitHub Actions lê a forma.

Medido na cópia com as três fontes e as dez linhas: `eslint` (`npm run lint`) 0 e `tsc` (`npm run typecheck`) 0; arquivo **748/748**; suíte **2708/2708**, "Piso de cobertura: OK."; `check:migrations` PASS (45 arquivos); `git diff --numstat`: 0 linha `-`, 13 linhas `+`; SHA-256 do arquivo resultante `5655fcfe76ad528e713dcc9cfc517160296f02a27dd8c913997f82cf88ed7f03`; varredura Python: 0 caractere Cf, 0 Zs fora de U+0020, 0 CR.

## Critérios de Aceitação

- **AC1 (B-144 (8); B-140, INFO-RF86-02).** As duas fontes de falso positivo do bloco acima entram em `SOURCES_092`, letra a letra; cada uma reprova com `key` igual à escrita (`NODE-VERSION`, `Persist-Credentials`), `file` `ci.yml` e linha dentro da faixa da fonte. **Hoje:** o código já as reprova (0 vermelho com elas); o vermelho que o teste prova é o dos mutantes MC e MD (AC3).
- **AC2 (B-144 (7)).** A fonte `shell-lista-aninhada-tres-niveis` entra letra a letra, grupo `B`, `key: 'shell'`. **Hoje:** o código a reprova (746/746 com só ela); o vermelho que o teste prova é o do mutante M2 (AC3).
- **AC3 (mutantes).** MC, MD e M2 (tabela acima) **vivem** na base (745/745 cada) e **morrem** com as fontes (1 vermelho cada, o teste da fonte correspondente; 748/748 sem mutante). M1 segue morto. O `@dev` e o `@qa` repetem as três trocas de texto, cada uma casando exatamente uma vez. **Fora do AC:** M3 (`{0,3}`) e qualquer limite finito maior que três (ver regra de parada).
- **AC4 (frase).** O parágrafo de dez linhas entra após `:856`, com o texto fixado pelo `@po`; cada afirmação verdadeira por execução (lista (a) a (g) acima).
- **AC5 (nada afrouxado).** `git diff` do arquivo tem **0 linha `-`** e **13 linhas `+`** (3 de fonte e 10 de comentário); contagens só crescem: arquivo 745 para **748**, suíte 2705 para **2708** (se a base do `main` crescer antes do merge, a suíte cresce em +3 sobre a nova base); nenhuma asserção, `test(`, fonte existente ou laço alterado; os testes reais `REL-FIX-086 (AC7)`, `REL-FIX-079 (AC4)` e `REL-FIX-092 (AC1)` a `(AC12)` sobre os 7 workflows continuam verdes **sem editar workflow**.
- **AC6 (gates).** `lint`, `typecheck` e `test` da raiz verdes, "Piso de cobertura: OK."; o teste `guardrails-sem-import` verde (passa dentro da suíte de 2708 da cópia); `check:migrations` PASS.
- **AC7 (limpeza).** `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/CLAUDE.md` e o código de `caseKeyProblems` e de `CONTINUATION_KEY` sem diff; varredura Python do arquivo tocado: 0 caractere Cf, 0 Zs fora de U+0020, 0 CR; sem arquivo de experimento na árvore.
- **AC8 (limite declarado).** Não pede conferência do runner do GitHub Actions, não muda `CASE_KEY_FIX` e não abre os pontos (1) a (6) da B-144.

## Requisito para o `@po` (textos exatos e regra de parada do gate)

1. Fixar, caractere a caractere, o texto das dez linhas do comentário (rascunho acima) e as três linhas de fonte (letra a letra). Se quiser enxugar, a frase de (7) pode virar uma linha só ("`- - - shell:` fixado pela fonte `shell-lista-aninhada-tres-niveis`").
2. Fixar a **regra de parada do gate** (proposta do `@sm`): o `@qa` confere AC1 a AC8 e os três mutantes (MC, MD, M2) mais o controle M1; **nenhum mutante novo além desses é caça obrigatória**. Variante de forma ou de mutante achada pelo `@qa` (por exemplo `{0,3}`, outro `env:`, outra chave, `name:` em três linhas, quatro níveis de lista) vira linha nova (B-154) e **não pede iteração**, porque o comentário já diz "mais níveis seguem sem fonte" e "outra forma fora do `with:` sem fonte não foi medida". **Iteração só** por: frase falsa por execução, linha `-` no diff ou teste existente afrouxado. Máximo de **uma** iteração do `@dev`.
3. Decidir D1 a D5 abaixo.

## Tarefas (ordem TDD)

- [ ] `@po` fixa o texto do comentário e a regra de parada.
- [ ] `@dev` repete MC, MD e M2 na base e registra 745/745 (vivos) e M1 (morto, 4 vermelhos).
- [ ] `@dev` acrescenta as três fontes (AC1 e AC2) e confere 748/748 e MC, MD e M2 mortos (1 vermelho cada).
- [ ] `@dev` acrescenta o parágrafo de dez linhas (AC4) e roda `eslint` do arquivo.
- [ ] `@dev` roda `lint`, `typecheck`, `test` da raiz, `check:migrations` e a varredura de caracteres invisíveis; confere 0 linha `-` e 13 linhas `+`.
- [ ] `@qa` repete os quatro mutantes e confere AC5 e AC7.
- [ ] Orquestrador aplica os textos do plano abaixo (linha B-144 reescrita, B-153 e B-154 novas, B-140 sem resíduo) no PR de registro.

## Riscos

- Falso positivo de edição legítima futura: quem precisar de `NODE-VERSION` em `env:` verá a mensagem "chave de input" (imprecisa). Conserto: o nome `NODE_VERSION`. Melhorar a frase é a B-153 (opcional, só se o `@po` quiser; D4).
- As duas fontes de (8) dependem de o `yaml` 2.9.0 e do PyYAML 6.0.3 lerem `name` juntado e `NODE-VERSION` como chave de `env`; a frase cita só as versões medidas.
- O corte deixa a linha B-144 reescrita; o orquestrador precisa mover os pontos (1) a (6) para B-153 e B-154 sem perder o texto.
- A estimativa de 0,1 d é palpite; a família já gastou rodadas de gate. A regra de parada acima é o freio.

## Fora de escopo

- Mudar `CASE_KEY_FIX`, `caseKeyProblems` ou `CONTINUATION_KEY`.
- Pontos (1) a (6) da B-144 (B-153 e B-154), inclusive TAB no recuo, chave em fluxo, regra larga de separador e as chaves `options:`, `image:`, `working-directory:` e `uses:`.
- Limite finito maior que três na lista aninhada (M3); o `*` já cobre, a fonte de quatro níveis seria só mais um passo da mesma caça.
- Conferir o comportamento do runner do GitHub Actions.
- O épico do vínculo tutor para veterinário.

## Não conferido (registro do `@sm`)

- Como o runner do GitHub Actions lê `NODE-VERSION` em `env:`, `name:` em duas linhas e `- - - shell:` (nenhum acesso a execução hospedada).
- O PyYAML 6.0.3 lendo `--user 1001 x` no ponto (1): vem da linha do plano, não refeito.
- Por que `uses:` + `x` mais recuado dá 98 vermelhos (ponto (1)): causa não investigada; só o fato de reprovar foi medido.
- A frase "600/745" da linha B-144, ponto (7) ("reprova na cabeça na posição real, 600/745"): não consegui reproduzir esse número; o que medi foi a fonte nova reprovando (746/746) e M2 vivo (745/745). A frase "na cabeça na posição real" não é entendida por mim com certeza.
- Execução em CI; Node 22.18.0 do CI (medido com Node v22.23.5); `check:predeploy`; CodeRabbit.
- Que a base de 2705 testes seja a do CI.
- A estimativa de 0,1 d é palpite.

## Divergências da linha B-144 do plano (para o orquestrador; o `@sm` não edita o plano)

1. **O ponto (8) não está na linha B-144 de hoje** (a linha termina no ponto (7)); o texto proposto vem da decisão do `@po` de 2026-12-15 e está abaixo.
2. **Base de testes:** o `main` tem 2705 testes (não 2680, como citam o brief e `regras-comuns.md`); com a story, 2708.
3. **Ponto (1):** a linha diz "`image:`, `uses:` e `working-directory:` não medidos"; medi: `image:` e `working-directory:` passam (745/745), `uses:` reprova (98 vermelhos). `options:` confirmado (745/745).
4. **Ponto (2):** a linha diz "as formas em fluxo medidas já reprovam pelo `REL-FIX-073 (AC1)` (575/624 na base)"; não refiz o número 575/624 (a base mudou para 745). A única amostra em fluxo que tentei é YAML inválido.
5. **Ponto (7):** o número "600/745" da linha não foi refeito (ver "Não conferido"); o mutante `{0,2}` vive em 745/745 como a linha diz.
6. **Ponto (4):** a linha diz que o `yaml` 2.9.0 "acusa erro e não lê `bash -e {0}`"; confirmado (1 erro `UNEXPECTED_TOKEN`, lê `shell: "bash"`), e o PyYAML 6.0.3 recusa (`ScannerError`) nas três formas com TAB.
7. **Estimativa:** 0,15 d da linha (0,2 d do `@po` com o ponto (8)); esta story propõe 0,1 d só para (7) e (8), e o resto vai para B-153 e B-154.

## Texto proposto para o plano (o `@sm` não edita; quem aplica é o orquestrador depois do gate)

Todas as linhas abaixo têm 7 barras (6 colunas, tabela B), uma linha física cada, sem `|` dentro do texto.

**Linha B-144 reescrita** (substitui a atual; os pontos (7) e (8) entram na `REL-FIX-102`, os outros vão para a B-153 e a B-154):

```text
| B-144 | Guardrails de texto dos workflows depois da `REL-FIX-092` (B-123 e B-140), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. Corte do `@sm` (story `REL-FIX-102`): entram agora (7) e (8); (1), (2) e (3) vão para a B-153; (4), (5) e (6) vão para a B-154. (7) Mutante do gate final do `@qa` vivo sem frase falsa: `CONTINUATION_KEY` com no máximo dois `-` antes da chave (`(?:-[ \t]+){0,2}`) deixa o arquivo 745/745; fecha com a fonte `shell-lista-aninhada-tres-niveis` (`- - - shell: bash`, lido `bash -e {0}` pelo `yaml` 2.9.0 e pelo PyYAML 6.0.3); limite maior que três segue sem fonte. (8) Resíduo da B-140 (`INFO-RF86-02`; story `REL-FIX-100` cancelada pelo `@po` em 2026-12-15, D1): `caseKeyProblems` reprova `NODE-VERSION: 22` em `env:` e `Persist-Credentials` na linha de continuação de um `name:` em duas linhas; os mutantes MC (pular a linha depois de `env:`) e MD (pular a linha depois de `- name:`) vivem em 745/745 e morrem, 1 vermelho cada, com as fontes `nv-MAIUSCULA-em-env` e `pc-Capitalizada-em-name-de-duas-linhas` no grupo FP de `SOURCES_092`; decisão do `@po` (D2): falso positivo aceito, regra intacta, com frase no comentário do item (x); a mensagem "chave de input" fica (D7 da `REL-FIX-092`). Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-123 (REL-FIX-092) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Linha nova B-153** (pontos (1), (2) e (3) da B-144):

```text
| B-153 | Guardrails de texto dos workflows (resto da B-144, pontos (1), (2) e (3)), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. (1) Continuação de valor em outras chaves que os guardrails leem só na linha: medido em 2026-12-15 na base `6860232`, `options: --user 1001` do `container:` de `e2e-public`, `image:` e `working-directory:` seguidos de linha mais recuada com `x` passam (745/745); `uses:` reprova (98 vermelhos, causa não investigada). (2) Chave em fluxo (`{ shell: sh }`): a única amostra tentada é YAML inválido nos dois leitores; falta procurar forma em fluxo válida que passe. (3) Alternativa W da B-140: reprovar CR, U+0085, U+2028 e U+2029 em toda linha de workflow (0 nos 7 de hoje; não prototipada). Pede desenho (reprovar ou declarar) por ponto. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,1 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Linha nova B-154** (pontos (4), (5) e (6) da B-144 e o limite de níveis):

```text
| B-154 | Guardrails de texto dos workflows (resto da B-144, pontos (4), (5) e (6)), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`. (4) TAB no recuo da linha de continuação (`-e {0}` com TAB na coluna 0, com dois espaços e TAB, e depois de `- - shell: bash`): as três formas passam no código de hoje (sonda de 749 testes); o `yaml` 2.9.0 acusa erro `UNEXPECTED_TOKEN` e não lê `bash -e {0}`, e o PyYAML 6.0.3 recusa (limite declarado). (5) Outras formas de escrever `shell:`, `- project:`, `persist-credentials` ou `node-version` sem fonte: caça aberta, cada gate da `REL-FIX-092` achou uma variante. (6) Mutantes vivos em 745/745: último pedaço em vez do primeiro (`.find(...)` por `.filter(...).at(-1)`) e aspa de fechamento independente (`\2` por `["']?`); e `CONTINUATION_KEY` com no máximo três `-` (`{0,3}`), vivo com a fonte de três níveis da `REL-FIX-102`. Como o runner do GitHub Actions lê essas formas não foi conferido. Baixa prioridade (teórico) | `@sm` `@po` `@dev` `@qa` | B-144 (REL-FIX-102) | 0,05 d (palpite, não medido) | as formas reprovam com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos 7 workflows de hoje; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Fecho da linha B-140** (acrescentar logo antes de ` Baixa prioridade (teórico) |` da linha B-140; texto do `@po` de 2026-12-15, a linha segue com 7 barras):

```text
 Resíduo do "Junto:" (as duas formas de falso positivo fora do `with:` e na continuação de `name:`, sem fonte; mutantes MC e MD vivos em 745/745, medido pelo `@sm` e refeito pelo `@po` em 2026-12-15) movido para o ponto (8) da B-144 e entregue pela `REL-FIX-102` (story `REL-FIX-100` cancelada pelo `@po`, D1, sem PR); nada desta linha fica aberto.
```

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; migrations intactas. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Artigo IV (No Invention): cada AC rastreia a um ponto da linha B-144 ou à decisão do `@po` de 2026-12-15; números só de execução nas cópias; o que não foi conferido está declarado acima. Calculadoras e clínica: nenhum valor clínico envolvido.

## File List (prevista)

- `web/tests/unit/guardrails/ci-workflows.test.ts` (3 fontes em `SOURCES_092`; 10 linhas de comentário após `:856`; 0 linha `-`)
- `docs/stories/REL-FIX-102.guardrails-de-workflow-fixam-falso-positivo-da-chave-em-outra-grafia-e-lista-aninhada-de-tres-niveis-so-teste.md` (esta story)

## Decisões abertas para o `@po`

- **D1 (corte).** **Proposta:** (7) e (8) agora; (1), (2) e (3) para a B-153; (4), (5) e (6) para a B-154. Motivo: só (7) e (8) têm mutante vivo fechado por fonte de uma linha sem tocar em código de verificador. Alternativa: só (8) (resíduo, a decisão que o `@po` já tomou) e (7) vai com B-154; custo: um mutante vivo que o gate da `REL-FIX-092` já achou segue sem fonte.
- **D2 (reprovar ou declarar o ponto (8)).** **Proposta: declarar** (regra intacta; já decidido pelo `@po` na `REL-FIX-100`). Motivo: estreitar ao `with:` reabre burla fechada.
- **D3 (onde as fontes entram).** **Proposta: `SOURCES_092`** (o laço confere `key`, `file` e a faixa de linhas). Alternativa: `SOURCES_086` (sem conferência de `key`).
- **D4 (mensagem "chave de input").** **Proposta: não mudar**, sem linha nova (a B-153 e a B-154 já têm outro conteúdo). Motivo: D7 da `REL-FIX-092` e a decisão da `REL-FIX-100`.
- **D5 (estimativa).** **Proposta: 0,1 d** (palpite), B-153 0,1 d e B-154 0,05 d.
- **D6 (forma da frase de (7)).** **Proposta:** as quatro linhas do rascunho (7 a 10); alternativa: uma linha só, sem a leitura pelos dois leitores. Motivo: a leitura `bash -e {0}` é o que torna a forma perigosa e foi medida.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (B-144 (7) e (8)), dependência (092 no `main`), valor em linguagem simples |
| 2. Guia técnico | PASS | arquivo:linha conferidos em `6860232`; diff exato das três fontes; protótipo medido (748/748, suíte 2708/2708, lint 0, tsc 0) |
| 3. Referências | PASS | plano, story `REL-FIX-100` (cancelada), D7 da 092, lição da 096 |
| 4. Auto-contenção | PARTIAL | texto do comentário e regra de parada a fixar pelo `@po` (pedido explícito); D1 a D6 abertas; "600/745" não reproduzido |
| 5. Testabilidade | PASS | cada AC com número medido (745, 746, 748, 2705, 2708) e mutantes com De/Para |

Resultado: **READY para o `@po`**, com a ressalva da seção 4. Números só de saída de comando desta sessão.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-144): oito pontos reproduzidos ou declarados; corte (7) e (8) agora, (1)-(3) para a B-153 e (4)-(6) para a B-154; MC, MD e M2 vivos em 745/745 e mortos em 748/748; textos propostos para o plano | River (`@sm`) |
