# Estratégia de testes e piso de cobertura (ITER-004, Onda 0)

**Autor:** @qa (Quinn) · **Data:** 2026-12-02 · **Story:** `docs/stories/ITER-004.testes-e-ci-de-verdade.md` (AC1; decisões D1 e D12; posição do @qa sobre D2 e D3)
**Base medida:** branch `claude/great-euler-fw4v1w` em `cb97c35`. O código de `web/` e `supabase/` é idêntico ao de `525aaa3`: `git diff --stat 525aaa3 cb97c35` mostra só a story. **Ambiente:** Node 22.23.5 (o CI fixa 22.18.0), `web/node_modules` instalado por `npm ci`.

Este documento substitui a heurística do Contexto da story. Todos os números abaixo foram medidos. O que não pôde ser medido está marcado como **não medido**.

---

## 1. Inventário dos 37 arquivos de `web/tests/unit/*.test.ts`

### 1.1 Método

A classificação é **por teste** (cada chamada `test(...)`), feita pela AST do compilador TypeScript (`web/node_modules/typescript`), e não pelo nome do arquivo:

- **T (textual):** o corpo do teste usa `readFileSync`, `readFile`, `readdirSync`, `existsSync` ou `statSync`, diretamente ou por um helper de nível de módulo que os usa (propagação até ponto fixo; inclui constantes de módulo como `const route = read(...)`).
- **B (comportamento):** o corpo chama algo importado em tempo de execução de fora de `node:*` (por exemplo `src/`, `scripts/lib/`, `supabase/functions/parse-laudo/contracts.ts`, fakes de `support/`), seja por import estático, seja por `await import(...)`. Imports `import type` não contam.
- **M (misto):** as duas coisas no mesmo teste.
- **N (nenhum):** nem lê fonte nem chama código importado (2 casos, explicados abaixo).

Cada caso M foi conferido à mão (seção 1.4). Total classificado: **442 testes**, igual ao total de `npm test` (`ℹ tests 442`, `pass 442`).

### 1.2 Resultado consolidado

| Classe de teste | Testes | % |
|---|---:|---:|
| B: comportamento | 310 | 70,1% |
| T: guardrail textual | 108 | 24,4% |
| M: misto | 22 | 5,0% |
| N: nenhum (meta-teste de AST e hook de git) | 2 | 0,5% |
| **Total** | **442** | 100% |

A auditoria estimou cerca de 36% de testes textuais. O número medido por teste é **24,4%** (29,4% contando os mistos). O Contexto da story contava chamadas `readFile` (por exemplo, "40 `readFile` para 51 testes" em `frontend-safety`), mas um mesmo teste lê vários arquivos: lá são 12 testes textuais em 51.

| Classe de arquivo | Arquivos | Critério |
|---|---:|---|
| **Comportamento** | 4 | nenhum teste T; mistos só do tipo consistência (1.4) |
| **Guardrail (textual)** | 5 | todos os testes T e nenhum import de código em tempo de execução |
| **Misto** | 28 | ao menos um teste T ou um M divisível, e ao menos um teste B |
| **Total** | **37** | |

**Divergências do Contexto da story:**
- `staging-audit-safety.test.ts` **não** é puramente textual. Ele executa o verificador `scripts/lib/staging-audit-safety.mjs` (11 testes B e 3 M de consistência). É misto, com 2 testes T.
- `sprint0-security-contracts.test.ts` tem 11 testes, todos T. Confere com o Contexto.
- Fora de `src/` também há comportamento executado: `migration-integrity` (`scripts/lib/migration-integrity.mjs`), `parse-laudo-contracts` e `iter003-parse-laudo-rate-limit` (`supabase/functions/parse-laudo/contracts.ts`), `staging-audit-safety` (`scripts/lib`), `production-safety` (`scripts/lib/*` e o hook `.claude/hooks/enforce-git-push-authority.cjs`). São testes de comportamento legítimos, mas **não entram** na cobertura de `src/`.

### 1.3 Inventário por arquivo

Legenda: "→ guardrails" lista, pela linha do `test(` em `cb97c35`, os testes que o @dev move no AC6. "Dividir" é um M que se parte em dois testes (seção 1.4). "Consistência" é um M que fica no arquivo de comportamento.

