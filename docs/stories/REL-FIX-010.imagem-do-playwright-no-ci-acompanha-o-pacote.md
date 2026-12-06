# REL-FIX-010 — Imagem do Playwright no CI acompanha o pacote: PR do `@playwright/test` isolado do grupo `development-minor-patch`, procedimento manual em runbook e avaliação do Dependabot para `container.image`

**Status:** Draft
**Tipo:** configuração de dependências, runbook e guardrail de unidade (SDC) · **Data:** 2026-12-06
**Origem:** item **B-13** de `docs/plano-conclusao-2026-12.md:73` ("Atualização da imagem do Playwright no CI junto com o pacote: avaliar o ecossistema do Dependabot (ou Renovate) que atualize tag e digest de `container.image` … no mesmo PR do `@playwright/test`; no mínimo, tirar `@playwright/test` do grupo `development-minor-patch` para que o PR dele venha sozinho e não segure o grupo"; `@devops`; depende da `REL-FIX-002`; 0,5 d). Origem do item: decisão C do @po na `REL-FIX-002` (`docs/stories/REL-FIX-002.instalacao-de-navegador-do-ci-com-timeout-retry-e-cache.md`, linha 167 e Riscos, linha 91).
**Id:** `REL-FIX-010` (conferido em 2026-12-06: `ls docs/stories | grep REL-FIX` lista 001 a 008; `grep -rn "REL-FIX-010" docs .claude` vazio; a 009 existe em outra branch local e não é tocada aqui).
**Executor:** @devops (`.github/dependabot.yml`, runbook, avaliação do Dependabot) · @dev (guardrail de unidade) · **Gate:** @qa · **Validação:** @po · **Estimativa:** 0,5 d é a do plano. Com a opção A (recomendada), cabe em 0,5 d; B e C passam disso (ver "Decisões para o @po").
**Escopo esperado (opção A):** `.github/dependabot.yml`, um runbook novo em `docs/runbooks/`, um guardrail de unidade que lê o `dependabot.yml`. **Nenhuma linha de `web/src/`, `supabase/`, banco, API, migration ou produção. Nenhuma mudança de comportamento da aplicação. `.github/workflows/ci.yml` não muda** (o comentário de "três pontos" em `ci.yml:305-313` continua certo; só ganha o apontamento ao runbook se o @po decidir em D4). Sem segredo, sem PII.

## Problema

Hoje os jobs `e2e-public` e `e2e-cross-browser` (os "4 jobs públicos de navegador": 1 + 3 da matriz) rodam em `container.image` fixada por tag e digest (`ci.yml:315` e `ci.yml:392`, ambas `mcr.microsoft.com/playwright:v1.61.1-resolute@sha256:6b3d024e…`). Quando o Dependabot sobe `@playwright/test` em `web/package.json` e no lockfile, **nada atualiza a imagem**. O guardrail (b) da `REL-FIX-002` reprova o PR (a tag da imagem tem de ser a versão do lockfile), o que é o comportamento desejado, mas o custo é este:

- `@playwright/test` é `devDependency` (`web/package.json:67`, `^1.61.1`) e cai no grupo `development-minor-patch` do ecossistema `npm` de `/web` (`.github/dependabot.yml`, `dependency-type: development`, `minor` e `patch`). O PR agrupado inteiro fica vermelho por causa do Playwright e segura as outras atualizações de desenvolvimento até alguém trocar a imagem à mão.
- A troca manual tem três pontos (tag, digest, tabela `PLAYWRIGHT_IMAGE_DIGESTS` em `ci-workflows.test.ts:223`) e o procedimento está só em comentário de código e em Dev Notes de story (`REL-FIX-002`, linha 113). Não há runbook em `docs/runbooks/`.

## O que já existe (conferido por leitura em `local/b13`, base `4b1886f`, 2026-12-06)

