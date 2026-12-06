# REL-FIX-010 — Imagem do Playwright no CI acompanha o pacote: PR do `@playwright/test` isolado do grupo `development-minor-patch`, procedimento manual em runbook e avaliação do Dependabot para `container.image`

**Status:** Done (2026-12-06: mesclada pelo PR #52, merge `c966431`; gate do @qa CONCERNS sem bloqueio; CI do PR no run `47665831137`)
**Tipo:** configuração de dependências, runbook e guardrail de unidade (SDC) · **Data:** 2026-12-06
**Origem:** item **B-13** de `docs/plano-conclusao-2026-12.md:73` ("Atualização da imagem do Playwright no CI junto com o pacote: avaliar o ecossistema do Dependabot (ou Renovate) que atualize tag e digest de `container.image` … no mesmo PR do `@playwright/test`; no mínimo, tirar `@playwright/test` do grupo `development-minor-patch` para que o PR dele venha sozinho e não segure o grupo"; `@devops`; depende da `REL-FIX-002`; 0,5 d). Critério do plano: "Uma atualização do Playwright chega num PR que troca pacote, tag e digest juntos com os guardrails verdes, **ou** o procedimento manual está no runbook e o PR do Playwright vem isolado". Esta story cumpre a **segunda** alternativa (D1). Origem do item: decisão C do @po na `REL-FIX-002` (`docs/stories/REL-FIX-002.instalacao-de-navegador-do-ci-com-timeout-retry-e-cache.md`, linha 167 e Riscos, linha 91).
**Id:** `REL-FIX-010` (conferido em 2026-12-06: `ls docs/stories | grep REL-FIX` lista 001 a 008; `grep -rn "REL-FIX-010" docs .claude` vazio; a 009 existe em outra branch local e não é tocada aqui).
**Executor:** @devops (`.github/dependabot.yml`, runbook, guardrail de unidade, PR) · **Gate:** @qa · **Validação:** @po · **Estimativa:** 0,5 d; teto 1 d (D6).
**Escopo fechado (opção A):** `.github/dependabot.yml` (só o grupo `development-minor-patch` do bloco `npm` de `/web`), um runbook novo, um guardrail de unidade novo, uma linha na tabela de runbooks de `docs/README.md` e esta story. **Nenhuma linha de `web/src/`, `supabase/`, `.github/workflows/`, `web/tests/unit/guardrails/ci-workflows.test.ts`, `package.json`, lockfile, banco, API, migration ou produção.** Sem segredo, sem PII.

## Problema

Hoje os jobs `e2e-public` e `e2e-cross-browser` (os "4 jobs públicos de navegador": 1 + 3 da matriz) rodam em `container.image` fixada por tag e digest (`ci.yml:315` e `ci.yml:392`, ambas `mcr.microsoft.com/playwright:v1.61.1-resolute@sha256:6b3d024e…`). Quando o Dependabot sobe `@playwright/test` em `web/package.json` e no lockfile, **nada atualiza a imagem**. O guardrail (b) da `REL-FIX-002` reprova o PR (a tag da imagem tem de ser a versão do lockfile), o que é o comportamento desejado, mas o custo é este:

- `@playwright/test` é `devDependency` (`web/package.json:67`, `^1.61.1`, dentro de `devDependencies`, que abre na linha 65) e cai no grupo `development-minor-patch` do ecossistema `npm` de `/web` (`.github/dependabot.yml`, `dependency-type: development`, `minor` e `patch`). O PR agrupado inteiro fica vermelho por causa do Playwright e segura as outras atualizações de desenvolvimento até alguém trocar a imagem à mão.
- A troca manual tem três pontos (tag, digest, tabela `PLAYWRIGHT_IMAGE_DIGESTS` em `ci-workflows.test.ts:223`) e o procedimento está só em comentário de código e em Dev Notes de story (`REL-FIX-002`, linha 113). Não há runbook em `docs/runbooks/`.

## O que já existe (conferido por leitura em `local/b13`; o @sm leu na base `4b1886f`, o @po releu na `169697f`, 2026-12-06)

| Fato | Onde |
|---|---|
| `.github/dependabot.yml` tem 4 blocos: `github-actions` em `/`; `npm` em `/web` (grupos `production-minor-patch` e `development-minor-patch`, nessa ordem, semanal, segunda 09:15, limite 5 PRs); `npm` em `/.aiox-core` e no dashboard (mensais). **Não há ecossistema `docker`** nem `multi-ecosystem-groups`. Não há `renovate*` em `.github/`. | `.github/dependabot.yml` |
| Lockfile: `node_modules/@playwright/test` na versão `1.61.1`. | `web/package-lock.json:1776-1777` |
| Os dois jobs em contêiner usam exatamente a mesma imagem; `options: --user 1001`. O comentário dos "3 pontos" está em `ci.yml:305-313` e `:382-390`. | `ci.yml:314-316`, `ci.yml:391-393` |
| **O guardrail que amarra o pacote à imagem já existe.** (b): tag = versão do lockfile; (b2): imagem = `v<versão do lockfile>-resolute@<digest da tabela>`, com o `curl` do digest na mensagem de falha; (b3): a tabela não repete digest; (g): os dois jobs usam a mesma imagem. | `ci-workflows.test.ts:262-275`, `:330-345`, `:347-355`, `:305-309` |
| Limite aceito por escrito: renomear a chave da tabela mantendo o digest antigo passa offline; quem pega é a primeira execução do CI (D1 = A da `REL-FIX-004`). | `ci-workflows.test.ts:218-222` |
| Guardrails só importam `node:*` e `typescript` (`ALLOWED_RUNTIME_MODULE`) e todo `*.test.ts` do diretório abre com o cabeçalho "// Guardrails textuais: …" e contém "Não conta para a cobertura (ITER-004 AC3, AC6)." | `guardrails-sem-import.test.ts:13-14`, `:57-63` |
| `npm test` descobre testes por glob (`web/scripts/run-unit-tests.mjs`), sem lista manual: arquivo novo em `web/tests/unit/guardrails/` entra sozinho. | `web/scripts/run-unit-tests.mjs:1-26` |
| Nenhum teste lê `.github/dependabot.yml` hoje (`grep -rin dependabot web/tests/unit` vazio). | — |
| `docs/runbooks/` não tem runbook de manutenção de CI/dependência; `docs/README.md` indexa os runbooks numa tabela (linhas 52-60). | `ls docs/runbooks`, `docs/README.md` |

**Consequência para o escopo:** o critério "guardrail que falha quando pacote e imagem divergem" **já está cumprido** pelo (b)/(b2). Esta story **não** cria guardrail de divergência; cria só o que falta: o isolamento do PR, a prova de que o `dependabot.yml` o declara e o runbook.

## Avaliação do Dependabot (verificada pelo @po na documentação oficial, 2026-12-06)

Fonte lida em 2026-12-06 (`docs.github.com` liberado na rede do ambiente; páginas baixadas e lidas como texto). URLs finais depois de redirecionamento:

- [R] `https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference`
- [E] `https://docs.github.com/en/code-security/reference/supply-chain-security/supported-ecosystems-and-repositories`
- [O] `https://docs.github.com/en/code-security/tutorials/secure-your-dependencies/optimizing-pr-creation-version-updates`
- [M] `https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configuring-multi-ecosystem-updates`

| # | Pergunta | Resposta da documentação |
|---|---|---|
| 6 | `exclude-patterns` em `groups`; destino do pacote excluído; precedência | **Existe.** [R], seção `groups`: "`exclude-patterns` — Define one or more patterns to exclude dependencies from the group." e "If a dependency matches both a pattern and an exclude-pattern, then it is excluded from the group." **Pacote fora de grupo vem em PR individual:** [R] "Any outdated dependencies that do not match a rule are updated in individual pull requests."; [O], exemplo 2: excluídos, "Dependabot continues to raise single pull requests for these dependencies". **Precedência:** [R] "If a dependency matches more than one rule, it's included in the first group that it matches." Curinga: "Both options support using `*` as a wild card". Grupo vale para *version updates* quando `applies-to` não é dado ([R], `applies-to`). |
| 1 | O ecossistema `github-actions` lê `jobs.<id>.container.image`? | **A documentação não diz que lê.** [E], seção GitHub Actions: "Dependabot only supports updates to GitHub Actions using the GitHub repository syntax, such as `actions/checkout@v6` or `actions/checkout@<commit>`" e "references to Docker container actions using `docker://` syntax aren't supported". Nenhuma menção a `container:` ou `services:` de job. |
| 2 | O ecossistema `docker` lê `container.image` de workflow? | **A documentação não diz.** [E], seção Docker: cita `Dockerfile` (exemplo de [R]: "Look for a `Dockerfile`"), "Kubernetes manifests" e "Helm charts". Arquivos de workflow não aparecem. |
| 3 | Atualiza tag e digest juntos; respeita o sufixo `-resolute`? | **Não verificado** (sem ecossistema que leia a imagem, a pergunta fica sem objeto). A documentação só diz que, para tag com *pre-release*, sugere a mais nova "with a matching pre-release" ([E]) e lista como rótulos de *pre-release* do Docker "alpha, beta, rc, dev, preview, pre, nightly, snapshot, canary, unstable (heuristic detection)" ([R]); `resolute` não está na lista. Sobre digest, a documentação não diz. |
| 4 | Grupos cruzam ecossistemas? | `groups` não: [O] "You must configure groups per individual package ecosystem". **Existe `multi-ecosystem-groups`**: [R] "Define groups that span multiple package ecosystems to get a single Dependabot pull request"; [M] exige `patterns` em cada ecossistema ("The `patterns` key is defined for each ecosystem (required when using multi-ecosystem-group)"). Sem ecossistema que atualize a imagem (1 e 2), não há o que juntar ao pacote. |
| 5 | Tabela `PLAYWRIGHT_IMAGE_DIGESTS` | Vive no teste; nenhuma automação do Dependabot a atualiza (fato do repositório, não da documentação). |
| 7 | Renovate | **Não verificado** (host fora da rede permitida). Exige app no repositório: decisão do dono, não assumida (D1). |

**Resultado:** a primeira alternativa do critério do plano (um PR com pacote, tag e digest) **não tem suporte documentado** no Dependabot. A segunda (runbook + PR isolado) tem mecanismo documentado (`exclude-patterns` + PR individual). Segue a opção A.

## Decisões do @po (2026-12-06)

- **D1 = A.** Isolar o PR, runbook, guardrail. Cumpre a segunda alternativa do critério do plano sem decisão do dono. **B rejeitada nesta story:** a documentação não diz que `github-actions` ou `docker` leem `container.image` de workflow (perguntas 1 e 2), e mesmo com isso a tabela do guardrail continuaria manual. **C (Renovate) não é assumida:** fica como pergunta opcional ao dono, registrada no texto proposto para o plano, sem bloquear nada. Nenhum AC condicional (o antigo AC8 sai).
- **D2 = `exclude-patterns` com o nome exato, PR individual, sem grupo novo.** No grupo `development-minor-patch`, acrescentar `exclude-patterns:` com o item `"@playwright/test"` **entre aspas** (um escalar YAML simples não pode começar com `@`, indicador reservado da especificação YAML 1.2; a regra não foi relida agora, por isso a forma entre aspas é obrigatória: é válida em qualquer leitura). Nome exato, não `@playwright/*`. Não criar grupo só do pacote: pela documentação, o excluído vem em PR individual sem configuração adicional. O grupo `production-minor-patch` não precisa de exclusão (o pacote é `development`). `@axe-core/playwright` não é movido.
- **D3 = manter o limite da tabela** aceito na `REL-FIX-004` (D1 = A). A documentação não trouxe desenho em que a tabela deixe de existir.
- **D4 = runbook `docs/runbooks/atualizacao-playwright-ci.md`; `ci.yml` não muda.** Para quem chega pelo PR do Dependabot achar o runbook: (a) uma linha de comentário no `dependabot.yml`, logo acima do `exclude-patterns`, apontando o runbook; (b) uma linha na tabela de runbooks de `docs/README.md`. A mensagem do (b2) não muda (mudaria `ci-workflows.test.ts`, ver D5).
- **D5 = B-33 em PR próprio.** O guardrail vai num arquivo novo, `web/tests/unit/guardrails/dependabot.test.ts`; esta story não reabre `ci-workflows.test.ts`, então não é "o próximo item que reabre o arquivo". Regra do dono: um PR por item. B-34 não tem relação.
- **D6 = 0,5 d, teto 1 d.** Passou de 1 d: parar e reportar ao @po.

## Critérios de aceite

- [x] AC1. **Verificação documental registrada.** Perguntas 1 a 7 respondidas com URL e trecho, ou "não verificado"/"a documentação não diz", na seção "Avaliação do Dependabot". Cumprido na validação pelo @po (2026-12-06). O @devops não refaz; se, ao escrever o YAML, a página [R] mostrar algo diferente do citado, para e devolve ao @po.
- [x] AC2. **`@playwright/test` fora do grupo `development-minor-patch`.** No bloco `npm` de `/web`, o grupo `development-minor-patch` ganha, depois de `update-types`, com a indentação dos irmãos (8 espaços na chave, 10 no item):
  ```yaml
          # REL-FIX-010: PR próprio; troca da imagem do CI em docs/runbooks/atualizacao-playwright-ci.md
          exclude-patterns:
            - "@playwright/test"
  ```
  (o comentário pode ir acima da chave, com a mesma indentação). Verificação: `git diff -U0 <base> -- .github/dependabot.yml` mostra **só essas 3 linhas adicionadas** e nenhuma removida; os blocos `github-actions`, `/.aiox-core`, dashboard e o grupo `production-minor-patch` ficam idênticos.
- [x] AC3. **Guardrail de unidade `web/tests/unit/guardrails/dependabot.test.ts`.** Abre com o cabeçalho exigido por `guardrails-sem-import.test.ts` (primeira linha idêntica e a frase "Não conta para a cobertura (ITER-004 AC3, AC6)."), importa só `node:*`, lê o YAML por texto e regex, **descarta linhas de comentário antes de analisar**, e tem **exatamente 2** `test(...)`:
  - **G1 (estado do arquivo).** (i) Existe **exatamente um** item de `updates` com `package-ecosystem: npm` e `directory: /web`; (ii) o analisador encontra nele o grupo `development-minor-patch` (falha fechada: se a indentação mudar e nenhum grupo for lido, o teste falha em vez de passar vazio); (iii) o bloco não tem `multi-ecosystem-group:`; (iv) **nenhum grupo do bloco captura `@playwright/test`**, pela regra documentada: um grupo captura o pacote se não tem `dependency-type: production` **e** (não tem `patterns` **ou** algum item de `patterns` casa com o nome, com `*` como curinga) **e** nenhum item de `exclude-patterns` casa com o nome; (v) o item que exclui o pacote está entre aspas (`"` ou `'`). A mensagem de falha diz o arquivo, o grupo, o motivo ("o PR do pacote reprova o guardrail da imagem (b)/(b2) e seguraria o grupo") e o conserto (o trecho do AC2 e o runbook).
  - **G2 (autoteste do detector).** O mesmo detector, aplicado a amostras em texto dentro do teste, acusa: grupo `development` sem exclusão; exclusão com `@playwright/tests`; grupo novo com `patterns: ["*"]` sem exclusão; exclusão só em comentário; e **não** acusa: grupo com a exclusão do AC2; grupo com `dependency-type: production` sem exclusão. Igualdade exata (`deepEqual`) da lista de grupos acusados por amostra.
  Verificação: T2 (vermelho antes do AC2) e AC4.
- [x] AC4. **Mutações mortas.** Tabela "Mutações obrigatórias" abaixo, todas aplicadas uma por vez em cópia de trabalho, rodando `node --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts` em `web/`, e desfeitas (nunca commitadas). Cada uma falha no teste indicado; ao desfazer, o arquivo volta a 2/2. Verificação: tabela mutação → teste que falhou → trecho da mensagem, em "Medições"; `git diff <base> -- .github/dependabot.yml web/tests/unit/guardrails/dependabot.test.ts` no fim igual ao entregue.
- [x] AC5. **Runbook** `docs/runbooks/atualizacao-playwright-ci.md` com: quando se aplica (PR do Dependabot que sobe `@playwright/test`, que chega sozinho pela regra do AC2); passo a passo (ler a versão em `web/package-lock.json`, `node_modules/@playwright/test`; consultar o digest do **índice** no MCR com o `curl` de `ci.yml:309-311`, copiado com `<versão>`, cabeçalho `Docker-Content-Digest`; trocar tag e digest nos **dois** jobs (`e2e-public` e `e2e-cross-browser`); acrescentar `'<versão>': '<digest>'` em `PLAYWRIGHT_IMAGE_DIGESTS`, sem apagar entradas; rodar `npm test`, `npm run lint`, `npm run typecheck`; commitar no próprio branch do PR do Dependabot ou num PR do @devops que o substitua); o que o CI do PR confirma (os 4 checks públicos puxam a imagem; o log mostra a linha `Digest:` com o mesmo digest); o limite aceito (digest errado ou chave renomeada passa offline, quem pega é o CI); se o MCR não tiver `v<versão>-resolute` (não mesclar; não trocar sufixo nem imagem sem story nova; deixar o PR aberto e registrar); se o PR do Playwright vier **dentro** do grupo (isolamento falhou: não mesclar o grupo, registrar e abrir item no plano). Sem credencial (consulta anônima), sem PII. As linhas citadas (`ci.yml:315`, `:392`, `ci-workflows.test.ts:223`) são conferidas na hora de escrever. Verificação: `grep -c "Docker-Content-Digest" docs/runbooks/atualizacao-playwright-ci.md` ≥ 1; `grep -c "application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json"` ≥ 1 (mesmo cabeçalho do `ci.yml` e do (b2)); leitura do @qa.
- [x] AC6. **Resíduo declarado.** O CI não exercita o `dependabot.yml`; a unidade prova só que o arquivo tem a regra na sintaxe documentada. Registrar em "Medições" e no Change Log: o que só a próxima execução real do Dependabot em `/web` com atualização minor/patch do `@playwright/test` prova (PR individual do pacote; PR `development-minor-patch` sem ele; nenhum erro de configuração reportado pelo Dependabot). Vira linha de acompanhamento no texto proposto para o plano. **Não bloqueia o gate.**
- [x] AC7. **Escopo e gates.** `git diff --stat <base>..HEAD` (base = commit desta validação) lista **só**: `.github/dependabot.yml`, `docs/runbooks/atualizacao-playwright-ci.md`, `web/tests/unit/guardrails/dependabot.test.ts`, `docs/README.md` (uma linha adicionada na tabela de runbooks, nenhuma removida) e esta story. Na raiz: `npm run lint` saída 0; `npm run typecheck` saída 0; `npm test` com **depois = antes + 2** (hoje no `main`: 1033 → **1035**), `fail 0`, `cancelled 0`, `skipped 0`, `todo 0`, e o runner contando 1 arquivo a mais. Se o "antes" medido não for 1033, registrar o número real e manter "+2". Verificação: saídas em "Medições".

## Mutações obrigatórias (cópia de trabalho, uma por vez, desfeitas, nunca commitadas)

| Id | Mutação | Deve morrer em |
|---|---|---|
| M1 | Apagar `exclude-patterns:` e o item do grupo `development-minor-patch` | G1 (iv) |
| M2 | Trocar o item por `"@playwright/tests"` | G1 (iv) |
| M3 | Mover a exclusão para `production-minor-patch` | G1 (iv) |
| M4 | Comentar o item (`# - "@playwright/test"`), deixando a chave `exclude-patterns:` | G1 (iv) |
| M5 | Acrescentar, depois de `development-minor-patch`, um grupo `dev-all` com `dependency-type: development` e `patterns: ["*"]`, sem exclusão | G1 (iv) |
| M6 | Acrescentar `multi-ecosystem-group: tooling` ao bloco `npm` de `/web` | G1 (iii) |
| M7 | Tirar a exclusão de `/web` e pô-la no grupo `aiox-minor-patch` de `/.aiox-core` | G1 (iv) |
| M8 | Duplicar o bloco `npm` de `/web` inteiro | G1 (i) |
| M9 | Tirar as aspas do item (`- @playwright/test`) | G1 (v) |
| M10 | Renomear os grupos com indentação de 4 espaços (o analisador não lê nenhum grupo) | G1 (ii) |
| M11 | No teste, fazer o detector ignorar `exclude-patterns` | G2 (e G1) |
| M12 | No teste, fazer o detector ignorar `dependency-type: production` | G2 |

T2 (vermelho primeiro) não é mutação: é o teste contra o `dependabot.yml` de hoje, que tem de falhar em G1 (iv) apontando `development-minor-patch`.

## Critérios de parada

- A página [R] diverge do trecho citado no AC1 (por exemplo, `exclude-patterns` some ou muda de semântica): parar antes do YAML e devolver ao @po.
- O detector por regex não cabe em ~80 linhas legíveis ou precisa de parser de YAML: parar e reportar (não importar biblioteca; `guardrails-sem-import` proíbe).
- `lint`, `typecheck` ou `test` vermelhos por causa fora do escopo fechado: parar e reportar, sem corrigir fora do escopo.
- Qualquer necessidade de tocar `ci.yml`, `ci-workflows.test.ts`, `package.json` ou lockfile: parar e devolver ao @po.
- Passou de 1 d: parar e reportar.

## Tarefas

- [x] T1 (@po). Verificação documental (AC1), feita na validação.
- [x] T2 (@devops, TDD). Escrever `dependabot.test.ts` (AC3) antes de mudar o YAML; rodar e registrar G1 vermelho (iv, `development-minor-patch`) e G2 verde.
- [x] T3 (@devops). Alterar o grupo `development-minor-patch` (AC2); rodar o arquivo 2/2.
- [x] T4 (@devops). Escrever o runbook (AC5) e a linha em `docs/README.md` (D4).
- [x] T5 (@devops). Mutações M1 a M12 (AC4); `npm run lint`, `npm run typecheck`, `npm test` na raiz (AC7).
- [x] T6 (@devops). Declarar o resíduo do AC6; preencher "Medições" e File List; abrir o PR (um PR por item, sem B-33). Resíduo, Medições e File List feitos em 2026-12-06; PR #52 aberto pelo orquestrador depois do gate do @qa e mesclado em `c966431`.
- [x] T7 (@qa). Gate: reaplicar pelo menos M1, M2, M4, M5, M9 e M11; conferir AC7 por diff. Feito: gate CONCERNS sem bloqueio, M1 a M12 reaplicadas (`docs/qa/gates/REL-FIX-010-imagem-do-playwright-no-ci-acompanha-o-pacote.yml`).

## Riscos

- **A mudança do `dependabot.yml` não é exercitada pelo CI.** Só a próxima execução real com atualização do Playwright prova o isolamento. Resíduo declarado (AC6), não bloqueante.
- **Isolar o pacote não troca a imagem:** o PR do Playwright continua reprovando o guardrail (b) até a troca manual. Esperado; o runbook existe por isso.
- **Fonte do digest é o MCR, externa.** O runbook pode ficar desatualizado se a Microsoft mudar a URL do índice ou o sufixo `-resolute`. Mitigação: o `curl` é o mesmo texto do `ci.yml` e do (b2).
- **Teste sem parser de YAML.** Regex é frágil a reformatação. Mitigação: G1 (ii) falha fechado **só quando nenhum grupo é lido** (por exemplo, a indentação de `groups:` ou dos nomes muda e o `development-minor-patch` some da leitura); G2 autotesta o detector; a mensagem diz o conserto. **Limite conhecido (TEST-RF10-01, low, corrigido pelo @po em 2026-12-06):** o G1 **não** falha fechado para um grupo **novo** que capture `@playwright/test` quando o nome vem entre aspas (`"dev-all":`), tem `|` (`dev|all:`, nome aceito pela documentação) ou o grupo é escrito em forma de fluxo (`dev-all: {dependency-type: development}`). Nesses casos `groupsOf` não reconhece a linha como nome de grupo (`^ {6}([\w.-]+):\s*$`) e junta as linhas ao grupo anterior, ou as descarta se ainda não há grupo, sem aviso; o teste passa verde. Vale também quando esse grupo vem antes do `development-minor-patch`. O arquivo de hoje não tem nenhuma dessas formas: risco de regressão, não defeito atual. Tratamento na linha B-35 do plano (texto em "Decisões do @po sobre os achados do gate").
- **Documentação pode mudar.** As citações valem para 2026-12-06.

## Fora de escopo

- Qualquer mudança em `ci.yml`, `ci-workflows.test.ts` (inclusive a mensagem do (b2)), `web/src/`, `supabase/`, produção.
- B-33 e B-34.
- Ecossistema `docker`, `multi-ecosystem-groups` e Renovate (D1).
- Digest de imagens em outros pontos (não há outros `container:` hoje).

## Texto proposto para o plano e o STATUS (não editado nesta story)

- Plano, linha B-13: ao fechar, "Pacote isolado do grupo por `exclude-patterns` (PR individual, conforme a documentação do Dependabot lida em 2026-12-06); runbook `docs/runbooks/atualizacao-playwright-ci.md`; a documentação não diz que algum ecossistema do Dependabot atualize `container.image` de workflow (REL-FIX-010)".
- Acompanhamento (AC6): "Na primeira atualização minor/patch do `@playwright/test` pelo Dependabot depois do merge, conferir que veio como PR individual e que o PR `development-minor-patch` não o contém."
- Pergunta opcional ao dono (sem prazo, não bloqueia): instalar o Renovate para tentar o PR único com pacote, tag e digest.
- Linha nova B-35 (TEST-RF10-01): texto em "Decisões do @po sobre os achados do gate", abaixo. O orquestrador cria a linha; esta story não edita o plano.

## Testing

- Unidade: `npm test` (inclui `web/tests/unit/guardrails/dependabot.test.ts`, 2 casos).
- Estático: `npm run lint`, `npm run typecheck`.
- Mutações M1 a M12 (AC4).
- Execução real do Dependabot: resíduo (AC6).

## File List

Final (@devops, 2026-12-06; `git diff --numstat a656653..HEAD`, contagens na seção Medições):

- `.github/dependabot.yml` (modificado, 3 linhas adicionadas)
- `docs/runbooks/atualizacao-playwright-ci.md` (novo)
- `web/tests/unit/guardrails/dependabot.test.ts` (novo)
- `docs/README.md` (modificado, 1 linha na tabela de runbooks)
- `docs/stories/REL-FIX-010.imagem-do-playwright-no-ci-acompanha-o-pacote.md` (esta story)

## Validação do @po (2026-12-06)

**Checklist de 10 pontos** (`.claude/rules/story-lifecycle.md`):

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK (longo; não alterado) |
| 2 | Descrição completa | OK; fatos do @sm conferidos por leitura na `169697f`: grupos e ordem do `dependabot.yml`, `devDependencies` em `package.json:65-67`, lockfile 1.61.1 (`:1776-1777`), `ci.yml:315` e `:392`, guardrails (b) `:262-275`, (b2) `:330-345`, (b3) `:347-355`, (g) `:305-309`, tabela `:223`, limite `:218-222`, `ALLOWED_RUNTIME_MODULE` `guardrails-sem-import.test.ts:14`. Acrescentados: cabeçalho obrigatório dos guardrails e descoberta por glob |
| 3 | ACs testáveis | Parcial no rascunho: AC1 dependia de rede; AC2 sem trecho exato; AC3 sem número de casos nem regra de captura; AC4 com 3 mutações; AC7 sem contagem; AC8 condicional. Corrigidos: trecho do AC2, G1/G2, 12 mutações, 1033 → 1035, AC8 removido |
| 4 | Escopo IN/OUT | OK após ajuste: lista fechada de 5 arquivos, `docs/README.md` incluído por D4 |
| 5 | Dependências | OK (`REL-FIX-002` e `REL-FIX-004` mescladas) |
| 6 | Estimativa | OK (0,5 d, teto 1 d) |
| 7 | Valor | OK (o PR agrupado de desenvolvimento deixa de ficar vermelho por causa do Playwright) |
| 8 | Riscos | OK; faltavam critérios de parada. Escritos |
| 9 | Definição de pronto | OK (AC7 por diff e contagem; resíduo AC6 declarado) |
| 10 | Alinhamento com o plano | OK: cumpre a segunda alternativa do critério da B-13, com a primeira avaliada na documentação |

**Nota: 9/10. GO.** Perguntas que bloqueavam (6, 1, 2, 4) respondidas com a documentação oficial; a opção A tem mecanismo documentado. Ponto descontado: o isolamento real só se prova na próxima execução do Dependabot (resíduo aceito, AC6).

**Achado da validação:** um item `- @playwright/test` sem aspas não é escalar YAML simples válido (o `@` é reservado). O AC2 e o G1 (v) exigem aspas.

**Primeiro passo do @devops:** T2, escrever o guardrail e vê-lo falhar contra o `dependabot.yml` de hoje, antes de tocar o YAML.

## Medições

### @devops (2026-12-06, worktree em `local/b13`, base `a656653`)

**Ambiente.** O worktree não tinha `node_modules`: `npm ci --no-audit --no-fund` em `web/` (589 pacotes, saída 0). Por regra da missão (outra medição de E2E na mesma máquina), não foram executados build do Next, servidor nem Playwright.

**AC1 (critério de parada).** A página [R] não foi relida pelo @devops (sem divergência a apontar; o AC1 não pede refazer). Nada a devolver ao @po.

**T2, vermelho antes do YAML.** `node --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts` em `web/`, com o `dependabot.yml` da base: `not ok 1` (G1), `ok 2` (G2). Mensagem do G1: ".github/dependabot.yml: o grupo [development-minor-patch] do bloco npm de /web captura @playwright/test; o PR do pacote reprova o guardrail da imagem (b)/(b2) e seguraria o grupo. Conserto: …". Depois do AC2: 2/2.

**AC2.** `git diff -U0 a656653 -- .github/dependabot.yml`: um único trecho `@@ -31,0 +32,3 @@` com as 3 linhas do AC2 (comentário acima da chave), nenhuma removida. Leitura de conferência com `yaml.safe_load` (Python, fora do teste): o grupo vira `{'dependency-type': 'development', 'update-types': ['minor', 'patch'], 'exclude-patterns': ['@playwright/test']}`.

**AC3.** Detector por regex (sem parser de YAML, só `node:*`), comentários de linha inteira descartados antes da análise, exatamente 2 `test(...)`. Leitura conservadora registrada no código: grupo com `patterns` ausente **ou vazio** conta como "vale para tudo".

**AC4, mutações** (script fora do repositório, `dev-b13/mutacoes.mjs`; cada mutação aplicada sozinha, arquivo restaurado e o teste rodado de novo: 2/2 depois de cada uma; ao fim, `dependabot.yml` e o teste byte a byte iguais ao entregue):

| Id | Teste que falhou | Primeira linha da mensagem |
|---|---|---|
| M1 | G1 (iv) | o grupo [development-minor-patch] do bloco npm de /web captura @playwright/test; … |
| M2 | G1 (iv) | o grupo [development-minor-patch] do bloco npm de /web captura @playwright/test; … |
| M3 | G1 (iv) | o grupo [development-minor-patch] do bloco npm de /web captura @playwright/test; … |
| M4 | G1 (iv) | o grupo [development-minor-patch] do bloco npm de /web captura @playwright/test; … |
| M5 | G1 (iv) | o grupo [dev-all] do bloco npm de /web captura @playwright/test; … |
| M6 | G1 (iii) | o bloco npm de /web não pode ter multi-ecosystem-group (fora do escopo da REL-FIX-010) |
| M7 | G1 (iv) | o grupo [development-minor-patch] do bloco npm de /web captura @playwright/test; … |
| M8 | G1 (i) | esperado exatamente um item npm com directory /web, achados 2 |
| M9 | G1 (v) | no grupo [development-minor-patch], o item @playwright/test de exclude-patterns tem de estar entre aspas (o @ é reservado no YAML). … |
| M10 | G1 (ii) | o analisador não leu o grupo development-minor-patch do bloco npm de /web (grupos lidos: []); indentação mudou? … |
| M11 | G2 e G1 (iv) | G2: amostra "grupo novo com patterns ["*"] sem exclusão"; G1: o grupo [development-minor-patch] … captura @playwright/test |
| M12 | G2 e G1 (iv) | G2: amostra "produção sem exclusão"; G1: o grupo [production-minor-patch] … captura @playwright/test |

Todas as mensagens do G1 começam por `.github/dependabot.yml:`. Nenhuma mutação sobreviveu. M12 também derruba o G1 (o grupo `production-minor-patch` real passa a capturar); a story pede G2, que também falhou.

**AC5.** `grep -c "Docker-Content-Digest" docs/runbooks/atualizacao-playwright-ci.md` = 1; `grep -c "application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json" docs/runbooks/atualizacao-playwright-ci.md` = 1. Linhas citadas conferidas na hora de escrever: `ci.yml:315` e `:392` (`container.image`), `ci.yml:309-311` (comentário do `curl`), `ci-workflows.test.ts:223` (`PLAYWRIGHT_IMAGE_DIGESTS`), lockfile `:1776-1777` (1.61.1). O `curl` do runbook **não foi executado** (o procedimento é para a próxima versão; nada a consultar agora). Leitura do @qa pendente.

**AC6, resíduo declarado (não bloqueia).** O CI não exercita o `dependabot.yml`; a unidade prova só que o arquivo tem a regra na sintaxe documentada. Só a próxima execução real do Dependabot em `/web` com atualização minor/patch do `@playwright/test` prova: PR individual do pacote; PR `development-minor-patch` sem ele; nenhum erro de configuração reportado pelo Dependabot.

**AC7.** Da raiz do worktree: `npm run lint` saída 0; `npm run typecheck` saída 0; `npm test` saída 0 com `ℹ tests 1035`, `pass 1035`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 0`, runner com "91 arquivos". Antes (mesmo worktree, `dependabot.test.ts` retirado temporariamente para fora do repositório e devolvido idêntico): `ℹ tests 1033`, `fail 0`, "90 arquivos". Depois = antes + 2, um arquivo a mais. Escopo, `git diff --numstat a656653..HEAD` (adições, remoções, arquivo), além desta story:

```
3	0	.github/dependabot.yml
1	0	docs/README.md
80	0	docs/runbooks/atualizacao-playwright-ci.md
137	0	web/tests/unit/guardrails/dependabot.test.ts
```

`docs/README.md`: uma linha adicionada na tabela de runbooks, nenhuma removida. Nenhuma linha em `ci.yml`, `ci-workflows.test.ts`, `web/src/`, `supabase/`, `package.json` ou lockfile.

Registrado pelo @po em 2026-12-06: documentação do Dependabot lida (URLs [R], [E], [O], [M] acima); `npm test` não rodado na validação (contagem de referência 1033, medida no gate da `REL-FIX-008`).

## QA Results

### Gate do @qa (Quinn), 2026-12-06: CONCERNS

Arquivo: `docs/qa/gates/REL-FIX-010-imagem-do-playwright-no-ci-acompanha-o-pacote.yml`. Revisão de `a656653..4534561`.

- **ACs:** AC1 a AC7 atendidos, reconferidos por execução própria (AC6 é resíduo declarado e não bloqueia).
- **Vermelho e verde:** com o `dependabot.yml` da `a656653`, o G1 falha na asserção (iv) com `[development-minor-patch]` e o G2 passa. Com o entregue, 2/2.
- **YAML:** válido no PyYAML. A única diferença para a base é `exclude-patterns: ['@playwright/test']` no grupo `development-minor-patch` de `/web`. O `diff -U0` dá um trecho só, +3/-0.
- **Mutações:** as 12 da story, reescritas pelo @qa, morrem no teste previsto. Das 30 extras, um oráculo semântico (PyYAML mais a regra da documentação) classificou cada uma. 14 morrem (6 por falso vermelho, do lado seguro) e 6 passam com verde correto. Há 4 falsos verdes reais: grupo novo com nome entre aspas, com `|` ou em forma de fluxo, inclusive antes de `development-minor-patch` (TEST-RF10-01, low, não bloqueia). As demais são exóticas ou fora do recorte (INFO-RF10-02).
- **Documentação** (as 4 URLs baixadas de novo): confirma `exclude-patterns`, o PR individual do pacote excluído, a precedência do primeiro grupo e que um grupo sem `dependency-type` inclui todos os tipos. O grupo de produção não captura o pacote, que está em `devDependencies`. Com isso, a leitura conservadora do detector está correta. As citações das perguntas 1, 2 e 4 batem com o texto atual.
- **Runbook:** linhas citadas, `curl` e cabeçalho conferidos contra `ci.yml`, a mensagem do (b2) e `ci-workflows.test.ts:223`. Não falta passo. Sem segredo nem PII.
- **Gates:** lint 0, typecheck 0, `npm test` 1035/1035 (91 arquivos, 0 pulado). Diff com só os 5 arquivos. `git status` limpo depois de tudo.
- **Gate de origem:** o gate da `REL-FIX-002` não tem achado aberto da decisão C. Há uma anotação opcional em `closures_for_origin_gates`.
- **Não verificado:** execução real do Dependabot (AC6), `curl` ao MCR, build, servidor e E2E (proibidos nesta missão), CI do PR (não aberto) e CodeRabbit (indisponível aqui).
- **Status:** o @qa não mudou o Status nem os checkboxes. Recomenda marcar a T7 com este gate e passar a Done depois do merge.

## Decisões do @po sobre os achados do gate (2026-12-06)

1. **TEST-RF10-01 (low): aceito, decisão A. Vai para linha própria do plano (B-35), sem segurar o merge.** Conferido por leitura em `web/tests/unit/guardrails/dependabot.test.ts:58-79`: `groupsOf` só abre grupo quando a linha casa `^ {6}([\w.-]+):\s*$`; qualquer outra linha de 6 espaços vai para `raw.at(-1)?.body` (grupo anterior) ou é descartada, sem asserção. Nome entre aspas, com `|` ou grupo em fluxo não casam, então a descrição do @qa procede (falsos verdes X10, X11, X12 e X22 do gate). Justificativa: o `dependabot.yml` entregue não tem nenhuma dessas formas, então o guardrail prova hoje o que o AC3 pede; o risco é de regressão futura, que exige alguém criar um grupo novo numa forma incomum, e mesmo nesse caso o efeito é só o PR do Playwright voltar a ficar agrupado e vermelho no guardrail da imagem (b)/(b2), que continua de pé (nada passa para produção). É a mesma classe do precedente TEST-RF7-01 → B-33, e a regra do dono é um PR por item; corrigir agora reabriria um AC3 já atendido e reproduzido, sem ganho de segurança que justifique segurar o merge.
2. **Afirmação errada corrigida:** em "Riscos", "G1 (ii) falha fechado" passou a dizer o que o teste garante (falha fechada só quando nenhum grupo é lido) e o limite conhecido, com referência ao TEST-RF10-01. **O texto do AC3 não muda e nenhum checkbox muda:** o AC3 (ii) já restringe a falha fechada a "se a indentação mudar e nenhum grupo for lido", o que é verdadeiro; ele não afirma cobrir grupo novo com nome entre aspas, com `|` ou em fluxo.
3. **INFO-RF10-02 e INFO-RF10-03:** sem ação (já `accepted` no gate). Quem fizer a B-35 avalia a mensagem de "forma de grupo não reconhecida" sugerida na INFO-RF10-03.

**Texto proposto para a linha B-35 do plano (o orquestrador cria; esta story não edita o plano):**

| B-35 | Guardrail do `dependabot.yml` (`web/tests/unit/guardrails/dependabot.test.ts`, `groupsOf`), achado TEST-RF10-01 do gate da `REL-FIX-010` (low): um grupo **novo** que capture `@playwright/test` passa despercebido no G1 quando o nome vem entre aspas (`"dev-all":`), tem `\|` (`dev\|all:`, aceito pela documentação do Dependabot) ou o grupo é escrito em forma de fluxo (`dev-all: {dependency-type: development}`), inclusive antes do `development-minor-patch`; as linhas são juntadas ao grupo anterior sem aviso. Hoje o arquivo não tem nenhuma dessas formas (risco de regressão). Recusar, em `groupsOf`, toda linha de 6 espaços que não seja nome de grupo reconhecido, aceitando nomes entre aspas e com `\|`, com falha "forma de grupo não reconhecida" que diga o conserto. Fazer junto do próximo item que reabrir esse arquivo | `@devops`, `@qa` | REL-FIX-010 mesclada | 0,25 d | As burlas X10, X11, X12 e X22 do gate da `REL-FIX-010` morrem no G1 com mensagem que diz o grupo e o conserto, e entram como amostras no G2; as mutações M1 a M12 continuam mortas; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes |

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-13 do plano. Leitura de `dependabot.yml`, `ci.yml:314-316` e `:391-393`, `ci-workflows.test.ts`, `REL-FIX-002`, `REL-FIX-004`, `REL-FIX-007`. Documentação do Dependabot e do Renovate **não verificada** (sem rede para `docs.github.com`). Nada executado: nem `npm test`. | @sm |
| 2026-12-06 | 0.2 | Validada: GO 9/10. Documentação oficial lida (`exclude-patterns`, PR individual do excluído, precedência do primeiro grupo, `multi-ecosystem-groups`; nenhum ecossistema documentado lê `container.image` de workflow). Decisões D1 = A, D2 = `exclude-patterns` com nome exato entre aspas e PR individual, D3 = manter limite, D4 = runbook com apontamento no `dependabot.yml` e em `docs/README.md` sem tocar `ci.yml`, D5 = B-33 em PR próprio, D6 = 0,5 d com teto 1 d. AC1 cumprido; AC2 com trecho exato; AC3 com G1/G2; mutações M1 a M12; AC7 com 1033 → 1035 e escopo de 5 arquivos; AC8 condicional removido; critérios de parada. Executor único @devops. Status: Draft → Ready | @po (Pax) |
| 2026-12-06 | 0.3 | Implementada: `exclude-patterns: ["@playwright/test"]` no grupo `development-minor-patch` (3 linhas), guardrail `dependabot.test.ts` (G1/G2; vermelho em G1 (iv) antes do YAML), runbook `atualizacao-playwright-ci.md` e linha em `docs/README.md`. Mutações M1 a M12 mortas. `lint` e `typecheck` 0; `npm test` 1033 → 1035, 0 falha. Resíduo AC6 declarado: só a próxima execução real do Dependabot prova o PR individual. Não executados: build, servidor, Playwright, `curl` ao MCR, PR. Status: Ready → InReview | @devops (Gage) |
| 2026-12-06 | 0.4 | Decisão do @po sobre o gate (CONCERNS): TEST-RF10-01 (low) aceito como risco de regressão, com linha própria proposta (B-35) e sem segurar o merge; conferido por leitura de `groupsOf` (`dependabot.test.ts:58-79`). Corrigida em "Riscos" a afirmação de que o G1 falha fechado para essas formas: vale só quando nenhum grupo é lido; limite registrado. Texto do AC3 e checkboxes sem mudança (o AC3 (ii) já era restrito à indentação). Status sem mudança. | @po (Pax) |
| 2026-12-06 | 0.5 | PR #52 mesclado em `c966431`. CI do PR no commit testado `74e291c`, run `47665831137`: 12 jobs `success` e 1 `skipped` na tentativa 1; "E2E Public" 174 passed e 4 skipped; os três "E2E Smoke" 3 passed cada; nenhum teste repetido; nenhum artefato de rastro. Check do próprio GitHub ".github/dependabot.yml" (app `dependabot`, "Dependabot config file validation"): `success`, "All changes look good". T6 e T7 marcadas. Resíduo do AC6 segue aberto como acompanhamento no plano (B-13). Status: InReview → Done | @devops (orquestrador) |
| 2026-12-06 | 0.6 | Observação depois do merge (AC6, parcial): cerca de 1 minuto depois do merge o Dependabot abriu 8 PRs (#53 a #60). O PR #57, do grupo `development-minor-patch` de `/web`, traz 3 pacotes (`@tailwindcss/postcss`, `eslint-config-next`, `tailwindcss`) e **não** traz `@playwright/test`, embora o registro do npm tenha versão mais nova (1.65.2 contra 1.61.1 no lockfile, consultado em 2026-12-06). O PR individual do `@playwright/test` **não apareceu**; causa não determinada (hipótese não provada: `open-pull-requests-limit: 5` do bloco de `/web`, que tem 5 PRs abertos: #12, #13, #14, #57 e #60). O AC6 segue aberto até esse PR individual aparecer | @devops (orquestrador) |
