# REL-FIX-002 — E2E públicos do CI no contêiner oficial do Playwright (sem apt) e limite de tempo nos passos que ainda instalam

**Status:** Draft
**Tipo:** correção de confiabilidade de CI (SDC) · **Data:** 2026-12-05
**Origem:** achado REL-004 (medium, owner @devops, `status: open (iteração 2)`) de `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:361-380`. No plano: tarefa B-04 de `docs/plano-conclusao-2026-12.md:64` ("REL-004: timeout, retry e cache na instalação de navegador do CI. Pronto quando: webkit-smoke estável"). Convenção de ID: `{área}-FIX-{nº}`, a mesma de `REL-FIX-001`. O nome do arquivo guarda o título da v0.1 (timeout, retry e cache); o conteúdo é o da v0.3, abaixo.
**Executor:** @devops (workflow) · **Gate:** @qa · **Estimativa:** 0,5 d (a do plano).
**Escopo:** só `.github/workflows/ci.yml` e guardrails de texto. Sem script novo, sem banco, sem API, sem `web/src`, sem produção.

## DESVIO do texto do plano (aceite explícito do @po na validação)

O plano e o REL-004 pedem "timeout, retry e cache". **Esta story não entrega retry nem cache.** Entrega a alternativa que o próprio REL-004 já lista ("para eliminar o apt, rodar os jobs de navegador no contêiner oficial `mcr.microsoft.com/playwright` fixado por digest e na mesma versão do pacote") nos 4 checks públicos, e só `timeout-minutes` nos 2 jobs autenticados que ainda instalam por `apt`. O motivo é a evidência da seção seguinte, medida depois da v0.1 e da v0.2 desta story, que mostra que timeout curto, retry e cache **não** entregam "webkit-smoke estável". **O @po precisa aceitar o desvio por escrito na validação** (registro em "Decisões do @po"); sem o aceite, a story volta ao @sm.

## Evidência medida (2026-12-05)

**Método.** `gh api repos/acastrovieira/site-vet-do-rim/actions/workflows/ci.yml/runs` (120 execuções mais recentes) e, para cada uma, `/actions/runs/<id>/jobs?filter=all`, lendo início e fim dos passos "Install <navegador> runtime". Depois, o log (`/actions/jobs/<id>/logs`) dos jobs lentos.

1. **Duração dos passos de instalação (190 medidos):** 169 em até 45 s; 9 entre 46 e 90 s; 2 entre 91 e 180 s; 3 entre 181 e 420 s; 7 acima de 420 s. Dos 7, **cinco terminaram com sucesso** (423 s, 540 s, 652 s, 773 s, 931 s) e **dois foram cancelados no limite de 20 min do job**: run `46905488168` (webkit, 2026-12-02, o incidente do REL-004) e run `47388644139`, tentativa 1 (webkit, 2026-12-04). São **dois** cancelamentos, não um. A maioria dos casos lentos é de 2026-12-02.
2. **Onde o tempo foi gasto (log de 5 jobs lentos: 145236226857, 143815267143, 143803647343, 143625829162, 143789425897):** tudo no download do `apt`, a partir de `azure.archive.ubuntu.com`. Exemplos: "Fetched 54.4 MB in 15min 15s (59.5 kB/s)", "Fetched 35.1 MB in 12min 33s (46.6 kB/s)", "Fetched 139 MB in 10min 7s (229 kB/s)", com silêncios de 60 a 275 s entre pacotes e praticamente nenhum "Ign:/Err:": o apt não registrou erro nem nova tentativa, a transferência só ficou lenta. Depois do "Fetched", desempacotar e configurar levam poucos segundos e o download do navegador (cdn do Playwright) ~4-5 s.
3. **O que isso desmonta nas v0.1 e v0.2:** (a) o cache de `~/.cache/ms-playwright` economizaria só os ~5 s do binário; não ataca o problema. (b) Um limite de 75 s por tentativa teria transformado em **falha** as 5 execuções lentas que deram certo, e nenhum dado mostra que uma nova tentativa pegaria uma conexão melhor. (c) Um orçamento total de 7-8 min também reprovaria 4 delas. Conclusão: timeout, retry e cache não entregam "webkit-smoke estável" com os dados que temos. Estas medições são do histórico do repositório (não de uma execução única) e não foram refeitas pelo @sm; o @devops reconfere o método no AC1.