| # | Arquivo | Testes | B | T | M | N | Classe | Destino no AC6 |
|---:|---|---:|---:|---:|---:|---:|---|---|
| 1 | `aki-delta-golden` | 2 | 1 | 1 | 0 | 0 | misto | → guardrails `:45` |
| 2 | `auth-email-templates` | 3 | 0 | 3 | 0 | 0 | **guardrail** | arquivo inteiro |
| 3 | `clinic-required-routes` | 16 | 10 | 5 | 0 | 1 | misto | → guardrails `:647 :655 :669 :691 :714` (inventário por AST) e `:751` (N: meta-teste do helper de AST, vai junto com o helper) |
| 4 | `clinical-data-contract` | 7 | 5 | 2 | 0 | 0 | misto | → guardrails `:130 :145` |
| 5 | `clinical-homologation-gates` | 6 | 4 | 2 | 0 | 0 | misto | → guardrails `:63` (contenção das 3 calculadoras, ver AC9) e `:298` |
| 6 | `clinical-reference-single-source` | 6 | 2 | 3 | 1 | 0 | misto | → guardrails `:60 :69 :78`; dividir `:35` |
| 7 | `clinical-references` | 7 | 0 | 7 | 0 | 0 | **guardrail** | arquivo inteiro |
| 8 | `cybersecurity-hardening` | 7 | 5 | 1 | 1 | 0 | misto | → guardrails `:31`; dividir `:168` |
| 9 | `frontend-safety` | 51 | 39 | 12 | 0 | 0 | misto | → guardrails `:229 :254 :571 :603 :673 :722 :820 :859 :870 :885 :1385 :1419` |
| 10 | `iter002-laudo-ia-flow` | 18 | 12 | 4 | 2 | 0 | misto | → guardrails `:79 :152 :335 :381`; dividir `:258 :365` |
| 11 | `iter003-auth-email-confirmation` | 10 | 8 | 2 | 0 | 0 | misto | → guardrails `:196 :233` |
| 12 | `iter003-auth-hardening` | 7 | 2 | 4 | 1 | 0 | misto | → guardrails `:74 :89 :119 :164`; consistência `:45` |
| 13 | `iter003-csp-headers` | 16 | 8 | 4 | 4 | 0 | misto | → guardrails `:454 :464 :490 :500`; dividir `:196`; consistência `:303 :404 :437` |
| 14 | `iter003-csp-hybrid` | 7 | 4 | 1 | 2 | 0 | misto | → guardrails `:228`; dividir `:186 :234` |
| 15 | `iter003-distributed-rate-limit` | 20 | 18 | 1 | 1 | 0 | misto | → guardrails `:498`; consistência `:192` |
| 16 | `iter003-keep-alive-workflow` | 2 | 0 | 2 | 0 | 0 | **guardrail** | arquivo inteiro |
| 17 | `iter003-parse-laudo-rate-limit` | 7 | 6 | 1 | 0 | 0 | misto | → guardrails `:70` |
| 18 | `iter003-security-events` | 4 | 4 | 0 | 0 | 0 | **comportamento** | fica |
| 19 | `iter003-tenancy-negative-guard` | 5 | 0 | 5 | 0 | 0 | **guardrail** | arquivo inteiro |
| 20 | `iter003-tutores-pets-routes` | 15 | 14 | 1 | 0 | 0 | misto | → guardrails `:471` |
| 21 | `lab-export-selection` | 4 | 2 | 1 | 1 | 0 | misto | → guardrails `:54`; dividir `:16` |
| 22 | `lab-free-integrity` | 8 | 6 | 0 | 2 | 0 | misto | dividir `:38 :69` |
| 23 | `laudo-reanalysis` | 10 | 10 | 0 | 0 | 0 | **comportamento** | fica |
| 24 | `laudo-reservation-contracts` | 6 | 2 | 4 | 0 | 0 | misto | → guardrails `:58 :76 :102 :136` |
| 25 | `local-extraction` | 31 | 30 | 0 | 1 | 0 | misto | dividir `:141` |
| 26 | `manual-entry-input` | 14 | 12 | 1 | 1 | 0 | misto | → guardrails `:199`; dividir `:183` |
| 27 | `migration-integrity` | 8 | 8 | 0 | 0 | 0 | **comportamento** (de `scripts/lib`) | fica |
| 28 | `multi-clinic-switcher` | 5 | 4 | 1 | 0 | 0 | misto | → guardrails `:316` |
| 29 | `parse-laudo-contracts` | 23 | 20 | 3 | 0 | 0 | misto | → guardrails `:179 :264 :581` |
| 30 | `pet-death-workflow` | 3 | 2 | 1 | 0 | 0 | misto | → guardrails `:101` |
| 31 | `photo-intake` | 26 | 25 | 1 | 0 | 0 | misto | → guardrails `:527` |
| 32 | `production-safety` | 45 | 24 | 19 | 1 | 1 | misto | → guardrails `:311 :332 :349 :383 :402 :491 :507 :569 :630 :817 :835 :848 :957 :985 :1005 :1144 :1213 :1237 :1267`; dividir `:929`; `:1174` (N: executa o hook de git por `spawnSync`) fica como comportamento |
| 33 | `security-telemetry` | 4 | 3 | 1 | 0 | 0 | misto | → guardrails `:202` |
| 34 | `server-rate-limit` | 2 | 1 | 0 | 1 | 0 | **comportamento** | consistência `:35` |
| 35 | `sprint0-security-contracts` | 11 | 0 | 11 | 0 | 0 | **guardrail** | arquivo inteiro |
| 36 | `staging-audit-safety` | 16 | 11 | 2 | 3 | 0 | misto | → guardrails `:198 :277`; consistência `:38 :146 :176` |
| 37 | `tenancy-context` | 10 | 8 | 2 | 0 | 0 | misto | → guardrails `:162 :192` |
| | **Total** | **442** | **310** | **108** | **22** | **2** | 4 / 5 / 28 | |

### 1.4 Os 22 testes mistos: dividir ou manter

**Dividir (14).** A parte que executa código fica no arquivo de origem. A parte que lê fonte vai para os guardrails. Os dois testes resultantes mantêm o nome original com o sufixo ` [comportamento]` ou ` [guardrail]`, e nenhuma asserção se perde:

| Teste | Fica (executa) | Vai para guardrails (texto) |
|---|---|---|
| `clinical-reference-single-source:35` | `removed in referenceValues` (exports) | regex `min:`/`max:` sobre o texto de `reference-values.ts` |
| `cybersecurity-hardening:168` | `buildContentSecurityPolicy` e `STATIC_ASSET_CONTENT_SECURITY_POLICY` | leituras de `vercel.json` e `next.config.ts` |
| `iter002-laudo-ia-flow:258` | `mapConfirmReviewError` | ordem de `indexOf` e regex em `laudos/[id]/review/route.ts` |
| `iter002-laudo-ia-flow:365` | `mapRejectReviewError` | regex em `laudos/[id]/review/reject/route.ts` |
| `iter003-csp-headers:196` | `resolveCspResponseHeaders` e `buildContentSecurityPolicy` | regex sobre `next.config.ts` |
| `iter003-csp-hybrid:186` | `isExplicitlyClassifiedDocumentPath` e `classifyCspPath` sobre a lista de rotas | regex nos layouts, em `layout.tsx`, `not-found.tsx` e `DocumentTheme.tsx` |
| `iter003-csp-hybrid:234` | `resolveNonceDocumentGate` | regex sobre `NonceDocumentGate.tsx` |
| `lab-export-selection:16` | `EXPORT_LAUDO_LIMIT === 200` | regex `.order(...)`/`.limit(...)` sobre `lab/export/route.ts` |
| `lab-free-integrity:38`, `:69` | `parseLabNumber` e `findAmbiguousLabInput` | regex sobre `FreeExamForm.tsx` |
| `local-extraction:141` | `buildContentSecurityPolicy` | regex sobre o componente, o extrator e `results-local/route.ts` |
| `manual-entry-input:183` | `canonicalizeLaboratoryUnit` | regex sobre `ManualExamForm.tsx` |
| `production-safety:929` | `parseRemoteReadinessArgs`, `getRemoteReadinessTimeoutMs`, `safeEnvSourceLabel` | regex sobre `scripts/remote-readiness-check.mjs` |

**Manter como "consistência código × artefato" (8).** Esses testes comparam um valor **exportado e executado** do código com um artefato versionado (SQL, TOML, JSON, matcher do proxy). A fonte da verdade é o módulo real, por isso ficam no arquivo de comportamento, com o prefixo `[consistência]` no nome: `iter003-auth-hardening:45` (`config.toml` × `PASSWORD_MIN_LENGTH`), `iter003-csp-headers:303 :404 :437` (matcher literal × `PROXY_EXCLUDED_STATIC_SOURCES`, compilado pelo matcher do próprio Next; `vercel.json` × `SECURITY_HEADERS`), `iter003-distributed-rate-limit:192` e `server-rate-limit:35` (escopos TS × `CASE` da migration), `staging-audit-safety:38 :146 :176` (verificador de `scripts/lib` executado sobre o SQL versionado).

