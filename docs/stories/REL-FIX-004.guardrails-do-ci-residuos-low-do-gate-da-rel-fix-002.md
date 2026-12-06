# REL-FIX-004 — Guardrails do CI: resíduos low do gate da REL-FIX-002 (TEST-RF2-05, TEST-RF2-11, TEST-RF2-12) e acompanhamento do PERF-RF2-06

**Status:** Done
**Tipo:** reforço de guardrail de teste de unidade (SDC) · **Data:** 2026-12-06
**Origem:** item **B-14** de `docs/plano-conclusao-2026-12.md:74` ("Guardrails do CI, resíduos low do gate da `REL-FIX-002` … Sabotagens correspondentes pegas pelos guardrails, ou aceitas por escrito"; `@devops`, `@qa`; 0,5 d). Achados no gate `docs/qa/gates/REL-FIX-002-e2e-publicos-no-conteiner-oficial-do-playwright.yml`: `TEST-RF2-05` (`:240-250`, low, aceito como backlog: `:417`, `:517`), `PERF-RF2-06` (`:251-263`, low, aceito como acompanhamento: `:418`, `:518`), `TEST-RF2-11` (`:424-434`, low, aberto: `:519`) e `TEST-RF2-12` (`:435-441`, low, aberto: `:520`). Sabotagens que sobreviveram: Q18 (`:176`), Q19 (`:177`), Q29 (`:187`), Q33 (`:191`), Q34 (`:192`), N3 e N3b (`:387-388`), N10 (`:399`). Convenção de ID `{área}-FIX-{nº}`: a série `REL-FIX` tem 001, 002 e 003 em `docs/stories/`; **004 conferido livre** (2026-12-06).
**Executor:** @dev (teste) · **Revisão:** @devops (CI) · **Gate:** @qa · **Estimativa:** 0,5 d (a do plano; realista com D1 = A, ver "Decisões do @po"; se passar de 1 d, parar e reportar ao @po).
**Escopo:** só `web/tests/unit/guardrails/ci-workflows.test.ts`. **Nenhuma linha de `.github/workflows/`** (nem comentário: com D1 = A o comentário de "três pontos" de `ci.yml:305-313` continua certo), **nenhuma linha de `web/src/`, banco, API, migration ou produção.** Sem dependência nova de execução (guardrails só podem importar `node:*` e `typescript`).
**Fronteira com o B-13:** o B-13 (Dependabot/Renovate atualizando tag e digest da imagem do Playwright, e tirar `@playwright/test` do grupo `development-minor-patch`) é **outra story e outro PR**. Esta story **não toca** `.github/dependabot.yml` nem automatiza nada. A troca de versão do Playwright continua manual em três pontos (tag, digest, tabela; `ci.yml:305-313`); esta story **não** acrescenta um quarto (decisão D1).

## Problema

O gate da `REL-FIX-002` fechou em CONCERNS com quatro resíduos low que não bloqueiam, mas que são sabotagens reais do CI que hoje passam em `npm test`. Valor: os 9 checks do ruleset da `main` são a única barreira automática antes do merge; um `continue-on-error`, um checkout que deixa o token no disco, um Node diferente do piso ou um navegador a menos na matriz deixariam esses checks verdes sem testar o que dizem testar, e ninguém perceberia na revisão de um diff de YAML.

| Achado | Sabotagem que sobrevive hoje | Por que passa |
|---|---|---|
| TEST-RF2-05 (a) | `continue-on-error: true` no job ou no passo de testes (Q18, Q19) | nenhuma asserção procura a chave; um check obrigatório ficaria verde com teste falhando |
| TEST-RF2-05 (b) | `persist-credentials: true` ou a chave apagada (Q29) | só `uses:` (SHA) e `permissions:` são conferidos (`ci-workflows.test.ts:77-93`) |
| TEST-RF2-05 (c) | tirar `node-version` do `setup-node` (Q33): o job passa a rodar o Node 24 da imagem do Playwright | `node-version` não é lido por nenhum teste |
| TEST-RF2-05 (d) | tirar `webkit-smoke` da matriz (Q34) | o AC16/AC20 expande a matriz por **lista fixa** (`ci-workflows.test.ts:58-60`), então `REQUIRED_CHECKS` (`:18-28`) continua satisfeito sem ler o YAML |
| TEST-RF2-11 | renomear a chave da tabela de `'1.61.1'` para `'1.62.0'` mantendo o digest antigo, junto com lockfile e tag (N10) | `PLAYWRIGHT_IMAGE_DIGESTS` (`:210-212`) é conferida só como estado atual; o (b3) (`:334-342`) só acusa digest repetido entre duas chaves, e a chave antiga some |
| TEST-RF2-12 | `shell: sh` (ou `'sh -e {0}'`) em **um passo** dos jobs em contêiner (N3, N3b) | o teste de shell (`:346-352`) só lê `defaults.run` |
| PERF-RF2-06 | (não é sabotagem) o contêiner pode ficar mais lento sem ninguém ver | amostras só no gate (`:371`, `:497-502`) |

## Como o teste lê o YAML hoje (conferido por leitura, 2026-12-06)

- Texto puro, sem parser: `ci` = `readFileSync` do `ci.yml` (`ci-workflows.test.ts:14-15`); `workflowFiles` lista os 5 workflows (`:13`); `jobBlock(id)` fatia o texto do job por indentação e remove linhas de comentário com `withoutComments` (`:214-224`); `containerOf(id)` lê `image` e `options` por regex (`:226-232`). Os guardrails **não podem** importar `yaml`/`js-yaml` (apesar de `yaml ^2.9.0` estar em `web/package.json:63`): `guardrails-sem-import.test.ts:13` só permite `node:*` e `typescript`.
- `withoutComments` remove só linhas **inteiras** de comentário (`^\s*#`); comentário no fim de uma linha com código continua no texto.
- Passos são separados por `split(/\n {6}- /)` (`:279`, `:286`); todos os cinco workflows usam passos com 6 espaços e chaves de passo com 8 (conferido em `deploy-edge-function.yml:73-81`, `schema-drift.yml:59-69`, `staging.yml:61-69`). As chaves de passo ficam no mesmo recuo de `defaults.run.shell` (`ci.yml:325`, `:408`), então o guardrail novo de shell precisa **separar a região `steps:`** de `defaults:` antes de procurar `shell:`.
- Asserções já existentes que a story **não** repete: SHA de 40 hex em todo `uses:` (`:77-84`); `permissions:` no topo e sem `write` (`:86-93`); segredo só por `env:` (`:95-103`); imagem, tag, `--user 1001`, ausência de instalação de navegador, mesma imagem nos dois jobs, `$RUNNER_TEMP`, tabela x lockfile, `defaults.run.shell: bash` (`:241-352`). Hoje o arquivo tem **23** testes (`test(`), igual ao "23/23" do gate.

## Estado real do `ci.yml` e dos outros workflows (conferido, 2026-12-06; reconferido pelo @po)

