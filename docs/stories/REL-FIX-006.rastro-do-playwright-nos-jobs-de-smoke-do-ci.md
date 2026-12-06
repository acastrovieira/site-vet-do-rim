# REL-FIX-006 — Rastro do Playwright nos jobs "E2E Smoke" do CI: guardar o trace da tentativa que falhou (inclusive `flaky`) e listar arquivo:linha e a primeira linha do erro no resumo do job

**Status:** Draft
**Tipo:** observabilidade de CI (SDC) · **Data:** 2026-12-06
**Origem:** item **B-24** de `docs/plano-conclusao-2026-12.md:84` ("Rastro do Playwright nos jobs 'E2E Smoke' do CI … Guardar, quando houver teste `flaky` ou falho, o relatório HTML e o rastro da tentativa que falhou como artefato de retenção curta … e mostrar no resumo do job o arquivo:linha e a primeira linha do erro de cada tentativa falha"; `@devops`, `@qa`; 0,25 d). Contexto lido: B-22 (`:82`, segundo sintoma não explicado do Firefox), B-23 (`:83`) e B-14 (`:74`; story `REL-FIX-004`, pronta e ainda não mesclada, lida só como texto). Convenção de ID `{área}-FIX-{nº}`: a série `REL-FIX` tem 001, 002 e 003 em `docs/stories/`; **004 e 005 estão reservados** a stories ainda fora do repositório (B-14 e B-22); esta usa **006** (conferido: `ls docs/stories | grep REL-FIX`, 2026-12-06).
**Executor:** @devops (`.github/workflows/ci.yml` e a execução do `workflow_dispatch`) · @dev (`web/scripts/e2e-report-summary.mjs` e os testes de unidade, ver D6) · **Gate:** @qa · **Estimativa:** 0,25 d é a do plano; **realista 0,5 d** (script + testes de unidade + guardrail + mutações + um ciclo de `workflow_dispatch` de cerca de 10 min por rodada). Se passar de 1 d, parar e reportar ao @po.
**Escopo:** `.github/workflows/ci.yml` (job `e2e-cross-browser`; e `e2e-public` se D4 = A), `web/scripts/e2e-report-summary.mjs`, `web/tests/unit/e2e-groups.test.ts`, `web/tests/unit/guardrails/ci-workflows.test.ts`. **Nenhuma linha de `web/src/`, banco, API, migration ou produção.** `web/playwright.config.ts` **não muda** (ver "Conferido por execução local").
**Dependências:** nenhuma de código. Convive com a `REL-FIX-004` (B-14), ainda não mesclada: ver "Compatibilidade com a REL-FIX-004" e os Riscos. De preferência esta story é mesclada **antes** do PR da B-22 (`REL-FIX-005`), sem ser dependência dela: se o Firefox repetir o timeout durante o PR da B-22, o rastro já estará sendo guardado.

## Problema

Quando um teste do job "E2E Smoke (…)" falha numa tentativa, o Playwright grava o rastro dela no disco do runner (trace, captura de tela, `error-context.md`), mas o job **não tem nenhum passo de upload**, então tudo some quando o contêiner termina. Nos dois casos que motivaram o item, o log lista os anexos (`test-results/.../trace.zip`, `test-failed-N.png`, `error-context.md`) e eles foram perdidos.

Casos (do plano, `:82` e `:84`; os logs completos **não** foram relidos nesta redação, **não conferido** por este @sm): runs `47594647590` e `47595504201` (dois `workflow_dispatch`, 2026-12-06), job "E2E Smoke (firefox-smoke)", teste `free lab prevents silent loss when two tabs save the same revision` (`web/tests/e2e/cross-browser-smoke.spec.ts:49`): primeira tentativa com `Test timeout of 60000ms exceeded` (`:50`, `test.setTimeout(60_000)`), sem linha de asserção nem ação pendente no log; passou na repetição. Número de capturas de tela diferente nos dois (1 aba aberta, depois 3): o teste parou em pontos diferentes. Causa desconhecida e sem Firefox local; sem rastro, a única forma de investigar é esperar o próximo flaky e não ter o que olhar.

Dois buracos independentes:

1. **Nada é guardado.** O job `e2e-cross-browser` (`ci.yml:372-446`) não tem `upload-artifact`. Os únicos uploads do arquivo são `coverage` (`:88`), `web-build` (`:146`), `database-types` (`:234`) e `playwright-report-public` (`:365`, só do job "E2E Public").
2. **Mesmo com upload, `if: failure()` não cobre `flaky`.** Um teste que falha na 1ª tentativa e passa na repetição deixa o job **verde** (`retries: 2` em CI, `playwright.config.ts:41`); `failure()` é falso. É exatamente o caso motivador. Hoje o resumo do job (`e2e-report-summary.mjs`) até mostra a contagem de "Instáveis" (`:44-46`), mas não diz **qual** teste nem **por quê**.

## Valor

O job de smoke é check obrigatório da `main` nos três navegadores. Um flaky sem rastro custa um re-run e uma suposição; com rastro, a tentativa que falhou pode ser aberta no visualizador do Playwright (linha do tempo, rede, DOM, console) e a causa deixa de depender de reproduzir localmente (só há Chromium; Firefox e WebKit só rodam no CI).

## O que já existe (conferido no código, 2026-12-06)