### 1.5 O que conta como guardrail (AC1 d, AC6)

1. **Definição.** Guardrail é o teste cujas asserções recaem sobre o **texto** (ou a AST) de código-fonte, SQL, YAML, TOML ou JSON, sem executar o código que está sendo protegido.
2. **Onde ficam (posição do @qa para D3).** Recomendo o diretório `web/tests/unit/guardrails/` com arquivos por tema, em vez de um `guardrails.test.ts` único. São cerca de 125 testes (108 T mais as metades textuais de 14 divisões), mais de 3.000 linhas, o que deixaria um arquivo único ilegível. Temas sugeridos: `sql-e-migrations`, `rotas-e-autorizacao` (com o inventário por AST de `clinic-required-routes`), `csp-e-headers`, `ui-e-textos`, `scripts-workflows-e2e` e `referencias-clinicas`. Cada arquivo abre com o cabeçalho: "Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e **não** executa código de `src/`. Não conta para a cobertura (AC3, AC6)." Assim o glob `tests/unit/**/*.test.ts` continua único. Se o @dev preferir um arquivo único, a regra 3 vale do mesmo jeito.
3. **Guardrail não importa nada em tempo de execução** de `src/`, `scripts/` nem `supabase/functions/`. Só `node:*`, `typescript` (para AST) e helpers de texto do próprio diretório. Um guardrail de AST faz essa verificação nos arquivos de `guardrails/`. Com isso, os guardrails não mexem na cobertura de `src/`. **Medido:** rodar a suíte sem os 5 arquivos guardrail e sem os 108 testes T (334 testes) dá cobertura de `src/` **idêntica** à da suíte completa (seção 2.3).
4. **Nenhuma asserção removida ou enfraquecida.** O @dev registra, por arquivo de origem, a contagem de testes e de chamadas `assert.*` antes e depois. A soma depois tem de ser maior ou igual à soma antes. Esta seção é a linha de base de testes por classe.
5. **Guardrail novo** só é aceito quando a mesma garantia não pode ser obtida executando código (teste de handler, pgTAP ou E2E) a custo razoável. A justificativa vai em comentário no próprio teste.

---

## 2. Cobertura de base medida

### 2.1 Comando exato (de dentro de `web/`, 2026-12-02)

Mesmas flags e mesma lista de 37 arquivos do script `test` de `web/package.json`, mais as flags de cobertura:

```bash
cd web
FILES=$(node -p "require('./package.json').scripts.test.split(' --test ')[1]")
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types \
  --experimental-test-coverage --test-coverage-exclude='tests/**' \
  --test-reporter=spec --test-reporter-destination=<saída>/spec.txt \
  --test-reporter=lcov --test-reporter-destination=<saída>/lcov.info \
  --test $FILES
```

Resultado: `tests 442 · pass 442 · fail 0`, cerca de 5 s de relógio. A variante `--test-coverage-include='src/**'` dá números idênticos para `src/`, os mesmos 66 arquivos. Duas execuções seguidas deram os mesmos números. Os agregados por escopo foram somados a partir de `LF/LH/BRF/BRH/FNF/FNH` do `lcov.info`. A cobertura do "escopo inteiro" soma ao denominador de linhas os arquivos do escopo que **não** foram carregados por nenhum teste, contando cobertura zero. O número de linhas de um arquivo não carregado é contado como o Node conta (`LF` = linhas físicas do arquivo, conferido: `aki-grading.ts` com LF 92 e `wc -l` 92).

### 2.2 Números (base em `525aaa3`/`cb97c35`)

| Escopo | Arquivos carregados / existentes | Linhas (carregados) | Branches (carregados) | Funções (carregados) | **Linhas (escopo inteiro, não carregado = 0)** |
|---|---:|---:|---:|---:|---:|
| `src/**` (total) | 66 / 205 | 92,76% (8939/9637) | 87,56% (2190/2501) | 92,46% (466/504) | **26,56%** (8939/33659) |
| `src/lib/**` | 60 / 75 | 94,25% (8284/8789) | **89,32%** (2091/2341) | **93,02%** (453/487) | 81,62% (8284/10149) |
| `src/lib/**` com as exclusões da seção 3.2 | 60 / 68 | 94,25% | 89,32% | 93,02% | **86,37%** (8284/9591) |
| `src/app/api/**` | 4 / 21 | 76,51% (521/681) | 60,84% (87/143) | 83,33% (10/12) | **17,06%** (521/3054) |
| `src/app/**` fora de `api/` | 2 / 53 | 80,24% (134/167) | 70,59% (12/17) | 60,00% (3/5) | 1,78% (134/7537) |
| `src/components/**` | 0 / 52 | n/a | n/a | n/a | 0% (0/11920) |
| `src/hooks/**` | 0 / 2 | n/a | n/a | n/a | 0% (0/210) |
| `src/proxy.ts` | 0 / 1 | n/a | n/a | n/a | 0% (0/222) |
| `src/types/**` | 0 / 1 | n/a | n/a | n/a | 0% (0/567; só `import type`, nunca carregado) |
| `scripts/**` (fora do piso) | 6 / não medido | 80,63% (849/1053) | 80,37% (262/326) | 85,33% (64/75) | não medido |
| `supabase/functions/parse-laudo/contracts.ts` (fora do piso) | 1 | 95,96% (951/991) | 84,27% (241/286) | 87,50% (42/48) | não se aplica |

Arquivos de `src/lib` e `src/app/api` **não carregados** por nenhum teste: as 17 rotas de `api/` sem teste de handler (`cron/*` 4, `health/*` 3, `lab/*` 3, `laudos/*` 6, `pets/[id]/obito`); `dieta-renal-calculator.ts` (439 linhas); `lab/local-extraction/{editable-number,types}.ts`; `lab/local-extraction/{image-extractor,ocr-worker,pdf-extractor}.client.ts`; `lab/parse-laudo-client.ts`; `lab-free/{categories,id,pdf-export}.ts`; `server-lab-context.ts`; `supabase/{client,server,service}.ts`; `utils.ts`.

