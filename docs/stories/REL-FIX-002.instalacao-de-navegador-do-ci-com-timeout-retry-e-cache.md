# REL-FIX-002 — E2E públicos do CI no contêiner oficial do Playwright (sem apt) e limite de tempo nos passos que ainda instalam

**Status:** Done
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

O `--with-deps` roda `apt-get update && apt-get install` antes de baixar o navegador (leitura do orquestrador no Playwright 1.61.1, `web/node_modules/playwright-core/lib/coreBundle.js`, ~27453-27466 e ~67933-67934). Quando o espelho do runner fica lento, o job inteiro consome os 20 min e é cancelado (incidente do REL-004, e de novo em 2026-12-04). "E2E Smoke (webkit-smoke)" está na lista de checks obrigatórios **versionada** da `main` (`web/tests/unit/guardrails/ci-workflows.test.ts:18-28`, `.github/rulesets/main.json`), mas esse ruleset **ainda não está importado no GitHub** (conferido pelo @po em 2026-12-05: `gh api repos/acastrovieira/site-vet-do-rim/rulesets` devolve `[]` e `branches/main/protection` devolve 404 "Branch not protected"; tornar o smoke obrigatório segue como decisão do dono, B-02 do plano). Hoje cada cancelamento derruba a execução e exige reexecução manual; quando o ruleset for importado, passa a bloquear o merge.

## Valor

Eliminar o passo que travou (apt) dos 4 checks públicos de E2E (previstos como obrigatórios da `main`), em vez de tentar de novo contra o mesmo espelho. Por construção, a causa dos dois cancelamentos conhecidos deixa de existir nesses 4 checks. O que **não** se afirma agora: "webkit-smoke estável" (só por observação futura).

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

- [x] AC1. **Pré-condições conferidas e registradas em "Medições" antes de mexer no workflow.** O @devops registra: (a) a versão de `@playwright/test` em `web/package-lock.json` (esperado 1.61.1; se for outra, usa a real e a tag da imagem correspondente, e reconsulta o digest); (b) o pedido ao MCR e o cabeçalho `Docker-Content-Digest` para a tag `v<versão>-resolute` (por exemplo `curl -sI -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' https://mcr.microsoft.com/v2/playwright/manifests/v1.61.1-resolute`), comparado com `sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f` (se divergir, usa o que o pedido devolver e anota); (c) as linhas do `ci.yml` dos 4 passos e dos 2 jobs (a numeração pode ter mudado); (d) uma amostra do método da evidência (a contagem de passos de instalação e os 2 cancelamentos), para o @qa reproduzir. **Nenhum `playwright install` é executado no ambiente de desenvolvimento.**
- [x] AC2. **Contêiner nos dois jobs públicos.** `e2e-public` e `e2e-cross-browser` ganham `container:` com `image: mcr.microsoft.com/playwright:v<versão>-resolute@sha256:<64 hex>` (valores do AC1) e `options: --user 1001`. Os `name:` dos jobs, a matriz, `needs: build`, `timeout-minutes`, `env`, `defaults` e a ordem dos demais passos **não mudam**. Sem `--ipc=host`/`--init` (decisão 5). O comentário curto no `ci.yml` aponta o procedimento de troca de versão (AC5).
- [x] AC3. **Sem passo de instalação nos dois jobs públicos.** Os passos "Install Chromium runtime" (de `e2e-public`) e "Install ${{ matrix.browser }} runtime" (de `e2e-cross-browser`) são removidos, junto com o `env: PLAYWRIGHT_BROWSER` que só servia a eles. Nenhum `playwright install`, `cli.js install` nem `install --with-deps` sobra nesses dois jobs. Os testes **não são pulados nem alterados** (nem `web/playwright.config.ts`, `web/tests/e2e-groups.json` ou specs).
- [x] AC4. **Jobs autenticados.** Em `e2e-auth-local` e `e2e-auth-hosted`, o passo `Install Chromium runtime` ganha `timeout-minutes: 20` (decisão 7) e **nada mais** muda (o comando continua `install --with-deps chromium`; o `if: steps.gate.outputs.enabled == 'true'` do local continua). O @devops confirma, lendo o YAML, o motivo de não irem para contêiner (decisão 6) e registra.
- [x] AC5. **Procedimento de manutenção registrado.** Em Dev Notes desta story (preenchido pelo @devops com a saída real) **e** num comentário curto no `ci.yml` junto ao `container:`: quando `@playwright/test` mudar de versão no lockfile, trocar a tag `v<versão>-resolute` **e** o digest no `ci.yml` (os dois jobs), consultando o digest com o pedido do AC1(b). O guardrail (b) do AC6 é o que obriga isso.
- [x] AC6. **Guardrails novos em `web/tests/unit/guardrails/ci-workflows.test.ts`** (texto do `ci.yml`, no estilo do arquivo; sem importar `scripts/`; só `node:*`): (a) `e2e-public` e `e2e-cross-browser` têm `container.image` começando por `mcr.microsoft.com/playwright:v<versão>-resolute@sha256:` seguido de **exatamente 64 hex**; (b) `<versão>` é **igual** à versão de `@playwright/test` lida de `web/package-lock.json` (`packages["node_modules/@playwright/test"].version`), e se divergir a mensagem diz o que fazer ("suba a tag e o digest da imagem em ci.yml, nos dois jobs; consulta do digest no passo AC1(b) da story REL-FIX-002"); (c) `options` desses jobs contém `--user 1001`; (d) nenhum `playwright … install`, `cli.js install` nem `install --with-deps` dentro desses dois jobs; (e) todo passo do `ci.yml` que ainda roda `install --with-deps` tem `timeout-minutes`; (g) os dois jobs usam **exatamente a mesma** `image` (tag e digest; evita atualizar um job e esquecer o outro); (f) os nomes dos jobs seguem intactos pelo teste `AC16/AC20` existente, que continua passando **sem edição**, assim como os demais guardrails (SHA de ação, `permissions` sem escrita, segredo só por `env:`, nenhuma lista de specs à mão).
- [x] AC7. **Prova por mutação.** O @devops aplica **uma por vez** sobre o código final, registra em "Medições" o teste que falhou (por asserção do guardrail, não por erro de sintaxe do YAML) e restaura: (1) trocar a versão da tag (por exemplo `v1.61.0`) → (b); (2) tirar o digest → (a); (3) digest com 63 hex → (a); (4) tirar `--user 1001` → (c); (5) recolocar o passo de instalação num dos dois jobs → (d); (6) tirar o `container` de um dos jobs → (a); (7) tirar o `timeout-minutes` de um passo de instalação autenticado → (e); (8) subir a versão no lockfile de mentira (cópia descartável, sem commitar) → (b); (9) trocar `-resolute` por `-noble` → (a); (10) trocar o digest de **um só** dos dois jobs por outro de 64 hex válido, mesma tag → (g). Mutação que sobreviva: registrada com a razão, e o @qa decide no gate.
- [x] AC8. **Evidência no CI real do PR, lida do log** (cada medida é **uma execução**, dita como tal; sem forçar reexecução só para colher segundo ponto). Nos 4 checks ("E2E Public" e os três "E2E Smoke"): (a) não existe mais passo de instalação nem linha de `apt` ou `Downloading` de navegador; (b) a duração do passo "Initialize containers" em cada job; (c) a duração total de cada job, lado a lado com as medianas históricas medidas pelo orquestrador (E2E Public 273 s; smoke chromium 61 s, firefox 64 s, webkit 107 s; n≈35-38 execuções com sucesso); (d) os mesmos testes passam **na primeira tentativa** (contagem "N passed", sem "flaky"), e o número de testes executados e pulados é **igual** ao da última execução no `main` (comparação registrada); (e) o mesmo conjunto de checks da última execução no `main`, com os mesmos nomes (os 9 obrigatórios do ruleset incluídos); (f) o tempo de pull da imagem (~975 MB comprimidos), **não medido antes**, fica registrado pela primeira vez como medida única; (g) no log de "Initialize containers" de cada job, a referência puxada contém **o mesmo** `sha256:<64 hex>` do `ci.yml` (copiar a linha para "Medições"). As durações de (b), (c) e (f) são **registro**, não critério de aprovação. **Se qualquer um dos 4 checks falhar, ficar "flaky" ou executar/pular um número de testes diferente do `main`, o AC8 não está atendido:** o @devops copia para "Medições" o trecho do log com o erro, investiga e registra a causa raiz **antes** de qualquer ajuste. Ajuste permitido: só caminho, permissão ou variável de ambiente dentro dos dois jobs, explicado em uma frase e coberto pelos guardrails existentes. **Proibido:** `test.skip`/`test.fixme`/`test.only`, remover projeto da matriz, mexer em `retries`/`timeout` de `web/playwright.config.ts`, `continue-on-error`, `--ipc=host`/`--init` sem o log de falha de memória (decisão 5) e voltar a instalar navegador nos dois jobs. Se a causa raiz exigir algo fora disso, a story volta ao @po. **Conferido pelo @qa no CI do PR #42:** run `pull_request` `47583799653`, tentativa 1 (merge de teste `644d7f9` = `e84a1db` sobre `e5db55a`), as 7 condições de merge atendidas (gate, `iteration_3`).
- [x] AC9. **Limites declarados em "Medições", sem afirmar o que não foi verificado.** (1) O comportamento dos testes dentro do contêiner só é conhecido depois da primeira execução no PR (usuário 1001, `HOME`, permissões do cache do npm do `setup-node`, `tar`, artefato, `next start` dentro do contêiner): se algo falhar, **causa raiz antes de qualquer ajuste, nada de pular teste**; (2) tempo de pull não medido antes; (3) "webkit-smoke estável" só por observação futura, mas por construção a causa dos dois cancelamentos conhecidos (apt lento) não existe mais nesses 4 checks; (4) os dois jobs autenticados continuam dependendo do apt e o `timeout-minutes: 20` não os protege da lentez; (5) fontes e bibliotecas da imagem podem diferir das do runner: o repositório **não tem teste de comparação visual** (conferido: nenhum `toHaveScreenshot` nem `toMatchSnapshot` em `web/tests`; só `screenshot: 'only-on-failure'` em `web/playwright.config.ts:49`), então uma diferença de renderização apareceria apenas em testes funcionais ou de acessibilidade (por exemplo `accessibility-axe.spec.ts`, no grupo público); o @devops compara a lista de testes (AC8(d)) e a registra; (6) os dois jobs autenticados **não foram exercitados**.
- [x] AC10. **Gate de saída (raiz do repositório):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com os números reais registrados. Sem mexer em `web/tests/coverage-floor.json`.
- [x] AC11. **Tarefa final para @qa/@po (não é do @devops):** o texto do achado REL-004 em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` precisa ganhar o **segundo cancelamento** (run `47388644139`, tentativa 1, webkit, 2026-12-04) e a medição desta story (evidência 1 a 3). Esta story **não** altera o gate; só registra a pendência. A linha B-04 de `docs/plano-conclusao-2026-12.md` é **reescrita pelo orquestrador depois do merge** (decisão A do @po); o fechamento de B-04 ("webkit-smoke estável") segue o critério da decisão D. **Entregue pelo @qa:** bloco `update_2026_12_05` no REL-004 de `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` (segundo cancelamento, medição, estado depois da story e merge).

## Definição de pronto

AC1 a AC10 marcados com evidência registrada na story: pré-condições (AC1), YAML e guardrails (AC2 a AC6), mutações (AC7), CI real (AC8), limites (AC9) e gates verdes (AC10); o desvio aceito pelo @po (registro em "Decisões do @po"); AC11 entregue ao @qa/@po. "Coberto" ou "estável" sem execução real e sem contagem não conta.

## Acompanhamento (fora do fechamento desta story)

O critério do plano é "webkit-smoke estável", e só se afirma observando execuções futuras. Registrar em "Medições", depois do merge, uma contagem simples ao longo das execuções seguintes de "E2E Smoke (webkit-smoke)": quantas rodadas, quantas falharam e por quê (em particular, qualquer falha de "Initialize containers" ou de pull da imagem, que é a nova dependência externa). O critério e quem confere estão fixados na decisão D do @po (abaixo).

## Tarefas

1. Registrar as pré-condições: versão do lockfile, digest do MCR, linhas do `ci.yml`, amostra do método da evidência — AC1.
2. Escrever os guardrails novos (falhando) em `ci-workflows.test.ts` — AC6.
3. Alterar `e2e-public` e `e2e-cross-browser`: `container:`, remoção do passo de instalação, comentário de manutenção — AC2, AC3, AC5.
4. Acrescentar `timeout-minutes: 20` aos passos de instalação dos dois jobs autenticados — AC4.
5. Conferir que os guardrails passam e que os existentes seguem verdes sem edição; aplicar e registrar as 10 mutações, uma por vez — AC6, AC7.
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
- **Cadeia de suprimentos da imagem.** A imagem (~975 MB, Ubuntu 26.04, Node 24, `git`, `yarn`, navegadores) vem de terceiro (MCR) e fica **fora** do `npm audit` e do SBOM do job "Quality Gates" (que cobrem só as dependências npm de produção). O digest impede troca silenciosa do conteúdo, mas também congela os pacotes do sistema até a próxima troca de versão (sem correção de segurança automática). Contenção: os dois jobs não recebem segredo (só os placeholders públicos de `env`), o workflow segue `permissions: contents: read`, o checkout segue `persist-credentials: false` e os testes só acessam o `next start` local. Nenhuma permissão, segredo ou variável nova entra por esta story.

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

- **Passos e jobs a alterar em `.github/workflows/ci.yml`** (números de hoje; reconferir): `e2e-public` job `:300-304`, passo de instalação `:329-330`; `e2e-cross-browser` job `:360-364`, passo `:398-401`; `e2e-auth-local` job `:428-431`, passo `:474-476`; `e2e-auth-hosted` job `:574-579`, passo `:631-632`. Nos dois públicos o `Restore production build` usa `$RUNNER_TEMP/web-build/web-build.tgz` (`:339`, `:410`) e o relatório JSON usa `${{ runner.temp }}` (`:345`, `:416`): a conferir no contêiner (AC9(1)). Ponto de atenção do @po (hipótese, **não conferida** neste repositório nem na documentação do Playwright): em jobs com `container:`, expressões `${{ ... }}` de caminho do runner podem resolver para o caminho do host e não para o montado no contêiner, enquanto `$RUNNER_TEMP` no shell é o do contêiner; se o artefato ou o relatório JSON "sumirem", comece por aí, dentro das regras do AC8.
- **Como os guardrails existentes leem o YAML:** texto puro (`readFileSync`) com regex, por exemplo `jobNames` (`ci-workflows.test.ts:30-33`, chave de job com 2 espaços e `name:` com 4) e o corte por job do `REL-001` (`:183`, `split(/\n(?=  [A-Za-z0-9_-]+:\n)/)`). Os novos guardrails seguem o mesmo estilo; o lockfile é lido como JSON de texto, sem importar `scripts/` (`guardrails-sem-import.test.ts`).
- **Guardrails existentes que restringem a solução:** `AC22` toda ação por SHA de 40 caracteres (`:77-84`; a imagem do contêiner não é `uses:`, mas é fixada por digest pelo AC6(a)); `AC22` `permissions` sem escrita (`:86-93`); `AC16/AC20` nomes dos jobs = checks do ruleset (`:56-75`; não renomear); `AC22` segredo só por `env:` (`:95-103`); `AC13` nenhuma lista de specs à mão (`:169-177`); `AC12` um `npm run build` e exatamente 2 `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` (`:49-54`); `REL-001` (`:181-194`).
- **Procedimento de troca de versão do Playwright (a ser completado pelo @devops no AC5):** (1) ler a nova versão em `web/package-lock.json`; (2) consultar o digest do índice no MCR, `curl -sI -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' https://mcr.microsoft.com/v2/playwright/manifests/v<versão>-resolute`, campo `Docker-Content-Digest`; (3) trocar tag e digest nos dois jobs do `ci.yml`; (4) rodar `npm test` (o guardrail (b) confere).
- **Dependabot/Renovate:** conferido em `.github/dependabot.yml` (descrição em "Riscos"); não há Renovate (`.github/renovate*` e `renovate*` inexistentes).
- **Teste visual:** nenhum `toHaveScreenshot`/`toMatchSnapshot` em `web/tests`.
- **Fatos da documentação do Playwright 1.61.1** (`microsoft/playwright`, tag `v1.61.1`, commit `39e3553a…`): `docs/src/ci.md:195-222` (job em contêiner, `--user 1001`, sem passo de instalação); `docs/src/docker.md:8, 38, 101, 103, 216-219, 222, 227-230`; `utils/docker/Dockerfile.resolute`.
- **Sem PII e sem segredo.** Nada novo lê variável de ambiente ou segredo; a mudança é de workflow e de teste de texto.
- **Ambiente de desenvolvimento:** `playwright install` proibido; Firefox e WebKit ausentes; Docker e pull da imagem não são exercitados localmente; a prova é o CI do PR.

