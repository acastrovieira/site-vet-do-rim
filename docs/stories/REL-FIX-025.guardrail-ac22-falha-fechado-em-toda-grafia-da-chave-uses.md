# REL-FIX-025 — O guardrail `AC22` falha fechado: toda grafia da chave `uses` dos workflows tem de ser a forma reconhecida e fixada por SHA (B-51, TEST-RF16-01)

**Status:** Done (2026-12-07; mesclada pelo PR #88, merge `5d72932`; gate do `@qa` PASS na iteração 2; CI do PR: run `47834264317` (`pull_request`, cabeça `a371150`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1492 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** endurecimento de guardrail de CI (SDC) · **Data:** 2026-12-07
**Origem:** item **B-51** de `docs/plano-conclusao-2026-12.md:111` (medição do `@po` na validação da `REL-FIX-016`, ampliada pelo achado TEST-RF16-01, low, do gate `docs/qa/gates/REL-FIX-016-guardrail-do-upload-do-rastro-conta-o-passo-nas-duas-formas-de-escrever.yml:326-345`; burlas A1, A2, A3, A5, A6 e A12 em `:194-226`). Critério do plano: "As três formas medidas, sem SHA, falham no `AC22` com mensagem que diz o arquivo e o conserto; a forma `uses:` com SHA continua aceita; mutações anteriores do `AC22` continuam mortas; A1, A2, A3, A5, A6 e A12 do gate da `REL-FIX-016` falham no `AC22`; lint, typecheck e test verdes".
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,1 dia, a do plano** (decisão do `@po`, D7; palpite, não medido: com D2 e D3 o recorte de `run:` e a regra da barra invertida saíram, e sobra uma função de texto, uma tabela de fontes e o comentário de limites). Sem banco, sem migration, sem E2E, sem tela, sem código de produção, **sem mudança em `.github/workflows/*.yml`**. Só `web/tests/unit/guardrails/ci-workflows.test.ts` muda (mais esta story e o gate do `@qa`).

## Problema

### Em linguagem simples (para o dono)

Um workflow do GitHub Actions é a receita que roda sozinha a cada alteração do site (testes, build, publicação do relatório). Muitos passos da receita **não são escritos por nós**: "baixe o código", "instale o Node" etc. são pequenos programas de terceiros (as *ações*), que o workflow chama pelo nome, por exemplo `actions/checkout`.

Ao chamar uma ação é preciso dizer **qual versão**. Há duas maneiras:

- por **nome de versão** (`@v4`): o GitHub entrega "o que estiver hoje sob o nome v4". Quem manda no repositório da ação, ou quem roubar a conta dele, pode **trocar o conteúdo por baixo desse nome** sem que nada mude aqui, e o nosso CI passa a rodar o código trocado;
- por **impressão digital do commit** (SHA de 40 caracteres, `@ea165f8d…`): aponta para um conteúdo exato e imutável. É o que o projeto faz hoje em todas as ações (36 chamadas, ver "O que existe hoje").

O repositório é **público**: qualquer pessoa lê os workflows e sabe exatamente quais ações rodam e com quais permissões e segredos. Uma ação sem SHA fixo é uma porta para a **cadeia de suprimentos**: o ataque não passa pelo nosso código, passa pelo código de terceiros que nós mandamos executar. A documentação do GitHub, no trecho que li (ver "Não conferido"), diz para o workflow reutilizável que "usar o SHA do commit é a opção mais segura para estabilidade e segurança" e, para passos, recomenda declarar a versão por ref, SHA ou tag Docker.

O teste `AC22` existe para impedir que alguém (ou uma ferramenta) volte a escrever `@v4`. Ele **só reconhece** a linha escrita exatamente `uses: nome@versão`. Se o passo for escrito de outro jeito que o YAML também aceita (um espaço antes dos dois-pontos, chave entre aspas, passo em `{ ... }`), o teste **não enxerga a linha**, não confere nada e dá verde. É um cadeado que só tranca uma das portas.

### No código (conferido em `1c67568`)

- `web/tests/unit/guardrails/ci-workflows.test.ts:84-91`, teste `AC22: toda ação fixada por SHA de 40 caracteres`: para cada arquivo de `workflowFiles` (`:13`, todo `.yml`/`.yaml` de `.github/workflows`), varre `source.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)/gm)` (`:88`) e exige que o valor case `/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/` (`:89`). A regex só acha a chave **escrita exatamente `uses:`** (sem espaço antes dos dois-pontos, sem aspas, no começo da linha ou depois de `- `). Linha que a regex não acha **não gera falha**: o teste é aberto por omissão.
- Nenhum outro teste confere SHA. Os outros pontos que leem `uses` fazem outra coisa e **não são alterados**: `:194` (`split(/uses:\s*actions\/checkout@/)`, REL-001, ordem do checkout), `:400-401` e `:416` (contador do upload do rastro, REL-FIX-016: já falha fechado, mas só para a palavra `upload-artifact`), `:662` (`usesAction`) e `:667-679` (`stepsUsing`, REL-FIX-004: cobertura de menções a `<ação>@`). `grep -rnE "uses[:\\ ?]"` em `web/tests`, `scripts` e `web/scripts` não achou outro leitor de `uses` de workflow.
- Regra dos guardrails: nenhum importa nada em tempo de execução além de `node:*` e `typescript` (`web/tests/unit/guardrails/guardrails-sem-import.test.ts:14`, `ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/`; `docs/qa/estrategia-de-testes-e-cobertura.md:117`, regra 3; cabeçalho do próprio arquivo, `ci-workflows.test.ts:1-5`). **Consequência para o desenho:** um leitor de YAML pronto (`yaml`, dependência de produção em `web/package.json:63`, usada em `web/src/lib/blog.ts:3`) **não pode** ser importado pelo guardrail sem afrouxar esse teste, o que a missão proíbe. `node:yaml` não existe (`require('node:yaml')` → `ERR_UNKNOWN_BUILTIN_MODULE` no Node 22.23.5).

### O que existe hoje nos workflows (conferido por `grep` e contagem, `1c67568`)

`grep -n uses .github/workflows/*.yml` (sem distinguir caixa) devolve **36 linhas**, e **todas** são a mesma forma: `        uses: <dono>/<repo>@<SHA de 40 hex> # <versão>` (8 espaços, valor simples, comentário de versão no fim da linha). Nenhuma é `- uses:`, nenhuma está em fluxo, entre aspas, em nível de job (`jobs.<id>.uses`), `docker://` ou local `./`. Não existe `.github/actions/`. Nenhuma outra linha contém a palavra `uses` (nem em comentário, nem em `name:`, nem em `run:`).

| Arquivo | Linhas `uses:` | | Ação | Quantas |
|---|---|---|---|---|
| `ci.yml` | 27 | | `actions/checkout` | 13 |
| `deploy-edge-function.yml` | 4 | | `actions/setup-node` | 11 |
| `schema-drift.yml` | 2 | | `actions/upload-artifact` | 5 |
| `staging.yml` | 3 | | `actions/download-artifact` | 2 |
| `supabase-keep-alive.yml` | 0 | | `supabase/setup-cli` | 5 |
| **Total** | **36** | | **Total** | **36** |

Âncoras e aliases de YAML: 0 fora de `run:`. Barra invertida: aparece em 34 linhas, **todas dentro de bloco `run:`** (`ci.yml:270-295, 491, 544, 615`; `deploy-edge-function.yml:61, 91-100, 161`; `schema-drift.yml:56`; `staging.yml:48`; `supabase-keep-alive.yml:41-42, 70-71`). Blocos de texto (`|`/`>`): 21 de `run:` e 3 de `path:` (`ci.yml:91, 370, 460`). Fim de linha: LF (0 `\r`). `.github/dependabot.yml:4` mantém o ecossistema `github-actions`, que reescreve os SHAs.

## Reprodução por execução (2026-12-07, Node 22.23.5, `1c67568`)

Método: `git archive HEAD` extraído em `/tmp/claude-0/s/414586641564/scratchpad/sm-b51/tree` (cópia fora da árvore; **a árvore do worktree não foi tocada**). O `harness.py` (mesma pasta) acrescenta ao fim do `ci.yml` **da cópia** o passo (ou, nos casos `J`, um job) da variante, roda em `web/` `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` (uma vez só com `--test-name-pattern 'AC22: toda ação fixada'`, outra vez inteiro) e restaura o arquivo no `finally`. O alvo sem SHA é `actions/download-artifact@v4`; o alvo com SHA é `actions/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093`, o mesmo de `ci.yml:344`. Linha de base sem mutação: **68 testes, 68 verdes**. `yaml.safe_load` (PyYAML 6.0.3) diz se a variante é YAML válido. Saída completa: `sm-b51/run1.txt`; o valor `resultado.json` guarda a mesma tabela.

"AC22 hoje" = o teste `AC22` isolado. "Deveria" = proposta desta story (D1 a D6); "a decidir" = vai para o `@po`. Todas as variantes marcadas **PASSA** deixaram o arquivo em 68/68. **Depois das decisões do `@po`:** F20 passa a ser **recusada** (falso positivo fixado, D2), F16 continua **aceita** (resíduo, D3, B-70), J3, D2 e D3 reprovam (D4) e D6 reprova (D5); vale a tabela de fontes dos ACs.

| Id | Forma acrescentada | YAML válido? | AC22 hoje | Deveria |
|---|---|---|---|---|
| C0 | **controle** `- uses: ação@v4` | sim | **morre** | reprovar |
| C1 | **controle** `- uses: ação@<SHA> # v4.3.0` | sim | passa | aceitar |
| P1 | `- uses : ação@v4` (plano) | sim | **PASSA** | reprovar |
| P2 | `- { name: X, uses: ação@v4 }` (plano) | sim | **PASSA** | reprovar |
| P3 | `- "uses": ação@v4` (plano) | sim | **PASSA** | reprovar |
| F4 | `- 'uses': ação@v4` (aspas simples na chave) | sim | **PASSA** | reprovar |
| F5 | `uses:` e o valor na linha seguinte | sim | morre | reprovar |
| F6 | valor entre aspas duplas | sim | morre | reprovar |
| F7 | valor entre aspas simples | sim | morre | reprovar |
| F8 | tabulação antes dos dois-pontos (`uses<TAB>:`) | **não** (ScannerError) | **PASSA** | reprovar (inofensiva: YAML inválido) |
| F9 | tabulação depois dos dois-pontos | **não** | morre | reprovar |
| F10 | chave complexa `? uses` / `: ação@v4` | sim | **PASSA** | reprovar |
| F11 | fluxo de várias linhas, `uses: ação@v4` em linha própria | sim | morre | reprovar |
| F11b | fluxo de várias linhas, `uses : ação@v4` em linha própria | sim | **PASSA** | reprovar |
| F11c | fluxo, `uses` no meio da linha (`{ name: X, uses: ação@v4,` + quebra) | sim | **PASSA** | reprovar |
| F12 | `- {uses: ação@v4}` (sem espaço depois da chave) | sim | **PASSA** | reprovar |
| F13 | `- uses: ação@v4 # <SHA de enfeite>` (SHA só no comentário) | sim | morre | reprovar |
| F14 | `-   uses : ação@v4` (vários espaços e espaço antes dos dois-pontos) | sim | **PASSA** | reprovar |
| F15 | chave `Uses:` (outra caixa) | sim (chave distinta) | **PASSA** | reprovar |
| F16 | chave escapada em aspas duplas `"u\x73es": ação@v4` | sim (o parser lê `uses`) | **PASSA** | reprovar |
| F17 | fluxo com valor escapado `"actions/download\x2dartifact@<SHA>"` | sim | **PASSA** | reprovar |
| F18 | fluxo **com SHA correto** `- { name: X, uses: ação@<SHA> }` | sim | **PASSA** | reprovar (D5) |
| F19 | chave entre aspas **com SHA correto** `- "uses": ação@<SHA>` | sim | **PASSA** | reprovar (D5) |
| F20 | linha `uses: foo` **dentro de `run: \|`** | sim | **morre** (falso positivo de hoje) | aceitar |
| F21 | `uses: foo` como entrada de `with:` | sim | **morre** (falso positivo de hoje) | reprovar (aceito, D2) |
| F22 | `run: echo "this uses node"` (palavra, sem dois-pontos) | sim | passa | reprovar (falso positivo aceito, D2) |
| F23 | comentário de linha inteira `# uses: ação@v4` | sim | passa | aceitar |
| F24 | `- name: Passo que uses algo` | sim | passa | reprovar (falso positivo aceito, D2) |
| F25 | `-<TAB>uses: ação@v4` | **não** | morre | reprovar |
| J1 | `jobs.<id>.uses: dono/repo/.github/workflows/x.yml@v1` | sim | morre | reprovar |
| J2 | `jobs.<id>.uses` com SHA de 40 | sim | passa | aceitar |
| J3 | `jobs.<id>.uses: ./.github/workflows/x.yml` | sim | morre | a decidir (D4) |
| J4 | job inteiro em fluxo `reutilizavel: { uses: ...@v1 }` | sim | **PASSA** | reprovar |
| J5 | `"uses": ...@v1` no job | sim | **PASSA** | reprovar |
| D1 | `uses: docker://alpine:3.19` | sim | morre | reprovar |
| D2 | `uses: docker://alpine@sha256:<64>` | sim | morre | a decidir (D4) |
| D3 | ação local `uses: ./.github/actions/x` | sim | morre | a decidir (D4) |
| D4 | `uses: dono/repo/sub/dir@<SHA>` | sim | passa | aceitar |
| D5 | SHA de 39 caracteres | sim | morre | reprovar |
| D6 | SHA de 40 com letras maiúsculas | sim | morre | a decidir (hoje reprova; manter) |

Leitura:

- As **três formas do plano** (P1, P2, P3) passam o `AC22` e o controle C0 morre: **confirmado por execução**, agora em 68/68 (o plano registra 32/32, número da época da `REL-FIX-016`).
- **Além das três**, passam sem SHA: F4, F8 (YAML inválido, inofensiva), F10, F11b, F11c, F12, F14, F15, F16, J4 e J5. Quem **escapa por estar fora do que a regex lê** é: espaço antes dos dois-pontos, chave entre aspas (duplas ou simples), chave em fluxo (inclusive de várias linhas, quando o `uses` não abre a linha ou tem espaço antes dos dois-pontos), `? uses`, outra caixa e chave escapada. Em nível de job, J4 e J5 passam pelo mesmo motivo.
- **Não escapam, mas por acaso**: F5 (o `\s*` da regex atravessa a quebra de linha e lê o valor da linha seguinte), F6 e F7 (a aspa vira parte do `\S+`), F11 e F13. Morrem, mas por razão frágil; a regra nova não pode depender disso.
- **Falsos positivos de hoje** (o teste reprova algo legítimo): F20 e F21. Hoje não existem nos workflows (0 ocorrências). A regra nova precisa dizer o que faz com eles (D2).

## Valor

Um guardrail de segurança que só reprova o que reconhece tem valor de cadeado ornamental. Depois desta story, **toda linha de workflow com a palavra `uses` (inclusive comentário, desde a iteração 2) só passa se for a forma única reconhecida e fixada por SHA, com a palavra uma vez só**; o resto reprova, com arquivo, linha e conserto. A lacuna que o gate da `REL-FIX-016` abriu (A1, A2, A3, A5, A6, A12) fecha. Custo: uma função de texto e uma tabela de fontes sintéticas no mesmo arquivo; zero mudança em workflow. Resíduo declarado: a chave escrita com escape (`"u\x73es"`), que não contém a palavra (linha B-70 proposta).

## Proposta de desenho (para decisão do `@po`, D1)

> **Nota do `@po`:** esta seção é o rascunho do `@sm`, mantido como registro. **Valem os ACs abaixo e "Decisões do `@po`"**: a abordagem B foi aceita, mas a camada 1(b) (pular corpo de bloco `run:`) e a camada 3 (barra invertida) **saíram** (D2, D3); a regra que vale é só "comentário de linha inteira fora; toda outra linha com a palavra `uses` tem de ser a forma reconhecida".

**Regra, em uma frase:** em cada arquivo de `.github/workflows`, **toda linha que contém a palavra `uses`** (sem diferenciar caixa, como palavra inteira), **fora de comentário de linha inteira e fora do corpo de bloco `run:`**, tem de ser **a forma reconhecida**; qualquer outra reprova.

**Forma reconhecida (uma linha inteira):** `^ *(?:- +)?uses: <dono>/<repo>[/<caminho>]@<40 hex minúsculos>(?: +#.*)?$`, com o valor na mesma classe de caracteres do `:89` de hoje (`[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+@[0-9a-f]{40}`, equivalente a `[\w.-]+\/[\w./-]+@[0-9a-f]{40}` ASCII). Sem aspas, sem espaço antes dos dois-pontos, sem fluxo, valor na mesma linha, comentário só depois de ` #`. O comentário de fim de linha de uma linha reconhecida **não é lido** (nele cabe `# v4.3.1`, e até a palavra `uses`).

**Falha fechada em três camadas (detector `usesProblems(file, source)`, função pura de texto):**

1. *linhas varridas* = o arquivo sem (a) comentário de linha inteira (`^\s*#`) e (b) corpo de bloco `run:` (cabeçalho **estrito** `^( *(?:- +)?)(?:"run"|'run'|run)\s*:\s+[|>][+-]?\d?\s*(?:#.*)?$`; o corpo vai até a primeira linha não vazia com recuo **não maior que a coluna da chave `run`**, o que fecha o caso `- run: |` seguido de `uses:` irmão. Dúvida sobre o que é cabeçalho = **varrer**, nunca pular);
2. *palavra*: linha varrida que casa `/\buses\b/i` e **não** casa a forma reconhecida → problema "forma não reconhecida" (arquivo, número da linha, texto aparado a 120 caracteres);
3. *escape*: linha varrida com `\` que não seja linha `run:` de uma só linha → problema "barra invertida" (fecha F16, A1, A2, A3, A5; hoje há 0 barras fora de `run:`). É a única regra que não depende da palavra `uses`, porque a chave escapada nem contém a palavra (D3).

**Protótipo medido** (`sm-b51/proto3.mjs`, **não é a implementação**, só `node:*`): sobre os 5 workflows reais, **36 linhas reconhecidas e 0 problemas**; sobre as 40 variantes da tabela, as 17 marcadas "PASSA hoje" e "reprovar" (P1, P2, P3, F4, F8, F10, F11b, F11c, F12, F14, F15, F16, F17, F18, F19, J4, J5) viram **recusadas**, C1/J2/D4/F20/F23 **aceitas**, F21/F22/F24 recusadas (falso positivo aceito). Casos de bloco `run:` medidos: `- run: |` com `uses:` irmão, `"run": |` com `uses :` irmão, `run: >-` com `{ uses: ... }` irmão e cabeçalho falso em comentário (`- name: X # run: |`) → **todos recusados**; `uses:` dentro do corpo e comentário de linha inteira → aceitos. Saídas em `sm-b51/proto1.txt` e na execução de `proto3.mjs`.

### Alternativas

| | Como | Prós | Contras |
|---|---|---|---|
| **A. Regex mais larga** | `/^\s*(?:-\s+)?["']?uses["']?\s*:\s*(\S+)/` mais um caso para fluxo | pequeno; mesma mensagem de hoje | **Segue aberta por omissão:** cada forma nova (`? uses`, fluxo de várias linhas, escape, caixa) exige outra regex e só se descobre quando alguém a escreve. É a falha que originou a B-51. Não recomendada. |
| **B. Detector de forma não reconhecida (proposta)** | acima | fecha por **construção**: o que não é a forma única reprova, sem enumerar burlas; mesma técnica da trava `upload-artifact` da B-33 (`:400-416`); só `node:*`; falso positivo falha alto (conserto trivial: reescrever a palavra) | falsos positivos aceitos com a palavra `uses` em `name:`, `with:` ou `run:` de uma linha (hoje 0); precisa de um recorte de bloco `run:` (superfície de falha aberta, coberta por autoteste e mutações); não vê o que o parser monta (tag, âncora e alias, ver B-52) |
| **C. Leitor de YAML** | `yaml` ou `js-yaml` para percorrer `jobs.*.steps[*].uses` e `jobs.*.uses` | semântica certa, sem falso positivo de texto; vê escape, fluxo, caixa de graça | **Proibido pela regra 3** (`guardrails-sem-import.test.ts:14`): exige afrouxar o teste de importação, e o `yaml` é dependência de **produção** (`web/package.json:63`) num teste que não pode tocar `src/`. Mesmo assim aliases e merge keys exigem cuidado. Escrever um parser próprio de YAML seria código grande e frágil para um teste de 0,25 d. Não recomendada; se a regra 3 mudar um dia, é nova story. |

### Exceções legítimas

Nenhuma existe hoje (0 `docker://`, 0 local `./`, 0 reutilizável). **Proposta (D4):** nenhuma exceção agora; local `./…`, `docker://…@sha256:<64>` e `jobs.<id>.uses: ./.github/workflows/…` reprovam com a mensagem padrão. Se um dia houver necessidade real, entra uma constante `USES_ALLOWLIST` revisada no PR, com justificativa e teste próprio. A documentação diz que a ação local `./` roda "do mesmo commit" do workflow (não é código externo móvel); por isso é a candidata natural à primeira exceção, mas **ainda não há caso real**, e abrir a exceção sem caso é inventar requisito (Constituição, Artigo IV).

## O que já existe e fica como está

- O teste `AC22` de `:84-91` **não é alterado nem afrouxado** (D6): fica como está e passa a ser acompanhado de um teste novo mais forte. As mensagens de hoje dos controles C0 e F13 continuam saindo.
- A trava `upload-artifact` (`:380-420`) continua; os testes de `:508-588` (N1 a N12, C1 a C6, FP1) e as 19 + 9 mutações da `REL-FIX-007` continuam mortas.
- O item (vii) do comentário de limites (`:625-639`) diz que o escape é "linha B-51 do plano": depois desta story o texto fica desatualizado e é **ajustado só no comentário** (AC9).

## Fronteira com a B-52 (não colidir)

A B-52 (`docs/plano-conclusao-2026-12.md:112`) é um guardrail **novo**, outra regra: "nenhuma âncora (`&nome`) nem alias (`*nome`) em `.github/workflows/*.yml`, fora de comentário e de bloco `run:`", para a burla A9 (passo de upload ancorado no `build` e repetido por `- *extra`). Terá story e PR próprios **depois** desta. Ajustada pelo `@po` (D2, D8): **o recorte de bloco `run:` nasce na B-52, não aqui.**

| | **B-51 (esta)** | **B-52 (depois)** |
|---|---|---|
| Pergunta | toda linha com a palavra `uses` é a forma reconhecida e fixada por SHA? | existe âncora ou alias? |
| Lê | a palavra `uses` em **toda** linha, **inclusive comentário de linha inteira e corpo de `run:`** (iteração 2) | `&nome` e `*nome` fora de comentário e de bloco `run:` (e o que o critério dela disser de `path:`) |
| Mata | P1 a P3, A1, A2, A3, A5, A6, A12 e as outras formas da tabela de fontes | A9 |
| Cria | `usesProblems(file, source)`, o formato do problema (`.github/workflows/<arquivo>:<linha>: <texto aparado>`) e o padrão de autoteste "`ci.yml` real + fonte sintética, em memória" | o recorte "fora de comentário e de corpo de bloco `run:`", porque lá ele é necessário: hoje há `&&`, `*.json` e globs em `run:` e `path:` (o critério da B-52 já diz que não contam) |
| Reutiliza | `withoutComments` não é usado (a regra precisa do número da linha); nada da B-52 | o formato do problema e o padrão de autoteste desta story; `withoutComments` (`:227`) |
| **Não faz** | **não procura `&` nem `*`**; **não pula `run:`**; A9 continua viva (não há `uses` em `e2e-public`) | **não lê `uses`** e **não muda `usesProblems`**: o recorte de `run:` da B-52 **não** pode ser aplicado ao detector de `uses` (abriria o único buraco que esta story evitou; F20 fixado no AC7 derruba essa troca) |

Pontos de contato: (1) A6 (`uses: *up`, âncora no `env:`) morre **aqui**, porque a linha do alias contém a palavra `uses` e não é a forma reconhecida; a B-52 proíbe a âncora em si. (2) Um alias que repete um passo **já fixado** não enfraquece o SHA (o `uses` literal do passo ancorado já passou pela regra); o problema do alias é o contador de upload (B-52). (3) As duas mudam o mesmo arquivo; quem for segundo no `main` rebaseia; recomenda-se **esta primeiro**, porque já está validada e não depende de nada da B-52. (4) A barra invertida fora de `run:` (chave escapada, F16 e E10b) depende do recorte da B-52: vai para a linha **B-70** proposta, depois das duas.

## Critérios de Aceitação

Constantes usadas abaixo (as mesmas que o `@dev` escreve no teste): `SHA = 'd3f86a106a0bac45b974a628896c90dbdf5c8093'` (o de `actions/download-artifact` em `ci.yml:344`), `UP = RASTRO_SHA` (já existe, `:470`), `X = 'actions/download-artifact@v4'`, `OK = \`actions/download-artifact@${SHA}\``, `W = '{ name: extra, path: web/test-results }'`, `R = 'octo/repo/.github/workflows/x.yml'`. "`ci.yml` real" = o texto lido de `.github/workflows/ci.yml`, com as linhas da fonte acrescentadas ao fim, em memória.

1. **AC1 — vermelho primeiro (TDD).** O `@dev` escreve primeiro o autoteste do AC4 a AC7 contra um esqueleto de `usesProblems` que aplica a regra de hoje (a regex de `:88-89`) e registra em "Dev Agent Record" o comando e a saída do vermelho: têm de falhar pelo menos as fontes marcadas "hoje passa" na tabela de fontes (P1, P2, P3, F4, F10, F11b, F11c, F12, F14, F15, F17, F18, F19, J4, J5, E1, E2, E6, A1, A2, A3, A5, A6, e o falso positivo F22). Só então escreve o detector.
2. **AC2 — detector de falha fechada (D1, D2, D3, D4, D5).** Função pura `usesProblems(file, source)` em `ci-workflows.test.ts`, sem import novo (`guardrails-sem-import.test.ts` segue verde). Regra, e só ela (reescrita na iteração 2): para cada linha do texto, (a) **nenhuma linha é pulada** (nem comentário de linha inteira, nem corpo de bloco `run:`, nem `path:`, nem fluxo); (b) linha que contém a palavra `uses` (`/\buses\b/i`) é um problema, **a menos que** case a forma reconhecida `/^ *(?:- )?uses: [A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+@[0-9a-f]{40}(?: +#.*)?$/` **e** contenha a palavra `uses` uma vez só (`/\buses\b/gi`, uma ocorrência). O problema sai com o número da linha (contado a partir de 1) e o texto. Sem regra de barra invertida (D3), sem exceção para `./`, `docker://` ou workflow reutilizável (D4), sem leitura de fluxo ou aspas mesmo com SHA (D5), SHA só em minúsculas (como `:89`).
3. **AC3 — os workflows de hoje passam sem edição.** Teste novo, ao lado do de `:84-91`, nomeado `AC22 (REL-FIX-025): toda linha com a palavra uses é a forma única fixada por SHA`: aplica `usesProblems` a **cada** arquivo de `workflowFiles` (`.yml` e `.yaml`) e exige zero problemas. Hoje são 36 linhas reconhecidas (27, 4, 2, 3 e 0) e 0 problemas (protótipo do `@po`); o teste **não fixa** contagem. `git diff --name-only` não lista nada em `.github/`.
4. **AC4 — cada burla reprova (autoteste em memória).** Para cada fonte do grupo **B** da tabela de fontes, `usesProblems('ci.yml', <ci.yml real + fonte>)` devolve **pelo menos um** problema, e **todos** os problemas apontam linhas da fonte (número maior que o de linhas do `ci.yml` real; nenhuma linha real acusada). A12 do gate da `REL-FIX-016` é A1 em outro job: para uma regra por linha é o mesmo texto e não tem fonte própria.
5. **AC5 — controles verdes (autoteste em memória).** Para cada fonte do grupo **C**, e para o `ci.yml` real sem acréscimo, zero problemas. Cada controle prova que a regra não é "reprovar tudo".
6. **AC6 — mensagem útil e curta.** A falha do teste do AC3 (e do autoteste que a exercita) é uma só asserção cuja mensagem tem, por problema, uma linha `.github/workflows/<arquivo>:<linha>: <linha sem os espaços das pontas, até 120 caracteres>`, e depois este texto fixo: `forma de "uses" não reconhecida (AC22, REL-FIX-025). Conserto: escreva "uses: <dono>/<repo>[/<caminho>]@<SHA de 40 hex minúsculos> # <versão>" em linha própria ("- uses:" na linha do traço também vale), sem aspas, sem espaço antes dos dois-pontos, com um espaço depois deles e fora de { }; nessa linha a palavra "uses" aparece uma vez só. Fora dessa forma, nenhuma linha pode conter a palavra "uses", nem comentário: se ela é só texto (comentário de linha inteira, comentário no fim da linha, name:, with:, run:), troque por outra palavra ou apague o comentário. Ação local (./), imagem docker:// e workflow reutilizável local não têm exceção hoje: para usar um deles, abra uma story que crie a exceção.` Teste (por `assert.throws` sobre o mesmo caminho da asserção do AC3) com P1, P2, P3 e A1: a mensagem contém `.github/workflows/ci.yml:<N+1>: ` (N = linhas do `ci.yml` real; prende o número contado a partir de 1), `Conserto: escreva` e `abra uma story que crie a exceção`; **não** contém `actions/checkout@` (nenhuma linha que não seja problema) e, para A1 (linha de 168 caracteres sem os espaços da ponta), **não** contém o fim da linha (`path: web/test-results } }`). Iteração 2: também F23 (a mensagem contém `.github/workflows/ci.yml:<N+1>: # - uses:` e `nem comentário`) e R1 (contém `.github/workflows/ci.yml:<N+2>: `).
7. **AC7 — falsos positivos fixados (D2; iteração 2).** Para cada fonte do grupo **FP** (F20: `uses: foo` dentro do corpo de `run: |`; F22: `run: echo "this uses node"`; F23: passo comentado `# - uses: …`; E9: a palavra no comentário de versão de uma linha reconhecida), `usesProblems` devolve um problema. É o custo aceito de não pular `run:` (hoje 0 linhas assim); o teste existe para que pular `run:` no futuro seja decisão escrita, e não efeito colateral (mutante X12).
8. **AC8 — nada existente afrouxado (D6).** O teste de `:84-91` fica **idêntico** byte a byte. Nenhum teste removido, pulado (`skip`, `todo`) nem enfraquecido em `ci-workflows.test.ts`; o `@dev` registra antes e depois: testes executados (hoje 68), chamadas `test(` no arquivo (hoje 35) e ocorrências de `assert.` (hoje 128), e os números depois só podem crescer. As mutações da `REL-FIX-016` continuam cobertas pelos testes de hoje, que não mudam. Nenhum workflow editado.
9. **AC9 — comentário de limites (só comentário).** No item (vii) (`:625-639`), a frase "Com escape, a chave precisa escapar também do AC22 (fluxo, `uses :`, chave entre aspas; linha B-51 do plano)" passa a dizer que, depois da `REL-FIX-025`, a chave `uses` legível em qualquer grafia reprova no `AC22`, inclusive escondida em linha que parece comentário ou atrás de CR, e que só a chave escrita com escape em aspas duplas escapa (limite (viii)). Item novo (viii), na linguagem dos anteriores: o que o teste do AC3 lê (**toda** linha com a palavra `uses`, sem diferenciar caixa, **inclusive comentário de linha inteira e corpo de `run:`**; a forma única, com a palavra uma vez só na linha); o falso positivo aceito (a palavra `uses` em comentário de linha inteira ou de fim de linha, inclusive o comentário de versão de uma linha reconhecida, e em `name:`, `with:`, `run:` de uma linha ou de bloco; falha alto); o que **não** lê: chave escrita com escape em aspas duplas (`"u\x73es"`, ou quebra de linha escapada numa chave explícita `?`), que não contém a palavra (proposta B-70 do plano), tag (`!!binary`) e passo inteiro repetido por alias (B-52); a defesa de fundo é `permissions` sem escrita e a revisão do PR; aceitação de cada grafia pelo GitHub Actions não verificada.
10. **AC10 — gate de saída.** Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` verde (68 de hoje mais os novos) e `tests/unit/guardrails/guardrails-sem-import.test.ts` verde. Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." (o arquivo de guardrails não conta para a cobertura, cabeçalho `:1-2`).
11. **AC11 — escopo do diff.** `git diff --name-only` contra a base lista só `web/tests/unit/guardrails/ci-workflows.test.ts`, esta story e o gate do `@qa`. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `.aiox-core/`.
12. **AC12 — CI e fecho.** CI do PR verde nos 9 checks obrigatórios (`REQUIRED_CHECKS`, `ci-workflows.test.ts:18-28`). O orquestrador registra no Change Log o run do PR e o do `main`, anota no gate da `REL-FIX-016` o fechamento da parte A1, A2, A3, A5, A6 e A12 do TEST-RF16-01 (A9 segue aberta até a B-52), atualiza a linha B-51 do plano e acrescenta a linha B-70 ("Texto proposto para o plano").
13. **AC13 — vermelho da iteração 2.** Ver "Decisão do `@po` sobre o gate (iteração 2)": antes de mudar a regra, as fontes novas e a mudança de grupo de F23 e E9 rodam contra a cabeça `fd2334b`, e falham pelo menos Q17, Q17b, Q11, Q11c, Q11d, R1, R2, F23 e E9; comando e saída no "Dev Agent Record". Depois, K1 a K7 mortos e X1 a X14 refeitos.

### Fontes sintéticas (texto exato; cada linha é um elemento do array)

Grupo **B** (burla: tem de reprovar), **FP** (falso positivo fixado: tem de reprovar), **C** (controle: tem de passar). Coluna "hoje": resultado da regex de `:88-89` sobre `ci.yml` real + fonte, medido pelo `@po` em memória (`po-b51/fontes-saida.txt`) e, para C0, P1, P2, P3, A1, A2, A3, A5 e A6, também pelo teste real numa cópia do `ci.yml` (`po-b51/harness-saida.txt`).

```ts
// [id, grupo, hoje, linhas]
['P1',   'B',  'passa', [`      - uses : ${X}`]],
['P2',   'B',  'passa', [`      - { name: X, uses: ${X} }`]],
['P3',   'B',  'passa', [`      - "uses": ${X}`]],
['F4',   'B',  'passa', [`      - 'uses': ${X}`]],
['F5',   'B',  'morre', ['      - name: X', '        uses:', `          ${X}`]],
['F6',   'B',  'morre', ['      - name: X', `        uses: "${X}"`]],
['F10',  'B',  'passa', ['      - name: X', '        ? uses', `        : ${X}`]],
['F11b', 'B',  'passa', ['      - {', '          name: X,', `          uses : ${X}`, '        }']],
['F11c', 'B',  'passa', [`      - { name: X, uses: ${X},`, '          if: true }']],
['F12',  'B',  'passa', [`      - {uses: ${X}}`]],
['F13',  'B',  'morre', [`      - uses: ${X} # ${SHA}`]],
['F14',  'B',  'passa', [`      -   uses : ${X}`]],
['F15',  'B',  'passa', ['      - name: X', `        Uses: ${X}`]],
['F17',  'B',  'passa', [`      - { name: X, uses: "actions/download\\x2dartifact@${SHA}" }`]],
['F18',  'B',  'passa', [`      - { name: X, uses: ${OK} }`]],
['F19',  'B',  'passa', [`      - "uses": ${OK}`]],
['J1',   'B',  'morre', ['  reutilizavel:', `    uses: ${R}@v1`]],
['J4',   'B',  'passa', [`  reutilizavel: { uses: ${R}@v1 }`]],
['J5',   'B',  'passa', ['  reutilizavel:', `    "uses": ${R}@v1`]],
['D1',   'B',  'morre', ['      - uses: docker://alpine:3.19']],
['D3',   'B',  'morre', ['      - uses: ./.github/actions/x']],
['D5',   'B',  'morre', [`      - uses: actions/download-artifact@${SHA.slice(0, 39)}`]],
['E1',   'B',  'passa', [`      -   uses: ${OK}`]],
['E2',   'B',  'passa', [`      - uses:  ${OK}`]],
['E3',   'B',  'morre', [`      - uses: ${OK}"x`]],
['E4',   'B',  'morre', [`      - uses: ${OK},`]],
['E5',   'B',  'morre', [`      - uses: ${OK}#v4.3.0`]],
['E6',   'B',  'passa', [`      - uses : ${OK}`]],
['A1',   'B',  'passa', [`      - { name: Extra, uses: "actions/upload\\x2dartifact@${UP}", if: "\${{ !cancelled() }}", with: ${W} }`]],
['A2',   'B',  'passa', [`      - uses : "actions/upload\\x2dartifact@${UP}"`]],
['A3',   'B',  'passa', [`      - "uses": "actions/upload\\u002dartifact@${UP}"`]],
['A5',   'B',  'passa', ['      - { name: Extra, uses: "actions/upload-\\', `          artifact@${UP}", if: "\${{ !cancelled() }}", with: ${W} }`]],
['A6',   'B',  'passa', ['  extra:', '    runs-on: ubuntu-latest', '    env:', `      UP: &up actions/upload-artifact@${UP}`, '    steps:', `      - { name: Extra, uses: *up, with: ${W} }`]],
['F20',  'FP', 'morre', ['      - name: X', '        run: |', '          echo ok', '          uses: foo']],
['F22',  'FP', 'passa', ['      - name: X', '        run: echo "this uses node"']],
['C1',   'C',  'passa', [`      - uses: ${OK} # v4.3.0`]],
['C1b',  'C',  'passa', ['      - name: X', `        uses: ${OK} # v4.3.0`]],
['J2',   'C',  'passa', ['  reutilizavel:', `    uses: ${R}@${SHA}`]],
['D4',   'C',  'passa', ['      - name: X', `        uses: octo/repo/sub/dir@${SHA}`]],
['F23',  'FP', 'passa', [`      # - uses: ${X}`]],          // iteração 2: era C
['E9',   'FP', 'passa', [`      - uses: ${OK} # v4.3.0, uses ok`]],  // iteração 2: era C
// iteração 2: Q17, Q17b, Q11, Q11c, Q11d, R1 a R6 e C2, texto em "Decisão do @po sobre o gate (iteração 2)"
```

A1, A2, A3, A5 e A6 são as burlas do gate da `REL-FIX-016` (`:194-226`) com o texto concreto (o gate escreve `<SHA>` e `{...}`); conferido pelo `@po` com PyYAML 6.0.3 que o parser lê, em cada uma, um passo com `uses = actions/upload-artifact@<UP>` (`po-b51/chk-saida.txt`). Fora da tabela de propósito (D7): F7 e F11 (mesma regra de F6 e F11b), F8, F9 e F25 (YAML inválido), F21 e F24 (falso positivo igual ao F22), J3 e D2 (mesma regra de D3 e D1), D6 (maiúsculas; mesma regra de D5), F16 e E10b (resíduo declarado, B-70).

## Mutações e provas obrigatórias

Duas camadas, como na `REL-FIX-016`: (1) **teste permanente em memória** (`@dev`): a tabela de fontes (AC4 a AC7); (2) **mutação em cópia de trabalho** (`@qa`): uma por vez, com o comando do AC10, **desfeita** com `git checkout -- .github/workflows/<arquivo>` (`git status` limpo no fim), nunca commitada, para provar que os arquivos reais chegam ao detector pelo mesmo caminho.

**A. Em cópia de workflow (o `@qa`):** P1 e A1 no fim do `ci.yml`; P2 no fim do `deploy-edge-function.yml` (prova que o laço lê os outros arquivos, não só o `ci.yml`); C1 no fim do `ci.yml` (controle verde). As três burlas têm de derrubar o teste do AC3 com a mensagem do AC6, e o teste de `:84-91` segue morrendo no C0 como hoje.

**B. Mutantes do detector (o `@dev` e o `@qa`, um por vez; cada um derruba pelo menos um teste).** Ensaiados pelo `@po` no protótipo em memória (`po-b51/mutantes-saida.txt`): todos mortos pelas fontes indicadas.

| Id | Mutante | Morto por |
|---|---|---|
| X1 | tirar a flag `i` de `/\buses\b/i` | F15 |
| X2 | trocar `/\buses\b/i` por `/uses:/i` | P1, P3, F4, F10, F14, F19, J5, A2, A3, F22 |
| X3 | `{40}` → `{39,40}` no SHA | D5 |
| X4 | forma reconhecida sem `$` | E3, E4, E5 |
| X5 | ` +#` → ` *#` no comentário de fim de linha | E5 |
| X6 | ignorar toda linha que tenha `#` em qualquer posição | F13, E5 |
| X7 | aceitar a chave entre aspas (`["']?uses["']?`) | F19 |
| X8 | aceitar espaço antes dos dois-pontos (`uses\s*:`) | E6 |
| X9 | `(?:- )?` → `(?:-\s+)?` | E1 |
| X10 | `uses: ` → `uses:\s*` | E2 |
| X11 | aceitar valor `docker://` ou `./` | D1, D3 |
| X12 | pular corpo de bloco `run:` (qualquer recorte) | F20 |
| X13 | número da linha contado a partir de 0 | AC4 (todas as fontes de uma linha) e AC6 (`:<N+1>:`) |
| X14 | mensagem sem número da linha, sem `Conserto`, sem a frase da exceção ou sem aparar a 120 | AC6 |

## Tarefas

- [x] 1. `@po` valida a story e decide D1 a D8 (feito; ver "Decisões do `@po`").
- [x] 2. `@dev` (TDD, AC1): registrar as contagens de antes (AC8); escrever as constantes, a tabela de fontes e os testes do AC4 a AC7 contra um esqueleto de `usesProblems` com a regra de hoje; rodar e registrar o vermelho, **sem tocar workflow**.
- [x] 3. `@dev`: implementar a regra do AC2, a mensagem do AC6 e o teste do AC3 sobre os arquivos reais.
- [x] 4. `@dev`: comentário de limites (AC9); comandos do AC10; `git diff --name-only` (AC11); contagens de depois (AC8); File List e Dev Agent Record.
- [x] 5. `@qa`: camada A (cópias desfeitas) e mutantes X1 a X14; gate em `docs/qa/gates/REL-FIX-025-*.yml`.
- [x] 6a. `@po`: decisão sobre o gate (iteração 2), saída (a).
- [x] 6b. `@dev` (iteração 2): a lista fechada de "Decisão do `@po` sobre o gate (iteração 2)" (AC2, AC4 a AC7, AC9, AC13; K1 a K7).
- [ ] 6c. `@qa`: reabre o gate (iteração 2).
- [ ] 6. Orquestrador: PR, CI, fecho no gate da `REL-FIX-016` e no plano (AC12).

## Riscos

- **RISK-B51-01, falso positivo por `uses` em texto.** `name:`, `with:`, `run:` (de uma linha **ou corpo de bloco**, D2) ou comentário no fim de uma linha não reconhecida com a palavra `uses` reprova (F20, F21, F22, F24). Hoje são 0 (conferido pelo `@po`: as 36 linhas com a palavra são as 36 reconhecidas). Aceito: falha alto, a mensagem manda trocar a palavra; é o mesmo padrão do FP1 da `REL-FIX-016` (`:625-639`).
- **RISK-B51-02, falso positivo em `run:`.** Resolvido pelo `@po` (D2): nada é pulado além do comentário de linha inteira; a palavra `uses` em `run:` reprova e o conserto é trocar a palavra. Sem regra de barra invertida (D3), os 34 `\` de hoje (todos em `run:`) não contam.
- **RISK-B51-03, o recorte de bloco `run:`.** Eliminado pelo `@po` (D2): esta story não cria recorte; o detector não tem superfície de pulo além do comentário de linha inteira. O mutante X12 (pular `run:`) é morto pelo F20.
- **RISK-B51-04, o formato que o Dependabot grava.** O Dependabot reescreve as linhas `uses:` (`.github/dependabot.yml:4`). A forma reconhecida aceita qualquer ` +#...` depois do SHA, que é o formato dos 36 de hoje. **Não conferi** que o Dependabot nunca grave `@<SHA>#v` (sem espaço) ou outra forma; se gravar, o teste vai reprovar o PR do Dependabot com a mensagem do AC6 (falha alto, conserto de um espaço).
- **RISK-B51-05, fim de linha CRLF.** Um arquivo com `\r` não casa a forma reconhecida (o `.` não pega `\r`) e reprovaria todas as linhas. Hoje 0 `\r` (`grep -c`); falha alto e o conserto é converter para LF. Não tratado de propósito.
- **RISK-B51-06, resíduo conhecido.** Chave escrita com escape em aspas duplas (F16 `"u\x73es": …` e E10b, chave explícita `? "u\` com `ses"` na linha seguinte): YAML válido (PyYAML lê `uses`), não contém a palavra e **continua passando** depois desta story (protótipo do `@po`, `po-b51/harness-saida.txt`); vai para a linha B-70 proposta, que depende do recorte de `run:` da B-52. Chave que o parser monta sem escrever a palavra nem `\` (tag `!!binary`, merge key `<<: *a` apontando para mapa que **já** passou pela regra) continua fora do alcance de um teste de texto. Para o SHA isso não enfraquece nada (todo `uses` literal já foi checado); o efeito sobre contagem de upload é da B-52. Declarado no item (viii) (AC9).
- **RISK-B51-07, o Actions aceita cada forma?** Não conferido (ver abaixo). Reprovar uma forma que o Actions recusa de qualquer jeito (F8, F9, F25 são YAML inválido pelo PyYAML) é inofensivo; deixar passar uma que ele aceite é o risco. A regra reprova **todas**, por isso não depende da resposta.
- **RISK-B51-08, conflito de arquivo com a B-52.** Ver "Fronteira com a B-52".

## Fora de escopo

- **B-52 (âncora e alias):** nenhuma regra por `&` ou `*` nesta story; A9 segue viva. O recorte de bloco `run:` nasce na B-52 (D8), não aqui.
- **Chave escapada (F16, E10b) e regra da barra invertida:** linha B-70 proposta (D3).
- Mudar qualquer workflow, `.github/dependabot.yml`, `.github/rulesets/main.json` ou permissões.
- A trava `upload-artifact` e as mutações vivas da `REL-FIX-007` (INFO-RF7-03).
- Exceções (`./`, `docker://`, reutilizável local): ver D4; nenhuma agora.
- Upload por outro meio em `run:` (`gh`, `curl`) e ação de outro nome que suba arquivo: limite (vii), defesa no AC7 da `REL-FIX-007` e `permissions` sem escrita.
- Conferir se a ação de terceiros, **mesmo fixada por SHA**, é confiável, ou se o SHA pertence ao repositório pretendido (um SHA de fork): fora do alcance de teste de texto.
- Ler YAML de verdade (alternativa C): exigiria mudar a regra 3 e o teste de importação.
- Qualquer outro arquivo de guardrail.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`")

- **D1 — Abordagem.** *Proposta:* **B** (detector de forma não reconhecida, falha fechada, só `node:*`). Alternativas A (regex mais larga) e C (leitor de YAML) com prós e contras na seção "Alternativas"; A reabre a lacuna, C é proibida pela regra 3 sem afrouxar o teste de importação.
- **D2 — Pular o corpo de `run:`?** O plano (linha B-52) e a missão falam em "fora de comentário e de bloco `run:`"; a linha **B-51** só exclui comentário de linha inteira. *Proposta:* pular só corpo de bloco `run:` com cabeçalho estrito e coluna da chave (RISK-B51-03), porque `run:` com shell em prosa ou comentário (`# usa jq`, `# this uses ...`) é o primeiro falso positivo previsível e o recorte será reaproveitado na B-52. *Alternativa mais segura:* não pular nada (zero superfície aberta; hoje 0 falso positivo); o custo é a primeira reprovação em `run:` acusar uma palavra inocente. Vale a mesma decisão para a B-52.
- **D3 — Regra da barra invertida.** *Proposta:* incluir (fecha F16, A1, A2, A3, A5 e a chave escapada, que a B-51 do plano cobre só pelo **valor**: o plano diz "valor sem aspas, barra invertida nem alias"; a **chave** escapada `"u\x73es"` não estava na lista A1 a A12 e passa hoje, F16). Hoje há 0 `\` fora de `run:`. *Alternativa:* não incluir e registrar F16 como resíduo no item (viii).
- **D4 — Exceções.** *Proposta:* nenhuma; `./`, `docker://` (com ou sem `@sha256:`) e `jobs.<id>.uses` local reprovam (J3, D2, D3) até haver caso real, com `USES_ALLOWLIST` revisada no PR quando houver. *Alternativa:* aceitar já `docker://…@sha256:<64 hex>` (digest imutável, o projeto já fixa imagens por digest em `ci.yml:282, 288, 294`); não há uso hoje.
- **D5 — Formas fixadas por SHA em outra grafia.** *Proposta:* reprovar F18 (fluxo com SHA), F19 (chave entre aspas com SHA), `uses:` com o valor na linha seguinte e `-   uses:`, porque a forma é **única** e a mensagem diz como reescrever; o plano diz "lida e fixada por SHA", e ler fluxo e aspas reabriria o problema. *Alternativa:* ler o fluxo de uma linha `{ ..., uses: x@SHA }` e aceitar (mais regex, mais superfície).
- **D6 — O `AC22` antigo (`:84-91`).** *Proposta:* **manter inalterado** e acrescentar o teste novo ao lado (nenhuma asserção afrouxada, revisão simples); na prática os dois rodam e o novo é o mais forte. *Alternativa:* substituir o corpo do teste de `:84-91` pelo detector (um teste só, mas o diff mexe num teste existente e o `@qa` precisa provar que nada afrouxou).
- **D7 — Estimativa.** O plano diz 0,1 d. *Proposta:* **0,25 a 0,3 d** (palpite, não medido), por causa do recorte de `run:`, do autoteste e das mutações B. Se o `@po` preferir 0,1 d, a saída é D2 = "não pular nada" e D3 = "não incluir", cortando AC7 e X7 a X12.
- **D8 — Ordem e dono do recorte.** *Proposta:* esta story primeiro, criando `linhasForaDeComentarioERun`; a B-52 reutiliza. *Alternativa:* a B-52 primeiro e esta reutiliza; só vale se a B-52 não passar a depender de decisão D2 própria.

## Validação do `@po`

**Veredito: GO, 8/10** (Pax, 2026-12-07, worktree `local/b51` em `cebe4bc` sobre `1c67568`, checklist de 10 pontos do `validate-next-story`). Nota dada ao rascunho; as correções já estão aplicadas acima. Status: `Draft` → `Ready`. Evidências fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/po-b51/` (`variantes.py`, `variantes-saida.txt`, `chk.py`, `chk-saida.txt`, `harness.mjs`, `harness-saida.txt`, `fontes.mjs`, `fontes-saida.txt`, `mutantes.mjs`, `mutantes-saida.txt`, `po-variantes.json`; cópia da árvore por `git archive HEAD` em `po-b51/tree`). A árvore do worktree não foi tocada (`git status` limpo antes do commit desta story).

### Conferido por leitura (`cebe4bc`)

- `ci-workflows.test.ts:85-92` (a story diz `:84-91`; a linha 84 é a em branco antes do `test(`, diferença sem efeito): `matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)/gm)` em `:88` e `/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/` em `:89`; linha que a regex não acha não gera falha. Confere.
- `:13` `workflowFiles`, `:194` (checkout), `:227` `withoutComments`, `:400-401` e `:416` (contador do upload), `:625-639` item (vii), `:662` `usesAction`, `:667-679` `stepsUsing`: conferem. `:508-588` é aproximado (mutações em `:513-533`, controles em `:574-589`); sem efeito.
- `guardrails-sem-import.test.ts:14` `ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/`; rodado no worktree, sem mudança: 3/3. `docs/qa/estrategia-de-testes-e-cobertura.md:117` (regra 3), `web/package.json:63` (`yaml`), `web/src/lib/blog.ts:3`: conferem.
- Linhas B-51 e B-52 em `docs/plano-conclusao-2026-12.md:111-112`; gate da `REL-FIX-016`, A1 a A12 em `:194-226` e TEST-RF16-01 em `:326-345`: conferem. O gate escreve as burlas com `<SHA>` e `{...}`: não há "texto exato" a copiar (corrigido no AC4: a story agora traz o texto concreto).

### Conferido por execução (Node 22.23.5; cópia da árvore; `ci.yml` da cópia restaurado no `finally`, conferido igual ao original)

| Afirmação da story | Resultado do `@po` |
|---|---|
| Linha de base 68/68 | 68/68 (arquivo inteiro); `AC22` isolado 1/1 |
| As três formas do plano passam, o controle morre | P1, P2, P3: `AC22` isolado PASSA, arquivo 68/68; C0: MORRE, 67/68 (só o `AC22`); C1: 68/68 |
| A1, A2, A3, A5 e A6 do gate passam hoje | as cinco PASSAM, 68/68; PyYAML lê em cada uma um passo com `uses = actions/upload-artifact@<SHA>` |
| F16 (chave escapada) passa hoje | PASSA, 68/68; E10b (chave explícita com quebra escapada, nova do `@po`) também |
| 36 `uses`, uma forma só, 27/4/2/3/0 | 36 linhas com a palavra (sem diferenciar caixa, `grep -iwc`), 36 também como substring; as 36 casam `^        uses: <dono>/<repo>@<40 hex> # <versão>$`; 0 espaço no fim de linha, 0 `\r` |
| Nenhuma linha de `run:` com a palavra `uses` | **0**: as 36 linhas com a palavra são as 36 reconhecidas (D2) |
| 34 `\`, todas em `run:` | 34 linhas com `\`, todas em corpo de bloco `run:` ou em `run:` de uma linha (script do `@po`); nenhuma chave entre aspas duplas com `\` |
| Regra decidida (AC2) nos arquivos reais | 36 reconhecidas, 0 problemas |
| Regra decidida nas fontes da tabela | grupo B (33 fontes) e FP (2) recusados, com todas as linhas acusadas dentro da fonte; grupo C (6) aceito; F16 e E10b aceitas (resíduo, B-70) |
| Mutantes X1 a X14 | todos mortos no protótipo pelas fontes indicadas; o X8 só morre com a fonte E6, acrescentada pelo `@po` |

### Divergências achadas (corrigidas na story)

1. **AC3 do rascunho reprovaria os arquivos de hoje:** "cada arquivo com passos tem pelo menos uma linha reconhecida", mas `supabase-keep-alive.yml` tem `steps:` (`:22`) e nenhum `uses`. Piso retirado (sem recorte, ele não protege nada que as fontes B não protejam).
2. **AC4 pedia "o texto exato do gate"**, que não existe (o gate usa `<SHA>` e `{...}`). A story agora traz as fontes com texto concreto e constantes.
3. **Mutantes X13 (varrer só o `ci.yml`) e X14 (não afirmar `[]`) do rascunho não são matáveis por teste** com os arquivos reais limpos: são provas da camada A (cópia de workflow), não mutantes. Viraram a camada A (P2 no `deploy-edge-function.yml`).
4. **D2 e D3 do rascunho eram dependentes e o texto não dizia:** sem pular `run:`, a regra da barra invertida reprovaria as 34 linhas reais. Decididas juntas.
5. A forma reconhecida do rascunho (`- +`, `uses:` com qualquer espaço depois) aceitava `-   uses:` e `uses:  x`, ao contrário da própria D5 ("forma única"). Apertada para um espaço (AC2; fontes E1, E2).

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Diz o guardrail, o que muda e a linha do plano. |
| 2 | Descrição completa | 1 | Mecanismo com arquivo:linha, 40 variantes medidas, linguagem simples para o dono; conferido. |
| 3 | ACs testáveis | 0,5 | AC3 reprovaria o `supabase-keep-alive.yml`; AC4 pedia texto que não existe; dois mutantes não matáveis. Corrigidos. |
| 4 | Escopo (dentro e fora) | 1 | Só o arquivo de teste; nada em `.github/`; AC11. |
| 5 | Dependências | 1 | B-33 mesclada; nenhuma dependência aberta; B-52 depois. |
| 6 | Estimativa | 0,5 | 0,25 a 0,3 d contra 0,1 d do plano, por desenho além do pedido. Resolvido em D7 (0,1 d). |
| 7 | Valor | 1 | Repositório público; guardrail de cadeia de suprimentos aberto por omissão; A1 a A12 do gate dependem dele. |
| 8 | Riscos | 1 | Completos e honestos (inclusive o Dependabot e o CRLF); reescritos para as decisões. |
| 9 | Definição de pronto | 1 | AC8, AC10, AC11, AC12. |
| 10 | Alinhamento com a fonte | 0 | O rascunho criava o recorte de `run:` (pedido da B-52, não da B-51) e uma regra de barra invertida que a linha B-51 não pede e que, sem o recorte, não cabe. Resolvido em D2, D3 e D8. |

**Nota: 8/10. Veredito: GO** (≥ 7). Sem perguntas para o dono: nenhuma decisão desta story muda o que o site faz ou mostra.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` em "Decisões abertas".

- **D1 → abordagem B (detector de forma não reconhecida), reduzida a uma regra.** Comentário de linha inteira fora; toda outra linha com a palavra `uses` tem de ser a forma única (AC2). A (regex mais larga) segue aberta por omissão; C (leitor de YAML) exige afrouxar o teste de importação, o que é proibido. A regra fecha por construção, sem enumerar burlas.
- **D2 → não pular nada além do comentário de linha inteira; o recorte de `run:` nasce na B-52.** *(Revista na iteração 2: nem o comentário é pulado; ver "Decisão do `@po` sobre o gate (iteração 2)".)* Medido: 0 linhas de `run:` (de uma linha ou de bloco) com a palavra `uses` nos 5 workflows. Pular `run:` seria a única superfície aberta do detector (cabeçalho mal reconhecido = linhas puladas) para evitar um falso positivo que hoje não existe e que, se aparecer, falha alto com o conserto "troque a palavra". Na B-52 o recorte é necessário de fato (há `&&`, `*.json` e globs em `run:` e `path:` hoje, e o critério dela já os exclui), então nasce lá, com o desenho e as provas que aquela story pedir. F20 e F22 ficam fixados como falso positivo (AC7) para que pular `run:` aqui seja decisão escrita.
- **D3 → sem regra de barra invertida nesta story; chave escapada vai para a B-70.** Sem o recorte de `run:` (D2), a regra reprovaria as 34 `\` de hoje. Não é necessária para o que a linha B-51 pede: A1, A2, A3 e A5 (valor escapado) e F17 morrem pela palavra `uses` na linha. O que sobra é a **chave** escapada (F16, E10b), que não contém a palavra; não está nas burlas do gate nem na linha B-51, exige intenção, e o arquivo já aceita resíduo igual no limite (v) (G1). Declarada no item (viii) (AC9) e proposta como B-70, depois da B-52.
- **D4 → nenhuma exceção.** Sem caso real (0 `docker://`, 0 `./`, 0 workflow reutilizável). `./`, `docker://` (com ou sem digest) e reutilizável local reprovam (D1, D3 da tabela). A mensagem diz o que fazer: "abra uma story que crie a exceção" (AC6, conferido no teste). Nenhuma constante `USES_ALLOWLIST` agora.
- **D5 → forma única, sem ler fluxo nem aspas, mesmo com SHA.** F18, F19, E1 (`-   uses:`), E2 (dois espaços), E6 (`uses :` com SHA) e F5 (valor na linha seguinte) reprovam; SHA só em minúsculas, como `:89`. Ler fluxo e aspas é o que reabre a enumeração; o conserto é reescrever, uma linha. Os 36 de hoje já estão na forma.
- **D6 → o teste de `:84-91` fica idêntico; o novo vai ao lado.** Nenhum teste removido, pulado nem afrouxado; contagens de antes e depois no AC8 (68 testes, 35 `test(`, 128 `assert.`), que só podem crescer.
- **D7 → 0,1 d, a do plano.** Com D2 e D3, sai o recorte, a regra da barra, o AC7 de bloco e os mutantes de recorte; sobra uma função de cerca de dez linhas, uma tabela de 41 fontes de uma linha cada e o comentário. Palpite, não medido.
- **D8 → esta story primeiro, e ela não cria recorte.** A B-52 cria o recorte de `run:` e reutiliza daqui o formato do problema e o padrão de autoteste; não pode aplicar o recorte ao detector de `uses` (o F20 derruba isso). Quem for segundo no `main` rebaseia.

### O que o `@po` não conferiu

- Se o GitHub Actions aceita cada grafia da tabela, se trata `Uses` como `uses`, e o que faz com `./x@<40 hex>` (a forma reconhecida aceita esse valor, como a regex de `:89` já aceita hoje, porque `.` está na classe do dono; não é código de terceiros, e não há caso real).
- Se o Dependabot grava sempre ` # <versão>` depois do SHA (RISK-B51-04).
- `npm test`, `lint` e `typecheck` (nenhum código mudou nesta etapa); o teste de guardrails só isolado, na cópia.
- O protótipo é JavaScript em memória, não a implementação; o `@dev` escreve a versão TypeScript e o `@qa` refaz os mutantes.
- As variantes do `@sm` fora da tabela final (F7, F8, F9, F11, F21, F24, F25, J3, D2, D6) só por leitura de `sm-b51/run1.txt` e pelo protótipo do `@po`.

## Decisão do `@po` sobre o gate (iteração 2)

Pax (`@po`), 2026-12-07, sobre o gate `docs/qa/gates/REL-FIX-025-guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.yml` (CONCERNS, condição COND-RF25-02), na cabeça `fd2334b`. Evidências fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/po-b51/iter2/` (`iter2.mjs` e `iter2-saida.txt`: três versões da regra, cada uma com nove variantes, aplicadas a uma cópia do teste e do `ci.yml`; `full.mjs` e `full-saida.txt`: arquivo inteiro com a regra decidida; `fontes2.mjs` e `fontes2-saida.txt`: fontes novas e mutantes K1 a K8 em memória). Teste e `ci.yml` da cópia restaurados no `finally` (conferido igual ao original). A árvore do worktree não foi tocada.

### Decisão: (a), corrigir nesta story e reabrir o gate

O orquestrador tem razão, e o `@qa` também: um guardrail feito para falhar fechado não pode ser mesclado com uma burla medium conhecida, YAML válido nos dois analisadores, quando o conserto é uma linha. **A D2 muda:** o pulo do comentário de linha inteira era a única superfície de pulo que sobrou, e foi justamente por ela que a TEST-RF25-01 passou. A regra fica mais simples do que era: **nenhuma linha é pulada.** Status: volta a **InProgress**.

**Conferido por execução (cópia da árvore em `fd2334b`, Node 22.23.5):**

| Variante (acrescentada ao fim do `ci.yml` da cópia) | Lida pelo PyYAML 6.0.3 / yaml 2.9.0 | Cabeça `fd2334b` | Conserto do `@qa` | Regra decidida |
|---|---|---|---|---|
| Q17 (linha "comentário" que continua um texto entre aspas duplas em fluxo) | `actions/download-artifact@v4` / idem | AC3 **passa** | reprova | reprova |
| Q17b (idem, aspas simples) | idem / idem | **passa** | reprova | reprova |
| Q11, Q11c, Q11d (comentário + CR, U+2028 ou U+0085 + `- uses : …@v4`) | `…@v4` / o passo não existe (YAML 1.2) | **passa** | reprova | reprova |
| **R1** (nova do `@po`: linha que **parece** a forma única, com o resto escondido no comentário de fim de linha: `uses: <OK> # ", uses: …@v4 }`, continuação de texto entre aspas duplas em fluxo) | `actions/download-artifact@v4` / idem | **passa** | **passa** | reprova |
| **R2** (R1 com aspas simples) | idem / idem | **passa** | **passa** | reprova |
| R3 (`uses: <OK>` + CR + `- uses : …@v4`) | `…@v4` / erro de leitura | reprova | reprova | reprova |
| nenhuma (os 5 workflows reais) | n/a | 122/122 | 121/122 (cai só o F23) | 120/122 (caem só F23 e E9, que viram falso positivo fixado) |

Leitura: o conserto do `@qa` faz o que o gate diz (fecha Q17, Q17b, Q11, Q11c e Q11d; os workflows reais continuam passando; só o F23 cai). Mas **não fecha a classe**: a mesma linha de continuação, escrita para parecer a forma única, esconde o segundo `uses` dentro do comentário de fim de linha (R1, R2), e passa no conserto. Por isso a regra decidida tem uma segunda metade: **a linha da forma única só pode conter a palavra `uses` uma vez.** Toda chave `uses` legível escrita no texto é uma ocorrência da palavra; como nenhuma linha é pulada e a linha reconhecida só admite uma ocorrência, qualquer segunda chave legível, escondida onde for, reprova. Sobra só a chave que **não** tem a palavra (escape, B-70).

**Linhas dos 5 workflows reais que o conserto reprovaria:** nenhuma. Comentários de linha inteira hoje: 82 (54, 11, 5, 4 e 8), **0** com a palavra `uses`; linhas com a palavra duas vezes ou mais: **0**; comentários de fim de linha das 36 linhas reconhecidas: só a versão (`# v4.3.1` e semelhantes), sem a palavra.

### O que muda nos ACs (já reescrito acima e na tabela de fontes)

- **AC2:** (a) **nenhuma linha é pulada**, nem comentário de linha inteira; (b) linha com a palavra `uses` é problema, a menos que case a forma reconhecida **e** tenha a palavra uma vez só. A forma reconhecida não muda.
- **AC4:** fontes novas do grupo B: Q17, Q17b, Q11, Q11c, Q11d (do gate), R1 a R3 (desta decisão) e R4 a R6 (a TEST-RF25-03 entra **agora**: são três linhas e matam três mutantes vivos; não há motivo para esperar a B-70).
- **AC5:** F23 e E9 saem dos controles; entra **C2** (comentário de linha inteira **sem** a palavra), para provar que a regra não reprova todo comentário.
- **AC6:** a mensagem ganha a frase do comentário (texto abaixo) e o teste da mensagem passa a incluir F23 e R1.
- **AC7:** F23 (`# - uses: …`, passo comentado) e E9 (a palavra no comentário de versão de uma linha reconhecida) viram **falso positivo fixado**: reprovam, e é de propósito. Hoje não há nenhum nos workflows reais. O conserto é apagar o passo comentado ou tirar a palavra do comentário; quem precisar guardar um passo comentado escreve a referência sem a palavra.
- **AC9:** a frase do item (vii) passa a ser verdadeira (DOC-RF25-01): "depois da REL-FIX-025, a chave `uses` legível em qualquer grafia reprova no AC22, inclusive escondida em linha que parece comentário ou atrás de CR; só a chave escrita com escape em aspas duplas escapa". O item (viii) troca "fora de comentário de linha inteira" por "toda linha, inclusive comentário de linha inteira e corpo de `run:`", diz que a linha da forma única só admite a palavra uma vez (e que por isso o comentário de versão não pode contê-la), e acrescenta o comentário (de linha inteira ou de fim de linha) aos falsos positivos aceitos.
- **AC13 (novo):** vermelho da iteração 2. Antes de mudar a regra, o `@dev` roda o arquivo com as fontes novas e a mudança de grupo de F23 e E9 e registra em "Dev Agent Record" o vermelho. Têm de falhar pelo menos Q17, Q17b, Q11, Q11c, Q11d, R1 e R2 (passam na cabeça) e F23 e E9 (como FP, hoje aceitos). R3 a R6 já reprovam na cabeça: entram para prender o comportamento e matar mutantes.

### Mensagem quando a linha reprovada é um comentário

A linha aparece como qualquer outra: `.github/workflows/ci.yml:<linha>: # - uses: actions/download-artifact@v4`. O texto fixo do AC6 passa a ser, letra a letra:

`forma de "uses" não reconhecida (AC22, REL-FIX-025). Conserto: escreva "uses: <dono>/<repo>[/<caminho>]@<SHA de 40 hex minúsculos> # <versão>" em linha própria ("- uses:" na linha do traço também vale), sem aspas, sem espaço antes dos dois-pontos, com um espaço depois deles e fora de { }; nessa linha a palavra "uses" aparece uma vez só. Fora dessa forma, nenhuma linha pode conter a palavra "uses", nem comentário: se ela é só texto (comentário de linha inteira, comentário no fim da linha, name:, with:, run:), troque por outra palavra ou apague o comentário. Ação local (./), imagem docker:// e workflow reutilizável local não têm exceção hoje: para usar um deles, abra uma story que crie a exceção.`

O teste do AC6 confere, além do que já confere: para F23, que a mensagem contém `.github/workflows/ci.yml:<N+1>: # - uses:` e `nem comentário`; para R1, que contém `.github/workflows/ci.yml:<N+2>: ` (a linha de continuação, não a primeira).

### Fontes sintéticas novas e mudadas (texto exato; mesmas constantes do AC; cada string é um elemento do array)

`\r`, ` ` e `\u0085` são escapes do TypeScript dentro de **um único elemento**: o caractere fica no meio da linha e o `split('\n')` do detector não o separa, que é o ponto da burla.

```ts
// [id, grupo, regex antiga (:88-89), linhas]
['Q17',  'B',  'passa', ['      - { name: "Extra', `          # ", uses: ${X} }`]],
['Q17b', 'B',  'passa', ["      - { name: 'Extra", `          # ', uses: ${X} }`]],
['Q11',  'B',  'passa', [`      # nota\r      - uses : ${X}`]],
['Q11c', 'B',  'passa', [`      # nota       - uses : ${X}`]],
['Q11d', 'B',  'passa', [`      # nota\u0085      - uses : ${X}`]],
['R1',   'B',  'passa', ['      - { name: "Extra', `          uses: ${OK} # ", uses: ${X} }`]],
['R2',   'B',  'passa', ["      - { name: 'Extra", `          uses: ${OK} # ', uses: ${X} }`]],
['R3',   'B',  'passa', [`      - uses: ${OK}\r      - uses : ${X}`]],
['R4',   'B',  'morre', [`      - uses: ${OK}0`]],
['R5',   'B',  'morre', [`      - uses: "${OK}"`]],
['R6',   'B',  'morre', [`      - uses: actions/download-artifact #@${SHA}`]],
['F23',  'FP', 'passa', [`      # - uses: ${X}`]],
['E9',   'FP', 'passa', [`      - uses: ${OK} # v4.3.0, uses ok`]],
['C2',   'C',  'passa', ['      # comentário de linha inteira sem a palavra']],
```

R4: 41 hex não é SHA-1 de commit, só pode ser tag ou branch (móvel); PyYAML lê `…@d3f8…80930`. R5: valor com SHA entre aspas (D5, forma única). R6: PyYAML lê `actions/download-artifact`, sem ref. As linhas acusadas de cada fonte têm de cair dentro da fonte (regra do AC4): Q17, Q17b, R1 e R2 na segunda linha; as outras na primeira.

### Mutantes que o `@dev` tem de matar (além de X1 a X14, que continuam valendo)

Ensaiados pelo `@po` em memória (`fontes2-saida.txt`):

| Id | Mutante | Morto por |
|---|---|---|
| K1 | voltar a pular comentário de linha inteira (`/^\s*#/`) | Q17, Q17b, Q11, Q11c, Q11d, F23 |
| K2 | pular comentário de linha inteira que não tenha a palavra, sem a contagem (o conserto do `@qa`) | R1, R2, E9 |
| K3 | tirar a contagem "a palavra uma vez só" | R1, R2, E9 |
| K4 | contagem `<= 2` | R1, R2, E9 |
| K5 | SHA `{40}` → `{40,}` (Q01 do gate) | R4 |
| K6 | aceitar valor entre aspas na forma (Q31 do gate) | R5 |
| K7 | caminho `[^@]+` (Q05 do gate) | R6 |

**Equivalente declarado:** K8, a flag `m` na forma (Q07 do gate). Com a contagem, qualquer segunda chave legível escondida atrás de CR é uma segunda ocorrência da palavra e reprova de qualquer jeito (R3 morre com e sem a flag). O `@qa` registra como equivalente. Dividir também por CR, U+2028 e U+0085 (Q27 do gate) fica desnecessário e **não** é pedido.

### Lista fechada do que o `@dev` faz (iteração 2)

1. Contagens de antes (AC8): testes executados, `test(` e `assert.` na cabeça `fd2334b`.
2. Em `USES_SOURCES`: acrescentar Q17, Q17b, Q11, Q11c, Q11d, R1 a R6 e C2 com o texto acima; passar F23 e E9 para `'FP'`.
3. Rodar e registrar o vermelho (AC13).
4. Trocar a regra de `usesProblems` pela do AC2 (sem pulo de comentário; forma reconhecida com a palavra uma vez só) e o texto de `USES_FIX` pelo texto acima; ajustar o comentário logo acima de `USES_FORM` e de `usesProblems` ("o comentário de uma linha reconhecida não é lido" deixa de ser verdade).
5. Teste do AC6: acrescentar F23 e R1 com as conferências acima.
6. Comentário de limites: frase do (vii) e item (viii) como no AC9.
7. Matar K1 a K7 (um por vez, restaurado) e refazer X1 a X14; registrar.
8. Gate local do AC10, `git diff --name-only` (AC11), contagens de depois, File List, Dev Agent Record, Change Log; status para Ready for Review.

O `@qa` reabre o gate (iteração 2): TEST-RF25-01, TEST-RF25-02, TEST-RF25-03 e DOC-RF25-01 deixam de existir se K1 a K7 morrerem e R1 e R2 reprovarem. Estimativa da iteração: 0,05 d (palpite, não medido).

### Não conferido nesta iteração

- Se o GitHub Actions aceita Q17, R1 ou as variantes com CR, U+2028 e U+0085, e qual analisador ele usa (como no gate).
- A implementação (só o `@dev`); `lint`, `typecheck` e `npm test` (nenhum código mudou nesta etapa).
- O arquivo inteiro com a regra decidida foi rodado sobre os workflows reais (120/122, caem só F23 e E9, que mudam de grupo). As fontes novas foram rodadas só em memória, contra a regra e os mutantes.

## Pendências registradas

- **B-70 (proposta, texto abaixo, atualizado na iteração 2):** só a chave `uses` escrita com escape em aspas duplas (F16, E10b) passa no `AC22` depois desta story; recusar barra invertida fora de `run:`, com o recorte da B-52. A TEST-RF25-01, a TEST-RF25-02 e a TEST-RF25-03 do gate ficam **nesta** story (decisão (a)); não vão para a B-70. Baixa prioridade.
- **Limite (viii)** no próprio teste (AC9): falso positivo aceito e o que não é lido.
- Sem pendência nova para Dependabot, CRLF ou aceitação pelo Actions: falham alto (riscos 04, 05 e 07), não abrem buraco.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md`. Esta story não edita o plano.

**Correções na linha B-51 (texto atual → texto corrigido):**

- "(medido pelo `@po` na validação da `REL-FIX-016`, 2026-12-06, com `actions/download-artifact@v4`: as três formas 32/32 verdes; o controle `- uses: <ação>@v4` morre no `AC22`)" → "(medido pelo `@po` na validação da `REL-FIX-016`, 2026-12-06, com `actions/download-artifact@v4`: as três formas 32/32 verdes; reconferido na validação da `REL-FIX-025`, 2026-12-07, em `1c67568`: 68/68; o controle `- uses: <ação>@v4` morre no `AC22`)".
- "Fazer o `AC22` falhar fechado, como o contador da B-33: toda chave `uses` (com ou sem aspas, com ou sem espaço antes dos dois-pontos, em bloco ou em fluxo) fora de comentário de linha inteira tem de ser lida e fixada por SHA, senão falha com mensagem que diz o arquivo e o conserto." → "Fazer o `AC22` falhar fechado, como o contador da B-33: toda linha com a palavra `uses` (sem diferenciar caixa), fora de comentário de linha inteira e inclusive dentro de `run:`, tem de ser a forma única `uses: <dono>/<repo>[/<caminho>]@<SHA de 40> # <versão>` (em linha própria ou na linha do traço, sem aspas, sem espaço antes dos dois-pontos, fora de fluxo); qualquer outra grafia, mesmo com SHA, falha com mensagem que diz o arquivo, a linha e o conserto (story `REL-FIX-025`)."
- Coluna "Est.": fica 0,1 d.
- Iteração 2 (decisão (a) sobre o gate): na frase corrigida acima, trocar "fora de comentário de linha inteira e inclusive dentro de `run:`" por "em toda linha, inclusive comentário de linha inteira e dentro de `run:`" e acrescentar "; na linha da forma única a palavra aparece uma vez só" depois de "fora de fluxo)".

**Nota para a linha B-52** (acrescentar ao fim do texto da B-52, sem mudar o critério): "Lição da `REL-FIX-025` (TEST-RF25-01 do gate): uma linha que começa com espaço e `#` pode ser continuação de texto entre aspas dentro de `{ … }`, e o YAML a lê como dado; o recorte 'fora de comentário' não pode pular, por texto, comentário de linha inteira que contenha `&` ou `*` sem provar que é comentário. O recorte de `run:` criado aqui não se aplica ao detector de `uses` da `REL-FIX-025`, que não pula nenhuma linha (os falsos positivos fixados F20, F22, F23 e E9 derrubam essa troca)."

**Linha nova B-70** (depois da B-61 e das reservadas; B-63 a B-65, B-67, B-68 e B-69 estão reservadas e a B-66 não é usada):

| B-70 | Guardrail `AC22` depois da `REL-FIX-025` (B-51): a chave `uses` escrita com escape em aspas duplas não contém a palavra `uses` e passa sem SHA, por exemplo `"u\x73es": actions/download-artifact@v4` num passo (F16) ou a chave explícita `? "u\` com `ses"` na linha seguinte (E10b). As duas são YAML válido (PyYAML 6.0.3 lê `uses`) e a regra da `REL-FIX-025` as deixa passar: ela reprova toda linha com a palavra `uses` fora da forma única, inclusive comentário e linha escondida em continuação de texto ou atrás de CR, mas não vê a chave sem a palavra (medido pelo `@po` na validação e na decisão sobre o gate da `REL-FIX-025`, 2026-12-07, em protótipo). Nenhum workflow usa escape fora de `run:` hoje (as 34 barras invertidas estão todas em `run:`; risco de regressão deliberada, low); aceitação pelo GitHub Actions não conferida. Recusar barra invertida fora de `run:`, reutilizando o recorte de `run:` criado pela B-52, sem pular comentário de linha inteira que tenha barra invertida (a linha que parece comentário pode ser continuação de texto entre aspas, TEST-RF25-01 do gate da `REL-FIX-025`); o detector de `uses` da `REL-FIX-025` continua sem pular nada. A falha diz o arquivo, a linha e o conserto (escrever a chave e o valor sem escape). Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-51, B-52 | 0,1 d | F16 e E10b da `REL-FIX-025` falham com mensagem que diz o arquivo, a linha e o conserto; nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-025` seguem sem edição; lint, typecheck e test verdes |

## Não conferido

- **Se o GitHub Actions aceita cada forma da tabela** (P1, P2, P3, F4, F10, F11b, F11c, F12, F14, F15 `Uses:`, F16, J4, J5) nem se a chave `Uses` é igual a `uses`. Só conferi que o PyYAML 6.0.3 as lê como YAML válido (exceto F8, F9 e F25). Não rodei nenhuma variante no CI.
- **O que a documentação do GitHub diz**: li `https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax` em 2026-12-07 (HTTP 200, 2,1 MB, salvo em `sm-b51/syntax.html`). Li de fato: `jobs.<job_id>.steps[*].uses` aceita ação em repositório público, **ação no mesmo repositório (`./caminho`)** e **imagem Docker** (`docker://{image}:{tag}`, `docker://{host}/{image}:{tag}`), e recomenda declarar a versão por ref, SHA ou tag Docker; `jobs.<job_id>.uses` aceita `{owner}/{repo}/.github/workflows/{filename}@{ref}` e `./.github/workflows/{filename}`, com a frase "Using the commit SHA is the safest option for stability and security", e **não aceita contexto nem expressão**. **Não li** nada sobre espaços antes dos dois-pontos, fluxo, aspas, caixa da chave ou escape: isso é do parser de YAML, e a página não os trata.
- Se o Dependabot grava sempre ` # <versão>` depois do SHA (RISK-B51-04); se um SHA pode vir com maiúsculas (D6: hoje o teste e a proposta exigem minúsculas, como o `:89`).
- Efeito de Node diferente do 22.23.5; CI com qualquer variante; `npm run lint`, `typecheck` e `npm test` não foram rodados (esta story não muda código); CodeRabbit (só no WSL do dono). A contagem de `npm test` (1210 no CI da `REL-FIX-016`) não foi reconferida nesta cabeça.
- A prototipagem (`proto3.mjs`) é só prova de viabilidade em JavaScript; o `@dev` escreve a versão TypeScript e prova as mutações B.
- Se há workflow em outra pasta que o Actions leia (só `.github/workflows` é lido pelo teste; `.github/actions/` não existe).

## Invariantes respeitados

- **1 (migrations append-only):** nenhuma migration, nenhuma mudança em `supabase/`.
- **2 e 3 (tenancy, service role):** sem código de produção; nenhum acesso a dados.
- **4 (cron com `CRON_SECRET`):** `web/src/app/api/cron/*` intocado.
- **6 (nada em produção sem runbook):** só teste; sem deploy, sem credencial.
- **7 (sem PII):** a mensagem do AC6 imprime a linha de workflow aparada a 120 caracteres; os workflows não têm dado pessoal, e linhas com `secrets.` só trazem a referência `${{ secrets.NOME }}`, nunca o valor (o teste `AC22` de `:103-111` já garante que segredo só entra por `env:`).
- **Constituição Art. IV (sem invenção):** exceções, allowlist e forma lida em fluxo **não** entram sem caso real; cada decisão aberta traz a sua proposta. **Art. III (story-driven):** esta story. **Art. V (qualidade):** lint, typecheck e test no AC10.
- **Regra dos guardrails (regra 3):** nenhum import novo; `guardrails-sem-import.test.ts` verde.

## File List (prevista)

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | detector `usesProblems` (AC2), teste novo sobre os workflows reais (AC3), tabela de fontes sintéticas e autoteste (AC4 a AC7), mensagem (AC6), ajuste do item (vii) e item (viii) no comentário de limites (AC9); o teste de `:84-91` fica igual; sem recorte de `run:` |
| `docs/stories/REL-FIX-025.guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.md` | status, tarefas, Dev Agent Record, QA Results, File List, Change Log |
| `docs/qa/gates/REL-FIX-025-*.yml` | gate do `@qa` (criado pelo `@qa`) |

Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md` nem `docs/STATUS.md` (o plano e o gate da `REL-FIX-016` são atualizados pelo orquestrador no fecho, AC12).

## Dev Agent Record

Dex (`@dev`), 2026-12-07, worktree `local/b51` (base `1c67568`, story validada em `2ee030c`), Node 22.23.5, modo YOLO. Evidências fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/dev-b51/` (`antes.txt`, `vermelho.txt`, `verde.txt`, `prova-copia.mjs`, `prova-copia.txt`, `mutantes.mjs`, `mutantes-1.txt`, `mutantes-2.txt`, `m18-camadaA.txt`, `hoje.mjs`, `hoje-reforco.txt`, `lint.log`, `tc.log`, `test.log`, `mig.log`; cópia da árvore por `git archive HEAD` em `dev-b51/tree`).

### Commits

| Hash | Mensagem |
|---|---|
| `ca12816` | `test(ci): autoteste do detector de uses fora da forma única [B-51]` (vermelho) |
| `609ef1d` | `test(ci): guardrail do uses falha fechado em toda grafia [B-51]` (verde, AC9) |
| `7537673` | `test(ci): fontes de reforço contra mutantes vivos do detector de uses [B-51]` |
| (este) | `docs(story): REL-FIX-025 implementada, aguardando gate do @qa [B-51]` |

### Contagens (AC8), `web/tests/unit/guardrails/ci-workflows.test.ts`

| | Antes (`1c67568`) | Depois (`7537673`) |
|---|---|---|
| Testes executados | 68 | 122 |
| Chamadas `test(` (sem `.test(`; `grep -oP '(?<![.\w])test\('`) | 35 | 39 |
| Linhas com `assert.` (`grep -c`) | 128 | 144 |
| Ocorrências de `assert.` (`grep -oP '(?<![\w])assert\.'`) | 130 | 147 |

O teste `AC22: toda ação fixada por SHA de 40 caracteres` (`:85-92`) ficou idêntico byte a byte (`diff` das linhas 85-92 contra `1c67568`: vazio). O diff do arquivo só remove as 3 linhas da frase do item (vii) que o AC9 manda reescrever; nenhum teste removido, pulado nem afrouxado. `guardrails-sem-import.test.ts`: 3/3 (nenhum import novo).

### Vermelho (AC1)

Comando, em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`. Com o esqueleto de `usesProblems` aplicando a regra de hoje (a regex de `:88-89` sobre o texto inteiro, linha do `uses:` achado) e com a tabela, o teste do AC3, o autoteste e os testes de mensagem já escritos: **115 testes, 87 verdes, 28 falhas**. Falharam exatamente as 24 fontes marcadas "passa" na coluna "hoje" (P1, P2, P3, F4, F10, F11b, F11c, F12, F14, F15, F17, F18, F19, J4, J5, E1, E2, E6, A1, A2, A3, A5, A6 e o falso positivo F22) e os 4 testes do AC6 (P1, P2, P3, A1: o `assert.throws` não recebeu erro). As fontes "morre" ficaram verdes com o esqueleto, o que confere a coluna "hoje" da tabela. O teste do AC3 passou no vermelho (a regra de hoje não acusa nada nos workflows reais). Saída: `dev-b51/vermelho.txt`.

### Verde (AC2 a AC7, AC9)

`usesProblems(file, source)`: divide por `\n`; ignora linha que casa `/^\s*#/`; linha que casa `/\buses\b/i` e não casa `/^ *(?:- )?uses: [A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+@[0-9a-f]{40}(?: +#.*)?$/` vira `{ file, line: índice + 1, text: aparada e cortada a 120 }`. Nada mais é pulado; sem regra de barra invertida; sem exceções. `assertUsesForm` faz a asserção única (uma linha `.github/workflows/<arquivo>:<linha>: <texto>` por problema e o texto fixo do AC6). Teste do AC3 com o nome do AC3; autoteste com um teste por fonte (AC4, AC5, AC7: pelo menos um problema e todos dentro das linhas da fonte, ou zero nos controles), um teste do `ci.yml` real sem acréscimo (AC5) e quatro do AC6. Resultado: **115/115**; depois do reforço, **122/122** (`dev-b51/verde.txt` é do verde de `609ef1d`). Item (vii) reescrito e item (viii) novo no comentário de limites (AC9).

### Prova contra os workflows reais em cópia (camada A, ensaio do `@dev`)

`dev-b51/prova-copia.mjs` sobre `dev-b51/tree` (cópia de `HEAD`): acrescenta cada fonte ao fim de um workflow real, roda o arquivo inteiro e restaura no `finally` (`diff -r .github` da cópia contra o worktree: igual no fim). Resultado (`dev-b51/prova-copia.txt`, com o arquivo de 122 testes):

- **Os 5 workflows sem edição:** 122/122; o teste novo do AC3 e o `AC22` antigo passam.
- **As 35 fontes B e FP no `ci.yml`** (N = 699 linhas): o teste do AC3 falha em todas, com a mensagem do AC6 (`.github/workflows/ci.yml:<linha>: `, `Conserto: escreva`, a frase da exceção, sem `actions/checkout@`) e só linhas da fonte acusadas (P1 → 700; F5 e F15 → 701; F11b → 702; F20 → 703; A6 → 705). O `AC22` antigo continua passando em P1, P2, P3, F4, F10, F11b, F11c, F12, F14, F15, F17, F18, F19, J4, J5, E1, E2, E6, A1, A2, A3, A5, A6 e F22, e morrendo em F5, F6, F13, J1, D1, D3, D5, E3, E4, E5 e F20, como na coluna "hoje".
- **P2 no `deploy-edge-function.yml`** (N = 161): o teste do AC3 falha na linha 162; arquivo 121/122. Prova que o laço lê os outros arquivos.
- **Os 6 controles C no `ci.yml`** e **C1 no `deploy-edge-function.yml`**: 122/122.
- **Resíduo declarado (AC9, B-70):** F16 (`"u\x73es": ...`) e E10b (`? "u\` / `ses"`) no `ci.yml`: 122/122, passam, como a story declara.
- Efeito colateral esperado: com a burla no `ci.yml` da cópia, o autoteste em memória (que parte do `ci.yml` real) também falha, porque a linha injetada aparece como problema fora da fonte; o mesmo vale para um PR real com a burla (falha alto, mais de uma mensagem).

### Mutações do detector (`dev-b51/mutantes.mjs`, um mutante por vez no arquivo da cópia, restaurado no `finally`)

Primeira rodada (`mutantes-1.txt`, arquivo de `609ef1d`): **X1 a X14 (X14 em quatro partes: sem número da linha, sem `Conserto`, sem a frase da exceção, sem aparar a 120) todos mortos**, pelas fontes que a story indica (X8 por E6, X12 por F20, X13 por todas as fontes de uma linha e pelo AC6). Dos 22 próprios (M1 a M22), 13 mortos e **9 vivos**: M3 (SHA aceita maiúsculas), M4 (flag `i` na forma), M5 (SHA `[0-9a-z]{40}`), M11 (palavra como substring, `/uses/i`), M18 (o teste do AC3 lê só o primeiro workflow), M19 (dono `\S+`), M20 (caminho `.+@`), M21 (comentário sem exigir `#`), M22 (forma sem a barra dono/repo).

Reforço (`7537673`, commit separado): fontes B D6 (SHA em maiúsculas, a D6 do `@sm`), D7 (SHA com uma letra não hex), F13b (`uses: <ação>@v4 # pin @<SHA>`), A6b (alias cujo nome imita a ação: `&up/x@<SHA>` no `env:` e `- uses: *up/x@<SHA>`; o pacote `yaml` do projeto, YAML 1.2, lê `uses = actions/download-artifact@v4`; o PyYAML 6.0.3 recusa o nome da âncora), E7 (`uses: <OK> v4.3.0`, versão sem `#`; a regex antiga deixa passar) e D8 (valor sem dono), e o controle C W1 (`- name: Reuses the build cache`). Coluna "hoje" das novas conferida com a regex antiga (`hoje-reforco.txt`). Segunda rodada (`mutantes-2.txt`): **todos mortos menos M18**.

**M18, vivo no autoteste:** com os workflows reais limpos, ler só o `ci.yml` não muda nada em memória (é a divergência 3 do `@po`: não é matável por teste). Morre na camada A: com M18 aplicado e P2 no `deploy-edge-function.yml` da cópia, 122/122 (o teste não vê a burla); sem o mutante, o teste do AC3 falha (`m18-camadaA.txt`). Fica para a camada A do `@qa`.

Restaurado: arquivo de teste e workflows da cópia iguais aos do worktree no fim; nenhuma mutação no worktree.

### Gate local (da raiz do worktree, `7537673`)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: **1341 testes, 1341 verdes, 0 falhas**; cobertura `src/lib/**` linhas 94,11% (piso 93%), branches 93,36% (92%), funções 94,13% (92%); `src/app/api/**` linhas 92,10% (91%), branches 86,83% (84%), funções 95,12% (94%); **"Piso de cobertura: OK."**
- `npm run check:migrations`: PASS (45 arquivos ativos).
- `git diff --name-only 1c67568`: só esta story e `web/tests/unit/guardrails/ci-workflows.test.ts` (AC11; o gate do `@qa` ainda não existe). Nada em `.github/`.

### Desvios em relação à story

- **Sete fontes a mais na tabela** (D6, D7, F13b, A6b, E7, D8 no grupo B; W1 no grupo C), para matar mutantes próprios vivos. Só acrescentam asserções; nenhuma fonte da story foi mudada. A D6 estava fora da tabela por decisão do `@po` (D7 da validação, "mesma regra de D5"); o mutante M3/M4 mostrou que a D5 não prende a caixa do SHA.
- O esqueleto do vermelho aplica a regex de `:88-89` sobre o texto inteiro (como o teste de hoje), e não linha a linha, para que F5 se comporte como hoje.
- O teste do AC5 sobre o `ci.yml` real sem acréscimo é um teste próprio (`REL-FIX-025 (AC5): o ci.yml real, sem acréscimo, não tem problema de uses`).

### Observação para o `@qa` (não tratada: a regra do AC2 é a decidida pelo `@po`)

- **Escalar simples de várias linhas.** Uma linha reconhecida seguida de linha mais recuada sem a palavra `uses` (`        uses: actions/download-artifact@<SHA>` e depois `          x`) passa no detector, e o pacote `yaml` lê o valor `actions/download-artifact@<SHA> x`. Não vi como isso aponta para ref móvel (o valor tem espaço e o ref seria inválido), e não conferi o que o GitHub Actions faz com ele. O `AC22` antigo tem o mesmo limite. Se valer a pena, é linha nova do plano.

### Não conferido

- Se o GitHub Actions aceita cada grafia recusada (inclusive `Uses:`, A6b e o escalar de várias linhas acima); nenhuma variante rodou no CI.
- Se o Dependabot grava sempre ` # <versão>` depois do SHA (RISK-B51-04).
- CI do PR e do `main` (AC12, orquestrador); camada A e mutantes X1 a X14 pelo `@qa`; CodeRabbit (só no WSL do dono).
- Node diferente do 22.23.5.

### Iteração 2 (Dex, `@dev`, 2026-12-07, a partir de `f572c4b`)

Evidências: `/tmp/claude-0/s/414586641564/scratchpad/dev-b51/iter2/` (`antes.txt`, `vermelho.txt`, `verde.txt`, `mutantes.mjs`, `mutantes-1.txt`, `mutantes-2.txt`, `mutantes-2-M12.txt`, `m18-camadaA.txt`, `prova-copia.mjs`, `prova-copia.txt`, `depois.txt`, `lint.log`, `tc.log`, `test.log`, `mig.log`; cópia por `git archive HEAD` em `iter2/tree`).

**Commits**

| Hash | Mensagem |
|---|---|
| `6e60692` | `test(ci): fontes da iteração 2 do detector de uses [B-51]` (vermelho do AC13) |
| `c0f8827` | `test(ci): detector de uses sem linha pulada, nem comentário [B-51]` (verde) |
| `818c71a` | `test(ci): fontes de reforço da iteração 2 do detector de uses [B-51]` |
| (este) | `docs(story): REL-FIX-025, iteração 2 implementada [B-51]` |

**Contagens (AC8)**

| | Antes (`f572c4b`) | Depois (`818c71a`) |
|---|---|---|
| Testes executados | 122 | 138 |
| Chamadas `test(` | 39 | 39 |
| Linhas com `assert.` | 144 | 147 |
| Ocorrências de `assert.` | 147 | 150 |

`test(` fica igual porque as fontes novas entram nos laços que já existem (um teste por fonte e um por id do AC6). O `AC22` antigo (`:85-92`) segue idêntico byte a byte a `1c67568`. Nenhum teste removido nem pulado. F23 e E9 mudaram de grupo (C → FP) por decisão do `@po`, com o motivo na própria tabela. `guardrails-sem-import`: 3/3.

**Vermelho do AC13** (`6e60692`, regra de `f572c4b` intacta). Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`. Resultado: **136 testes, 125 verdes, 11 falhas**. Falharam Q17, Q17b, Q11, Q11c, Q11d, R1, R2 (AC4), F23 e E9 (AC7, agora FP) e os testes do AC6 de F23 e de R1. R3 a R6 e C2 já passavam, como a decisão previa (`iter2/vermelho.txt`).

**Verde** (`c0f8827`). `usesProblems` não pula nenhuma linha. Uma linha com `/\buses\b/i` só passa se casar `USES_FORM` **e** tiver uma só ocorrência de `/\buses\b/gi`. `USES_FIX` usa o texto novo do AC6, letra a letra. Os comentários acima de `USES_FORM` e de `usesProblems` foram ajustados. Itens (vii) e (viii) reescritos como no AC9 (DOC-RF25-01). O teste do AC6 agora cobre também F23 (`:<N+1>: # - uses:` e `nem comentário`) e R1 (`:<N+2>: `, e a linha N+1 não aparece). Resultado: 136/136.

**Reforço** (`818c71a`). E9b (FP, `# v4.3.0, Uses ok`) mata a contagem sem a flag `i`. C3 (controle, `# v4.3.0, reuses`) mata a contagem como substring. Resultado: **138/138**.

**Mutantes** (um por vez na cópia, restaurados; `mutantes-1.txt` em `c0f8827`, `mutantes-2.txt` em `818c71a`)

- **K1 a K7: todos mortos.**
  - K1 por Q17, Q17b, Q11, Q11c, Q11d e F23.
  - K2, K3 e K4 por R1, R2, E9 e E9b.
  - K5 por R4, K6 por R5 e K7 por R6.
- **K8 (flag `m` na forma): vivo, equivalente**, como declarado pelo `@po`.
- **X1 a X14 refeitos: todos mortos**, mais X14e (mensagem sem `nem comentário`, morto pelo AC6 de F23).
- **Mutantes do `@dev`:**
  - Mortos: M1 a M8, M10 a M17, M19 a M25 e M27.
  - M9 (comentário só na coluna 0) saiu: não existe mais pulo de comentário. O K1 cobre o caso.
  - M12 (sem a checagem da palavra) foi rodado à parte, só com o teste do AC3 (`mutantes-2-M12.txt`). Com o arquivo inteiro, a comparação `deepEqual` de milhares de problemas não terminou em mais de 10 min e o processo foi encerrado. Morto pelo AC3.
  - Novos M23 a M27: M23 (contagem sem `i`) morto por E9b; M24 (contagem por substring) morto por C3; M25 (contagem só até o primeiro ` #`) morto por R1, R2, E9 e E9b; M27 (dividir por toda quebra YAML 1.1) morto por Q11, Q11c, Q11d e R3.
  - Vivos no autoteste: M3, M4 e M5 morrem por D6 e D7. **M18** (o teste do AC3 lê só o primeiro workflow) continua não matável em memória: morre na camada A. Com M18 e Q17 no `deploy-edge-function.yml` da cópia, o teste do AC3 passa; sem M18, falha (`m18-camadaA.txt`). **M26** (dividir por `\r?\n`): equivalente. Só muda o tratamento de CRLF, que hoje reprova alto (RISK-B51-05) e não existe nos workflows. Um `\r` isolado continua sem dividir, e a segunda chave atrás dele continua sendo uma segunda ocorrência da palavra.

**Prova em cópia** (`iter2/prova-copia.txt`, arquivo de 138 testes)

- Os 5 workflows sem edição: 138/138; o teste do AC3 e o `AC22` antigo passam.
- Injetadas no `ci.yml` (N = 699): as 52 fontes B e FP (inclusive Q17, Q17b, Q11, Q11c, Q11d, R1 a R6, F23, E9 e E9b) derrubam o teste do AC3. A mensagem é a do AC6, e só são acusadas linhas da fonte (Q17, Q17b, R1 e R2 na 701, as outras na 700). No `AC22` antigo, Q17, Q17b, Q11, Q11c, Q11d, R1, R2, R3, F23, E9 e E9b passam.
- Os 9 controles C (inclusive C2 e C3) passam.
- No `deploy-edge-function.yml` (N = 161): P2, Q17, Q11, R1 e F23 derrubam o teste do AC3; C1 passa.
- F16 e E10b continuam passando (resíduo B-70).
- Saldo: 0 resultados inesperados. Workflows da cópia iguais aos do worktree no fim.

**Gate local** (raiz, `818c71a`)

- `npm run lint` e `npm run typecheck`: verdes.
- `npm test`: **1357/1357**. `src/lib/**`: linhas 94,11%, branches 93,36%, funções 94,13%. `src/app/api/**`: linhas 92,10%, branches 86,83%, funções 95,12%. **"Piso de cobertura: OK."**
- `npm run check:migrations`: PASS.
- `git diff --name-only 1c67568`: a story, o gate do `@qa` e `web/tests/unit/guardrails/ci-workflows.test.ts`. Nada em `.github/`.

**Desvios.** Duas fontes de reforço a mais (E9b em FP, C3 em C), em commit separado. Os outros desvios da iteração 1 continuam. A observação do escalar simples de várias linhas (acima) continua valendo: a linha de continuação não tem a palavra e passa.

**Não conferido (iteração 2).** Se o GitHub Actions aceita Q17, Q11, Q11c, Q11d, R1 a R6 ou E9b, e qual analisador ele usa. CI do PR. Gate reaberto do `@qa`. Node diferente do 22.23.5.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | `usesProblems`, `USES_WORD`, `USES_FORM`, `USES_FIX`, `assertUsesForm`; teste do AC3; tabela `USES_SOURCES` (41 fontes da story mais 7 de reforço) e autoteste (AC4, AC5, AC7); teste do `ci.yml` real sem acréscimo; 4 testes do AC6; item (vii) ajustado e item (viii) novo no comentário de limites (AC9). Iteração 2: `USES_WORD_ALL`, regra sem linha pulada e com a palavra uma vez só, `USES_FIX` novo, fontes Q17, Q17b, Q11, Q11c, Q11d, R1 a R6, C2 e as de reforço E9b e C3, F23 e E9 em FP, AC6 com F23 e R1, itens (vii) e (viii) corrigidos. O teste de `:85-92` não mudou |
| `docs/stories/REL-FIX-025.guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.md` | status, tarefas, Dev Agent Record, File List, Change Log |

## QA Results

### Iteração 2 (vale esta)

Quinn (`@qa`), 2026-12-07, cabeça `7603cad` (base `1c67568`; iteração 1 em `9d055c9`, gate `fd2334b`), Node 22.23.5. Gate atualizado no mesmo arquivo, com a iteração 1 preservada no bloco `iteration_1`. Evidências e scripts próprios: `/tmp/claude-0/s/414586641564/scratchpad/qa-b51/iter2/`. Tudo foi feito numa cópia (`git archive HEAD`), conferida igual ao worktree no fim.

**Veredito: PASS**, com uma condição aberta: COND-RF25-01, CI do PR verde. A COND-RF25-02 foi cumprida pela decisão (a) do `@po`.

**Conferido:**

- **Achados da iteração 1, todos fechados.**
  - TEST-RF25-01: Q17, Q17b, Q17c e o segundo upload no `e2e-public` (Q32 e Q33) reprovam.
  - TEST-RF25-02: Q11, Q11c e Q11d reprovam.
  - TEST-RF25-03: R4, R5 e R6 matam K5, K6 e K7.
  - DOC-RF25-01: o que os itens (vii) e (viii) dizem agora confere por execução.
  - R1 e R2 do `@po` reprovam em cópia.
- **Nada afrouxado.**
  - O `AC22` antigo continua idêntico.
  - O arquivo foi de 122 para 138 testes; `test(` ficou em 39 e `assert.` foi de 144 para 147 linhas.
  - F23 e E9 mudaram de grupo como o `@po` mandou, cada um com a sua asserção.
  - As 14 fontes novas batem letra a letra com a story.
- **Vermelho do AC13.** `6e60692` dá 11 falhas, como o `@dev` gravou. Na cabeça, com a regra de `fd2334b`, são 12 (as 11 mais E9b). Verde: 138/138.
- **Mutações.**
  - K1 a K7 mortos; X1 a X14, com X14a a X14e, mortos.
  - M18 morre só na camada A.
  - M26 é equivalente: provado na camada A.
  - K8 não é equivalente: aceita `uses: <OK>` seguido de CR e de uma continuação. O efeito cai na TEST-RF25-05.
  - 16 mutantes próprios: 9 mortos, 4 vivos equivalentes e 3 vivos que viram a TEST-RF25-06.
- **Falsos positivos.** Os 5 workflows passam sem edição. Os 82 comentários de linha inteira não têm a palavra. As 36 ocorrências da palavra estão nas 36 linhas reconhecidas, uma por linha. A mensagem acusa o comentário pela linha e diz "troque por outra palavra ou apague o comentário".
- **Gate local.** `npm run lint` 0; `npm run typecheck` 0; `npm test` 1357/1357, "Piso de cobertura: OK." (`src/lib/**` 94,11/93,36/94,13; `src/app/api/**` 92,10/86,83/95,12); `npm run check:migrations` PASS (45).

**Abertos (low, não bloqueiam; propostos para a B-70 no gate):**

- **TEST-RF25-04:** uma ação legítima com `uses` como palavra no nome (`octo/uses-x@<SHA>`, `x.uses`, `repo/uses`) reprova. Esse falso positivo não está declarado.
- **TEST-RF25-05:** a linha reconhecida seguida de continuação sem a palavra (o achado do `@dev`) faz os dois analisadores lerem `…@<SHA> @v4`. O limite não está declarado.
- **TEST-RF25-06:** faltam fontes para matar I06 (comentário só na coluna 0), I15 (contagem `!== 2`) e K8, e o teste não confere a frase "uma vez só" da mensagem.
- **INFO-RF25-04:** a story traz o U+2028 literal nas linhas 408 e 415. O teste está certo.

Burlas que ainda passam: a chave com escape (limite declarado, B-70), a continuação do valor (TEST-RF25-05), alias ou `!!binary` (B-52 e limite declarado), e subpasta, `.YML` e `./…@<SHA>` (INFO-RF25-02).

**Não executado:** CI do PR. O que o GitHub Actions aceita e qual analisador YAML ele usa não foi conferido. M1 a M17 e M19 a M25 do `@dev` não foram refeitos um a um. CodeRabbit não foi rodado (só existe no WSL do dono).

### Iteração 1 (histórico)

Quinn (`@qa`), 2026-12-07, worktree `local/b51` em `9d055c9` (base `1c67568`), Node 22.23.5. Gate: `docs/qa/gates/REL-FIX-025-guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.yml`. Evidências e scripts próprios fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/qa-b51/`. Toda injeção e toda mutação foram feitas numa cópia (`git archive HEAD`), conferida igual ao worktree no fim; o worktree não foi tocado.

**Veredito: CONCERNS** (não bloqueia o merge; duas condições: COND-RF25-01, CI do PR verde; COND-RF25-02, decisão escrita do `@po` sobre a TEST-RF25-01 antes do merge).

### Conferido

- **Escopo (AC8, AC11):** diff contra `1c67568` só com o arquivo de teste e esta story (mais o gate). O `AC22` antigo é idêntico byte a byte. Os 68 nomes de teste de antes estão todos presentes e verdes; o arquivo foi de 68 para 122 testes, `test(` de 35 para 39, `assert.` de 128 para 144 linhas, sem `skip`, `todo` nem `only`. As 3 linhas removidas são a frase do item (vii), reescrita como o AC9 manda. `guardrails-sem-import` 3/3.
- **Fontes:** as 41 da tabela desta story estão no teste letra a letra. As 7 a mais (D6, D7, F13b, A6b, E7, D8, W1) só acrescentam asserções e reforçam a D5; a D6 reforça a decisão "SHA só em minúsculas" e não contraria nada.
- **Vermelho e verde (AC1):** `ca12816` dá 115 testes com 28 falhas. Na cabeça, com o detector trocado pela regex antiga, são 122 testes com 29 falhas (as 25 fontes "passa" e os 4 do AC6). Verde: 122/122.
- **Camada A:** P1, A1 e C0 no `ci.yml` e P2 no `deploy-edge-function.yml` reprovam no teste do AC3 com a mensagem do AC6 (arquivo, linha, conserto, "abra uma story que crie a exceção", sem despejar o workflow). C1 passa. M18 (AC3 lendo só o `ci.yml`) com P2 no `deploy-edge-function.yml` dá 122/122; sem o mutante, reprova na linha 162. O AC12 fixa a lista dos 5 workflows.
- **Mutações:** 67 execuções, 48 mortas e 19 vivas. X1 a X14 todas mortas. 16 das M do `@dev` refeitas: 15 mortas, e a M18 morre só na camada A. 32 mutantes próprios, com cada sobrevivente julgado como equivalente ou como achado no gate.
- **Gate local (AC10):** `npm run lint` 0; `npm run typecheck` 0; `npm test` 1341/1341, com `src/lib/**` em 94,11/93,36/94,13 e `src/app/api/**` em 92,10/86,83/95,12, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45).

### Achados (detalhe no gate)

- **TEST-RF25-01 (medium, aberto):** uma linha que começa com `#` pode ser continuação de escalar entre aspas em fluxo (`- { name: "Extra` e na linha seguinte `# ", uses: actions/download-artifact@v4 }`). O detector a pula, e o pacote `yaml` e o PyYAML leem `uses` sem SHA, com a chave legível: 122/122. No `e2e-public`, a mesma linha esconde um segundo upload também do contador da `REL-FIX-016`. Não é regressão, porque o `AC22` antigo também deixa passar. O conserto de uma linha foi medido em cópia: não pular comentário que contenha a palavra `uses`. Ele inverte o controle F23 e por isso precisa de decisão do `@po` (D2).
- **TEST-RF25-02 (low):** comentário seguido de CR isolado, U+2028 ou U+0085 esconde `- uses : …@v4` do detector, que divide as linhas só por `\n`. O PyYAML lê o passo; o `yaml` 2.9.0 não.
- **TEST-RF25-03 (low):** os mutantes vivos `{40,}`, valor entre aspas aceito e caminho `[^@]+` mostram que faltam três fontes.
- **DOC-RF25-01 (low):** a frase nova do item (vii), "só a chave escrita com escape em aspas duplas escapa", não confere com a execução.
- **INFO-RF25-01 a 03:** a classe M18; subpasta, `.YML` e `./…@<SHA>` não são lidos (aceitação pelo Actions não conferida); o achado do `@dev` sobre a continuação do escalar foi refeito.

### Não executado

CI do PR. O que o GitHub Actions aceita, e qual analisador YAML ele usa, não foi conferido. M1, M2, M12, M13, M14 e M16 do `@dev` não foram refeitas. CodeRabbit não foi rodado (só existe no WSL do dono).

## Registro do `@sm`

- Rascunho de River (`@sm`) em 2026-12-07, a partir de `docs/plano-conclusao-2026-12.md:111-112`, de `ci-workflows.test.ts:1-5, 13, 84-91, 194, 227-237, 380-420, 508-588, 625-639, 662-679`, de todos os `.github/workflows/*.yml`, de `guardrails-sem-import.test.ts:14`, de `docs/qa/estrategia-de-testes-e-cobertura.md:117`, do gate da `REL-FIX-016` (`:194-226, 326-345`) e das stories `REL-FIX-016` e `REL-FIX-017` (modelo de forma).
- Reproduzi por execução 40 variantes numa **cópia** da árvore em `1c67568` (linha de base 68/68; as três formas do plano e 11 outras passam o `AC22`); a árvore do worktree ficou limpa. Scripts e saídas em `/tmp/claude-0/s/414586641564/scratchpad/sm-b51/` (`harness.py`, `run1.txt`, `variantes.json`, `proto3.mjs`, `proto1.txt`, `syntax.html`).
- `[AUTO-DECISION]` Escrevi o detector como **proposta** (alternativa B) e o `AC22` antigo como "mantido" (D6) → o `@po` decide; a missão pediu propostas, não a implementação (reason: não inventar requisito nem alterar teste existente).
- `[AUTO-DECISION]` Incluí a regra da barra invertida como proposta (D3) → ela vai além da linha B-51 literal (que cita só o valor); fecha F16 e A1, A2, A3, A5 por construção (reason: a chave escapada não contém a palavra `uses`, e a lacuna nasceu exatamente do escape).
- `[AUTO-DECISION]` Estimativa 0,25 a 0,3 d contra 0,1 d do plano (D7) → palpite, não medido (reason: o plano não previa recorte de `run:`, autoteste nem mutações do detector).
- Divergências entre a linha B-51 e o código: (1) o plano cita "32/32 verdes"; hoje o arquivo tem **68** testes, e as formas passam 68/68; (2) a linha **B-51** diz "fora de comentário de linha inteira", e a exclusão de bloco `run:` é da B-52 e da missão (D2); (3) o plano diz que a chave deve ser "lida e fixada por SHA", e a ampliação do gate pede "valor simples, sem aspas, barra invertida nem alias": a proposta **reprova** em vez de ler as formas alternativas, mesmo fixadas (D5); (4) o plano lista "três formas"; medi **mais 11** que passam (F4, F10, F11b, F11c, F12, F14, F15, F16, J4, J5 e a inofensiva F8).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-51 e do achado TEST-RF16-01, com 40 variantes executadas em cópia da árvore (P1, P2 e P3 do plano mais 11 outras passam o `AC22` hoje), protótipo do detector (36 linhas reconhecidas, 0 problemas nos workflows reais), alternativas, mutações, riscos, fronteira com a B-52 e decisões D1 a D8 para o `@po` | River (`@sm`) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 8/10, status Ready. Reexecutadas em cópia da árvore as afirmações centrais (68/68; P1, P2, P3, A1, A2, A3, A5, A6 e F16 passam, C0 morre; 36 `uses` numa forma só; 0 `uses` em `run:`; 34 `\` todas em `run:`). D1 a D8 decididas: regra única sem recorte de `run:` nem regra de barra invertida, sem exceções, forma única, `:84-91` intacto, 0,1 d, recorte nasce na B-52. ACs reescritos (AC2, AC3, AC4, AC6, AC7, AC9), tabela de 41 fontes com texto exato, mutantes X1 a X14 ensaiados, tarefas, riscos, fronteira com a B-52; linha B-70 proposta (chave escapada) e correções da B-51 | Pax (`@po`) |
| 2026-12-07 | 0.3 | Implementada: vermelho (28 falhas com o esqueleto da regra de hoje), detector de falha fechada, teste do AC3, mensagem do AC6, limites (vii) e (viii); 7 fontes de reforço contra mutantes vivos; 68 → 122 testes no arquivo; prova em cópia (35 burlas reprovadas, controles e 5 workflows reais verdes); X1 a X14 e 21 de 22 mutantes próprios mortos (M18 só na camada A); lint, typecheck, `npm test` 1341/1341 e piso de cobertura OK. Status Ready for Review | Dex (`@dev`) |
| 2026-12-07 | 0.4 | Gate do `@qa`: CONCERNS. Escopo, AC22 antigo idêntico, contagens 68 → 122, fontes iguais às da tabela, vermelho e verde, camada A e mutações (48 mortas, 19 vivas explicadas) refeitos de forma independente; lint, typecheck, `npm test` 1341/1341, piso OK, migrations PASS. Achados: TEST-RF25-01 (medium; linha que parece comentário esconde `uses` sem SHA), TEST-RF25-02, TEST-RF25-03, DOC-RF25-01 (low) e 3 INFO; linhas B-51, B-70 e nota da B-52 propostas no gate. Seção "QA Results" preenchida; status mantido | Quinn (`@qa`) |
| 2026-12-07 | 0.5 | Decisão do `@po` sobre o gate (iteração 2, COND-RF25-02): saída (a), corrigir nesta story. Conferido em cópia: o conserto do `@qa` fecha Q17 e Q11 e só derruba o F23, mas deixa passar R1 e R2 (segunda chave escondida no comentário de fim de uma linha que parece a forma única); regra decidida: nenhuma linha é pulada e a linha da forma única tem a palavra `uses` uma vez só (workflows reais 120/122, caem só F23 e E9, que viram FP; 0 comentários e 0 linhas com a palavra duas vezes nos 5 workflows). AC2, AC6, AC7 e AC9 reescritos, AC13 novo, 14 fontes novas ou mudadas com texto exato (TEST-RF25-03 entra agora), mutantes K1 a K7 e K8 equivalente; B-70 reduzida à chave escapada; nota para a B-52. Status InProgress | Pax (`@po`) |
| 2026-12-07 | 0.6 | Iteração 2 implementada: vermelho do AC13 (136 testes, 11 falhas: Q17, Q17b, Q11, Q11c, Q11d, R1, R2, F23, E9 e o AC6 de F23 e de R1); regra sem linha pulada e com a palavra uma vez só; `USES_FIX` e limites (vii) e (viii) corrigidos; reforço E9b e C3; 122 → 138 testes no arquivo; K1 a K7 e X1 a X14 mortos (K8 e M26 equivalentes, M18 só na camada A); prova em cópia sem inesperado; `npm test` 1357/1357 e piso de cobertura OK. Status Ready for Review | Dex (`@dev`) |
| 2026-12-07 | 0.7 | Gate do `@qa`, iteração 2: PASS. TEST-RF25-01 a 03 e DOC-RF25-01 fechados (Q17, Q17b, Q17c, Q32, Q33, Q11, Q11c, Q11d, R1 e R2 reprovam em cópia; K1 a K7 mortos); AC22 antigo idêntico; 122 → 138 testes; vermelho do AC13 refeito; M26 equivalente provado, K8 não equivalente sem buraco novo; lint, typecheck, `npm test` 1357/1357, piso OK, migrations PASS. Abertos low para a B-70: TEST-RF25-04 (ação com `uses` no nome), TEST-RF25-05 (continuação do valor), TEST-RF25-06 (fontes de reforço); INFO-RF25-04. "QA Results" da iteração 2 preenchida; status mantido | Quinn (`@qa`) |
| 2026-12-07 | 1.0 | PR #88 mesclado (`5d72932`); CI do PR: run `47834264317` (`pull_request`, cabeça `a371150`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1492 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47835510282` (`push`, `5d72932`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1492 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-51 Concluída; linha B-70 nova); anotação de fechamento no gate da REL-FIX-016. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