Referência por arquivo para motores puros já testados: `aki-grading.ts` com 100% de linhas, 100% de branches e 100% de funções; `tfg-calculator.ts` com 99,42% de linhas, 93,18% de branches e 100% de funções.

### 2.3 Verificações e limitações da medição

1. **Só entram no relatório os arquivos carregados por algum teste.** O Node 22 não tem equivalente a `--all` do c8. Por isso as colunas "carregados" superestimam a cobertura real: `src/**` dá 92,76% de linhas sobre o carregado, mas 26,56% sobre o escopo inteiro. **O piso (seção 3) é aplicado sobre o escopo inteiro nas linhas.** Branches e funções de arquivos não carregados **não podem ser medidos** pelo Node sem carregá-los, então esses dois pisos valem só sobre os carregados. Isso é compensado pela exigência estrutural de arquivos carregados (seção 3.3).
2. **Alias `@/` dos hooks: correto.** As rotas importadas por `await import(...)` em `iter003-tutores-pets-routes` aparecem com o caminho real (`src/app/api/pets/[id]/route.ts` etc.). Os módulos que elas importam por `@/` também entram com caminho real (`src/lib/tenant-write-rpc.ts`, `server-api-response.ts`, `server-active-clinic.ts`). Os módulos trocados por fakes (`@/lib/supabase/server`, `@/lib/supabase/service`, `next/headers`) **nunca** são carregados. Isso é esperado, e eles saem do escopo (3.2).
3. **Mapeamento de linhas sem source map.** `--experimental-strip-types` troca tipos por espaços e preserva as posições, então as linhas descobertas apontam a linha certa do `.ts`.
4. **Linhas infladas por comentários e tipos.** O Node conta como coberta toda linha física dentro de um trecho executado, inclusive comentários, linhas em branco e declarações de tipo. Arquivos só de tipos que são carregados aparecem com 100%. Por isso o piso de linhas não é o único: branches e funções também têm piso.
5. **Guardrails não inflam a cobertura de `src/`.** Medido: a suíte sem os 5 arquivos guardrail e com `--test-skip-pattern` para os 108 testes T (334 testes, `pass 334`) produz **exatamente** os mesmos números de `src/**`, `src/lib/**` e `src/app/api/**` da tabela 2.2.
6. **Versão do Node.** A medição foi feita em 22.23.5 e o CI usa 22.18.0. O V8 pode contar branches de forma ligeiramente diferente. A margem de 1 ponto do piso (3.1) cobre isso. A primeira execução no CI (AC19) confirma.
7. **`tests/**` excluído** do relatório (`--test-coverage-exclude='tests/**'`), o que inclui `tests/unit/support/**`. Fora de `src/`, o relatório também traz `scripts/lib/*`, `supabase/functions/parse-laudo/contracts.ts` e `.claude/hooks/enforce-git-push-authority.cjs`. Esses ficam fora do piso; o script de piso usa `--test-coverage-include='src/**'`.

---

## 3. Piso de cobertura (decisão D1)

### 3.1 Regra de cálculo

**Piso = valor medido arredondado para baixo ao inteiro, menos 1 ponto.** Esse ponto de margem absorve a diferença de V8 entre 22.18 e 22.23 e a reorganização da Onda 1 (divisão dos mistos). Não absorve perda real de teste.

### 3.2 Escopos e exclusões

- **Escopo A: `src/lib/**`.** Exclusões, cada uma com motivo registrado no arquivo de configuração:
  - `src/lib/supabase/{client,server,service}.ts`: invólucros do SDK, trocados por fakes em todo teste de unidade; cobertos pelo E2E autenticado.
  - `src/lib/**/*.client.ts`: dependem de navegador, Worker ou WASM (OCR e PDF); cobertos pelos E2E `photo-intake` e `local-extraction-auth`.
  - `src/lib/lab/local-extraction/types.ts`: só tipos, nunca carregado em tempo de execução.
  - **Não** são excluídos: `dieta-renal-calculator.ts` (entra com o AC7) e os demais não carregados (`editable-number`, `parse-laudo-client`, `lab-free/{categories,id,pdf-export}`, `server-lab-context`, `utils`). Ficam como dívida visível no denominador.
- **Escopo B: `src/app/api/**`**, sem exclusões (D12 abaixo).
- **Fora do piso, só relatório:** `src/components/**`, páginas e layouts de `src/app/**` fora de `api/`, `src/hooks/**`, `src/proxy.ts`, `src/types/**`, `scripts/**` e `supabase/functions/**`. Componentes React e páginas não têm teste de renderização nesta sprint (fora de escopo). `proxy.ts` é coberto por guardrail e E2E. O total de `src/**` é publicado no relatório (AC19), sem piso.

### 3.3 Valores: piso provisório (vale a partir do AC3, Onda 1)

| Escopo | Métrica | Medido | **Piso provisório** |
|---|---|---:|---:|
| A `src/lib/**` (com exclusões) | linhas, escopo inteiro (não carregado = 0) | 86,37% | **85** |
| A `src/lib/**` | branches, carregados | 89,32% | **88** |
| A `src/lib/**` | funções, carregados | 93,02% | **92** |
| B `src/app/api/**` | linhas, escopo inteiro (não carregado = 0) | 17,06% | **16** |
| B `src/app/api/**` | branches e funções, carregados | 60,84% / 83,33% | **só relatório** até o piso final; o denominador passa de 4 para 21 arquivos na Onda 2 |
| C por arquivo: motores clínicos (`src/lib/dieta-renal-calculator.ts` e os módulos novos de fluidoterapia e eletrólitos do AC8) | linhas / branches / funções, por arquivo | 0% hoje (não carregados) | **95 / 90 / 100**, exigido quando o arquivo existir com teste (Onda 2) |

O piso C se justifica pelos motores puros já testados no repositório (`aki-grading.ts` 100/100/100, `tfg-calculator.ts` 99,42/93,18/100). Um motor clínico sem uma função executada é uma fórmula sem teste.

**Exigência estrutural, além do percentual.** No escopo B, a partir do fechamento da Onda 2, **todo `route.ts` de `src/app/api/**` precisa aparecer no `lcov` com pelo menos uma função executada**, salvo exceção registrada (D12). O script de piso falha também se um escopo vier com zero registros no `lcov`. Isso evita passar com relatório vazio ou glob quebrado.

### 3.4 Piso final (fixado pelo @qa no `*qa-gate`, AC24)

No gate, o @qa reexecuta o comando de cobertura do AC3 na árvore final e fixa, para cada métrica dos escopos A e B (agora inclusive branches e funções de B):