### Implementação (@devops, 2026-12-05)

- **Caminhos dentro do contêiner (decisão defensiva).** A hipótese do @po (`${{ runner.temp }}` resolvendo para o caminho do host em job com `container:`, enquanto `$RUNNER_TEMP` no shell é o do contêiner) **não foi conferida** nesta rodada (não há Docker nem runner aqui). A solução vale nos dois casos porque quem escreve e quem lê passam a usar a mesma forma, e nenhuma delas é `${{ runner.temp }}`, só nos dois jobs em contêiner:
  - artefato: `actions/download-artifact` com `path: web-build-artifact` (relativo ao workspace; o `working-directory: web` dos `defaults` só vale para `run:`, não para `with:` de ação) e `tar -xzf "../web-build-artifact/web-build.tgz"` no passo que roda em `web/`. Não depende de variável nenhuma;
  - relatório JSON: `PLAYWRIGHT_JSON_REPORT="${RUNNER_TEMP:?}/<arquivo>.json"` definido dentro do próprio `run:` (prefixo de comando POSIX) e lido pelo passo de resumo com `"$RUNNER_TEMP/<arquivo>.json"`. O `:?` falha o passo com mensagem se `RUNNER_TEMP` vier vazio, em vez de gravar em `/`.
  - Por que importa: `web/scripts/e2e-report-summary.mjs` termina com código 0 e escreve "Relatório do Playwright não encontrado: nenhum teste foi executado neste job" quando o arquivo não existe; um relatório gravado num caminho e lido de outro **esconderia** as contagens sem derrubar o job. `web/playwright.config.ts:32-34` passa `PLAYWRIGHT_JSON_REPORT` direto para `outputFile` do reporter `json`; `web/scripts/run-e2e-group.mjs` repassa `process.env` inteiro ao Playwright, então a variável definida como prefixo chega ao reporter.
  - Guardrails existentes conferidos: `AC12` exige exatamente 2 `PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'` (mantidos no `env:` dos passos); `AC22` "segredo só por `env:`" não se aplica (nenhum segredo nesses jobs); `AC13` (lista de specs) intacto. Os jobs `build`, `quality` e os autenticados continuam com `${{ runner.temp }}` como antes.
  - Guardrail novo: nos dois jobs em contêiner não há `${{ runner.temp }}`, o `tar` lê de `../<path do download>` e o arquivo JSON lido pelo resumo é o mesmo definido no `run:`.
- **`matrix.browser` mantido.** Sem o passo de instalação, a chave `browser` da matriz não é mais lida por nenhum passo; fica por causa do AC2 ("a matriz não muda").
- **Procedimento de troca de versão (AC5), com a saída real desta rodada:**
  1. `node -e "console.log(require('./web/package-lock.json').packages['node_modules/@playwright/test'].version)"` (hoje `1.61.1`);
  2. `curl -sS -D - -o m.json -H "Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json" https://mcr.microsoft.com/v2/playwright/manifests/v<versão>-resolute` e anotar `Docker-Content-Digest`; conferir com `sha256sum m.json` (hoje os dois dão `6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f`);
  3. trocar **três pontos**: a tag e o digest em `container.image` dos dois jobs (`e2e-public`, `e2e-cross-browser`) do `ci.yml`, e a entrada `'<versão>': '<digest>'` na tabela `PLAYWRIGHT_IMAGE_DIGESTS` de `web/tests/unit/guardrails/ci-workflows.test.ts` (correção do gate, TEST-RF2-02);
  4. `npm test` na raiz: o guardrail (b) compara tag × lockfile, o (b2) exige que a imagem dos dois jobs seja exatamente `v<versão do lockfile>-resolute@<digest da tabela>`, o (b3) recusa digest repetido entre versões e o (g) exige a mesma imagem nos dois jobs.
  **O que os guardrails garantem e o que não garantem:** garantem a coerência entre lockfile, tag, digest do `ci.yml` e a tabela versionada. **Não** garantem que o digest da tabela é mesmo o do registro para aquela tag: isso só é conferido por quem roda o `curl` do passo 2 e, depois, pela linha `Digest:` do "Initialize containers" no log do CI. Com digest na referência, o Docker ignora a tag e puxa o que o digest diz. (A frase do AC5 "o guardrail (b) do AC6 é o que obriga isso" vale para a tag; o digest depende da tabela e do `curl`.)
  O mesmo procedimento está, resumido, no comentário junto ao `container:` dos dois jobs.