| Fato | Onde |
|---|---|
| Job `e2e-cross-browser`: nome `E2E Smoke (${{ matrix.project }})`, `needs: build`, `timeout-minutes: 20`, contêiner da imagem oficial do Playwright com `options: --user 1001`, `fail-fast: false`, matriz `include` com `chromium-tablet-smoke`, `firefox-smoke`, `webkit-smoke`; `defaults.run`: `working-directory: web` e `shell: bash` | `.github/workflows/ci.yml:372-376`, `:381-382`, `:390-399`, `:406-410` |
| Placeholders públicos no `env` do job (`NEXT_PUBLIC_SUPABASE_URL: https://example.supabase.co` e uma anon key de mentira com a palavra `placeholder`); sem `secrets.` no job | `ci.yml:400-404` |
| Passo de testes: `PLAYWRIGHT_JSON_REPORT="${RUNNER_TEMP:?}/e2e-smoke.json" node scripts/run-e2e-group.mjs cross-browser --project="$PLAYWRIGHT_PROJECT" --workers=1`, com `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` | `ci.yml:436-440` |
| Passo do resumo, `if: ${{ !cancelled() }}`: `node scripts/e2e-report-summary.mjs "$RUNNER_TEMP/e2e-smoke.json" --title "E2E Smoke ($PLAYWRIGHT_PROJECT)"` | `ci.yml:442-446` |
| **Nenhum `upload-artifact` no job** (conferido por leitura de `:372-446` e por `grep -n upload-artifact`: só `:88`, `:146`, `:234`, `:365`) | `ci.yml` |
| Padrão a reaproveitar, job "E2E Public": passo `Upload Playwright report`, `if: failure()`, `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2`, `name: playwright-report-public`, `path: web/playwright-report`, `if-no-files-found: ignore`, `retention-days: 7` | `ci.yml:363-370` (o mesmo SHA em `:88`, `:146`, `:234`) |
| Retenção dos outros uploads: 14 dias (coverage), 3 (build), 7 (tipos, relatório público) | `ci.yml:95`, `:151`, `:239`, `:370` |
| Concorrência: `group: ${{ github.workflow }}-${{ github.ref }}`, `cancel-in-progress: true` (um push ou outro dispatch no mesmo ref **cancela** o run em andamento) | `ci.yml:21-23` |
| Disparo manual existe: `workflow_dispatch: {}` (sem `inputs`) | `ci.yml:16` |
| `playwright.config.ts`: `timeout: 30_000`, `expect.timeout: 10_000`, `retries: process.env.CI ? 2 : 0`, `reporter` = `github` + `html` (`open: 'never'`) em CI, mais `json` quando há `PLAYWRIGHT_JSON_REPORT`, `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'off'`; **sem `outputDir`** (padrão: `web/test-results`); o HTML sai em `web/playwright-report` | `web/playwright.config.ts:38-50`, `:42-45`, `:30-34` |
| `web/test-results` e `web/playwright-report` já são ignorados pelo git | `web/.gitignore:15-16` |
| `run-e2e-group.mjs` repassa `process.env` ao Playwright (é por isso que `PLAYWRIGHT_JSON_REPORT` chega ao config), roda com `cwd: WEB_ROOT` (`web/`) e **recusa spec fora de grupo** (`compareGroupsWithDisk`), então sabotar com um spec novo exigiria mexer também em `tests/e2e-groups.json` | `web/scripts/run-e2e-group.mjs:24-27`, `:52` |
| `e2e-report-summary.mjs`: lê o JSON, `stats.expected/unexpected/flaky/skipped` numa tabela (`:41-47`), lista só **testes pulados** (`walk`, `:29-38`); o cabeçalho diz "nada de dado de execução" (`:4-5`); `emit()` escreve no terminal e em `$GITHUB_STEP_SUMMARY` (`:15-18`); relatório ausente → mensagem e `exit 0` (`:20-23`). **Não lê `results`, `error` nem `retry`** | `web/scripts/e2e-report-summary.mjs` |
| Teste de unidade do resumo: um JSON sintético sem `results`, confere a tabela `\| 78 \| 0 \| 1 \| 4 \|`, a linha do teste pulado, que o teste ok não aparece, e a mensagem de relatório ausente | `web/tests/unit/e2e-groups.test.ts:125-166` |
| Guardrails de unidade sobre o `ci.yml`: ver a seção própria abaixo | `web/tests/unit/guardrails/ci-workflows.test.ts` |
| Teste do motivo, `:49`, `test.setTimeout(60_000)` em `:50`; o teste mais curto do spec é `core routes render without horizontal overflow` (`:21`) | `web/tests/e2e/cross-browser-smoke.spec.ts` |

## Conferido por execução local (@sm, 2026-12-06, Playwright 1.61.1 do `web/node_modules`, Chromium via `channel: 'chrome'`, config e specs **descartáveis fora do repositório**, mesma `trace`/`screenshot`/`retries: 2`/reporters `html` + `json` do config real; **não** foi o `ci.yml` nem Firefox/WebKit)

| Cenário | O que ficou em `test-results/` | JSON (`PLAYWRIGHT_JSON_REPORT`) |
|---|---|---|
| Teste falha só na tentativa 0 e passa na 1 (`flaky`) | **um** diretório, o da tentativa que **falhou** (`<nome-do-teste>/`: `trace.zip`, `error-context.md`, `test-failed-1.png`); o da repetição que passou **não** existe. `.last-run.json` também | `stats.flaky = 1`; `tests[0].status = "flaky"`; `results[0]` = `failed` com `retry: 0`, `error.message` e `error.location {file,line,column}`; `results[1]` = `passed` |
| Teste verde | **só** `test-results/.last-run.json` (arquivo oculto) | sem `error` |
| Estouro de tempo só na tentativa 0 | `trace.zip`, `error-context.md`, `test-failed-1.png` da tentativa 0 | `results[0].status = "timedOut"`, `error.message` = `Test timeout of 3000ms exceeded.` e **`error.location` ausente** (`undefined`) |
| Falha nas 3 tentativas | três diretórios, `…`, `…-retry1`, `…-retry2`, cada um com `trace.zip` e `error-context.md` | `status: "unexpected"` |

Conclusões que a story usa (e que o @dev **refaz** no AC2, porque foram medidas em sonda e não no CI):

- **`trace: 'retain-on-failure'` já guarda o rastro da tentativa que falhou quando a repetição passa.** Por isso `playwright.config.ts` não muda (o plano só autorizava mudar se a prova mostrasse o contrário).
- Num run **verde**, `web/test-results` tem apenas um arquivo oculto, que o `actions/upload-artifact` v4 **não** envia por padrão (`include-hidden-files` é falso: **não conferido nesta redação**, vem da documentação da action; o AC5 prova no CI). Já `web/playwright-report` **existe em todo run** (520 KB num teste verde; 2,0 MB com 1 flaky, quase tudo é o visualizador de traces embutido). **Logo, enviar `playwright-report` sem condição criaria artefato em todo run verde**, o que o plano proíbe ("num run sem `flaky` nem falha, nenhum artefato novo é criado").
- `error.message` do JSON traz **códigos de cor ANSI** (`\u001b[31m…`) e várias linhas; o resumo precisa tirar os códigos e usar só a primeira linha.
- **`error.location` não existe em estouro de tempo** (justamente o caso motivador): o arquivo:linha precisa de um segundo caminho (`spec.file` e `spec.line`, que apontam a linha do `test(...)`; para o caso motivador seria `cross-browser-smoke.spec.ts:49`).

## Decisões de desenho (propostas pelo @sm; o @po confirma na validação, ver "Decisões para o @po")