## Problema

Quatro passos de `.github/workflows/ci.yml` instalam navegador do Playwright com `node node_modules/@playwright/test/cli.js install --with-deps <navegador>` (conferido em 2026-12-05):

| Job (`name:`) | Linha | Navegador | `timeout-minutes` do job | Estado |
|---|---|---|---|---|
| `e2e-public` ("E2E Public") | `ci.yml:329-330` | chromium | 20 | roda em todo PR |
| `e2e-cross-browser` ("E2E Smoke (${{ matrix.project }})") | `ci.yml:398-401` | chromium, firefox, webkit (matriz) | 20 | roda em todo PR |
| `e2e-auth-local` ("E2E Authenticated (local)") | `ci.yml:474-476` | chromium | 40 | dormente: termina em segundos sem instalar nada enquanto `E2E_AUTH_LOCAL_ENABLED` não for `true` |
| `e2e-auth-hosted` ("E2E Authenticated (hosted)") | `ci.yml:631-632` | chromium | 40 | hoje sempre `skipped` (depende de `e2e-auth-hosted-gate`) |

O `--with-deps` roda `apt-get update && apt-get install` antes de baixar o navegador (leitura do orquestrador no Playwright 1.61.1, `web/node_modules/playwright-core/lib/coreBundle.js`, ~27453-27466 e ~67933-67934). Quando o espelho do runner fica lento, o job inteiro consome os 20 min e é cancelado (incidente do REL-004, e de novo em 2026-12-04). "E2E Smoke (webkit-smoke)" é check obrigatório da `main` (`web/tests/unit/guardrails/ci-workflows.test.ts:18-28`, `.github/rulesets/main.json`): cada cancelamento bloqueia o merge até alguém reexecutar.

## Valor

Eliminar o passo que travou (apt) dos 4 checks que bloqueiam o merge, em vez de tentar de novo contra o mesmo espelho. Por construção, a causa dos dois cancelamentos conhecidos deixa de existir nesses 4 checks. O que **não** se afirma agora: "webkit-smoke estável" (só por observação futura).

## Decisões de desenho (fixadas)

1. **`e2e-public` e `e2e-cross-browser` rodam em `container:`** com a imagem oficial, exatamente como o exemplo da documentação do Playwright 1.61.1 (repositório `microsoft/playwright`, tag `v1.61.1`, commit `39e3553a4f283a41134d75d7e404484bd9e6865a`, `docs/src/ci.md:195-222`, seção "Via Containers"):
   ```yaml
   container:
     image: mcr.microsoft.com/playwright:v1.61.1-resolute@sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f
     options: --user 1001
   ```
   O passo "Install … runtime" **sai** desses dois jobs. O exemplo oficial segue com checkout, setup-node, `npm ci` e `npx playwright test`, sem `playwright install`. `name:` dos jobs, a matriz, `needs`, `timeout-minutes` do job, `env` e `defaults` **não mudam**. O `actions/setup-node` com Node `22.18.0` **continua** (não usar o Node 24 da imagem).