- **AC4, motivo de os autenticados ficarem fora do contêiner, conferido no YAML:** `e2e-auth-local` roda `supabase start` e `supabase db reset --local` (`ci.yml:506-507`), que sobem contêineres no Docker do host; `e2e-auth-hosted` só roda com `needs.e2e-auth-hosted-gate.outputs.enabled == 'true'` (`ci.yml:592-593`), que depende de `vars.E2E_HOSTED_ENABLED`.
- **Conferido por leitura (antes do primeiro push):**
  - `Dockerfile.resolute` (clone `microsoft/playwright`, tag `v1.61.1`, commit `39e3553a4f283a41134d75d7e404484bd9e6865a`): `FROM ubuntu:resolute`; instala `git` e `openssh-client`; `ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`; `playwright-core install --with-deps` sem argumento de navegador; `chmod -R 777 /ms-playwright`; cria `pwuser`. `tar` e `gzip` **não** são instalados pelo Dockerfile; vêm da imagem base do Ubuntu (não conferido no conteúdo da imagem).
  - `docs/src/ci.md:195-222` (mesma tag): exemplo com `container.image` e `options: --user 1001`, `actions/checkout`, `actions/setup-node`, `npm ci` e `npx playwright test`, sem passo de instalação.
  - Passos dos dois jobs depois da mudança: `actions/checkout`, `actions/setup-node` (Node 22.18.0, `cache: npm`), `npm ci`, `actions/download-artifact`, `tar`, `node scripts/run-e2e-group.mjs` (só `node:*` e `scripts/lib/e2e-groups.mjs`; chama `node_modules/@playwright/test/cli.js` com `process.execPath`), `node scripts/e2e-report-summary.mjs` (só `node:fs`) e, em `e2e-public`, `actions/upload-artifact` de `web/playwright-report` (caminho relativo ao workspace; o reporter `html` grava em `playwright-report` no diretório corrente, `docs/src/test-reporters-js.md:224` do Playwright, e o `run-e2e-group.mjs` roda o Playwright com `cwd` em `web/`). O `webServer` do Playwright chama `npm run start` (`next start`). Nenhum passo usa `apt`, `sudo`, `docker` nem ferramenta do runner além de `tar`.
  - No CI (`CI` definido), `localChromiumChannel` é `undefined` (`web/playwright.config.ts:7`): o Chromium usado é o do Playwright (o da imagem), não o canal `chrome`.
- **Só a primeira execução no PR vai dizer** (riscos em Medições, AC9).

### Correções do gate REL-FIX-002 (iteração 1, CONCERNS; @devops, 2026-12-05)

Fonte: `docs/qa/gates/REL-FIX-002-e2e-publicos-no-conteiner-oficial-do-playwright.yml`. Não tratados aqui, por decisão do orquestrador: TEST-RF2-05 e PERF-RF2-06 (backlog/acompanhamento), REQ-RF2-09 (status, do @po/@qa) e REQ-RF2-01 (AC8 no PR).

- **MNT-RF2-03 (shell).** `defaults.run.shell: bash` nos dois jobs em contêiner, com `working-directory: web` mantido como primeira chave de `defaults.run` (assim o regex do guardrail antigo REL-001, que procura `run:` seguido de `working-directory: web`, continua reconhecendo esses jobs). Guardrail novo exige `shell: bash` e `working-directory: web`. **bash na imagem, conferido no registro (sem Docker):** manifesto amd64 `sha256:e12c0e7c…` (sha256 do corpo igual); `config` `sha256:07f4fb07…` (`Cmd: ["/bin/bash"]`, `Env` com `PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`; a 1ª camada é a base Ubuntu 26.04, "rockcraft"); camada base `sha256:b2023071…` (39,9 MB, sha256 do arquivo igual) listada com `tar -tzv`: `usr/bin/bash`, `usr/bin/dash`, `usr/bin/sh -> dash`, `usr/bin/tar`, `usr/bin/gzip`, `bin -> usr/bin`. As outras 4 camadas foram listadas (2 delas em fluxo, sem conferir o sha256 do download): nenhuma tem *whiteout* (`.wh.`) de `bash`, `tar` ou `gzip` em `usr/bin`. Pelo `Dockerfile.resolute`, nada remove o bash. Como o bash existe na imagem, o `sh -e {0}` do log não se explica por falta dele; o motivo exato da escolha do runner não foi conferido. Que os passos rodam de fato em bash, **só o próximo CI confirma** (linha `shell:` com `bash` no log de cada `run:`).
- **TEST-RF2-02 (digest).** Tabela `PLAYWRIGHT_IMAGE_DIGESTS` no arquivo de guardrails, hoje `'1.61.1': 'sha256:6b3d024e…ef7f'` (o digest do AC1(b)). Guardrail (b2): (i) a versão do lockfile tem entrada (senão a mensagem ensina o `curl` e manda acrescentar a entrada e trocar tag e digest); (ii) a imagem dos dois jobs é exatamente `mcr.microsoft.com/playwright:v<versão do lockfile>-resolute@<digest da tabela>`. Guardrail (b3): nenhum digest repetido entre versões. Ver "O que os guardrails garantem" no procedimento acima. Comentário do `ci.yml` atualizado com os três pontos.
- **TEST-RF2-04 (options).** O guardrail (c) passou a exigir `options` **exatamente** `--user 1001`.
- **DOC-RF2-07 (números).** Corrigido em Medições, AC1(d). O número da seção "Evidência medida" e do Change Log 0.3 (texto do @sm) fica como está; vale a correção do gate: 152 passos executados, 131 em até 45 s.
- **SEC-RF2-08 (socket do Docker).** O runner monta `/var/run/docker.sock` no contêiner do job por conta própria, sem nada no `ci.yml` pedir: no run `47580234517`, o `docker create` do "Initialize containers" traz `-v "/var/run/docker.sock":"/var/run/docker.sock"` (linha 73 do log do job `145863095382`, 23:04:04.058Z; linha 72 dos jobs `145863095369`, 23:04:04.213Z, `145863095949`, 23:04:06.232Z, e `145863095431`, 23:04:03.960Z). Não é piora: antes, o mesmo código (`npm ci`, Playwright, `next start`) rodava direto na VM, com o usuário do runner, que nos runners hospedados tem `sudo` sem senha (era o que o `apt` do `install --with-deps` usava; documentação do GitHub, não reconferida nesta rodada). Se o uid 1001 dentro do contêiner consegue usar o socket não foi conferido. Nenhuma ação de código.
- **MNT-RF2-10 (`matrix.browser`).** Mantido (AC2), com comentário de uma linha na matriz: não é mais lido por nenhum passo e fica como rótulo.

## Testing

- **Guardrails (`ci-workflows.test.ts`):** AC6(a)-(e), com a prova por mutação do AC7 (cada sabotagem falha por asserção, não por sintaxe). Os guardrails existentes seguem verdes sem edição.
- **CI real:** AC8, lido do log do PR (uma execução, dita como tal).
- **Gates de saída:** `npm run lint`, `npm run typecheck`, `npm test` na raiz.

## Decisões do @po (2026-12-05)

**A. Desvio do plano: ACEITO.** O próprio REL-004 lista o contêiner oficial fixado por digest como a forma de "eliminar o apt" (`ITER-004-testes-e-ci-de-verdade.yml:374-380`), e a medição mostra que o tempo perdido está no download do apt, que nem retry nem cache atacam. A linha B-04 de `docs/plano-conclusao-2026-12.md` (hoje "timeout, retry e cache") **precisa ser reescrita quando a story fechar**, para descrever o que foi entregue (contêiner nos 4 checks públicos, `timeout-minutes` nos 2 autenticados, critério da decisão D); quem atualiza é o **orquestrador, depois do merge**.

**B. `timeout-minutes: 20` nos passos de instalação dos jobs autenticados: ACEITO.** 1200 s cobrem o maior sucesso histórico (931 s, conferido pelo @po no job `143815267143`: passo de 21:54:04 a 22:09:35, "Fetched 54.4 MB in 15min 15s") com 269 s de folga e deixam 20 dos 40 min do job para o restante; um valor menor (por exemplo os 6-8 min sugeridos no REL-004) reprovaria sucessos reais e não há dado de que nova tentativa seria mais rápida.

**C. Falta de ecossistema `docker` no Dependabot: vira ITEM DE BACKLOG** (não bloqueia esta story; a falha do guardrail (b) é clara e intencional). Custo real: `@playwright/test` cai no grupo `development-minor-patch` de `/web`, então um PR agrupado que suba o Playwright reprova inteiro e segura as outras atualizações de desenvolvimento até a troca manual. Não conferido: se o ecossistema `docker` do Dependabot lê `container.image` de workflow; por isso a linha pede avaliação, não a configuração pronta. Texto pronto para o plano (o @po **não** editou o plano):

> `| B-xx | Atualização da imagem do Playwright no CI junto com o pacote: avaliar o ecossistema do Dependabot (ou Renovate) que atualize tag e digest de \`container.image\` em \`.github/workflows/ci.yml\` no mesmo PR do \`@playwright/test\`; no mínimo, tirar \`@playwright/test\` do grupo \`development-minor-patch\` para que o PR dele venha sozinho e não segure o grupo (origem: REL-FIX-002, decisão C do @po) | \`@devops\` | REL-FIX-002 | 0,5 d | Uma atualização do Playwright chega num PR que troca pacote, tag e digest juntos com os guardrails verdes, ou o procedimento manual do AC5 está no runbook e o PR do Playwright vem isolado |`

