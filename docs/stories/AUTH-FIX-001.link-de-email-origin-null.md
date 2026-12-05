# AUTH-FIX-001 — Link de e-mail: o botão de `/auth/confirmar` responde 403 por `Origin: null`

**Status:** Draft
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

- [ ] AC1. Em navegador real (Playwright, Chromium), abrir `/auth/confirmar?token_hash=<valor válido no formato>&type=recovery` e clicar no botão **não devolve 403**. Com o contador de rate limit indisponível em ambiente local, o esperado é a página 503 "Acesso temporariamente indisponível"; o teste deve provar que o pedido passou da checagem de origem (status diferente de 403 e sem evento `csrf_rejected`). Novo spec em `web/tests/e2e/`.
- [ ] AC2. Testes unitários em `web/tests/unit/iter003-auth-email-confirmation.test.ts` cobrem: (a) `Origin: null` com `Sec-Fetch-Site: same-origin` **aceito**; (b) `Origin: null` sem `Sec-Fetch-Site` **recusado**; (c) `Origin: null` com `Sec-Fetch-Site: cross-site` **recusado**; (d) `Origin: null` com `Sec-Fetch-Site: same-site` **recusado**.
- [ ] AC3. Conferir se a mesma falha existe nos outros POSTs de `/auth` servidos com `no-referrer` (ao menos `web/src/app/auth/redefinir-senha/concluir/route.ts`, e qualquer outro POST de formulário ou `fetch` sob `/auth/*` que o @dev encontrar). Se existir, corrigir e cobrir com teste; se não existir, registrar a conclusão e a evidência no Change Log.
- [ ] AC4. A proteção da ITER-003 continua intacta, com teste que falha se for removida: `Sec-Fetch-Site: cross-site` ou `same-site` recusado (com ou sem `Origin` válido); `Origin` de outro host recusado; pedido sem `Origin` e sem `Sec-Fetch-Site` recusado; pedido só com `Referer` recusado. Os testes existentes dessas regras continuam verdes sem afrouxar nenhuma asserção.
- [ ] AC5. `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz (pisos de cobertura mantidos).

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

## File List (prevista)

- `web/src/lib/auth-email-confirmation.ts` (opção a)
- `web/next.config.ts` e/ou `web/src/lib/auth-callback.ts` (opção b)
- `web/src/app/auth/redefinir-senha/concluir/route.ts` (se o AC3 confirmar a falha)
- `web/tests/unit/iter003-auth-email-confirmation.test.ts`
- `web/tests/e2e/auth-confirmar-origin.spec.ts` (novo)
- `docs/STATUS.md` (P-18 atualizado depois da publicação)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Story criada em Draft a partir do diagnóstico do P-18 (STATUS §2.1) | @sm (River) |