2. **Tag `-resolute`, por digest.** O runner `ubuntu-latest` deste repositório é hoje Ubuntu 26.04 (os logs do apt mostram as suítes `resolute` e `resolute-updates`), e `-resolute` é a tag da mesma base (`docs/src/docker.md:216-219` e `:227-230`: `-noble` = 24.04, `-jammy` = 22.04, `-resolute` = 26.04). Digest do registro MCR, `GET https://mcr.microsoft.com/v2/playwright/manifests/v1.61.1-resolute` com `Accept` de índice: `Docker-Content-Digest: sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f`, igual ao sha256 calculado do corpo do manifesto (conferido pelo orquestrador em 2026-12-05). É um **índice** com amd64 (`sha256:e12c0e7c…`) e arm64; imagem amd64: 5 camadas, ~975 MB comprimidos. **O @devops reconfere o digest pelo mesmo pedido antes de usar, nunca de memória, e registra o comando e a saída** (AC1).
3. **Versão da imagem = versão do pacote.** `docs/src/docker.md:222`: "It is recommended to always pin your Docker image to a specific version if possible. If the Playwright version in your Docker image does not match the version in your project/tests, Playwright will be unable to locate browser executables." Hoje `@playwright/test` instalado é **1.61.1** (`web/package-lock.json:1776-1777`; o `web/package.json` declara `^1.61.1`, então só o lockfile fixa a versão). Um guardrail (AC6) liga a tag da imagem ao lockfile.
4. **O que a imagem traz (`docs/src/docker.md:8`):** "includes the Playwright browsers and browser system dependencies. The Playwright package/dependency is not included in the image and should be installed separately", por isso o `npm ci` continua. `utils/docker/Dockerfile.resolute` (mesma tag): `ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`, `playwright-core install --with-deps` embutido, `chmod -R 777 /ms-playwright`, Node 24, usuário `pwuser`.
5. **Sem `--ipc=host` nem `--init` de início.** A documentação os recomenda (`docs/src/docker.md:103`: "Without it, Chromium can run out of memory and crash"; `:101`: `--init`), mas o exemplo oficial de GitHub Actions não os usa. Contingência documentada: se o Chromium cair por memória no contêiner, o @devops registra o log e propõe `--ipc=host` (e/ou `--init`) em `options`, citando `docker.md:103`. Também por padrão a imagem roda como root, o que desliga o sandbox do Chromium (`docker.md:38`); por isso `--user 1001`, como no exemplo oficial.
6. **Jobs autenticados ficam fora do contêiner.** `e2e-auth-local` sobe um Supabase local com `supabase start` (`ci.yml:490`), que usa Docker no host do runner; dentro de um `container:` o Docker do host não está disponível sem montar o socket, e o job está dormente (sem medição possível). `e2e-auth-hosted` hoje sempre termina `skipped`. Para eles, **só** `timeout-minutes` no passo `Install Chromium runtime` (que continua `install --with-deps chromium`), sem script de retry e sem cache.
7. **`timeout-minutes` proposto nos dois passos autenticados: 20.** Conta: o **maior sucesso histórico** de um passo de instalação foi **931 s (15 min 31 s)** (evidência 1); 20 min = 1200 s dá folga de 269 s (29%) sobre ele e não reprova nenhum dos cinco sucessos lentos; os jobs têm 40 min, então um passo que estoura em 20 min falha cedo, com a causa clara ("passo excedeu o tempo"), e ainda sobram 20 min do job para as etapas seguintes (o tempo real dessas etapas **não foi medido**, os jobs nunca rodaram a parte pesada; o @devops confere na ativação). Desvio assumido: este limite **não evita** a lentez do apt nesses jobs, só troca "job cancelado em 40 min" por "passo falhou em 20 min com causa clara".

## Critérios de aceite

