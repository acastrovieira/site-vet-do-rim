# AUTH-FIX-001 — Link de e-mail: o botão de `/auth/confirmar` responde 403 por `Origin: null`

**Status:** Done
**Tipo:** correção de defeito (SDC) · **Data:** 2026-12-05

## Story

Como pessoa que recebe um link de e-mail da plataforma (recuperar senha, confirmar e-mail, convite, link mágico ou troca de e-mail), quero que o botão da página `/auth/confirmar` conclua a ação, para conseguir entrar ou redefinir a senha sem ajuda.

## Contexto

**Defeito.** Em produção (commit `dd392a3`), o botão de `/auth/confirmar` responde **403 "Request rejected"** em navegador real e registra o evento `csrf_rejected`. Todo link de e-mail falha para qualquer pessoa desde a publicação da ITER-003. O login por senha não é afetado. Evidência: `docs/STATUS.md` §2.1, linha P-18.

**Causa (diagnosticada e reproduzida localmente com Chromium via Playwright contra `next dev`):**

1. As páginas de `/auth` são servidas com `Referrer-Policy: no-referrer` (`web/next.config.ts`, regra `/auth/(.*)`; ver também `AUTH_REDIRECT_HEADERS` em `web/src/lib/auth-callback.ts`).
2. Com essa política, o navegador envia `Origin: null` no POST do formulário (padrão Fetch, para pedidos que não são CORS).
3. `isStrictSameOriginPost` (`web/src/lib/auth-email-confirmation.ts`) recusa `Origin: null` **antes** de considerar `Sec-Fetch-Site: same-origin`. O resultado é 403 no `decideEmailConfirmation`.
4. Os testes unitários (`web/tests/unit/iter003-auth-email-confirmation.test.ts`) simulam cabeçalhos. Não existe teste de ponta a ponta do clique em `web/tests/e2e/`, por isso a falha passou.

**Proteção que não pode enfraquecer.** A ITER-003 (`docs/stories/ITER-003.blindagem-e-isolamento.md`, AC17 e AC18, ameaça T-AU-2) exige mesma origem **estrita** no POST, contra login-CSRF. Hoje a função recusa: `Sec-Fetch-Site` diferente de `same-origin`, `Origin` de outro host, `Origin: null`, pedido só com `Referer` e pedido sem `Origin` nem `Sec-Fetch-Site`. Só a linha do `Origin: null` está errada para o navegador legítimo; as demais devem continuar valendo.

**Possível mesma falha em outro ponto.** `web/src/app/auth/redefinir-senha/concluir/route.ts` compara `origin !== request.nextUrl.origin` quando o cabeçalho existe, e é chamado a partir de página servida com `no-referrer`. Se o navegador enviar `Origin: null`, a comparação recusa com `ORIGIN_NOT_ALLOWED`. Não está confirmado; o AC3 manda verificar.

## Critérios de Aceite