- **O que subir:** o rastro (`web/test-results`: `trace.zip`, `error-context.md`, capturas) **e** o relatório HTML (`web/playwright-report`), num artefato por projeto da matriz. O HTML já embute os traces (`playwright-report/data/*.zip`), então os dois se repetem em parte; mantidos porque o plano pede os dois e o custo é de poucos MB (D2).
- **Quando subir (D1):** o passo de resumo passa a escrever a saída `failed_attempts=true|false` em `$GITHUB_OUTPUT` (`true` se alguma tentativa terminou em `failed`, `timedOut` ou `interrupted`, o que cobre `flaky` e falha); o upload roda com `if: ${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.smoke.outcome == 'failure') }}` e `if-no-files-found: ignore`. A segunda parte cobre o caso do Playwright cair sem gravar o JSON. Não usa `continue-on-error`.
- **Nome:** `playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}` (v4 não deixa dois uploads com o mesmo nome no mesmo run; a matriz e o re-run precisam de nomes distintos. Que o re-run de um job colide **sem** o `run_attempt` **não foi conferido**; o sufixo é barato e evita descobrir).
- **Retenção 7 dias** (igual aos outros uploads de diagnóstico, `ci.yml:239`, `:370`).
- **Resumo do job:** nova seção "Tentativas que falharam" no `e2e-report-summary.mjs`: uma linha por **tentativa** não aprovada (não por teste), com projeto, arquivo:linha, título do teste, nº da tentativa (`1/3`), resultado final do teste (`flaky` ou `falhou`) e a **primeira linha** do erro sem códigos ANSI, cortada em 200 caracteres e sem `|`, crase nem `<`. Arquivo:linha: `error.location` quando existe (relativo a `web/`), senão `spec.file:spec.line`. Sem a seção quando não há tentativa falha (a saída para run verde fica **idêntica** à de hoje).

## Compatibilidade com os guardrails de unidade (`web/tests/unit/guardrails/ci-workflows.test.ts`; lido inteiro, 352 linhas, 2026-12-06)

Os testes abaixo leem o `ci.yml` como texto e **continuam verdes** com a mudança, desde que o @devops respeite as restrições da coluna da direita. O @dev confere rodando o arquivo (comando no AC9) antes e depois.

| Teste (linha) | O que afirma | O que a mudança precisa respeitar |
|---|---|---|
| AC22 `:77-84` | todo `uses:` de todos os workflows fixado por SHA de 40 hex | o novo passo usa o **mesmo** `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2`; nenhuma ação nova |
| AC22 `:86-93` | `permissions:` no topo e nenhuma ocorrência de `:\s*write\b` nem `id-token` | não acrescentar `permissions` de escrita; **não escrever "write:" nem "id-token" nem em comentário** (a busca é sobre o texto inteiro) |
| AC22 `:95-103` | `secrets.` só em linha `NOME: ${{ secrets.NOME }}` | o job não usa segredo e continua sem usar |
| AC22 `:105-113` | sem `vetdorim.com.br`, ref concreto de Supabase, `pull_request_target` | não citar essas strings nem em comentário |
| AC12 `:49-54` | um único `npm run build`; `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` exatamente 2 vezes; `needs: build` exatamente 2 vezes | não duplicar o `env` nem o `needs` |
| AC16/AC20 `:56-75` | os nomes dos jobs (inclusive a matriz expandida por lista fixa) são os 9 checks do ruleset | **não renomear job, não mexer na matriz** |
| AC13 `:169-177` | o CI não lista spec à mão (`tests/e2e/x.spec.ts`) e chama `run-e2e-group.mjs public` e `cross-browser` | **nem a sabotagem da prova nem o `ci.yml` citam `tests/e2e/…spec.ts`**; a sabotagem fica dentro do spec existente |
| REL-001 `:181-194` | passo `run:` antes do checkout tem `working-directory: .` | não inserir passo `run:` antes do checkout |
| REL-FIX-002 (a)(b)(g)(b2)(b3) `:241-342` | imagem, tag, digest, lockfile | não tocar `container:` |
| REL-FIX-002 (c) `:262-267` | `options` exatamente `--user 1001` | idem; **atenção:** o upload roda dentro do contêiner e o `--user 1001` precisa conseguir ler `web/test-results` e `web/playwright-report` (criados pelo próprio Playwright, mesmo usuário; mesmo padrão do upload de `E2E Public`, que já funciona) |
| REL-FIX-002 (d) `:269-276` | nenhum `playwright … install` nos jobs em contêiner | não acrescentar passo de instalação (nem para abrir o trace) |
| REL-FIX-002 (e) `:278-290` | passo com `install --with-deps` tem `timeout-minutes` | não se aplica |
| REL-FIX-002 `$RUNNER_TEMP` `:299-315` | sem `${{ runner.temp }}` nos jobs em contêiner; **o `PLAYWRIGHT_JSON_REPORT="${RUNNER_TEMP:?}/<x>.json"` aparece exatamente 1 vez e o `e2e-report-summary.mjs "$RUNNER_TEMP/<x>.json"` lê o mesmo arquivo** (regex em `:310-311`) | manter essas duas formas **textualmente iguais**; argumentos novos entram **depois** do caminho do JSON; nada de `${{ runner.temp }}` |
| REL-FIX-002 shell `:346-352` | `defaults.run.shell: bash` e `working-directory: web` nos dois jobs em contêiner | o passo de upload não declara `shell`; o de resumo continua sob o `defaults` |

**Guardrail novo desta story (AC8):** um teste em `ci-workflows.test.ts` fixa o que o upload tem de ter no `e2e-cross-browser`, para que a próxima edição do YAML não o apague sem avisar. Detalhe no AC8.

### Compatibilidade com a REL-FIX-004 (B-14; texto em `/tmp/claude-0/s/414586641564/scratchpad/b14/REL-FIX-004.guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.md`, só leitura; ainda não mesclada, então vale como **contrato futuro**)

A REL-FIX-004 acrescenta guardrails em `ci-workflows.test.ts`; a mudança desta story **não pode contrariá-los**, qualquer que seja a ordem de merge:

| Guardrail da REL-FIX-004 | Consequência para esta story |
|---|---|
| G1: nenhum `continue-on-error`, **busca não ancorada**, com ou sem aspas, em qualquer posição da linha, em todos os workflows (só linhas inteiras de comentário são ignoradas) | **Zero ocorrência da string `continue-on-error` em `ci.yml`, inclusive em comentário de fim de linha, em `run:` e em mensagem.** O desenho usa `steps.smoke.outcome == 'failure'` e `!cancelled()` justamente para não precisar dela. AC10 confere por `grep` |
| G2: `persist-credentials: false` em todo `actions/checkout` | não mexer nos checkouts |
| G3: `node-version` de três números igual ao piso de `engines` | não mexer nos `setup-node` |
| G4: a matriz é lida do `include` real e comparada com `REQUIRED_CHECKS`; sem `exclude:`; matriz não reconhecida **falha** | **não reescrever a matriz** (forma `- project: x` + `browser: y` continua); o nome do artefato usa `matrix.project`, que já existe |
| G5: `shell` de passo nos jobs em contêiner só pode ser `bash` | os passos novos **não declaram `shell:`** (valem os `defaults`) |