**D. Critério de fechamento do B-04 ("webkit-smoke estável").** Contam as **30 primeiras execuções de "E2E Smoke (webkit-smoke)", tentativa 1, depois do merge** (qualquer evento do `ci.yml`): B-04 fecha com **zero** falha ou cancelamento causado por provisionamento de navegador (passo "Initialize containers", pull da imagem, "Executable doesn't exist" ou cancelamento pelo limite do job antes dos testes). Falha de teste de outra natureza é registrada com o link e triada para B-06/A-09, sem contar a favor nem contra o B-04. Uma falha de provisionamento zera a contagem e devolve o assunto ao @po. Quem confere: o @devops coleta pelo mesmo método do AC1(d) (`gh api .../runs` e `.../jobs?filter=all`) e registra em "Medições"; o @qa reconfere uma amostra; o @po declara o fechamento; o orquestrador atualiza a linha B-04. Justificativa: a prova principal é por construção (o passo que travou deixa de existir); as 30 execuções verificam a dependência nova (MCR). Não é prova estatística: com a taxa antiga (~2 cancelamentos em ~35-38 execuções, número do orquestrador, não conferido), 30 execuções limpas por acaso teriam ~21% de chance.

**Ajustes do @po nesta validação:** correção do "Problema" (ruleset versionado, mas não importado no GitHub); AC6(g) e mutação (10) para os dois jobs usarem a mesma imagem; AC8(g) (digest lido no log de "Initialize containers") e o procedimento obrigatório quando um teste se comporta diferente no contêiner (causa raiz primeiro, ajustes permitidos e proibições); risco de cadeia de suprimentos da imagem; hipótese de caminhos `${{ ... }}` em contêiner nas Dev Notes (marcada como não conferida); AC11 e "Acompanhamento" ligados às decisões A e D.

**Conferido pelo @po em 2026-12-05:** linha B-04 do plano e REL-004 do gate (incluindo a `suggested_action` inteira); job `145236226857` (run `47388644139`, tentativa 1, "E2E Smoke (webkit-smoke)") com o passo "Install webkit runtime" de 17:36:46 a 17:56:36, `cancelled`, e tentativa 2 com o mesmo passo em 63 s; job `143547095229` (run `46905488168`, tentativa 1) `cancelled` no passo de instalação (14:42:42 a 15:02:31) — o gate registra nele o espelho `us-west-2.ec2.archive.ubuntu.com`, não o `azure`, ou seja, a lentidão já apareceu em dois espelhos; log do job `143815267143` (firefox, 931 s, suítes `resolute` no `azure.archive.ubuntu.com`, download do Firefox em ~4 s); citações de `docs/src/ci.md:195-222`, `docs/src/docker.md:8, 38, 101, 103, 216-219, 222, 227-230` e `utils/docker/Dockerfile.resolute` na tag `v1.61.1` (commit `39e3553a…`), todas batem com o texto; digest do índice `v1.61.1-resolute` no MCR (`Docker-Content-Digest` = `sha256:6b3d024e…ef7f`, igual ao sha256 do corpo), entrada amd64 `sha256:e12c0e7c…` com 5 camadas e ~974,7 MB; `@playwright/test` 1.61.1 em `web/package-lock.json:1776-1777` (`^1.61.1` no `package.json`); `.github/dependabot.yml` sem `docker` e sem Renovate; nenhum `toHaveScreenshot`/`toMatchSnapshot` em `web/tests`; linhas do `ci.yml` citadas no "Problema" e nas Dev Notes; trecho do `coreBundle.js` com `apt-get update` e `installDeps`.

**Não conferido pelo @po:** a contagem completa (190 passos, distribuição por faixa, os 5 sucessos lentos além do de 931 s) e as medianas históricas de duração dos jobs (n≈35-38); o uid do usuário do runner (1001) além do exemplo oficial; o comportamento dos testes dentro do contêiner (só no PR).

## File List

| Arquivo | Mudança |
|---|---|
| `.github/workflows/ci.yml` | `container:` (imagem por tag e digest, `--user 1001`) em `e2e-public` e `e2e-cross-browser`; passos de instalação removidos; artefato em caminho relativo ao workspace e `PLAYWRIGHT_JSON_REPORT` no `run:`; `timeout-minutes: 20` nos passos de instalação dos jobs autenticados; comentário de manutenção (três pontos da troca de versão); `defaults.run.shell: bash` nos dois jobs em contêiner; comentário sobre `matrix.browser` |
| `web/tests/unit/guardrails/ci-workflows.test.ts` | 10 guardrails novos REL-FIX-002: (a), (b), (b2) e (b3) com a tabela `PLAYWRIGHT_IMAGE_DIGESTS`, (c) com `options` exato, (d), (e), (g), caminhos no contêiner e `shell: bash` |
| `docs/stories/REL-FIX-002.instalacao-de-navegador-do-ci-com-timeout-retry-e-cache.md` | Dev Notes ("Implementação"), Medições, Dev Agent Record, File List, Change Log, checkboxes |

## Medições

Registros do @devops em 2026-12-05 (implementação; cada item é uma execução nesta rodada, com o comando e a saída).

### AC1 — pré-condições (antes de mexer no workflow)

- **(a) Versão do pacote.** `grep -n -A1 '"node_modules/@playwright/test"' web/package-lock.json` → `1776: "node_modules/@playwright/test": {` / `1777: "version": "1.61.1"`. `playwright` e `playwright-core` também `1.61.1` (`web/package-lock.json:8189-8190` e `:8208-8209`).
- **(b) Digest no MCR.** `curl -sS -D headers.txt -o m.json -H "Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json" https://mcr.microsoft.com/v2/playwright/manifests/v1.61.1-resolute` → `HTTP/2 200`, `content-type: application/vnd.docker.distribution.manifest.list.v2+json`, `docker-content-digest: sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f`; `sha256sum m.json` → `6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f`. **Igual** ao valor esperado. Entradas do índice: `sha256:e12c0e7ccbb1ab2193f58fa419b5554ba6ea0ed32ca00ccec12fdd703ee6c8cc` (linux/amd64) e `sha256:c695f09e465df5ba311b6ed4150734a5f66148861f42cc56d86f78472530cd28` (linux/arm64).
- **(c) Linhas do `ci.yml` antes da mudança** (`git show HEAD~1:.github/workflows/ci.yml`, commit pai do da implementação): `e2e-public` `:300`, instalação `:329-330`; `e2e-cross-browser` `:360`, instalação `:398-401`; `e2e-auth-local` `:428`, instalação `:474-476`; `e2e-auth-hosted` `:574`, instalação `:631-632` (iguais às da story). **Depois:** `e2e-public` `:300`, `container:` `:312-314`; `e2e-cross-browser` `:368`, `container:` `:380-382`; `e2e-auth-local` `:442`, passo `:489-492` (`timeout-minutes: 20` em `:491`); `e2e-auth-hosted` `:590`, passo `:648-650` (`timeout-minutes: 20` em `:649`).
- **(d) Amostra do método da evidência** (`gh api`, só leitura): `repos/acastrovieira/site-vet-do-rim/actions/runs/47388644139/attempts/1/jobs` → job `145236226857` "E2E Smoke (webkit-smoke)" `cancelled`, passo "Install webkit runtime" de `2026-12-04T17:36:46Z` a `17:56:36Z`, `cancelled`; `.../runs/46905488168/attempts/1/jobs` → job `143547095229` "E2E Smoke (webkit-smoke)" `cancelled`, "Install webkit runtime" de `2026-12-02T14:42:42Z` a `15:02:31Z`, `cancelled`; `.../actions/jobs/143815267143` → "E2E Smoke (firefox-smoke)" `success`, "Install firefox runtime" de `21:54:04Z` a `22:09:35Z` (931 s). A contagem completa **não** foi refeita pelo @devops. O @qa a refez no gate (DOC-RF2-07): os "190 passos" e "169 em até 45 s" da seção "Evidência medida" (texto do @sm, não reescrito aqui) contam 38 passos "Install Chromium runtime" do job autenticado local que foram pulados (`skipped`); executados de fato foram **152**, com **131** em até 45 s; a cauda (7 lentos, 2 cancelados no limite, 5 sucessos de 423 a 931 s) não muda.
- Nenhum `playwright install` foi executado.

### AC7 — prova por mutação (uma por vez, só `web/tests/unit/guardrails/ci-workflows.test.ts`)

Linha de base no código final: `# pass 20`, `# fail 0` (13 existentes + 7 novos). Cada sabotagem foi aplicada sobre o `ci.yml` commitado, o arquivo de guardrails rodado com `node --experimental-strip-types --test`, contado com `grep -E "^# (pass|fail)"`, e o `ci.yml` restaurado com `git checkout --`; `git diff --stat` vazio depois de cada uma. Todas as falhas são de asserção (o guardrail lê texto; nenhum `SyntaxError`/erro de parser na saída).

| # | Sabotagem | Resultado | Teste(s) que falharam |
|---|---|---|---|
| 1 | tag `v1.61.1` → `v1.61.0` (nos dois jobs) | pass 19 / fail 1 | (b) |
| 2 | sem `@sha256:<digest>` (nos dois) | pass 18 / fail 2 | (a), (b) |
| 3 | digest com 63 hex (nos dois) | pass 18 / fail 2 | (a), (b) |
| 4 | sem `options: --user 1001` (`e2e-public`) | pass 19 / fail 1 | (c) |
| 5 | passo "Install ${{ matrix.browser }} runtime" de volta (`e2e-cross-browser`) | pass 18 / fail 2 | (d), (e) |
| 6 | sem `container:` (`e2e-public`) | pass 16 / fail 4 | (a), (b), (c), (g) |
| 7 | sem `timeout-minutes` no "Install Chromium runtime" de `e2e-auth-hosted` | pass 19 / fail 1 | (e) |
| 8 | lockfile com `@playwright/test` `1.62.0` (cópia descartável, ver abaixo) | pass 19 / fail 1 | (b), mensagem: "e2e-public: imagem v1.61.1 diferente de @playwright/test 1.62.0 em web/package-lock.json. Suba a tag e o digest da imagem em ci.yml, nos dois jobs; consulta do digest no passo AC1(b) da story REL-FIX-002." |
| 9 | `-resolute` → `-noble` (nos dois) | pass 18 / fail 2 | (a), (b) |
| 10 | digest só do `e2e-cross-browser` trocado por outro de 64 hex (`e12c0e7c…`, mesma tag) | pass 19 / fail 1 | (g) |
| 11 | mistura de volta em `e2e-public`: `path: ${{ runner.temp }}/web-build`, `tar` de `$RUNNER_TEMP/...` e `PLAYWRIGHT_JSON_REPORT: ${{ runner.temp }}/...` no `env:` | pass 19 / fail 1 | "jobs em contêiner sem ${{ runner.temp }}…" |
| 11b | só `PLAYWRIGHT_JSON_REPORT: ${{ runner.temp }}/e2e-smoke.json` no `env:` de `e2e-cross-browser` | pass 19 / fail 1 | "jobs em contêiner sem ${{ runner.temp }}…" |
| 11c | `tar` de `e2e-cross-browser` lendo `../web-build/web-build.tgz` (caminho relativo diferente do download) | pass 19 / fail 1 | "jobs em contêiner sem ${{ runner.temp }}…" |