- [x] AC1. Em navegador real (Playwright, Chromium), abrir `/auth/confirmar?token_hash=<valor válido no formato>&type=recovery` e clicar no botão **não devolve 403**. Com o contador de rate limit indisponível em ambiente local, o esperado é a página 503 "Acesso temporariamente indisponível"; o teste deve provar que o pedido passou da checagem de origem: a resposta da navegação do POST tem status diferente de 403 e a página não mostra "Request rejected". A ausência do evento `csrf_rejected` nesse caminho é provada no teste unitário de `decideEmailConfirmation` (AC2a), não no e2e. O spec não usa token real nem Supabase. Novo spec em `web/tests/e2e/`.
- [x] AC2. Testes unitários em `web/tests/unit/iter003-auth-email-confirmation.test.ts` cobrem: (a) `Origin: null` com `Sec-Fetch-Site: same-origin` **aceito**; (b) `Origin: null` sem `Sec-Fetch-Site` **recusado**; (c) `Origin: null` com `Sec-Fetch-Site: cross-site` **recusado**; (d) `Origin: null` com `Sec-Fetch-Site: same-site` **recusado**.
- [x] AC3. Conferir se a mesma falha existe nos outros POSTs de `/auth` servidos com `no-referrer` (ao menos `web/src/app/auth/redefinir-senha/concluir/route.ts`, e qualquer outro POST de formulário ou `fetch` sob `/auth/*` que o @dev encontrar). Se existir, corrigir com a **mesma regra estrita** da opção (a) (aceitar `Origin: null` só com `Sec-Fetch-Site: same-origin`; `Origin` de outro host, `Origin: null` sem `Sec-Fetch-Site` e `Sec-Fetch-Site` diferente de `same-origin` continuam recusados) e cobrir com teste unitário dos casos aceito e recusados; se não existir, registrar a conclusão e a evidência (navegador e cabeçalhos observados) no Change Log. Não é permitido resolver removendo ou afrouxando a checagem de origem.
- [x] AC4. A proteção da ITER-003 continua intacta, com teste que falha se for removida: `Sec-Fetch-Site: cross-site` ou `same-site` recusado (com ou sem `Origin` válido); `Origin` de outro host recusado; pedido sem `Origin` e sem `Sec-Fetch-Site` recusado; pedido só com `Referer` recusado. Os testes existentes dessas regras continuam verdes sem afrouxar nenhuma asserção.
- [x] AC5. O comentário de documentação de `isStrictSameOriginPost` passa a descrever a regra nova (hoje afirma que `Origin: null` é sempre recusado).
- [x] AC6. `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz (pisos de cobertura mantidos).

## Escopo

**Dentro:**
- `isStrictSameOriginPost` e, se a opção (b) for escolhida, o cabeçalho `Referrer-Policy` da página do formulário.
- Os POSTs de `/auth` apontados no AC3.
- Testes unitários e o novo teste e2e.

**Fora:**
- Migrations e qualquer arquivo em `supabase/`.
- Mudança de comportamento do rate limit (continua falhando fechado, 503 sem contador).
- Qualquer alteração em `verifyOtp`, nos templates de e-mail ou no fluxo de login por senha.

## Notas para o @dev (decidir e justificar no Change Log)

Duas opções conhecidas; a decisão e o motivo ficam com o @dev:

- **(a) Aceitar `Origin: null` somente quando `Sec-Fetch-Site: same-origin`.** Risco: passa a depender de `Sec-Fetch-Site` como única prova de origem nesse caso; navegadores sem o cabeçalho continuam recusados (falha fechada), mas um cliente não navegador pode forjar os dois cabeçalhos (já aceito na análise ADV-09 da ITER-003, pois só age em nome próprio).
- **(b) Trocar a política de referrer da página do formulário** por uma que preserve `Origin` sem vazar o `token_hash` no `Referer` (por exemplo `same-origin`). Risco: afrouxar a política em páginas cuja URL carrega o `token_hash` pode reabrir o vazamento por `Referer` (T-AU-1) em saídas da página, e a regra global `/auth/(.*)` do `next.config.ts` precisa de exceção por rota, o que é mais fácil de errar.

## Riscos

- **Regressão de segurança:** relaxar a checagem além do necessário reabre login-CSRF (T-AU-2). Mitigação: AC2 e AC4.
- **Teste e2e dependente de ambiente:** sem contador distribuído local, o resultado esperado é 503, não sucesso. O teste deve afirmar "não é 403" e a ausência de `csrf_rejected`, sem depender de token real nem de Supabase.
- **Publicação automática:** o merge no `main` publica em produção (STATUS V-03). **O merge depende de confirmação explícita do dono** (invariante 6) e **só acontece depois da migration do peso (LAB-FIX-001, AC8) aplicada em produção**, para não publicar duas mudanças pendentes ao mesmo tempo.
- **Efeito imediato após o merge:** os links de e-mail que ainda estiverem válidos passam a funcionar; não há dado nem credencial a migrar.

## Estimativa

Pequena (cerca de 0,5 dia): uma função, um cabeçalho eventual, testes unitários e um spec e2e.

## File List

Real (implementação do @dev):

- `web/src/lib/auth-email-confirmation.ts` (opção a: `Origin: null` só com `Sec-Fetch-Site: same-origin`; comentário de `isStrictSameOriginPost` atualizado)
- `web/tests/unit/iter003-auth-email-confirmation.test.ts` (AC2 a–d, AC4 e ausência de `csrf_rejected` no caminho legítimo)
- `web/tests/e2e/auth-confirmar-origin.spec.ts` (novo, AC1)
- `web/tests/e2e-groups.json` (novo spec no grupo `public`, exigido pelo manifesto único de E2E)
- `web/tests/unit/e2e-groups.test.ts` (lista explícita do grupo `public` acrescida do novo spec)
- `docs/stories/AUTH-FIX-001.link-de-email-origin-null.md`

Não alterados: `web/next.config.ts`, `web/src/lib/auth-callback.ts` (opção b descartada) e `web/src/app/auth/redefinir-senha/concluir/route.ts` (AC3 sem falha). `docs/STATUS.md` (P-18) fica para depois da publicação.

### File List (prevista)

- `web/src/lib/auth-email-confirmation.ts` (opção a)
- `web/next.config.ts` e/ou `web/src/lib/auth-callback.ts` (opção b)
- `web/src/app/auth/redefinir-senha/concluir/route.ts` (se o AC3 confirmar a falha)
- `web/tests/unit/iter003-auth-email-confirmation.test.ts`
- `web/tests/e2e/auth-confirmar-origin.spec.ts` (novo)
- `docs/STATUS.md` (P-18 atualizado depois da publicação)

## Validação do @po

**Veredito:** GO, nota 9/10 (checklist de 10 pontos, `.claude/rules/story-lifecycle.md`). Validado em 2026-12-05.

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro | OK |
| 2 | Descrição completa | OK. Causa conferida no código: `isStrictSameOriginPost` recusa `Origin: null` antes de olhar `Sec-Fetch-Site`; `/auth/(.*)` sai com `no-referrer` em `web/next.config.ts` |
| 3 | ACs testáveis | Parcial na versão 0.1: o e2e não tinha como observar `csrf_rejected` e o AC3 não fixava a regra da correção. Ajustado nesta versão |
| 4 | Escopo dentro/fora | OK |
| 5 | Dependências | OK: ITER-003 (AC17, AC18, T-AU-2) e ordem de publicação depois da LAB-FIX-001 (AC8) |
| 6 | Estimativa | OK (0,5 dia) |
| 7 | Valor | OK: todo link de e-mail está quebrado em produção |
| 8 | Riscos | OK |
| 9 | Critério de pronto | OK (AC6 + gate da story) |
| 10 | Alinhamento | OK com STATUS P-18 e ITER-003 |

**Condições para o @dev:**

1. **Opção (a) é a preferida pelo @po.** A opção (b) só com justificativa escrita de que o `token_hash` não vaza por `Referer` (T-AU-1) em nenhuma saída de `/auth/confirmar`, e com teste do cabeçalho por rota.
2. A regra nova aceita `Origin: null` **somente** com `Sec-Fetch-Site: same-origin`. Nenhuma asserção existente da ITER-003 pode ser removida ou afrouxada (AC4).
3. O `redefinir-senha/concluir` (chamado por `fetch` a partir de página com `no-referrer`) provavelmente tem a mesma falha: hoje compara `Origin` exato quando o cabeçalho existe. Se confirmada, a correção segue a mesma regra estrita (AC3).
4. Merge e publicação dependem de confirmação explícita do dono e da migration da LAB-FIX-001 aplicada em produção (ver Riscos).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Story criada em Draft a partir do diagnóstico do P-18 (STATUS §2.1) | @sm (River) |
| 2026-12-05 | 0.2.0 | Validação do @po: GO 9/10. AC1 deixa de exigir a observação de `csrf_rejected` no e2e (passa ao unitário); AC3 exige a mesma regra estrita na correção; novo AC5 (comentário da função); antigo AC5 vira AC6. Status Draft → Ready | @po (Pax) |
| 2026-12-05 | 0.3.0 | Status Ready → InProgress. Início da implementação (YOLO) | @dev (Dex) |
| 2026-12-05 | 0.4.0 | Opção (a), conforme preferência do @po: `isStrictSameOriginPost` aceita `Origin: null` somente com `Sec-Fetch-Site` exatamente `same-origin`; o resto segue recusado (cross-site, same-site, none, Origin de outro host, `Origin: null` sem `Sec-Fetch-Site`, ausência dos dois, só `Referer`). Opção (b) descartada: afrouxar `Referrer-Policy` na página que carrega o `token_hash` reabriria o risco T-AU-1. Nenhuma asserção da ITER-003 foi removida ou afrouxada (a linha `Origin: null` sem `Sec-Fetch-Site` continua recusada). Testes unitários novos (AC2 a–d, AC4, contagem de `csrf_rejected` via `getSecurityTelemetrySnapshot`) e e2e `auth-confirmar-origin.spec.ts` no grupo `public` | @dev (Dex) |
| 2026-12-05 | 0.4.1 | AC3, conferido com Chromium (Playwright 1.61, headless shell 1243) contra `next dev` sem Supabase, cabeçalhos capturados via CDP (`Network.requestWillBeSentExtraInfo`): POST do formulário de `/auth/confirmar` → `Origin: null`, `Sec-Fetch-Site: same-origin`, sem `Referer` (a falha). `fetch` do `ResetForm` para `/auth/redefinir-senha/concluir`, disparado da própria página `/auth/redefinir-senha` (`no-referrer`) → `Origin` real (`http://localhost:<porta>`), `Sec-Fetch-Site: same-origin`: pedido `fetch` é modo CORS, e o padrão Fetch só troca `Origin` por `null` em pedidos não CORS. Com o cookie marcador presente, a rota passou da checagem de origem (503 `RECOVERY_COMPLETION_UNAVAILABLE`, sem Supabase). Conclusão: `concluir` não tem a falha; não foi alterado. Não há outro POST sob `/auth` (login e recuperação falam direto com o Supabase pelo cliente; sem server actions) | @dev (Dex) |
| 2026-12-05 | 0.4.2 | Evidência: e2e novo vermelho com a função antiga (`Expected: not 403`) e verde com a correção (1 passed). Rodado com config temporária apontando `executablePath` para o Chromium pré-instalado (o runner do projeto espera o build 1228 e o ambiente só tem o 1243; `playwright install` não foi usado); a config temporária foi removida. Gate: `npm run lint` e `npm run typecheck` verdes; `npm test` 920/920, piso de cobertura OK. Status InProgress → InReview | @dev (Dex) |
| 2026-12-05 | 0.5.0 | QA gate PASS, com 3 observações low (TEST-AF-01, TEST-AF-02, REQ-AF-03). Gate em `docs/qa/gates/AUTH-FIX-001-link-de-email-origin-null.yml`. Status InReview → Done | @qa (Quinn) |