| Fato | Onde |
|---|---|
| `.github/dependabot.yml` tem 4 blocos: `github-actions` em `/`; `npm` em `/web` (grupos `production-minor-patch` e `development-minor-patch`, semanal, segunda 09:15, limite 5 PRs); `npm` em `/.aiox-core` e no dashboard (mensais). **Não há ecossistema `docker`.** Não há `renovate*` em `.github/` (`ls .github`: `agents`, `copilot-instructions.md`, `dependabot.yml`, `rulesets`, `workflows`). | `.github/dependabot.yml` |
| Os dois jobs em contêiner usam exatamente a mesma imagem; `options: --user 1001`. | `ci.yml:314-316`, `ci.yml:391-393` |
| **O guardrail que amarra o pacote à imagem já existe.** (b): a tag da imagem é a versão de `@playwright/test` do **lockfile** (`node_modules/@playwright/test` em `web/package-lock.json`, hoje 1.61.1); (b2): a imagem é `v<versão do lockfile>-resolute@<digest da tabela>`; (b3): a tabela não repete digest; (g): os dois jobs usam a mesma imagem. A mensagem de falha do (b2) já traz o `curl` que consulta o digest e diz o que trocar. | `ci-workflows.test.ts:262-275`, `:330-345`, `:347-355`, `:305-309` |
| Limite aceito por escrito: renomear a chave da tabela para a versão nova mantendo o digest antigo passa offline; quem pega é a primeira execução do CI (decisão D1 = A da `REL-FIX-004`). | `ci-workflows.test.ts:218-222` |
| Os guardrails só importam `node:*` e `typescript` (nada de `yaml`/`js-yaml`), então a leitura do `dependabot.yml` é por texto e regex, no estilo do arquivo. | `guardrails-sem-import.test.ts:13` (citado na `REL-FIX-004`) |
| Nenhum teste lê `.github/dependabot.yml` hoje (`grep -rin dependabot web/tests/unit` vazio). | — |
| `ci-workflows.test.ts` tem 684 linhas e leva `workflowFiles` de `.github/workflows` (`:13`), não `.github/dependabot.yml`. | `ci-workflows.test.ts` |
| `docs/runbooks/` não tem runbook de manutenção de CI/dependência (há de aplicação em produção, staging, observabilidade e release). | `ls docs/runbooks` |

**Consequência para o escopo:** o critério "guardrail que falha quando pacote e imagem divergem" **já está cumprido** pelo (b)/(b2). Esta story **não** cria guardrail novo de divergência; cria só o que falta: o isolamento do PR e a prova de que o `dependabot.yml` o garante.

## Avaliação do Dependabot e do Renovate (o que se sabe e o que não se sabe)

**Não verificado nesta redação.** A rede deste ambiente bloqueia `docs.github.com` (HTTP 403 no proxy, 2026-12-06), então nenhuma afirmação abaixo sobre capacidade do Dependabot ou do Renovate foi conferida na documentação. Perguntas a verificar (tarefa T1 do @devops, com URL e data na seção "Medições"):

1. O ecossistema `github-actions` do Dependabot lê `jobs.<id>.container.image` de workflows? Ou só `uses:` de ações e workflows reutilizáveis?
2. O ecossistema `docker` do Dependabot aceita `directory: /.github/workflows` e lê `container.image`/`services.*.image` de workflow? Ou só `Dockerfile` e `docker-compose`?
3. Se ler: ele atualiza tag **e** digest juntos (`tag@sha256:…`) preservando o formato? Respeita o sufixo `-resolute` na tag, ou propõe tags de outro sabor (`-noble` etc.)?
4. Se atualizar a imagem, dá para pôr a imagem e o `@playwright/test` no mesmo PR? Os `groups` do Dependabot cruzam ecossistemas, ou só agrupam dentro de um `package-ecosystem`? (Se não cruzam, são dois PRs, e o PR da imagem sozinho reprova o guardrail (b) até o pacote subir, e vice-versa.)
5. O Dependabot atualizaria o digest sem a tabela `PLAYWRIGHT_IMAGE_DIGESTS`? Não: a tabela vive no teste. Qualquer automação da imagem deixa a tabela manual, a menos que o desenho mude (ver D3).
6. O `groups` aceita excluir um pacote de um grupo (`exclude-patterns`) e criar um grupo só dele (`patterns`)? Qual a precedência quando um pacote casa com dois grupos? **A opção A depende desta resposta**; o @devops confere na documentação antes de escrever o YAML.
7. Renovate: hoje exige instalar um app no repositório e criar configuração própria. Isso é decisão do dono, não assumida aqui. A pergunta ao dono é só se ele quer abrir essa porta (D1).

## Decisões de desenho (propostas pelo @sm; o @po confirma)