Nenhuma mutação sobreviveu. Mutação 8: para não tocar o `web/package-lock.json` do repositório, o teste rodou numa cópia mínima fora do repositório (os arquivos que ele lê: `.github/workflows/`, `.github/rulesets/`, `docs/runbooks/iter-004-ativacao-ci-staging.md`, `web/scripts/lib/db-types.mjs`, `web/scripts/predeploy-check.mjs`, o próprio teste e o lockfile com a versão alterada). Controle: a mesma cópia com o lockfile original dá `# pass 20`, `# fail 0`; `git diff --stat -- web/package-lock.json` vazio.

**Rodada 2 (correções do gate, 2026-12-05), sobre o commit `6728f81`.** Base: `# pass 23`, `# fail 0` (13 antigos + 10 novos). Mesmo método: uma sabotagem por vez; `ci.yml`/arquivo de guardrails restaurados com `git checkout --` e `git diff --stat` vazio depois de cada uma; as que mexem no lockfile rodaram numa cópia mínima fora do repositório (controle da cópia: 23/0; `git status` do repositório vazio). As 12 da rodada 1 foram refeitas (a 11b, que só mexia no `env:`, não foi repetida).

| # | Sabotagem | Resultado | Teste(s) que falharam |
|---|---|---|---|
| 1 | tag `v1.61.0` | 21/2 | (b), (b2) |
| 2 | sem digest | 20/3 | (a), (b), (b2) |
| 3 | digest com 63 hex | 20/3 | (a), (b), (b2) |
| 4 | sem `options` (`e2e-public`) | 22/1 | (c) |
| 5 | instalação de volta (`e2e-cross-browser`) | 21/2 | (d), (e) |
| 6 | sem `container` (`e2e-public`) | 18/5 | (a), (b), (c), (g), (b2) |
| 7 | sem `timeout-minutes` (`e2e-auth-hosted`) | 22/1 | (e) |
| 8 | lockfile `1.62.0` sem entrada na tabela (cópia) | 21/2 | (b), (b2) |
| 9 | `-noble` no lugar de `-resolute` | 20/3 | (a), (b), (b2) |
| 10 | digest de outro manifesto só no `e2e-cross-browser` | 21/2 | (g), (b2) |
| 11 | mistura `${{ runner.temp }}` de volta (`e2e-public`) | 22/1 | caminhos no contêiner |
| 11c | `tar` de outro caminho relativo | 22/1 | caminhos no contêiner |
| N1 | Q3 do @qa: tag `v1.61.1-resolute` com o digest do `-noble` (`sha256:5b8f294a…7e48`), nos dois | 22/1 | (b2) |
| N2 | lockfile e tag `1.62.0`, digest antigo, sem entrada na tabela (cópia) | 22/1 | (b2) |
| N3 | entrada `1.62.0` na tabela copiando o digest da `1.61.1` | 22/1 | (b3) |
| N4 | sem `shell: bash` (`e2e-cross-browser`) | 22/1 | `defaults.run.shell: bash` |
| N5 | `shell: sh` (`e2e-public`) | 22/1 | `defaults.run.shell: bash` |
| N6 | `options: --user 1001 --privileged` (`e2e-public`) | 22/1 | (c) |
| N7 | `options: --user 1001 --user 0` (`e2e-cross-browser`) | 22/1 | (c) |

Nenhuma sobreviveu. Na primeira tentativa, a N5 "sobreviveu" por erro do meu script de mutação: o primeiro `        shell: bash` do `ci.yml` é o do job `edge-contract`, não o de `e2e-public`. Com o alvo corrigido (a linha do comentário junto ao `shell`), a N4 e a N5 morrem. A N4 da primeira tentativa também tinha atingido o job errado (`e2e-public` em vez de `e2e-cross-browser`) e falhou no mesmo teste.

### AC8 — CI real do PR

**Origem da evidência: `workflow_dispatch` na branch, não PR.** O orquestrador enviou a branch e disparou o workflow manualmente; não há PR aberto. É a mesma definição de workflow (`.github/workflows/ci.yml`) no mesmo commit da implementação, mas **não** é "o CI do PR" que o AC8 pede. O PR, quando aberto, dará uma segunda execução, que precisa ser conferida pelo mesmo método **antes do merge**. Tudo abaixo é **uma execução**, reconferida pelo @devops em 2026-12-05 por `gh api` (só leitura; nenhum push, PR ou reexecução).

- **Execução medida:** `gh api repos/acastrovieira/site-vet-do-rim/actions/runs/47580234517` → `event: workflow_dispatch`, `head_branch: claude/modest-dijkstra-56jew1`, `head_sha: 94403002cfe6b623e53c45163751ce20ad09597e` (commit `9440300`, que contém `ab9495f`), `run_attempt: 1`, `conclusion: success`. Jobs em contêiner: `145863095382` (E2E Public), `145863095369` (chromium-tablet-smoke), `145863095949` (firefox-smoke), `145863095431` (webkit-smoke), todos `success` na tentativa 1. Passos por `.../actions/jobs/<id>`, log por `.../actions/jobs/<id>/logs`.
- **Referência "antes":** última execução no `main`, run `47577443408` (`push`, head `e5db55a`, tentativa 1, `success`); jobs `145854121153` (E2E Public), `145854121125` (chromium), `145854121120` (firefox), `145854121118` (webkit). Observação: os jobs `145852222955`/`145852222998`/`145852222973`/`145852223033` indicados como referência pertencem ao run `47576833368` (`pull_request`, head `134a590`), não ao run do `main`; usei os do `main`, como o AC8 pede. No run `47576833368`, o E2E Public também tem `| 169 | 0 | 0 | 4 |`.

| Item | Medido (uma execução) | Situação |
|---|---|---|
| (a) sem instalação, `apt` ou download de navegador | Passos dos 4 jobs: Set up job, Initialize containers, Checkout, Setup Node.js 22, Install dependencies, Download production build, Restore production build, Run…, Publish…, (Upload Playwright report, `skipped`, só no Public), Post…, Stop containers, Complete job. Nenhum "Install … runtime". `grep -ciE "downloading\|apt-get\|Fetched\|Get:[0-9]"` nos 4 logs: 1 ocorrência em cada, todas "Downloading single artifact" (o `web-build`), nenhuma de `apt` ou de navegador. Na referência do `main` (webkit) há `Get:1 file:/etc/apt/apt-mirrors.txt` e a lista de pacotes do `apt`. | atendido |
| (b) "Initialize containers" | Public 19 s; chromium 27 s; firefox 27 s; webkit 19 s | registro |
| (c) duração total do job | Public 317 s; chromium 68 s; firefox 74 s; webkit 98 s. `main` (`47577443408`): 310 s; 48 s; 48 s; 92 s. Medianas históricas do orquestrador (não reconferidas): 273 s; 61 s; 64 s; 107 s. O passo de testes do Public levou 264 s (`main`: 262 s); a diferença do total está fora do passo de testes (no lugar do "Install Chromium runtime" de 20 s do `main` entram "Initialize containers" de 19 s, "Stop containers" e o "Post Setup Node.js 22" de 7 s, que salva o cache). | registro |
| (d) mesmos testes, primeira tentativa | Public: "Running 173 tests", "169 passed", "4 skipped", resumo `\| 169 \| 0 \| 0 \| 4 \|` (ok, falhos, instáveis, pulados) = `main` idêntico. Os 4 pulados são os mesmos (`diff` vazio das listas do resumo: 4 casos autenticados de `auth.spec.ts`). Smoke: "Running 3 tests", "3 passed", `\| 3 \| 0 \| 0 \| 0 \|` nos três = `main` idêntico. `grep -ciE "flaky\|retry #"`: 0 nos 4 logs. | atendido |
| (e) mesmo conjunto de checks | `diff` dos nomes de job do run `47580234517` × `47577443408`: vazio (12 jobs, mesmos nomes). Os 9 do ruleset: 9 `success`. | atendido |
| (f) tempo de pull da imagem | Do `docker pull` ao "Status: Downloaded newer image": Public 15,3 s; chromium 16,2 s; firefox 16,8 s; webkit 15,2 s (5 camadas, imagem não estava no runner). | registro, primeira medida |
| (g) digest no log | Nos 4 logs: `##[command]/usr/bin/docker pull mcr.microsoft.com/playwright:v1.61.1-resolute@sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f` e `Digest: sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f`, igual ao `ci.yml`. | atendido |

