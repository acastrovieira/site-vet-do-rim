# Runbook: atualização do Playwright no CI (pacote, tag e digest da imagem)

- **Story:** [`REL-FIX-010`](../stories/REL-FIX-010.imagem-do-playwright-no-ci-acompanha-o-pacote.md) (item B-13; decisões D1 a D4). Origem do desenho da imagem: [`REL-FIX-002`](../stories/REL-FIX-002.instalacao-de-navegador-do-ci-com-timeout-retry-e-cache.md); limite da tabela: `REL-FIX-004` (D1 = A).
- **Escrito por:** @devops (Gage), 2026-12-06.
- **Executor:** @devops, por PR normal. Não envolve produção, banco, segredo nem credencial: a consulta ao registro é anônima.
- **Sem segredos e sem PII neste documento.**

---

## 1. Quando se aplica

Quando chega um PR do Dependabot que sobe `@playwright/test` em `web/package.json` e `web/package-lock.json`.

- Pela regra da `REL-FIX-010`, esse PR vem **sozinho**: em `.github/dependabot.yml`, o grupo `development-minor-patch` do bloco `npm` de `/web` tem `exclude-patterns: ["@playwright/test"]`, e a documentação do Dependabot diz que dependência fora de grupo vem em PR individual. O guardrail `web/tests/unit/guardrails/dependabot.test.ts` confere que nenhum grupo do bloco captura o pacote.
- O PR chega **vermelho** no CI, e isso é esperado: os guardrails (b) e (b2) de `web/tests/unit/guardrails/ci-workflows.test.ts` exigem que a tag da imagem seja a versão do lockfile e que o digest esteja na tabela `PLAYWRIGHT_IMAGE_DIGESTS`. O Dependabot não troca a imagem: a documentação lida na `REL-FIX-010` não diz que algum ecossistema dele leia `container.image` de workflow. A troca é manual, por este runbook.
- A mesma troca vale para uma subida manual do pacote feita por story.

## 2. Os três pontos a trocar

| Ponto | Onde (conferido em 2026-12-06) |
|---|---|
| Tag e digest da imagem do job `e2e-public` | `.github/workflows/ci.yml:315` (`container.image`) |
| Tag e digest da imagem do job `e2e-cross-browser` (matriz de 3) | `.github/workflows/ci.yml:392` (`container.image`) |
| Entrada versão → digest | `web/tests/unit/guardrails/ci-workflows.test.ts:223` (`PLAYWRIGHT_IMAGE_DIGESTS`) |

Os números de linha mudam com o tempo; procure por `mcr.microsoft.com/playwright:` e por `PLAYWRIGHT_IMAGE_DIGESTS`.

## 3. Passo a passo

1. **Ler a versão nova** no lockfile do PR: em `web/package-lock.json`, a entrada `"node_modules/@playwright/test"` e o campo `"version"` logo abaixo. Chame-a de `<versão>` (por exemplo, `1.61.1` hoje).
2. **Consultar o digest do índice** da imagem `mcr.microsoft.com/playwright:v<versão>-resolute`, com o mesmo comando dos comentários de `ci.yml:309-311` e do guardrail (b2), trocando `<versão>`:

   ```bash
   curl -sS -D - -o /dev/null -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' \
     https://mcr.microsoft.com/v2/playwright/manifests/v<versão>-resolute
   ```

   O digest é o valor do cabeçalho `Docker-Content-Digest` da resposta (`sha256:` seguido de 64 caracteres hexadecimais). O cabeçalho `Accept` pede o **índice** (multiplataforma), não o manifesto de uma arquitetura: é esse digest que vai no `ci.yml` e na tabela. Resposta 404 ou sem `Docker-Content-Digest`: ver a seção 6.
3. **Trocar tag e digest nos dois jobs** (`e2e-public` e `e2e-cross-browser`), deixando as duas linhas idênticas:

   ```yaml
       container:
         image: mcr.microsoft.com/playwright:v<versão>-resolute@sha256:<digest>
         options: --user 1001
   ```

   Trocar só a tag não basta: com digest, o Docker ignora a tag e rodaria a imagem antiga. Não mudar `options` nem o sufixo `-resolute`.
4. **Acrescentar a entrada** `'<versão>': '<digest>'` em `PLAYWRIGHT_IMAGE_DIGESTS`, **sem apagar** as entradas anteriores. O guardrail (b3) reprova digest repetido entre versões (sinal de cópia errada).
5. **Rodar na raiz do repositório**: `npm test`, `npm run lint` e `npm run typecheck`. Os guardrails (b), (b2), (b3) e (g) de `ci-workflows.test.ts` têm de passar.
6. **Commitar** no próprio branch do PR do Dependabot ou abrir um PR do @devops que o substitua (e fechar o do Dependabot com referência ao novo). Mensagem no padrão do projeto, por exemplo `ci(e2e): imagem do Playwright v<versão>-resolute [Story <id>]`.

## 4. O que o CI do PR confirma

- Os 4 checks públicos de navegador (`E2E Public` e os 3 `E2E Smoke (...)` da matriz) puxam a imagem nova. No log do CI, a linha `Digest:` do `docker pull` mostra o mesmo digest colado no `ci.yml`.
- Os 4 verdes confirmam que o digest existe no registro e que os navegadores da imagem são os da versão do pacote. Sem isso, os testes falham com `Executable doesn't exist` ou no `docker pull`.

## 5. Limite aceito (offline não pega tudo)

Os guardrails de unidade conferem só a **coerência** entre lockfile, tag e tabela. Um digest errado colado na tabela e no `ci.yml`, ou a chave da tabela renomeada para a versão nova mantendo o digest antigo, **passam offline**: quem pega é a primeira execução do CI do PR (seção 4). Decisão registrada na `REL-FIX-004` (D1 = A) e mantida na `REL-FIX-010` (D3). Por isso, **não mesclar** com os 4 checks públicos vermelhos nem pulados.

## 6. Se o MCR não tiver `v<versão>-resolute`

- **Não mesclar** o PR do pacote.
- **Não trocar** o sufixo (`-resolute`) nem a imagem por outra sem story nova (a escolha da imagem é decisão da `REL-FIX-002`).
- Deixar o PR aberto, registrar no PR a data da consulta e a resposta do registro (código HTTP), e repetir a consulta depois. Persistindo, abrir item no plano vigente.

## 7. Se o PR do Playwright vier dentro do grupo

Se `@playwright/test` aparecer dentro do PR agrupado `development-minor-patch`, o isolamento falhou (por exemplo, mudança de comportamento do Dependabot ou da configuração):

- **Não mesclar** o PR do grupo.
- Registrar no PR o que veio junto e conferir `.github/dependabot.yml` e o guardrail `dependabot.test.ts`.
- Abrir item no plano vigente para tratar o isolamento. A troca da imagem, se feita no mesmo PR, segue as seções 3 a 5.

## 8. Referências

- `.github/dependabot.yml` (grupo `development-minor-patch` do bloco `npm` de `/web`).
- `web/tests/unit/guardrails/dependabot.test.ts` (G1 e G2, `REL-FIX-010`).
- `web/tests/unit/guardrails/ci-workflows.test.ts` (guardrails (b), (b2), (b3) e (g), `REL-FIX-002`).
- Documentação do Dependabot lida em 2026-12-06: URLs na seção "Avaliação do Dependabot" da story `REL-FIX-010`.