- [ ] AC1. **Pré-condições conferidas e registradas em "Medições" antes de mexer no workflow.** O @devops registra: (a) a versão de `@playwright/test` em `web/package-lock.json` (esperado 1.61.1; se for outra, usa a real e a tag da imagem correspondente, e reconsulta o digest); (b) o pedido ao MCR e o cabeçalho `Docker-Content-Digest` para a tag `v<versão>-resolute` (por exemplo `curl -sI -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' https://mcr.microsoft.com/v2/playwright/manifests/v1.61.1-resolute`), comparado com `sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f` (se divergir, usa o que o pedido devolver e anota); (c) as linhas do `ci.yml` dos 4 passos e dos 2 jobs (a numeração pode ter mudado); (d) uma amostra do método da evidência (a contagem de passos de instalação e os 2 cancelamentos), para o @qa reproduzir. **Nenhum `playwright install` é executado no ambiente de desenvolvimento.**
- [ ] AC2. **Contêiner nos dois jobs públicos.** `e2e-public` e `e2e-cross-browser` ganham `container:` com `image: mcr.microsoft.com/playwright:v<versão>-resolute@sha256:<64 hex>` (valores do AC1) e `options: --user 1001`. Os `name:` dos jobs, a matriz, `needs: build`, `timeout-minutes`, `env`, `defaults` e a ordem dos demais passos **não mudam**. Sem `--ipc=host`/`--init` (decisão 5). O comentário curto no `ci.yml` aponta o procedimento de troca de versão (AC5).
- [ ] AC3. **Sem passo de instalação nos dois jobs públicos.** Os passos "Install Chromium runtime" (de `e2e-public`) e "Install ${{ matrix.browser }} runtime" (de `e2e-cross-browser`) são removidos, junto com o `env: PLAYWRIGHT_BROWSER` que só servia a eles. Nenhum `playwright install`, `cli.js install` nem `install --with-deps` sobra nesses dois jobs. Os testes **não são pulados nem alterados** (nem `web/playwright.config.ts`, `web/tests/e2e-groups.json` ou specs).
- [ ] AC4. **Jobs autenticados.** Em `e2e-auth-local` e `e2e-auth-hosted`, o passo `Install Chromium runtime` ganha `timeout-minutes: 20` (decisão 7) e **nada mais** muda (o comando continua `install --with-deps chromium`; o `if: steps.gate.outputs.enabled == 'true'` do local continua). O @devops confirma, lendo o YAML, o motivo de não irem para contêiner (decisão 6) e registra.
- [ ] AC5. **Procedimento de manutenção registrado.** Em Dev Notes desta story (preenchido pelo @devops com a saída real) **e** num comentário curto no `ci.yml` junto ao `container:`: quando `@playwright/test` mudar de versão no lockfile, trocar a tag `v<versão>-resolute` **e** o digest no `ci.yml` (os dois jobs), consultando o digest com o pedido do AC1(b). O guardrail (b) do AC6 é o que obriga isso.
- [ ] AC6. **Guardrails novos em `web/tests/unit/guardrails/ci-workflows.test.ts`** (texto do `ci.yml`, no estilo do arquivo; sem importar `scripts/`; só `node:*`): (a) `e2e-public` e `e2e-cross-browser` têm `container.image` começando por `mcr.microsoft.com/playwright:v<versão>-resolute@sha256:` seguido de **exatamente 64 hex**; (b) `<versão>` é **igual** à versão de `@playwright/test` lida de `web/package-lock.json` (`packages["node_modules/@playwright/test"].version`), e se divergir a mensagem diz o que fazer ("suba a tag e o digest da imagem em ci.yml, nos dois jobs; consulta do digest no passo AC1(b) da story REL-FIX-002"); (c) `options` desses jobs contém `--user 1001`; (d) nenhum `playwright … install`, `cli.js install` nem `install --with-deps` dentro desses dois jobs; (e) todo passo do `ci.yml` que ainda roda `install --with-deps` tem `timeout-minutes`; (f) os nomes dos jobs seguem intactos pelo teste `AC16/AC20` existente, que continua passando **sem edição**, assim como os demais guardrails (SHA de ação, `permissions` sem escrita, segredo só por `env:`, nenhuma lista de specs à mão).
- [ ] AC7. **Prova por mutação.** O @devops aplica **uma por vez** sobre o código final, registra em "Medições" o teste que falhou (por asserção do guardrail, não por erro de sintaxe do YAML) e restaura: (1) trocar a versão da tag (por exemplo `v1.61.0`) → (b); (2) tirar o digest → (a); (3) digest com 63 hex → (a); (4) tirar `--user 1001` → (c); (5) recolocar o passo de instalação num dos dois jobs → (d); (6) tirar o `container` de um dos jobs → (a); (7) tirar o `timeout-minutes` de um passo de instalação autenticado → (e); (8) subir a versão no lockfile de mentira (cópia descartável, sem commitar) → (b); (9) trocar `-resolute` por `-noble` → (a). Mutação que sobreviva: registrada com a razão, e o @qa decide no gate.
- [ ] AC8. **Evidência no CI real do PR, lida do log** (cada medida é **uma execução**, dita como tal; sem forçar reexecução só para colher segundo ponto). Nos 4 checks ("E2E Public" e os três "E2E Smoke"): (a) não existe mais passo de instalação nem linha de `apt` ou `Downloading` de navegador; (b) a duração do passo "Initialize containers" em cada job; (c) a duração total de cada job, lado a lado com as medianas históricas medidas pelo orquestrador (E2E Public 273 s; smoke chromium 61 s, firefox 64 s, webkit 107 s; n≈35-38 execuções com sucesso); (d) os mesmos testes passam **na primeira tentativa** (contagem "N passed", sem "flaky"), e o número de testes executados e pulados é **igual** ao da última execução no `main` (comparação registrada); (e) o mesmo conjunto de checks da última execução no `main`, com os mesmos nomes (os 9 obrigatórios do ruleset incluídos); (f) o tempo de pull da imagem (~975 MB comprimidos), **não medido antes**, fica registrado pela primeira vez como medida única.
- [ ] AC9. **Limites declarados em "Medições", sem afirmar o que não foi verificado.** (1) O comportamento dos testes dentro do contêiner só é conhecido depois da primeira execução no PR (usuário 1001, `HOME`, permissões do cache do npm do `setup-node`, `tar`, artefato, `next start` dentro do contêiner): se algo falhar, **causa raiz antes de qualquer ajuste, nada de pular teste**; (2) tempo de pull não medido antes; (3) "webkit-smoke estável" só por observação futura, mas por construção a causa dos dois cancelamentos conhecidos (apt lento) não existe mais nesses 4 checks; (4) os dois jobs autenticados continuam dependendo do apt e o `timeout-minutes: 20` não os protege da lentez; (5) fontes e bibliotecas da imagem podem diferir das do runner: o repositório **não tem teste de comparação visual** (conferido: nenhum `toHaveScreenshot` nem `toMatchSnapshot` em `web/tests`; só `screenshot: 'only-on-failure'` em `web/playwright.config.ts:49`), então uma diferença de renderização apareceria apenas em testes funcionais ou de acessibilidade (por exemplo `accessibility-axe.spec.ts`, no grupo público); o @devops compara a lista de testes (AC8(d)) e a registra; (6) os dois jobs autenticados **não foram exercitados**.
- [ ] AC10. **Gate de saída (raiz do repositório):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com os números reais registrados. Sem mexer em `web/tests/coverage-floor.json`.
- [ ] AC11. **Tarefa final para @qa/@po (não é do @devops):** o texto do achado REL-004 em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` precisa ganhar o **segundo cancelamento** (run `47388644139`, tentativa 1, webkit, 2026-12-04) e a medição desta story (evidência 1 a 3). Esta story **não** altera o gate; só registra a pendência. O fechamento de B-04 em `docs/plano-conclusao-2026-12.md` também fica com o @po depois do gate.

## Definição de pronto

AC1 a AC10 marcados com evidência registrada na story: pré-condições (AC1), YAML e guardrails (AC2 a AC6), mutações (AC7), CI real (AC8), limites (AC9) e gates verdes (AC10); o desvio aceito pelo @po (registro em "Decisões do @po"); AC11 entregue ao @qa/@po. "Coberto" ou "estável" sem execução real e sem contagem não conta.

## Acompanhamento (fora do fechamento desta story)

O critério do plano é "webkit-smoke estável", e só se afirma observando execuções futuras. Registrar em "Medições", depois do merge, uma contagem simples ao longo das execuções seguintes de "E2E Smoke (webkit-smoke)": quantas rodadas, quantas falharam e por quê (em particular, qualquer falha de "Initialize containers" ou de pull da imagem, que é a nova dependência externa). Quem declara "estável" e com que janela é o @po com o @devops; esta story não fixa número.

## Tarefas

1. Registrar as pré-condições: versão do lockfile, digest do MCR, linhas do `ci.yml`, amostra do método da evidência — AC1.
2. Escrever os guardrails novos (falhando) em `ci-workflows.test.ts` — AC6.
3. Alterar `e2e-public` e `e2e-cross-browser`: `container:`, remoção do passo de instalação, comentário de manutenção — AC2, AC3, AC5.
4. Acrescentar `timeout-minutes: 20` aos passos de instalação dos dois jobs autenticados — AC4.
5. Conferir que os guardrails passam e que os existentes seguem verdes sem edição; aplicar e registrar as 9 mutações, uma por vez — AC6, AC7.
6. Abrir o PR (via @devops), ler os 4 checks no log e registrar durações, contagens de testes e pull — AC8, AC9.
7. Gates de saída e registro dos limites — AC9, AC10.
8. Passar ao @qa/@po a atualização do texto do REL-004 — AC11.

## Riscos

- **Comportamento dentro do contêiner desconhecido até o PR.** `--user 1001`, `HOME`, cache do npm do `setup-node`, `tar -xzf`, `download-artifact`, `next start` e o `working-directory: web` num contêiner podem expor permissões ou caminhos. Mitigação: causa raiz antes de ajustar; nada de pular teste (AC9).
- **Nova dependência externa: o registro MCR.** Troca a dependência do espelho apt pela do MCR e do pull de ~975 MB; o tempo de pull nunca foi medido neste repositório. A diferença é que o passo que travou deixa de existir. Mitigação: AC8(b) e (f), e o acompanhamento.
- **Imagem desalinhada do pacote.** Subir o Playwright sem trocar a imagem faz o Playwright não achar o navegador (`docker.md:222`). Mitigação: guardrail (b). **Fato do repositório:** `.github/dependabot.yml` tem `github-actions` (raiz), `npm` em `/web` (semanal, `@playwright/test` entra nos grupos minor/patch de desenvolvimento) e `npm` em `/.aiox-core` e no dashboard; **não há ecossistema `docker`, nem Renovate**, então nada atualiza a tag e o digest da imagem. Implicação: um PR do Dependabot que suba o `@playwright/test` no lockfile vai **reprovar o guardrail (b)** até alguém trocar a imagem à mão (procedimento do AC5). Isso é intencional (falha clara em vez de teste que não acha navegador), mas gera trabalho manual a cada atualização do Playwright.
- **Chromium sem `--ipc=host`.** Pode ficar sem memória (`docker.md:103`). Contingência na decisão 5.
- **Diferença de fontes e bibliotecas entre imagem e runner.** Sem comparação visual no repositório (AC9(5)); só testes funcionais e de acessibilidade a detectariam.
- **Jobs autenticados seguem no apt**; o `timeout-minutes: 20` só falha cedo (decisão 7).

## Fora de escopo

- Retry, script de instalação e cache de `~/.cache/ms-playwright`: **removidos** desta story pela evidência (3); não voltam sem nova medição.
- Contêiner nos jobs autenticados (Supabase local depende do Docker do host; hosted sempre `skipped`).
- Tornar checks de E2E obrigatórios ou mudar a política de "flaky conta como falha" (A-09).
- Alterar `retries`, `timeout` ou `expect.timeout` de `web/playwright.config.ts`, qualquer spec, o ruleset ou os `name:` dos jobs.
- Atualizar o gate REL-004, o plano ou `docs/STATUS.md` (AC11 passa a tarefa ao @qa/@po).
- Ativar os workflows dormentes (dono e runbook).
- Dependabot/Renovate para a imagem (mudança de configuração do repositório, decisão do @po).
- Qualquer mudança em `web/src`, banco, API, migration ou produção.

## Dev Notes (conferido por leitura, 2026-12-05)

- **Passos e jobs a alterar em `.github/workflows/ci.yml`** (números de hoje; reconferir): `e2e-public` job `:300-304`, passo de instalação `:329-330`; `e2e-cross-browser` job `:360-364`, passo `:398-401`; `e2e-auth-local` job `:428-431`, passo `:474-476`; `e2e-auth-hosted` job `:574-579`, passo `:631-632`. Nos dois públicos o `Restore production build` usa `$RUNNER_TEMP/web-build/web-build.tgz` (`:339`, `:410`) e o relatório JSON usa `${{ runner.temp }}` (`:345`, `:416`): a conferir no contêiner (AC9(1)).
- **Como os guardrails existentes leem o YAML:** texto puro (`readFileSync`) com regex, por exemplo `jobNames` (`ci-workflows.test.ts:30-33`, chave de job com 2 espaços e `name:` com 4) e o corte por job do `REL-001` (`:183`, `split(/\n(?=  [A-Za-z0-9_-]+:\n)/)`). Os novos guardrails seguem o mesmo estilo; o lockfile é lido como JSON de texto, sem importar `scripts/` (`guardrails-sem-import.test.ts`).
- **Guardrails existentes que restringem a solução:** `AC22` toda ação por SHA de 40 caracteres (`:77-84`; a imagem do contêiner não é `uses:`, mas é fixada por digest pelo AC6(a)); `AC22` `permissions` sem escrita (`:86-93`); `AC16/AC20` nomes dos jobs = checks do ruleset (`:56-75`; não renomear); `AC22` segredo só por `env:` (`:95-103`); `AC13` nenhuma lista de specs à mão (`:169-177`); `AC12` um `npm run build` e exatamente 2 `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` (`:49-54`); `REL-001` (`:181-194`).
- **Procedimento de troca de versão do Playwright (a ser completado pelo @devops no AC5):** (1) ler a nova versão em `web/package-lock.json`; (2) consultar o digest do índice no MCR, `curl -sI -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' https://mcr.microsoft.com/v2/playwright/manifests/v<versão>-resolute`, campo `Docker-Content-Digest`; (3) trocar tag e digest nos dois jobs do `ci.yml`; (4) rodar `npm test` (o guardrail (b) confere).
- **Dependabot/Renovate:** conferido em `.github/dependabot.yml` (descrição em "Riscos"); não há Renovate (`.github/renovate*` e `renovate*` inexistentes).
- **Teste visual:** nenhum `toHaveScreenshot`/`toMatchSnapshot` em `web/tests`.
- **Fatos da documentação do Playwright 1.61.1** (`microsoft/playwright`, tag `v1.61.1`, commit `39e3553a…`): `docs/src/ci.md:195-222` (job em contêiner, `--user 1001`, sem passo de instalação); `docs/src/docker.md:8, 38, 101, 103, 216-219, 222, 227-230`; `utils/docker/Dockerfile.resolute`.
- **Sem PII e sem segredo.** Nada novo lê variável de ambiente ou segredo; a mudança é de workflow e de teste de texto.
- **Ambiente de desenvolvimento:** `playwright install` proibido; Firefox e WebKit ausentes; Docker e pull da imagem não são exercitados localmente; a prova é o CI do PR.

