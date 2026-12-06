# REL-FIX-007 — Rastro do Playwright no job "E2E Public" quando há `flaky`: mesma condição da REL-FIX-006, sem a cópia duplicada do `trace.zip` (PERF-RF6-02), e o recorte de jobs entre aspas (TEST-LF1-01)

**Status:** Draft
**Tipo:** observabilidade de CI e reforço de guardrail (SDC) · **Data:** 2026-12-06
**Origem:** item **B-25** de `docs/plano-conclusao-2026-12.md:85` ("Rastro do Playwright no job 'E2E Public' quando há `flaky` … Reaproveitar a condição e a saída `failed_attempts` da `REL-FIX-006`, mantendo o nome `playwright-report-public`; medir o tamanho do artefato com 174 testes. Incluir o achado PERF-RF6-02 do gate da `REL-FIX-006` … avaliar excluir a cópia do `path` nos dois jobs. Prova por execução real com sabotagem num spec do grupo `public`"; `@devops`, `@qa`; depende da B-24; 0,25 d). Contexto lido: story e gate da `REL-FIX-006` (B-24, mesclada), gate da `LOW-FIX-001` (B-10, achado **TEST-LF1-01**, que o próprio gate recomenda levar para a próxima mudança do arquivo, "B-25, por exemplo").
**Id:** `REL-FIX-007` (conferido: `ls docs/stories | grep REL-FIX` em `local/b25` lista 002, 003, 004 e 006; `grep -rn "REL-FIX-007" docs .claude` vazio; a 005 está reservada à B-22, fora desta árvore).
**Executor:** @devops (`.github/workflows/ci.yml`, push, `workflow_dispatch`, PR) · @dev (`web/tests/unit/guardrails/ci-workflows.test.ts`) · **Gate:** @qa · **Validação:** @po · **Estimativa:** 0,25 d é a do plano; **realista 0,5 d** (guardrail com TDD, um ciclo de CI de cerca de 10 min por dispatch, mutações). Passou de 1 d: parar e reportar ao @po.
**Escopo:** `.github/workflows/ci.yml` (jobs `e2e-public` e `e2e-cross-browser`), `web/tests/unit/guardrails/ci-workflows.test.ts`. **Nenhuma linha de `web/src/`, banco, API, migration, produção; `web/scripts/e2e-report-summary.mjs`, `web/playwright.config.ts` e `web/tests/e2e-groups.json` não mudam** (AC9 confere por diff).
**Dependências:** B-24 (`REL-FIX-006`, já no `ci.yml` desta árvore: `id: smoke`, `id: summary`, saída `failed_attempts`, upload do smoke). Esta branch parte da `LOW-FIX-001` (B-10, `InReview`), que também edita `ci-workflows.test.ts`: se a B-10 ainda não estiver mesclada quando o PR for aberto, o PR da B-25 carrega os commits dela ou espera (decisão do orquestrador; ver Riscos).

## Problema

No job "E2E Public" (`ci.yml:300-370`) o upload do relatório é `if: failure()` (`ci.yml:363-370`, artefato `playwright-report-public`, `path: web/playwright-report`). Um teste que falha na 1ª tentativa e passa na repetição (`retries: 2` em CI, `web/playwright.config.ts:41`) deixa o job **verde**, então `failure()` é falso e **nada é guardado**: o rastro da tentativa que falhou some com o contêiner. O resumo do job já lista a tentativa (script compartilhado, REL-FIX-006), mas só com arquivo:linha e a primeira linha do erro.

Caso concreto (informado pelo orquestrador, medido em 2026-12-06, **não relido por este @sm**): em 2 de 19 execuções do "E2E Public" houve teste repetido (runs `47588917854` e `47643686062`), nos dois casos esperando o botão "Salvar Exame" desabilitado no helper `createFreeExam` (`web/tests/e2e/a11y-scenarios.ts:91`, conferido por leitura nesta árvore: o helper preenche e clica sem esperar nada além do diálogo visível). Sem rastro, a causa ficou indeterminada (item B-32 do plano na branch principal; **não presente neste worktree**, `docs/plano-conclusao-2026-12.md` daqui só vai até a B-27). O valor desta story é que, da próxima vez, haja rastro.

