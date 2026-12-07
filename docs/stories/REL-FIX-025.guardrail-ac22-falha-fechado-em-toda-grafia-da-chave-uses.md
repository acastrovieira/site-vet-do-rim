# REL-FIX-025 — O guardrail `AC22` falha fechado: toda grafia da chave `uses` dos workflows tem de ser a forma reconhecida e fixada por SHA (B-51, TEST-RF16-01)

**Status:** Draft (2026-12-07)
**Tipo:** endurecimento de guardrail de CI (SDC) · **Data:** 2026-12-07
**Origem:** item **B-51** de `docs/plano-conclusao-2026-12.md:111` (medição do `@po` na validação da `REL-FIX-016`, ampliada pelo achado TEST-RF16-01, low, do gate `docs/qa/gates/REL-FIX-016-guardrail-do-upload-do-rastro-conta-o-passo-nas-duas-formas-de-escrever.yml:326-345`; burlas A1, A2, A3, A5, A6 e A12 em `:194-226`). Critério do plano: "As três formas medidas, sem SHA, falham no `AC22` com mensagem que diz o arquivo e o conserto; a forma `uses:` com SHA continua aceita; mutações anteriores do `AC22` continuam mortas; A1, A2, A3, A5, A6 e A12 do gate da `REL-FIX-016` falham no `AC22`; lint, typecheck e test verdes".
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** 0,1 dia no plano; **proposta do `@sm`: 0,25 a 0,3 dia** (palpite, não medido: o plano não previa o detector, o autoteste e o tratamento de bloco `run:`; ver D7). Sem banco, sem migration, sem E2E, sem tela, sem código de produção, **sem mudança em `.github/workflows/*.yml`**. Só `web/tests/unit/guardrails/ci-workflows.test.ts` muda (mais esta story e o gate do `@qa`).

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

"AC22 hoje" = o teste `AC22` isolado. "Deveria" = proposta desta story (D1 a D6); "a decidir" = vai para o `@po`. Todas as variantes marcadas **PASSA** deixaram o arquivo em 68/68.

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

Um guardrail de segurança que só reprova o que reconhece tem valor de cadeado ornamental. Depois desta story, **a palavra `uses` em qualquer grafia que o teste enxergue só passa se for a forma reconhecida e fixada por SHA**; o resto reprova, com arquivo, linha e conserto. A lacuna que o gate da `REL-FIX-016` abriu (A1, A2, A3, A5, A6, A12) fecha, e a futura B-52 (âncora e alias) pode se apoiar nesta base. Custo: uma função de texto e uma tabela de autoteste no mesmo arquivo; zero mudança em workflow.

## Proposta de desenho (para decisão do `@po`, D1)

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

A B-52 (`docs/plano-conclusao-2026-12.md:112`) é um guardrail **novo**, outra regra: "nenhuma âncora (`&nome`) nem alias (`*nome`) em `.github/workflows/*.yml`, fora de comentário e de bloco `run:`", para a burla A9 (passo de upload ancorado no `build` e repetido por `- *extra`). Terá story e PR próprios **depois** desta.