## QA Results

### Review Date: 2026-12-05

**Revisor:** Quinn (@qa) · **Commit revisado:** `ddbcbd2` · **Gate:** PASS (`docs/qa/gates/AUTH-FIX-001-link-de-email-origin-null.yml`)

**Análise adversarial.** A única combinação que passou a ser aceita é `Origin: null` com `Sec-Fetch-Site: same-origin`. Antes, `same-origin` sem `Origin` já era aceito. Testei em Chromium real, com a página atacante em outro site. Todos os casos deram 403, e o navegador enviou `Sec-Fetch-Site: cross-site` em cada um:
- form cross-site;
- form cross-site com `no-referrer`;
- 307 de outro site;
- iframe `sandbox`;
- URL `data:`.

Um cliente fora do navegador consegue forjar os dois cabeçalhos, mas isso já era possível antes e só age em nome próprio (ADV-09). Sem `Sec-Fetch-Site`, a recusa continua.

**Gates rodados pelo @qa.** `npm run lint` e `npm run typecheck` deram exit 0. `npm test` deu 920/920, com o piso de cobertura OK.

**Prova em navegador** (`next dev -p 3411`, Chromium 158):
- O clique no botão enviou `Origin: null` com `Sec-Fetch-Site: same-origin` e recebeu 503 "Acesso temporariamente indisponível".
- POST direto com `Origin: null` sem `Sec-Fetch-Site` deu 403; com `cross-site` deu 403; com `same-site` deu 403.
- O e2e novo passou (1 passed) com uma config temporária fora de `web/`.

**ACs.** AC1 a AC6 PASS. A File List confere com o commit, e o spec está registrado no grupo `public` de `web/tests/e2e-groups.json` e em `e2e-groups.test.ts`.

**Observações (low):**
- TEST-AF-01: o e2e não roda com a config padrão aqui. É limitação do ambiente (channel `chrome` local e build do Chromium diferente), não defeito do teste; no CI o Chromium certo é instalado.
- TEST-AF-02: o e2e depende do 503 por falha fechada no job e2e-public (`next start`), o que não foi verificado aqui.
- REQ-AF-03: navegadores sem `Sec-Fetch-Site` (Safari anterior ao 16.4) continuam recebendo 403. É a falha fechada aceita pela story.

**Não verificado:** o job e2e-public do CI, Firefox e WebKit, CodeRabbit e o `fetch` do `concluir` (AC3 aceito pela evidência do @dev).