Segundo problema, de custo (PERF-RF6-02, gate da REL-FIX-006): no smoke, o `trace.zip` de `web/test-results/<teste>/` é **idêntico byte a byte** (`cmp`) ao `web/playwright-report/data/<hash>.zip` que o relatório HTML embute; o artefato do Firefox chegou a 58,3 MB (30 MB do relatório + 28 MB de `test-results`) com um teste parado 60 s, e o pior caso (3 tentativas) cresce com o tempo de travamento. Metade é cópia.

Terceiro, de proteção (TEST-LF1-01, gate da LOW-FIX-001): `workflowJobs` e `jobBlock` só reconhecem id de job sem aspas; um job `"e2e-extra":` (YAML válido) é juntado ao job anterior, e um terceiro job em contêiner passa no guardrail do AC1 da LOW-FIX-001 (mutação B3 viva).

## Valor

O E2E Public é o job de maior chance estatística de flaky (178 testes, 1 worker, Chromium) e já mostrou 2 em 19 runs. Rastro da tentativa que falhou permite abrir o trace (linha do tempo, rede, DOM) em vez de suposição. Cortar a cópia reduz o artefato à metade sem perder informação. O guardrail passa a cobrir os dois jobs, e o ponto cego do recorte de jobs é fechado no mesmo arquivo.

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