| | **B-51 (esta)** | **B-52 (depois)** |
|---|---|---|
| Pergunta | toda ocorrência de `uses` é a forma reconhecida e fixada por SHA? | existe âncora ou alias? |
| Lê | a palavra `uses` e `\` | `&nome` e `*nome` |
| Mata | A1, A2, A3, A5, A6, A12; P1 a P3 e as outras formas da tabela | A9 |
| **Não faz** | **não procura `&` nem `*`**; A9 continua viva depois desta story (não há `uses` em `e2e-public`) | **não lê `uses`**, não mexe no `AC22` |
| Linhas do arquivo | substitui/acrescenta perto de `:84-91` e cria o recorte `linhasForaDeComentarioERun` | **reutiliza** o recorte criado aqui, sem recriar |

Pontos de contato: (1) o recorte de "fora de comentário e de bloco `run:`" é **o mesmo**; fica função própria no arquivo (nome sugerido `linhasForaDeComentarioERun(source)`, devolve `{ numero, texto }[]`), para a B-52 importar do próprio arquivo sem duplicar; (2) A6 (`uses: *up`, âncora no `env:` de topo) morre **aqui** pela regra "valor não é a forma reconhecida" (o alias está no valor), sem que esta story proíba a âncora; a B-52 proíbe a âncora no `env:`; (3) um alias que repete um passo **já fixado** não enfraquece o `AC22` (todo `uses` literal já passou pela regra): o problema do alias é o contador de upload (B-52), não o SHA; (4) quem for segundo no `main` rebaseia sobre o primeiro, porque as duas mudam o mesmo arquivo; recomenda-se **esta primeiro**, pela dependência do recorte.

## Critérios de Aceitação

1. **AC1 — vermelho primeiro (TDD).** (a) O `@dev` extrai a regra de hoje para uma função de teste e escreve o autoteste do AC4 e AC5 **antes** do conserto; roda contra a regra de hoje e vê falhar P1, P2, P3, F4, F10, F11b, F11c, F12, F14, F15, F16, F17, F18, F19, J4 e J5 (as formas "PASSA hoje e deveria reprovar"); registra comando e saída do vermelho em "Dev Agent Record". (b) Só então escreve o detector.
2. **AC2 — detector de falha fechada.** Função pura `usesProblems(file, source)` em `ci-workflows.test.ts`, só `node:*` (nenhum import novo; `guardrails-sem-import.test.ts` segue verde), implementando as três camadas de "Proposta de desenho" (ajustadas pelas decisões do `@po`). Aplicada a **todo** arquivo de `workflowFiles` (`.yml` e `.yaml`), não só ao `ci.yml`.
3. **AC3 — os workflows de hoje passam sem edição.** `usesProblems` devolve `[]` para os 5 arquivos de `.github/workflows`; o teste afirma também que o total de linhas reconhecidas é **maior que zero** e que **cada arquivo com passos tem pelo menos uma** (impede o verde vazio quando o recorte quebra); hoje são 36 (27, 4, 2, 3 e 0), número que o teste **não fixa** (o Dependabot e novas ações mudam a conta). `git diff --name-only` não lista nada em `.github/`.
4. **AC4 — cada burla reprova (autoteste com fonte sintética).** Teste permanente em memória (padrão `REL-FIX-016`, `:508-588`), sem tocar arquivo, alimenta `usesProblems` com `ci.yml` real **mais** a variante, e exige **pelo menos um problema** com número de linha e a mensagem do AC6, para cada uma de: P1, P2, P3, F4, F5, F6, F7, F10, F11, F11b, F11c, F12, F13, F14, F15, F16, F17, F18, F19, J1, J4, J5, D1, D5 (e F8, F9, F25, YAML inválido, só para provar que a regra não depende de o YAML ser válido), mais as de bloco do AC7. As variantes de A1, A2, A3, A5 e A6 do gate da `REL-FIX-016` (escape `\x2d`, `-`, quebra de linha escapada em aspas duplas, `uses :`, chave entre aspas, âncora `&up` no `env:` e `uses: *up`) entram **com o texto exato do gate** (`docs/qa/gates/REL-FIX-016-...yml:194-226`).
5. **AC5 — controles verdes (autoteste).** Aceitos, 0 problemas: C1 (`- uses: ação@<SHA> # v4.3.0`), `uses:` em 8 espaços com comentário de versão (a forma dos 36), J2, D4, F20 (`uses:` dentro de corpo de `run: |`), F23 (comentário de linha inteira), e o `ci.yml` real sem acréscimo. Cada controle prova que a regra **não é só "reprovar tudo"**.
6. **AC6 — mensagem útil.** Todo problema sai como `.github/workflows/<arquivo>:<linha>: <texto aparado, até 120 caracteres>` + o motivo ("forma de `uses` não reconhecida" ou "barra invertida fora de `run:`") + o conserto: `escreva o passo como "uses: <dono>/<repo>[/<caminho>]@<SHA de 40 hex minúsculos> # <versão>", em linha própria, sem aspas, sem espaço antes dos dois-pontos e fora de { }; se a palavra "uses" é só texto, troque por outra palavra`. Um teste confere que a mensagem de uma burla traz **o arquivo, o número da linha e as palavras do conserto** (`assert.match`), em pelo menos P1, P2, P3 e F16.
7. **AC7 — bloco `run:` sem buraco.** Autoteste dos casos de recorte, todos reprovados: `- run: |` seguido de `uses: ação@v4` na coluna das chaves irmãs; `"run": |` seguido de `uses : ação@v4`; `run: >-` seguido de `{ uses: ação@v4 }`; cabeçalho falso em comentário de fim de linha (`- name: X # nota: |` seguido de `"uses": ação@v4`); `uses:` na linha logo depois do **fim** do bloco. Aceitos: `uses:` dentro do corpo (F20) e comentário de linha inteira.
8. **AC8 — nada existente afrouxado.** O teste de `:84-91` fica **idêntico** (D6). Nenhuma asserção removida ou enfraquecida em `ci-workflows.test.ts` (o `@dev` registra o número de testes e de chamadas `assert.*` antes e depois, como em `docs/qa/estrategia-de-testes-e-cobertura.md` §1.5, regra 4). As mutações da `REL-FIX-016` (N1 a N12, C1 a C6, FP1, M1 a M12c, Q4 a Q21) seguem **mortas** e os controles verdes. Nenhum workflow editado.
9. **AC9 — comentário de limites.** O item (vii) (`:625-639`) deixa de mandar para "linha B-51" e passa a dizer que o escape na chave `uses` é recusado por esta story (REL-FIX-025). Item novo (viii) no mesmo comentário, na linguagem dos anteriores: o que o `AC22` lê (a forma única), o falso positivo aceito (palavra `uses` em `name:`, `with:` ou `run:` de uma linha), e o que **não** lê (tag, âncora e alias que montem a chave sem escrevê-la: B-52 e revisão do PR; a defesa de fundo é `permissions` sem escrita e revisão do PR). Só comentário.
10. **AC10 — gate de saída.** Em `web/`: o comando do arquivo (acima) verde (68 testes de hoje mais os novos). Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes (a linha "Piso de cobertura: OK." continua; o arquivo de guardrails não conta para a cobertura, cabeçalho `:1-2`). `npm run check:migrations` não é afetado.
11. **AC11 — escopo do diff.** `git diff --name-only` contra a base lista só `web/tests/unit/guardrails/ci-workflows.test.ts`, esta story e o gate do `@qa`. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `.aiox-core/`.
12. **AC12 — CI e fecho.** CI do PR verde nos 9 checks obrigatórios (`REQUIRED_CHECKS`, `ci-workflows.test.ts:18-28`). O orquestrador (`@devops`) registra no Change Log o run do PR e o do `main`, anota no gate da `REL-FIX-016` o fechamento da parte A1, A2, A3, A5, A6 e A12 do TEST-RF16-01 (a parte A9 segue aberta até a B-52) e atualiza o plano (B-51 Concluída).