`piso_final = max(piso_provisório, floor(medido) − 1)`

O campo `fase` passa de `provisorio` para `final`. Se a Onda 2 entregar os 21 handlers e os motores com teste, a expectativa é que A e B subam bastante. O valor sai da medição do gate, não de uma estimativa feita agora.

### 3.5 Política de evolução (catraca)

1. **O piso só sobe.** Em todo gate de story posterior, se `floor(medido) − 1` for maior que o piso de alguma métrica, o @qa sobe o piso para esse valor no mesmo PR.
2. **Baixar o piso** só por decisão do @qa registrada (data, motivo, story) no histórico do arquivo de configuração e no Change Log da story. Motivos aceitos: exclusão nova justificada pelos critérios de 3.2, ou remoção de código coberto. Motivos recusados: "o CI ficou vermelho" e "teste difícil".
3. **Sem variável de ambiente.** O piso é lido só do arquivo versionado. O CI não pode sobrescrevê-lo.

### 3.6 Onde o valor fica versionado (para o @dev implementar no AC3)

**Arquivo único:** `web/tests/coverage-floor.json`, lido por `web/scripts/check-coverage-floor.mjs`. O script de teste chama esse verificador depois de gerar `web/coverage/lcov.info`, pasta já ignorada em `web/.gitignore:14`. Formato proposto:

```json
{
  "schema": 1,
  "fase": "provisorio",
  "decididoPor": "@qa",
  "fonte": "docs/qa/estrategia-de-testes-e-cobertura.md",
  "lcov": "coverage/lcov.info",
  "escopos": {
    "src/lib/**": {
      "linhasEscopoInteiro": 85,
      "branches": 88,
      "funcoes": 92,
      "excluir": [
        { "glob": "src/lib/supabase/{client,server,service}.ts", "motivo": "invólucro do SDK trocado por fake; coberto por E2E autenticado" },
        { "glob": "src/lib/**/*.client.ts", "motivo": "navegador/Worker/WASM; coberto por E2E photo-intake e local-extraction-auth" },
        { "glob": "src/lib/lab/local-extraction/types.ts", "motivo": "só tipos; nunca carregado em tempo de execução" }
      ]
    },
    "src/app/api/**": {
      "linhasEscopoInteiro": 16,
      "branches": null,
      "funcoes": null,
      "exigirTodosCarregados": false,
      "excluir": []
    }
  },
  "porArquivo": {
    "src/lib/dieta-renal-calculator.ts": { "linhas": 95, "branches": 90, "funcoes": 100, "aPartirDe": "onda-2" }
  },
  "historico": [
    { "data": "2026-12-02", "story": "ITER-004", "por": "@qa", "fase": "provisorio", "motivo": "base medida em 525aaa3: lib 86,37/89,32/93,02; api 17,06 linhas" }
  ]
}
```

Regras de implementação para o @dev:

- `null` quer dizer "só relatório". `exigirTodosCarregados` passa a `true` no fim da Onda 2. As entradas `porArquivo` dos módulos novos do AC8 entram quando eles forem criados, com os mesmos 95/90/100.
- "Linhas, escopo inteiro" se calcula percorrendo os arquivos `.ts`/`.tsx` do escopo (menos as exclusões) e somando ao denominador as linhas dos arquivos ausentes do `lcov`.
- O verificador imprime a tabela por escopo (texto, reaproveitada no `GITHUB_STEP_SUMMARY` do AC19) e sai com código 1 se houver violação, se faltar escopo no `lcov` ou se o arquivo de configuração for inválido.
- Um teste unitário do verificador usa `lcov` sintético e cobre: abaixo do piso → falha; exatamente no piso → passa; escopo sem registro → falha; arquivo não carregado entra no denominador.
- Um teste confere que `historico` é monotônico (nenhum valor cai sem entrada `motivo` de baixa) e que os valores atuais são iguais aos da última entrada.
- **Prova do AC3 e do AC19:** adulteração descartável (subir um piso acima do medido, ou apagar um teste) que deixa o script vermelho, registrada no Dev Agent Record e nunca commitada.

### 3.7 Posição do @qa sobre D2 (ferramenta de cobertura; o @dev confirma)

Usar a cobertura nativa do Node (`--experimental-test-coverage`, com o reporter `lcov` para arquivo e `spec` para o terminal, e `--test-coverage-include='src/**'`), **sem dependência nova**. As flags nativas `--test-coverage-lines/branches/functions` (Node ≥ 22.8) **não bastam**. Elas aplicam um limite global sobre os arquivos carregados e não conseguem separar escopos, contar arquivos não carregados nem impor pisos por arquivo. Daí o verificador próprio da seção 3.6. O `c8` só se justificaria se o verificador ficar inviável, e entraria com versão exata e passando `verify-supply-chain` e `check:audit`.

---

## 4. Regras dos testes de handler (AC5) e decisão D12

### 4.1 Cenários mínimos por classe de rota

As classes vêm de `ROUTE_INVENTORY` em `clinic-required-routes.test.ts`. Cada linha é um teste (ou um `describe` com um teste por cenário) que **importa e chama o handler exportado** com os fakes de `tests/unit/support/`, pelo padrão `register()` + `await import(...)` de `iter003-tutores-pets-routes.test.ts:21-26`.