- **`continue-on-error`: zero ocorrências** nos cinco arquivos de `.github/workflows/`. Não há uso legítimo a preservar; o guardrail pode proibir a chave inteira, em todos os workflows. `strategy.fail-fast: false` (`ci.yml:390`) é outra chave e **continua permitida**.
- **`actions/checkout`**: 9 em `ci.yml`, 2 em `deploy-edge-function.yml` (`uses:` em `:74` e `:113`; `persist-credentials` em `:76` e `:115`), 1 em `schema-drift.yml` (`:61`/`:63`), 1 em `staging.yml` (`:62`/`:64`), 0 em `supabase-keep-alive.yml`. Total 13; **todos** com `persist-credentials: false` (9 + 2 + 1 + 1 ocorrências da chave). Sem a chave o padrão do `actions/checkout` é `true`, então "ausente" também é violação.
- **`actions/setup-node`**: 8 em `ci.yml` (`node-version` em `:47, 127, 210, 258, 335, 418, 485, 621`), 1 em cada um de `deploy-edge-function.yml` (`:81`), `schema-drift.yml` (`:69`) e `staging.yml` (`:69`); total 11, **todos** com `node-version: '22.18.0'`. `database-contract` (`ci.yml:153`) não usa Node. Não existe `.nvmrc`; a fonte do piso é `web/package.json:5-7` (`"engines": {"node": ">=22.18.0"}`). Nos jobs em contêiner o `setup-node` sobrepõe o Node 24 da imagem (gate `:107-110`: os testes rodaram com 22.18.0).
- **Matriz de navegadores** (`ci.yml:391-399`): `include` com `chromium-tablet-smoke`/`chromium`, `firefox-smoke`/`firefox`, `webkit-smoke`/`webkit`; o campo `browser` é só rótulo (comentário `:393`). O nome do job é `E2E Smoke (${{ matrix.project }})` (`:373`) e o ruleset exige os três (`REQUIRED_CHECKS`, `:25-27`).
- **Shell nos jobs em contêiner**: `defaults.run.shell: bash` (`ci.yml:325`, `:408`); hoje **nenhum passo** de `e2e-public` nem de `e2e-cross-browser` declara `shell:`. O único `shell: bash` em nível de passo está em `edge-contract` (`ci.yml:264`), fora do contêiner e fora do escopo.
- **Histórico do git no CI**: só o job `quality` faz `fetch-depth: 0` (`ci.yml:41`), e é nele que o `npm test` roda. Os demais checkouts são rasos. Um teste que compare a tabela com o histórico só teria dados no `quality` e quebraria em clone raso local, worktree e `push` sem `origin/main` buscado (ver D1).

## Decisões de desenho (propostas pelo @sm, ajustadas pelo @po)

Cada guardrail abaixo é **uma ou duas asserções novas** em `ci-workflows.test.ts`, no estilo do arquivo (texto + regex, sem parser, mensagem de falha que ensina o conserto). Nada exige mudar o `ci.yml`.

### G1 — TEST-RF2-05 (a): proibir `continue-on-error` (**implementar**)
- Asserção: para cada arquivo de `workflowFiles`, nenhuma linha de `withoutComments(source)` contém a chave `continue-on-error` seguida de `:`, **com ou sem aspas na chave e em qualquer posição da linha** (busca não ancorada, para pegar também a forma em fluxo `{ continue-on-error: true }` e a chave `"continue-on-error":`). Escopo: todos os workflows e todos os níveis (job e passo).
- `fail-fast: false` e comentários de linha inteira não disparam. Texto `continue-on-error:` dentro de um `run:` ou de comentário no fim de linha **dispara** (falso positivo aceito: falha alta e a mensagem diz o que fazer).
- Mensagem de falha: arquivo e linha, o risco ("um check obrigatório ficaria verde com o passo falhando") e o conserto ("remova a chave; uma exceção legítima exige mudar este guardrail com justificativa na story e aprovação do @po").
- Limite declarado (não coberto): `run: … || true` e `if: always()` mascarando falha ficam fora (ver "Fora de escopo").

### G2 — TEST-RF2-05 (b): `persist-credentials: false` em todo checkout (**implementar**)
- Asserção: para cada workflow, cada passo com `uses: actions/checkout@` tem, no mesmo passo, a linha `persist-credentials: false` (valor literal, sem aspas). Ausência = falha (o padrão é `true`). `'false'` entre aspas também falha (falso positivo aceito; a mensagem diz como escrever).
- **Controle de cobertura do recorte:** o número de linhas `uses: actions/checkout@` no texto sem comentários do arquivo é **igual** ao número de passos conferidos (um erro no `split` de passos não pode pular checkout em silêncio); e `ci.yml` tem `>= 1` checkout. Sem contagem total exata fixa no teste (acrescentar um job legítimo não pode quebrar o guardrail).
- Mensagem: arquivo, nome do passo e o conserto ("acrescente `with:` / `persist-credentials: false`; sem a chave o padrão do `actions/checkout` grava o token no `.git/config`").

### G3 — TEST-RF2-05 (c): `node-version` fixo e igual ao piso de `engines` (**implementar**)
- Asserção: para cada passo `actions/setup-node@` de **todos** os workflows, existe `node-version:` com valor de três números `^\d+\.\d+\.\d+$` (aspas simples, duplas ou nenhuma são aceitas e removidas antes de comparar), e o valor é **igual** ao piso de `web/package.json` `engines.node` (`>=22.18.0` → `22.18.0`, extraído com `/^>=(\d+\.\d+\.\d+)$/`; se `engines.node` sair desse formato, o teste falha dizendo isso). `22.x`, `lts/*`, `latest`, `24`, `node-version-file` ou ausência falham.
- Mesmo controle de cobertura do G2 (linhas `uses: actions/setup-node@` = passos conferidos; `ci.yml` com `>= 1`).
- Mensagem (atrito de subir o Node): "node-version X em <arquivo>/<passo> diferente do piso Y de web/package.json engines.node. Para subir o Node, mude `engines.node` e **todos** os `node-version` dos workflows no mesmo PR (`grep -rn \"node-version:\" .github/workflows`)".

### G4 — TEST-RF2-05 (d): matriz conferida contra `REQUIRED_CHECKS` (**implementar**)
- (1) O AC16/AC20 (`:56-62`) deixa de expandir a matriz por lista fixa (`:58-60`) e passa a expandir **a partir do `include` real** de `e2e-cross-browser` (linhas `- project: <nome>` do `jobBlock`), de modo que tirar `webkit-smoke` faça faltar `E2E Smoke (webkit-smoke)` e o teste falhar. Se o `include` não for encontrado (por exemplo, matriz reescrita como `project: [a, b]`), o teste **falha** dizendo que não reconheceu a matriz; nunca expande para vazio em silêncio.
- (2) Asserção explícita: o conjunto de `project` do `include` é **igual** (ordem livre, sem repetição) ao conjunto `E2E Smoke (…)` derivado de `REQUIRED_CHECKS`, e o job não tem `exclude:`.
- **Ajuste do @po:** o par `project`→`browser` **não** é conferido. O campo `browser` não é lido por nenhum passo (comentário `ci.yml:393`); guardá-lo só criaria atrito sem proteger nada.
- Igualdade estrita: um quarto navegador exige antes mudar `REQUIRED_CHECKS` e o ruleset (`.github/rulesets/main.json`), que é a regra do AC16. Mensagem diz isso.

### G5 — TEST-RF2-12: `shell` por passo nos jobs em contêiner (**implementar**)
- Asserção: nos jobs de `CONTAINER_JOBS` (`ci-workflows.test.ts:200`), na região que começa em `^ {4}steps:$` e vai até o fim do `jobBlock` (isolada de `defaults:`), qualquer ocorrência da chave `shell` seguida de `:` (busca não ancorada, com ou sem aspas na chave, para pegar também passo em fluxo) tem valor **exatamente** `bash`. `sh`, `'sh -e {0}'`, `bash -e {0}` (perde o `pipefail`), `pwsh`, `python` etc. falham. Nenhum `shell:` em passo também passa (vale o `defaults.run.shell: bash`).
- Controle: a região `steps:` precisa existir nos dois jobs (senão falha); o `defaults.run.shell: bash` não pode ser lido como shell de passo nem mascarar um passo `sh`. Complementa, sem substituir, o teste de `defaults` (`:346-352`).
- Mensagem: job, passo e o conserto ("tire o `shell:` do passo (vale o `defaults.run.shell: bash`) ou use `bash`; no contêiner o padrão seria `sh -e {0}` (dash)").

### G6 — TEST-RF2-11: tabela versão → digest só de acréscimo (**decidido: A, aceitar por escrito**; ver D1)
- Nenhuma asserção nova. Um **comentário** junto de `PLAYWRIGHT_IMAGE_DIGESTS` no próprio teste declara o limite: renomear a chave mantendo o digest antigo (N10), assim como colar um digest errado (N7), passa offline; quem pega é a primeira execução do CI do PR (os 4 checks públicos falham com "Executable doesn't exist" ou no `docker pull`), e eles são obrigatórios no ruleset. Cita TEST-RF2-11 e a decisão D1 desta story.