## Mutações e provas obrigatórias

Duas camadas, como na `REL-FIX-016`: (1) **teste permanente em memória** (`@dev`): cada burla e cada controle abaixo vira caso do autoteste (AC4, AC5, AC7); (2) **mutação em cópia de trabalho** (`@qa`): uma por vez, com o comando do AC10, **desfeita** (`git checkout -- .github/workflows/ci.yml`; `git status` limpo no fim), nunca commitada, para provar que o `ci.yml` real é lido pelo mesmo caminho. O `harness.py` do `@sm` (`/tmp/claude-0/s/414586641564/scratchpad/sm-b51/harness.py`, que trabalha numa cópia da árvore) e o `variantes.json` são ponto de partida; o scratchpad pode ser limpo, então o texto das variantes está também na tabela acima.

**A. Burlas de workflow (hoje vivas; devem morrer com a mensagem do AC6), em cópia de `ci.yml`:** P1, P2, P3, F4, F10, F11b, F11c, F12, F14, F15, F16, F17, F18, F19, J4, J5 e as de bloco `run:` do AC7. **Devem continuar mortas** (por outra razão que não pode ser a única): F5, F6, F7, F9, F11, F13, F25, J1, D1, D5, C0. **Controles verdes:** C1, J2, D4, F20, F23, o `ci.yml` real.