## Testing

- **Guardrails (`ci-workflows.test.ts`):** AC6(a)-(e), com a prova por mutação do AC7 (cada sabotagem falha por asserção, não por sintaxe). Os guardrails existentes seguem verdes sem edição.
- **CI real:** AC8, lido do log do PR (uma execução, dita como tal).
- **Gates de saída:** `npm run lint`, `npm run typecheck`, `npm test` na raiz.

## Decisões do @po

(a preencher na validação: aceite ou recusa do DESVIO do texto do plano "timeout, retry e cache"; ver topo da story.)

## File List

(vazia; o @devops preenche na implementação)

## Medições

(vazia; o @devops registra aqui AC1, AC7, AC8, AC9 e AC10)

## Dev Agent Record

**Agente/modelo usado:** (a preencher na implementação)

## QA Results

(a preencher pelo @qa)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do REL-004 (ITER-004) e da tarefa B-04 do plano de conclusão (timeout, retry e cache). Status: Draft | @sm (River) |
| 2026-12-05 | 0.2 | Revisão do orquestrador: instalação em duas fases, `timeout` dentro do `sudo -n`, prova como não root no CI. Status: Draft | @sm (River) |
| 2026-12-05 | 0.3 | Mudança de estratégia pela medição do histórico do CI (190 passos de instalação, 5 sucessos lentos de 423 a 931 s, 2 cancelamentos, tempo todo no download do apt): `e2e-public` e `e2e-cross-browser` passam a rodar no contêiner oficial do Playwright fixado por tag e digest, sem passo de instalação; jobs autenticados só ganham `timeout-minutes: 20`. Removidos: script e biblioteca de retry, testes de processo real, `actions/cache` e a conta de tentativas. DESVIO do plano ("timeout, retry e cache") registrado para aceite do @po. Guardrails novos ligam a imagem ao lockfile; 9 mutações; AC11 passa a atualização do texto do REL-004 ao @qa/@po. Status: Draft | @sm (River) |