**Riscos de "só o PR vai dizer" (AC9(1)), o que esta execução respondeu:**
1. **uid 1001:** o `docker create` leva `--user 1001`; checkout, `setup-node`, `npm ci`, `tar`, Playwright e `next start` rodaram sem erro e não há `EACCES`/"permission denied" nos 4 logs. O uid do usuário do runner não aparece no log; a resposta é empírica (funcionou), não a leitura do uid.
2. **`setup-node` no contêiner:** funcionou. Baixou o Node 22.18.0 ("Attempting to download 22.18.0…", tool cache montado em `/__t`), `npm config get cache` = `/github/home/.npm`. Nos 4 jobs: "npm cache is not found" (cache do npm não restaurado nesta execução; o chromium salvou a chave `node-cache-Linux-x64-npm-4ee4fa7b…`). A causa do cache miss não foi investigada. Custo visto: "Install dependencies" de 12 a 16 s (`main`: 10 a 13 s).
3. **`--ipc=host`:** nenhuma queda de navegador nesta execução (sem "Target crashed"/"out of memory" no log). Uma execução não exclui o risco; a contingência da decisão 5 continua.
4. **Fontes e bibliotecas:** mesmas contagens do `main` nos 4 checks, incluindo o grupo público com `accessibility-axe.spec.ts`. Nenhuma diferença de renderização apareceu nesta execução.
5. **`tar`:** existe na imagem (`/usr/bin/tar`, usado pelo `setup-node`); "Restore production build" passou.
6. **Caminhos:** o `docker create` monta o temp do host em outro caminho (`-v "/home/runner/work/_temp":"/__w/_temp"`, workspace em `/__w`), ou seja, os dois caminhos diferem de fato. O valor de `${{ runner.temp }}` em si não foi observado (o workflow novo não o usa). O relatório JSON foi escrito e lido no mesmo lugar: o resumo publicou as contagens, sem "Relatório do Playwright não encontrado".
7. **Novo, não previsto:** no contêiner, o shell padrão dos passos `run:` é `sh -e {0}` (no runner é `bash`). Os comandos dos dois jobs são POSIX e passaram. Qualquer `run:` futuro nesses jobs que use sintaxe de bash precisa declarar `shell: bash`.

**Continua sem prova:** estabilidade ao longo do tempo (decisão D do @po: 30 execuções do webkit-smoke, tentativa 1, depois do merge); os dois jobs autenticados (dormentes: "E2E Authenticated (local)" terminou em 5 s pelo gate, "(hosted)" `skipped`); o tempo de pull em dias ruins do MCR (só uma medida, de ~15-17 s); a execução do PR.

**Checkbox do AC8 não marcado:** os itens (a), (d), (e) e (g) fecharam, e (b), (c) e (f) estão registrados, mas na execução por `workflow_dispatch`, não no CI do PR, como o AC8 exige. Falta conferir a execução do PR antes do merge.

### AC9 — limites (o que esta rodada NÃO verificou)

1. Comportamento dentro do contêiner: só a primeira execução no PR diz. Riscos, do mais provável ao menos provável, com o que olhar no log:
   1. **Permissão como `--user 1001`.** O workspace (`/__w`), o `HOME` e o diretório de ferramentas montados pelo runner pertencem ao usuário do runner do host; o exemplo oficial usa 1001, mas o uid do runner deste repositório **não foi conferido**. Sintoma: `EACCES` no `actions/checkout`, no `setup-node` (download do Node 22.18.0 ou cache do npm em `~/.npm`) ou no `npm ci`.
   2. **`actions/setup-node` dentro do contêiner** (download/descompactação do Node 22.18.0 para o tool cache montado e restauração do cache `npm`): nunca exercitado neste repositório.
   3. **`next start` e Chromium no contêiner sem `--ipc=host`** (`/dev/shm` padrão do Docker): contingência da decisão 5, só com log de falha de memória.
   4. **Fontes e bibliotecas da imagem diferentes das do runner**: só testes funcionais e de acessibilidade detectariam (sem teste visual, AC9(5)); comparar contagens no AC8(d).
   5. **`tar`/`gzip` ausentes na imagem**: improvável (vêm da base Ubuntu), não conferido no conteúdo da imagem.
   6. **Caminhos**: tratados de forma defensiva (Dev Notes, "Implementação"); se `RUNNER_TEMP` vier vazio, o passo falha com mensagem do `:?`.
2. Tempo de pull da imagem (~975 MB comprimidos) nunca medido.
3. "webkit-smoke estável" só por observação futura (decisão D).
4. Os jobs autenticados continuam no apt; `timeout-minutes: 20` só faz o passo falhar cedo.
5. Sem teste de comparação visual no repositório (`toHaveScreenshot`/`toMatchSnapshot`: o @po conferiu; não reconferido nesta rodada).
6. Os jobs autenticados não foram exercitados.
7. YAML: validado só com o parser `yaml` 2.9.0 de `web/node_modules` (`parseDocument`: 0 erros, 0 avisos; estrutura dos 4 jobs impressa e conferida). `actionlint` não está instalado; a validação de esquema do GitHub Actions só acontece no PR.

### AC10 — gates de saída (raiz, depois do commit da implementação)

- `npm run lint` → código 0, sem saída de erro.
- `npm run typecheck` → código 0.
- `npm test` → código 0: 89 arquivos, `tests 951`, `pass 951`, `fail 0`, `skipped 0`; "Piso de cobertura: OK." (`web/tests/coverage-floor.json` não mexido). O arquivo de guardrails passou de 13 para 20 testes.
- **Rodada 2 (correções do gate, commit `6728f81`):** `npm run lint` código 0; `npm run typecheck` código 0; `npm test` código 0, 89 arquivos, `tests 954`, `pass 954`, `fail 0`, `skipped 0`, "Piso de cobertura: OK." (arquivo de guardrails: 23 testes). YAML: `yaml` 2.9.0, `parseDocument` com 0 erros e 0 avisos; `defaults` e `container` dos dois jobs conferidos no objeto. `check:predeploy` não foi refeito nesta rodada.
- `npm run check:predeploy` (rodada 1) → código 0, "Predeploy check completed.": verificações de cadeia de suprimentos, migrations, Edge, auditoria de dependências (com rede, pelo proxy do ambiente), lint, typecheck, `npm test` (951/951), `npm run build` e o grupo E2E `public` (`173` testes: `169 passed`, `4 skipped`, 4,1 min). Ressalva: esse E2E local roda **fora** do contêiner, com o Google Chrome do ambiente (canal `chrome`, porque `CI` não está definido); não prova nada sobre a imagem, só que os specs e o build seguem verdes.

### Decisão D: contagem do "E2E Smoke (webkit-smoke)" depois do merge (parcial)

Registro do @devops em 2026-12-06, pelo método do AC1(d) (`gh api …/runs` e `…/runs/<id>/attempts/1/jobs`). Contam todas as execuções do `ci.yml` criadas a partir do merge do PR #42 (`5a0e4ea`), qualquer evento, tentativa 1.

