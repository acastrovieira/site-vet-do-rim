# B-26: teste instável no Firefox (`cross-browser-smoke.spec.ts`, duas abas da planilha pública), investigação de 2026-12-09

**Agente:** `@qa` (Quinn). **Base:** `origin/main` = `112b9eb` (worktree `local/b26`). **Escopo:** investigação, somente leitura. Nada em `web/src`, no teste nem em `.github/workflows` foi alterado; nenhum job foi disparado nem repetido.
**Conclusão:** **causa segue não determinada.** Nenhuma ocorrência nova desde a nona (0 em 80 execuções do `firefox-smoke`). Os logs das 9 ocorrências registradas foram relidos e mostram três perfis de parada. O rastro não pôde ser lido (rede do ambiente negou o host do artefato). Não há Firefox no ambiente local, então não houve reprodução.

## 1. Contagem (API REST do GitHub, `gh api`, paginada com `per_page=100`)

Fonte: `repos/<repo>/actions/workflows/277064518/runs` (workflow "CI - Vet do Rim"), depois `actions/runs/<id>/jobs?filter=all` (todas as tentativas) e `actions/jobs/<id>/logs` de cada job "E2E Smoke (firefox-smoke)". Ocorrência = log do job com `##[notice] N flaky` envolvendo o teste `free lab prevents silent loss when two tabs save the same revision`.

| Janela | Runs | Execuções do job `firefox-smoke` | Com "flaky" no log | Ocorrências da B-26 |
|---|---|---|---|---|
| 2026-12-06T00:39Z (run `47588917854`) até a nona ocorrência (run `47967812478`, inclusive) | 126 | 127 (o run `47645998402` tem 2 tentativas) | 10 | **9** (as 9 já registradas; a décima é o run `47646400567`, sabotagem proposital da `REL-FIX-007` em outro teste, linha 21, já documentada na story dela) |
| **Depois da nona ocorrência**: runs `47968834711` a `48413647569` (job iniciado em 2026-12-08T02:12Z até o último job terminado em 2026-12-09T21:52:39Z) | 80 (40 `pull_request`, 40 `push`) | 80, todas tentativa 1, `success`, `3 passed` no log | 0 | **0** |

- A releitura da primeira janela confirmou que a linha do plano não deixou ocorrência de fora.
- Taxa na primeira janela: 9 em 127 (cerca de 7,1%). Se essa taxa fosse constante e as execuções independentes, a chance de 0 em 80 seria cerca de 0,28%. **Isso é só indicativo:** as ocorrências vieram agrupadas (2 em 3 execuções seguidas na noite de 2026-12-06), então a taxa não parece constante. A queda não tem explicação comprovada (ver H8 e H9).
- Total de 2026-12-06 até hoje: 9 ocorrências em 207 execuções do `firefox-smoke`.

## 2. Ocorrências e ponto de parada (logs de job, todos ainda disponíveis)

Todas foram na tentativa 1 do run e passaram na repetição (`1 flaky`, `2 passed`), job `success`, mesma imagem de runner (`ubuntu26/20261129.15`, runner 2.338.2) e mesmo contêiner do Playwright (v1.61.1, fixado por digest no `ci.yml`).