- [ ] **AC1 (`e2e-public`).** `ci.yml`, só no bloco `e2e-public:`: passo de testes com `id: public`; passo de resumo com `id: summary` (os `run:` de ambos **textualmente iguais**); o passo `Upload Playwright report` com `if: failure()` é **substituído** por **um** upload `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2` com `if: ${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.public.outcome == 'failure' || steps.summary.outcome == 'failure') }}`, `name:` conforme D4, `path` conforme D2 (`web/playwright-report` e `web/test-results` mais a exclusão `!web/test-results/**/trace.zip`), `if-no-files-found: ignore`, `retention-days: 7` (D5). Sem `continue-on-error`, `shell:`, `include-hidden-files`, `permissions`, `secrets.`. Verificação: `git diff origin/main...HEAD -- .github/workflows/ci.yml` com os `@@` só dentro de `e2e-public:` e `e2e-cross-browser:`; `grep -rn "continue-on-error" .github/workflows/` vazio.
- [ ] **AC2 (`e2e-cross-browser`, PERF-RF6-02).** No upload do smoke, o `path` ganha **só** a linha `!web/test-results/**/trace.zip` (D2 = A); nenhuma outra linha do job muda (condição, nome, retenção, ids intactos). `git diff -U0 origin/main...HEAD -- .github/workflows/ci.yml` mostra, no job, exatamente a linha acrescentada.
- [ ] **AC3 (guardrail, nos dois jobs).** `ci-workflows.test.ts`: o teste `REL-FIX-006 (AC8)` é generalizado (função `assertRastroUpload(job, …)` ou `for` sobre uma tabela) e o novo teste `REL-FIX-007 (AC3)` o aplica a `e2e-public` e a `e2e-cross-browser`, afirmando por job: `id` do passo de testes e `id: summary` no resumo; **exatamente um** `upload-artifact@<SHA de 40>` depois do resumo; `name` esperado (smoke com `${{ matrix.project }}`, public conforme D4); `retention-days: 7`; `if-no-files-found: ignore`; `path` **igual por igualdade** (linhas sem o `|`) a `['web/test-results', 'web/playwright-report', '!web/test-results/**/trace.zip']` (a ordem fixa a ordem do YAML); `if:` **igual por igualdade** (espaços normalizados) ao literal do job, sem `always()` e sem `failure()` puro. Sai o trecho `:421-425` ("e2e-public … um upload … `if: failure()`"). **Ordem TDD:** o teste é escrito e visto **falhar** contra o `ci.yml` de hoje (saída registrada em "Medições") antes de o @devops editar o YAML. Mensagens dizem onde e como consertar.
- [ ] **AC4 (TEST-LF1-01, decisão D7).** `ci-workflows.test.ts`: um teste novo falha, com mensagem que diz o que fazer, se algum id de job sob `jobs:` de qualquer workflow estiver entre aspas (`/^ {2}["'][^"'\n]+["']:\s*$/m` sobre o texto de `jobs:` sem linhas de comentário); o comentário de limites do item (vi) (`:449-451`) passa a dizer que **id de job entre aspas não é lido pelo recorte e é recusado por esse teste**. Mutações B3 e B3b da LOW-FIX-001 (job `"e2e-extra":` com `container:`, logo depois de `e2e-cross-browser` e logo depois de `quality`) **morrem** neste teste.
- [ ] **AC5 (gate de saída).** `npm run lint`, `npm run typecheck` e `npm test` verdes **na raiz**; o arquivo de guardrails rodado sozinho antes e depois (comando de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`) com a contagem registrada (hoje 30 testes no arquivo, segundo o gate da LOW-FIX-001: `30/30`; **não rodado nesta redação**).
- [ ] **AC6 (prova positiva por execução real: flaky no E2E Public e no smoke).** Seguindo D6, o @devops dispara o `ci.yml` por `workflow_dispatch` na branch com um commit de sabotagem **que só falha na 1ª tentativa**: `if (test.info().retry === 0) throw new Error('sabotagem REL-FIX-007: só na 1ª tentativa')` na 1ª linha do corpo de `home renders primary navigation and CTAs` (`public-smoke.spec.ts:19`, grupo `public`) e, se D6 = B, de `core routes render without horizontal overflow` (`cross-browser-smoke.spec.ts:21`); sem `skip`, `fixme`, `only`, sem mudar `retries`. Run registrado em "Medições" (`gh api repos/<dono>/<repo>/actions/runs/<id> --jq '.event,.head_sha,.conclusion,.run_attempt'` = `workflow_dispatch`, o commit de sabotagem, `success`, 1; **não cancelado**). Conferir: (a) **E2E Public verde** com `| 174 | 0 | 1 | 4 |` ou `Instáveis >= 1` (um flaky real a mais é registrado e não invalida), seção "Tentativas que falharam" com `tests/e2e/public-smoke.spec.ts:<linha do throw>` e `Error: sabotagem REL-FIX-007`; (b) passo de upload do Public com `conclusion = success` e o artefato do D4 listado em `gh api …/runs/<id>/artifacts --jq '.artifacts[] | [.name, .size_in_bytes, .expires_at] | @tsv'`, com `expires_at` cerca de 7 dias adiante; (c) **conteúdo** (baixado, listado com `unzip -l`): `playwright-report/index.html` presente; `playwright-report/data/<hash>.zip` com `unzip -p … '*.trace' | grep -c 'sabotagem REL-FIX-007'` >= 1 (o rastro é o da tentativa que falhou); **nenhum** `trace.zip` sob `test-results/` e o diretório da tentativa falha ainda lá com `error-context.md` e a captura (se a exclusão mudar o diretório-raiz do artefato ou não excluir, registrar e aplicar a regra de D2); (d) **tamanho** (item B-25 do plano, "174 testes"): `size_in_bytes` do artefato do Public, mais a soma dos tamanhos de `playwright-report/data/*.zip` (a cópia que **deixou** de ir; referência: `cmp` igual na REL-FIX-006) e, se D6 = B, o mesmo para os três artefatos `playwright-smoke-<projeto>-1`, comparando com a referência da REL-FIX-006 (0,66 MB Chromium/WebKit; 58,3 MB Firefox, **esse com outro teste, o de 60 s**); registrar também o tamanho **estimado sem a exclusão** (artefato + soma de `data/*.zip`) para quantificar o ganho; (e) o relatório HTML cobre os 178 testes do grupo e o tamanho dele **não** é extrapolado para falha em muitas tentativas (pior caso: ver Riscos).
- [ ] **AC7 (prova negativa: run verde não gera).** O CI do PR (evento `pull_request`, aberto **depois** da reversão) é o run negativo: "E2E Public" `| 174 | 0 | 0 | 4 |` sem a seção "Tentativas que falharam"; passo de upload do Public com `conclusion = skipped` (`gh api repos/<dono>/<repo>/actions/runs/<id>/jobs --jq '.jobs[] | select(.name=="E2E Public") | .steps[] | select(.name|startswith("Upload")) | [.name,.conclusion] | @tsv'`); `gh api …/runs/<id>/artifacts --jq '[.artifacts[].name | select(startswith("playwright-"))] | length'` devolvendo `0` (os três smoke também `skipped`). Se esse run tiver flaky **real**, registrar como prova positiva extra (artefato e seção) e obter o negativo com **um** `workflow_dispatch` na mesma cabeça; se este também tiver flaky, parar e levar ao @po (não repetir até "passar limpo"). Os 9 checks obrigatórios verdes.
- [ ] **AC8 (sem dado pessoal nem segredo no artefato; repositório público).** O @devops/@qa confere o artefato do AC6 **sem colar o conteúdo**: (a) varredura do HTML, do `report.json` embutido (base64 em `index.html`), dos zips internos (`data/*.zip`, `.network`, `.trace`, snapshots) e de `error-context.md` para `authorization`, `cookie`, `set-cookie`, `apikey`, `bearer`, JWT, tokens (GitHub, AWS, `sk-`), chave privada, nomes de variável do runner (`GITHUB_TOKEN`, `ACTIONS_*`, `RUNNER_TEMP`, `GITHUB_OUTPUT`) e CPF; (b) o único valor com cara de credencial é o placeholder público `eyJ…placeholder` do `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`ci.yml:319-320` no `e2e-public`; já no bundle público do build); (c) o `set-cookie` que `public-flows.spec.ts:85` lê da resposta de uma rota pública entra no rastro **só se esse teste for o que falhou**; se aparecer, registrar valor e natureza (marcador de limpeza, não sessão) e levar ao @po antes do PR; (d) nomes e e-mails só sintéticos (`Rex E2E`, `Maria E2E`…) e o e-mail de contato público do rodapé (`web/src/components/marketing/Footer.tsx`, como na REL-FIX-006); (e) `metadata.gitCommit` do relatório (SEC-RF6-06, info) com identidade genérica do agente. Qualquer achado: parar, apagar o artefato (`gh api -X DELETE repos/<dono>/<repo>/actions/artifacts/<id>`) e levar ao @po. Invariante 7 do `.claude/CLAUDE.md`. **Não conferido neste rascunho:** se algum teste do grupo `public` digita dado que não seja sintético (leitura de `tools-functional.spec.ts` mostra só nomes de teste e valores fixos; os demais specs não foram lidos inteiros).
- [ ] **AC9 (restrições herdadas e árvore final).** No diff final do PR (`<base>` = commit imediatamente anterior ao da sabotagem): `git diff origin/main...HEAD -- web/src supabase web/playwright.config.ts web/tests/e2e web/tests/e2e-groups.json web/scripts` **vazio**; `git diff --name-only origin/main...HEAD` lista, de código, só `.github/workflows/ci.yml` e `web/tests/unit/guardrails/ci-workflows.test.ts` (mais esta story, o gate e, se o orquestrador atualizar, `docs/STATUS.md` e o plano; os commits da B-10 aparecem se ela não estiver mesclada, ver Riscos); `git diff origin/main...HEAD -- .github/workflows/ci.yml | grep -cE '^\+.*(secrets\.|shell:|continue-on-error|include-hidden-files|permissions)'` devolve `0`; `git show --stat --format= <sab>` e `<rev>` listam **só** os specs sabotados; `git diff <base> <rev> -- web/tests/e2e/` **vazio**; a mensagem de `<sab>` contém `NÃO MESCLAR` e `[Story REL-FIX-007]`, a de `<rev>` é a do `git revert` (`Revert "…"`); a descrição do PR cita `<sab>`, `<rev>` e o run do AC6.

## Definição de pronto

AC1 a AC9 marcados; mutações M1 a M12 mortas e controles C1 a C3 verdes, registrados em "Medições"; `lint`, `typecheck`, `npm test` verdes na raiz; CI do PR com os 9 checks obrigatórios verdes e **nenhum** artefato `playwright-*` no run do PR (a não ser flaky real, caso em que o artefato é a prova); File List, Dev Agent Record e Change Log preenchidos. A **causa** do flaky de `createFreeExam` (B-32/B-27) **não** é critério: esta story só entrega o instrumento.

## Decisões para o @po

> Cada uma com prós, contras e a recomendação do @sm. O que o @po não responder fica como recomendado.

### D1. O que sobe no Public quando há tentativa falha, e quanto pesa

- **A (recomendada). O mesmo par do smoke: `web/playwright-report` inteiro + `web/test-results`** (este com a exclusão da D2). Prós: um contrato só nos dois jobs (guardrail único); o relatório mostra os 178 testes e agrupa as tentativas; `error-context.md` e capturas soltas ficam à mão. Contras: o `index.html` embute o relatório JSON de todos os testes e o visualizador de traces (≈ 0,5 a 2 MB só disso, medido localmente na REL-FIX-006 com 1 a 2 flaky; **E2E Public com 178 testes não medido**).
- **B. Só `web/playwright-report`.** Prós: artefato autocontido; sem dependência do padrão de exclusão da action. Contras: se o Playwright cair antes de escrever o HTML (sai sem `playwright-report`), **não há rastro algum** (com A ainda há `error-context.md` e capturas); muda o contrato da REL-FIX-006 no smoke.
- **Tamanho esperado:** não medido. O que se sabe: referência do smoke (0,66 MB em Chromium e WebKit com teste curto; 58,3 MB no Firefox com teste de 60 s e 3 abas, 97 % do `trace.zip` são quadros do screencast). Um teste do Public é Chromium, 1 aba, tempo-limite de 30 s; espera-se algo entre o 0,66 MB e algumas dezenas de MB, **só estimativa**. **Medição na prova:** AC6(d), `size_in_bytes` da API e `unzip -l`. Sem teto na action (quota do repositório: **não conferido**).

### D2. PERF-RF6-02: qual cópia do `trace.zip` sai do `path`, nos dois jobs

- **A (recomendada). Excluir a de `web/test-results` com `!web/test-results/**/trace.zip` e manter `web/playwright-report` inteiro.** É a recomendação do gate da REL-FIX-006. Prós: corta ~50 % do pior caso sem perder o trace (continua em `playwright-report/data/<hash>.zip`, idêntico, e abre com `show-trace`); mantém `error-context.md` e a captura soltos; o guardrail da REL-FIX-006 só ganha uma linha no `path`. Contras: (i) se o HTML não for gerado (Playwright cai antes do `onEnd`), o `trace.zip` de `test-results` era a única cópia e deixa de ir; (ii) semântica do `!` e do diretório-raiz do artefato com vários caminhos **não conferida**; (iii) mexe em check obrigatório do smoke que já funciona. **Regra de decisão:** se o AC6(c) mostrar que a exclusão não exclui ou desloca os diretórios, o @devops para e leva ao @po (fallback: B).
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

## Mutações e provas obrigatórias (aplicadas em cópia de trabalho, testadas e **desfeitas**, nunca commitadas)

| Id | Mutação | Deve morrer em |
|---|---|---|
| M1 | `ci.yml` `e2e-public`: voltar o `if:` do upload para `failure()` | AC3 (condição por igualdade; "não cobre flaky") |
| M2 | `e2e-public`: remover `id: public` (ou `id: summary`) | AC3 (ids) |
| M3 | `e2e-public`: condição com `\|\|` no lugar de `&&` após `!cancelled()` (artefato em todo run verde) | AC3 (igualdade) |
| M4 | `e2e-public`: `&& false &&` na condição, ou o ramo `failed_attempts` num comentário de fim de linha | AC3 (igualdade) |
| M5 | `e2e-public`: sem `run_attempt` no `name` (se D4 = B) ou nome diferente do decidido | AC3 (nome) |
| M6 | os dois jobs: tirar a linha `!web/test-results/**/trace.zip` do `path` (se D2 = A) | AC3 (`path` por igualdade) |
| M7 | `e2e-public`: `retention-days` diferente de 7, ou sem `if-no-files-found: ignore` | AC3 |
| M8 | `e2e-public`: segundo upload (qualquer nome) colado ao job (QA-f da REL-FIX-006) | AC3 ("exatamente um") |
| M9 | `e2e-public`: `path` com `web/test-results-x` no lugar de `web/test-results` | AC3 (igualdade) |
| M10 | `e2e-cross-browser`: remover o passo de upload, ou o `id: smoke` | AC3 (smoke, herdado da REL-FIX-006) |
| M11 | job `"e2e-extra":` (id entre aspas) com `container:` logo depois de `e2e-cross-browser` (B3 da LOW-FIX-001) | AC4 |
| M12 | o mesmo job entre aspas logo depois de `quality` (B3b) | AC4 |

**Controles (devem passar):** C1 os 29 demais testes do arquivo, sem alteração, antes e depois (contagem registrada no AC5); C2 o CI do PR sem artefato `playwright-*` (AC7); C3 `npm test` completo com a árvore final. Cada mutação registra id, teste que a matou e a primeira linha da mensagem.

## Tarefas

- [ ] **T1 (@dev).** AC3 e AC4: testes escritos e vistos **falhar** contra o `ci.yml` de hoje (saída em "Medições"); sem comitar teste vermelho: sai junto com o T2.
- [ ] **T2 (@devops).** AC1 e AC2: editar o `ci.yml` até o guardrail passar; conferir o diff contra "Compatibilidade". AC5 (@dev) com a árvore inteira.
- [ ] **T3 (@devops).** AC6 e AC8: `<sab>` (um push com a implementação), **um** dispatch, registro, download e conferência do artefato, `git revert`, push. **Só depois** do T2 verde; antes de abrir o PR.
- [ ] **T4 (@devops).** Abrir o PR; AC7 é o CI dele; AC9.
- [ ] **T5 (@qa).** Mutações M1 a M12 e controles, AC8 e AC9, gate.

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

- `docs/plano-conclusao-2026-12.md`, linha B-25: acrescentar "Story `REL-FIX-007`. Inclui o TEST-LF1-01 (id de job entre aspas) da LOW-FIX-001. Nome do artefato: `playwright-report-public-<tentativa>` (D4 = B, se aprovada)" e, em "Pronto quando", "…; a sabotagem fica só em commit revertido antes do PR (árvore final igual à base)".
- `docs/STATUS.md`: nenhuma linha até a story sair de Draft.

## Testing

- Unidade: `npm test` na raiz; para iterar, o comando por arquivo do AC5. Mutações M1 a M12 por substituição exata, uma por vez, desfeitas com `git checkout --`.
- Execução real: AC6 (positiva) e AC7 (negativa), com ids de run, `<base>`, `<sab>`, `<rev>`, tamanhos e conferência de segredo em "Medições".

## File List

| Arquivo | Ação |
|---|---|
| `.github/workflows/ci.yml` | Modificado: `e2e-public` (dois `id:` e o upload unificado no lugar de `failure()`), `e2e-cross-browser` (uma linha no `path`, se D2 = A) |
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Modificado: guardrail generalizado para os dois jobs (AC3), teste de id de job entre aspas e comentário (vi) (AC4) |
| `docs/stories/REL-FIX-007.rastro-do-playwright-no-e2e-public-quando-ha-flaky.md` | Criado (este arquivo) |

## Medições

(a preencher: saída vermelha do guardrail antes do `ci.yml`; contagem de testes do arquivo antes e depois; `<base>`, `<sab>`, `<rev>`; run do AC6 com `size_in_bytes` e soma de `data/*.zip`; run do AC7; conferência do AC8; mutações e controles.)

## Dev Agent Record

(a preencher pelo @dev e pelo @devops.)

## QA Results

(a preencher pelo @qa.)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do item B-25 do plano, com PERF-RF6-02 (gate da REL-FIX-006) e TEST-LF1-01 (gate da LOW-FIX-001). Decisões D1 a D8 para o @po. Status: Draft | @sm (River) |