- **30 de 30** execuções contadas (18 na primeira coleta, mais 8 na coleta de 2026-12-06 depois do merge do PR #50, mais 2 depois do merge do PR #51 e mais 2 com o PR #52): em todas, "E2E Smoke (webkit-smoke)" terminou em `success` na tentativa 1 e o passo "Initialize containers" em `success` (19 a 40 s no webkit). **Zero** falha ou cancelamento por provisionamento de navegador.
- Ids, em ordem: `47585126165`, `47588917854`, `47589751805`, `47590397848`, `47591042912`, `47591690797`, `47594186889`, `47594647590`, `47595504201`, `47595943733`, `47596141296`, `47596492451`, `47598416139`, `47637569053`, `47638096437`, `47638793547`, `47639466064`, `47640048554`, `47643686062`, `47644433969`, `47645267270`, `47645478683`, `47645998402`, `47646400567`, `47647351502`, `47648162991`, `47654389393`, `47655191098`, `47665831137`, `47666514932`.
- Falha de outra natureza no webkit, que não conta a favor nem contra: no `47598416139`, 1 teste repetido, sabotagem proposital da `REL-FIX-006` (desfeita antes do PR #46); no `47646400567`, 1 teste repetido, sabotagem proposital da `REL-FIX-007` (desfeita antes do PR #50). O run `47645998402` terminou vermelho por outro job ("Database Types", porta 54322 em uso ao subir o Postgres local; B-34 do plano); nele o webkit terminou em `success` na tentativa 1 e conta normalmente. A tentativa 2 desse run (repetição só do job que falhou, cancelada) não entra na contagem.
- Tempos por execução: seção "Medições (PERF-RF2-06)" da story `REL-FIX-004` (mesmos ids).
- A amostra das 30 primeiras execuções está completa, com zero falha de provisionamento. O @qa ainda não reconferiu a amostra e o @po ainda não declarou o fechamento: **B-04 segue aberta até essa conferência**. Execuções posteriores (a partir da 31ª, entre elas as 8 dos PRs #53 a #60 abertos pelo Dependabot em 2026-12-06) não entram no critério.

**Reconferência do @qa (2026-12-06).** Lista refeita de forma independente pela API (`…/workflows/ci.yml/runs?created=>=2026-12-05T23:57:08Z`, data do commit `5a0e4ea`, ordenada por `created_at`; a 1ª é o push do próprio merge, como no método acima). Os 30 ids são os mesmos e na mesma ordem. Em `…/attempts/1/jobs`, "E2E Smoke (webkit-smoke)" existe nas 30, em `success`, com todos os passos em `success`/`skipped`; "Initialize containers" em `success` (19 a 40 s, iguais à tabela da `REL-FIX-004`); nenhum passo de instalação de navegador. Zero falha de provisionamento. `47598416139` e `47646400567`: 1 flaky e 2 passed no webkit (anotação do Playwright); `47645998402`: webkit `success` na tentativa 1, "Database Types" em falha, tentativa 2 só desse job (cancelada). **Critério da decisão D atendido.** Detalhes e o que não foi conferido: bloco `reconferencia_decisao_d` do gate. O fechamento do B-04 é do @po.

**Fechamento da decisão D pelo @po (2026-12-06). B-04 FECHADO.** Conferi o método do @qa (bloco `reconferencia_decisao_d` do gate, inclusive `not_executed`) contra o critério que escrevi, sem nova consulta à API:
1. **Fronteira.** Contam as execuções do `ci.yml` criadas a partir do commit `5a0e4ea` (2026-12-05T23:57:08Z). A 1ª é o push do próprio merge (`47585126165`); a anterior (`47583799653`, `pull_request` do PR #42, 23:41:48Z) fica fora. É a leitura certa de "depois do merge, qualquer evento"; @devops e @qa chegaram aos mesmos 30 ids, na mesma ordem.
2. **Tentativa 1.** Lida em `…/attempts/1/jobs` nas 30. A tentativa 2 do `47645998402` (só "Database Types", cancelada) fica fora, como o critério manda.
3. **O que conta como falha de provisionamento.** As quatro formas da decisão D (falha de "Initialize containers"; pull da imagem, que acontece dentro desse passo; "Executable doesn't exist", que falharia o passo de testes em todas as repetições; cancelamento pelo limite do job antes dos testes) deixariam o job ou um passo fora de `success`. Com o job em `success` e todos os passos em `success`/`skipped` nas 30, as quatro ficam excluídas pela conclusão de cada passo; o log não era necessário para isso.
4. **Falhas de outra natureza.** Os 2 casos de teste repetido no webkit (`47598416139` e `47646400567`) passaram na repetição dentro do mesmo job e correspondem às sabotagens registradas da `REL-FIX-006` e da `REL-FIX-007`, já desfeitas. Não contam a favor nem contra e não precisam de triagem para B-06/A-09. A intenção da sabotagem não aparece na API, mas isso não muda o resultado: um teste que passa na repetição não é falha de provisionamento pela definição da decisão D.
5. **`47596141296`.** O "E2E Public" foi cancelado; pela `REL-FIX-004`, foi a concorrência do workflow, causa inferida pelo horário e não conferida. O critério olha só o webkit, que terminou em `success` nessa execução. Não impede.

**Sem conferência, sem impedir o fechamento:** logs e artefatos não foram baixados, e as conclusões por passo bastam (item 3); os tempos dos outros jobs e o cache do npm são do PERF-RF2-06, não do B-04. **Limites que o fechamento não apaga:** isto não é prova estatística (decisão D: com a taxa antiga, 30 execuções limpas por acaso teriam cerca de 21% de chance); a prova principal continua sendo por construção. A janela cobre cerca de 15 h (de 2026-12-05T23:57Z a 2026-12-06T15:22Z), então um dia ruim do MCR pode não ter aparecido. Os 2 jobs autenticados seguem no `apt`, só com `timeout-minutes: 20` (decisão B), dormentes e fora do critério. **Depois do fechamento:** uma falha de provisionamento num job em contêiner não reabre o B-04 automaticamente. Quem a encontrar registra o link e devolve o assunto ao @po como item novo do plano.

**Achados de gate que dependiam desta observação (recomendações; nenhum gate editado):**
- **REL-004** em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` (medium, aberto "até o critério da decisão D"): **recomendo fechar** (@qa), citando o bloco `reconferencia_decisao_d`, com o resíduo declarado dos jobs autenticados no `apt` com `timeout-minutes: 20`. Recomendo também atualizar a lista `contagem_decisao_d` desse achado, que hoje só tem a execução 1 como "em andamento".
- **PERF-RF2-06** (gate da `REL-FIX-002`, em acompanhamento, com conclusão marcada para o gate da `REL-FIX-004` ao fim das 30 execuções): a janela terminou, mas o achado **não fecha só por esta observação**. A reconferência cobriu só o "Initialize containers" do webkit. **Recomendo** que o @qa conclua no gate da `REL-FIX-004`, com a tabela "Medições (PERF-RF2-06)".
- Nenhum outro achado do gate da `REL-FIX-002` dependia da decisão D. O TEST-RF2-02 e o TEST-RF2-11 só a citam como consequência; o primeiro está fechado e o segundo, aceito.
- [AUTO-DECISION] Registrar a decisão do @po num campo do gate da `REL-FIX-002`? → Não. Os gates não têm precedente de campo de decisão do @po, e o registro fica nesta story (reason: evitar um formato novo; o bloco do @qa já aponta o fechamento para o @po).

**Texto proposto para a linha B-04 de `docs/plano-conclusao-2026-12.md`** (quem edita é o orquestrador; o @po não editou o plano):

```markdown
| B-04 | **Concluída em 2026-12-06** (story `REL-FIX-002` Done, PR #42, `5a0e4ea`; gate CONCERNS sem bloqueio; **fechada pelo `@po` pelo critério da decisão D**: as 30 primeiras execuções de "E2E Smoke (webkit-smoke)" depois do merge, de `47585126165` a `47666514932`, todas em `success` na tentativa 1, com "Initialize containers" em `success` (19 a 40 s) e zero falha de provisionamento de navegador; contagem do `@devops` e reconferência independente do `@qa` com os mesmos ids na mesma ordem (bloco `reconferencia_decisao_d` do gate); **limites declarados:** não é prova estatística, a janela cobre cerca de 15 h, e os 2 jobs autenticados seguem no `apt` só com `timeout-minutes: 20`, dormentes; **fora do B-04:** o `@qa` fecha o REL-004 no gate da `ITER-004` e conclui o PERF-RF2-06 no gate da `REL-FIX-004`; uma falha de provisionamento futura vira item novo, não reabre este). **Solução diferente do texto original, aceita por escrito pelo `@po`:** os 4 checks públicos de navegador (E2E Public e os três E2E Smoke) passam a rodar na imagem oficial do Playwright fixada por digest, sem `apt`; os 2 jobs autenticados só ganham `timeout-minutes: 20` no passo de instalação; **sem retry e sem cache**, porque a medição do histórico (152 instalações executadas; 7 lentas, 2 delas canceladas aos 20 min; tempo todo no download do `apt`) mostrou que não resolveriam. Texto original: REL-004: timeout, retry e cache na instalação de navegador do CI | `@devops` | — | 0,5 d | **Critério (decisão D do `@po`):** 30 primeiras execuções de "E2E Smoke (webkit-smoke)", tentativa 1, depois do merge, com zero falha de provisionamento de navegador. **Atendido: 30 de 30, zero falha de provisionamento; reconferido pelo `@qa` e fechado pelo `@po` em 2026-12-06** (story `REL-FIX-002`, "Fechamento da decisão D pelo @po") |
```

## Dev Agent Record

**Agente/modelo usado:** agente @devops (AIOX)

**Tarefas:** 1 (AC1), 2 (guardrails, falhando antes da mudança: 6 de 7 novos em `not ok`; o (g) passava vazio sem `container`), 3 (AC2, AC3, AC5), 4 (AC4), 5 (AC6, AC7) e 7 (AC9, AC10) feitas nesta rodada. 6 (leitura do CI, AC8): itens (a)-(g) medidos numa execução por `workflow_dispatch` na branch (run `47580234517`, commit `9440300`), registrados em Medições; checkbox não marcado porque falta a execução do PR, a conferir antes do merge. 8 (AC11) é do @qa/@po.

**Decisões:**
- Caminhos nos jobs em contêiner sem `${{ runner.temp }}` (Dev Notes, "Implementação").
- Mutação 8 numa cópia mínima fora do repositório, para não alterar o `web/package-lock.json`.
- AC8 medido em `workflow_dispatch` e não marcado: o AC pede o CI do PR.
- Correções do gate (iteração 1): MNT-RF2-03, TEST-RF2-02, TEST-RF2-04, DOC-RF2-07, SEC-RF2-08 e MNT-RF2-10 (Dev Notes, "Correções do gate"); bash na imagem conferido no registro, por listagem das camadas.
- Status da story não alterado (fica com quem conduz o ciclo: orquestrador/@qa).


## QA Results

### Iteração 3: conferência do PR e merge. **CONCERNS final**, Status → **Done** (Quinn, @qa, 2026-12-05)

- **AC8 conferido no CI do PR #42.** Run `pull_request` `47583799653`, tentativa 1, success, testado no merge `644d7f9` (`e84a1db` sobre `e5db55a`). O head `e84a1db` difere do que foi revisado só em `docs/STATUS.md` e no plano. As 7 condições de merge do gate foram atendidas:
  1. 12 jobs com os nomes do `main`; os 9 obrigatórios em success.
  2. `bash --noprofile --norc -e -o pipefail` nos 4 jobs; nenhum passo de instalação; zero linhas de `apt`.
  3. `Digest: sha256:6b3d024e…ef7f` nos 4 logs.
  4. Public com 173 testes (169 ok, 4 pulados, mesma lista do `main`); smoke 3/3; 0 instáveis.
  5. Nenhum erro de ambiente.
  6. Durações registradas (abaixo).
  7. `main` em `e5db55a`; o diff só toca `ci.yml`, os guardrails e `docs/`.
- **PERF-RF2-06, três amostras.** Duração dos jobs (Public, chromium, firefox, webkit):
  - execução 1: 317/68/74/98 s;
  - execução 2: 321/53/59/78 s;
  - PR: 315/72/68/72 s;
  - `main`: 310/48/48/92 s.

  Os jobs de chromium e firefox ficam cerca de 5 a 24 s acima do `main`; o webkit não mostra lentidão. Cache do npm em miss no PR, como previsto.
- **Merge:** PR #42 mesclado, merge `5a0e4ea`.
- **Abertos, todos low e não bloqueantes:**
  - TEST-RF2-11: tabela de digests só de acréscimo;
  - TEST-RF2-12: `shell` por passo;
  - TEST-RF2-05: backlog;
  - PERF-RF2-06: acompanhamento.
- **REL-004:** continua aberto no ITER-004 até a decisão D (30 execuções do webkit-smoke depois do merge).

Gate: CONCERNS → docs/qa/gates/REL-FIX-002-e2e-publicos-no-conteiner-oficial-do-playwright.yml

### Iteração 2: **CONCERNS** (Quinn, @qa, 2026-12-05, HEAD `1205e95`)

O gate foi atualizado no mesmo arquivo, no bloco `iteration_2`; a iteração 1 ficou abaixo. Status **não alterado**: a story segue em "Ready" e o AC8 continua aberto.

- **Fechados:**
  - MNT-RF2-03: `bash --noprofile --norc -e -o pipefail` visto no log dos 4 jobs; Q22, Q23, N2, N11 e N12 morrem.
  - TEST-RF2-04: `options` exato; Q5, Q6, Q8, N6 e N16 morrem.
  - TEST-RF2-02, no que é verificável offline: tabela versão → digest; Q3, N1, N4, N4b e N9 morrem.
  - DOC-RF2-07, SEC-RF2-08 e MNT-RF2-10.
- **Abertos:**
  - REQ-RF2-01: AC8 no PR; é a condição de merge.
  - REQ-RF2-09: status.
- **Aceitos:** TEST-RF2-05 (backlog) e PERF-RF2-06 (acompanhamento).
- **Novos, low:**
  - TEST-RF2-11: renomear a chave da tabela para a versão nova, mantendo o digest antigo, passa (N10). Sugestão: tabela só de acréscimo.
  - TEST-RF2-12: `shell: sh` no nível do passo passa (N3).
- **Sabotagens da rodada 2:** 28 no total, 20 mortas e 8 sobreviventes. N7 (digest inventado coerente em lockfile, tag e tabela) sobrevive offline, como esperado; a story declara esse limite com honestidade.
- **Guardrails antigos.** As linhas 1-194 estão idênticas às de `e5db55a`. O REL-001 ainda reconhece os dois jobs (N14 morre). Se `shell` vier antes de `working-directory`, deixa de reconhecer (N15): é o MNT-003 do ITER-004, já aberto.
- **CI 2 (`47582653656`).**
  - Sem `apt`, digest certo e mesmas contagens (173: 169/4, mesma lista de pulados; smoke 3/3; 0 instáveis).
  - Duração dos jobs (Public, chromium, firefox, webkit): 321/53/59/78 s. Na execução 1: 317/68/74/98 s. No `main`: 310/48/48/92 s.
  - O passo de testes do webkit levou 26 s (antes 45 s). Com duas amostras, não há sinal de lentidão do WebKit no contêiner.
- **Gates.** `lint` 0, `typecheck` 0, `npm test` 954/954 (piso OK); arquivo de guardrails 23/0.
- **Bloqueia o merge:** só a conferência da execução do PR, pela lista `iteration_2.merge_conditions` do gate.

### Iteração 1: **CONCERNS** (Quinn, @qa, 2026-12-05, HEAD `41452ef`, base `e5db55a`)

Status da story **não alterado** (está em "Ready", não em "InReview", e o AC8 segue aberto): `Done` só depois da conferência do CI do PR.

- **Diff.** Só `e2e-public`, `e2e-cross-browser` e os dois passos "Install Chromium runtime" autenticados mudaram. Nomes de job, matriz, `needs`, `permissions`, `timeout-minutes` de job, `env`/`defaults` de job e os jobs `build`/`quality` intactos. O arquivo de guardrails só ganhou linhas: os 13 antigos não foram editados.
- **Guardrails.** Rodando só o arquivo: `# pass 20`, `# fail 0`. Das 34 sabotagens do @qa (feitas em cópia fora do repositório), 17 morreram e 17 sobreviveram. Sobreviventes com risco: digest de outro manifesto com a tag certa (Q3), `options` com `--privileged`, `--network host` ou `--user 0` ao lado de `--user 1001` (Q5, Q6 e Q8), `continue-on-error` (Q18 e Q19), sintaxe de bash sem `shell: bash` (Q22 e Q23), `persist-credentials: true` (Q29), sem `node-version` (Q33) e webkit fora da matriz (Q34).
- **Digest.** Reconferido no MCR: `sha256:6b3d024e…ef7f` (cabeçalho igual ao sha256 do corpo).
- **CI (`workflow_dispatch` `47580234517`).** Reconferido no log:
  - sem passo de instalação, sem `apt`, sem download de navegador;
  - o digest certo é puxado nos 4 jobs;
  - Public com 173 testes (169 ok, 4 pulados, mesma lista do `main`), smoke 3/3 nos três jobs, 0 instáveis;
  - 12 jobs com os mesmos nomes do `main`;
  - Node 22.18.0 do `setup-node`, shell `sh -e`;
  - cache do npm em miss (outro caminho e gzip em vez de zstd).
- **Medição do histórico.** Refeita inteira. A cauda bate: 7 passos lentos, 2 cancelamentos no limite e 5 sucessos de 423 a 931 s. Os "190 medidos" incluem 38 passos pulados; os executados são 152.
- **Gates refeitos.** `lint` 0, `typecheck` 0, `npm test` 951/951 com piso OK.
- **Achados.**
  - Medium: REQ-RF2-01 (AC8 só em `workflow_dispatch`; condição de merge), TEST-RF2-02 (o guardrail (b) confere a tag, que o Docker ignora quando há digest) e MNT-RF2-03 (sem defesa contra bash no `sh` do contêiner).
  - Low: TEST-RF2-04, TEST-RF2-05, PERF-RF2-06, DOC-RF2-07, SEC-RF2-08 (o runner monta `/var/run/docker.sock` no contêiner), REQ-RF2-09 e MNT-RF2-10.
- **AC11 entregue.** O REL-004 em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` ganhou o bloco `update_2026_12_05`, com o segundo cancelamento, a medição e o estado depois desta story; severidade e status mantidos, com a justificativa.
- **Antes do merge:** conferir no run do PR os itens de `merge_conditions` do gate.

Gate: CONCERNS → docs/qa/gates/REL-FIX-002-e2e-publicos-no-conteiner-oficial-do-playwright.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do REL-004 (ITER-004) e da tarefa B-04 do plano de conclusão (timeout, retry e cache). Status: Draft | @sm (River) |
| 2026-12-05 | 0.2 | Revisão do orquestrador: instalação em duas fases, `timeout` dentro do `sudo -n`, prova como não root no CI. Status: Draft | @sm (River) |
| 2026-12-05 | 0.3 | Mudança de estratégia pela medição do histórico do CI (190 passos de instalação, 5 sucessos lentos de 423 a 931 s, 2 cancelamentos, tempo todo no download do apt): `e2e-public` e `e2e-cross-browser` passam a rodar no contêiner oficial do Playwright fixado por tag e digest, sem passo de instalação; jobs autenticados só ganham `timeout-minutes: 20`. Removidos: script e biblioteca de retry, testes de processo real, `actions/cache` e a conta de tentativas. DESVIO do plano ("timeout, retry e cache") registrado para aceite do @po. Guardrails novos ligam a imagem ao lockfile; 9 mutações; AC11 passa a atualização do texto do REL-004 ao @qa/@po. Status: Draft | @sm (River) |
| 2026-12-05 | 0.4 | Validated GO (9/10) — Status: Draft → Ready. Decisões do @po: A (desvio aceito; B-04 reescrita pelo orquestrador depois do merge), B (`timeout-minutes: 20` aceito), C (backlog de atualização da imagem, linha pronta), D (30 execuções do webkit-smoke, tentativa 1, sem falha de provisionamento). Ajustes: "Problema" corrigido (ruleset não importado no GitHub); AC6(g) e mutação (10); AC8(g) e procedimento obrigatório de causa raiz com proibições; risco de cadeia de suprimentos; hipótese de caminhos em contêiner (não conferida); AC11 e "Acompanhamento" ligados às decisões. | @po (Pax) |
| 2026-12-05 | 0.5 | Implementação pelo @devops: `e2e-public` e `e2e-cross-browser` no contêiner `mcr.microsoft.com/playwright:v1.61.1-resolute@sha256:6b3d024e…ef7f` com `--user 1001`, sem passo de instalação; caminhos de artefato e relatório JSON sem `${{ runner.temp }}` nesses dois jobs; `timeout-minutes: 20` nos passos de instalação dos jobs autenticados; 7 guardrails novos; 13 mutações mortas; gates verdes. AC1-AC7, AC9 e AC10 marcados; AC8 aguardando a primeira execução no PR; AC11 do @qa/@po. Status não alterado. | @devops |
| 2026-12-05 | 0.6 | AC8 medido pelo @devops (via `gh api`, só leitura) na execução `workflow_dispatch` `47580234517` (branch, commit `9440300`, tentativa 1, `success`) contra o `main` `47577443408`: sem passo de instalação nem `apt`; "Initialize containers" 19-27 s; pull 15-17 s; mesmas contagens (173: 169 ok, 4 pulados; smoke 3/3), sem instáveis; mesmos 12 jobs; digest no log. Riscos do AC9(1) respondidos para esta execução; novo: shell `sh` no contêiner. AC8 **não marcado**: falta a execução do PR antes do merge. | @devops |
| 2026-12-05 | 0.7 | QA Gate CONCERNS (sem bloqueador de código; merge condicionado à conferência do CI do PR, AC8). Status não alterado (estava "Ready", não "InReview"; AC8 aberto). AC11 entregue: bloco datado no REL-004 do gate ITER-004. | @qa |
| 2026-12-05 | 0.8 | Correções do gate CONCERNS (iteração 1) pelo @devops: `shell: bash` nos jobs em contêiner (MNT-RF2-03; bash conferido nas camadas da imagem); tabela versão → digest e guardrails (b2)/(b3) (TEST-RF2-02); `options` exato (TEST-RF2-04); números do histórico corrigidos onde o @devops escreve (DOC-RF2-07); socket do Docker registrado (SEC-RF2-08); comentário de `matrix.browser` (MNT-RF2-10). 19 mutações mortas; 954/954. AC8 segue aberto. | @devops |
| 2026-12-05 | 0.9 | QA Gate iteração 2: CONCERNS. Fechados MNT-RF2-03, TEST-RF2-02 (offline), TEST-RF2-04, DOC-RF2-07, SEC-RF2-08 e MNT-RF2-10; novos low TEST-RF2-11 e TEST-RF2-12; merge condicionado só à conferência do CI do PR (AC8). Status não alterado. | @qa |
| 2026-12-05 | 1.0 | QA Gate iteração 3 (conferência do PR #42, run `47583799653`, e merge `5a0e4ea`): CONCERNS final — Status: Ready → Done. AC8 e AC11 marcados; REQ-RF2-01 e REQ-RF2-09 fechados; abertos só low não bloqueantes (TEST-RF2-11, TEST-RF2-12; aceitos TEST-RF2-05 e PERF-RF2-06). Numeração do Change Log corrigida (a linha 0.7 duplicada do @devops passou a 0.8 e a iteração 2 do @qa a 0.9). | @qa |
| 2026-12-06 | 1.1 | Fechamento da decisão D pelo @po: método da reconferência do @qa conferido contra o critério (fronteira no merge `5a0e4ea`, tentativa 1, as quatro formas de falha de provisionamento excluídas pela conclusão dos passos); 30 de 30, zero falha de provisionamento; **B-04 fechado**. Texto proposto para a linha B-04 do plano (o orquestrador edita). Recomendações: o @qa fecha o REL-004 no gate da ITER-004 e conclui o PERF-RF2-06 no gate da REL-FIX-004. Nenhum gate editado. Status não alterado (Done). | @po (Pax) |