| Classe (rotas) | Cenários obrigatórios |
|---|---|
| **Clínica: mutação** (`lab/pacientes/[petId]/exames-manuais`, `laudos/[id]/{abandon,results-local,review,review/reject}`, `laudos/reserve`, `pets/[id]/obito`; as 4 de `tutores`/`pets` já existem) | (1) sem sessão → 401; (2) sessão sem membership ativa → 403 `CLINIC_REQUIRED`; (3) **outra clínica**: cookie de clínica ativa B sem membership em B → 403, **e** recurso que pertence à clínica B → 404/403 conforme a rota, sem vazar existência; (4) origem cruzada → 403 (CSRF, `assertSameOriginMutation`); (5) entrada inválida (corpo malformado, UUID inválido, campo fora do contrato) → 400; (6) caminho feliz com o efeito no fake; (7) falha do banco/RPC → 5xx/409 conforme o mapeamento, sem detalhe interno; (8) cota/limite (`consumeClinicalRateLimit`) negado → 429, quando a rota usa |
| **Clínica: leitura** (`lab/export`, `laudos/[id]/status`) | (1), (2), (3), (5) para parâmetros inválidos, (6) com o filtro `clinic_id` da sessão registrado no fake, (7) |
| **Seleção de clínica** (`lab/active-clinic`, POST e DELETE) | sem sessão → 401; clínica pedida sem membership ativa, ou clínica inativa → **404 `NOT_FOUND` uniforme** (ajustado no `*qa-gate` da ITER-004: o comportamento existente não distingue "não existe", "sem vínculo" e "inativa" e não revela existência; vale como negação), **sem** gravar cookie; CSRF → 403; corpo inválido → 400; caminho feliz com o cookie gravado com o `clinic_id` validado; DELETE limpa o cookie |
| **Cron** (`cron/{cleanup-storage,keep-alive,purge-claim-events,recover-laudo-claims}`) e **`health/security`** | `CRON_SECRET` ausente ou curto → 503 **sem** criar cliente service role; `Authorization` ausente ou errado → 401; caminho autorizado com `CRON_SECRET` **sintético** → efeito no fake (RPC `purge_old_claim_events` / `recover_expired_laudo_claims` chamada; para `keep-alive`, `fetch` trocado por stub, com asserção de URL e cabeçalhos sem segredo no corpo da resposta); falha do provedor → resposta sem detalhe interno |
| **Health público** (`health`, `health/readiness`) | resposta de estado com o formato fixado (campos e status HTTP), sem detalhe interno, sem PII, sem variável de ambiente ou URL no corpo; readiness com dependência indisponível → status de "não pronto" esperado |

### 4.2 Exigências de qualidade (o @qa confere no gate)

1. **Asserção sobre o efeito no fake, não só o status.** Todo caminho feliz verifica pelo menos uma destas coisas: a RPC chamada (`rpcCalls()`) com nome e argumentos exatos, com `p_clinic_id` igual à clínica **da sessão**; o filtro `eq('clinic_id', <sessão>)` registrado em `calls`; o caminho de storage com o prefixo da clínica; o cookie gravado. O corpo da requisição do caminho feliz leva um `clinic_id` **de outra clínica** e o teste prova que ele foi ignorado.
2. **Todo cenário de negação prova que nada foi escrito.** A lista de chamadas de escrita do fake fica vazia, e `__routeTestServiceClientCalls` fica em 0 quando a negação ocorre antes da autorização.
3. **"Sem detalhe interno" é verificável.** O fake devolve um erro com uma sentinela, por exemplo `message: 'SENTINELA_INTERNA_db'`, e o teste confere que o corpo da resposta não a contém, nem stack, nem nome de tabela.
4. **Fakes falham fechado.** Os fakes precisam ganhar `insert`, `update`, `delete`, `upsert`, `storage.from(...).{upload,remove,createSignedUrl}` e `functions.invoke`, conforme as rotas pedirem. Cada método novo registra a chamada em `calls`. Método não implementado **lança erro**; não pode devolver sucesso silencioso.
5. **Sem rede.** `fetch` é trocado por stub em todo teste que alcança código com `fetch`, e uma guarda global faz o teste falhar se houver `fetch` real. Nenhuma URL, ref ou chave de produção: usar `https://example.supabase.co`, `http://127.0.0.1:54321` ou `*.example.test`. UUIDs de `SYNTHETIC` e e-mails `@example.test`.
6. **Estado global restaurado.** `process.env.CRON_SECRET`, cookies, cliente de serviço e stubs de `fetch` voltam ao estado anterior em `afterEach`/`finally`. Os testes não podem depender da ordem de execução.
7. **Teste de inventário (AC5).** Ele percorre `src/app/api/**/route.ts` e falha se uma rota não tiver teste de handler nem exceção registrada. Na parte textual, procura nos `tests/unit/**/*.test.ts` o `import(...)` literal do caminho da rota; esse teste é um guardrail e fica em `guardrails/`. Na parte de execução, o verificador de cobertura exige a rota carregada com uma função executada (3.3). As duas partes são obrigatórias.

### 4.3 D12: rotas dispensadas de teste de handler

**Decisão: nenhuma rota é dispensada.** A lista começa vazia em `web/tests/unit/support/route-handler-exemptions.json` (formato `[{ "rota": "...", "motivo": "...", "aprovadoPor": "@qa", "data": "AAAA-MM-DD" }]`). As rotas `health` e `health/readiness`, que a story cita como candidatas, têm 36 e 43 linhas e são executáveis com fakes. O AC5 já pede o teste delas.

Critério para uma exceção futura (todos cumulativos, com aprovação do @qa): (a) a rota não é clínica, não é cron e não usa service role; (b) não tem lógica própria além de delegar a uma função de `src/lib` que já tem teste de comportamento; (c) a execução no Node é inviável sem infraestrutura real; (d) existe E2E ou pgTAP que cobre o efeito. Rota clínica, de cron ou com service role **nunca** é dispensada.

---

## 5. Testes de caracterização dos motores (AC7 a AC9)

### 5.1 Regras gerais

1. **Cabeçalho obrigatório** em todo arquivo de caracterização: "Caracterização: fixa o **comportamento atual, sem validação clínica**. Os valores esperados foram capturados executando o código em `<commit A>`. Mudar um valor esperado exige decisão clínica (`docs/clinical/`) e não faz parte da ITER-004."
2. **Valores esperados capturados por execução**, nunca recalculados à mão a partir da fórmula. Igualdade **exata**: `assert.deepStrictEqual` sobre o objeto inteiro de resultado, incluindo `undefined`, `NaN`, mensagens e rótulos. Sem tolerância (`closeTo`), porque a tolerância esconde troca de ordem de operação ou de arredondamento.
3. **Casos em fixture compartilhada**, em `web/tests/unit/support/characterization/{dieta,fluidoterapia,eletrolitos}.cases.ts`. Cada arquivo traz as entradas e as saídas esperadas e é consumido por dois testes:
   - **"antes"**: executa o código **atual**. Para dieta, as funções exportadas de `lib/dieta-renal-calculator.ts`. Para fluidoterapia e eletrólitos, a lógica está dentro de `.tsx` que o Node não carrega (`--experimental-strip-types` não aceita JSX) e, nos eletrólitos, dentro de `calc(e)` de subcomponentes. O @dev escreve um **harness de caracterização** em `tests/unit/support/characterization/`. O harness transpila o `.tsx` em memória com `typescript.transpileModule` (`jsx: react-jsx`), troca `react` (um `useState` que captura o setter), `next/link` e `lucide-react` por stubs via `register()`, e expõe as funções de módulo (`calcMaintenance`, `calculate`) acrescentando `export { ... }` só ao texto em memória. Para cada subcomponente de eletrólitos, chama a função do componente, acha o `<form onSubmit>` na árvore devolvida e o invoca com um evento falso e um `FormData` de stub. O arquivo em disco **não muda**.
   - **"depois"**: chama a função pura extraída em `src/lib/`.
   - O teste "antes" **continua na suíte depois da extração**: o componente passa a chamar a função pura, e o mesmo harness prova que a ligação componente → função dá o mesmo resultado.