O comentário que a REL-FIX-004 escreve sobre o `split(/\n {6}- /)` de passos (6 espaços para `- `, 8 para as chaves) também vale aqui: o passo novo segue o mesmo recuo do restante do job.

## Critérios de aceite

> ACs numerados e verificáveis por comando ou leitura objetiva. "Run" = execução do `ci.yml` no GitHub; "branch" = `claude/modest-dijkstra-56jew1` ou a que o @devops usar (só existe uma onde o agente pode dar push; ver D3).

- [ ] **AC1 (resumo).** `web/scripts/e2e-report-summary.mjs`, dado um JSON com tentativa não aprovada (`failed`, `timedOut` ou `interrupted`) em `suites[].specs[].tests[].results[]`, acrescenta ao resumo a seção **"Tentativas que falharam"** com uma linha por tentativa: projeto (`test.projectName`), `arquivo:linha`, título do teste, `tentativa N/M` (`M` = `results.length`), resultado final do teste (`flaky`, `falhou`) e a **primeira linha** não vazia de `error.message`. Regras: (i) tira códigos ANSI (`/\u001b\[[0-9;]*m/g`) antes de tudo; (ii) corta em 200 caracteres com reticências; (iii) escapa `|`, crase e `<` (nada que vire HTML ou coluna de tabela no resumo); (iv) arquivo:linha vem de `error.location` (caminho relativo a `web/`; se vier absoluto fora dele, só o nome do arquivo) e, **na falta dele** (estouro de tempo), de `spec.file` + `spec.line`; (v) sem tentativa falha, a saída é **byte a byte a de hoje** (a tabela de 4 colunas e, se houver, a lista de pulados) e a seção não aparece; (vi) JSON sem `results` (como o do teste de `e2e-groups.test.ts:132-148`) não quebra. O cabeçalho do script (`:1-7`) é atualizado para dizer que agora há **uma linha de erro** de execução (só a primeira, sem ANSI, cortada), e por quê.
- [ ] **AC2 (saída `failed_attempts` e prova local).** Com `GITHUB_OUTPUT` definido, o script acrescenta `failed_attempts=true` quando há ao menos uma tentativa não aprovada (inclui `flaky`) e `failed_attempts=false` quando não há; **sem** `GITHUB_OUTPUT` não escreve nada e não falha; relatório ausente (`:20-23`) **não** escreve a saída (a condição do upload cai no `steps.smoke.outcome`). O @dev **refaz localmente** a tabela de "Conferido por execução local" (flaky, verde, estouro de tempo, 3 falhas) com um config e specs descartáveis **fora** do repositório (ou apagados antes do commit), registra em "Medições" os caminhos que ficaram em `test-results/` e confirma ou **refuta** cada linha. Se `retain-on-failure` **não** guardar o rastro da tentativa que falhou, parar e levar ao @po antes de tocar `playwright.config.ts` (o plano só autoriza essa mudança nesse caso).
- [ ] **AC3 (testes de unidade do script, em `web/tests/unit/e2e-groups.test.ts`).** Cobrem, com JSON sintético e `GITHUB_STEP_SUMMARY`/`GITHUB_OUTPUT` em diretório temporário: (a) flaky com `error.location`: linha com arquivo:linha da localização, `tentativa 1/2`, resultado `flaky`, e **a segunda tentativa (aprovada) não listada**; (b) estouro de tempo sem `error.location`: cai em `spec.file:spec.line`; (c) mensagem com ANSI e várias linhas: só a primeira, limpa; (d) mensagem comprida e com `|`, crase e `<`: cortada e escapada; (e) falha nas 3 tentativas: 3 linhas, resultado `falhou`; (f) run verde: sem a seção e `failed_attempts=false`; (g) o teste existente de `:125-166` continua passando **sem alteração** (prova do item (vi) do AC1).
- [ ] **AC4 (upload no `e2e-cross-browser`).** `ci.yml`: o passo de testes ganha `id: smoke` e o de resumo ganha `id: summary` (nenhuma outra mudança neles; o `run:` de cada um permanece **textualmente igual**, com a regra do teste `:299-315`); depois do resumo, passo `Upload Playwright rastro (smoke)` com `if: ${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.smoke.outcome == 'failure') }}`, o mesmo `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2`, `name: playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}`, `path` com **exatamente** `web/test-results` e `web/playwright-report` (D2 = A), `if-no-files-found: ignore`, `retention-days: 7`. Sem `continue-on-error`, sem `shell:`, sem `include-hidden-files`, sem `permissions` novo. Verificação: leitura do diff do `ci.yml` (só adições no bloco `e2e-cross-browser`, mais os dois `id:`).
- [ ] **AC5 (prova por execução real, positiva: flaky).** Seguindo a D3 aprovada pelo @po, o @devops dispara o `ci.yml` por `workflow_dispatch` na branch **com uma sabotagem que só falha na 1ª tentativa de um teste do smoke** (modelo: no teste `core routes render without horizontal overflow`, `cross-browser-smoke.spec.ts:21`, uma linha que lança `Error('sabotagem REL-FIX-006: só na 1ª tentativa')` quando `test.info().retry === 0`; **dentro do spec existente**, para não violar o AC13 `:169-177` nem o manifesto `tests/e2e-groups.json`). O run registrado em "Medições" (id e link) mostra, para os **três** jobs `E2E Smoke (…)`: (a) job **verde** com a tabela "Instáveis = 1" no resumo; (b) a seção "Tentativas que falharam" com o arquivo:linha e a primeira linha do erro sabotado; (c) um artefato `playwright-smoke-<projeto>-1`, com 7 dias de retenção; (d) o `trace.zip` dentro dele **abre** no visualizador (`npx playwright show-trace`, Chromium local) e mostra a tentativa 0 com o erro; (e) o tamanho de cada artefato anotado. O @dev ou @qa confere que o run **não foi cancelado** por outro push/dispatch (`ci.yml:21-23`).
- [ ] **AC6 (prova por execução real, negativa: verde).** Um run `workflow_dispatch` **sem** sabotagem (ou o run do próprio PR) mostra os três jobs verdes, **sem** a seção "Tentativas que falharam" e **sem nenhum** artefato `playwright-smoke-*` (`gh api repos/{o}/{r}/actions/runs/<id>/artifacts --jq '.artifacts[].name'` não lista nenhum com esse prefixo). Isso prova que a condição do AC4 (`failed_attempts=false`) e o `include-hidden-files` padrão evitam o artefato em run verde.
- [ ] **AC7 (prova por execução real, falha de verdade; só se D5 = A).** Segundo `workflow_dispatch` com a sabotagem que falha em **todas** as tentativas do mesmo teste: o job do projeto fica **vermelho**, o resumo lista 3 tentativas e o artefato existe com 3 diretórios de teste. Os dois outros projetos podem ficar vermelhos também (a sabotagem vale para os três).
- [ ] **AC8 (guardrail).** Em `web/tests/unit/guardrails/ci-workflows.test.ts` há um teste novo, no estilo do arquivo (texto + regex, só `node:*`, mensagem que diz onde e como consertar), que afirma sobre `jobBlock('e2e-cross-browser')`: existe passo `actions/upload-artifact@<SHA de 40>`; seu `name:` contém `matrix.project` (nome distinto por perna da matriz); `retention-days: 7`; `if-no-files-found: ignore`; `path` contém `web/test-results`; e o `if:` do passo **não** é só `failure()` nem `always()` e referencia `failed_attempts`. Prova: as mutações M5 a M8 morrem nele (ver abaixo). **Não** repete o que o AC22 (`:77-84`) já cobre (SHA).
- [ ] **AC9 (gate de saída).** `npm run lint`, `npm run typecheck` e `npm test` **verdes na raiz**, e o arquivo `ci-workflows.test.ts` rodado sozinho antes e depois da mudança (comando de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`, o mesmo de `web/scripts/run-unit-tests.mjs`) com a contagem de testes registrada no Dev Agent Record (hoje 23, conforme a story da REL-FIX-004).
- [ ] **AC10 (restrições herdadas).** Verificação por comando no diff final do PR: `grep -rn "continue-on-error" .github/workflows/` **vazio**; `git diff origin/main...HEAD -- web/playwright.config.ts web/tests/e2e web/tests/e2e-groups.json web/src supabase` **vazio** (a sabotagem não pode estar na árvore final); `git diff origin/main...HEAD -- .github` toca só `.github/workflows/ci.yml`; nenhum `secrets.` novo; nenhum `shell:` novo.
- [ ] **AC11 (sem dado pessoal, sem segredo no artefato).** O @devops/@qa baixa **um** artefato do AC5 e registra o resultado da conferência (sem colar o conteúdo): (a) `unzip -p <trace.zip> '*.network' | grep -ciE 'authorization|cookie|set-cookie|apikey|bearer'` e `grep` do mesmo no HTML/`error-context.md`; (b) que o único valor parecido com credencial é o placeholder público `eyJ…placeholder` do `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`ci.yml:404`), que já vai no bundle público do build; (c) que as telas e o DOM do rastro vêm só das rotas públicas e de dados sintéticos digitados pelo próprio teste (`cross-browser-smoke.spec.ts`); (d) que o resumo do job mostra só a primeira linha do erro (não imprime `Locator`, `Expected`, `Received` nem texto de página). Qualquer achado: parar, remover o artefato (`gh api -X DELETE …/artifacts/<id>`) e levar ao @po antes do PR. Invariante 7 do `.claude/CLAUDE.md`.
- [ ] **AC12 (sabotagem fora da árvore final).** Depois da prova, a sabotagem é desfeita **por commit de reversão** (D3 = A) **antes** de abrir o PR; o AC10 confere a árvore. O PR **não** carrega mensagem de commit que sugira que a sabotagem é permanente.