**B. Mutantes do detector (o `@dev` e o `@qa` aplicam ao código novo, um por vez; cada um tem de derrubar pelo menos um teste):**

| Id | Mutante | Quem deve matar |
|---|---|---|
| X1 | tirar a flag `i` de `/\buses\b/i` | F15 |
| X2 | trocar `\buses\b` por `/uses:/` (só com dois-pontos colados) | P1, F10 |
| X3 | forma reconhecida com `{7,40}` ou `{39,}` no SHA | D5, ou 39 dígitos |
| X4 | forma reconhecida sem `$` (aceita lixo depois do SHA) | autoteste com `...@<SHA>"x` e `...@<SHA>,` (fluxo) |
| X5 | comentário de fim de linha aceito sem exigir espaço antes do `#` | autoteste com `@<SHA>#v4` |
| X6 | pular qualquer linha com `#` em qualquer posição | F13, F11c com `# x` |
| X7 | corpo de `run:` até o fim do arquivo (não termina no recuo) | `uses:` logo depois do fim do bloco (AC7) |
| X8 | coluna do bloco = recuo do traço, não da chave | `- run: |` + `uses:` irmão (AC7) |
| X9 | cabeçalho de bloco aceito dentro de comentário de fim de linha | `- name: X # nota: |` (AC7) |
| X10 | pular **todo** bloco `\|`/`>` e não só `run:` | autoteste com `path: \|` + `uses :` irmão |
| X11 | remover a regra da barra invertida | F16, F17, A1, A2, A3, A5 |
| X12 | regra da barra invertida também dentro de `run:` | os 34 usos de hoje (AC3) |
| X13 | varrer só `ci.yml` em vez de `workflowFiles` | autoteste do `deploy-edge-function.yml` ou `.yaml` sintético |
| X14 | afirmar `problems.length` fixo ou deixar de afirmar `[]` | AC3, ou controle C1 |
| X15 | remover o piso "total reconhecidas > 0" | autoteste com recorte quebrado (`[]` vazio) |
| X16 | aceitar valor com `docker://` ou `./` | D1, D3 (se D4 mantiver sem exceção) |
| X17 | mensagem sem número de linha ou sem conserto | AC6 |

## Tarefas

- [ ] 1. `@po` valida a story e decide D1 a D8 (nenhuma tarefa abaixo começa antes).
- [ ] 2. `@dev` (TDD, AC1): extrair o recorte `linhasForaDeComentarioERun` e o esqueleto de `usesProblems` com a regra de hoje; escrever o autoteste (AC4, AC5, AC7) **sem tocar workflow**; rodar e registrar o vermelho.
- [ ] 3. `@dev`: implementar as três camadas (AC2), a mensagem (AC6) e o teste sobre os arquivos reais com o piso "> 0" (AC3).
- [ ] 4. `@dev`: ajustar o comentário de limites (AC9); `lint`, `typecheck`, `npm test` na raiz e o arquivo em `web/` (AC10); `git diff --name-only` (AC11); registrar contagem de testes e de `assert.*` antes e depois (AC8).
- [ ] 5. `@qa`: mutações A (cópia de `ci.yml`, desfeitas) e B (mutantes do detector), controles, gate; File List e Change Log.
- [ ] 6. Orquestrador: PR, CI, fecho no gate da `REL-FIX-016` e no plano (AC12).

## Riscos