4. **Se o harness se mostrar inviável**, o @dev **para e sinaliza** ao @qa antes de mover qualquer código. Não vale escrever valores esperados à mão, nem mudar `src/` antes de existir caracterização verde.
5. **Ordem dos commits:** commit A traz fixture, harness e testes "antes" verdes, com `git diff <base> A -- web/src` **vazio**; depois vem a extração. Cada commit roda `npm test` verde.

### 5.2 Casos mínimos por motor

**Dieta renal (`src/lib/dieta-renal-calculator.ts`; já é pura, não é movida)**

| Função | Casos mínimos |
|---|---|
| `estimarPesoIdeal` | ECC 1, 3, 4 e **5** (identidade, fronteira `ecc <= 5`); ECC **6** (fator 1,1), 7 e 9 (fator 1,4); arredondamento a 1 casa decimal (peso que gera ,x5) |
| `getLinhasDisponiveis` | `cao` e `gato`: 4 linhas cada, na ordem de `LINHAS_ALIMENTO` |
| `getLinha` | as 8 combinações marca × espécie (4 marcas × 2 espécies) e uma combinação inexistente → `undefined` |
| `calcularDietaRenal` | para **cada uma das 8 linhas**: peso abaixo do primeiro ponto da tabela (extrapolação) e peso tão baixo que ativa `Math.max(1, …)`; peso **igual** ao primeiro ponto; peso igual a um ponto interno; peso entre dois pontos (interpolação); peso **igual** ao último ponto; acima do último (extrapolação); `pesoUsadoKg` **igual** a `1,2 × máximo` (sem advertência, porque a comparação é `>`) e logo acima (advertência com o texto exato). `eccAjuste`: ECC 3 → `abaixo`, 4 e 5 → `ideal`, 6 → `acima` (peso reduzido). `refeicoesPerDay` omitido (padrão 2), 1 e 3. `coposMedidores` com e sem `copoMedidorG`. Marca inexistente → `throws` com a mensagem exata |
| `calcularDietaMultimarca` | `cao` e `gato` com ECC ideal e com ECC acima: 4 resultados na ordem, `pesoUsadoKg` e `eccAjuste` |
| Lógica no componente (`DietaRenalCalculator.tsx:263`, `ajustouPeso` com `> 0.05`, e `validar()`) | se for extraída: diferença exatamente 0,05 (falso) e logo acima (verdadeiro); cada mensagem de validação |

**Fluidoterapia (`FluidoterapiaCalculator.tsx` → função pura em `src/lib/`)**

| Função | Casos mínimos |
|---|---|
| `calcMaintenance` | `cao` e `gato` em 0,1; 1; 10; 200 kg (valor float exato) |
| `calculate` | cada `goal` (`manutencao`, `deficit_manutencao`, `choque`) × cada espécie; cada uma das **7** chaves de desidratação (`pct` 0; 4; 5,5; 7; 9; 11; 13,5); `correctionHours` 0 (`deficitRatePerHour` 0) e `RECOMMENDED_HOURS[chave]`; perdas adicionais 0 e maior que 0; cada `BAG_SIZES` (100, 250, 500, 1000); `totalRatePerHour` 0 (peso 0 e perdas 0) → `bagDurationHours` **999** e `bagsPerDay` 0; `choque` em gato → `maxShockDog` `undefined`; chave de desidratação desconhecida → comportamento atual (hoje `TypeError` pelo `!`), fixado com `assert.throws` |
| Normalização de entrada de `handleSubmit` (se extraída, como o AC8 pede: "componentes só leem entrada") | `correctionHours` vazio, 0 ou `NaN` → `RECOMMENDED_HOURS[chave]` (`\|\|`); perdas `NaN` → 0; peso 200 aceito, 200,1 recusado, 0 recusado; espécie ausente → erro com a mensagem exata |
| `round1`/`round0` (se movidos) | 1,25 → 1,3; −1,25 → −1,2; 2,5 → 3 (semântica de `Math.round`) |

**Reposição eletrolítica (`ReposicaoEletroliticaCalculator.tsx` → funções puras em `src/lib/` que recebem números)**

| Cálculo | Casos mínimos |
|---|---|
| Potássio | cada faixa de `K_TABLE` **nas fronteiras de `k < r.max`**: k = 1,9 (faixa 1); **2,0** (faixa 2, não 1); 2,49; **2,5**; **3,0**; 3,49; **3,5** (faixa 5); 5,0; **99** (nenhuma faixa satisfaz `k < 99`, cai no `?? último`) e 120. `exceedsLimit` com taxa **exatamente 0,5** mEq/kg/h (`false`, porque é `> 0.5`) e logo acima (`true`, com `safeFluidRate` e `safeKclMlToAdd`). Cada tamanho de frasco (100, 250, 500, 1000) e cada KCl (1,34 e 2,56). Guardas: `k`, `w`, `fluidRate` ou `bagSize` iguais a 0 ou `NaN` → nenhum resultado. `kclConc` não tem guarda: fixar o resultado atual com `NaN` |
| Bicarbonato | alvo vazio ou 0 → 14 (`\|\| 14`); alvo **igual** ao medido → bloqueado com o texto exato; alvo menor → bloqueado; caso central com `deficit`, `dose25`, `dose50` e `volume84` arredondados a 1 casa; `hco3m` 0 ou `w` 0 → nada |
| Cálcio | `gluconato` (9,3) e `cloreto` (27,2) e valor desconhecido (cai em cloreto); `dose` 0 → nada; arredondamentos (`volume` 1 casa, `elementalCa` inteiro) e o texto de `infTime` |
| Fósforo | `grave` (0,045) e não grave (0,02); `duration` 6 nos dois; arredondamento a 2 casas; `w` 0 → nada |
| Magnésio | `cao` (0,875) e `gato` ou outro (0,225); `dailyMeq` 1 casa, `dailyMl` 2 casas, `ratePerH` 3 casas; `w` 0 → nada |