## Definição de pronto

AC1 a AC12 marcados (AC7 só se D5 = A), mutações M1 a M8 mortas e os controles C1 a C3 verdes, tudo desfeito e registrado em "Medições"; `lint`, `typecheck`, `npm test` verdes na raiz; CI do PR com os 9 checks obrigatórios verdes e **nenhum** artefato `playwright-smoke-*` no run do PR (a não ser que haja flaky real, caso em que o artefato é a prova); File List, Dev Agent Record e Change Log preenchidos. A **causa** do timeout do Firefox (B-22) **não** é critério desta story: ela só entrega o instrumento.

## Decisões para o @po

> Cada uma com prós, contras e a recomendação do @sm. O @po responde na validação; o que ele não responder fica como recomendado.

### D1. Condição do upload (o job termina verde num flaky)

- **A (recomendada). O script de resumo escreve `failed_attempts` e o upload usa `!cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.smoke.outcome == 'failure')`.** Prós: cobre flaky (job verde), falha e queda do Playwright sem JSON; depende do que o Playwright **reportou**, não de ele apagar ou não os diretórios dos testes que passaram; permite enviar também o HTML (que sempre existe) sem criar artefato em run verde. Contras: acopla o YAML ao script (uma saída com nome fixo); mais uma peça a testar (AC2, AC3).
- **B. `if: ${{ !cancelled() }}` + `if-no-files-found: ignore` e subir só `web/test-results`.** Prós: nenhuma mudança de script; um passo. Contras: só funciona porque hoje `test-results` fica vazio (oculto) em run verde (conferido localmente, não no CI); se alguém ligar `trace: 'on'` ou `video` no config, **todo** run verde passa a gerar artefato, sem teste que avise; não leva o HTML (nem pode sem criar artefato em run verde).
- **C. `if: failure()` como no E2E Public.** **Rejeitada:** não cobre `flaky`, que é o caso que motivou o item.
- Nota para qualquer opção: `!cancelled()` não cobre o job cancelado (cancelamento pela concorrência, `ci.yml:21-23`, ou estouro de `timeout-minutes: 20`). Nesses casos não há rastro. O estouro de 60 s de um teste **não** cancela o job; só uma travada de 20 min cancelaria. `always()` cobriria também isso, mas roda em cancelamento por push novo e subiria artefato inútil; **não recomendado**.

### D2. O que subir

- **A (recomendada). `web/test-results` + `web/playwright-report` no mesmo artefato.** Prós: é o que o plano pede (HTML e rastro); o HTML dá a visão por teste com as tentativas agrupadas, o `test-results` dá o `trace.zip` solto para `show-trace`. Contras: parte repetida (os traces estão nos dois); tamanho (HTML de 0,5 a 2 MB só do visualizador, medido localmente, mais o rastro). Com 7 dias de retenção e só em run com falha, o custo é desprezível; **a medir** no AC5(e).
- **B. Só `web/test-results`.** Prós: menor; sem o visualizador embutido. Contras: sem a lista de testes com as tentativas; para ver o trace é preciso abrir o `.zip` à mão.
- **C. Só `web/playwright-report`.** Prós: um artefato autocontido (`npx playwright show-report`). Contras: não tem os arquivos soltos (`error-context.md` e a captura estão dentro do `data/`).
- Tamanho e retenção: 7 dias (`ci.yml:239`, `:370`); sem teto de tamanho (a action avisa se passar de 10 GB de quota do repositório; **não conferido**). Se o @po quiser um teto, o único mecanismo disponível sem ação nova é diminuir o que se sobe (opção B).