- **Opção A (recomendada):** isolar o PR do `@playwright/test`, registrar o procedimento manual em runbook e provar o isolamento com guardrail de unidade. Reaproveita o guardrail (b)/(b2) que já existe.
- **Opção B:** configurar o Dependabot para a imagem (ecossistema `github-actions` ou `docker`), **somente se a T1 provar na documentação** que lê `container.image` com digest. Possivelmente dois PRs (imagem e pacote), não um.
- **Opção C:** Renovate.

## Critérios de aceite (opção A; B e C só se o @po decidir)

- [ ] AC1. **Verificação documental registrada.** O @devops responde as perguntas 1 a 6 acima com **URL da documentação oficial e data**, em "Medições". Pergunta sem resposta fica escrita como "não verificado" e a opção B/C não segue sem ela. Verificação: a seção existe, cada pergunta tem URL ou "não verificado".
- [ ] AC2. **`@playwright/test` fora do grupo `development-minor-patch`.** `.github/dependabot.yml` passa a impedir que o pacote entre nesse grupo (mecanismo escolhido conforme a pergunta 6, na sintaxe documentada) e a ter o PR dele próprio (grupo só dele ou PR individual, conforme a documentação). `@axe-core/playwright` (versão fixa, `4.14.1`) **não** é movido: não depende da imagem. Os grupos `production-minor-patch`, `aiox-minor-patch`, `dashboard-minor-patch` e o bloco `github-actions` ficam como estão. Verificação: `git diff .github/dependabot.yml` mostra só o bloco `npm` de `/web`.
- [ ] AC3. **Guardrail de unidade lê o `dependabot.yml`.** Teste novo que falha se `@playwright/test` puder entrar de novo no grupo `development-minor-patch` (por exemplo, `exclude-patterns` removido) e diz o arquivo, o motivo ("o PR do pacote reprova o guardrail da imagem e seguraria o grupo") e o conserto. Leitura por texto e regex, sem importar parser de YAML. O teste cobre o estado que o AC2 escreve (a regra exata depende da pergunta 6). Verificação: `npm test` verde com o teste; o AC4 mostra que ele morre sob sabotagem.
- [ ] AC4. **Mutações mortas.** Em cópia de trabalho, desfeitas e nunca commitadas: (M1) apagar a exclusão do `@playwright/test` do grupo; (M2) trocar o nome do pacote na exclusão por um com erro de digitação (`@playwright/tests`); (M3) mover a exclusão para o grupo `production-minor-patch`. Cada uma faz o AC3 falhar; o `npm test` volta verde ao desfazer. Verificação: tabela mutação, mensagem e resultado em "Medições".
- [ ] AC5. **Runbook do procedimento manual.** `docs/runbooks/atualizacao-playwright-ci.md` (nome a confirmar em D4) com: quando se aplica (PR do Dependabot que sobe `@playwright/test`); passo a passo (ler a versão no lockfile; consultar o digest do índice no MCR com o `curl` do guardrail (b2), campo `Docker-Content-Digest`; trocar tag e digest nos **dois** jobs de `ci.yml`; acrescentar a versão e o digest em `PLAYWRIGHT_IMAGE_DIGESTS`; rodar `npm test`); o que o CI do PR confirma (os 4 checks públicos puxam a imagem e o log mostra a linha `Digest:`); o limite aceito (digest errado ou chave renomeada passa offline; quem pega é o CI do PR); o que fazer se o MCR não tiver a tag `v<versão>-resolute`. Sem credencial, sem PII. Verificação: o `curl` do runbook é o mesmo texto da mensagem do (b2) (copiado, não reescrito) e o runbook cita `ci.yml:315` e `ci.yml:392`, `ci-workflows.test.ts:223` com a linha conferida na hora de escrever.
- [ ] AC6. **Resíduo declarado de que o isolamento só se confirma na próxima execução real do Dependabot.** O CI não exercita `dependabot.yml`. A story registra, em "Medições" e no Change Log: o que a unidade prova (o arquivo tem a regra; a sintaxe foi conferida contra a documentação) e o que **só** a próxima segunda-feira de Dependabot em `/web` com atualização do Playwright prova (PR individual, grupo `development-minor-patch` sem ele). Esse resíduo vira linha de acompanhamento em "Texto proposto para o plano e o STATUS" e **não** bloqueia o gate. Verificação: o texto existe e nomeia a execução a observar.
- [ ] AC7. **Sem efeito colateral.** `git diff --stat` contra a base lista só: `.github/dependabot.yml`, o runbook, o teste do AC3, esta story (e `ci.yml` só se D4 = comentário). Nenhum arquivo em `web/src/`, `supabase/`, `package.json`, lockfile. `npm run lint`, `npm run typecheck`, `npm test` verdes, nenhum teste pulado. Verificação: saída dos três comandos e o `git diff --stat` em "Medições".
- [ ] AC8. **(Condicional: só se o @po escolher B na D1 e a T1 provar que o Dependabot lê `container.image`.)** O `dependabot.yml` ganha o ecossistema que atualiza a imagem; o PR resultante (do Dependabot, na próxima segunda, ou um PR de prova com a imagem alterada por mão) reprova ou passa o guardrail (b) conforme o esperado, e a tabela `PLAYWRIGHT_IMAGE_DIGESTS` segue manual (runbook atualizado). Não entra em A.

