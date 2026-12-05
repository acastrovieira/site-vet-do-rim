# REL-FIX-002 — Instalação de navegador no CI com timeout por tentativa, retry e cache

**Status:** Draft
**Tipo:** correção de confiabilidade de CI (SDC) · **Data:** 2026-12-05
**Origem:** achado REL-004 (medium, owner @devops, `status: open (iteração 2)`) de `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:361-380`. No plano: tarefa B-04 de `docs/plano-conclusao-2026-12.md:64` ("REL-004: timeout, retry e cache na instalação de navegador do CI. Pronto quando: webkit-smoke estável"). Convenção de ID: `{área}-FIX-{nº}`, a mesma de `REL-FIX-001`.
**Executor:** @devops (workflow) · **Gate:** @qa · **Estimativa:** 0,5 d (a do plano).
**Escopo:** só CI e um script de apoio. Sem banco, sem API, sem código de `web/src`, sem produção.

## Problema

Quatro passos de `.github/workflows/ci.yml` instalam navegador do Playwright com o mesmo comando, `node node_modules/@playwright/test/cli.js install --with-deps <navegador>`, **sem `timeout-minutes` no passo, sem retry e sem cache** (conferido em 2026-12-05):

| Job (`name:`) | Passo | Linha | Navegador | `timeout-minutes` do job |
|---|---|---|---|---|
| `e2e-public` ("E2E Public") | Install Chromium runtime | `ci.yml:329-330` | chromium | 20 |
| `e2e-cross-browser` ("E2E Smoke (${{ matrix.project }})") | Install ${{ matrix.browser }} runtime | `ci.yml:398-401` | chromium, firefox, webkit (matriz) | 20 |
| `e2e-auth-local` ("E2E Authenticated (local)", dormente) | Install Chromium runtime | `ci.yml:474-476` | chromium | 40 |
| `e2e-auth-hosted` ("E2E Authenticated (hosted)", dormente) | Install Chromium runtime | `ci.yml:631-632` | chromium | 40 |

O repositório só usa cache do npm (`cache: 'npm'` no `actions/setup-node`); **não usa `actions/cache`** (verificado em 2026-12-05).

**Incidente de origem (REL-004).** Run `46905488168`, tentativa 1: o `apt` do WebKit (139 MB, 187 pacotes) ficou lento no espelho do runner e consumiu os 20 min do job, cancelando a run inteira. O log mostra pacotes de dezenas de KB levando segundos e intervalos de até ~2,5 min entre downloads; em ~20 min chegou a ~160 dos 187 pacotes e o job foi cancelado. Não foi travamento do Playwright nem do script: o download avançava, só que lento. Na tentativa 2, o mesmo comando levou 28 s (`ITER-004-testes-e-ci-de-verdade.yml:87-94`, texto da evidência do gate). Origem externa; o workflow não se defende.