### D3. Como provar sem branch descartável (a única branch com push é `claude/modest-dijkstra-56jew1`; força-push não permitido; o repositório mescla por merge commit)

- **A (recomendada). Commit de sabotagem na branch, `workflow_dispatch`, commit de reversão antes de abrir o PR.** Passos: (1) commit do workflow e do script (a implementação); (2) commit `test(smoke): sabotagem temporária só na 1ª tentativa, NÃO MESCLAR [Story REL-FIX-006]` com a linha no spec (`:21`); (3) `git push` pelo @devops, **sem abrir PR**; (4) `gh api -X POST repos/<dono>/<repo>/actions/workflows/ci.yml/dispatches -f ref=<branch>`; **esperar o run terminar sem fazer push nem outro dispatch** (a concorrência cancela o run, `ci.yml:21-23`); (5) registrar o run e baixar o artefato; (6) `git revert` do commit de sabotagem (commit novo, histórico preservado) e push; (7) só então abrir o PR. Prós: usa exatamente o `ci.yml` e a imagem do CI (Firefox e WebKit reais), sem código novo permanente; a árvore final do PR não tem sabotagem (AC10 confere por diff); `main` recebe por merge commit, então o histórico da branch inteiro entra, **com os dois commits** (sabotagem e reversão), e fica auditável. Contras: o histórico guarda uma sabotagem (revertida) para sempre; se alguém abrir o PR **antes** da reversão, os checks obrigatórios rodam sobre uma árvore sabotada (o flaky passa, então não bloquearia, mas poluiria a prova); se o merge for trocado por squash, o histórico some (não é o caso, mas o plano de merge do dono é quem decide); um push durante o passo (4) cancela o run da prova. Mitigações: a mensagem do commit diz "NÃO MESCLAR"; AC10 e AC12 conferem a árvore; D5 com o segundo ciclo só se o @po quiser.
- **B. Spec de sabotagem permanente, ativado só por variável de ambiente ou por `inputs` do `workflow_dispatch`.** Prós: sem histórico sujo; repetível a qualquer momento (útil para revalidar o rastro quando o Playwright subir de versão). Contras: **código de sabotagem permanente num check obrigatório**; exige `inputs:` em `workflow_dispatch: {}` (`ci.yml:16`) ou variável de repositório; exige o spec entrar no grupo de `tests/e2e-groups.json` (senão `run-e2e-group.mjs:24-27` recusa), ou seja, vira teste que roda **pulado** em todo run (conflita com "nunca pular/desabilitar teste" e polui a contagem de pulados do resumo, `e2e-report-summary.mjs:29-38`); mais um guardrail para manter; superfície de ataque (quem tem permissão de dispatch muda o comportamento do CI). **Não recomendada.**
- **C. Só prova local (Chromium) de que `retain-on-failure` guarda o rastro e esperar um flaky real para ver o upload no CI.** Prós: zero histórico, zero código. Contras: o upload e a condição **nunca são exercitados** até o próximo flaky (que pode levar semanas); um erro de caminho, de nome ou de permissão (`--user 1001` no contêiner) só apareceria quando mais se precisa do rastro; o plano pede explicitamente a execução real. Serve de **complemento** (AC2 já faz essa parte), **não** de prova do item.
- **Recomendação do @sm: A**, com a prova local do AC2 como camada anterior. O ponto fraco da A (histórico com sabotagem) é a escolha mais barata e reversível entre as que exercitam o YAML real; a B troca um defeito de uma vez só por um permanente.

### D4. O job "E2E Public" entra?

Hoje o upload dele é `if: failure()` (`ci.yml:363-370`) e tem o mesmo buraco de `flaky`. O **resumo** (script compartilhado) passa a listar as tentativas falhas dele **de qualquer jeito**, porque o passo `ci.yml:359-361` chama o mesmo script.
- **A (recomendada, com ressalva). Mesmo tratamento do upload no `e2e-public`:** `id` nos dois passos, a mesma condição, nome `playwright-public-${{ github.run_attempt }}` (hoje `playwright-report-public`, sem sufixo), mesmos `path`. Prós: o job de 174 testes é o de maior chance estatística de flaky (a `REL-FIX-003` e a HOMOL-001 registram o CLIN-007 instável nele); 4 linhas de YAML; mesma prova (o AC6 cobre os dois jobs, o AC5 só o smoke). Contras: o plano delimita o item ao smoke; mexe em mais um check obrigatório; o rastro de um run de 174 testes é maior (a medir); renomear o artefato existente (`playwright-report-public`) muda algo que alguém pode estar usando (**não conferido**: nenhum doc nem runbook o cita, `grep` em `docs/runbooks` e `docs/STATUS.md` sem ocorrência).
- **B. Só o resumo e o smoke; `e2e-public` fica como está** (upload `failure()`), com item novo no plano para o upload dele. Prós: escopo igual ao do plano. Contras: o flaky do E2E Public continua sem rastro, só com a linha no resumo.
- **Recomendação do @sm: A**, no mesmo PR, **com o nome do artefato do public mantido** (`playwright-report-public`) para não renomear nada: o sufixo `run_attempt` só no smoke, onde a matriz força nome distinto.

### D5. Segunda prova (falha de verdade, AC7)

- **A.** Um segundo dispatch com a sabotagem em todas as tentativas, para ver o job vermelho, 3 tentativas no resumo e o artefato. Prós: exercita o ramo `steps.smoke.outcome == 'failure'` e a listagem de 3 tentativas no CI real. Contras: mais ~10 min e mais um commit de sabotagem/reversão no histórico (D3).
- **B (recomendada).** Dispensar: o AC3(e) cobre as 3 tentativas no resumo por unidade, e o ramo `failure()` **já** funciona no E2E Public (`ci.yml:363-370`), padrão que a story só copia. Contras: o ramo `steps.smoke.outcome == 'failure'` não passa por execução real nesta story. **Recomendação: B**, a menos que o @po queira o ramo provado; aí o AC7 entra e a sabotagem do segundo ciclo é o mesmo commit com uma segunda reversão.

### D6. Quem faz o quê