### G7 — PERF-RF2-06: acompanhamento, sem teste de tempo (**registro em documento**; ver D4)
- É acompanhamento, **não** guardrail: tempo de job no CI é ruidoso e um teste com limite seria frágil. **Nenhum teste e nenhuma asserção de duração.**
- Onde: seção `### Medições (PERF-RF2-06)` **desta story** (uma linha por execução). As execuções são as **mesmas** da janela de 30 da decisão D da `REL-FIX-002` (`docs/stories/REL-FIX-002…md:171`): a contagem de estabilidade do webkit continua onde a decisão D manda; aqui ficam só os tempos, com o id da execução para cruzar. Não coletar duas vezes.
- Quais números (por execução do `ci.yml`, só leitura, `gh run view <id> --json jobs`, campos `startedAt`/`completedAt` do job e dos passos): duração de `E2E Public` e dos três `E2E Smoke (…)`; passo "Initialize containers"; passo de testes do webkit; `npm ci` com hit ou miss do cache do npm (no `main`, depois do merge, o cache do contêiner deveria passar a dar hit: é a pergunta concreta aberta pelo gate `:251-263`).
- Linha de base (gate `:497-502`): ver a seção "Medições".

Segunda coleta (2026-12-06, depois do merge do PR #50; 8 execuções, total 26; mesmo método, só a tentativa 1):

- As 8 execuções têm os 4 jobs de navegador em `success`; cache do npm com hit nos 4 jobs em todas.
- `47643686062`: 1 teste repetido no Public (`accessibility-axe.spec.ts:50`, botão "Salvar Exame" desabilitado; B-32 do plano). `47646400567`: sabotagem proposital da `REL-FIX-007` nos 4 jobs (desfeita antes do PR #50). Nas outras 6, nenhum teste repetido.
- `47645998402`: o run terminou vermelho pelo job "Database Types" (B-34 do plano), que não é job de navegador; os tempos acima são da tentativa 1.
- Os números agregados da primeira coleta (medianas e máximos) **não foram recalculados** com estas 8 linhas; a conclusão continua sendo do @qa ao fim da janela.

## Critérios de aceite

> ACs numerados e verificáveis por comando ou leitura objetiva. "Mutação morre" = `npm test` falha **no teste indicado** com a mutação aplicada; "controle passa" = o arquivo `ci-workflows.test.ts` fica verde com o controle aplicado.

- [x] **AC1 (G1).** Há asserção em `ci-workflows.test.ts` que recusa a chave `continue-on-error` em **todos** os arquivos de `.github/workflows/`, em qualquer nível, com ou sem aspas na chave e em forma de fluxo, ignorando linhas inteiras de comentário. Passa no `ci.yml` de hoje. Prova: M1, M2, M3 e M17 morrem nela; M14 e M16 passam.
- [x] **AC2 (G2).** Todo passo com `actions/checkout@` (hoje 13: 9 + 2 + 1 + 1) tem `persist-credentials: false` no mesmo passo; o teste confere que o número de linhas `uses: actions/checkout@` de cada arquivo é igual ao de passos conferidos e que `ci.yml` tem `>= 1`. Prova: M4 e M5 morrem nele.
- [x] **AC3 (G3).** Todo passo com `actions/setup-node@` (hoje 11: 8 + 1 + 1 + 1) tem `node-version` de três números igual ao piso de `web/package.json` `engines.node`, com o mesmo controle de cobertura do AC2. Prova: M6, M7 e M8 morrem nele.
- [x] **AC4 (G4).** O teste AC16/AC20 não contém mais a lista literal `['chromium-tablet-smoke', 'firefox-smoke', 'webkit-smoke']` (leitura do diff) e expande a matriz a partir do `include` de `e2e-cross-browser`; há asserção de igualdade de conjuntos entre os `project` do `include` e os `E2E Smoke (…)` de `REQUIRED_CHECKS`, e de ausência de `exclude:`; matriz não reconhecida falha. O par `project`→`browser` **não** é conferido. Prova: M9, M10a e M10b morrem.
- [x] **AC5 (G5).** Nos dois jobs em contêiner, nenhum passo da região `steps:` declara `shell` com valor diferente de `bash` (inclusive em fluxo e com chave entre aspas); o `defaults.run.shell` não é lido como shell de passo. Prova: M11a, M11b e M18 morrem; M15 passa.
- [x] **AC6 (G6, D1 = A).** Nenhuma asserção nova sobre a tabela; existe comentário junto de `PLAYWRIGHT_IMAGE_DIGESTS` que cita TEST-RF2-11, N10, N7 e a decisão D1 desta story (leitura). O gate da `REL-FIX-004` (do @qa) registra `TEST-RF2-11: ACEITO POR ESCRITO (decisão D1 da REL-FIX-004)`. Nenhuma lista `SEALED_DIGESTS` nem "quarto ponto" no código ou no `ci.yml`.
- [x] **AC7 (G7).** A seção `### Medições (PERF-RF2-06)` existe nesta story com a tabela de colunas definida e a linha de base copiada do gate. Nenhuma asserção de tempo foi acrescentada: `git diff origin/main...HEAD -- web/tests | grep -E '^\+' | grep -E 'Date\.now|performance\.now|startedAt|completedAt|durationMs|hrtime'` devolve vazio. O preenchimento das linhas segue depois do Done, conforme D4; **não** bloqueia o fechamento desta story.
- [x] **AC8 (mutações).** Cada mutação da lista obrigatória foi aplicada em cópia de trabalho, testada e **desfeita**, nunca commitada; um registro por mutação (id, mutação, teste que a matou, primeira linha da mensagem de falha) está em "Medições > Mutações". Os controles M14, M15 e M16 passam. Ao final, `git diff --stat origin/main...HEAD -- .github` e `git status --short .github web/package.json web/package-lock.json` estão vazios.
- [x] **AC9 (escopo).** `git diff --name-only origin/main...HEAD` lista, de código, **apenas** `web/tests/unit/guardrails/ci-workflows.test.ts`; de documentação, só esta story, o gate da `REL-FIX-004` e, se o orquestrador atualizar, `docs/STATUS.md` e a linha B-14 do plano. **Se algum guardrail exigir mudar o `ci.yml` de fato (chave, valor, passo, comentário), parar e devolver ao @po:** a mudança deixa de ser só teste e precisa de prova por execução real do workflow na branch (`workflow_dispatch`, `ci.yml:16`), com link em "Medições", e revisão do @devops. O plano atual não prevê isso (todos os guardrails passam sobre o `ci.yml` de hoje).
- [x] **AC10 (sem dependência).** `guardrails-sem-import.test.ts` continua verde; o diff não acrescenta nenhum `import` além de `node:*`/`typescript` (sem `yaml`/`js-yaml`).
- [x] **AC11 (fronteira B-13).** Nenhum arquivo do Dependabot/Renovate é criado ou alterado (`git diff --name-only origin/main...HEAD -- .github` vazio).
- [x] **AC12 (gate de saída).** `npm run lint`, `npm run typecheck` e `npm test` **verdes na raiz**; a contagem de testes de `ci-workflows.test.ts` antes (23) e depois fica registrada no Dev Agent Record.
- [x] **AC13 (mensagens que ensinam).** Toda asserção nova tem mensagem que diz **onde** (arquivo, job ou passo) e **o que fazer** (o conserto, ou o caminho para uma exceção legítima). Prova: a primeira linha da mensagem de cada mutação, registrada no AC8, contém as duas coisas (leitura).
- [x] **AC14 (limites declarados).** Há comentário no teste, junto dos guardrails novos, que declara: (i) é leitura de **texto**, não prova de execução, inclusive nos workflows dormentes (`staging.yml`, `deploy-edge-function.yml`, `schema-drift.yml`); (ii) o que o regex não lê: âncoras e aliases do YAML (`&x`/`*x`/`<<:`), escalares em bloco (`|`, `>-`) e documentos múltiplos; para G2, G3 e G4 a forma não reconhecida **falha alto** (falso positivo), para G1 e G5 a busca não ancorada cobre fluxo e chave entre aspas; (iii) comentário no fim de uma linha com código não é removido por `withoutComments`. Leitura objetiva do diff.

## Mutações obrigatórias (aplicadas e desfeitas, nunca commitadas)

| Id | Mutação (cópia de trabalho) | Origem | Deve morrer em |
|---|---|---|---|
| M1 | `continue-on-error: true` no job `e2e-public` | Q18 | G1 |
| M2 | `continue-on-error: true` no passo de testes do `e2e-cross-browser` | Q19 | G1 |
| M3 | `continue-on-error: true` em um passo de `schema-drift.yml` (workflow dormente) | novo | G1 |
| M4 | `persist-credentials: true` no checkout do `e2e-public` | Q29 | G2 |
| M5 | apagar o `with:` / `persist-credentials: false` do segundo checkout de `deploy-edge-function.yml` (`:114-115`) | novo (padrão é `true`) | G2 |
| M6 | remover `node-version` do `setup-node` do `e2e-public` | Q33 | G3 |
| M7 | `node-version: '22.x'` no `e2e-cross-browser` | novo | G3 |
| M8 | `node-version: '22.18.0'` → `'22.17.0'` em `staging.yml:69` | novo (outro workflow) | G3 |
| M9 | remover o item `webkit-smoke` do `include` | Q34 | G4 |
| M10a | renomear `firefox-smoke` para `firefox-smoke-x` no `include` (ruleset intacto) | novo | G4 |
| M10b | acrescentar `exclude:` com `- project: webkit-smoke` à matriz | novo | G4 |
| M11a | `shell: sh` num passo de `e2e-cross-browser` | N3 | G5 |
| M11b | `shell: 'sh -e {0}'` num passo de `e2e-public` | N3b | G5 |
| M17 | `"continue-on-error": true` (chave entre aspas) num passo de `ci.yml` | novo (limite de regex) | G1 |
| M18 | passo em forma de fluxo `- { name: Probe, run: echo ok, shell: sh }` em `e2e-public` | novo (limite de regex) | G5 |

**Controles negativos (devem passar):** M14 `fail-fast: false` intacto (estado atual, conferido pelo G1 ao passar hoje); M15 `shell: bash` explícito num passo de `e2e-cross-browser`; M16 linha inteira de comentário `# continue-on-error: true` dentro do job `e2e-public`.

**Retiradas pelo @po (D1 = A):** M12 e M13 (lista selada). N10 fica registrado como limite aceito, não como mutação a matar.

Para iterar mais rápido, o @dev pode rodar só o arquivo pelo mesmo comando que `web/scripts/run-unit-tests.mjs` usa (dentro de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`); a prova final do AC12 é `npm test` na raiz, sem mutação aplicada.

## Definição de pronto

- AC1 a AC14 marcados; mutações M1 a M11b, M17 e M18 mortas e M14 a M16 verdes, tudo desfeito e registrado; `lint`, `typecheck`, `npm test` verdes na raiz; File List, Dev Agent Record e Change Log preenchidos; o gate da `REL-FIX-004` do @qa registra o novo status: TEST-RF2-05 e TEST-RF2-12 **fechados** (se as mutações morrerem na reaplicação), TEST-RF2-11 **aceito por escrito** (D1) e PERF-RF2-06 **em acompanhamento** com a seção de medições aberta. O fechamento do PERF-RF2-06 não é condição de Done (D4).

## Decisões do @po (2026-12-06)

- **D1 — TEST-RF2-11: A, aceitar por escrito.** Pergunta feita: que erro concreto a lista selada (B) impede que os guardrails atuais (tag × digest × versão do pacote, (b), (b2), (b3)) já não impedem? **Só um:** o N10, reaproveitar o digest antigo sob a chave nova. Esse erro (1) não chega à `main`: na primeira execução do PR os 4 checks públicos, obrigatórios no ruleset, falham alto ("Executable doesn't exist" ou pull da imagem antiga com o pacote novo); (2) é irmão do N7 (colar um digest errado), que B não pega e que já é o limite offline aceito; (3) B se contorna no mesmo arquivo (apagar a entrada selada, M13), então protege contra pressa, não contra descuido maior; (4) a proteção **decai em silêncio**: se o dev não selar a versão nova, nada falha e a próxima troca fica sem âncora; (5) acrescenta um ponto manual que nenhum robô do B-13 consegue fazer, contra o objetivo do B-13. Valor marginal: pegar o N10 alguns minutos antes, localmente. Custo: permanente. Fica o comentário de limite no teste (AC6). Se acontecer na janela da decisão D da `REL-FIX-002`, uma falha causada por tag e digest incoerentes **introduzidos no próprio PR** é defeito do PR; o @po a triará com o link ao declarar o fechamento do B-04.
- **D2 — Escopo de G1 a G3: todos os workflows.** Zero `continue-on-error`, 13/13 checkouts e 11/11 `setup-node` já conformes; custo zero hoje. Nos dormentes (`staging`, `deploy-edge-function`, `schema-drift`) o guardrail é **só leitura de texto**, não prova que o workflow roda nem que roda certo (AC14). G4 e G5 ficam em `ci.yml` (matriz e contêiner só existem lá).
- **D3 — `node-version`: igualdade com o piso de `engines`.** Testar no CI exatamente o piso declarado é a política coerente; só formato deixaria passar o M8. O atrito (subir o Node = `engines` + 11 `node-version` no mesmo PR) é aceito porque a mensagem ensina o conserto e o comando de busca (AC13). Sem `.nvmrc` novo.
- **D4 — PERF-RF2-06: sem limiar numérico.** Base existente: três amostras de branch/PR e **uma** do `main` (gate `:497-502`, "com n=3 … nada além disso se conclui"). Não há base para um número; não invento. Registro: quem preenche é o **@devops**, nas mesmas execuções e com o mesmo método da decisão D da `REL-FIX-002`; o **@qa** reconfere uma amostra e, ao fim das 30 execuções, escreve a conclusão (mediana e máximo por job, cache do npm no `main` com hit ou miss) num bloco datado do gate da `REL-FIX-004`; o **@po** decide então se abre item novo. A coleta continua depois do Done desta story; não a bloqueia.
- **D5 — Mutações: @dev aplica na implementação, @qa reaplica no gate** (pelo menos M1, M5, M8, M9, M11b, M17, M18 e os três controles), como na `REL-FIX-002`.
- **Ajustes do @po além das D:** G4 sem o par `project`→`browser` (rótulo não lido); G1 e G5 com busca não ancorada (fluxo e chave entre aspas) e M17/M18 novas; controle de cobertura do recorte de passos em G2/G3; AC13 (mensagens que ensinam) e AC14 (limites declarados, inclusive "texto, não execução"); escopo sem nenhuma linha em `.github/` (com D1 = A o comentário dos "três pontos" continua certo); comandos objetivos no AC7, AC8, AC9 e AC11.

## Dependências

- `REL-FIX-002` (Done): fonte do gate, do `ci.yml` em contêiner e da janela de 30 execuções (decisão D).
- Fora de escopo e **sem dependência**: `B-13` (atualização automática de tag e digest). Esta story não acrescenta ponto manual que o B-13 tenha de absorver.
- Sem dependência de produção, banco ou credenciais. Leitura de execuções do CI por `gh` (só leitura) para o PERF-RF2-06, pelo @devops.

## Tarefas

- [x] 1. Ler `ci-workflows.test.ts` inteiro e o `ci.yml` (jobs `e2e-public`, `e2e-cross-browser`); reutilizar `withoutComments`, `jobBlock`, `workflowFiles`, `CONTAINER_JOBS`.
- [x] 2. G1 e G2 (AC1, AC2): função pequena `stepsOf(source)` (separa passos por `\n {6}- `), controle de cobertura e asserções por arquivo.
- [x] 3. G3 (AC3): ler `engines.node` de `web/package.json` e comparar.
- [x] 4. G4 (AC4): extrair `include` de `e2e-cross-browser`; reescrever a expansão do AC16/AC20 sem a lista fixa (`:58-60`).
- [x] 5. G5 (AC5): isolar `steps:` do job em contêiner e recusar `shell` ≠ `bash`.
- [x] 6. G6 (AC6): só o comentário de limite junto de `PLAYWRIGHT_IMAGE_DIGESTS`.
- [x] 7. Comentário de limites (AC14) e revisão das mensagens (AC13).
- [x] 8. Mutações e controles (AC8), uma por vez; `git status --short .github` vazio ao fim.
- [x] 9. Conferir que a seção "Medições (PERF-RF2-06)" está como abaixo (AC7); o preenchimento é do @devops na janela.
- [x] 10. `npm run lint`, `npm run typecheck`, `npm test` na raiz (AC12).

## Testing

Só testes de unidade de guardrail (`node:test`, o arquivo existente). Asserções textuais determinísticas; as mutações provam que cada guardrail **morde**; os controles M14 a M16 provam que não há falso positivo nos casos legítimos conhecidos. Nenhum teste E2E novo, nenhum teste de tempo, nunca `skip`/`todo`/`only` (e nenhum `fixme`).

## Riscos

- **Regex sobre YAML** é frágil com fluxo, âncoras, chaves entre aspas e blocos dobrados (o gate já viu isso no Q32). Mitigação: busca não ancorada nas proibições (G1, G5), falha alta nas exigências (G2, G3, G4), controle de cobertura do recorte e limites declarados (AC14).
- **Atrito em mudança legítima:** subir o Node (D3), acrescentar navegador (G4) ou um workflow novo sem `persist-credentials: false` passam a falhar. Desejado; mitigado pelas mensagens do AC13.
- **Falso positivo em texto:** `continue-on-error:` dentro de um `run:` ou em comentário no fim da linha dispara o G1. Aceito (falha alta, mensagem clara).
- **N10 aceito (D1):** a troca de versão com digest reaproveitado só é pega no CI do PR.
- **Mudança de CI sem prova:** se o @dev concluir que algum guardrail exige editar o `ci.yml`, vale o AC9 (parar, devolver ao @po; prova por `workflow_dispatch`).

## Fora de escopo

- B-13 (Dependabot/Renovate, sair do grupo `development-minor-patch`).
- `run: … || true`, `if: always()` mascarando falha, `timeout-minutes` do job (Q25), `services:`/`--privileged` (Q31), `apt` com `sudo` (Q17), script de instalação escondido (Q15): low já classificados "sem risco real" ou fora do escopo no gate.
- Provar que o digest é o do registro (limite N7); lista selada da tabela (D1).
- Qualquer teste de duração; qualquer mudança em `.github/`, `web/src/`, banco ou produção.

## Dev Notes (conferido por leitura, 2026-12-06)

- Cabeçalho do arquivo de teste (`ci-workflows.test.ts:1-5`) e `guardrails-sem-import.test.ts` (`:13`, `ALLOWED_RUNTIME_MODULE`) mandam: sem import de `src/` e sem parser de YAML.
- `jobBlock` já remove comentários de linha inteira; as varreduras por arquivo devem usar `withoutComments` também (M16 depende disso).
- Contagens de hoje, para o registro (não como asserção fixa): 13 checkouts, 11 `setup-node`, 3 itens na matriz, 2 jobs em contêiner, 0 `continue-on-error`.
- `engines.node` é `>=22.18.0` (`web/package.json:5-7`); extrair o piso com `/^>=(\d+\.\d+\.\d+)$/`.
- Ignorar arquivos temporários `web/tests/e2e/zz-*` de outro agente, se aparecerem no `git status`; não entram no diff.

## Registro do @sm

- [AUTO-DECISION] Id `REL-FIX-004` → confirmado livre (existem 001, 002, 003) (razão: convenção `{área}-FIX-{nº}`).
- [AUTO-DECISION] G1 a G3 em todos os workflows, não só E2E → proposto, deixado como D2 para o @po (razão: zero ocorrências hoje, custo de exceção é uma linha).
- [AUTO-DECISION] TEST-RF2-11: recomendo B (âncora) sobre C (histórico do git) → razão: só o job `quality` tem `fetch-depth: 0` (`ci.yml:41`). (O @po decidiu A; ver D1.)
- [AUTO-DECISION] PERF-RF2-06 sem teste de tempo → razão: ruído de duração no CI; registro em tabela e limiar do @po (D4).

## Registro do @po

- [AUTO-DECISION] D1 B × A → **A** (razão: B só pega o N10, que já falha alto no CI do PR antes da `main`; decai em silêncio e acrescenta ponto manual contra o B-13).
- [AUTO-DECISION] Par `project`→`browser` no G4 → **retirado** (razão: `browser` é rótulo não lido, `ci.yml:393`).
- [AUTO-DECISION] Limiar do PERF-RF2-06 → **nenhum** (razão: uma amostra do `main` e três de branch/PR não sustentam número).
- [AUTO-DECISION] Comentário de "quarto ponto" no `ci.yml` → **não aprovado** (razão: com D1 = A não há quarto ponto; escopo sem `.github/`).

## File List

- `web/tests/unit/guardrails/ci-workflows.test.ts` (modificado: G1 a G5, AC16/AC20 lendo o `include`, comentários do AC6 e do AC14)
- `docs/stories/REL-FIX-004.guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.md` (esta story)
- (do @qa) `docs/qa/gates/REL-FIX-004-…yml`

## Dev Agent Record

**Agente:** @dev (Dex) · **Modo:** YOLO · **Data:** 2026-12-06 · **Branch:** `claude/modest-dijkstra-56jew1`

### Contagens (AC12)
- `ci-workflows.test.ts`: **24 antes** (não 23: a `REL-FIX-006` acrescentou `REL-FIX-006 (AC8)`, que não foi alterado) → **29 depois** (+5: G1, G2, G3, G4, G5; o AC16/AC20 foi reescrito, não somado). Rodado sozinho: 29/29.
- `npm test` na raiz: 1013 antes → **1018** (pass 1018, fail 0, skipped 0, todo 0, cancelled 0).
- `npm run lint` e `npm run typecheck` na raiz: verdes.

### Diferenças entre o texto da story e o código atual (`main` em `ea0b173`, depois da `REL-FIX-006`)
Nenhuma muda o sentido de um AC; são números.
- Contagem de testes do arquivo: a story diz 23 (AC12, "Como o teste lê o YAML hoje"); o real antes desta story era 24.
- `ci.yml` cresceu 13 linhas no `e2e-cross-browser` (`id: smoke`, `id: summary`, passo `Upload Playwright rastro (smoke)`, linhas 437, 444 e 450-459). As linhas citadas até `:418` continuam certas (`:305-313`, `:325`, `:373`, `:390-399`, `:408`, `:41`, `:16`, `:153`, `:264`). Depois disso: `node-version` do `e2e-auth-local` em `:498` (story: `:485`) e do `e2e-auth-hosted` em `:634` (story: `:621`).
- Contagens de checkouts e `setup-node` sem mudança: 13 checkouts (9 + 2 + 1 + 1) e 11 `setup-node` (8 + 1 + 1 + 1), todos conformes; 0 `continue-on-error`; 3 itens na matriz; 2 jobs em contêiner; nenhum `shell:` em passo dos jobs em contêiner (o novo passo de upload da `REL-FIX-006` não declara `shell`).
- Linhas citadas do próprio `ci-workflows.test.ts` (`:18-28`, `:58-60`, `:210-212`, `:214-224`, `:334-342`, `:346-352`) valiam até este diff (o teste da `REL-FIX-006` foi acrescentado no fim); depois deste diff elas se deslocam.

### Decisões e notas de implementação
- [AUTO-DECISION] Controle de cobertura do G2/G3 → conta **toda menção** a `actions/checkout@` / `actions/setup-node@` no texto sem comentários (não só linhas `uses:` em bloco) e exige igualdade com os passos reconhecidos (razão: um passo em forma de fluxo ou com recuo diferente fica de fora do recorte e precisa falhar alto, como pede o AC14 (ii); é superconjunto do "número de linhas `uses:`" do AC2).
- [AUTO-DECISION] Recorte de passos do G2/G3 (`workflowSteps`) → separa por job (para a mensagem dizer arquivo, **job** e passo) e encerra cada passo na primeira linha com recuo menor que 8 (razão: sem isso o cabeçalho do job seguinte entrava no último passo do job anterior).
- [AUTO-DECISION] G4: além do `exclude:` e da lista de `project`, a matriz só é "reconhecida" se `strategy.matrix` tiver só a chave `include` e todo item do `include` começar por `- project:` (razão: "matriz não reconhecida falha", AC4; uma dimensão extra ou um item em outra forma não pode passar em silêncio).
- [AUTO-DECISION] G3 aceita `node-version` com aspas simples, duplas ou sem aspas (como a story diz); G5 aceita `bash` entre aspas (mesmo valor no YAML). G2 exige `persist-credentials: false` literal, com recuo de 10 espaços sob `with:` (aspas falham, falso positivo aceito pela story).
- A mensagem do AC16/AC20 (`job "…" ausente de ci.yml`) foi reescrita para ensinar o conserto (AC13), porque M9 e M10a também morrem nela.
- Linha de base (TDD): antes da mudança no teste, **todas** as 18 mutações/controles (M1 a M11b, M14 a M18) passavam nos 24 testes (nenhuma morria); depois, as 15 mutações morrem e os 3 controles passam. Registro completo (diff de cada mutação e saída do `node --test`) fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/b14-dev/` (`baseline-old-test.log`, `mutations.log`).
- Sondas extras (fora da tabela, só informativas): X1 `persist-credentials: 'false'` (com aspas) morre no G2; X2 `node-version: 22.18.0` sem aspas passa; X3 `node-version-file: web/package.json` no lugar de `node-version` morre no G3.
- AC6: a parte do gate ("o gate da `REL-FIX-004` registra TEST-RF2-11: ACEITO POR ESCRITO") é do @qa; do lado do @dev, só o comentário junto de `PLAYWRIGHT_IMAGE_DIGESTS`.
- AC7: a seção "Medições (PERF-RF2-06)" já estava como a story define; o grep do AC7 sobre o diff de `web/tests` devolve vazio. O preenchimento das linhas é do @devops (D4).
- AC10: nenhum `import` novo (o diff não tem linha `+import`); `guardrails-sem-import.test.ts` verde no `npm test`.
- Nada em `.github/`, `web/src/`, `dependabot.yml`, plano ou `STATUS.md`. Sem `skip`/`todo`/`only`/`fixme`.

### Não verificado / não executado
- Nenhuma execução real do workflow (não era pedida: nenhum guardrail exigiu mudar o `ci.yml`, AC9).
- CodeRabbit: não executado (CLI em WSL, ausente neste ambiente).
- A reaplicação das mutações pelo @qa (D5) e o registro do gate são do @qa.

## QA Results

**Revisor:** Quinn (@qa) · **Data:** 2026-12-06 · **Head revisado:** `c903700` (base `ea0b173`) · **Gate:** `docs/qa/gates/REL-FIX-004-guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.yml`

**Decisão: CONCERNS** (nenhum achado bloqueia; três low novos e uma observação).

- **Reexecutado pelo @qa (raiz):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 1018 testes, 1018 pass, 0 fail, 0 skipped, 0 todo, 0 cancelled. `ci-workflows.test.ts` sozinho: 29/29 (24 em `ea0b173`).
- **Mutações obrigatórias (D5, todas, não só o mínimo):** M1 a M11b, M17 e M18 **mortas** no guardrail indicado (M9, M10a e M10b também no AC16/AC20); controles M14, M15 e M16 **verdes** (29/29). Cada uma desfeita com `git checkout --`; `git status --short` vazio depois de cada uma e no fim. Mensagens copiadas no gate.
- **Burlas do @qa (26):** 19 mortas (chave com espaço antes dos dois-pontos, entre aspas, dentro de `with:`; `persist-credentials` em comentário de fim de linha, `"false"`, `no`, `False`; checkout em fluxo; `node-version: ${{ matrix.node }}`; `engines.node` trocado, o G3 acompanha; `fromJSON` na matriz; `project` duplicado; `shell : sh`, `pwsh`, `bash -e {0}`, `>-`, dois `shell:` no passo). 7 vivas: terceiro job em contêiner (TEST-RF4-01), escape `\x2d` e chave complexa `?` (TEST-RF4-03), chave duplicada e `node-version-file` junto (informativas), `PLAYWRIGHT_PROJECT` fixo e `if:` com `matrix.project` (fora do escopo, OBS-RF4-04).
- **Mudanças legítimas (9):** passam o SHA novo do checkout (Dependabot), comentário de linha inteira, `node-version` sem aspas, `fetch-depth: 0` e um workflow novo sem checkout (só o AC12 antigo, de lista fixa, falha). Falham: comentário de fim de linha com `continue-on-error:` (declarado), `persist-credentials: false # …` e `node-version: '22.18.0' # …` e texto `shell:` dentro de `run:` (TEST-RF4-02).
- **AC6:** TEST-RF2-11: ACEITO POR ESCRITO (decisão D1 da REL-FIX-004). Comentário junto de `PLAYWRIGHT_IMAGE_DIGESTS` conferido; sem lista selada nem quarto ponto.
- **AC7:** seção de medições e linha de base conferidas contra o gate da `REL-FIX-002`; faltam as linhas por execução (id, evento, jobs, Initialize containers, testes do webkit, cache do npm), do `gh run view <id> --json jobs` nas execuções da decisão D, pelo @devops (D4).
- **AC9:** os commits desta story (`af5b787`, `ebbfdbf`, `c903700`) tocam só o teste e a story; o restante do name-only vem de `306ad41` (pós-merge da `REL-FIX-006`). Espírito cumprido (REQ-RF4-05, low).
- **REL-FIX-006 (AC8)** intacto (só linha de contexto no diff).
- **Achados:** TEST-RF4-01 (low, terceiro job em contêiner escapa do G5), TEST-RF4-02 (low, falsos positivos com comentário de fim de linha; mensagem do G2 engana), TEST-RF4-03 (low, sintaxes raras de chave escapam do G1), OBS-RF4-04 (info, fora do escopo), REQ-RF4-05 (low, processo). Nenhum bloqueia.
- **Origem:** depois do merge, TEST-RF2-05 e TEST-RF2-12 podem ser **fechados** no gate da `REL-FIX-002` (texto proposto em `closure_proposal_rel_fix_002` do gate); TEST-RF2-11 aceito por escrito; PERF-RF2-06 continua em acompanhamento.
- **Não executado:** execução real do workflow (não pedida); se o parser do Actions aceita chave duplicada, escape e chave complexa; CodeRabbit (WSL ausente).
- [AUTO-DECISION] Mudar o Status para Done → não mudado pelo @qa (razão: a missão limita a edição da story a QA Results e Change Log); recomendado ao orquestrador InReview → Done.

## Medições

### Mutações (AC8)
Aplicadas pelo @dev uma por vez em cópia de trabalho (edição por número de linha com conferência do conteúdo), rodando só `ci-workflows.test.ts`, e desfeitas com `git checkout --` em seguida; `git status --short .github` vazio depois de cada uma. Linhas dos workflows em `ea0b173`.

| Id | Mutação aplicada | Resultado | Teste que a matou | Primeira linha da mensagem |
|---|---|---|---|---|
| M1 | `continue-on-error: true` no job `e2e-public` (depois de `ci.yml:302`) | morta | G1 | `.github/workflows/ci.yml:303: continue-on-error deixaria um check obrigatório verde com o passo falhando. Remova a chave; uma exceção legítima exige mudar este guardrail com justificativa na story e aprovação do @po.` |
| M2 | `continue-on-error: true` no passo `id: smoke` do `e2e-cross-browser` | morta | G1 | `.github/workflows/ci.yml:438: continue-on-error deixaria um check obrigatório verde com o passo falhando. Remova a chave; …` |
| M3 | `continue-on-error: true` no passo de checkout de `schema-drift.yml` | morta | G1 | `.github/workflows/schema-drift.yml:62: continue-on-error deixaria um check obrigatório verde com o passo falhando. Remova a chave; …` |
| M4 | `persist-credentials: true` no checkout do `e2e-public` (`ci.yml:330`) | morta | G2 | `.github/workflows/ci.yml, job e2e-public, passo "Checkout repository": checkout sem "persist-credentials: false". Acrescente "with:" / "persist-credentials: false" (literal, sem aspas); sem a chave o padrão do actions/checkout grava o token no .git/config.` |
| M5 | apagar `with:` / `persist-credentials: false` de `deploy-edge-function.yml:114-115` | morta | G2 | `.github/workflows/deploy-edge-function.yml, job deploy, passo "Checkout repository": checkout sem "persist-credentials: false". Acrescente …` |
| M6 | remover `node-version` do `setup-node` do `e2e-public` (`ci.yml:335`) | morta | G3 | `.github/workflows/ci.yml, job e2e-public, passo "Setup Node.js 22": setup-node sem node-version (o job usaria outro Node, no contêiner o da imagem). Acrescente node-version: '22.18.0'. Para subir o Node, mude engines.node de web/package.json e todos os node-version dos workflows no mesmo PR (grep -rn "node-version:" .github/workflows).` |
| M7 | `node-version: '22.x'` no `e2e-cross-browser` (`ci.yml:418`) | morta | G3 | `.github/workflows/ci.yml, job e2e-cross-browser, passo "Setup Node.js 22": node-version '22.x' não é X.Y.Z fixo. Use '22.18.0' (piso de web/package.json engines.node). Para subir o Node, …` |
| M8 | `'22.18.0'` → `'22.17.0'` em `staging.yml:69` | morta | G3 | `.github/workflows/staging.yml, job apply, passo "Setup Node.js 22": node-version 22.17.0 diferente do piso 22.18.0 de web/package.json engines.node. Para subir o Node, …` |
| M9 | remover o item `webkit-smoke` do `include` (`ci.yml:398-399`) | morta | AC16/AC20 e G4 | `job "E2E Smoke (webkit-smoke)" ausente de ci.yml (nomes dos jobs, com a matriz de e2e-cross-browser expandida pelo include). Devolva o job ou o project ao include; …` / G4: `ci.yml, job e2e-cross-browser: o include da matriz (chromium-tablet-smoke, firefox-smoke) difere dos checks E2E Smoke (…) obrigatórios (…). Devolva o project ao include; …` |
| M10a | `firefox-smoke` → `firefox-smoke-x` no `include` (`ci.yml:396`) | morta | AC16/AC20 e G4 | `job "E2E Smoke (firefox-smoke)" ausente de ci.yml (…)` / G4: `ci.yml, job e2e-cross-browser: o include da matriz (chromium-tablet-smoke, firefox-smoke-x, webkit-smoke) difere dos checks E2E Smoke (…) obrigatórios (…). …` |
| M10b | `exclude:` com `- project: webkit-smoke` depois do `include` | morta | AC16/AC20 e G4 | `ci.yml, job e2e-cross-browser: a matriz tem exclude:, que tira um check obrigatório sem mexer no include. Remova o exclude:; para tirar um navegador, mude antes REQUIRED_CHECKS (ci-workflows.test.ts), .github/rulesets/main.json e o runbook (regra do AC16).` |
| M11a | `shell: sh` no passo `Install dependencies` do `e2e-cross-browser` | morta | G5 | `ci.yml, job e2e-cross-browser, passo "Install dependencies": shell "sh" no passo. Tire o shell: do passo (vale o defaults.run.shell: bash) ou use bash; no contêiner o padrão seria sh -e {0} (dash).` |
| M11b | `shell: 'sh -e {0}'` no passo `Install dependencies` do `e2e-public` | morta | G5 | `ci.yml, job e2e-public, passo "Install dependencies": shell "sh -e {0}" no passo. Tire o shell: do passo …` |
| M17 | `"continue-on-error": true` (chave entre aspas) no passo `Install dependencies` do `e2e-public` | morta | G1 | `.github/workflows/ci.yml:342: continue-on-error deixaria um check obrigatório verde com o passo falhando. Remova a chave; …` |
| M18 | passo em fluxo `- { name: Probe, run: echo ok, shell: sh }` no `e2e-public` | morta | G5 | `ci.yml, job e2e-public, passo "{ name: Probe, run: echo ok, shell: sh }": shell "sh" no passo. Tire o shell: do passo …` |
| M14 (controle) | `fail-fast: false` intacto (estado atual) | passou (29/29) | — | — |
| M15 (controle) | `shell: bash` explícito no passo `Install dependencies` do `e2e-cross-browser` | passou (29/29) | — | — |
| M16 (controle) | linha inteira `# continue-on-error: true` no job `e2e-public` | passou (29/29) | — | — |

Mutações vivas: nenhuma. Antes da mudança no teste, as 15 mutações sobreviviam (24/24 verdes em cada uma).

### Medições (PERF-RF2-06)
Linha de base copiada do gate (`REL-FIX-002-…yml:497-502`), em segundos, Public / chromium / firefox / webkit: execução 1: 317 / 68 / 74 / 98; execução 2: 321 / 53 / 59 / 78; PR: 315 / 72 / 68 / 72; main (uma execução): 310 / 48 / 48 / 92. Passo de testes do webkit: 45, 26, 15 (main 29). Initialize containers: 19-27. Cache do npm: miss nos 4 jobs no PR (esperado; o `main` só ganha entrada de contêiner depois do merge).

Preenche: @devops, nas mesmas execuções da decisão D da `REL-FIX-002`. Reconfere uma amostra e conclui: @qa (gate da `REL-FIX-004`). Sem limiar numérico (D4).

| Execução (id) | Evento | Public | chromium | firefox | webkit | Initialize containers | Testes webkit | Cache do npm (hit/miss) |
|---|---|---|---|---|---|---|---|---|
| `47585126165` | push (`5a0e4ea`) | 278 | 68 | 68 | 113 | 27 / 19 / 26 / 29 | 50 | miss nos 4 |
| `47588917854` | workflow_dispatch (`3182fb4`) | 315 | 62 | 66 | 92 | 25 / 27 / 23 / 19 | 46 | hit nos 4 |
| `47589751805` | pull_request (`3506657`) | 313 | 57 | 68 | 72 | 19 / 19 / 28 / 28 | 19 | hit nos 4 |
| `47590397848` | push (`48db8b5`) | 277 | 61 | 66 | 93 | 26 / 19 / 25 / 19 | 45 | hit nos 4 |
| `47591042912` | workflow_dispatch (`a967592`) | 291 | 68 | 59 | 84 | 37 / 28 / 19 / 36 | 18 | hit nos 4 |
| `47591690797` | pull_request (`f69ebe3`) | 284 | 85 | 65 | 73 | 28 / 29 / 27 / 29 | 19 | hit nos 4 |
| `47594186889` | push (`ef1ee54`) | 320 | 58 | 63 | 93 | 23 / 26 / 19 / 19 | 44 | hit nos 4 |
| `47594647590` | workflow_dispatch (`11d359d`) | 254 | 61 | 131 | 85 | 24 / 26 / 30 / 28 | 34 | hit nos 4 |
| `47595504201` | workflow_dispatch (`8f59f1a`) | 321 | 65 | 123 | 108 | 19 / 26 / 19 / 28 | 51 | hit nos 4 |
| `47595943733` | pull_request (`8853d37`) | 251 | 57 | 66 | 70 | 24 / 19 / 26 / 27 | 17 | hit nos 4 |
| `47596141296` | workflow_dispatch (`ef1ee54`) | 184 (cancelled) | 59 | 76 | 103 | 27 / 19 / 35 / 28 | 50 | hit nos 4 |
| `47596492451` | push (`0e24ce7`) | 303 | 68 | 73 | 78 | 18 / 30 / 30 / 28 | 20 | hit nos 4 |
| `47598416139` | workflow_dispatch (`210e991`) | 248 | 78 | 133 | 80 | 25 / 35 / 25 / 20 | 25 | hit nos 4 |
| `47637569053` | pull_request (`c962818`) | 251 | 63 | 112 | 81 | 25 / 19 / 48 / 29 | 23 | hit nos 4 |
| `47638096437` | push (`ea0b173`) | 319 | 55 | 62 | 75 | 30 / 19 / 19 / 19 | 27 | hit nos 4 |
| `47638793547` | workflow_dispatch (`c903700`) | 278 | 63 | 60 | 75 | 28 / 24 / 25 / 20 | 24 | hit nos 4 |
| `47639466064` | pull_request (`8960f33`) | 313 | 63 | 59 | 70 | 19 / 28 / 27 / 26 | 18 | hit nos 4 |
| `47640048554` | push (`a343452`) | 312 | 65 | 61 | 94 | 21 / 28 / 18 / 40 | 20 | hit nos 4 |
| `47643686062` | workflow_dispatch (`91462a8`) | 347 | 55 | 63 | 74 | 27 / 18 / 22 / 24 | 17 | hit nos 4 |
| `47644433969` | pull_request (`9bd7ae5`) | 321 | 66 | 62 | 77 | 20 / 28 / 19 / 19 | 26 | hit nos 4 |
| `47645267270` | push (`27bb66d`) | 257 | 64 | 64 | 111 | 24 / 25 / 28 / 19 | 57 | hit nos 4 |
| `47645478683` | pull_request (`50202f7`) | 274 | 61 | 61 | 70 | 25 / 25 / 19 / 27 | 17 | hit nos 4 |
| `47645998402` | push (`74a3632`) | 326 | 57 | 71 | 101 | 31 / 25 / 28 / 27 | 50 | hit nos 4 |
| `47646400567` | workflow_dispatch (`d784ecc`) | 311 | 65 | 64 | 88 | 19 / 19 / 27 / 30 | 25 | hit nos 4 |
| `47647351502` | pull_request (`46fd85d`) | 282 | 53 | 69 | 80 | 29 / 20 / 28 / 27 | 22 | hit nos 4 |
| `47648162991` | push (`9940b65`) | 288 | 63 | 66 | 91 | 27 / 27 / 27 / 23 | 42 | hit nos 4 |
| `47654389393` | pull_request (`ed3a899`) | 310 | 63 | 62 | 67 | 19 / 26 / 20 / 26 | 16 | hit nos 4 |
| `47655191098` | push (`0c9d192`) | 314 | 72 | 65 | 92 | 20 / 32 / 19 / 20 | 45 | hit nos 4 |
| `47665831137` | pull_request (`74e291c`) | 263 | 54 | 74 | 72 | 25 / 23 / 28 / 25 | 18 | hit nos 4 |
| `47666514932` | push (`c966431`) | 317 | 67 | 61 | 95 | 19 / 28 / 20 / 40 | 22 | hit nos 4 |

Notas do @devops (coleta de 2026-12-06, 18 execuções; duração em segundos; "Initialize containers" na ordem Public / chromium / firefox / webkit; só a tentativa 1 de cada execução, e nenhuma teve tentativa 2):

- Método: `gh api …/actions/workflows/ci.yml/runs?created>=<data do merge do PR #42>` e, por execução, `…/runs/<id>/attempts/1/jobs` (campos `started_at`/`completed_at` do job e dos passos); cache do npm lido no log de cada um dos 4 jobs ("Cache restored from key" = hit).
- Cache do npm: **miss** nos 4 jobs só na primeira execução depois do merge (`47585126165`, push no `main`); **hit** nos 4 jobs em todas as 17 seguintes, inclusive em PR e `workflow_dispatch`. Responde a pergunta aberta pelo gate da `REL-FIX-002` (`:251-263`).
- `47596141296`: execução cancelada pela concorrência do workflow quando entrou o push do `0e24ce7` no `main` (mesmo grupo `workflow`+`ref`; inferido pelo horário); só o "E2E Public" foi cancelado, aos 184 s; os três smoke já tinham terminado em sucesso.
- Firefox acima de 110 s (`47594647590`, `47595504201`, `47598416139`, `47637569053`): nas três primeiras, estouro de 60 s do teste das duas abas com repetição (B-26); na quarta não houve teste repetido, e o "Initialize containers" levou 48 s.
- Execuções com teste repetido (`flaky`), para cruzar: `47588917854` (Public, `planilha-pdf-download.spec.ts:12:7`, botão "Salvar Exame" desabilitado até o limite de 30 s; ver B-27 no plano), `47591690797` (chromium, teste das duas abas; B-22), `47594647590` e `47595504201` (firefox; B-26), `47598416139` (sabotagem proposital da `REL-FIX-006` nos três smoke, mais o estouro do firefox da B-26).
- Resumo provisório do @devops, sem valor de conclusão (a conclusão é do @qa ao fim da janela): mediana / máximo por job, só execuções em sucesso: Public 291 / 321 (n = 17); chromium 63 / 85; firefox 66 / 133; webkit 82,5 / 113 (n = 18 nos três). Passo de testes do webkit: mediana 24,5, máximo 51. "Initialize containers": 18 a 48.

Conclusão (mediana e máximo por job; cache do npm no `main`): registrada pelo @qa em 2026-12-06 no bloco `conclusao_perf_rf2_06` do gate desta story (`docs/qa/gates/REL-FIX-004-guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.yml`), com as 30 execuções: E2E Public mediana 303 s e máximo 347 s (n = 29); chromium 63 e 85; firefox 65,5 e 133; webkit 82,5 e 113; "Initialize containers" mediana 25 s e máximo 48 s. Cache do npm (hit em 29 de 30) vem da leitura de log do @devops e não foi reconferido pelo @qa. Transcrito pelo orquestrador a partir do gate.

## Change Log

| Versão | Data | Autor | Mudança |
|---|---|---|---|
| 0.1 | 2026-12-06 | @sm | Rascunho (Status: Draft) a partir do item B-14 do plano e do gate da `REL-FIX-002`. |
| 0.2 | 2026-12-06 | @po (Pax) | Validated GO (9/10). Status: Draft → Ready. Decisões: D1 = A (TEST-RF2-11 aceito por escrito, sem lista selada; M12/M13 retiradas), D2 = todos os workflows (texto, não execução), D3 = igualdade com `engines.node`, D4 = sem limiar (@devops preenche, @qa conclui, não bloqueia o Done), D5 = @dev aplica e @qa reaplica. Ajustes: escopo sem nenhuma linha em `.github/`; G4 sem par `project`→`browser`; G1/G5 com busca não ancorada e mutações M17/M18; controle de cobertura do recorte em G2/G3; AC13 (mensagens) e AC14 (limites declarados); comandos objetivos nos AC7, AC8, AC9 e AC11; referências de linha corrigidas (`deploy-edge-function.yml`, gate `:517-520`). |
| 0.3 | 2026-12-06 | @dev (Dex) | Status: Ready → InProgress. Implementação em `ci-workflows.test.ts`: G1 a G5 (5 testes novos), AC16/AC20 expandindo a matriz pelo `include` real, comentário do limite TEST-RF2-11 (AC6) e dos limites do regex (AC14). |
| 0.4 | 2026-12-06 | @dev (Dex) | Status: InProgress → InReview. M1 a M11b, M17 e M18 mortas; M14 a M16 passam (tabela em "Medições > Mutações"). Arquivo 24 → 29 testes; `npm test` 1013 → 1018; lint e typecheck verdes. Diferenças entre o texto da story e o `ci.yml` depois da `REL-FIX-006` registradas no Dev Agent Record (só números). |
| 0.5 | 2026-12-06 | @qa (Quinn) | Gate CONCERNS (não bloqueia). 15/15 mutações obrigatórias mortas e 3/3 controles verdes, reaplicados; 26 burlas do @qa (19 mortas, 7 vivas) e 9 mudanças legítimas (5 passam, 4 falham); lint, typecheck e `npm test` 1018/1018 verdes. Achados TEST-RF4-01 a TEST-RF4-03 (low), OBS-RF4-04 (info), REQ-RF4-05 (low). TEST-RF2-11: ACEITO POR ESCRITO (decisão D1 da REL-FIX-004). Status não alterado pelo @qa (recomendado InReview → Done). |
| 1.0 | 2026-12-06 | @devops | Status: InReview → Done. Mesclada pelo PR #47, merge `a343452`. CI do PR no commit testado `8960f33` (run `47639466064`, tentativa 1): 12 checks success, 1 skipped; "E2E Public" 174 passed e 4 skipped; os três "E2E Smoke" com 3 passed; nenhum teste instável; passo de upload do rastro `skipped` e nenhum artefato `playwright-smoke-*`. `TEST-RF2-05` e `TEST-RF2-12` fechados no gate da `REL-FIX-002` com o texto de `closure_proposal_rel_fix_002`. |