| # | Run | Evento (cabeça) | Data (UTC) | Erro no log | Capturas de tela anexadas no log | Rastro | Ponto de parada | Perfil |
|---|---|---|---|---|---|---|---|---|
| 1 | `47594647590` | `workflow_dispatch` (`11d359d`) | 2026-12-06 01:47 | só `Test timeout of 60000ms exceeded` | 1 | não guardado | não identificado (só a aba A existia) | B |
| 2 | `47595504201` | `workflow_dispatch` (`8f59f1a`) | 2026-12-06 01:57 | só `Test timeout` | 3 | não guardado | não identificado (3 abas abertas) | C |
| 3 | `47598416139` | `workflow_dispatch` (`210e991`) | 2026-12-06 02:32 | só `Test timeout` (teste na linha 50: o run tinha a sabotagem da `REL-FIX-006` em outro teste, que deslocou 1 linha) | 3 | lido antes (registro do plano) | `lockPage.evaluate(...)` | C |
| 4 | `47683733192` | `pull_request` PR #66 (`afdfbb1`) | 2026-12-06 18:14 | só `Test timeout` | 3 | lido antes (registro do plano) | `lockPage.evaluate(...)` | C |
| 5 | `47705849921` | `push` `main` (`11df9b1`) | 2026-12-06 21:48 | `Error: page.reload: Test timeout of 60000ms exceeded`, call log `waiting for navigation until "load"`, linha 60 | 0 | lido antes (registro do plano) | `pageA.reload()` (linha 60) | A |
| 6 | `47707365615` | `pull_request` PR #75 (`a162d24`) | 2026-12-06 22:03 | só `Test timeout` | 3 | não lido | não identificado (3 abas abertas) | C |
| 7 | `47733982755` | `pull_request` PR #82 (`287b17b`) | 2026-12-07 02:15 | só `Test timeout` | 3 | não lido | não identificado (3 abas abertas) | C |
| 8 | `47868861889` | `push` `main` (`246646c`) | 2026-12-07 16:41 | só `Test timeout` | 3 | não lido | não identificado (3 abas abertas) | C |
| 9 | `47967812478` | `pull_request` PR #104 (`387bb4a`) | 2026-12-08 02:07 | `Error: page.reload: Test timeout of 60000ms exceeded`, `waiting for navigation until "load"`, linha 60 | 0 | não lido | `pageA.reload()` (linha 60) | A |

Perfis observados nos logs:

- **A (ocorrências 5 e 9):** o Playwright nomeia a chamada pendente (`page.reload`, esperando `load`) e **não anexa nenhuma captura de tela**, só o rastro. Parada no preparo do teste, antes de existir a aba B ou a de lock.
- **B (ocorrência 1):** sem chamada nomeada, 1 captura (só a aba A existia). Ponto exato desconhecido: entre a linha 54 e a criação das abas (linha 62).
- **C (ocorrências 2, 3, 4, 6, 7 e 8):** sem chamada nomeada, 3 capturas (3 abas abertas, portanto depois das linhas 62 e 63). Nas duas com rastro lido (3 e 4), a chamada pendente era `lockPage.evaluate(...)` (linha 91, antes da linha de corte `:105` da COND-RF15-01). Nas outras quatro, pelo log, não dá para dizer se a parada foi antes ou depois de `:105`; o perfil de log é igual ao das ocorrências 3 e 4, o que é compatível com a mesma parada, mas **não prova**.

Observação (não é prova): nos dois casos em que a chamada pendente é conhecida, ela é a primeira operação do Playwright numa aba logo depois de uma navegação (o `reload` logo após o `goto` e o `evaluate` da `lockPage` logo após o `goto` em paralelo). No perfil A, a ausência de captura de tela é compatível com o Playwright não conseguir falar com a aba A durante a navegação pendente.

## 3. Rastro: tentativa de download (uma vez, sem contorno)

- Artefato mais recente: `playwright-smoke-firefox-smoke-1`, id `16126907407`, do run `47967812478` (nona ocorrência), 12.089.722 bytes, `expired: false`, expira em 2026-12-15T02:07:58Z.
- Comando: `gh api repos/<repo>/actions/artifacts/16126907407/zip`. A API respondeu com redirecionamento para `productionresultssa12.blob.core.windows.net`, e o proxy do ambiente negou: `Forbidden (agent proxy: no rule or network setting allows this host)`. Nada foi baixado (arquivo vazio, apagado). Não houve nova tentativa nem contorno.
- Os hosts mudam por artefato (já vistos: `productionresultssa0`, `sa12`, `sa17`, `sa31`), então liberar um host isolado não basta.
- Vencimento dos rastros guardados das ocorrências (campo `expires_at` da API): 3 (`15966247326`), 4 (`16001949186`), 5 (`16011650371`) e 6 (`16011307768`) em 2026-12-13; 7 (`16023421047`) e 8 (`16082506335`) em 2026-12-14; 9 (`16126907407`) em 2026-12-15. **Os rastros não lidos das ocorrências 6, 7, 8 e 9 somem entre 2026-12-13 e 2026-12-15.**