Proposta (a autoridade do `.claude/rules/agent-authority.md` prevalece): **@devops** edita `ci.yml`, empurra a branch, dispara o `workflow_dispatch`, baixa o artefato e registra o run (AC4, AC5, AC6, AC11-a); **@dev** escreve o script, o teste de unidade e o guardrail (AC1, AC2, AC3, AC8, AC9) e faz a sabotagem local do AC2; **@qa** reaplica as mutações (M1, M4, M5, M7 e os controles, como na `REL-FIX-002`), confere o AC10/AC11 e escreve o gate. O `git push` é exclusivo do @devops (inclui o commit de sabotagem do AC5 e o de reversão). Alternativa: um único agente (@devops) faz tudo para evitar troca de contexto em 0,25 d; **recomendação: manter a divisão**, porque o script e o guardrail são `web/` e o gate precisa de dois pares de olhos.

### D7. Estimativa

0,25 d no plano; **0,5 d realista** (D3 = A inclui pelo menos um ciclo de CI de cerca de 10 min, mais a espera de aprovação de push). Pedido ao @po: aceitar 0,5 d.

## Tarefas

- [ ] **T1 (@dev).** AC1, AC2 (parte do script e saída), AC3: script e testes de unidade em `e2e-groups.test.ts`; antes de codar, rodar a prova local do AC2 e registrar em "Medições".
- [ ] **T2 (@devops).** AC4 (e D4 = A, se o @po aprovar): editar `ci.yml`; conferir o diff contra a seção "Compatibilidade com os guardrails" e contra a REL-FIX-004.
- [ ] **T3 (@dev).** AC8, AC9: guardrail novo e gate de saída local.
- [ ] **T4 (@devops).** AC5, AC6, AC11, AC12 (e AC7 se D5 = A): sabotagem, dispatch, registro, conferência do artefato, reversão. **Ordem:** só depois de T1 a T3 verdes e **antes** do PR.
- [ ] **T5 (@qa).** Mutações e controles (abaixo), conferência do AC10 e do AC11, gate.

## Mutações e provas obrigatórias (aplicadas em cópia de trabalho, testadas e **desfeitas**, nunca commitadas)

| Id | Mutação | Deve morrer em |
|---|---|---|
| M1 | no script: não tirar os códigos ANSI | AC3(c) |
| M2 | no script: listar só o **resultado final** (tentativa aprovada) em vez das tentativas não aprovadas | AC3(a), AC3(e) |
| M3 | no script: usar só `error.location`, sem cair em `spec.file:spec.line` | AC3(b) |
| M4 | no script: escrever `failed_attempts=true` mesmo sem tentativa falha | AC3(f) |
| M5 | `ci.yml`: trocar o `if:` do upload por `failure()` | AC8 (e, no CI, o AC5: o flaky não gera artefato) |
| M6 | `ci.yml`: tirar `matrix.project` do `name:` do artefato | AC8 |
| M7 | `ci.yml`: tirar `if-no-files-found: ignore` ou `retention-days: 7` | AC8 |
| M8 | `ci.yml`: remover o passo de upload do `e2e-cross-browser` | AC8 |

**Controles (devem passar):** C1 o teste existente de `e2e-groups.test.ts:125-166` sem alteração; C2 run verde sem artefato (AC6); C3 `npm test` completo com a árvore final.

## Riscos

- **Conflito de mesclagem com a REL-FIX-004 (B-14).** As duas acrescentam testes em `ci-workflows.test.ts` e a REL-FIX-004 reescreve o trecho do AC16/AC20 (`:56-62`). Quem mesclar depois rebaseia; os testes são independentes. Se a REL-FIX-004 entrar antes, o @dev roda os guardrails dela contra o `ci.yml` desta story (AC9), o que prova a compatibilidade de fato.
- **Conflito com a REL-FIX-005 (B-22), que edita o `cross-browser-smoke.spec.ts`.** A sabotagem do AC5 toca o mesmo arquivo; como é revertida, o diff líquido é vazio, mas a **ordem de commits** na branch importa se as duas stories compartilharem a branch (só existe uma). Proposta: a prova desta story acontece **antes** de qualquer commit da REL-FIX-005 na branch, ou a branch da REL-FIX-005 parte do `main` depois do merge desta.
- **Dispatch cancelado por concorrência** (`ci.yml:21-23`): qualquer push ou outro dispatch no mesmo ref cancela o run da prova. Não empurrar nada durante o passo 4 da D3.
- **O que `error.message` pode trazer:** a primeira linha é do próprio texto do erro do Playwright ou do teste (por exemplo `Error: expect(locator).toBeVisible() failed`, ou um `throw` do teste). Nos testes do smoke não há dado pessoal, mas **um futuro teste que escreva dado de paciente na mensagem de erro vazaria para o resumo, que é visível a quem tem acesso de leitura ao repositório**. O corte em 200 caracteres limita, mas não elimina; o AC11(d) fixa a regra (só a primeira linha) e fica registrado aqui como regra para novos testes.
- **Comandos de workflow no stdout:** o script imprime o mesmo markdown no terminal (`emit`, `:15-18`); uma linha que começasse por `::` seria lida como comando do Actions. As linhas da seção começam por `- `, então não começam por `::`; manter assim (AC3(d) cobre mensagens com `::`).
- **Visualizador do trace no artefato não foi aberto no Firefox/WebKit** (só no Chromium local); o trace é do tipo `.zip` do Playwright, independente do navegador de quem abre. **Não conferido** com um trace de Firefox; o AC5(d) abre o do job do Firefox.
- **Nome do artefato em re-run:** ver "Decisões de desenho"; não conferido.
- **`failed_attempts` depende do formato do JSON do Playwright** (`results[].status`, `results[].error`). Verificado em 1.61.1; uma subida de versão pode mudar o formato, e o teste de unidade só cobre o formato sintético. O AC2 registra a versão; a próxima troca de versão do Playwright (os "três pontos" de `ci.yml:305-313`) deve rodar o AC5 de novo (**sugestão**, não obrigação desta story).

## Fora de escopo

- **A causa do timeout do Firefox** (B-22) e a correção do teste das duas abas (`REL-FIX-005`); o diálogo preso do B-23.
- Mudar `retries`, `timeout`, `trace` ou `reporter` em `web/playwright.config.ts` (só se o AC2 refutar `retain-on-failure`, e então com aprovação do @po).
- Jobs autenticados (`e2e-auth-local`, `e2e-auth-hosted`): rodam sem o Playwright em contêiner, usam usuários sintéticos num banco local ou de teste e **segredos**; rastro de lá pode conter dado de teste do banco e exige revisão própria.
- Guardar vídeo, ligar `trace: 'on'`, ou subir artefato em run verde.
- Teste de duração ou limiar de tempo; alerta ou integração externa (Slack, issue automática) para flaky.
- Os guardrails da REL-FIX-004 (B-14) e o Dependabot (B-13).
- `include-hidden-files` ou mudar a versão da `actions/upload-artifact`.

