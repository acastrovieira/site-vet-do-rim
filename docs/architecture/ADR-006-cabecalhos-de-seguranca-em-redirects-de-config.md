# ADR-006 — Cabeçalhos de segurança nos redirecionamentos de `next.config.ts` (SEC-004, item B-31)

- **Status:** **Aceita** em 2026-12-06. Decisão do @architect (Aria): **aceitar formalmente** o achado (opção A), critério de fechamento previsto na linha B-31 do plano ("aceite por escrito do `@architect`"). A causa (seção 3) e a evidência do 308 (seção 2) foram conferidas de forma independente pelo @devops antes do registro, por leitura do código do Next e dos cabeçalhos brutos. Fica com o dono só a conferência na Vercel (seção 7), que não muda o aceite: se a Vercel mostrar os cabeçalhos no 308, o achado passa a constar como "não se repete na Vercel".
- **Achado:** SEC-004 (low, segurança), `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:732-739`. Item B-31 de `docs/plano-conclusao-2026-12.md:91`.
- **Relacionados:** ITER-003 D12 (CSP híbrida, `web/src/lib/security-headers.ts:5-23`) e ITER-005 AC21 (unificação do IRIS: a rota antiga virou um 308).

## 1. Contexto

`web/next.config.ts:58-66` declara um único `redirects()`: `/ferramentas/calculadora-tfg` → `/ferramentas/estadiamento-iris` com `permanent: true` (308). Os cabeçalhos de segurança vêm de três lugares:

| Cabeçalho | Valor | Origem |
|---|---|---|
| `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Permissions-Policy`, `Strict-Transport-Security` | `nosniff`, `DENY`, `0`, `strict-origin-when-cross-origin`, `same-origin`, `same-origin`, `camera=()…`, `max-age=63072000; includeSubDomains; preload` | `SECURITY_HEADERS` (`web/src/lib/security-headers.ts:25-40`), aplicados a `/(.*)` por `headers()` (`web/next.config.ts:17-22`) |
| `Content-Security-Policy` (documentos e `/api`) | classe A com nonce, classe B estática, `/api` restritiva | `web/src/proxy.ts:106-112` (`withSecurityPolicy`), valores de `resolveCspResponseHeaders` (`security-headers.ts:345-380`) |
| `Content-Security-Policy` (estáticos fora do proxy) | `STATIC_ASSET_CONTENT_SECURITY_POLICY` | `web/next.config.ts:23-28` (`PROXY_EXCLUDED_STATIC_SOURCES`, `security-headers.ts:242-245`) |
| `Cache-Control` de `/api` | `private, no-store…` | `web/next.config.ts:29-37` |

`web/vercel.json` não define cabeçalhos de segurança (só `Cache-Control` de `/_next/static` e `/images`).

## 2. Reprodução local (Next 16.4.5, `next build` + `next start` na porta 3331)

Variáveis fictícias iguais às do job de build do CI (`.github/workflows/ci.yml:111-114`: Supabase `https://example.supabase.co` e chave anônima de exemplo). Comando por resposta: `curl -sS -D - -o /dev/null http://127.0.0.1:3331<caminho>`.