- **RISK-B51-01, falso positivo por `uses` em texto.** `name:`, `with:` ou `run:` de uma linha com a palavra `uses` reprova (F21, F22, F24). Hoje são 0. Aceito: falha alto, a mensagem manda trocar a palavra; é o mesmo padrão do FP1 da `REL-FIX-016` (`:625-639`).
- **RISK-B51-02, falso positivo em `run:`.** Só o **corpo** de bloco `run:` é pulado (F20); `run:` de uma linha com `uses` ou `\` fora do padrão pode reprovar. Hoje os 34 usos de `\` estão **todos em corpo de bloco `run:`** (conferido por script). Mitigação: AC3 prova 0 problemas nos arquivos reais.
- **RISK-B51-03, o recorte de bloco `run:` é a única superfície aberta.** Se o `@dev` reconhecer um cabeçalho que não é cabeçalho, pula linhas que tinham `uses`. Mitigações de desenho: cabeçalho estrito (só a chave `run`, com ou sem aspas, `|` ou `>`), coluna da **chave** e não do traço, "dúvida = varrer"; mitigações de prova: AC7 e X7 a X10. D2 oferece a alternativa de **não pular nada** (zero buraco, mais falso positivo).
- **RISK-B51-04, o formato que o Dependabot grava.** O Dependabot reescreve as linhas `uses:` (`.github/dependabot.yml:4`). A forma reconhecida aceita qualquer ` +#...` depois do SHA, que é o formato dos 36 de hoje. **Não conferi** que o Dependabot nunca grave `@<SHA>#v` (sem espaço) ou outra forma; se gravar, o teste vai reprovar o PR do Dependabot com a mensagem do AC6 (falha alto, conserto de um espaço).
- **RISK-B51-05, fim de linha CRLF.** Um arquivo com `\r` não casa a forma reconhecida (o `.` não pega `\r`) e reprovaria todas as linhas. Hoje 0 `\r` (`grep -c`); falha alto e o conserto é converter para LF. Não tratado de propósito.
- **RISK-B51-06, resíduo conhecido.** Chave que o parser monta sem escrever a palavra nem `\` (tag `!!binary`, merge key `<<: *a` apontando para mapa que **já** passou pela regra) continua fora do alcance de um teste de texto. Para o SHA isso não enfraquece nada (todo `uses` literal já foi checado); o efeito sobre contagem de upload é da B-52. Declarado no item (viii) (AC9).
- **RISK-B51-07, o Actions aceita cada forma?** Não conferido (ver abaixo). Reprovar uma forma que o Actions recusa de qualquer jeito (F8, F9, F25 são YAML inválido pelo PyYAML) é inofensivo; deixar passar uma que ele aceite é o risco. A regra reprova **todas**, por isso não depende da resposta.
- **RISK-B51-08, conflito de arquivo com a B-52.** Ver "Fronteira com a B-52".

## Fora de escopo

- **B-52 (âncora e alias):** nenhuma regra por `&` ou `*` nesta story; A9 segue viva. Só se cria o recorte reutilizável.
- Mudar qualquer workflow, `.github/dependabot.yml`, `.github/rulesets/main.json` ou permissões.
- A trava `upload-artifact` e as mutações vivas da `REL-FIX-007` (INFO-RF7-03).
- Exceções (`./`, `docker://`, reutilizável local): ver D4; nenhuma agora.
- Upload por outro meio em `run:` (`gh`, `curl`) e ação de outro nome que suba arquivo: limite (vii), defesa no AC7 da `REL-FIX-007` e `permissions` sem escrita.
- Conferir se a ação de terceiros, **mesmo fixada por SHA**, é confiável, ou se o SHA pertence ao repositório pretendido (um SHA de fork): fora do alcance de teste de texto.
- Ler YAML de verdade (alternativa C): exigiria mudar a regra 3 e o teste de importação.
- Qualquer outro arquivo de guardrail.

## Decisões abertas para o `@po`