### 5.3 Como o @qa confere no gate que a extração foi movimento puro (AC8)

1. **Commit A identificado** no Dev Agent Record, com `git diff <base> A -- web/src` vazio e `npm test` verde em A, que o @qa reexecuta com `git worktree`.
2. **Fixtures intocadas:** `git diff A HEAD -- web/tests/unit/support/characterization/` **vazio**. Nenhum valor esperado muda. Caso novo só entra se também passar em A.
3. **Testes "antes" e "depois" verdes em HEAD** sobre a mesma fixture.
4. **Constantes iguais em valor e ordem.** Um script descartável do @qa avalia, no código de A (pelo harness) e no de HEAD (pelos exports novos), `K_TABLE`, `KCL_CONCENTRATIONS`, `BAG_SIZES_ML`, `BAG_SIZES`, `DEHYDRATION_OPTIONS`, `RECOMMENDED_HOURS`, `DEHYDRATION_SIGNS`, `FLUID_LABELS`, `FLUID_NOTES`, `LINHAS_ALIMENTO`, `ECC_DESCRICOES`, `MARCAS_LABELS` e `MARCAS_CORES`, e compara com `deepStrictEqual`.
5. **Literais e operadores das fórmulas.** Pela AST, o multiconjunto de literais numéricos e de operadores de comparação de cada `calc`/`calculate` antigo é comparado ao da função nova. Entram aí 0,5; 0,3; 14; 9,3; 27,2; 0,045; 0,02; 6; 0,875; 0,225; 4; 24; 132; 80; 0,75; 20; 10; 30; 90; 999; 1,2; 0,1; e os `<` de `k < r.max`, os `>` de `> 0.5` e de `> tabelaMaxPeso * 1.2`, e os `<=` de ECC. Diferença só é aceita se justificada como movimentação, por exemplo um literal que virou constante nomeada com o mesmo valor.
6. **Contenção (AC9):** as três páginas mantêm `ClinicalReviewNotice` e `robots: { index: false, follow: true }`, `sitemap.ts` não lista as três, o guardrail herdado de `clinical-homologation-gates:63` passa sem afrouxar, e nenhuma página indexável importa os módulos novos. Essa última verificação é um guardrail de import novo.
7. **Resultado registrado em QA Results**, com o commit A, o hash de HEAD e a saída das comparações.

---

## 6. Pirâmide e escopo

| Camada | O que fica aqui | Onde | Conta para o piso? |
|---|---|---|---|
| **Unidade: comportamento** (`node:test`) | funções puras de `src/lib` (motores, parsers, autorização, rate limit, CSP); handlers das 21 rotas de `api/` com fakes; rotas de auth fora de `api/`; `scripts/lib/*`; contratos de `supabase/functions/parse-laudo/contracts.ts`; verificador de cobertura | `web/tests/unit/*.test.ts` | sim, só `src/lib` e `src/app/api` |
| **Unidade: guardrails** (textual/AST) | invariantes sobre texto: SQL de migrations ainda sem pgTAP, workflows YAML, `config.toml`, `vercel.json`/`next.config.ts`, cópia de UI, ausência de padrões proibidos, inventários por AST (rotas, páginas × CSP), contenção das calculadoras | `web/tests/unit/guardrails/*.test.ts` | não |
| **pgTAP** (16 arquivos, job `database-contract`) | RLS com FORCE, RPCs e seus efeitos, grants, isolamento Vet A × Vet B, storage. **Regra nova:** toda regra de banco nova é provada aqui por execução, não por regex na migration | `supabase/tests/*.sql` | não se aplica |
| **E2E público** (Playwright, chromium e smoke cross-browser) | os 11 specs públicos de hoje, agora selecionados pela lista única (AC13), contra o build de produção | `web/tests/e2e/` | não |
| **E2E autenticado** | casos autenticados de `auth.spec.ts`, `lab-crud`, `upload-ia`, `photo-intake`, `local-extraction-auth`, só contra stack local ou projeto de teste (AC14), nunca produção; pulados aparecem contados no relatório | `web/tests/e2e/` + ciclos `scripts/e2e-*-cycle.mjs` | não |

**O que NÃO se testa nesta sprint:**
- Renderização de componentes React e de páginas: não há jsdom nem testing-library, e isso está fora de escopo. A única exceção é o harness de caracterização (5.1), que não renderiza DOM. `src/components/**` e páginas ficam só no relatório.
- `*.client.ts` (OCR, PDF e WASM) por unidade: ficam com o E2E.
- Validade clínica dos motores (homologação, Sprint 8). A caracterização fixa o que existe.
- Runtime Deno da Edge Function além do `edge-contract` atual. Tipos da Edge Function (fora de escopo da story).
- Acessibilidade automatizada (Sprint 5), carga e desempenho, backup e restore (Sprint 7).
- Qualquer coisa contra produção ou staging real.
- Remoção de guardrails já existentes, mesmo quando um teste de handler passar a cobrir a mesma garantia. O AC6 proíbe perder asserção nesta sprint. A poda fica para story futura, com o @qa.

---

## 7. Resumo para o @dev (Onda 1 em diante)

1. `npm test` por glob `tests/unit/**/*.test.ts`, com cobertura nativa (`--test-coverage-include='src/**'`, reporter `lcov` em `coverage/lcov.info` e texto no terminal), seguida de `scripts/check-coverage-floor.mjs`, que lê **só** `web/tests/coverage-floor.json`.
2. Piso provisório: `src/lib/**` 85% de linhas (escopo inteiro, com as 3 exclusões), 88% de branches e 92% de funções; `src/app/api/**` 16% de linhas (escopo inteiro), branches e funções só relatório; motores 95/90/100 por arquivo a partir da Onda 2. O @qa fixa o piso final no gate com `max(provisório, floor(medido) − 1)`. Catraca só sobe.
3. AC6: mover os 108 testes T e as metades textuais dos 14 mistos divisíveis para `tests/unit/guardrails/`, que não importam código. Os 8 de consistência ficam, com o prefixo `[consistência]`. Registrar testes e `assert.*` antes e depois, por arquivo.
4. AC5: cenários da tabela 4.1, asserção sobre o efeito no fake, negação sem escrita, sentinela de erro interno, fakes que falham fechado, sem rede, `CRON_SECRET` sintético; D12 sem exceções; inventário textual mais exigência de rota carregada na cobertura.
5. AC7/AC8: fixtures compartilhadas, harness para os `.tsx`, igualdade exata, commit A com `src/` intacto, fixtures com diff zero depois da extração.