## Decisões para o @po

**D1. Opção A, B ou C.** Recomendação: **A agora**; B só como item separado e só depois de a T1 provar na documentação que o Dependabot lê `container.image` e atualiza o digest.
- A. Prós: cumpre o "no mínimo" do plano e a segunda metade do critério ("procedimento manual no runbook e PR do Playwright isolado"); usa o guardrail (b)/(b2) que já existe; cabe em 0,5 d; sem dependência nova nem decisão do dono. Contras: a troca continua manual (três pontos) a cada subida do Playwright; o risco de esquecer fica coberto só pelo guardrail e pelo runbook.
- B. Prós: pode tirar o trabalho manual de tag e digest. Contras: não verificado se existe (T1); mesmo existindo, a tabela `PLAYWRIGHT_IMAGE_DIGESTS` continua manual; provavelmente dois PRs que se reprovam mutuamente até o segundo subir; a prova só vem da execução real do Dependabot; mais de 0,5 d.
- C. Prós: o Renovate costuma cobrir esse tipo de caso, mas **isto não foi verificado aqui**. Contras: exige instalar um app no repositório (decisão e permissão do dono), segunda ferramenta de dependências ao lado do Dependabot, configuração nova a manter. Não assumir.

**D2. Como isolar o pacote (depende da pergunta 6 da T1).** Recomendação: o mecanismo que a documentação trouxer, preferindo **PR individual do pacote** (não cria grupo novo que pode agrupar outros pacotes do Playwright no futuro). Se a documentação só oferecer `exclude-patterns` no grupo existente, o PR individual é o resultado padrão do Dependabot para pacote fora de grupo.

**D3. Fechar o limite da tabela `PLAYWRIGHT_IMAGE_DIGESTS`?** O limite (renomear a chave mantendo o digest antigo) foi aceito por escrito na `REL-FIX-004` (D1 = A). Recomendação: **manter**; o CI do PR do Playwright já é a barreira (os 4 checks públicos falham no `docker pull`). Só reabrir se a T1 mostrar um desenho em que a tabela deixe de existir.

**D4. Nome do runbook e apontamento no `ci.yml`.** Recomendação: nome `docs/runbooks/atualizacao-playwright-ci.md`; **não** editar o `ci.yml` nesta story (o comentário continua correto); o runbook cita as linhas. Se o @po quiser o apontamento no comentário do `ci.yml`, é uma linha só e entra aqui, com o guardrail rodado.

**D5. B-33 junto ou em PR próprio?** O B-33 (plano linha 93: contagem de uploads do rastro em `assertRastroUpload`, burla Q3 do gate da `REL-FIX-007`) pede para ser feito "junto do próximo item que reabrir `ci-workflows.test.ts`". **O B-13 em A não reabre esse arquivo:** o guardrail do AC3 vai num arquivo novo (`web/tests/unit/guardrails/dependabot.test.ts`, ao lado dos outros guardrails), porque `ci-workflows.test.ts` lê `.github/workflows`, não `dependabot.yml`, e evita conflito de merge com outras branches que o editam. Recomendação: **B-33 fica em PR próprio**, coerente com a regra do dono de um PR por item; este item não é o "próximo que reabre o arquivo". Se o @po preferir pôr o teste do AC3 dentro do `ci-workflows.test.ts`, o B-13 passa a reabri-lo e a pergunta volta: ainda assim a recomendação é PR separado do B-33.
- **B-34** (job "Database Types", porta 54322) não tem relação com este item. Não mexer.

**D6. Estimativa.** 0,5 d (A). Passou de 1 d (por exemplo, T1 pedir testes em fork para B): parar e reportar ao @po.