| Resposta | Status | 8 de `SECURITY_HEADERS` | CSP | Outros |
|---|---|---|---|---|
| (a) `/ferramentas/calculadora-tfg` (também com `?origem=x`, `curl -I` e `POST`) | 308 | **nenhum** | **não** | `location`, `Refresh: 0;url=…`; sem `Content-Type` |
| (a') `/ferramentas/calculadora-tfg/` (barra final) | 308 → `/ferramentas/calculadora-tfg` | nenhum | não | `location`, `Refresh` |
| (b) destino `/ferramentas/estadiamento-iris` | 200 | todos | sim (classe B) | `Cache-Control: s-maxage=31536000` |
| (c) único `redirects()` do projeto = (a) | — | — | — | — |
| (c') redirecionamento embutido de barra final `/ferramentas/` | 308 | nenhum | não | mesmo comportamento de (a) |
| (d) 404 `/nao-existe-b31` | 404 | todos | sim | — |
| (e) `/api/health` | 200 | todos | sim (API) | `Cache-Control` privado |
| redirects do proxy (`/lab` sem sessão 307; `/?code=…` 307; `?token_hash=…` 303) | 3xx | todos | sim | `Cache-Control` privado |

Faltam no 308, portanto, os oito cabeçalhos de `SECURITY_HEADERS` e a CSP. O corpo do 308 é só o destino; a query é refletida já codificada (`?x=<script>` vira `%3Cscript%3E…`), então não há injeção. A evidência bruta (cabeçalhos de cada resposta) ficou no rascunho do @architect, fora do repositório; a tabela acima é o registro.

## 3. Causa

1. **Ordem documentada:** `headers()` vem antes de `redirects()`, que vem antes do proxy (`web/node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:236-247`). Pela documentação, os cabeçalhos "casariam" primeiro. A documentação não diz se eles sobrevivem a um redirect.
2. **Código do servidor Node (`next start`):** em `next/dist/server/lib/router-utils/resolve-routes.js`, as rotas de `headers` e `redirects` entram na mesma lista (linhas 56-57). Os cabeçalhos são acumulados em `resHeaders`, mas quando uma regra de redirect casa a função devolve `resHeaders: null` (linhas 526-543), descartando o que foi acumulado. Em `router-server.js:447-462`, `resHeaders === null` faz o servidor escrever só `location` e, para 308, `Refresh` (o `Refresh` está documentado em `redirects.md:351`).
3. **O proxy não roda:** o redirect termina a resolução antes do passo 3 (proxy). Por isso a CSP do proxy também falta, mesmo com o `matcher` (`proxy.ts:218-222`) cobrindo o caminho.
4. **Não é específico desta rota:** o 308 de barra final que o Next gera sozinho (c') sai igual. Qualquer `redirects()` futuro também sairá assim.

**Ensaio (D):** uma regra `headers()` com `source: '/ferramentas/calculadora-tfg'` exata **não** muda nada (nenhum cabeçalho no 308), como o código prevê.

**Vercel: o que se sabe e o que não se sabe.** Nas linhas 56-57 de `resolve-routes.js`, `headers` e `redirects` só entram fora do `minimalMode`. A documentação local de adaptadores (`docs/01-app/03-api-reference/07-adapters/10-routing-information.md:8-10`, `05-routing-with-next-routing.md`) diz que a plataforma recebe as regras de cabeçalho e redirect (`routing.beforeMiddleware`) e as aplica com o próprio roteamento. **Não se sabe** se o roteamento da Vercel junta os cabeçalhos de `headers()` a um redirect de config: nem a documentação local nem o código deste repositório dizem isso, e este ambiente não alcança a Vercel. Também não foi verificado na Vercel que os cabeçalhos de `headers()` chegam às respostas do proxy. Localmente eles chegam.

## 4. Risco real

O 308 não tem corpo renderizável. O navegador segue o `Location` e não exibe nem interpreta o corpo. O destino é da mesma origem e sai com todos os cabeçalhos.

| Cabeçalho | Efeito da ausência num 308 sem corpo |
|---|---|
| `Strict-Transport-Security` | O único que tem efeito real em 3xx: o navegador aceita HSTS de qualquer resposta HTTPS. O efeito é nulo na prática, porque o próximo pedido (o destino, mesma origem) já traz HSTS com `max-age` de 2 anos. O primeiro acesso por HTTP não muda com isso, porque HSTS só protege depois de visto ou por preload. |
| `Referrer-Policy` | Um 3xx pode trocar a política de referrer do pedido seguido. Sem o cabeçalho vale a política do documento de origem (o padrão dos navegadores atuais é `strict-origin-when-cross-origin`, igual ao nosso), e o salto é para a mesma origem. Não há vazamento para terceiros. |
| CSP, `X-Frame-Options` | Não há documento para proteger. Num iframe, o destino carrega `DENY` e `frame-ancestors 'none'`, então não há clickjacking. |
| `X-Content-Type-Options` | O corpo é o caminho de destino, codificado e sem `Content-Type`. Nenhum navegador renderiza corpo de 3xx com `Location`. Sem vetor. |
| COOP, CORP, `Permissions-Policy` | Valem para documentos e recursos carregados. Não se aplicam a um redirect. |

O que um atacante ganha: nada explorável. O efeito é cosmético, porque scanners de cabeçalho ("securityheaders" e similares) dão nota baixa à URL antiga. **Classificação mantida: low (informativa).**

## 5. Opções e ensaios

Os ensaios foram descartáveis no worktree e revertidos; os diffs estão no rascunho do @architect.

| Opção | Resultado local | Esforço | Risco de regressão | Teste |
|---|---|---|---|---|
| **A. Aceitar por escrito** | sem mudança | ~0 | nenhum | mantém `iris-e-funil.test.ts:181-187` (fixa a lista de `redirects()` em exatamente uma entrada; um redirect novo passa por revisão) |
| **B. Redirect no `proxy.ts`** (`NextResponse.redirect(url, 308)` no início de `handleProxy`, `redirects()` vazio) | 308 com os **8** cabeçalhos e a **CSP** classe B; query preservada; `Refresh` mantido. A barra final (a') continua sem cabeçalhos no 1º salto | ~0,25 d | médio-baixo: mexe no arquivo mais sensível da autorização (guardrails `csp-e-headers.test.ts:70-94`); cada acesso vira invocação do proxy; muda o guardrail `iris-e-funil.test.ts:181-187`; o comportamento na Vercel continua não verificado | E2E local (abaixo) |
| **C. `page.tsx` com `permanentRedirect()`** (lendo `searchParams` para preservar a query) | 308 com os 8 cabeçalhos e a CSP. A rota vira **dinâmica** (`ƒ` no build), com `Cache-Control: private, no-store`, corpo HTML, `Link` de preload e sem `Refresh`. Sem ler `searchParams` ficaria estática, mas perderia a query e quebraria `iris-unificada.spec.ts:84` | ~0,5 d | médio: quebra `iris-e-funil.test.ts:174` e `:181-187`, recria uma página que a AC21 removeu e tira o redirect do cache de borda | E2E local |
| **D. `headers()` com a origem exata** | **não funciona** (sem cabeçalhos) | — | — | — |
| D2. Cabeçalhos em `vercel.json` | não testável aqui (`next start` ignora `vercel.json`); duplicaria a fonte única (contraria `security-headers.ts:22` e o guardrail `csp-e-headers.test.ts:151`) | — | — | — |
| D3. `skipTrailingSlashRedirect` e todos os redirects no proxy | cobriria também (a') e (c') | alto | alto | — |

## 6. Decisão

**Opção A: aceitar formalmente.** Motivos:

1. O risco é nulo na prática (seção 4). Os cabeçalhos protegem documentos, e o 308 não entrega documento.
2. B e C corrigem só esta URL. O mesmo comportamento existe em todo 308 de barra final que o Next gera, e não há correção de baixo custo para ele (D3).
3. B põe roteamento de conteúdo no `proxy.ts`, que é a peça crítica de autorização e CSP, e troca um redirect servido pelo roteamento por uma invocação a cada acesso. C é pior: rota dinâmica, sem cache e com corpo HTML.
4. Nem B garante o resultado na Vercel, porque lá também não se sabe se `headers()` chega às respostas do proxy. Corrigir sem a conferência no Preview seria trocar uma incerteza por outra.

Condições do aceite:
- Vale para redirects de `next.config.ts` e para os de barra final do Next. Um redirect novo em `redirects()` exige revisão; o guardrail `iris-e-funil.test.ts:181-187` já falha se a lista mudar.
- O aceite é reaberto se surgir um redirect com corpo útil, um redirect para outra origem, ou uma exigência de conformidade que avalie a URL antiga.
- Se o dono quiser zerar a nota de scanner nessa URL, a alternativa pronta é B, com o teste abaixo.

**Teste que provaria a correção (só se B for adotada), sem rede:** em `web/tests/e2e/iris-unificada.spec.ts` (grupo `public`, roda no CI contra `next start`), `request.get('/ferramentas/calculadora-tfg?origem=e2e', { maxRedirects: 0 })` deve dar status 308, `location` com a query e, para cada item de `SECURITY_HEADERS`, `headers()[key.toLowerCase()] === value`, além de `content-security-policy` contendo `frame-ancestors 'none'`. Hoje esse teste falha (seção 2), o que prova que ele detecta a ausência. O guardrail `iris-e-funil.test.ts:181-187` passaria a exigir `redirects()` vazio e o ramo no proxy.

## 7. Pendente com o dono (fora do alcance dos agentes)

Rodar, de uma máquina com acesso, no Preview ou na produção (`<DOMINIO>` = host do deploy):

```bash
for p in /ferramentas/calculadora-tfg /ferramentas/estadiamento-iris; do
  echo "== $p"
  curl -sS -o /dev/null -D - "https://<DOMINIO>$p" | grep -i -E '^(HTTP/|location|strict-transport-security|x-content-type-options|x-frame-options|referrer-policy|content-security-policy|permissions-policy|cross-origin-)'
done
```

| Saída do 1º bloco | Leitura | Ação |
|---|---|---|
| `HTTP/2 308`, `location: /ferramentas/estadiamento-iris` e os 8 cabeçalhos (CSP pode faltar) | A Vercel aplica `headers()` ao redirect | Fechar SEC-004 como "não se repete na Vercel" |
| `HTTP/2 308` e `location`, sem os 8 (talvez só um `strict-transport-security` que a plataforma ponha sozinha) | Mesmo comportamento do `next start` | Vale o aceite deste ADR; fechar SEC-004 como "aceito" |
| `401`/`403` (página de login da Vercel) | Proteção de deploy do Preview | Repetir na produção ou com o mecanismo de bypass do projeto |
| `200` ou `404` direto | O deploy não tem o redirect | Investigar o deploy antes de qualquer coisa |

O 2º bloco (destino) deve mostrar `HTTP/2 200` com os 8 cabeçalhos e a CSP classe B. Se não mostrar, há um problema maior que o SEC-004.

## 8. Consequências

- Sem mudança de código. O 308 segue sem os cabeçalhos no `next start`, comportamento do Next (`resolve-routes.js:526-543`).
- O gate da ITER-005 recebe o fechamento do SEC-004 como **aceito** (bloco `closure_b31`). O resultado da conferência do dono (seção 7), quando houver, é anotado no mesmo bloco.
- Numa atualização do Next, vale repetir a seção 2 (`next build` + `next start` + `curl`). Se o Next passar a manter os cabeçalhos no redirect, este ADR fica só como histórico.