## Dev Notes (conferido por leitura, 2026-12-06)

- **Estrutura do JSON do Playwright 1.61.1** (confirmada na sonda local): `suites[].suites[]?.specs[]` com `title`, `file` (relativo ao `testDir`, ex.: `a.spec.ts`), `line`, `column`, `tests[]` com `projectName`, `status` (`expected`, `unexpected`, `flaky`, `skipped`) e `results[]` com `retry` (0, 1, 2), `status` (`passed`, `failed`, `timedOut`, `interrupted`, `skipped`), `error.message` (com ANSI, várias linhas), `error.location {file (absoluto), line, column}` (ausente em estouro de tempo), `attachments[]`. O `walk` atual (`e2e-report-summary.mjs:29-38`) já desce `suites` recursivamente; estender no mesmo laço.
- **Caminhos no contêiner:** o Playwright roda com `cwd` = `web/` (`run-e2e-group.mjs:52`), então `test-results` e `playwright-report` ficam em `web/` do workspace, que o `actions/upload-artifact` enxerga como `web/test-results` (o E2E Public já usa `web/playwright-report`, `ci.yml:368`). `error.location.file` vem absoluto do runner (no contêiner, dentro do workspace); relativize com o `process.cwd()` do script, que é `web/`.
- **`GITHUB_OUTPUT`:** `appendFileSync(process.env.GITHUB_OUTPUT, 'failed_attempts=true\n')`, só se a variável existir; mesmo padrão do `GITHUB_STEP_SUMMARY` (`:15-18`).
- **Nome do passo e do `id`:** o `id` não pode mudar o `name:` dos passos (os `name:` dos **jobs** é que são checks do ruleset; os dos passos não, mas manter).
- **Sabotagem (AC5), modelo** (não é código desta story, é instrução ao @devops): no `test('core routes render without horizontal overflow', …)` do spec, primeira linha do corpo: `if (test.info().retry === 0) throw new Error('sabotagem REL-FIX-006: só na 1ª tentativa')`. Falha em 0 e passa em 1, nos três projetos. Não usar `test.skip` nem `test.fixme` (regra do projeto).
- **Abrir o trace:** `npx playwright show-trace <trace.zip>` no Chromium local (o `channel: 'chrome'` de `playwright.config.ts:7` só vale fora do CI).
- **`gh`:** o listar artefatos de um run é `gh api repos/<dono>/<repo>/actions/runs/<id>/artifacts`; baixar é `gh run download <id> -n <nome>` (comandos de leitura/uso comum do `gh`; o `git push` e o `dispatch` ficam com o @devops).

## Testing

- Unidade: `npm test` na raiz (inclui `web/tests/unit/e2e-groups.test.ts` e `web/tests/unit/guardrails/ci-workflows.test.ts`); para iterar, o comando por arquivo do AC9.
- Execução real: AC5, AC6 (e AC7 se D5 = A), com link dos runs em "Medições".
- Mutações e controles: tabela acima, com um registro por mutação (id, teste que a matou, primeira linha da mensagem).

## File List

| Arquivo | Ação |
|---|---|
| `.github/workflows/ci.yml` | Modificado: `e2e-cross-browser` (dois `id:` e o passo de upload); `e2e-public` só se D4 = A |
| `web/scripts/e2e-report-summary.mjs` | Modificado: seção "Tentativas que falharam", saída `failed_attempts`, cabeçalho |
| `web/tests/unit/e2e-groups.test.ts` | Modificado: testes do AC3 |
| `web/tests/unit/guardrails/ci-workflows.test.ts` | Modificado: guardrail do AC8 |
| `docs/stories/REL-FIX-006.rastro-do-playwright-nos-jobs-de-smoke-do-ci.md` | Criado (este arquivo) |

## Medições

(a preencher pelo @dev, @devops e @qa: prova local do AC2; runs do AC5, AC6 e AC7 com links; tamanho de cada artefato; conferência do AC11; mutações e controles.)

## Registro do @sm

- Rascunho redigido pelo agente @sm (AIOX) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:74`, `:82`, `:83`, `:84`; `.github/workflows/ci.yml`; `web/playwright.config.ts`; `web/scripts/run-e2e-group.mjs`; `web/scripts/e2e-report-summary.mjs`; `web/tests/unit/e2e-groups.test.ts`; `web/tests/unit/guardrails/ci-workflows.test.ts`; `web/tests/e2e/cross-browser-smoke.spec.ts`; e do texto da `REL-FIX-004` (só leitura).
- `[AUTO-DECISION]` Condição do upload por saída do script (D1 = A) e não por `!cancelled()` com pasta vazia → não depende de o Playwright apagar diretórios e permite enviar o HTML sem criar artefato em run verde (reason: plano exige "nenhum artefato novo em run sem flaky nem falha").
- `[AUTO-DECISION]` Prova por commit de sabotagem + reversão (D3 = A) → única opção que exercita o `ci.yml` real sem código permanente e sem branch descartável (reason: restrição do ambiente).
- `[AUTO-DECISION]` `playwright.config.ts` não muda → sonda local mostrou que `retain-on-failure` mantém o diretório da tentativa que falhou (reason: o plano só autorizava mudar se a prova mostrasse o contrário; o AC2 manda refazer a conferência).
- `[AUTO-DECISION]` Sem a string `continue-on-error` em nenhum lugar do `ci.yml`, nem em comentário → o G1 da REL-FIX-004 busca sem âncora (reason: contrato futuro).
- Não conferido nesta redação: o log completo dos runs `47594647590` e `47595504201` (o plano os cita como relidos; não foram relidos aqui); se `actions/upload-artifact` v4.6.2 ignora arquivos ocultos por padrão em run no CI (vem da documentação da action; AC6 prova); colisão de nome em re-run; teto de tamanho/quota de artefatos; abertura de um trace gerado por Firefox/WebKit; comportamento do `--user 1001` na leitura de `web/test-results` no contêiner (o E2E Public já lê `web/playwright-report` assim, `ci.yml:363-370`, mas o diretório `test-results` não foi exercitado).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do item B-24 do plano. Sondagem local do comportamento de `retain-on-failure`, do JSON e do conteúdo de `test-results`. Decisões D1 a D7 para o @po. Status: Draft | @sm (River) |