**Tempos normais (verificados em 2026-12-05, execução única do CI do PR #41, passo "Install <navegador> runtime"):** webkit 29 s, chromium 28 s, firefox 30 s. São medidas de **uma execução**, não média nem percentil; servem só como ordem de grandeza ("cerca de 30 s") para justificar os limites abaixo.

## Valor

"E2E Smoke (webkit-smoke)" é check obrigatório da `main` (`web/tests/unit/guardrails/ci-workflows.test.ts:18-28`, `.github/rulesets/main.json`). Cada episódio de apt lento bloqueia o merge até alguém reexecutar o job, e o job perde 20 min antes de falhar. Falhar cedo, com mensagem clara, tentar de novo sozinho e não rebaixar o binário do navegador a cada execução reduz o bloqueio sem enfraquecer nenhum teste.

## Decisões de desenho (fixadas nesta story)

1. **Retry num script único, não copiado quatro vezes.** Um script `web/scripts/install-playwright-browser.mjs` (sem dependência nova, no padrão de `run-e2e-group.mjs`) executa o **mesmo comando de hoje** com: limite de tempo **por tentativa** (mata o processo travado e os filhos dele), número máximo de tentativas e espera crescente entre elas. A lógica de decisão (quantas tentativas, quanto esperar, o que é falha por tempo ou por código de saída, mensagem final) fica numa biblioteca `web/scripts/lib/playwright-install.mjs`, com executor, espera e log injetados, testada por unidade **sem rede**. Os quatro passos chamam o script; o YAML não carrega lógica de retry.
2. **Dois limites coerentes entre si.** Um `timeout-minutes` só no passo mataria todas as tentativas de uma vez; um limite só por tentativa não protege se o script em si travar. Por isso há os dois, e a soma tem de caber:

   | Parâmetro | Valor | Por quê |
   |---|---|---|
   | Tentativas | 3 | faixa 2-3 do gate; a 2ª tentativa do incidente passou em 28 s |
   | Limite por tentativa | 120 s | 4 vezes os ~30 s normais medidos (execução única), com folga para runner mais lento; o incidente (20 min para ~160 de 187 pacotes) não termina em 120 s e é cortado |
   | Espera antes da 2ª e da 3ª tentativa | 10 s e 20 s (base 10 s, dobra a cada tentativa) | backoff crescente curto |
   | Pior caso do script | 3 × 120 + 10 + 20 = **390 s (6 min 30 s)** | |
   | `timeout-minutes` do passo | **8** (480 s) | folga de 90 s sobre o pior caso (encerramento de processo entre tentativas); dentro da faixa 6-8 min do gate |
   | Folga no job | 20 − 8 = 12 min nos jobs de 20 min (E2E Public, E2E Smoke); 32 min nos de 40 | o @devops confere no log da run do PR que o restante do job cabe nessa folga (AC9) |

   Os números ficam em **constantes nomeadas num só lugar** (a biblioteca) e um teste de unidade confere a desigualdade `soma das tentativas e esperas < timeout do passo em ci.yml < timeout do job` lendo o `ci.yml` (AC5). O executor pode ajustar os valores se a medição do PR justificar, desde que a desigualdade continue valendo e a mudança seja registrada na story com o motivo.
3. **Cache do binário, com o limite dito com todas as letras.** `~/.cache/ms-playwright` (onde o Playwright guarda os navegadores no Linux) é restaurado e salvo por `actions/cache`. **O cache só evita baixar de novo o binário do navegador.** As dependências de sistema (pacotes `apt` do `--with-deps`) **não ficam nesse cache** e **continuam sendo instaladas em toda execução**: é justamente o apt que foi lento no incidente. O cache, portanto, **não elimina** o risco do REL-004; ele encurta o passo; quem protege do apt lento são o timeout por tentativa e o retry.
   - **O que roda em cada caso:** o comando é **o mesmo** nos dois casos, `install --with-deps <navegador>` pela via do script. Com cache presente, a CLI vê o binário já no diretório e não o baixa de novo; sem cache (primeira execução, chave nova, cache expirado), baixa. Não há ramificação no YAML por acerto ou falta de cache (menos comportamento inventado, uma única via testada).
   - **Não inventar comportamento da CLI.** Antes de escrever a story, o @sm leu a ajuda da CLI instalada (versão em `web/package-lock.json`, 1.61.1): `install` tem `--with-deps`, `--dry-run`, `--list`, `--force`, `--no-progress` e `install-deps` tem `--dry-run`. A ajuda **não diz** o que a CLI faz com binário já presente nem se o `--with-deps` reinstala o apt; isso o @devops **confirma no log do CI** (AC10), não por suposição.
4. **Chave do cache:** `playwright-${{ runner.os }}-${{ runner.arch }}-<versão de @playwright/test>-<navegador>`, **sem `restore-keys`** (um cache de outra versão de navegador não pode ser reaproveitado). A versão vem de um passo que roda **depois** do `npm ci` e lê `node_modules/@playwright/test/package.json` (não de memória nem de `hashFiles` do lockfile inteiro, que invalidaria o cache a cada dependência nova). Fica instalado hoje: `@playwright/test` **1.61.1** (`web/package-lock.json:1776-1777`).
5. **Ação de cache fixada por SHA.** `actions/cache` tag `v4.3.0`, SHA `0057852bfaa89a56745cba8c7296529d2fc39830` (obtido em 2026-12-05 com `git ls-remote --tags https://github.com/actions/cache`). **O @devops reconfere o SHA pelo mesmo comando antes de usar, nunca de memória**, e registra a saída. O comentário no YAML segue o padrão do arquivo (`# v4.3.0`).
6. **Sem ação local (composite).** Uma ação composta em `.github/actions/` removeria a repetição do YAML, mas o guardrail existente `AC22: toda ação fixada por SHA` exige `uses:` com `owner/repo@<40 hex>` e reprovaria `./.github/actions/...`; afrouxar o guardrail está fora do escopo. A repetição que sobra é só declarativa (três passos pequenos por job); a **lógica** é única, no script.
7. **Navegador validado.** O script só aceita `chromium`, `firefox` ou `webkit` (os valores da matriz e dos passos fixos) e recusa qualquer outro com código de saída 2. O valor da matriz entra por `env:` (`PLAYWRIGHT_BROWSER`), como hoje, nunca expandido dentro de `run:`.

## Critérios de aceite

- [ ] AC1. **Pré-condições conferidas e registradas em "Medições" antes de mexer no workflow.** O @devops registra: (a) a versão de `@playwright/test` em `web/package-lock.json` (esperado 1.61.1; se for outra, usa a real); (b) a saída de `git ls-remote --tags https://github.com/actions/cache` com a linha do SHA da tag `v4.3.0` e a comparação com `0057852bfaa89a56745cba8c7296529d2fc39830` (se divergir, usa o que o comando devolver e anota); (c) a ajuda da CLI instalada (`node node_modules/@playwright/test/cli.js install --help` e `install-deps --help`) confirmando as opções que o script usa; (d) as quatro linhas de instalação do `ci.yml` (numeração pode ter mudado). **Nenhuma instalação é executada no ambiente de desenvolvimento** (`playwright install`, com ou sem `--with-deps`, é proibido; só `--help`).
- [ ] AC2. **Script e biblioteca.** Existem `web/scripts/install-playwright-browser.mjs` e `web/scripts/lib/playwright-install.mjs`, sem dependência nova (`web/package.json` e `web/package-lock.json` sem diff). O script recebe o navegador como argumento, aceita só `chromium`, `firefox` ou `webkit` (outro valor: mensagem de uso e saída 2, sem executar nada) e roda `process.execPath node_modules/@playwright/test/cli.js install --with-deps <navegador>` a partir de `web/`, com `stdio: 'inherit'` (nada capturado nem reescrito). Cada tentativa tem limite de **120 s**; ao estourar, o processo **e os filhos dele** são encerrados (grupo de processos: `SIGTERM`, depois `SIGKILL` após uma carência curta) antes da tentativa seguinte. Até **3** tentativas, com espera de **10 s** e **20 s** antes da 2ª e da 3ª. Saída 0 se alguma tentativa passar; saída 1 se todas falharem; saída 2 para uso incorreto. Os valores são constantes nomeadas exportadas pela biblioteca.
- [ ] AC3. **Mensagem de falha clara e sem dado sensível.** Cada tentativa registra uma linha com navegador, número da tentativa (`n de N`) e resultado (`ok`, `estourou 120 s` ou `código de saída <n>`); entre tentativas, uma linha com a espera. Ao esgotar, uma linha final de erro no formato de anotação do Actions (`::error::`) que diz: qual navegador, quantas tentativas, e o motivo da última (tempo ou código de saída). Só texto fixo, navegador, números e códigos: **sem variável de ambiente, caminho do runner, segredo nem conteúdo de saída do `apt` reescrito** (invariante 7; a saída do próprio `apt` segue direto no log pelo `stdio: 'inherit'`).
- [ ] AC4. **Testes de unidade da lógica, sem rede e sem espera real.** Um arquivo novo `web/tests/unit/playwright-install.test.ts` (roda pelo glob de `npm test`) importa a biblioteca e cobre, com executor, espera e log injetados: (a) passa na 1ª tentativa: 1 chamada, nenhuma espera, resultado ok; (b) tentativa que **estoura o tempo** e a seguinte passa: 2 chamadas, 1 espera de 10 s; (c) tentativa que **falha por código de saída** e depois passa; (d) **todas falham** (misto de tempo e código): exatamente 3 chamadas, esperas 10 s e 20 s, nenhuma espera depois da última, resultado falha com navegador, número de tentativas e motivo da última; (e) a espera cresce (a 2ª maior que a 1ª); (f) navegador fora da lista é recusado sem chamar o executor; (g) a mensagem final contém navegador, `3` e o motivo, e **não contém** nenhum valor de `process.env` nem caminho absoluto; (h) as constantes batem com a tabela da decisão 2. Mais **um teste com processo filho real** (sem rede, sem `playwright`: um `node -e` que fica dormindo e gera um neto) que prova o limite por tentativa: o executor real estoura o tempo curto injetado, o filho e o neto **não ficam vivos** e o resultado é "tempo" (não "código de saída"). Nenhum teste usa o `cli.js` do Playwright nem instala nada.
- [ ] AC5. **Coerência dos limites, testada.** Um teste lê `.github/workflows/ci.yml` e confere, para cada um dos quatro passos de instalação, que `soma(tentativas × limite) + soma(esperas) < timeout-minutes do passo × 60 < timeout-minutes do job × 60` usando as constantes importadas da biblioteca (e não números copiados no teste). Mudar uma constante ou um `timeout-minutes` de modo a quebrar a desigualdade reprova o teste.
- [ ] AC6. **Os quatro passos usam o caminho novo.** Em `ci.yml`, os quatro passos de instalação passam a rodar `node scripts/install-playwright-browser.mjs <navegador>` (o `working-directory` é `web`, herdado do job), cada um com `timeout-minutes: 8`. O valor da matriz continua entrando por `env: PLAYWRIGHT_BROWSER`. Os dois passos dormentes mantêm a condição `if: steps.gate.outputs.enabled == 'true'` que já têm. **Não muda** nenhum `name:` de job (são os checks obrigatórios do ruleset), nenhum `timeout-minutes` de job, nenhuma ordem relevante entre passos, nem as `permissions`. Não resta nenhuma ocorrência de `cli.js install` nem de `playwright install` fora do script.
- [ ] AC7. **Cache.** Nos quatro jobs, antes do passo de instalação e depois do `npm ci`: (1) um passo que lê a versão instalada de `@playwright/test` (de `node_modules/@playwright/test/package.json`) e a escreve em `$GITHUB_OUTPUT`; (2) um passo `actions/cache@0057852bfaa89a56745cba8c7296529d2fc39830 # v4.3.0` (SHA conforme AC1) com `path: ~/.cache/ms-playwright` e `key: playwright-${{ runner.os }}-${{ runner.arch }}-<saída do passo de versão>-<navegador>`, **sem `restore-keys`**. No job da matriz o navegador na chave é `${{ matrix.browser }}`. O comentário do YAML diz que o cache cobre só o binário e que o apt segue rodando. O passo de instalação roda **sempre**, com ou sem acerto de cache (decisão 3).
- [ ] AC8. **Guardrails novos em `web/tests/unit/guardrails/ci-workflows.test.ts`** (textuais, no estilo do arquivo, sem importar `scripts/`; conferido por `guardrails-sem-import.test.ts`): (a) todo passo de `ci.yml` que instala navegador chama `install-playwright-browser.mjs` e tem `timeout-minutes`; (b) nenhum `cli.js install` nem `playwright install` "cru" em nenhum arquivo de `.github/workflows/`; (c) toda ocorrência de `actions/cache` está fixada por SHA de 40 caracteres (o guardrail `AC22` já cobre o formato; este confere também que o SHA é o do AC1) e o `path` é `~/.cache/ms-playwright`; (d) a `key` do cache contém a saída do passo de versão e o navegador e o passo de cache não tem `restore-keys`; (e) o número de passos de instalação, de passos de cache e de passos de versão é igual (um conjunto completo por job que instala), de modo que um job novo sem cache ou sem timeout reprova. Os guardrails existentes (SHA de ação, `permissions` sem escrita, nomes de job estáveis, segredo só por `env:`, nenhuma lista de specs à mão) continuam passando **sem edição**.
- [ ] AC9. **Prova por mutação.** O @devops registra, em "Medições", cada sabotagem aplicada **uma por vez** sobre o código final, o teste que a matou e a restauração. Mínimo, nos guardrails e no workflow: (1) remover `timeout-minutes` de um passo de instalação; (2) devolver um passo ao `cli.js install` cru; (3) trocar o SHA do `actions/cache` por tag; (4) tirar a versão da `key`; (5) tirar o navegador da `key`; (6) acrescentar `restore-keys`; (7) subir o `timeout-minutes` de um passo para além do job (ou reduzir para menos que o pior caso). No script e na biblioteca: (8) remover a espera entre tentativas; (9) 3 tentativas virarem 2 ou 4; (10) tratar estouro de tempo como sucesso ou ignorar o código de saída; (11) não encerrar os filhos do processo no estouro; (12) incluir valor de ambiente na mensagem final. Mutação que sobreviva ou seja equivalente: registrada com a razão, e o @qa decide no gate.
- [ ] AC10. **Evidência no CI real, lida do log.** Na run do PR (workflow `CI - Vet do Rim`): (a) **primeira execução** do PR (falta de cache): em cada job que instala, o log mostra "Cache not found" (ou equivalente do `actions/cache`) e o passo salva o cache ao fim; anota-se o tempo do passo de instalação por navegador; (b) **reexecução ou execução seguinte** (acerto de cache): o log mostra o acerto e a chave usada, e o tempo do passo; (c) os dois tempos de cada navegador ficam lado a lado em "Medições", **marcados como medida de uma execução cada**, junto com o que a CLI imprimiu sobre o binário já presente (confirma ou desmente a decisão 3); (d) os nomes dos 9 checks obrigatórios aparecem inalterados e verdes; (e) a duração total de cada job que instala cabe na folga da decisão 2. O comportamento de timeout e de retry **não pode ser provocado no CI real** (não há como reproduzir "espelho apt lento"); a evidência dele é o AC4. Se o apt lento ocorrer espontaneamente numa run, o @devops anexa as linhas de tentativa do log.
- [ ] AC11. **Limites declarados, sem afirmar o que não foi verificado.** Em "Medições" ficam escritos: (1) timeout e retry **não foram exercitados contra um apt lento de verdade**, só por unidade e por processo filho sintético; (2) os dois jobs dormentes (`e2e-auth-local`, `e2e-auth-hosted`) **não rodam** no CI sem ativação do dono: nesses a evidência é só guardrail e leitura do YAML, e a primeira execução real é a da ativação (runbook `docs/runbooks/iter-004-ativacao-ci-staging.md`); (3) Firefox e WebKit não existem no ambiente de desenvolvimento e nada foi instalado nele; (4) o critério do plano "webkit-smoke estável" **não é afirmado** por esta story (ver "Acompanhamento").
- [ ] AC12. **Gate de saída (raiz do repositório):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com os números reais registrados. Sem mexer em `web/tests/coverage-floor.json`.

## Definição de pronto

AC1 a AC12 marcados com evidência na story: pré-condições (AC1), script e testes de unidade com contagem (AC2 a AC5), workflow e guardrails (AC6 a AC8), tabela de mutações (AC9), tempos do CI em falta e acerto de cache (AC10), limites declarados (AC11) e gates verdes (AC12). "Coberto" ou "estável" sem execução real e sem contagem não conta. O fechamento da tarefa B-04 no plano **não** é desta story (ver "Fora de escopo").

## Acompanhamento (fora do fechamento desta story)

O critério do plano para B-04 é "webkit-smoke estável". Isso só se afirma observando execuções futuras do CI; esta story fecha o que é verificável agora. Registrar em "Medições", depois do merge, uma contagem simples e honesta ao longo das execuções seguintes de "E2E Smoke (webkit-smoke)": quantas rodadas, quantas com instalação por 1ª tentativa, quantas com nova tentativa (aparece no log do passo), quantas falharam por esgotar as tentativas. Quem decide declarar "estável" (e com que janela) é o @po com o @devops; esta story não fixa um número.

## Tarefas

1. Registrar as pré-condições: versão, SHA do `actions/cache`, ajuda da CLI e linhas do `ci.yml` — AC1.
2. Escrever os testes de unidade da biblioteca (falhando), depois a biblioteca e o script até passarem — AC2, AC3, AC4.
3. Escrever o teste de coerência dos limites (AC5) e ajustar as constantes ou os `timeout-minutes` se a desigualdade não fechar — AC5.
4. Alterar os quatro jobs do `ci.yml`: passo de versão, passo de cache, passo de instalação pelo script com `timeout-minutes: 8` — AC6, AC7.
5. Acrescentar os guardrails a `ci-workflows.test.ts` e conferir que os existentes seguem verdes sem edição — AC8.
6. Aplicar e registrar as mutações, uma por vez, restaurando a cada uma — AC9.
7. Abrir o PR (via @devops), ler os tempos da 1ª execução (sem cache) e da reexecução (com cache) no log, e registrar — AC10.
8. Registrar os limites de verificação e os gates de saída — AC11, AC12.

## Riscos

- **O encerramento por tempo não alcança o `apt`.** O `--with-deps` roda o `apt` como processo filho (via `sudo` no runner, segundo a ajuda: "will ask for sudo permissions"). Encerrar só o processo do Node pode deixar o `apt` vivo e segurando o lock do `dpkg`, e a tentativa seguinte falharia por lock. Mitigação: encerrar o grupo de processos e provar no teste com filho e neto reais (AC4); o `timeout-minutes` do passo é a rede de segurança final; se o log da run mostrar a 2ª tentativa falhando por lock, o @devops registra e devolve ao @po (não improvisar `kill -9` por `sudo` nem desabilitar o lock).
- **Cache dá falsa sensação de proteção.** Ele não cobre o apt, que foi o que falhou. Mitigação: a decisão 3 e o AC7 dizem isso no YAML e na story; o ganho de tempo é medido (AC10) e não presumido.
- **Cache salvo só se o job terminar com sucesso** (comportamento padrão da ação; o @devops confirma no README da ação no SHA fixado). Um job que falha depois da instalação não grava cache. Aceito: o caso comum (run verde) grava.
- **Limites apertados demais.** 120 s por tentativa vem de uma medição de uma execução (~30 s). Um runner legitimamente mais lento que 4 vezes isso seria cortado e tentaria de novo, e as 3 tentativas poderiam esgotar sem culpa do espelho. Mitigação: os tempos do AC10 e do acompanhamento; ajuste das constantes é permitido (decisão 2) desde que a desigualdade do AC5 valha.
- **Tempo de job.** O pior caso do passo (8 min) pode empurrar um job de 20 min para perto do limite. Mitigação: AC10(e) confere a duração real; se não couber, o @devops propõe subir o `timeout-minutes` do job (mudança no workflow, não no nome) e registra.
- **Repetição de YAML em quatro jobs** pode divergir no futuro. Mitigação: o AC8(e) exige um conjunto completo por job que instala.

## Fora de escopo

- **Contêiner `mcr.microsoft.com/playwright` fixado por digest** (a alternativa que o REL-004 cita para eliminar o apt): **alternativa não escolhida**. O plano pede "timeout, retry e cache"; o contêiner muda a imagem de execução dos jobs, exige digest e versão alinhados ao pacote e merece decisão própria. Se o apt lento continuar a esgotar as tentativas depois desta story, o @devops reabre a alternativa como item de backlog.
- Tornar checks de E2E obrigatórios ou mudar a política de "flaky conta como falha" (A-09).
- Alterar `retries`, `timeout` ou `expect.timeout` do `web/playwright.config.ts`, qualquer teste E2E, o ruleset `.github/rulesets/main.json` ou os `name:` dos jobs.
- Cache de dependências `apt`, espelho `apt` próprio, troca de `ubuntu-latest` ou de runner.
- Atualizar o plano `docs/plano-conclusao-2026-12.md` ou `docs/STATUS.md` (registro de B-04 é do @po depois do gate).
- Ativar os workflows dormentes (dono e runbook).
- Qualquer mudança em `web/src`, banco, API, migration ou produção.

## Dev Notes (conferido por leitura, 2026-12-05)

- **Passos a alterar em `.github/workflows/ci.yml`** (números de linha de hoje; reconferir): `e2e-public` `:329-330`; `e2e-cross-browser` `:398-401` (com `env: PLAYWRIGHT_BROWSER: ${{ matrix.browser }}`); `e2e-auth-local` `:474-476` (com `if: steps.gate.outputs.enabled == 'true'`); `e2e-auth-hosted` `:631-632`. Todos rodam depois de `Install dependencies` (`npm ci --no-fund --no-audit`), requisito para ler a versão do `node_modules`. `defaults.run.working-directory: web` vale nos quatro jobs; no `e2e-auth-local` o passo `Check activation` usa `working-directory: .` por causa do guardrail REL-001 (não tocar).
- **Padrão de script testável do repositório.** `web/scripts/run-e2e-group.mjs` (usa `WEB_ROOT` e `spawnSync(process.execPath, [cli, ...])` com `stdio: 'inherit'`) e `web/scripts/lib/*.mjs` (lógica pura). Os testes ficam em `web/tests/unit/*.test.ts` e **importam o `.mjs` de `scripts/lib`**, por exemplo `web/tests/unit/e2e-groups.test.ts` (importa `../../scripts/lib/e2e-groups.mjs` e roda `run-e2e-group.mjs --list` e `e2e-report-summary.mjs`) e `web/tests/unit/unit-test-discovery.test.ts` (importa `../../scripts/lib/unit-test-discovery.mjs`; árvore sintética em `tmpdir()`). Rodam pelo glob `tests/unit/**/*.test.ts` de `npm test` (`web/scripts/run-unit-tests.mjs`). Cobertura só de `src/**`; `scripts/` entra no lint (`eslint src/ scripts/ tests/`, `web/package.json`), então o `.mjs` precisa passar no ESLint.
- **Guardrails existentes que restringem a solução** (`web/tests/unit/guardrails/ci-workflows.test.ts`): `AC22` toda ação por SHA de 40 caracteres, regex `^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$` (`:77-84`; por isso nada de ação local); `AC22` `permissions` explícitas no topo e nenhuma `: write` nem `id-token` (`:86-93`); `AC16/AC20` nomes dos jobs = checks do ruleset, incluindo a expansão da matriz `E2E Smoke (${{ matrix.project }})` (`:56-75`; não renomear job nem alterar o `name:`); `AC22` segredo só por `env:` (`:95-103`); `AC13` nenhuma lista de specs à mão e `run-e2e-group.mjs public` / `cross-browser` presentes (`:169-177`); `AC12` um único `npm run build` e exatamente 2 `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` (`:49-54`); `REL-001` passo `run:` antes do checkout (`:181-194`). Os novos passos entram **depois** do checkout, então o REL-001 não se aplica a eles.
- **Guardrails não importam `scripts/`** (`guardrails-sem-import.test.ts`): o teste que usa constantes da biblioteca (AC4(h), AC5) fica em `playwright-install.test.ts`, fora de `guardrails/`; o AC8 é só texto.
- **Ajuda da CLI instalada (1.61.1), lida em 2026-12-05 sem instalar nada:** `install [options] [browser...]` com `--with-deps`, `--dry-run`, `--list`, `--force`, `--only-shell`, `--no-shell`, `--no-progress`; `install-deps [options] [browser...]` com `--dry-run`. O script usa só `install --with-deps <navegador>`, o comando que o workflow já usa.
- **Tempos medidos (execução única, PR #41, 2026-12-05):** webkit 29 s, chromium 28 s, firefox 30 s. Incidente: 20 min (run `46905488168`, tentativa 1, job 143547095229).
- **Sem PII e sem segredo.** O script não lê nem imprime variáveis de ambiente; o navegador é de lista fechada; as mensagens são texto fixo mais navegador, números e códigos.
- **Ambiente de desenvolvimento:** `playwright install` proibido; Firefox e WebKit ausentes; não há como reproduzir o apt lento; o teste do processo filho usa `node -e` sintético.

## Testing

- **Unidade (`web/tests/unit/playwright-install.test.ts`):** casos (a) a (h) e o teste com processo filho real do AC4, mais a desigualdade do AC5. Rodar o arquivo isolado e o `npm test` completo. Executor, espera e log injetados; o teste do filho usa limite curto injetado e confere que filho e neto morreram; sem rede, sem `playwright`.
- **Guardrails (`ci-workflows.test.ts`):** AC8, com a prova por mutação do AC9 (cada sabotagem falha por asserção do guardrail, não por erro de sintaxe do YAML).
- **Script na linha de comando, sem instalar:** `node scripts/install-playwright-browser.mjs navegador-invalido` deve sair com 2 e não executar nada; é a única execução manual do script permitida no ambiente de desenvolvimento.
- **CI real:** AC10, lido do log da run do PR (1ª execução sem cache, reexecução com cache).
- **Gates de saída:** `npm run lint`, `npm run typecheck`, `npm test` na raiz.

## File List

(vazia; o @devops preenche na implementação)

## Medições

(vazia; o @devops registra aqui AC1, AC9, AC10, AC11 e AC12)

## Dev Agent Record

**Agente/modelo usado:** (a preencher na implementação)

## QA Results

(a preencher pelo @qa)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do REL-004 (ITER-004) e da tarefa B-04 do plano de conclusão. Status: Draft | @sm (River) |