## 4. O que o teste exercita (leitura de código em `112b9eb`)

- Teste: `web/tests/e2e/cross-browser-smoke.spec.ts:49-152`. `test.setTimeout(60_000)`; preparo: `goto` (54), `evaluate` que remove 3 chaves do `localStorage` (55-59), `reload` (60); cria `pageB` e `lockPage` (62-63) e faz os dois `goto` em `Promise.all` (64-67); preenche os diálogos nas abas A e B (88-89); `lockPage.evaluate` pede o Web Lock `vetdorim:free-lab:state` sem aguardá-lo (`void navigator.locks.request(...)`) (91-101); envia os dois formulários (105-112); solta o lock (113-116) e confere o resultado.
- Configuração: `web/playwright.config.ts` com `retries: 2` no CI, `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, projeto `firefox-smoke` = `devices['Desktop Firefox']`. No CI: `next start` do build de produção, `--workers=1`, contêiner `mcr.microsoft.com/playwright:v1.61.1-resolute` fixado por digest (`.github/workflows/ci.yml:392-401`).
- Página: `web/src/app/ferramentas/planilha-laboratorial/page.tsx` (Header, Footer, `<Script type="application/ld+json">`, `FreeLabApp`). No carregamento, `FreeLabApp` (`web/src/components/ferramentas/lab-free/FreeLabApp.tsx:129-155`) agenda `refreshPatients()` com `setTimeout(0)` e registra ouvintes de `storage`, `focus` e `visibilitychange`. `refreshPatients` chama `getFreeLabSnapshot()` → `readFreeLabState()` (`web/src/lib/lab-free/storage.ts:357` e `:410`), que só lê o `localStorage` e calcula uma impressão digital; **não pede Web Lock**.
- Web Locks na aplicação: só em `withMutationLock`, `publishCommitMarker`, `readStateForMutation` e `latestPublishedRevisions` (`storage.ts:573-688`), todos no caminho de gravação. Sem gravação, a aplicação não pede lock.
- Analytics: `PostHogProvider` só inicia com consentimento `accepted` (`web/src/components/providers/PostHogProvider.tsx:22-25`); o teste grava `declined` por `addInitScript`.
- Nada nas páginas públicas faz navegação por script (`replaceState`, `pushState`, `router.replace`, `location.reload`, service worker, `beforeunload`): a busca em `web/src` só achou usos em `/lab` e em redefinição de senha.

## 5. Hipóteses

| Id | Hipótese | Estado | Evidência |
|---|---|---|---|
| H1 | Os dois `goto` em paralelo (`Promise.all`, linhas 64-67) causam a parada | **descartada como causa única**; não provada para o perfil C | Perfil A (ocorrências 5 e 9) e perfil B (1) param antes de as abas B e de lock existirem. No perfil C, a parada conhecida (3 e 4) é logo depois do `Promise.all`, mas nada mostra que o paralelismo seja a causa |
| H2 | Web Lock (do teste ou da aplicação) segura alguma aba | **descartada para os perfis A e B**; não provada para o C | No carregamento a aplicação não pede lock (`readFreeLabState` só lê o `localStorage`); no perfil A ainda não houve gravação nem `lockPage`. No perfil C, o `evaluate` que pede o lock não aguarda o lock (`void`) e, pelo rastro da 3, a chamada nem registrou o snapshot `before` |
| H3 | Laço ou travamento do JavaScript da página | **descartada para as ocorrências 3 e 5** (rastro); não verificada nas demais | Rastro da 3: o JavaScript da aba seguiu vivo depois do `goto`. Rastro da 5: página inteira renderizada do primeiro segundo ao fim |
| H4 | Servidor (`next start`) lento ou sem resposta | **descartada para a ocorrência 5** | Rastro da 5: os 37 recursos da recarga terminaram em 0,55 s com 200, 304 ou 307 |
| H5 | Código do PR de cada run | **descartada** | Ocorrências em `workflow_dispatch`, em `push` no `main` e em PRs que não tocam o teste nem a planilha (PRs #66, #75, #82, #104) |
| H6 | `FreeLabApp.tsx` da `REL-FIX-015` (B-23) | **descartada como origem** | 6 ocorrências antes do merge da B-23 e 3 depois; os perfis A e C aparecem nos dois lados |
| H7 | Ambiente do runner (imagem, região) | **descartada como fator discriminante** (pelos dados disponíveis) | As 9 ocorrências e 77 das 80 execuções limpas usaram a mesma imagem `ubuntu26/20261129.15`; o contêiner do Playwright é fixado por digest; as ocorrências se espalham por 7 regiões diferentes, todas também presentes entre as execuções limpas |
| H8 | O Playwright 1.61.1 perde, no Firefox, um evento de ciclo de vida ou o contexto de execução de uma aba logo depois de uma navegação (com requisições da carga anterior abortadas) | **não provada** | Compatível com os dois rastros lidos (página viva e desenhada, chamada do Playwright sem resposta) e com a falta de captura no perfil A. O rastro não registra eventos de ciclo de vida, então não distingue "o `load` não disparou" de "o Playwright não viu". Exige instrumentação (ver seção 7) |
| H9 | Mudança no `main` depois de 2026-12-08 explica o 0 em 80 | **não provada** (improvável para o perfil A) | No caminho do teste mudaram só `web/src/lib/lab-free/age.ts` (B-43), `storage.ts` (B-50, tokens das gravações da própria aba), rótulo de espécie (B-110) e a demonstração da home (B-115); nada disso roda antes da primeira gravação, onde o perfil A para. `ci.yml`, `playwright.config.ts` e `web/package-lock.json` não mudam desde `1c67568` (2026-12-07T02:19Z), anterior às ocorrências 8 e 9 |

**Nenhuma causa foi provada.**

## 6. O que não foi possível fazer, e por quê

- **Ler qualquer rastro:** host `productionresultssa12.blob.core.windows.net` negado pelo proxy do ambiente (seção 3). Não contornado.
- **Reproduzir localmente no Firefox:** não há Firefox instalado. `/opt/pw-browsers` só tem `chromium-1243`, `chromium_headless_shell-1243` e `ffmpeg-1011`; não há `~/.cache/ms-playwright` nem `firefox` no `PATH`. Pelo briefing, nenhum navegador foi instalado. Não executado.
- **Instrumentar o teste e repetir 10 vezes no CI:** fora do escopo desta investigação (não editar o teste nem o workflow; não disparar jobs). Não executado.
- **Comparar com `chromium-tablet-smoke` e `webkit-smoke`:** os logs desses jobs não foram baixados. Não executado.
- **`npm run lint`, `typecheck` e `test`:** só um arquivo de documentação foi adicionado. Ver a resposta ao orquestrador.

## 7. Decisões do dono necessárias

1. **Ler os rastros antes de vencerem (13 a 15 de dezembro):** liberar na rede do ambiente dos agentes os hosts de artefato do GitHub Actions (`productionresultssa*.blob.core.windows.net`, o número muda por artefato), ou baixar o dono mesmo os artefatos `16011307768`, `16023421047`, `16082506335` e `16126907407` e colocá-los ao alcance do `@qa`. Prioridade: `16126907407` (perfil A, 9ª) e um do perfil C sem rastro lido (`16082506335`, 8ª) para confirmar se a parada é a mesma `lockPage.evaluate`.
2. **Autorizar a instrumentação** já prevista na linha (story nova; só no Firefox; registrar `page.on('load')`, `document.readyState` e as requisições pendentes no estouro; nunca `skip`, `fixme` ou timeout maior) e **as pelo menos 10 execuções** por `workflow_dispatch`. Com 0 em 80 agora, 10 execuções limpas não provam correção; vale definir antes quantas execuções contam como prova.
3. **Com 0 em 80**, decidir se a B-26 fica em observação (registrar nova ocorrência se vier) até as decisões 1 e 2, em vez de investigação ativa.

## 8. Texto proposto para o plano

```text
| B-26 | Firefox, teste das duas abas da planilha pública (`cross-browser-smoke.spec.ts`, `free lab prevents silent loss...`): estouro de 60 s na primeira tentativa, passando na repetição. **9 ocorrências em 127 execuções do `firefox-smoke` de 2026-12-06 a 2026-12-08** (runs `47594647590`, `47595504201`, `47598416139`, `47683733192`, `47705849921`, `47707365615`, `47733982755`, `47868861889` e `47967812478`; `workflow_dispatch`, `pull_request` e `push` no `main`, em PRs que não tocam o teste nem a planilha, antes e depois da B-23). **Recontagem do `@qa` em 2026-12-09** (relatório `docs/relatorios/b-26-firefox-smoke-instavel-2026-12-09.md`): **nenhuma ocorrência nova em 80 execuções seguidas** (runs `47968834711` a `48413647569`, até 2026-12-09T21:52Z, todas tentativa 1 e `3 passed`); a releitura dos 127 logs anteriores não achou ocorrência fora das 9 (o único outro `flaky`, run `47646400567`, é a sabotagem proposital da `REL-FIX-007` em outro teste). Pelos logs, três perfis de parada: A, `pageA.reload()` na linha 60 esperando `load`, sem captura de tela (5ª e 9ª; o rastro da 5ª mostra a página viva e desenhada); B, só a aba A aberta, chamada não identificada (1ª); C, três abas abertas e chamada não nomeada no log (2ª, 3ª, 4ª, 6ª, 7ª e 8ª; nas duas com rastro lido, a 3ª e a 4ª, a pendente era `lockPage.evaluate(...)`, antes da linha de corte `:105`). Hipóteses: dois `goto` em paralelo descartada como causa única; Web Lock descartada para os perfis A e B (o carregamento da página não pede lock); travamento do JavaScript da página e servidor lento descartados nas ocorrências com rastro; código dos PRs, `FreeLabApp.tsx` da `REL-FIX-015` e imagem ou região do runner descartados como fator; perda de evento de ciclo de vida ou de contexto entre o Playwright 1.61.1 e o Firefox logo depois de uma navegação **não provada**; mudança no `main` depois de 2026-12-08 explicando o 0 em 80 **não provada**. **Causa segue não determinada.** Rastro da 9ª (artefato `16126907407`) **não lido**: o proxy do ambiente negou `productionresultssa12.blob.core.windows.net` (os hosts de artefato variam por número); rastros da 6ª a 9ª vencem entre 2026-12-13 e 2026-12-15. Sem Firefox no ambiente local, nenhuma reprodução. **Decisões do dono pendentes:** liberar `productionresultssa*.blob.core.windows.net` na rede dos agentes ou baixar ele mesmo os artefatos `16126907407` e `16082506335` antes de vencerem; autorizar a story de instrumentação só no Firefox (`page.on('load')`, `document.readyState`, requisições pendentes no estouro) com as execuções por `workflow_dispatch`; ou manter o item em observação enquanto a taxa seguir zero. | `@qa` investiga; `@sm` `@po` `@dev` `@qa` se houver correção | B-24 (rastro); independente da B-22 | 0,5 d para investigar; correção a estimar | Causa identificada com evidência do rastro (ou registrada por escrito como não reproduzível, com o que foi tentado); se a causa for do teste, correção com prova no CI em pelo menos 10 execuções do `firefox-smoke` sem estouro; se for do Playwright/Firefox, decisão registrada do dono sobre o que fazer; nunca `skip`, `fixme` nem aumento de timeout para esconder |
```
