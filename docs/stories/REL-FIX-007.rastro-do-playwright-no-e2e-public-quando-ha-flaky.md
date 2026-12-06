# REL-FIX-007 — Rastro do Playwright no job "E2E Public" quando há `flaky`: mesma condição da REL-FIX-006, sem a cópia duplicada do `trace.zip` (PERF-RF6-02), e o recorte de jobs entre aspas (TEST-LF1-01)

**Status:** Done (2026-12-06: mesclada pelo PR #50, merge `9940b65`; gate do @qa CONCERNS sem bloqueio; AC6 e AC8 no run `47646400567`, AC7 no CI do PR, run `47647351502`)
**Tipo:** observabilidade de CI e reforço de guardrail (SDC) · **Data:** 2026-12-06
**Origem:** item **B-25** de `docs/plano-conclusao-2026-12.md:85` ("Rastro do Playwright no job 'E2E Public' quando há `flaky` … Reaproveitar a condição e a saída `failed_attempts` da `REL-FIX-006`, mantendo o nome `playwright-report-public`; medir o tamanho do artefato com 174 testes. Incluir o achado PERF-RF6-02 do gate da `REL-FIX-006` … avaliar excluir a cópia do `path` nos dois jobs. Prova por execução real com sabotagem num spec do grupo `public`"; `@devops`, `@qa`; depende da B-24; 0,25 d). Contexto lido: story e gate da `REL-FIX-006` (B-24, mesclada), gate da `LOW-FIX-001` (B-10, achado **TEST-LF1-01**, que o próprio gate recomenda levar para a próxima mudança do arquivo, "B-25, por exemplo").
**Id:** `REL-FIX-007` (conferido: `ls docs/stories | grep REL-FIX` em `local/b25` lista 002, 003, 004 e 006; `grep -rn "REL-FIX-007" docs .claude` vazio; a 005 está reservada à B-22, fora desta árvore).
**Executor:** @devops (`.github/workflows/ci.yml`, push, `workflow_dispatch`, PR) · @dev (`web/tests/unit/guardrails/ci-workflows.test.ts`) · **Gate:** @qa · **Validação:** @po · **Estimativa:** 0,25 d é a do plano; **realista 0,5 d** (guardrail com TDD, um ciclo de CI de cerca de 10 min por dispatch, mutações). Passou de 1 d: parar e reportar ao @po.
**Escopo:** `.github/workflows/ci.yml` (jobs `e2e-public` e `e2e-cross-browser`), `web/tests/unit/guardrails/ci-workflows.test.ts`. **Nenhuma linha de `web/src/`, banco, API, migration, produção; `web/scripts/e2e-report-summary.mjs`, `web/playwright.config.ts` e `web/tests/e2e-groups.json` não mudam** (AC9 confere por diff).
**Dependências:** B-24 (`REL-FIX-006`, já no `ci.yml` desta árvore: `id: smoke`, `id: summary`, saída `failed_attempts`, upload do smoke). Esta branch parte da `LOW-FIX-001` (B-10, `InReview`), que também edita `ci-workflows.test.ts`: se a B-10 ainda não estiver mesclada quando o PR for aberto, o PR da B-25 carrega os commits dela ou espera (decisão do orquestrador; ver Riscos).

## Problema

No job "E2E Public" (`ci.yml:300-370`) o upload do relatório é `if: failure()` (`ci.yml:363-370`, artefato `playwright-report-public`, `path: web/playwright-report`). Um teste que falha na 1ª tentativa e passa na repetição (`retries: 2` em CI, `web/playwright.config.ts:41`) deixa o job **verde**, então `failure()` é falso e **nada é guardado**: o rastro da tentativa que falhou some com o contêiner. O resumo do job já lista a tentativa (script compartilhado, REL-FIX-006), mas só com arquivo:linha e a primeira linha do erro.

Caso concreto (informado pelo orquestrador, medido em 2026-12-06, **não relido por este @sm nem pelo @po**): em 2 de 20 execuções do CI do dia o "E2E Public" teve 1 teste repetido: run `47588917854` (`planilha-pdf-download.spec.ts:12`, limite de 30 s) e run `47643686062` (`accessibility-axe.spec.ts:50`, cenário `planilha-graficos [dark]`, limite de 60 s), nos dois casos esperando o botão "Salvar Exame" desabilitado no helper `createFreeExam` (`web/tests/e2e/a11y-scenarios.ts:91`, conferido por leitura nesta árvore: o helper preenche e clica sem esperar nada além do diálogo visível). Sem rastro, a causa ficou indeterminada (item B-32 do plano na branch principal; **não presente neste worktree**, `docs/plano-conclusao-2026-12.md` daqui só vai até a B-27). O valor desta story é que, da próxima vez, haja rastro.

Segundo problema, de custo (PERF-RF6-02, gate da REL-FIX-006): no smoke, o `trace.zip` de `web/test-results/<teste>/` é **idêntico byte a byte** (`cmp`) ao `web/playwright-report/data/<hash>.zip` que o relatório HTML embute; o artefato do Firefox chegou a 58,3 MB (30 MB do relatório + 28 MB de `test-results`) com um teste parado 60 s, e o pior caso (3 tentativas) cresce com o tempo de travamento. Metade é cópia.

Terceiro, de proteção (TEST-LF1-01, gate da LOW-FIX-001): `workflowJobs` e `jobBlock` só reconhecem id de job sem aspas; um job `"e2e-extra":` (YAML válido) é juntado ao job anterior, e um terceiro job em contêiner passa no guardrail do AC1 da LOW-FIX-001 (mutação B3 viva).

## Valor

O E2E Public é o job de maior chance estatística de flaky (178 testes, 1 worker, Chromium) e já mostrou 2 em 20 runs. Rastro da tentativa que falhou permite abrir o trace (linha do tempo, rede, DOM) em vez de suposição. Cortar a cópia reduz o artefato à metade sem perder informação. O guardrail passa a cobrir os dois jobs, e o ponto cego do recorte de jobs é fechado no mesmo arquivo.

## O que já existe (conferido por leitura em `local/b25`, base `2236a33`, 2026-12-06)

| Fato | Onde |
|---|---|
| `e2e-public`: passo de testes `Run public, non-mutating flows` (**sem `id`**), `run: PLAYWRIGHT_JSON_REPORT="${RUNNER_TEMP:?}/e2e-public.json" node scripts/run-e2e-group.mjs public --workers=1`; passo `Publish executed and skipped counts` (**sem `id`**, `if: ${{ !cancelled() }}`); passo `Upload Playwright report` com `if: failure()`, `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2`, `name: playwright-report-public`, `path: web/playwright-report` (uma linha), `if-no-files-found: ignore`, `retention-days: 7` | `ci.yml:354-370` |
| `e2e-cross-browser` (B-24): `id: smoke`, `id: summary`, upload `Upload Playwright rastro (smoke)` com `if: ${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.smoke.outcome == 'failure' || steps.summary.outcome == 'failure') }}`, `name: playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}`, `path` com `web/test-results` e `web/playwright-report` (bloco `|`), `ignore`, 7 dias | `ci.yml:440-459` |
| O script de resumo já escreve `failed_attempts=true|false` em `$GITHUB_OUTPUT` quando há `GITHUB_OUTPUT`; hoje ninguém lê a saída do passo do `e2e-public` (sem `id`) | `web/scripts/e2e-report-summary.mjs` (cabeçalho `:1-19`) |
| Config: `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'off'`, sem `outputDir` (padrão `web/test-results`), reporter `html` (`open: 'never'`) + `github` + `json` (com `PLAYWRIGHT_JSON_REPORT`) em CI | `web/playwright.config.ts:38-50` |
| Grupo `public` de `web/tests/e2e-groups.json`: 17 specs, projeto `chromium` (inclui `public-smoke.spec.ts`, `planilha-pdf-download.spec.ts`, `api-security.spec.ts`, `public-flows.spec.ts`, `auth.spec.ts`); `cross-browser-smoke.spec.ts` é do grupo `cross-browser`, **não** do `public` | `web/tests/e2e-groups.json` |
| Teste curto e simples do grupo, candidato à sabotagem: `home renders primary navigation and CTAs` (`web/tests/e2e/public-smoke.spec.ts:19`) | leitura |
| Guardrail da B-24: um único teste `REL-FIX-006 (AC8)` (`ci-workflows.test.ts:373-426`), só sobre `e2e-cross-browser`; o final dele (`:421-425`, "D4 = B") **exige que `e2e-public` tenha exatamente um upload e que ele seja `if: failure()`**. Esta story muda essa premissa, então o trecho precisa ser reescrito | `web/tests/unit/guardrails/ci-workflows.test.ts` |
| `workflowJobs` (`:454-458`) e `jobBlock` (`:230-237`) cortam jobs com `[A-Za-z0-9_-]+:` sem aspas; o limite (vi) do comentário `:449-451` declara chave `container` entre aspas, **não** id de job entre aspas | idem |
| Nome `playwright-report-public` só aparece em `ci.yml`, no plano e nas stories (`grep -rln` no repositório, sem `node_modules`); nenhum runbook nem `docs/STATUS.md` o cita | `grep` |
| Do gate da REL-FIX-006 (referência de tamanho, **do smoke**): Chromium e WebKit 0,66 MB por artefato; Firefox 58,3 MB; relatório HTML com 1 flaky ≈ 2 MB local (quase tudo é o visualizador). **Nenhum número do E2E Public com 174 testes existe ainda** | gate REL-FIX-006, `size_assessment` |

## Decisões de desenho (propostas pelo @sm; o @po confirma, ver "Decisões para o @po")

- **Mesma condição do smoke, num passo só** (D3): no `e2e-public`, `id: public` no passo de testes e `id: summary` no de resumo; o upload passa de `failure()` para `${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.public.outcome == 'failure' || steps.summary.outcome == 'failure') }}`. Os três ramos têm o mesmo sentido da REL-FIX-006: tentativa não aprovada reportada pelo script (cobre `flaky`), queda do Playwright sem JSON, queda do próprio resumo. Sem `continue-on-error`. Cai o caso de `failure()` por passo anterior (checkout, `npm ci`, restaurar build): nesses casos o Playwright não rodou, não há `web/playwright-report` e o upload só tinha `if-no-files-found: ignore` (**não conferido no CI**; a leitura do `ci.yml` indica que sim).
- **O que sobe** (D1, D2): `web/playwright-report` inteiro e `web/test-results` **sem** os `trace.zip` (padrão de exclusão da própria action, `!web/test-results/**/trace.zip`), nos dois jobs. O rastro continua no relatório (`data/<hash>.zip`, idêntico ao excluído) e abre com `npx playwright show-trace`; ficam soltos `error-context.md` e as capturas. Semântica do `!` na action e efeito dele no diretório-raiz do artefato: **não conferido**, é o que a prova do AC6 mede.
- **Nome** (D4): `playwright-report-public-${{ github.run_attempt }}` (recomendado) em vez do literal do plano; ver D4.
- **Retenção 7 dias**, `if-no-files-found: ignore` (iguais às do smoke) (D5).
- **Guardrail único e parametrizado** (AC3): o corpo do teste `REL-FIX-006 (AC8)` vira função de `(job, id do passo de testes, regex do passo, nome esperado)` e roda para `e2e-cross-browser` e `e2e-public`; `path` e condição comparados **por igualdade** (como já são hoje, TEST-RF6-01/03). Troca de `exatamente um upload com if: failure()` em `e2e-public` por `exatamente um upload`, com a condição literal nova.
- **Script de resumo não muda** (a saída `failed_attempts` e a seção já existem). Os achados INFO-LF1-02 (interrupted + flaky) e QA-d/QA-h ficam como estão (aceitos, LOW-FIX-001); não entram.

## Compatibilidade com os guardrails já existentes (lido: `ci-workflows.test.ts`, 643 linhas; **não rodado nesta redação**)

- AC22 (SHA de 40 hex; sem `write:`/`id-token`; `secrets.` só em `NOME: ${{ secrets.NOME }}`; sem `vetdorim.com.br`/`pull_request_target`): o passo novo usa o mesmo SHA da action e não escreve essas palavras nem em comentário.
- AC12 (um `npm run build`; `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` exatamente 2 vezes; `needs: build` exatamente 2 vezes), AC13 (CI não cita `tests/e2e/x.spec.ts`; **nem a sabotagem nem o `ci.yml` citam spec por caminho**), REL-FIX-002 (b)(c)(d)(g) e `$RUNNER_TEMP` (o `PLAYWRIGHT_JSON_REPORT="${RUNNER_TEMP:?}/e2e-public.json"` e o `e2e-report-summary.mjs "$RUNNER_TEMP/e2e-public.json"` continuam textualmente iguais; só entra `id:` nos passos), G1 (zero `continue-on-error`, nem em comentário), G5 (nenhum `shell:` por passo), LOW-FIX-001 AC1 (jobs com `container:` = `CONTAINER_JOBS`): **não mexer em `container:`, matriz, nomes de job, nem declarar `shell:`**.
- `--user 1001` precisa ler `web/test-results` e `web/playwright-report`: o Playwright os cria com o mesmo usuário (o upload do `e2e-public` de hoje e o do smoke já funcionam).

## Critérios de aceite

> "Run" = execução do `ci.yml` no GitHub; "branch" = `claude/modest-dijkstra-56jew1` (a única com push; ver D6). Comandos de `gh`: o `<dono>/<repo>` é o do `origin`. Artefatos baixados com `gh api repos/<dono>/<repo>/actions/artifacts/<id>/zip` (confirmado pelo orquestrador neste ambiente) para diretório novo e vazio **fora do repositório**; inspeção com `python3 -I` e `unzip -l/-p`, **sem executar nada do material**.

- [x] **AC1 (`e2e-public`).** `ci.yml`, só no bloco `e2e-public:`: passo de testes com `id: public`; passo de resumo com `id: summary` (os `run:` de ambos **textualmente iguais**); o passo `Upload Playwright report` com `if: failure()` é **substituído** por **um** upload `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2` com `if: ${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.public.outcome == 'failure' || steps.summary.outcome == 'failure') }}`, `name:` conforme D4, `path` conforme D2 (`web/playwright-report` e `web/test-results` mais a exclusão `!web/test-results/**/trace.zip`), `if-no-files-found: ignore`, `retention-days: 7` (D5). Sem `continue-on-error`, `shell:`, `include-hidden-files`, `permissions`, `secrets.`. Verificação: `git diff origin/main...HEAD -- .github/workflows/ci.yml` com os `@@` só dentro de `e2e-public:` e `e2e-cross-browser:`; `grep -rn "continue-on-error" .github/workflows/` vazio.
- [x] **AC2 (`e2e-cross-browser`, PERF-RF6-02).** No upload do smoke, o `path` ganha **só** a linha `!web/test-results/**/trace.zip` (D2 = A); nenhuma outra linha do job muda (condição, nome, retenção, ids intactos). `git diff -U0 origin/main...HEAD -- .github/workflows/ci.yml` mostra, no job, exatamente a linha acrescentada.
- [x] **AC3 (guardrail, nos dois jobs).** `ci-workflows.test.ts`: o teste `REL-FIX-006 (AC8)` é generalizado (função `assertRastroUpload(job, …)` ou `for` sobre uma tabela) e o novo teste `REL-FIX-007 (AC3)` o aplica a `e2e-public` e a `e2e-cross-browser`, afirmando por job: `id` do passo de testes e `id: summary` no resumo; **exatamente um** `upload-artifact@<SHA de 40>` depois do resumo; `name` esperado (smoke com `${{ matrix.project }}`, public conforme D4); `retention-days: 7`; `if-no-files-found: ignore`; `path` **igual por igualdade** (linhas sem o `|`) a `['web/test-results', 'web/playwright-report', '!web/test-results/**/trace.zip']` (a ordem fixa a ordem do YAML); `if:` **igual por igualdade** (espaços normalizados) ao literal do job, sem `always()` e sem `failure()` puro. Sai o trecho `:421-425` ("e2e-public … um upload … `if: failure()`"). **Ajustes do @po:** (i) o `name:` é comparado **por igualdade nos dois jobs** (`playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}` e `playwright-report-public-${{ github.run_attempt }}`, espaços dentro de `${{ }}` normalizados), o que também fecha a QA-p da REL-FIX-006; (ii) o passo de testes do Public é achado por um padrão que **não** aceita `public-manual` (por exemplo `/run-e2e-group\.mjs public\s/`); (iii) nomes e contagem: o teste `REL-FIX-006 (AC8)` **mantém o nome** e passa a chamar a função para `e2e-cross-browser`; entram `REL-FIX-007 (AC3)` (a mesma função para `e2e-public`) e `REL-FIX-007 (AC4)`; o arquivo vai de 30 para **32** testes (AC5). **Ordem TDD:** o teste é escrito e visto **falhar** contra o `ci.yml` de hoje (saída registrada em "Medições") antes de o @devops editar o YAML. Mensagens dizem onde e como consertar.
- [x] **AC4 (TEST-LF1-01, decisão D7).** `ci-workflows.test.ts`: um teste novo falha, com mensagem que diz o que fazer, se algum id de job sob `jobs:` de qualquer workflow estiver entre aspas (**ajuste do @po:** `/^ {2}["'][^"'\n]+["']\s*:/m` sobre o texto de `jobs:` sem linhas de comentário, para pegar também o id entre aspas seguido de comentário de fim de linha ou de forma em fluxo; o padrão do rascunho, terminado em `:\s*$`, deixava passar `"e2e-extra": # x`); o comentário de limites do item (vi) (`:449-451`) passa a dizer que **id de job entre aspas não é lido pelo recorte e é recusado por esse teste**. Mutações B3 e B3b da LOW-FIX-001 (job `"e2e-extra":` com `container:`, logo depois de `e2e-cross-browser` e logo depois de `quality`) **morrem** neste teste.
- [x] **AC5 (gate de saída).** `npm run lint`, `npm run typecheck` e `npm test` verdes **na raiz**; o arquivo de guardrails rodado sozinho antes e depois (comando de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`) com a contagem registrada (hoje 30 testes no arquivo, segundo o gate da LOW-FIX-001: `30/30`; **não rodado nesta redação nem pelo @po**). Depois: **32/32** (ver ajuste (iii) do AC3).
- [x] **AC6 (prova positiva por execução real: flaky no E2E Public e no smoke).** Seguindo D6, o @devops dispara o `ci.yml` por `workflow_dispatch` na branch com um commit de sabotagem **que só falha na 1ª tentativa**: `if (test.info().retry === 0) throw new Error('sabotagem REL-FIX-007: só na 1ª tentativa')` na 1ª linha do corpo de `home renders primary navigation and CTAs` (`public-smoke.spec.ts:19`, grupo `public`) e, se D6 = B, de `core routes render without horizontal overflow` (`cross-browser-smoke.spec.ts:21`); sem `skip`, `fixme`, `only`, sem mudar `retries`. Run registrado em "Medições" (`gh api repos/<dono>/<repo>/actions/runs/<id> --jq '.event,.head_sha,.conclusion,.run_attempt'` = `workflow_dispatch`, o commit de sabotagem, `success`, 1; **não cancelado**). Conferir: (a) **E2E Public verde** com `| 173 | 0 | 1 | 4 |` (**correção do @po:** a coluna "Executados (ok)" é `stats.expected`, que não conta os instáveis, `web/scripts/e2e-report-summary.mjs:121-123`; com um flaky real a mais, vale "Executados (ok) + Instáveis = 174" e "Instáveis >= 1", registrado, sem invalidar), seção "Tentativas que falharam" com `tests/e2e/public-smoke.spec.ts:<linha do throw>` e `Error: sabotagem REL-FIX-007`; (b) passo de upload do Public com `conclusion = success` e o artefato do D4 listado em `gh api …/runs/<id>/artifacts --jq '.artifacts[] | [.name, .size_in_bytes, .expires_at] | @tsv'`, com `expires_at` cerca de 7 dias adiante; (c) **conteúdo** (baixado, listado com `unzip -l`): `playwright-report/index.html` presente; `playwright-report/data/<hash>.zip` com `unzip -p … '*.trace' | grep -c 'sabotagem REL-FIX-007'` >= 1 (o rastro é o da tentativa que falhou); **nenhum** `trace.zip` sob `test-results/` e o diretório da tentativa falha ainda lá com `error-context.md` e a captura (se a exclusão mudar o diretório-raiz do artefato ou não excluir, registrar e aplicar a regra de D2); (d) **tamanho** (item B-25 do plano, "174 testes"): `size_in_bytes` do artefato do Public, mais a soma dos tamanhos de `playwright-report/data/*.zip` (a cópia que **deixou** de ir; referência: `cmp` igual na REL-FIX-006) e, se D6 = B, o mesmo para os três artefatos `playwright-smoke-<projeto>-1`, comparando com a referência da REL-FIX-006 (0,66 MB Chromium/WebKit; 58,3 MB Firefox, **esse com outro teste, o de 60 s**); registrar também o tamanho **estimado sem a exclusão** (artefato + soma de `data/*.zip`) para quantificar o ganho; (e) o relatório HTML cobre os 178 testes do grupo e o tamanho dele **não** é extrapolado para falha em muitas tentativas (pior caso: ver Riscos). **Regras de parada do @po para o AC6:** (1) run cancelado, ou E2E Public vermelho por teste real (não a sabotagem): **um** novo dispatch na mesma cabeça; se repetir, parar e levar ao @po (o artefato de um job vermelho ainda serve de prova do upload, mas não do caso flaky); (2) exclusão do `trace.zip` que não funciona como esperado: aplicar a regra de D2 das "Decisões do @po", **sem** nova rodada de validação e **sem** novo dispatch; (3) tamanho: sem teto, só registrar.
- [x] **AC7 (prova negativa: run verde não gera).** O CI do PR (evento `pull_request`, aberto **depois** da reversão) é o run negativo: "E2E Public" `| 174 | 0 | 0 | 4 |` sem a seção "Tentativas que falharam"; passo de upload do Public com `conclusion = skipped` (`gh api repos/<dono>/<repo>/actions/runs/<id>/jobs --jq '.jobs[] | select(.name=="E2E Public") | .steps[] | select(.name|startswith("Upload")) | [.name,.conclusion] | @tsv'`); `gh api …/runs/<id>/artifacts --jq '[.artifacts[].name | select(startswith("playwright-"))] | length'` devolvendo `0` (os três smoke também `skipped`). Se esse run tiver flaky **real**, registrar como prova positiva extra (artefato e seção) e obter o negativo com **um** `workflow_dispatch` na mesma cabeça; se este também tiver flaky, parar e levar ao @po (não repetir até "passar limpo"). Os 9 checks obrigatórios verdes. **Critério do @po (substitui o "parar e levar ao @po" acima, para não travar o PR):** a prova negativa é **por job**: em cada job sem a seção "Tentativas que falharam", o passo de upload está `skipped` e não há artefato com o nome daquele job. Basta que o E2E Public esteja limpo no run do PR **ou** no único dispatch extra. Se o Public tiver flaky real nos dois, o negativo fica provado pelos jobs de smoke limpos (mesma expressão, comparada por igualdade no guardrail), registrado como limite em "Medições"; **sem** terceiro run. Todo artefato `playwright-*` que aparecer por flaky real passa pela mesma conferência do AC8.
- [x] **AC8 (sem dado pessoal nem segredo no artefato; repositório público).** O @devops/@qa confere o artefato do AC6 **sem colar o conteúdo**: (a) varredura do HTML, do `report.json` embutido (base64 em `index.html`), dos zips internos (`data/*.zip`, `.network`, `.trace`, snapshots) e de `error-context.md` para `authorization`, `cookie`, `set-cookie`, `apikey`, `bearer`, JWT, tokens (GitHub, AWS, `sk-`), chave privada, nomes de variável do runner (`GITHUB_TOKEN`, `ACTIONS_*`, `RUNNER_TEMP`, `GITHUB_OUTPUT`) e CPF; (b) o único valor com cara de credencial é o placeholder público `eyJ…placeholder` do `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`ci.yml:319-320` no `e2e-public`; já no bundle público do build); (c) o `set-cookie` que `public-flows.spec.ts:85` lê da resposta de uma rota pública entra no rastro **só se esse teste for o que falhou**; se aparecer, registrar valor e natureza (marcador de limpeza, não sessão) e levar ao @po antes do PR; (d) nomes e e-mails só sintéticos (`Rex E2E`, `Maria E2E`…) e o e-mail de contato público do rodapé (`web/src/components/marketing/Footer.tsx`, como na REL-FIX-006); (e) `metadata.gitCommit` do relatório (SEC-RF6-06, info) com identidade genérica do agente. Qualquer achado: parar, apagar o artefato (`gh api -X DELETE repos/<dono>/<repo>/actions/artifacts/<id>`) e levar ao @po. Invariante 7 do `.claude/CLAUDE.md`. **Não conferido neste rascunho:** se algum teste do grupo `public` digita dado que não seja sintético (leitura de `tools-functional.spec.ts` mostra só nomes de teste e valores fixos; os demais specs não foram lidos inteiros).
  **Reforço do @po (conferência por amostra dirigida, ver "Validação do @po"):** (f) **ocorrências esperadas, que não são achado** (registrar a contagem e seguir): o e-mail `tutor-e2e@example.invalid`, o nome `Tutor E2E` e a senha sintética do cenário `cadastro-erro` (`web/tests/e2e/a11y-scenarios.ts:265-266`, formulário de cadastro enviado de propósito com senha fraca), o `TOKEN_HASH` fixo `pkce_0123…` de `auth-confirmar-origin.spec.ts:12`, a URL placeholder `example.supabase.co`, `Rex E2E`/`Maria E2E`/`Tutor E2E`/`Thor E2E`/`Mia Virgula`, e o anexo `axe-summary` (JSON com trechos de HTML das páginas públicas, anexado em **todo** teste do axe, inclusive os que passam, `accessibility-axe.spec.ts:79`); (g) **qualquer outro** e-mail, senha, cookie de sessão (`sb-`…`-auth-token`), `authorization` com valor, ou JWT que não seja o placeholder é achado e dispara a regra de apagar; (h) **antes do dispatch**, `grep -nE 'secrets\.|vars\.|E2E_[A-Z_]*(EMAIL|PASSWORD)'` sobre o bloco `e2e-public:` do `ci.yml` (linhas do `e2e-public:` até o próximo job) devolve vazio (sem credencial no ambiente, os casos autenticados de `auth.spec.ts` pulam, `auth.spec.ts:16-19` e `web/tests/e2e/auth-utils.ts:12-19`); (i) **prazo:** a conferência é feita logo depois do run do AC6 e **antes** do push da reversão; enquanto não terminar, nada de abrir PR. O artefato é público (repositório público) desde o upload até a expiração ou o DELETE.
- [x] **AC9 (restrições herdadas e árvore final).** No diff final do PR (`<base>` = commit imediatamente anterior ao da sabotagem): `git diff origin/main...HEAD -- web/src supabase web/playwright.config.ts web/tests/e2e web/tests/e2e-groups.json web/scripts` **vazio**; `git diff --name-only origin/main...HEAD` lista, de código, só `.github/workflows/ci.yml` e `web/tests/unit/guardrails/ci-workflows.test.ts` (mais esta story, o gate e, se o orquestrador atualizar, `docs/STATUS.md` e o plano; os commits da B-10 aparecem se ela não estiver mesclada, ver Riscos); `git diff origin/main...HEAD -- .github/workflows/ci.yml | grep -cE '^\+.*(secrets\.|shell:|continue-on-error|include-hidden-files|permissions)'` devolve `0`; `git show --stat --format= <sab>` e `<rev>` listam **só** os specs sabotados; `git diff <base> <rev> -- web/tests/e2e/` **vazio**; a mensagem de `<sab>` contém `NÃO MESCLAR` e `[Story REL-FIX-007]`, a de `<rev>` é a do `git revert` (`Revert "…"`); a descrição do PR cita `<sab>`, `<rev>` e o run do AC6.

## Definição de pronto

AC1 a AC9 marcados; mutações M1 a M12 (com M5b, M12b e M12c) mortas e controles C1 a C3 verdes, registrados em "Medições"; `lint`, `typecheck`, `npm test` verdes na raiz; CI do PR com os 9 checks obrigatórios verdes e **nenhum** artefato `playwright-*` no run do PR (a não ser flaky real, caso em que o artefato é a prova); File List, Dev Agent Record e Change Log preenchidos. A **causa** do flaky de `createFreeExam` (B-32/B-27) **não** é critério: esta story só entrega o instrumento.

## Decisões para o @po

> Cada uma com prós, contras e a recomendação do @sm. O que o @po não responder fica como recomendado.

### D1. O que sobe no Public quando há tentativa falha, e quanto pesa

- **A (recomendada). O mesmo par do smoke: `web/playwright-report` inteiro + `web/test-results`** (este com a exclusão da D2). Prós: um contrato só nos dois jobs (guardrail único); o relatório mostra os 178 testes e agrupa as tentativas; `error-context.md` e capturas soltas ficam à mão. Contras: o `index.html` embute o relatório JSON de todos os testes e o visualizador de traces (≈ 0,5 a 2 MB só disso, medido localmente na REL-FIX-006 com 1 a 2 flaky; **E2E Public com 178 testes não medido**).
- **B. Só `web/playwright-report`.** Prós: artefato autocontido; sem dependência do padrão de exclusão da action. Contras: se o Playwright cair antes de escrever o HTML (sai sem `playwright-report`), **não há rastro algum** (com A ainda há `error-context.md` e capturas); muda o contrato da REL-FIX-006 no smoke.
- **Tamanho esperado:** não medido. O que se sabe: referência do smoke (0,66 MB em Chromium e WebKit com teste curto; 58,3 MB no Firefox com teste de 60 s e 3 abas, 97 % do `trace.zip` são quadros do screencast). Um teste do Public é Chromium, 1 aba, tempo-limite de 30 s; espera-se algo entre o 0,66 MB e algumas dezenas de MB, **só estimativa**. **Medição na prova:** AC6(d), `size_in_bytes` da API e `unzip -l`. Sem teto na action (quota do repositório: **não conferido**).

### D2. PERF-RF6-02: qual cópia do `trace.zip` sai do `path`, nos dois jobs

- **A (recomendada). Excluir a de `web/test-results` com `!web/test-results/**/trace.zip` e manter `web/playwright-report` inteiro.** É a recomendação do gate da REL-FIX-006. Prós: corta ~50 % do pior caso sem perder o trace (continua em `playwright-report/data/<hash>.zip`, idêntico, e abre com `show-trace`); mantém `error-context.md` e a captura soltos; o guardrail da REL-FIX-006 só ganha uma linha no `path`. Contras: (i) se o HTML não for gerado (Playwright cai antes do `onEnd`), o `trace.zip` de `test-results` era a única cópia e deixa de ir; (ii) semântica do `!` e do diretório-raiz do artefato com vários caminhos **não conferida**; (iii) mexe em check obrigatório do smoke que já funciona. **Regra de decisão:** se o AC6(c) mostrar que a exclusão não exclui ou desloca os diretórios, o @devops para e leva ao @po (fallback: B). **Substituída pela regra de D2 em "Decisões do @po"** (fallback C, sem parar).
- **B. Só `web/playwright-report` nos dois jobs.** Simples de provar; perde os arquivos soltos e, no caso (i), não deixa nada.
- **C. Não excluir; só medir e aceitar** (PERF-RF6-02 vira "aceito por escrito" com o número do E2E Public). Prós: zero risco novo; **nenhuma mudança no smoke**. Contras: o artefato continua com metade de cópia; o pior caso (3 tentativas falhas × trace) não melhora.

### D3. Um passo de upload com condição unificada, ou dois

- **A (recomendada). UM passo, condição unificada** (a do smoke, com `steps.public`). Prós: mesma forma nos dois jobs, um guardrail, sem artefato duplicado. Contras: deixa de ter `failure()` (cobertura por passo anterior só importaria sem relatório, ver "Decisões de desenho").
- **B. DOIS passos** (`if: failure()` existente + novo para flaky). **Rejeitada:** os dois seriam verdadeiros num job vermelho com tentativa falha e tentariam subir o **mesmo** nome no mesmo run (a v4 não aceita dois uploads com o mesmo nome; **não conferido** que dá erro, mas é o comportamento documentado da action), ou exigiria nomes diferentes e condições disjuntas (`success() && failed_attempts == 'true'`), o que duplica o guardrail.
- **Impacto no guardrail existente:** o trecho `:421-425` (exatamente um upload, `if: failure()`) é **reescrito** (AC3), não mantido; a regra "exatamente um upload" continua.

### D4. Nome do artefato

- **A. `playwright-report-public` (literal do plano).** Prós: não renomeia nada. Contras: sem `run_attempt`, um re-run do job no mesmo run (tentativa 2) com flaky tentaria criar o mesmo nome; a v4 recusa nome repetido no mesmo run, e a **falha do upload vira falha do passo, que deixaria o job vermelho num caso que era só flaky** (**não conferido** no CI). Era assim também no `if: failure()` de hoje.
- **B (recomendada). `playwright-report-public-${{ github.run_attempt }}`**, o mesmo critério do smoke (`playwright-smoke-<projeto>-<tentativa>`). Prós: sem colisão em re-run; consistência. Contras: o nome literal do plano muda (o plano diz "mantendo o nome", provavelmente para não quebrar quem o use; **nenhum consumidor existe** no repositório, ver tabela). O texto do plano é ajustado (abaixo).
- **C.** Nome fixo + `overwrite: true`. Contras: apaga o rastro da tentativa 1 no re-run; não recomendada.

### D5. Retenção

- **A (recomendada). 7 dias** (igual ao smoke, aos tipos de banco e ao upload de hoje; `ci.yml:239`, `:370`). Prós: tempo de olhar o flaky e fechar a hipótese. **B.** 3 dias: menos custo, pouco tempo (um flaky de sexta fica sem rastro na segunda). **C.** 14 dias: nada indica que seja preciso (a quota de armazenamento **não foi conferida**).

### D6. Sabotagem em um spec ou em dois

- **A.** Só um teste do grupo `public` (o que o plano pede). Prova o Public; o smoke fica sem execução real da exclusão.
- **B (recomendada).** Um teste do `public` **e** um do `cross-browser` na mesma sabotagem e no mesmo dispatch (um único ciclo de CI): prova o upload e a exclusão da D2 nos dois jobs. Custo: dois specs na lista do AC9; mesma regra da REL-FIX-006 (`throw` na tentativa 0, `<sab>`/`<rev>`, árvore final igual).
- **Em qualquer opção:** a única branch com push é `claude/modest-dijkstra-56jew1`; um push nela **não** dispara o `ci.yml` (só `main`/`develop` e `pull_request`); `workflow_dispatch` na branch roda o CI; **outro** dispatch na mesma branch cancela o anterior (concorrência por workflow + ref, `ci.yml:21-23`). Regras: um dispatch por vez; commit `<sab>` com `NÃO MESCLAR` e `[Story REL-FIX-007]` e commit `<rev>` (`git revert --no-edit`) **antes** de abrir o PR; implementação e `<sab>` num único push; a árvore do PR não contém a sabotagem (AC9). Segunda prova (job vermelho de verdade) **dispensada** como na REL-FIX-006 (D5 dela): o ramo `steps.public.outcome == 'failure'` fica coberto por guardrail e pela mesma lógica já provada no smoke; registrado como limite.

### D7. TEST-LF1-01 entra nesta story?

- **A (recomendada). Sim, como AC4** (teste que recusa id de job entre aspas + frase no comentário de limites (vi)). Motivo: é o mesmo arquivo, o mesmo PR já reabre `ci-workflows.test.ts`, o gate da LOW-FIX-001 indica "B-25, por exemplo", e o custo é pequeno (≈ 10 linhas e 2 mutações). Contra: um achado de proteção entra num item de observabilidade (regra "um PR por item" do dono); mitigado por ser o mesmo arquivo e ter AC próprio, que o @po pode tirar sem afetar o resto.
- **B.** Só declarar no (vi) (uma frase, sem teste). Menor, mas B3 continua viva.
- **C.** Não incluir; item próprio. Custa um PR para dez linhas.

### D8. Estimativa

0,25 d no plano; **0,5 d realista** (guardrail TDD, um dispatch de ~10 min, conferência do artefato, mutações). Teto 1 d.

## Decisões do @po (2026-12-06, Pax)

> Valem sobre as opções acima. Nenhuma exige nova rodada de validação; os critérios de parada estão escritos para o @devops decidir sozinho.

- **D1 = A.** Sobem `web/playwright-report` e `web/test-results` (com a exclusão de D2) nos dois jobs. Um contrato só e um guardrail só; com A ainda sobram `error-context.md` e capturas se o HTML não for gerado. Tamanho: medir no AC6(d), sem teto.
- **D2 = A, com fallback C pré-aprovado.** Linha `!web/test-results/**/trace.zip` no `path` dos dois jobs. **Regra de parada (AC6(c)), sem nova validação e sem novo dispatch:** se no artefato baixado (i) ainda houver `trace.zip` sob `test-results/`, ou (ii) as entradas não estiverem todas sob `playwright-report/` e `test-results/` (raiz deslocada), ou (iii) faltar o diretório da tentativa falha (com `error-context.md` e captura), o @devops **tira a linha de exclusão dos dois jobs e do guardrail** (o `path` volta ao par sem exclusão, o mesmo já provado no smoke pelo run `47598416139` da REL-FIX-006), registra o que viu e os tamanhos em "Medições", e o PERF-RF6-02 fica **aceito por escrito** com o número medido. A prova do AC6 continua válida para condição e nome (o que muda é só o `path`, voltando a uma forma já provada); a M6 sai da lista. **Não** cair para B (só `playwright-report`): é forma nova, não provada, e muda a raiz do artefato.
- **D3 = A.** Um passo de upload por job, condição unificada com `steps.public`. Dois passos dariam dois uploads no mesmo job vermelho; perder `failure()` por passo anterior ao Playwright não perde rastro (não há relatório nesses casos).
- **D4 = B.** `playwright-report-public-${{ github.run_attempt }}`. O plano pede manter o nome, mas nenhum consumidor existe (`grep` do @sm, reconferido pelo @po: só `ci.yml`, plano e stories) e o nome fixo arrisca falha do upload numa nova tentativa do run (comportamento da v4 com nome repetido **não conferido no CI deste repositório**). Mesmo critério do smoke. Texto novo da linha B-25 do plano na seção "Texto proposto para o plano e o STATUS" (o orquestrador edita o plano; o @po não).
- **D5 = A.** 7 dias, `if-no-files-found: ignore`, iguais ao smoke e ao upload de hoje.
- **D6 = B.** Sabotagem na 1ª tentativa de `home renders primary navigation and CTAs` (`public-smoke.spec.ts:19`) **e** de `core routes render without horizontal overflow` (`cross-browser-smoke.spec.ts:21`), no mesmo commit `<sab>` e no mesmo dispatch: um ciclo de CI prova o Public e a exclusão da D2 no smoke, que é check obrigatório. Segunda prova (job vermelho) dispensada, como na REL-FIX-006.
- **D7 = A.** TEST-LF1-01 entra como AC4, com o padrão ajustado pelo @po (pega id entre aspas com comentário de fim de linha). Mesmo arquivo, recomendado pelo gate da LOW-FIX-001 para a B-25, custo pequeno; não amplia o escopo de código (só `ci-workflows.test.ts`). Cita-se na linha nova da B-25 para manter "um PR por item" rastreável.
- **D8.** Aceito 0,5 d; teto 1 d (passou disso, parar e reportar ao @po). Depende da B-10 mesclada antes (o AC4 usa `workflowJobs` da LOW-FIX-001): o PR da B-25 só abre depois do rebase sobre a `main` com a B-10; os comandos do AC9 rodam depois desse rebase.

## Validação do @po (2026-12-06)

**Checklist de 10 pontos** (`.claude/rules/story-lifecycle.md`):

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK (longo, mas diz as três entregas; não alterado) |
| 2 | Descrição completa | OK; corrigido "2 de 19" para "2 de 20" e acrescentados os dois casos com spec, linha e limite (fatos do orquestrador, não relidos) |
| 3 | ACs testáveis | Parcial no rascunho: literal errado no AC6(a) (174 executados com 1 instável; a coluna "Executados (ok)" não conta instáveis, então é 173), contagem final do arquivo indefinida, padrão do AC4 fraco. Corrigidos |
| 4 | Escopo IN/OUT | OK; `continue-on-error`, `web/src`, `supabase`, `playwright.config.ts`, `web/tests/e2e` (fora da sabotagem revertida), `e2e-groups.json` e o script de resumo proibidos e conferidos por diff (AC1, AC9) |
| 5 | Dependências | OK (B-24 na árvore; B-10 antes, D8) |
| 6 | Estimativa | OK (0,5 d, teto 1 d) |
| 7 | Valor | OK (rastro para fechar a B-32 do plano na branch principal) |
| 8 | Riscos | OK; faltavam critérios de parada para a exclusão (D2) e para o negativo com flaky real (AC7). Escritos |
| 9 | Definição de pronto | OK; árvore final sem sabotagem verificável por `git diff <base> <rev>` e `origin/main...HEAD` (AC9) |
| 10 | Alinhamento com o plano | Parcial: muda o nome pedido pelo plano (D4) e inclui TEST-LF1-01 (D7); ambos decididos e com texto novo da B-25 |

**Nota: 8/10. GO.** Mutações: cada M aponta o teste que a mata; acrescentadas M5b, M12b e M12c. Prova positiva (AC6) e negativa (AC7) definidas, com regras de parada.

**Privacidade (amostra dirigida, só leitura de código):** conferido por `grep` nos 17 specs do grupo `public` (`process.env`, senha, cookie, `authorization`, `bearer`, `storageState`, cabeçalhos extras, e-mails, CPF, token) e leitura de `a11y-scenarios.ts:76-100` e `:255-270`, `auth.spec.ts:1-25`, `auth-utils.ts:12-24`, `api-security.spec.ts:79-87`, `public-flows.spec.ts:79-88`, `auth-confirmar-origin.spec.ts:6-12`, `accessibility-axe.spec.ts:66-84` e do bloco `e2e-public:` do `ci.yml` (`:300-370`). Resultado: todo dado digitado é sintético (`Rex E2E`, `Tutor E2E`, `Maria E2E`, `tutor-e2e@example.invalid`, senha fraca de propósito, `TOKEN_HASH` fixo); o job não tem `secrets.` nem `vars.` e usa só os placeholders públicos de Supabase; os casos autenticados de `auth.spec.ts` pulam sem `E2E_*`; nenhum spec define cookie ou cabeçalho de sessão; o único `set-cookie` lido é o marcador de limpeza de `/auth/redefinir-senha/concluir` (`Max-Age=0`), sem sessão; o `request` de `api-security` chama `/api/health/security` sem `authorization`. **Risco real não encontrado**; o AC8 ganhou a lista do esperado, a verificação do ambiente do job antes do dispatch e o prazo da conferência. **Não conferido:** leitura integral de cada spec; a saída de `tests/unit/support/render/estados-eletrolitos.ts` (rodado por `reposicao-eletrolitica-axe-html.spec.ts:30`); se o relatório HTML ou o trace guardam algo da saída do servidor web; o conteúdo do artefato real (é o AC8); o comportamento real do padrão `!` da action.

## Mutações e provas obrigatórias (aplicadas em cópia de trabalho, testadas e **desfeitas**, nunca commitadas)

| Id | Mutação | Deve morrer em |
|---|---|---|
| M1 | `ci.yml` `e2e-public`: voltar o `if:` do upload para `failure()` | AC3 (condição por igualdade; "não cobre flaky") |
| M2 | `e2e-public`: remover `id: public` (ou `id: summary`) | AC3 (ids) |
| M3 | `e2e-public`: condição com `\|\|` no lugar de `&&` após `!cancelled()` (artefato em todo run verde) | AC3 (igualdade) |
| M4 | `e2e-public`: `&& false &&` na condição, ou o ramo `failed_attempts` num comentário de fim de linha | AC3 (igualdade) |
| M5 | `e2e-public`: sem `run_attempt` no `name` (se D4 = B) ou nome diferente do decidido | AC3 (nome) |
| M5b | `e2e-cross-browser`: `name` sem `-${{ github.run_attempt }}` (QA-p da REL-FIX-006) | AC3 (nome por igualdade, ajuste (i)) |
| M6 | os dois jobs: tirar a linha `!web/test-results/**/trace.zip` do `path` (se D2 = A) | AC3 (`path` por igualdade) |
| M7 | `e2e-public`: `retention-days` diferente de 7, ou sem `if-no-files-found: ignore` | AC3 |
| M8 | `e2e-public`: segundo upload (qualquer nome) colado ao job (QA-f da REL-FIX-006) | AC3 ("exatamente um") |
| M9 | `e2e-public`: `path` com `web/test-results-x` no lugar de `web/test-results` | AC3 (igualdade) |
| M10 | `e2e-cross-browser`: remover o passo de upload, ou o `id: smoke` | AC3 (smoke, herdado da REL-FIX-006) |
| M11 | job `"e2e-extra":` (id entre aspas) com `container:` logo depois de `e2e-cross-browser` (B3 da LOW-FIX-001) | AC4 |
| M12 | o mesmo job entre aspas logo depois de `quality` (B3b) | AC4 |
| M12b | M11 com comentário de fim de linha no id (`  "e2e-extra": # x`) | AC4 (padrão ajustado pelo @po) |
| M12c | `e2e-public`: o passo de testes passa a rodar `run-e2e-group.mjs public-manual` (sem mudar `id`) | AC3 (padrão do passo, ajuste (ii)) |

> Se a D2 cair para o fallback C (ver "Decisões do @po"), a M6 sai da lista e o `path` esperado no AC3 volta a `['web/test-results', 'web/playwright-report']` nos dois jobs; registrar em "Medições".

**Controles (devem passar):** C1 os 29 demais testes do arquivo, sem alteração, antes e depois (contagem registrada no AC5); C2 o CI do PR sem artefato `playwright-*` (AC7); C3 `npm test` completo com a árvore final. Cada mutação registra id, teste que a matou e a primeira linha da mensagem.

## Tarefas

- [x] **T1 (@dev).** AC3 e AC4: testes escritos e vistos **falhar** contra o `ci.yml` de hoje (saída em "Medições"); sem comitar teste vermelho: sai junto com o T2.
- [x] **T2 (@devops).** AC1 e AC2: editar o `ci.yml` até o guardrail passar; conferir o diff contra "Compatibilidade". AC5 (@dev) com a árvore inteira.
- [x] **T3 (@devops).** AC6 e AC8: `<sab>` (um push com a implementação), **um** dispatch, registro, download e conferência do artefato, `git revert`, push. **Só depois** do T2 verde; antes de abrir o PR.
- [x] **T4 (@devops).** Abrir o PR; AC7 é o CI dele; AC9.
- [x] **T5 (@qa).** Mutações M1 a M12 e controles, AC8 e AC9, gate.

## Riscos

- **A exclusão `!web/test-results/**/trace.zip` pode se comportar diferente do esperado** (padrão não casa, ou o diretório-raiz do artefato muda quando só há `web/…` e exclusão). **Não conferido**; é o objetivo do AC6(c). Mitigação: regra de decisão da D2.
- **Se o HTML não for gerado, a exclusão tira a única cópia do trace** (D2 A, contra (i)). Aceito por escrito pelo @po, ou D2 = C.
- **Upload que falha deixa um job verde vermelho** (colisão de nome, quota). D4 = B reduz; a quota **não foi conferida**.
- **Repositório público:** artefato, log e resumo são visíveis a quem lê o repositório. O Public tem 178 testes e três tipos de teste que o smoke não tem (API `request`, formulários da planilha com nomes sintéticos, rotas de auth sem credencial); um futuro teste que escreva dado de paciente em tela, valor ou mensagem de erro vazaria para o rastro. AC8 confere o artefato da prova, **não** os testes futuros; regra para novos testes: só dado sintético.
- **Pior caso de tamanho:** teste do Public que falhe nas 3 tentativas gera 3 traces no relatório (com D2 = A, sem a segunda cópia). O valor depende do tempo-limite (30 s) e do screencast; **não medido**.
- **Conflito de mesclagem com a LOW-FIX-001 (B-10)** em `ci-workflows.test.ts` (as duas reescrevem o recorte e o comentário (vi)). O AC4 depende do `workflowJobs` que a B-10 introduziu: se a B-10 não estiver na `main`, esta story não pode mesclar sozinha.
- **Sabotagem no histórico:** com merge commit entram `<sab>` e `<rev>` na `main` (árvore igual; auditável); com squash, nenhum. Mesma conclusão da REL-FIX-006 (D3); decisão de merge é do dono.
- **A prova depende da branch única com push:** se outra story estiver rodando dispatch nela, o run cancela. Um dispatch por vez.
- **`failed_attempts` depende do formato do JSON do Playwright 1.61.1** (herdado da B-24); subida de versão deve repetir o AC6 (sugestão).

## Fora de escopo

- A causa do flaky de `createFreeExam` (B-32 e B-27 do plano) e qualquer mudança em `web/tests/e2e/`, no diálogo ou em `useAccessibleDialog`.
- Mudar `retries`, `timeout`, `trace`, `screenshot`, `reporter` em `playwright.config.ts`; guardar vídeo; subir artefato em run verde.
- O script `e2e-report-summary.mjs` (INFO-LF1-02, QA-d, QA-h ficam como aceitos pela LOW-FIX-001).
- Jobs autenticados (`e2e-auth-local`, `e2e-auth-hosted`): usam segredos e usuários de teste; revisão própria.
- SEC-RF6-06 (metadados do commit no HTML), `include-hidden-files`, versão da `actions/upload-artifact`, Dependabot (B-13).

## Texto proposto para o plano e o STATUS (não editados por este @sm)

- `docs/plano-conclusao-2026-12.md`, linha B-25: acrescentar "Story `REL-FIX-007`. Inclui o TEST-LF1-01 (id de job entre aspas) da LOW-FIX-001. Nome do artefato: `playwright-report-public-<tentativa>` (D4 = B, se aprovada)" e, em "Pronto quando", "…; a sabotagem fica só em commit revertido antes do PR (árvore final igual à base)". **Substituído pelo texto final do @po abaixo.**
- **Texto final da linha B-25 (D4 = B, D6 = B, D7 = A; para o orquestrador colar no plano, o @po não edita o plano):**

  ```text
  | B-25 | Rastro do Playwright no job "E2E Public" quando há `flaky` (hoje o upload é `if: failure()` e não cobre a tentativa que falhou quando a repetição passa). Story `REL-FIX-007`. Reaproveitar a condição e a saída `failed_attempts` da `REL-FIX-006`; o artefato passa a se chamar `playwright-report-public-<tentativa>` (`-${{ github.run_attempt }}`, como o do smoke: evita nome repetido numa nova tentativa do run; nenhum consumidor do nome antigo); medir o tamanho do artefato com 174 testes. Incluir o achado PERF-RF6-02 do gate da `REL-FIX-006`: no smoke, o `trace.zip` de `test-results` é cópia idêntica do que o relatório HTML embute (artefato de 58 MB no Firefox com um teste parado 60 s); excluir essa cópia do `path` nos dois jobs (se a prova mostrar que a exclusão não funciona, o `path` fica sem exclusão e o PERF-RF6-02 é aceito por escrito com o número medido). Incluir o achado TEST-LF1-01 do gate da `LOW-FIX-001` (id de job entre aspas recusado pelo guardrail). Prova por execução real com sabotagem num spec do grupo `public` e num do smoke, no mesmo `workflow_dispatch` | `@devops`, `@qa` | B-24; B-10 mesclada antes do PR | 0,5 d (estimativa original 0,25 d) | Run com flaky gera o artefato, conferido sem segredo nem dado pessoal; run verde não gera; guardrails verdes; sem `continue-on-error`; a sabotagem fica só em commit revertido antes do PR (árvore final igual à base) |
  ```
- `docs/STATUS.md`: nenhuma linha até a story sair de Draft.

## Testing

- Unidade: `npm test` na raiz; para iterar, o comando por arquivo do AC5. Mutações M1 a M12 por substituição exata, uma por vez, desfeitas com `git checkout --`.
- Execução real: AC6 (positiva) e AC7 (negativa), com ids de run, `<base>`, `<sab>`, `<rev>`, tamanhos e conferência de segredo em "Medições".

## File List

| Arquivo | Ação |
|---|---|
| `.github/workflows/ci.yml` | Modificado: `e2e-public` (dois `id:` e o upload unificado no lugar de `failure()`), `e2e-cross-browser` (uma linha no `path`, se D2 = A) |
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Modificado: guardrail generalizado para os dois jobs (AC3), teste de id de job entre aspas e comentário (vi) (AC4) |
| `docs/stories/REL-FIX-007.rastro-do-playwright-no-e2e-public-quando-ha-flaky.md` | Criado (este arquivo); Status, ACs 1 a 5, T1, T2, Medições, Dev Agent Record e Change Log atualizados pelo @devops |

## Medições

### Parte local (@devops, 2026-12-06, worktree `local/b25`, base `1b82bd1`)

Comando por arquivo (de `web/`): `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`. Dependências instaladas com `npm ci` em `web/` (589 pacotes).

**Contagem do arquivo de guardrails.** Antes de qualquer mudança: `tests 30 / pass 30 / fail 0`. Depois: `tests 32 / pass 32 / fail 0`.

**TDD (AC3, ordem pedida).** Guardrail novo contra o `ci.yml` de `1b82bd1` (sem mudança no YAML): `tests 32 / pass 30 / fail 2`:

- `REL-FIX-006 (AC8)` (e2e-cross-browser): `ci.yml, job e2e-cross-browser: o path do upload do rastro precisa ser exatamente (bloco |, uma por linha) web/test-results, web/playwright-report, !web/test-results/**/trace.zip`
- `REL-FIX-007 (AC3)` (e2e-public): `ci.yml, job e2e-public: o passo de testes (/run-e2e-group\.mjs public\s/) precisa de "id: public" (a condição do upload lê steps.public.outcome)`
- `REL-FIX-007 (AC4)` passou já no `ci.yml` de hoje (nenhum id entre aspas nos workflows): é proibição; a prova de que morde são M11, M12 e M12b abaixo.

Guardrail e `ci.yml` saíram no mesmo commit (o histórico não tem guardrail vermelho).

**Mutações** (aplicadas por substituição exata numa cópia de trabalho do `ci.yml` pelo script `mutate.py`, fora do repositório; arquivo restaurado ao final e `git status --short` vazio depois; nenhuma commitada). Todas mortas: 19 de 19.

| Id | Mutação aplicada | Resultado | Teste que matou | Primeira linha da mensagem |
|---|---|---|---|---|
| M1 | `e2e-public`: `if: failure()` | morta (31/32) | REL-FIX-007 (AC3) | `ci.yml, job e2e-public: if: failure() não cobre teste flaky (job verde); use a condição unificada da REL-FIX-006 com steps.public` |
| M2 | `e2e-public`: sem `id: public` | morta (31/32) | REL-FIX-007 (AC3) | `… o passo de testes (/run-e2e-group\.mjs public\s/) precisa de "id: public" …` |
| M2b | `e2e-public`: sem `id: summary` | morta (31/32) | REL-FIX-007 (AC3) | `… o passo que roda e2e-report-summary.mjs precisa de "id: summary" …` |
| M3 | `e2e-public`: `!cancelled() \|\| (…)` | morta (31/32) | REL-FIX-007 (AC3) | `… a condição do upload do rastro mudou; hoje: ${{ !cancelled() \|\| (…) }}. …` |
| M4 | `e2e-public`: `!cancelled() && false && (…)` | morta (31/32) | REL-FIX-007 (AC3) | `… a condição do upload do rastro mudou; hoje: ${{ !cancelled() && false && (…) }}. …` |
| M4b | `e2e-public`: ramo `failed_attempts` num comentário de fim de linha | morta (31/32) | REL-FIX-007 (AC3) | `… a condição do upload do rastro mudou; hoje: ${{ !cancelled() && (steps.public… \|\| steps.summary…) }} # steps.summary.outputs.failed_attempts … ` |
| M5 | `e2e-public`: `name: playwright-report-public` | morta (31/32) | REL-FIX-007 (AC3) | `… o name: do artefato do rastro precisa ser playwright-report-public-${{ github.run_attempt }} …` |
| M5b | `e2e-cross-browser`: `name` sem `-${{ github.run_attempt }}` | morta (31/32) | REL-FIX-006 (AC8) | `ci.yml, job e2e-cross-browser: o name: do artefato do rastro precisa ser playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }} …` |
| M6 | os dois jobs: sem `!web/test-results/**/trace.zip` | morta (30/32) | REL-FIX-006 (AC8) e REL-FIX-007 (AC3) | `… o path do upload do rastro precisa ser exatamente (bloco \|, uma por linha) web/test-results, web/playwright-report, !web/test-results/**/trace.zip` |
| M7 | `e2e-public`: `retention-days: 3` | morta (31/32) | REL-FIX-007 (AC3) | `ci.yml, job e2e-public: upload do rastro com retention-days: 7` |
| M7b | `e2e-public`: sem `if-no-files-found: ignore` | morta (31/32) | REL-FIX-007 (AC3) | `ci.yml, job e2e-public: upload do rastro com if-no-files-found: ignore` |
| M8 | `e2e-public`: segundo upload (`if: failure()`, outro nome) colado ao job | morta (31/32) | REL-FIX-007 (AC3) | `ci.yml, job e2e-public: 2 passos actions/upload-artifact@<SHA>; precisa de exatamente um …` |
| M9 | `e2e-public`: `web/test-results-x` no `path` | morta (31/32) | REL-FIX-007 (AC3) | `… o path do upload do rastro precisa ser exatamente …` |
| M10 | `e2e-cross-browser`: sem o passo de upload | morta (31/32) | REL-FIX-006 (AC8) | `ci.yml, job e2e-cross-browser: 0 passos actions/upload-artifact@<SHA>; precisa de exatamente um …` |
| M10b | `e2e-cross-browser`: sem `id: smoke` | morta (31/32) | REL-FIX-006 (AC8) | `… o passo de testes (/run-e2e-group\.mjs cross-browser\b/) precisa de "id: smoke" …` |
| M11 | job `"e2e-extra":` com `container:` logo depois de `e2e-cross-browser` | morta (31/32) | REL-FIX-007 (AC4) | `.github/workflows/ci.yml: id de job entre aspas ("e2e-extra":). Escreva o id sem aspas …` |
| M12 | o mesmo job logo depois de `quality` | morta (30/32) | REL-FIX-007 (AC4) e LOW-FIX-001 (TEST-RF4-01) | AC4: a mesma de M11; LOW-FIX-001: `ci.yml: job quality tem container: e não está em CONTAINER_JOBS …` (o job entre aspas é juntado a `quality`) |
| M12b | M11 com `  "e2e-extra": # x` | morta (31/32) | REL-FIX-007 (AC4) | `.github/workflows/ci.yml: id de job entre aspas ("e2e-extra":). …` |
| M12c | `e2e-public`: `run-e2e-group.mjs public-manual` (mesmo `id`) | morta (31/32) | REL-FIX-007 (AC3) | `ci.yml, job e2e-public: passo de testes não encontrado (padrão /run-e2e-group\.mjs public\s/). …` |

Observação da M12c: o teste AC13 (`/run-e2e-group\.mjs public/`) continua passando com `public-manual`; quem pega é só o REL-FIX-007 (AC3), como pedido no ajuste (ii).

**Controles.** C1: os 30 testes de antes passam antes e depois (30/30 em `1b82bd1`; 32/32 na cabeça). C3: `npm test` na raiz com a árvore final: `tests 1024 / pass 1024 / fail 0 / skipped 0`, "Piso de cobertura: OK". C2 é do CI do PR (AC7), não medido aqui.

**Gate de saída (AC5), na raiz do worktree:** `npm run lint` saída 0; `npm run typecheck` saída 0; `npm test` saída 0 (números acima).

**YAML e diff.** `python3 -c "import yaml,sys;yaml.safe_load(open(sys.argv[1]))" .github/workflows/ci.yml` sem erro; lido com `yaml.safe_load`: `e2e-public` com ids `public` e `summary`, um upload, `path` = `web/test-results\nweb/playwright-report\n!web/test-results/**/trace.zip\n`; `e2e-cross-browser` com o mesmo `path`, nome e condição de antes. `git diff -U0 1b82bd1 HEAD -- .github/workflows/ci.yml`: cinco `@@`, quatro em `e2e-public:` (linhas 355-373 da cabeça) e um em `e2e-cross-browser:` (linha 463, só a exclusão). `grep -rn "continue-on-error" .github/workflows/` vazio; `git diff 1b82bd1 HEAD -- .github/workflows/ci.yml | grep -cE '^\+.*(secrets\.|shell:|continue-on-error|include-hidden-files|permissions)'` = `0`.

**AC9, parte local (contra `1b82bd1`, não contra `origin/main`, que não foi consultado):** `git diff 1b82bd1 HEAD -- web/src supabase web/playwright.config.ts web/tests/e2e web/tests/e2e-groups.json web/scripts` vazio; `git diff --name-only 1b82bd1 HEAD` de código lista só `.github/workflows/ci.yml` e `web/tests/unit/guardrails/ci-workflows.test.ts`; nenhum `import` novo no guardrail.

**Sabotagem preparada (D6 = B), fora do repositório e não commitada:** `/tmp/claude-0/s/414586641564/scratchpad/b25/sabotagem.patch` (gerado com `git diff` de uma cópia de trabalho e desfeito com `git checkout -- web/tests/e2e`). Acrescenta, como 1ª linha do corpo, `if (test.info().retry === 0) throw new Error('sabotagem REL-FIX-007: só na 1ª tentativa')` em `home renders primary navigation and CTAs` (`public-smoke.spec.ts`, o `throw` fica na linha 20) e em `core routes render without horizontal overflow` (`cross-browser-smoke.spec.ts`, linha 22, antes do `test.setTimeout`). `git apply --check` limpo sobre a cabeça; com o patch aplicado, `eslint` dos dois specs e `tsc --noEmit` saem com 0 (conferido e desfeito).

### Execução real (AC6, AC8): orquestrador, 2026-12-06

**Commits:** `<base>` = `f9bf7b6`, `<sab>` = `d784ecc`, `<rev>` = `ba9eec0`. Antes do dispatch: `npm run lint`, `npm run typecheck` e `npm test` (1024/1024) verdes na branch em `f9bf7b6`; busca por `secrets.`, `vars.` e `E2E_` no bloco `e2e-public` do `ci.yml`: 0 linhas (no `e2e-cross-browser`, 1 linha, que é comentário).

**Run do AC6:** `47646400567` (`workflow_dispatch`, cabeça `d784ecc`, `success`, tentativa 1, não cancelado; um único dispatch). 12 jobs: 11 `success`, 1 `skipped` (E2E Authenticated (hosted)).

| Job | Resultado | Resumo | Passo de upload | Artefato (id) | `size_in_bytes` | `expires_at` |
|---|---|---|---|---|---|---|
| E2E Public | success | `\| 173 \| 0 \| 1 \| 4 \|` (1 flaky, 173 passed, 4 skipped) | success | `playwright-report-public-1` (`15986850854`) | 871.286 | 2026-12-13 |
| E2E Smoke (chromium-tablet-smoke) | success | 1 flaky, 2 passed | success | `playwright-smoke-chromium-tablet-smoke-1` (`15985544318`) | 651.148 | 2026-12-13 |
| E2E Smoke (firefox-smoke) | success | 1 flaky, 2 passed | success | `playwright-smoke-firefox-smoke-1` (`15986571633`) | 651.750 | 2026-12-13 |
| E2E Smoke (webkit-smoke) | success | 1 flaky, 2 passed | success | `playwright-smoke-webkit-smoke-1` (`15985879861`) | 651.485 | 2026-12-13 |

- **AC6(a):** no Public, seção "Tentativas que falharam" com `tests/e2e/public-smoke.spec.ts:19 › public website smoke › home renders primary navigation and CTAs [chromium] · tentativa 1/2 · flaky` e `tests/e2e/public-smoke.spec.ts:20 · Error: sabotagem REL-FIX-007: só na 1ª tentativa`; nos três smoke, a mesma seção com `cross-browser-smoke.spec.ts:21` e `:22`. Nenhum outro teste repetido no run.
- **AC6(b):** os quatro passos de upload com `conclusion = success`; validade de 7 dias (criados em 2026-12-06, expiram em 2026-12-13).
- **AC6(c), conteúdo** (os quatro zips baixados, cada um em diretório próprio, lidos em memória com `python3 -I`, sem extrair para o disco): raiz do artefato com `test-results/` e `playwright-report/` nos quatro (24 entradas cada); `playwright-report/index.html` presente; **0** `trace.zip` em `test-results/`; o diretório da tentativa que falhou está lá com `error-context.md` e `test-failed-1.png`; `playwright-report/data/` tem 1 zip de rastro por artefato e o texto `sabotagem REL-FIX-007` aparece dentro dele (`test.trace` no Public; recursos do rastro nos smoke). **A exclusão da D2 funcionou; o fallback não foi usado.**
- **AC6(d), tamanho:** Public 871.286 bytes compactado (2.251.329 descompactado: `index.html` 839.166, visualizador de rastro `playwright-report/trace` 1.388.045, `data/` 14.952, `test-results/` 9.166). Smoke: 651.148 a 651.750 bytes compactados (1,96 a 1,98 MB descompactados). Soma de `playwright-report/data/*.zip` (a cópia que deixou de ir duplicada): 5.786 bytes no Public; 9.290 (chromium), 13.114 (firefox) e 8.845 (webkit) no smoke. Estimativa sem a exclusão: artefato + esses bytes, ou seja, ganho de 6 a 13 KB **neste run**. Referência da REL-FIX-006: 0,66 MB em Chromium/WebKit (aqui 0,65 MB).
- **AC6(e):** o `report.json` embutido no relatório do Public traz `total: 178` (`expected` 173, `flaky` 1, `skipped` 4), 17 arquivos de spec.
- **Limite desta medição:** a sabotagem lança o erro antes da primeira navegação, então o rastro é mínimo (6 a 13 KB). O ganho da exclusão num rastro grande (o caso de 58 MB do Firefox da REL-FIX-006, com o teste parado 60 s) **não foi medido de novo**; o que este run prova é que a exclusão tira o `trace.zip` de `test-results/` sem mudar a raiz e sem perder o rastro do relatório. O tamanho do relatório com falha em muitas tentativas também não foi medido.

**AC8 (conferido antes do push de `<rev>`):** varredura dos quatro artefatos, incluindo os zips de `data/`, o zip embutido em base64 no `index.html` (`report.json` e os JSON por arquivo) e `error-context.md`. Resultado por padrão, sem colar valores:

| Padrão | Resultado |
|---|---|
| JWT (três partes), chave do Supabase (`sb_secret_`, `sb_publishable_`), `service_role`, `CRON_SECRET`, `apikey`, token do GitHub, chave AWS, `sk-`, chave privada | 0 |
| `GITHUB_TOKEN`, `ACTIONS_*`, `RUNNER_TEMP`, `GITHUB_OUTPUT` | 0 |
| CPF | 0 |
| `authorization`, `bearer`, `cookie`, `set-cookie` | Só texto de teste: título do teste "security telemetry endpoint fails closed without valid bearer authorization", título dos cenários `home-cookie-banner`, trecho de código-fonte de specs (`headers()['set-cookie']`, uma expressão regular com `cookie\|token`) e o JavaScript do visualizador de rastro. Nenhum valor de cabeçalho |
| `eyJ…` | 3 ocorrências no `index.html` do Public, todas dentro de blocos base64 binários (coincidência de alfabeto; não decodificam para JSON). O placeholder do `NEXT_PUBLIC_SUPABASE_ANON_KEY` previsto no AC8(b) **não apareceu** |
| E-mail | Só `…@example.invalid` (sintético dos testes) e o endereço `noreply` do autor do commit em `metadata.gitCommit`; os demais casamentos eram nomes de captura de tela (`page@<hash>.jpeg`). O e-mail de contato do rodapé não apareceu |
| `metadata.gitCommit` (AC8(e)) | Chaves `author`, `body`, `branch`, `committer`, `hash`, `shortHash`, `subject`; autor com a identidade genérica do agente; sem diff |

Nenhum achado; nenhum artefato apagado. **Limite:** como o teste sabotado falha antes de navegar, o rastro desta prova quase não tem conteúdo de página nem de rede. O caso do AC8(c) (o `set-cookie` lido em `public-flows.spec.ts:85` entrar no rastro) só ocorre se aquele teste falhar e **não foi exercitado**; a regra do AC7 (todo artefato `playwright-*` de flaky real passa pela mesma conferência) continua valendo.

**Ambiente:** os artefatos deste run são servidos por um host de armazenamento diferente do liberado antes (`productionresultssa30.blob.core.windows.net`); o dono aprovou a inclusão desse host no ambiente de rede da sessão. O número do host varia por run.

**AC9, parte já conferida:** `git show --stat` de `<sab>` e de `<rev>` lista só `web/tests/e2e/public-smoke.spec.ts` e `web/tests/e2e/cross-browser-smoke.spec.ts` (1 linha cada); a árvore de `<rev>` é idêntica à de `<base>` (mesmo hash de árvore, `9a1b477`); `git diff d03b6b1 ba9eec0 -- web/src supabase web/playwright.config.ts web/tests/e2e web/tests/e2e-groups.json web/scripts` vazio.

**Desvio do AC9 (mensagens dos commits), para decisão do @po:** a mensagem de `<sab>` diz "sabotagem temporária para a prova do rastro no CI (será revertida)" e traz `[Story REL-FIX-007]`, mas **não** contém o literal `NÃO MESCLAR`; a de `<rev>` foi reescrita ("reverte a sabotagem temporária…", citando `d784ecc`) em vez de ficar na forma padrão `Revert "…"`. Erro do orquestrador (não releu o AC9 antes de commitar). Os commits já foram enviados e a branch não aceita reescrita de histórico, então não há como corrigir a mensagem. O que o AC protege (a sabotagem não chegar ao `main`) está conferido pelo hash de árvore acima.

### Decisão do @po sobre o desvio do AC9 (2026-12-06)

**Decisão: A (desvio aceito por escrito).** No AC9, a cláusula das mensagens passa a valer com as mensagens reais de `d784ecc` (`<sab>`) e `ba9eec0` (`<rev>`). O literal `NÃO MESCLAR` e a forma `Revert "…"` serviam a dois fins: avisar que `<sab>` não pode chegar ao `main` sem a reversão e deixar o par `<sab>`/`<rev>` rastreável. Os dois fins estão cobertos por outros meios, conferidos pelo @po com git: `git rev-parse f9bf7b6^{tree} ba9eec0^{tree}` dá o mesmo hash (`9a1b477…`); `git diff f9bf7b6 ba9eec0` sai vazio; `git show --stat` de `d784ecc` e de `ba9eec0` lista só `web/tests/e2e/cross-browser-smoke.spec.ts` e `web/tests/e2e/public-smoke.spec.ts`, 1 linha cada; a mensagem de `<sab>` diz "será revertida" e traz `[Story REL-FIX-007]`; o corpo de `<rev>` diz "Reverte d784ecc" e cita o run `47646400567`. Não cabe ação compensatória: com a árvore final igual à de `<base>`, nenhum commit novo protege mais do que o hash de árvore. Bloquear o merge por causa do texto de uma mensagem seria desproporcional. Para as próximas sabotagens: reler o AC antes de commitar e usar `git revert` sem editar a mensagem.

**Cláusula "a descrição do PR cita `<sab>`, `<rev>` e o run do AC6": atendida.** A descrição do PR #50 (lida por `gh api …/pulls/50`) cita `d784ecc`, `ba9eec0`, `f9bf7b6` (igualdade de árvore) e o run `47646400567`, e declara o desvio. O restante do AC9 (diffs contra `origin/main...HEAD` e a contagem do `grep` no `ci.yml`) segue para o fecho do orquestrador depois do CI do PR. O checkbox do AC9 continua aberto.

### Execução real (AC7 e fecho do AC9): orquestrador, 2026-12-06

**Run do AC7:** `47647351502` (`pull_request`, PR #50, cabeça `46fd85d`, `success`, tentativa 1). 11 jobs `success` e 1 `skipped` (E2E Authenticated (hosted)); com o check da Vercel, 12 checks `success` e 1 `skipped`.

- E2E Public: `| 174 | 0 | 0 | 4 |`, sem a seção "Tentativas que falharam"; passo "Upload Playwright report" `skipped`.
- Os três E2E Smoke: `| 3 | 0 | 0 | 0 |`, sem a seção; passo "Upload Playwright rastro (smoke)" `skipped` nos três.
- Artefatos do run: só `web-build` e `coverage`; **0** com nome começando por `playwright-`.
- Nenhum teste repetido nos 4 jobs de navegador; o critério por job do AC7 não precisou ser usado e não houve dispatch extra.

**AC9, fecho:** conferido pelo @qa contra `origin/main` (`74a3632`) na cabeça `46fd85d` (gate, `ac_trace.AC9`): diff vazio nos caminhos proibidos; contagem do `grep` no `ci.yml` igual a 0; `<sab>` e `<rev>` só nos dois specs; árvore de `<rev>` igual à de `<base>`. O `name-only` lista também 5 arquivos de documentação do commit `d03b6b1` (pós-merge do PR #49), aceitos como no REQ-RF6-04 (REQ-RF7-02, low). Mensagens dos commits: desvio aceito pelo @po (acima).

**Merge:** PR #50 mesclado em `9940b65` no sha conferido (`46fd85d`), pela regra de merge do dono. A decisão do @po sobre o AC9 e o gate do @qa foram commitados depois do CI e entraram na branch depois do merge (não fazem parte do commit testado).

## Dev Agent Record

### @devops (Gage), parte local, 2026-12-06

- **Escopo cumprido:** AC1 a AC5 e T1/T2 (guardrail e `ci.yml` no mesmo commit, TDD registrado em "Medições"); parte local do AC9. Sem push, PR nem `workflow_dispatch` (missão local); AC6, AC7, AC8 e o fecho do AC9 ficam para o orquestrador.
- **`ci.yml`:** `e2e-public` ganhou `id: public` e `id: summary` (os `run:` textualmente iguais); o passo `Upload Playwright report` manteve o nome e o `uses:` fixado por SHA, trocou `if: failure()` pela condição unificada com `steps.public`, o nome por `playwright-report-public-${{ github.run_attempt }}` e o `path` pelo bloco com `web/test-results`, `web/playwright-report` e `!web/test-results/**/trace.zip`; `if-no-files-found: ignore` e `retention-days: 7` iguais. `e2e-cross-browser`: só a linha de exclusão no `path`.
- **Guardrail:** o corpo do `REL-FIX-006 (AC8)` virou `assertRastroUpload(job, testsId, testsPattern, expectedName)`; o teste `REL-FIX-006 (AC8)` mantém o nome e chama a função para `e2e-cross-browser`; `REL-FIX-007 (AC3)` a chama para `e2e-public` com `/run-e2e-group\.mjs public\s/`. Nome (com `${{ }}` normalizado), condição (espaços normalizados) e `path` comparados por igualdade; saiu o trecho que exigia `if: failure()` no `e2e-public`. Novo `REL-FIX-007 (AC4)`: em cada workflow, o texto sem linhas de comentário entre `jobs:` e a próxima chave de topo não pode casar `/^ {2}["'][^"'\n]+["']\s*:/m`. Item (vi) dos limites passou a dizer que id de job entre aspas não é lido pelo recorte e é recusado pelo AC4. Sem `import` novo.
- **Desvios:** nenhum de escopo. Acréscimos às mutações obrigatórias (todas mortas): M2b (sem `id: summary`), M4b (ramo em comentário de fim de linha, a segunda forma da M4), M7b (sem `if-no-files-found`) e M10b (sem `id: smoke`), as variantes "ou" das linhas da tabela, rodadas separadamente.
- **Não verificado aqui:** comportamento real do padrão `!` da action e raiz do artefato (AC6(c)); tamanho do artefato; conteúdo sem segredo/PII (AC8); comparação com `origin/main` (o AC9 local foi feito contra `1b82bd1`); a B-10 mesclada (D8).

## QA Results

### Gate do @qa (Quinn), 2026-12-06: CONCERNS

Arquivo: `docs/qa/gates/REL-FIX-007-rastro-do-playwright-no-e2e-public-quando-ha-flaky.yml`. Revisão de `d03b6b1..46fd85d` (mais `082931e`, só story).

- **ACs:** AC1 a AC9 atendidos, todos reconferidos pelo @qa. AC9 tem um desvio low no literal do `name-only` (REQ-RF7-02: 5 arquivos de docs de `d03b6b1`, pós-merge da LOW-FIX-001). O desvio das mensagens de commit, aceito pelo @po, bate com os fatos.
- **Gates locais:** lint 0, typecheck 0, `npm test` 1024/1024, arquivo de guardrails 32/32.
- **Mutações:** as 19 da story morrem com a mensagem registrada. Das 21 do @qa, 9 morrem e 1 é controle. Das 11 vivas, 1 é defeito low (TEST-RF7-01: segundo upload escrito com `- uses:` na linha do traço não é contado), 6 são evasão ou forma exótica (INFO-RF7-03), 1 está fora do escopo e 3 são equivalentes. `git status` limpo ao fim.
- **AC6 (run `47646400567`):** reconferido pela API, pelo log do Public baixado de novo e pelo digest dos 4 zips.
- **AC7 (run `47647351502`, `pull_request`, `46fd85d`, `success`, tentativa 1):** E2E Public `| 174 | 0 | 0 | 4 |` sem a seção; os três smoke `| 3 | 0 | 0 | 0 |`; os 4 uploads `skipped`; 0 artefatos `playwright-*`; 9 checks obrigatórios verdes; nenhum flaky real.
- **AC8:** varredura própria dos 4 artefatos, inclusive dos zips em base64 do `index.html`. Sem segredo e sem dado pessoal real. As ocorrências são só as esperadas (texto de teste, e-mail sintético, autor genérico do commit).
- **PERF-RF6-02, QA-p (REL-FIX-006) e TEST-LF1-01 (LOW-FIX-001):** podem ser fechados depois do merge. O texto pronto está em `closures_for_origin_gates` no gate.
- **Não verificado:** logs dos três smoke do AC6 baixados de novo (usada a cópia do orquestrador); o ruleset pela API (vazio com este acesso; os checks foram conferidos contra `REQUIRED_CHECKS`). Também não verificado como o Actions trata chave duplicada, aspas escapadas no id e `#` no `path`: só pela documentação. Ficaram de fora ainda o rastro grande, a falha nas 3 tentativas e o AC8(c), que não foram exercitados (INFO-RF7-04, INFO-RF7-05), além de `show-trace`, a quota e o CodeRabbit (indisponível aqui).
- **Status:** o @qa não mudou o Status (InProgress) nem os checkboxes de AC. Recomenda marcar AC7 e AC9 e passar a Done depois do merge.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do item B-25 do plano, com PERF-RF6-02 (gate da REL-FIX-006) e TEST-LF1-01 (gate da LOW-FIX-001). Decisões D1 a D8 para o @po. Status: Draft | @sm (River) |
| 2026-12-06 | 0.2 | Validada: GO 8/10. Decisões do @po D1 a D8 (D2 = A com fallback C pré-aprovado e regra de parada; D4 = B, texto novo da B-25; D6 = B; D7 = A). Ajustes: AC6(a) com 173 (instável fora de "Executados (ok)"); AC3 com nome por igualdade nos dois jobs, padrão do passo sem `public-manual` e contagem 30 → 32; AC4 com padrão que pega id entre aspas com comentário; AC7 negativo por job, sem terceiro run; AC8 com ocorrências esperadas, ambiente do job conferido antes do dispatch e prazo; mutações M5b, M12b, M12c; "2 de 20" e os dois casos no Problema; conferência de privacidade por amostra dirigida. Status: Draft → Ready | @po (Pax) |
| 2026-12-06 | 0.3 | Parte local: `ci.yml` (`e2e-public` com `id: public`/`id: summary` e upload unificado; exclusão do `trace.zip` nos dois jobs) e guardrail (`assertRastroUpload`, REL-FIX-007 AC3 e AC4, item (vi)); TDD vermelho registrado; 30 → 32 testes no arquivo; 19 mutações mortas; lint, typecheck e `npm test` (1024/1024) verdes; `sabotagem.patch` preparado fora do repositório. Status: Ready → InProgress (faltam AC6 a AC8 e o fecho do AC9) | @devops (Gage) |
| 2026-12-06 | 0.4 | Prova no CI: run `47646400567` com a sabotagem (`d784ecc`), revertida em `ba9eec0` (árvore igual à de `f9bf7b6`). AC6 e AC8 conferidos e marcados; exclusão do `trace.zip` funcionou (fallback da D2 não usado); desvio de mensagem de commit do AC9 registrado para o @po | orquestrador |
| 2026-12-06 | 0.5 | Decisão do @po sobre o desvio do AC9: A, desvio das mensagens de `d784ecc`/`ba9eec0` aceito (proteção real = árvore de `ba9eec0` igual à de `f9bf7b6`, `show --stat` só dos dois specs); cláusula da descrição do PR atendida no PR #50. AC9 segue aberto para o fecho do orquestrador | @po (Pax) |
| 2026-12-06 | 0.6 | Gate do @qa: CONCERNS (TEST-RF7-01 e REQ-RF7-02, low; três info). AC7 conferido no run `47647351502`; QA Results preenchida; T5 marcada. Status e checkboxes de AC não alterados | @qa (Quinn) |
| 2026-12-06 | 0.7 | AC7 e AC9 marcados (CI do PR #50, run `47647351502`: uploads `skipped`, nenhum artefato `playwright-*`, sem teste repetido). PR #50 mesclado em `9940b65`. Status: InProgress → Done. Achados do gate: TEST-RF7-01 (low) vai para a linha B-33 do plano; REQ-RF7-02 aceito | orquestrador |