## Tarefas

- [ ] T1 (@devops). Verificar na documentação oficial as perguntas 1 a 6 e registrar URL e data em "Medições". Sem acesso de rede à documentação, registrar "não verificado" e devolver ao @po antes de escrever o YAML (a pergunta 6 bloqueia o AC2).
- [ ] T2 (@dev, TDD). Escrever o guardrail do AC3 antes da mudança do YAML e vê-lo falhar contra o `dependabot.yml` de hoje.
- [ ] T3 (@devops). Alterar o bloco `npm` de `/web` em `.github/dependabot.yml` (AC2); rodar o teste verde.
- [ ] T4 (@devops). Escrever o runbook (AC5), copiando o `curl` da mensagem do (b2).
- [ ] T5 (@dev, @qa). Mutações M1 a M3 (AC4); `npm run lint`, `npm run typecheck`, `npm test` (AC7).
- [ ] T6 (@devops). Declarar o resíduo do AC6 e a linha de acompanhamento; abrir o PR (um PR por item, só @devops).

## Riscos

- **Capacidade do Dependabot não verificada.** Qualquer mecanismo escrito de memória no YAML pode ser ignorado sem erro. Mitigação: T1 antes do YAML; o AC3 prova só que o texto está lá, não que o Dependabot o respeita (AC6).
- **A mudança do `dependabot.yml` não é exercitada pelo CI.** Só a próxima execução real com atualização do Playwright prova o isolamento. Resíduo declarado (AC6), não bloqueante.
- **Isolar o pacote não resolve a troca da imagem:** o PR do Playwright continua reprovando o guardrail (b) até a troca manual. É esperado e o runbook existe por isso.
- **Fonte do digest é o MCR, externa.** O runbook pode ficar desatualizado se a Microsoft mudar a URL do índice ou o sufixo `-resolute`. Mitigação: o `curl` do runbook é o mesmo da mensagem do guardrail, então muda num lugar só.
- **Teste novo sem parser de YAML.** Leitura por regex é frágil a reformatação. Mitigação: mensagem de falha que diz o conserto e comentário no teste com a forma esperada.

## Fora de escopo

- Qualquer mudança em `ci.yml` (salvo D4), em `ci-workflows.test.ts` (salvo D5), em `web/src/`, `supabase/`, produção.
- B-33 e B-34.
- Digest de imagens em outros pontos (não há outros `container:` hoje).
- Instalar app do Renovate ou outra ferramenta (decisão do dono).

## Texto proposto para o plano e o STATUS (não editado por este @sm)

- Plano, linha B-13: ao fechar, "Pacote isolado do grupo; runbook `docs/runbooks/atualizacao-playwright-ci.md`; avaliação de B/C registrada na REL-FIX-010".
- Acompanhamento (AC6): "Na primeira atualização do `@playwright/test` pelo Dependabot depois do merge, conferir que veio como PR individual e que o PR `development-minor-patch` não o contém."

## Testing

- Unidade: `npm test` (inclui o guardrail novo, `web/tests/unit/guardrails/dependabot.test.ts`, nome a confirmar).
- Estático: `npm run lint`, `npm run typecheck`.
- Validação de sintaxe do `dependabot.yml`: o guardrail confere a estrutura por texto; a sintaxe contra o esquema do Dependabot só se confirma na execução real (resíduo do AC6).
- Mutações do AC4.

## File List

Planejada (opção A; a lista final é preenchida pelo @dev e pelo @devops):

- `.github/dependabot.yml` (modificado)
- `docs/runbooks/atualizacao-playwright-ci.md` (novo)
- `web/tests/unit/guardrails/dependabot.test.ts` (novo)
- `docs/stories/REL-FIX-010.imagem-do-playwright-no-ci-acompanha-o-pacote.md` (esta story)

## Medições

(A preencher pelo @devops e pelo @qa.)

Registrado na redação, 2026-12-06: acesso a `docs.github.com` bloqueado pelo proxy do ambiente (HTTP 403). Respostas às perguntas 1 a 6: **não verificado**.

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-13 do plano. Leitura de `dependabot.yml`, `ci.yml:314-316` e `:391-393`, `ci-workflows.test.ts`, `REL-FIX-002`, `REL-FIX-004`, `REL-FIX-007`. Documentação do Dependabot e do Renovate **não verificada** (sem rede para `docs.github.com`). Nada executado: nem `npm test`. | @sm |