- **D1 — Abordagem.** *Proposta:* **B** (detector de forma não reconhecida, falha fechada, só `node:*`). Alternativas A (regex mais larga) e C (leitor de YAML) com prós e contras na seção "Alternativas"; A reabre a lacuna, C é proibida pela regra 3 sem afrouxar o teste de importação.
- **D2 — Pular o corpo de `run:`?** O plano (linha B-52) e a missão falam em "fora de comentário e de bloco `run:`"; a linha **B-51** só exclui comentário de linha inteira. *Proposta:* pular só corpo de bloco `run:` com cabeçalho estrito e coluna da chave (RISK-B51-03), porque `run:` com shell em prosa ou comentário (`# usa jq`, `# this uses ...`) é o primeiro falso positivo previsível e o recorte será reaproveitado na B-52. *Alternativa mais segura:* não pular nada (zero superfície aberta; hoje 0 falso positivo); o custo é a primeira reprovação em `run:` acusar uma palavra inocente. Vale a mesma decisão para a B-52.
- **D3 — Regra da barra invertida.** *Proposta:* incluir (fecha F16, A1, A2, A3, A5 e a chave escapada, que a B-51 do plano cobre só pelo **valor**: o plano diz "valor sem aspas, barra invertida nem alias"; a **chave** escapada `"u\x73es"` não estava na lista A1 a A12 e passa hoje, F16). Hoje há 0 `\` fora de `run:`. *Alternativa:* não incluir e registrar F16 como resíduo no item (viii).
- **D4 — Exceções.** *Proposta:* nenhuma; `./`, `docker://` (com ou sem `@sha256:`) e `jobs.<id>.uses` local reprovam (J3, D2, D3) até haver caso real, com `USES_ALLOWLIST` revisada no PR quando houver. *Alternativa:* aceitar já `docker://…@sha256:<64 hex>` (digest imutável, o projeto já fixa imagens por digest em `ci.yml:282, 288, 294`); não há uso hoje.
- **D5 — Formas fixadas por SHA em outra grafia.** *Proposta:* reprovar F18 (fluxo com SHA), F19 (chave entre aspas com SHA), `uses:` com o valor na linha seguinte e `-   uses:`, porque a forma é **única** e a mensagem diz como reescrever; o plano diz "lida e fixada por SHA", e ler fluxo e aspas reabriria o problema. *Alternativa:* ler o fluxo de uma linha `{ ..., uses: x@SHA }` e aceitar (mais regex, mais superfície).
- **D6 — O `AC22` antigo (`:84-91`).** *Proposta:* **manter inalterado** e acrescentar o teste novo ao lado (nenhuma asserção afrouxada, revisão simples); na prática os dois rodam e o novo é o mais forte. *Alternativa:* substituir o corpo do teste de `:84-91` pelo detector (um teste só, mas o diff mexe num teste existente e o `@qa` precisa provar que nada afrouxou).
- **D7 — Estimativa.** O plano diz 0,1 d. *Proposta:* **0,25 a 0,3 d** (palpite, não medido), por causa do recorte de `run:`, do autoteste e das mutações B. Se o `@po` preferir 0,1 d, a saída é D2 = "não pular nada" e D3 = "não incluir", cortando AC7 e X7 a X12.
- **D8 — Ordem e dono do recorte.** *Proposta:* esta story primeiro, criando `linhasForaDeComentarioERun`; a B-52 reutiliza. *Alternativa:* a B-52 primeiro e esta reutiliza; só vale se a B-52 não passar a depender de decisão D2 própria.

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
| `web/tests/unit/guardrails/ci-workflows.test.ts` | recorte `linhasForaDeComentarioERun`, detector `usesProblems`, teste novo sobre os workflows reais, autoteste com fontes sintéticas (burlas, controles, bloco `run:`), ajuste do item (vii) e item (viii) no comentário de limites; o teste de `:84-91` fica igual |
| `docs/stories/REL-FIX-025.guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.md` | status, tarefas, Dev Agent Record, QA Results, File List, Change Log |
| `docs/qa/gates/REL-FIX-025-*.yml` | gate do `@qa` (criado pelo `@qa`) |

Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md` nem `docs/STATUS.md` (o plano e o gate da `REL-FIX-016` são atualizados pelo orquestrador no fecho, AC12).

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
