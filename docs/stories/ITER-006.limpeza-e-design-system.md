# Story ITER-006: Limpeza e design system (Sprint 6)

## Status

Done — @qa (Quinn, 2026-12-03): `*qa-gate` **PASS** ([gate](../qa/gates/ITER-006-limpeza-e-design-system.yml)); pronto em local/CI, commits locais sem push; **nada em produção**; push e PR só pelo @devops com confirmação do dono. Antes: InReview (Ready for Review) — @dev (2026-12-03): Ondas 1, 3, 4a, 4b, 5, 6a, 6b e a parte @dev da 7 concluídas em commits locais, sem push; aguarda `@qa *qa-gate`. Antes: InProgress (Ondas 1 a 5). Antes: Ready — validada pelo @po em 2026-12-03 (GO 8,5/10). **Decisões do dono registradas em 2026-12-03** (ver "Respostas do dono" em Decisões): D1 = manter as calculadoras e homologar (Onda 2 **cancelada**; AC4 não se aplica), D3 = remover, D4 = remover (cópia confirmada). Ondas 0, 1, 3, 4a, 4b, 5, 6a e 6b liberadas.

> **Corte de escopo do @po (D8, 2026-12-03):** esta story entrega a **refatoração sem mudança de comportamento que se prova por máquina neste ambiente** (lint, typecheck, test com piso, build, HTML pré-renderizado e chunks do build): itens **1, 2, 6 e 7** do plano e, do item 3, os cortes de **`api/lab/export/route.ts`** e **`app/page.tsx`**. Saem:
> - **`ITER-006.1`** (a redigir pelo @sm): itens **4** (variáveis semânticas, tema escuro nativo, paleta × manual, D2) e **5** (tabela evolutiva compartilhada): AC16 a AC19. Mudam cor de forma deliberada, dependem de D2, precisam não regredir o axe e tocam `Toast.tsx`/`LabEvolutionTable.tsx`, que a `ITER-005.1` também toca. **Confirmado como o @sm propôs.**
> - **`ITER-006.2`** (a redigir pelo @sm; **ajuste do @po** sobre a proposta): o corte de **`supabase/functions/parse-laudo/index.ts`** (AC11 e a parte `parse-laudo` do AC12). Motivo: sem `deno` e sem daemon do Docker aqui (o cliente `docker` existe, o socket não), a tipagem e o empacotamento da função só seriam provados pelo job "Edge Runtime Contract" **depois** do push, o que inverte a ordem gate → push numa função crítica de segurança (falha fechada do rate limit, prazo antes do claim) cuja versão publicada (v11) já difere do repositório. A `ITER-006.2` começa quando houver prova antes do gate (Deno local/docker, ou push de branch de trabalho pelo @devops para rodar o CI antes do `*qa-gate`).
>
> Os números dos ACs foram mantidos para rastreabilidade; os que saíram estão marcados **→ ITER-006.1** ou **→ ITER-006.2**.

**Executor:** @architect para a Onda 0 (cortes dos dois arquivos grandes desta story e o rascunho do corte do `parse-laudo` para a `ITER-006.2`, com o squad design-system de Brad Frost para a auditoria de padrões da `ITER-006.1`); @dev para a execução (remoções, `jspdf`, `MotionConfig`, cortes, logos, framework), sempre com grep/`graphify affected` antes de cada remoção; @qa para a linha de base de tamanho, a comparação antes/depois e o `*qa-gate`; @devops só para `git push` e tag remota, com confirmação do dono.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: não disponível neste ambiente (a CLI só roda em WSL); revisão por @qa, registrada em QA Results (mesmo padrão de `ITER-000` a `ITER-005`).
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`, `npm run check:edge` e `npm run check:migrations` (só confirmam que nada mudou); se `package.json` mudar (D5), `node web/scripts/verify-supply-chain.mjs` e `npm run check:audit`. **Sem migration.**
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 6, linhas 180-198), `docs/relatorios/auditoria-geral-2026-12-01.md` (nota Arquitetura 66 e Frontend 61 na seção 1; P2 "Frontend: ~1.570 linhas de calculadoras mortas e 4 componentes sem uso; jspdf com import estático; tema escuro inconsistente; 247 cores hex literais" e "Governança: 77% dos arquivos versionados são framework de agentes; ~45 MB de logos originais"; seção 5, iteração 6), `docs/STATUS.md`, `docs/stories/ITER-005.acessibilidade-e-ux.md` (D3, Fora de escopo) e `docs/ux/especificacao-contraste-e-field.md`.

## Story

**Como** mantenedor de uma plataforma clínica com poucos desenvolvedores e agentes,
**quero** menos código morto, arquivos grandes cortados em módulos revisáveis, JavaScript e peso de repositório proporcionais ao que o usuário usa, e um framework de agentes reduzido à IDE que de fato uso,
**para que** cada mudança futura (inclusive a homologação clínica da Sprint 8) seja pequena, revisável e protegida pelos guardrails existentes, sem alterar nenhum comportamento hoje em produção.

## Contexto

Fatos verificados no repositório em 2026-12-03, sobre `main` em `ca43fb8` (já contém as Sprints 0 a 5, PR #32). Formato `arquivo:linha`. **Só leitura**: nenhum gate foi executado e nada foi instalado; sem `deno` neste ambiente; não existe build em `web/.next`, logo **tamanhos de bundle não foram medidos** (marcados "não medido"). Não existe `accumulated-context.md`; a coerência vem de `docs/STATUS.md` e das stories `ITER-000` a `ITER-005`. `graphify` não está instalado; a prova de "sem consumidores" foi feita por grep (comando e resultado devem ser repetidos pelo @dev na hora de remover). *(Nota do @po, 2026-12-03: este parágrafo descreve o levantamento do @sm. Na validação, `web/node_modules` estava instalado, `graphify` disponível com o grafo em `graphify-out/`, e os gates e o build foram medidos; ver "Correções e medições do @po" abaixo.)*

### Divergências medidas em relação ao plano

| Item do plano | Plano diz | Medido em `ca43fb8` |
|---|---|---|
| 1. Componentes de UI mortos | 4 | **4 confirmados, mas como cadeia:** `marketing/animated-hero-demo.tsx` (15 linhas, sem importador) → `ui/animated-hero.tsx` (88) → `ui/button.tsx` (56) → `lib/utils.ts` (`cn`, 13); mais `ui/PremiumBackground.tsx` (202, sem importador). Tornam-se órfãs 4 dependências: `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge` (`package.json:43,49,50,65`) |
| 1. Calculadoras contidas | ~1.570 linhas (auditoria) | **1.443** (Dieta 503, Fluidoterapia 441, Reposição 499) |
| 3. `app/page.tsx` | 963 | **965** |
| 3. `parse-laudo/index.ts` | 1.056 | **981** (a pasta já tem `contracts.ts` 36 KB e `database.types.ts`) |
| 3. `api/lab/export/route.ts` | 444 | **467** |
| 4. Hex literais | 247 (auditoria) / 418 (`ITER-005`) | **432** em `web/src` (`.ts`, `.tsx`, `.css`); 181 em `globals.css` e 251 fora dele |
| 4. `style={{` | n/d | **153** em 15 arquivos |
| 4. `!important` | n/d | **30** ocorrências em 29 linhas, todas em `globals.css`; as de `:820-823` (`prefers-reduced-motion`) são legítimas |
| 2. Logo "otimizado" | a fazer | **já feito:** `VetDoRimLogo.tsx:64,87,104` e `Header.tsx:84`, `Footer.tsx:69`, `page.tsx:879` usam só `symbol-gold.webp` (42.802 B), `logo-gold-vertical.webp` (93.554 B), `logo-dark-vertical.webp` (80.240 B); guardrail `ui-e-textos.test.ts:121-148` exige ≤ 100.000 B e proíbe os PNG originais. Resta só tirar os originais do repositório (item 6) |
| 6. "~45 MB de logos" | ~45 MB | **46.908.506 B (46,9 MB) em 11 arquivos** de `web/public/logo/`. **Não existe diretório com espaço no nome:** o espaço está em 9 nomes de arquivo (`Monocromática - …`) |
| 7. Framework de agentes | 77% dos arquivos | **1.374 de 1.993 arquivos rastreados (68,9%)**: `.aiox-core` 1.147, `.claude` 115, e 112 nas cinco pastas de outras IDEs; por bytes 14,4 MB de 68,8 MB (20,9%), porque os logos dominam o peso |

### Correções e medições do @po (2026-12-03, `ca43fb8`, com `web/node_modules` instalado e `graphify` disponível)

Linha de base de gates medida nesta sessão: `npm run lint` OK, `npm run typecheck` OK, `npm test` **753/753** com piso de cobertura OK; `npm run build` OK (rodado pelo @po; `.next/` é ignorado pelo git). Conferidos e **corretos**: as contagens de linhas dos 3 arquivos grandes, das 3 contidas, dos 5 arquivos mortos e das 2 tabelas; a cadeia de importadores do item 1 (grep e `graphify explain`: `Hero()` ← `animated-hero-demo.tsx`, `Button` ← `animated-hero.tsx`, `cn()` ← `button.tsx`; `graphify affected` de `PremiumBackground.tsx` e `animated-hero-demo.tsx` = 0); as 4 dependências órfãs (`package.json:43,49,50,65`); `jspdf` estático em `pdf-export.ts:6-7` e dinâmico em `photo-pdf.ts:39`; os 4 importadores de `framer-motion`; os 11 originais = **46.908.506 B**; as 5 pastas de IDE = **112 arquivos, 965.904 B**; `.aiox-core` 1.147 e `.claude` 115 de 1.993 rastreados; `.git` 45 MB; `!important` em 29 linhas; `.graphifyignore:3-6`; os guardrails de scripts (`:337-355`) e de wrappers (`:550-575`).

**Fatos corrigidos pelo @po:**
1. **Next 16 não imprime mais `First Load JS` nem `size` no `next build`** (`web/node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md:1003`, Next `16.4.5`; confirmado no build). A "tabela de rotas com first-load JS" que AC1b, AC6 e AC7 usavam **não existe**. Método substituto (reproduzível, por máquina): para cada rota **pré-renderizada**, os `/_next/static/chunks/*.js` referenciados no HTML em `web/.next/server/app/<rota>.html`, somando bytes (sem compressão) e contando os chunks que contêm um **marcador** (`jsPDF` para `jspdf`; `reducedMotion:"user"` para o `MotionConfig` do `framer-motion`). `/auth/login` e `/lab` são dinâmicas (`ƒ` no build): sem HTML pré-renderizado; medem-se por Playwright (respostas JS antes de qualquer interação) ou ficam "não medidas".
2. **Linha de base de chunks medida pelo @po** (método do item 1, `ca43fb8`): `/ferramentas/planilha-laboratorial` 16 chunks, **1.563.160 B**, **2 chunks com `jsPDF`** (128.558 B + 418.248 B; 39.145 B + 132.249 B gzip), 1 com `reducedMotion`; `/` 13 chunks, 1.143.669 B, 0 `jsPDF`, 3 `reducedMotion`; `/ferramentas` 13 chunks, 996.212 B, 0 / 1; `/ferramentas/controle-de-peso` 13 chunks, 1.030.802 B, 0 / 1. O `framer-motion` que o provedor raiz põe em toda rota é um chunk de **22.254 B** (só o `MotionConfig`): o ganho do AC7 é real, porém pequeno. A Onda 0 refaz a medição e é ela que vale.
3. **`component-adapters.ts` não é só do caminho "componente"**: `capturar` é importado pelos testes "depois, função pura" (`caracterizacao-dieta.test.ts:24`, usado em `:37-63`; `caracterizacao-fluidoterapia.test.ts:12`, usado em `:41-48`). Remover o arquivo inteiro quebra a suíte. Só `harness.ts`, `tsx-harness-hooks.mjs`, `stubs/` e os adaptadores de setter (`FLUIDOTERAPIA_STATE`, `desfechoFormularioFluidoterapia`, `desfechoSetResUnico`, `desfechoBicarbonato`, e o `import type { SetterCall }` de `harness.ts`) ficam sem consumidor com D1 = B. O teste `caracterizacao-fluidoterapia.test.ts:86` ("componente: round1/round0") também é do caminho componente. AC4(e) corrigido.
4. **`graphify` é cego ao harness**: `graphify affected "FluidoterapiaCalculator()"` e `"DietaRenalCalculator()"` respondem **"No affected nodes found"**, mas os testes carregam o componente por caminho em string (`loadTsxModule('components/ferramentas/FluidoterapiaCalculator.tsx')`, `caracterizacao-fluidoterapia.test.ts:24-27`; eletrólitos `:25-27`) e os guardrails leem por `readFileSync`. Prova só por `graphify` deixaria passar consumidores reais. AC5 corrigido (graphify **e** grep pelo nome-base).
5. **`style={{` = 153 em 18 arquivos** (não 15): os 8 citados mais 10 com 1 a 2; **2 estão nas contidas** (`FluidoterapiaCalculator.tsx` 1, `DietaRenalCalculator.tsx` 1). Teto do AC20 corrigido.
6. **Leitores de `parse-laudo/index.ts` omitidos** (relevantes para a `ITER-006.2`): `guardrails/rotas-e-autorizacao.test.ts:839-863` (ordem `decideDistributedRateLimit(` → `distributedRateLimitUnavailableResponse()` → corpo/claim/storage/provedores, e a linha exata `console.warn("[parse-laudo] event=distributed_rate_limit_unavailable")`) e `scripts/remote-readiness-check.mjs:198` (só existência). As verificações de `console.` (`scripts-workflows-e2e.test.ts:513-514`, `verify-sprint-3-safety.mjs:20-23`) usam `.every`, que é **verdadeiro numa lista vazia**: hoje há **17** linhas com `console.` em `index.ts` e 0 em `contracts.ts`; qualquer varredura por pasta precisa exigir contagem mínima.
7. **Dev Notes do `parse-laudo`**: as leituras de `Deno.env` em tempo de módulo são `index.ts:34` (`PARSE_LAUDO_EXTRA_ORIGINS`) e `:63` (`REQUEST_INTERPRETATION`); `:48` é a constante `PROMPT_VERSION` (sem `Deno.env`) e `:373-374` derivam de `:63`.
8. **Guardrail de logo lê `page.tsx`** (`ui-e-textos.test.ts:121-149`): o corte da home (AC10) obriga a estendê-lo; "passa **sem edição**" (AC8) só vale até a Onda 6b. AC8 corrigido.
9. **`web/public` depois do AC13**: 13 arquivos rastreados, **651.633 B** (hoje 24 arquivos). AC13 passa a ter número exato.
10. **Hex** (só `ITER-006.1`): 432 depende da regex; `#[0-9a-fA-F]{3,8}\b` em `.ts/.tsx/.css` de `web/src` dá **438**. A linha de base do AC1b registra o comando junto do número.
11. **Ambiente**: `deno` ausente; cliente `docker` presente, **daemon ausente** (`/var/run/docker.sock` inexistente). Base do corte D8 para a `ITER-006.2`.

Outros desvios do estado: `docs/STATUS.md:10` ainda registra `main` = `a67c640` (real `ca43fb8`); a `ITER-005.1` (tabela do lab, toast, `lab/error.tsx`, diálogo, formulários do lab) **não existe** e continua pendente.

### Item 1 — Componentes mortos e calculadoras contidas

- **Prova de "sem importador" (grep por `@/…` e `./…` em `src`, `tests`, `scripts`):** `animated-hero-demo` 0; `PremiumBackground` 0; `animated-hero` só por `animated-hero-demo.tsx:1`; `ui/button` só por `animated-hero.tsx:6`; `lib/utils` só por `button.tsx:5`; `clsx`/`tailwind-merge` só em `lib/utils.ts:1-2`; `@radix-ui/react-slot` e `class-variance-authority` só em `button.tsx:2-3`. Nenhum teste, doc ou script os cita. Hooks e demais componentes de `components/` e `hooks/` têm importador; exports sem uso: `Field.tsx fieldControlClass` e `useFormErrorFeedback.ts focusFirstInvalid`/`useFocusFirstInvalid` (candidatos de limpeza, só se grep confirmar; não são arquivos mortos). `src/lib` não tem arquivo sem importador (os zeros do primeiro grep eram imports relativos com `.ts`).
- **Três calculadoras contidas** (`components/ferramentas/DietaRenalCalculator.tsx`, `FluidoterapiaCalculator.tsx`, `ReposicaoEletroliticaCalculator.tsx`): nenhuma `page.tsx` as importa; as páginas (`dieta-renal`, `fluidoterapia`, `reposicao-eletrolitica`) montam `ClinicalReviewNotice` e `robots: { index: false, follow: true }`. Quem as referencia:
  - `tests/unit/caracterizacao-fluidoterapia.test.ts:24` e `caracterizacao-eletrolitos.test.ts:25-27` carregam o componente pelo harness (`loadTsxModule`) e comparam "componente → função pura"; `caracterizacao-dieta.test.ts` testa só `lib/dieta-renal-calculator.ts` (o componente da Dieta não é executado por nenhum teste). Harness: `tests/unit/support/characterization/{harness.ts,component-adapters.ts,tsx-harness-hooks.mjs,stubs/*}`; fixtures `*.cases.ts` (`dieta` 4.542 linhas, `fluidoterapia` 2.607, `eletrolitos` 896) que a `ITER-005` proíbe alterar (D3).
  - Guardrails por caminho/trecho: `guardrails/referencias-clinicas.test.ts:36-60` (as 3 páginas têm `ClinicalReviewNotice` e `noindex` e **não** contêm o nome do componente) e `:118-150` (a varredura exige `existsSync` dos 5 arquivos e proíbe alcançá-los a partir de página indexável); `guardrails/field-e-graficos.test.ts:36-38,66-` (exceção nominal do `Field` local); `guardrails/iris-e-funil.test.ts:43-56` (exceção nominal do atraso artificial da Dieta, `DietaRenalCalculator.tsx:233`).
  - Piso de cobertura: `tests/coverage-floor.json` fixa por arquivo só os **motores** (`src/lib/{dieta-renal,fluidoterapia,reposicao-eletrolitica}-calculator.ts`: 95% linhas, 90% branches, 100% funções); componentes não entram no piso.
  - **O que cada opção quebra.** *Flag:* a página passaria a importar o componente (condicional), o que **falha por desenho** `referencias-clinicas.test.ts:57` e exige reescrever a varredura de alcance (`:118-150`); abre uma configuração que pode expor cálculo prescritivo não homologado (invariante 5) e mantém 1.443 linhas vivas, com hex/`style` a migrar na `ITER-006.1`. *Branch/tag:* o componente sai do HEAD; deixam de existir os testes "componente → função pura" e o harness fica sem consumidor (os testes "depois, função pura" e as fixtures ficam); contenção máxima (não há como ligar por configuração); a reativação da Sprint 8 parte da tag e já terá de reaplicar `Field` e tokens.
- Invariante 5 (`CLAUDE.md`): as três continuam contidas por `ClinicalReviewNotice` + `noindex` e fora do `sitemap.ts` em qualquer opção.

### Item 2 — `jspdf`, `MotionConfig`, logo

- **`jspdf`.** Imports: `lib/lab-free/pdf-export.ts:6-7` (**estático**, `jspdf` e `jspdf-autotable`) e `lib/lab/local-extraction/photo-pdf.ts:39` (**dinâmico**, dentro de função; já em chunk à parte). `pdf-export` só é importado por `FreeEvolutionTable.tsx:12` (estático; chamada em `:58`, dentro de `try/catch` com mensagem ao usuário em `:64`). `FreeEvolutionTable` entra por `FreeDashboard.tsx:5` → `FreeLabApp.tsx:14` → `app/ferramentas/planilha-laboratorial/page.tsx:5`: **o código de `jspdf` (`jspdf.es.min.js` 336 KB + autotable 84 KB, sem compressão) cai no bundle cliente da rota da planilha gratuita** mesmo sem o usuário exportar. Peso real em first-load JS: **não medido** (sem build). Já há `next/dynamic` para `FreeChartsView` (`FreeDashboard.tsx:6-9`). **Não existe teste do download de PDF** (E2E e unitário só cobrem `pdf-table.ts`, `lab-free-integrity.test.ts:8`).
- **`MotionConfig`.** Montado **na raiz**: `app/layout.tsx:4,95-101` envolve todas as páginas (e `PostHogProvider`, `WhatsAppFloat`, `CookieBanner`) com `MotionPreferencesProvider` (`components/providers/MotionPreferencesProvider.tsx:3-6`, `<MotionConfig reducedMotion="user">`). Importadores de `framer-motion` (não há pacote `motion`): `ui/Toast.tsx:4` (só `/lab`, provedor em `LabShell.tsx:152`), `marketing/ProductDemo.tsx:4` (só a home, `page.tsx:21`) e `ui/animated-hero.tsx:4` (morto). Logo, `framer-motion` entra no JavaScript de **toda** rota por causa do provedor raiz. Guardrail: `ui-e-textos.test.ts:101` (`<MotionConfig reducedMotion="user">` no arquivo do provedor); E2E `motion-runtime.spec.ts` (grupo `public`); `useMotionActivity.ts` é usado só por `ProductDemo`.
- **Logo.** Ver tabela de divergências. `VetDoRimLogo.tsx` (200 linhas) tem variantes por WebP (`:64,87,104`) e variantes SVG inline com hex (`:138-141`, entre eles `#0D1B2A` e `#F4F3EE`, os do manual de marca).

### Item 3 — Arquivos grandes

| Arquivo | Linhas | Estrutura (linhas) |
|---|---|---|
| `web/src/app/page.tsx` | 965 | metadata e JSON-LD `:25-40`; dados `especialidades :42`, `diferenciais :77`, `artigosFeatured :86`; `SectionHeading :123`; `HomePage :170` com 10 seções: Hero `:183`, Princípios `:392`, Especialidades `:405`, Demo `:457`, Ferramentas `:489`, Sobre `:524`, Evidência pública `:677`, Artigos `:698`, Manifesto `:810`, CTA final `:864`. Server Component (sem `'use client'`). 77 hex e 82 `style={{` |
| `supabase/functions/parse-laudo/index.ts` | 981 | `import` de `contracts.ts` `:3-28`; helpers de resposta `:69-144` (`ok`, `unauthorized`, `forbidden`, `rateLimited` …) e rate limit em memória `:110`; `isPdf`, `sha256Hex`, `arrayBufferToBase64`, `buildProvenance :145-233`; schemas e prompts `:234-374`; `toGeminiSchema`/`callGemini :376-485`; `callOpenAI :486-546`; `respond`/`handleClaimRpcError :547-573`; `Deno.serve` `:576-981` (405 linhas) |
| `web/src/app/api/lab/export/route.ts` | 467 | `GET :37-217` (autorização, CSRF, rate limit, consulta, filtros); tipos `:223`; rótulos `:253-295`; CSV `escapeCsvCell`/`buildCsv :299-343`; XLSX `escapeXml`/`buildXlsx :349-467` |

- **Guardrails que leem esses arquivos por caminho ou por trecho** (qualquer corte tem de preservá-los ou reapontá-los **sem enfraquecer o que afirmam**):
  - `page.tsx`: `guardrails/ui-e-textos.test.ts:106` ("Compromissos públicos verificáveis", proibição de métricas e depoimentos) e `:126` (logo só em WebP); `iter005-contraste-dourado.test.ts:89-100` (extrai `accentColor`/`accentBg` por regex e `className="artigo-cta `); `iter005-contraste-texto.test.ts:146` (sem `style` com `#7A9BC8` em `artigo-time`).
  - `route.ts` do export: `guardrails/rotas-e-autorizacao.test.ts:587-595` (`.eq('status', EVOLUTION_LAUDO_STATUS)`) e `:916`; `guardrails/sql-e-migrations.test.ts:20-32` (sem `CANINE_REF|FELINE_REF|getRefForSpecies`; `observation?.assessment.status`); `guardrails/scripts-workflows-e2e.test.ts:501`; `scripts/verify-sprint-3-safety.mjs:12-17` (exige `consumeClinicalRateLimit` e `'Retry-After'` **no texto de `route.ts`**); comportamento executado por `tests/unit/api-handlers-lab.test.ts:208-420` (importa `route.ts`; cobre CSV, XLSX, 401/403/404/429/500, 200 laudos).
  - `parse-laudo/index.ts`, **ordem e presença textual**: `guardrails/rotas-e-autorizacao.test.ts:1070-1100` (`decideDistributedRateLimit(` antes de `distributedRateLimitUnavailableResponse()`, e este antes de `readRequestBody(req)`, `.rpc("claim_laudo_ia"`, `supabase.storage`, `await callGemini(`, `await callOpenAI(`; `createDeadline(PROVIDER_BUDGET_MS)` antes do claim; `canFinalizeWithinLease(deadline)` antes de `.rpc("finalize_laudo_ia"`; `callGemini(geminiKey, modelUsed, base64Pdf, fileName, deadline)`), `:978-1010` (`.rpc("claim_laudo_ia"`, `finalize`, `refund`; `from(claimResult.storage_bucket).download(claimResult.storage_path)`), `:1145-1155` (`isExtractionRateLimited(user.id)`, `event=rate_limit_exceeded`, `event=authorization_unavailable`); `guardrails/sql-e-migrations.test.ts:35-60` (`const pdfSha256 = await sha256Hex(pdfBytes)`, `p_provenance: provenance` e `event=provenance_size_limit[\s\S]*pdf_sha256: input.pdfSha256`, **este último está em `buildProvenance`, que um corte naive moveria**); `guardrails/scripts-workflows-e2e.test.ts:359-363,510-516` (todas as linhas com `console.` têm `event=[a-z_]+`, **só em `index.ts`**); `scripts/verify-sprint-3-safety.mjs:6,19-26` (`isExtractionRateLimited(user.id)` e `function rateLimited(` em `index.ts`, mesmos `console.`). `contracts.ts` e `database.types.ts` já são lidos por outros testes e importados por testes de unidade (`parse-laudo-contracts.test.ts`, `laudo-reanalysis.test.ts`).
- **`check:edge` e empacotamento.** `web/scripts/verify-edge-functions.mjs` lista **recursivamente** os `.ts` da pasta, exige `index.ts`, bloqueia `jsr:`/`npm:`/`https:` em import (tudo passa por `deno.json`) e aceita imports relativos (`.`); `deno.json` (`strict: true`) e `deno.lock` não mudam se não houver dependência nova. A função é empacotada pelo CLI/Docker por **diretório** (`deploy-edge-function.yml:90-100`, `bundle --entrypoint /app/index.ts`; CI "Edge Runtime Contract" faz `deno check` + `bundle`), então `import "./x.ts"` entre arquivos da pasta é o padrão já usado (`contracts.ts`). **Sem `deno` aqui:** a prova de tipagem/empacotamento só existe no CI (ou docker) depois do push do @devops. Produção tem `parse-laudo` **v11 de 2026-11-05** (`STATUS.md` §2), anterior às Sprints 2-3: o repositório já difere do publicado; **esta story não faz deploy** (invariante 6).
- Cobertura: `src/app/api/**` tem piso (`exigirTodosCarregados: true`, 91% linhas) e `src/lib/**` 90%; arquivo novo em `src/lib` entra no piso e precisa de teste; helper em `src/app/api/**` também.

### Item 4 — Hex, `style`, `!important`, tema (→ ITER-006.1; medições para a linha de base)

- **Hex (432):** `globals.css` 181; `app/page.tsx` 77; `FreeChartsView.tsx` 38; `Toast.tsx` 12; `Header.tsx` 8; `FreeEvolutionTable.tsx` 8; `IRISStagingModel.tsx` 7; `global-error.tsx` 7; `VetDoRimLogo.tsx` 6; `FreePatientList.tsx` 6; `ControlePesoTool.tsx` 6; `CookieBanner.tsx` 5; `WhatsAppFloat.tsx` 5; `LabEvolutionTable.tsx` 5; `LoginForm.tsx` 5. Valores arbitrários de Tailwind: `bg-[#0F2244]` **48 vezes** (é `--card-bg` escuro/`navy-800`), `bg-[#0A1628]` 4, `#111827` 3, `#0A0A0C` 3; 72 `dark:…-[#hex]` e 81 `bg|text|border|…-[#hex]` ao todo.
- **`style={{` (153):** `page.tsx` 82, `Footer.tsx` 12, `Header.tsx` 9, `global-error.tsx` 9, `Toast.tsx` 8, `ProductDemo.tsx` 8, `PremiumBackground.tsx` 6 (morto), `CookieBanner.tsx` 5, e 1 a 2 em outros 8 arquivos. A CSP mantém `style-src 'unsafe-inline'` (`security-headers.ts:129`, `iter003-csp-headers.test.ts:63`); por isso a `ITER-005` proibiu `style` novo. Guardrails que já proíbem `style=` em arquivos específicos: `field-e-graficos.test.ts:119`, `iter005-contraste-ferramentas.test.ts:100`, `iris-e-funil.test.ts:189`.
- **`!important` (30):** 29 linhas em `globals.css`, dentro de `.dark .card-clinical`, `.sobre-light-content`, `.artigos-content`, `.artigo-card`, `.cta-light-content`, `.check-icon-bg`, `.diff-icon-bg` (`:751-788`), classes usadas **só** por `app/page.tsx` e `AnimatedStats.tsx` (`card-clinical`); `card-premium` e `card-stat` não têm consumidor. `:820-823` (reduced motion) fica.
- **Como o tema escuro funciona:** classe `.dark` por `next-themes` (`DocumentTheme.tsx:13`, `attribute: 'class'`, `defaultTheme: 'system'`); `@custom-variant dark (&:where(.dark, .dark *))` (`globals.css:4`); variáveis por tema em `:root` (`:100`) e `.dark` (`:676`); 954 usos de `dark:` em 64 `.tsx`; `.ilha-clara` (`:703`, 4 consumidores) mantém trechos claros no escuro; `.bg-theme-*` e os blocos `!important` fazem o tema adaptativo da home por CSS escrito à mão.
- **Tokens existentes** (`globals.css:6-97`): `navy`, `sky`, `sand`/`gold`, `brand` (alias), `science`, `clinical` (alias); `--text-color-slate-400/500` → `--text-muted` (Sprint 5); `--bg-main`, `--bg-alt`, `--text-heading`, `--text-body`, `--text-muted`, `--card-bg`, `--card-border`, `--navy-primary`, `--sky-accent`. Testes de contraste da `ITER-005` leem `globals.css` e **tabelas de fundos escritas à mão** (`iter005-contraste-texto.test.ts:48-57` lista `dark:bg-[#0A1628]`, `[#0A0A0C]`, `[#111827]`): trocar esses fundos por token sem atualizar a tabela deixa o teste verde mas cego.
- **Paleta do código × `docs/manual-marca-vet-do-rim.md:97-101`:** Azul Noturno `#0D1B2A` (código: só `VetDoRimLogo.tsx:138,140`; escuro da UI usa `#0C1E3D`/`#091530`); Verde Selva `#2E4A45` (**ausente**); Dourado Velho `#BFA27E` (código `#C8A97A`, `globals.css:70`); Off-White `#F4F3EE` (código `#F5F8FF`; `#F4F3EE` só em `VetDoRimLogo.tsx:140`); Grafite `#333333` (**ausente**; texto usa `#2B4A7A`/`#0D1F3C`). O manual descreve uma identidade quente; a UI implementa uma "Navy Premium" fria. Alinhar é decisão visual do dono (D2). Dourado como texto no claro já usa `text-gold-700` (Sprint 5, `globals.css:74`).
- **Não regredir o axe:** `accessibility-axe.spec.ts` (grupo `public`, `e2e-groups.json`) mede cenários × 2 temas com zero violações e `a11y-exceptions.json` vazio; os 6 testes `iter005-contraste-*.test.ts` calculam contraste a partir de `globals.css`.

### Item 5 — Tabelas evolutivas (→ ITER-006.1)

- `lab/LabEvolutionTable.tsx` (353 linhas) × `lab-free/FreeEvolutionTable.tsx` (347). **Comum:** `<table>` com `<caption class="sr-only">`; cabeçalho `bg-gradient-to-r from-brand-500 to-brand-600` com a mesma célula sticky e o **mesmo** `style={{ background: 'linear-gradient(135deg, #1A2E5A 0%, #152245 100%)' }}` (hex fora da paleta); mesmo `boxShadow` inline `rgba(15,31,69,…)`; `bg-white dark:bg-[#0F2244]`; agrupamento por categoria; legenda `text-[11px] text-slate-400 dark:text-science-400`; cores de status (vermelho/azul).
- **Diverge:** *dados* (`LaudoRow`/`EvolutionDataPoint` e `transform-laudo-data` × `FreePatient`/`FreeLabExam` e `reference-status`); *colunas* (Lab: Parâmetro, Unidade, Ref., datas, **Tendência** com ícones e categorias recolhíveis com `aria-expanded={!isCollapsed}`; Free: Parâmetro, Unidade, datas com botão **excluir exame** por coluna); *semântica* (Free tem `scope="col|row|rowgroup"`, `role="region"` com `tabIndex={0}` e `aria-label`, `FreeEvolutionTable.tsx:178-186`; Lab **não** tem, é o AC12 da `ITER-005.1`); *ações* (Free: exportar PDF e diálogo de exclusão por `useAccessibleDialog`; Lab: nenhuma); *estado* (Lab: `useMemo` e recolhimento; Free: `useRef`/diálogo).
- **Guardrails textuais no Lab:** `ui-e-textos.test.ts:254-260` (`observationsHaveComparableUnits(row.values)`, `Faixa impressa no laudo quando completa`, `aria-expanded={!isCollapsed}`, sem `getRefForSpecies|resolveReferenceSpecies`), `rotas-e-autorizacao.test.ts:587-595` (`laudos.filter(isLaudoInEvolution)`), `sql-e-migrations.test.ts:20-27`. No Free: `ui-e-textos.test.ts:425-440` (exige `dark:`).

### Item 6 — Logos originais e scripts de design

- **Em `web/public/logo/`, no HEAD (`git ls-files`):** `5.png` 1.326.604 B e `5.svg` 1.886.387 B; `Monocromática - Fundo Escuro` `.svg` 9.435.591 e `.png` 6.638.987; `- Dourada` `.svg` 8.907.774 e `.png` 6.267.564; `- dourada(2).svg` 4.411.161; `- Azul Escuro (fundo claro)` `.svg` 2.945.515 e `.png` 2.071.890; `- Branca` `.svg` 1.771.367 e `.png` 1.245.666. **Soma 46.908.506 B.** `du -sh web/public` = 46 MB. Fora esses, `public/` tem os 3 WebP (216.596 B), `icon-512.png` 146.444 B e os JPG de `images/` (≈ 230 KB).
- **Referências:** nenhum arquivo de `src` os referencia; o guardrail `ui-e-textos.test.ts:121-136` **proíbe** `/logo/5.png`, `/logo/Monocromática - Dourada.png` e `- Fundo Escuro.png` nas 4 fontes de logo; os únicos usuários são scripts: `vectorize.mjs:114`, `vectorize-all.mjs:188-213`, `generate-assets-from-symbol.mjs:10`, `test-two-color.mjs:7`. `vectorize-all.mjs:189,193` cita também `Azul-Marinho.png` e `Branca (2).png`, **que não existem** no HEAD.
- **Scripts de design** em `web/scripts/` (884 linhas): `vectorize.mjs` 128, `vectorize-all.mjs` 230, `generate-assets-from-symbol.mjs` 95, `generate-favicon.mjs` 105, `generate-icons.js` 58, `remove-bg.mjs` 141, `test-two-color.mjs` 46, `update-logo-component.mjs` 81. Nenhum está em `package.json`, CI ou predeploy. `vectorize*.mjs` importam `potrace`, que **não está** em `package.json` nem no lock: **já não executam** no HEAD. `sharp` é dependência de runtime (`package.json:64`) e é usada só por esses scripts no código do app. Guardrail por caminho: `guardrails/scripts-workflows-e2e.test.ts:337-350` ("asset maintenance scripts fail closed": lê 5 deles, proíbe `C:/Users/` e `.catch(console.error)`; `generate-icons.js` deve manter "Kept existing favicon.ico unchanged"). `npm run lint` cobre `scripts/` (`eslint src/ scripts/ tests/`): mover para fora de `web/scripts/` tira os arquivos do lint.
- **Peso do repositório:** `.git` tem **45 MB** (pack 43,68 MiB) — praticamente os logos. **Remover do HEAD não reduz o `.git` nem o clone**; só reescrever o histórico (`git filter-repo`/BFG) o faria, o que está **fora de escopo** (invariante: histórico e SHAs referenciados em stories, STATUS e gates; exigiria force-push, exclusivo do @devops, e invalida PRs/CI). Registra-se como alternativa futura, com decisão do dono.

### Item 7 — Pegada do framework de agentes

| Caminho | Arquivos | Bytes | Conteúdo |
|---|---|---|---|
| `.aiox-core/` | 1.147 | 12.543.368 | `development` 376 (4,2 MB), `core` 280 (2,5 MB), `infrastructure` 179 (2,3 MB), `product` 129, `scripts` 56, `data` 23 … |
| `.claude/` | 115 | 869.758 | 48 skills, 29 agents, 22 commands, 11 rules, 3 hooks, `settings.json` |
| `.agent/` | 31 | 162.574 | `workflows/` (Antigravity/Gemini) |
| `.antigravity/` | 26 | 262.272 | `agents/`, `rules/`, `rules.md`, `antigravity.json` |
| `.codex/` | 30 | 254.184 | `agents/` 12, `skills/` 17, `squads/` 1 |
| `.cursor/` | 13 | 19.715 | `rules/agents/*.mdc`, `aiox-global.mdc` |
| `.kimi/` | 12 | 267.159 | `skills/aiox-*/SKILL.md` |
| `.github/agents/` + `copilot-instructions.md` | 12 + 1 | n/d | Copilot (alvo `github-copilot` do `ideSync`) |
| `AGENTS.md` (raiz) | 1 | 3.214 | "Synkra AIOX (Codex CLI)", bloco gerenciado; citado por `README.md:19` e `docs/README.md:58,74` |
| `web/AGENTS.md` | 1 | 679 | Regras do Next (`BEGIN:nextjs-agent-rules`), **lido pelo Next e por `CLAUDE.md:11`: fica** |

- **Quem referencia quem:** `.aiox-core/core-config.yaml` — `ide.selected` (`:45-50`: `vscode`, `codex`, `gemini`, `cursor`, `claude-code`), `ide.configs` (`:52-61`) e `ideSync` (`:311-350`: alvos `claude-code`→`.claude/commands/AIOX/agents`, `codex`→`.codex/agents`, `gemini`, `github-copilot`→`.github/agents`, `cursor`→`.cursor/rules/agents`, `antigravity`→`.antigravity/rules/agents`, `kimi`→`.kimi/skills` com `fallbackSources: .codex/agents`; `strictMode`/`failOnDrift: true`). Os scripts de sincronização estão em `.aiox-core/infrastructure/scripts/ide-sync/*` e `codex-skills-sync/*` (não são chamados por `package.json` raiz ou de `web`, CI, `settings.json`). **Nada em `.github/workflows` nem em `package.json` cita as pastas de IDE.** `.gitignore:45` ignora `.codex/skills/meu-framework-agentes/`; `.graphifyignore:3-6` ignora as quatro. **Único teste que as lê:** `guardrails/scripts-workflows-e2e.test.ts:550-575` (`agent wrappers resolve the canonical command authority matrix`: exige `docs/architecture/command-authority-matrix.md` em `.antigravity/agents/{pm,po,sm}.md`, `.codex/agents/*`, `.kimi/skills/aiox-*/SKILL.md` e `.claude/skills/AIOX/agents/*/SKILL.md`).
- **Limites:** `.aiox-core/core/` e `constitution.md` são L1 (não modificar); `.aiox-core/development/{tasks,templates,checklists,workflows}` e `infrastructure/` são L2 (só estender); `core-config.yaml` é L3 (mutável com cuidado). Os gates `verify-supply-chain.mjs:19-25` e `verify-dependency-audit.mjs:133-139` **leem** `.aiox-core/package*.json` e `.aiox-core/scripts/diagnostics/health-dashboard/package*.json`: encolher `.aiox-core` mexe em gates de supply chain, por isso esta story **mede** `.aiox-core` e **não o reduz** (D3).

## Restrições explícitas

- **Refatoração sem mudança de comportamento.** Único efeito visível permitido nesta story: nenhum. (A mudança deliberada de cor do item 4 fica na `ITER-006.1`.) Cada onda prova equivalência por: suíte existente verde sem alterar valor esperado; HTML estático idêntico onde se mexe em página; saídas idênticas onde se mexe em rota de API.
- **Prova de "sem consumidores" antes de cada remoção** (comando e resultado no Dev Agent Record): `graphify affected "<arquivo>"` se `graphify` estiver instalado; senão `grep -rnE "(@/<caminho>|/<nome>)['\"]"` em `web/src`, `web/tests`, `web/scripts` e `supabase`, mais `grep` do nome do arquivo em `docs/` e `.github/`. Nada some sem esse registro.
- **Contenção clínica (invariante 5):** as três páginas contidas seguem com `ClinicalReviewNotice`, `noindex` e fora do sitemap; **diff vazio** em `lib/*-calculator.ts`, `lib/tfg-calculator.ts`, `lib/aki-grading.ts` e nas fixtures `tests/unit/support/characterization/*.cases.ts` (as fixtures não mudam mesmo que um caso perca seu único consumidor; enxugá-las é decisão clínica do dono).
- **Sem migration; nada em produção.** `supabase/migrations*/` e `supabase/tests*/` com diff vazio; `check:migrations` só confirma. Nenhum deploy de Edge Function, nenhum push (exclusivo do @devops, com confirmação do dono). **Sem PII** em fixtures, relatórios e logs.
- **CSP (ITER-003):** nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo; a contagem de `style={{` não pode subir (153 hoje; só desce com remoções).
- **L1/L2:** não modificar `.aiox-core/core/` nem `.aiox-core/constitution.md`; `core-config.yaml` (L3) só nos campos de IDE da Onda 5. `web/AGENTS.md` não é tocado.
- **Next.js 16:** antes de criar pastas privadas (`_home`) ou mexer em `layout.tsx`/imports dinâmicos, ler o guia em `web/node_modules/next/dist/docs/` (`web/AGENTS.md`; pastas privadas em `01-app/01-getting-started/02-project-structure.md`).
- **Edge Function (ajuste do @po):** `supabase/functions/` com **diff vazio** nesta story (o corte vai para a `ITER-006.2`). Regras que a `ITER-006.2` herda: só cortes dentro de `supabase/functions/parse-laudo/` com imports relativos `./x.ts`; sem dependência nova (`deno.json` e `deno.lock` intactos); ordem de chamadas e mensagens de log idênticas.
- **Autoridade:** `git push`, tag remota, `gh pr` e MCP só com o @devops. Esta story não faz commit nem push.
- **Plano é estimativa:** metas Frontend 78→85 e Arquitetura 72→80 são reavaliadas ao fim; esta story sozinha (sem a `ITER-006.1`) entrega a parte de Arquitetura e parte de Frontend.

## Dependências

- **Sprints 0 a 5 (`ITER-000` a `ITER-005`)** no `main` (`ca43fb8`). A `ITER-004` fornece o piso de cobertura e o harness (que a Onda 2 pode aposentar); a `ITER-005` fornece `Field`, tokens de contraste, axe e a decisão D3 que adiou as contidas para esta sprint.
- **`ITER-005.1`** (não redigida): a `ITER-006.1` depende dela (AC12 da tabela do lab, `Toast`); esta story **não**.
- **CI remoto** (job "Edge Runtime Contract") continua verde sem mudança em `supabase/functions/` (o corte do `parse-laudo` é da `ITER-006.2`).

## Critérios de aceitação

Cada AC indica o item do plano (Sprint 6, 1 a 7), o comando da sprint ou o achado da auditoria que o origina. Os marcados **[Dono]** são verificações humanas e **não** bloqueiam o Done.

### Linha de base e cortes (comando da sprint: "@architect define os cortes dos arquivos grandes")

1. **Cortes e linha de base publicados antes de qualquer remoção.** Dado `ca43fb8`, quando o @architect (com o @qa para as medições) conclui a Onda 0, então existe `docs/architecture/cortes-iter-006.md` com: (a) para `page.tsx` e `route.ts` do export (e, como rascunho para a `ITER-006.2`, `parse-laudo/index.ts`): módulos propostos, o que cada um exporta/importa, o tamanho-alvo e **a lista de asserções textuais dos guardrails do Contexto (Item 3) com a decisão "fica no arquivo X" ou "guardrail passa a ler o conjunto Y"**, sem enfraquecer nenhuma, separando asserções positivas (`match`) e negativas (`doesNotMatch`); (b) a **linha de base medida, com o comando literal ao lado de cada número**: `npm run build` OK; **por rota pré-renderizada** (`/`, `/ferramentas`, `/ferramentas/planilha-laboratorial`, `/ferramentas/controle-de-peso`), número de chunks JS referenciados pelo HTML de `web/.next/server/app/`, soma em bytes e quantos contêm os marcadores `jsPDF` e `reducedMotion:"user"` (método das "Correções e medições do @po", item 1; correção do @po: o Next 16 não imprime `First Load JS`); `/auth/login` por Playwright ou "não medida"; `du -sk .next/static/chunks`; `wc -l` dos três arquivos; contagens de hex/`style={{`/`!important`; `.git` e `web/public` em bytes; `git ls-files | wc -l` por pasta de agente; contagem de linhas com `console.` em `parse-laudo/*.ts`; (c) o HTML estático de `/` gerado pelo build (`.next/server/app/index.html`) guardado fora do repositório para a comparação do AC10; (d) a auditoria de padrões do design system (squad Brad Frost) como insumo da `ITER-006.1` (inventário de variantes de botão, cartão, badge, campo, tabela; mapa hex → token), **sem alterar código**. Origem: comando da sprint; plano item 3.

### Item 1 — Componentes mortos e calculadoras contidas

2. **Componentes de UI sem consumidor removidos.** Dado o grep de "sem importador" repetido pelo @dev (AC5), quando se removem `marketing/animated-hero-demo.tsx`, `ui/animated-hero.tsx`, `ui/button.tsx`, `ui/PremiumBackground.tsx` e `lib/utils.ts`, então nenhum arquivo de `src`, `tests`, `scripts` ou `docs` os referencia (a menção histórica em stories/relatórios é aceita), e `lint`, `typecheck`, `test`, `build` seguem verdes. Origem: plano item 1.
3. **Dependências órfãs (D5).** Dado o AC2, quando `grep` confirma zero uso de `@radix-ui/react-slot`, `class-variance-authority`, `clsx` e `tailwind-merge` em `src`, `tests` e `scripts`, então saem de `web/package.json` e `web/package-lock.json` num commit só delas, e `verify-supply-chain.mjs` e `npm run check:audit` passam. Origem: consequência do item 1 (supply chain menor).
4. **Calculadoras contidas fora do caminho de execução (D1; padrão: tag + remoção do HEAD).** Dado D1 = B, quando a Onda 2 termina, então: (a) existe a tag local `archive/calculadoras-contidas-<sha>` apontando para `ca43fb8` (o push da tag é do @devops); (b) `DietaRenalCalculator.tsx`, `FluidoterapiaCalculator.tsx` e `ReposicaoEletroliticaCalculator.tsx` não existem no HEAD; (c) as três páginas ficam **sem diff**; (d) o motor (`lib/*-calculator.ts`), as fixtures e os testes "depois, função pura" de `caracterizacao-{dieta,fluidoterapia,eletrolitos}.test.ts` passam **sem alterar nenhum valor esperado**; (e) os testes do caminho componente (os "componente → função pura" de fluidoterapia e eletrólitos e o "componente: round1/round0", `caracterizacao-fluidoterapia.test.ts:86`) e o harness (`support/characterization/{harness.ts,tsx-harness-hooks.mjs,stubs/}`) saem **no mesmo commit** que os componentes, com a lista dos testes retirados no Dev Agent Record; **`component-adapters.ts` fica**, com `capturar` (usado pelos testes "depois", `caracterizacao-dieta.test.ts:24` e `caracterizacao-fluidoterapia.test.ts:12`), perdendo só os adaptadores de setter e o `import type` de `harness.ts` (correção do @po); (f) os guardrails `referencias-clinicas.test.ts`, `field-e-graficos.test.ts` e `iris-e-funil.test.ts` são ajustados **sem perder** a asserção de que as três páginas têm `ClinicalReviewNotice` e `noindex` e não citam o nome do componente, nem a varredura de alcance a partir de páginas indexáveis (que segue exigindo `existsSync` dos dois motores extraídos e `entries.length >= 10`); **ganham** uma asserção de que os três arquivos de componente não existem (reintroduzir exige decisão); as exceções nominais (`CONTAINED_WITH_LOCAL_FIELD`, `ARTIFICIAL_DELAY_EXCEPTIONS`) ficam **vazias**, não apontando para arquivo inexistente, e o autoteste da regex de atraso (`iris-e-funil.test.ts:56`, que hoje se apoia na Dieta) passa a se apoiar só nas amostras sintéticas já existentes, que precisam continuar casando; (g) **`tests/coverage-floor.json` sem diff** e o piso por arquivo dos três motores (95/90/100) continua atendido: o @dev registra a cobertura por arquivo dos três motores **antes e depois** (os testes do caminho componente também exercitam os motores); se cair abaixo do piso, a correção é teste novo **direto no motor** (em arquivo de teste novo; fixtures intactas), **nunca** rebaixar o piso. **Se D1 = A (flag):** AC4 é substituído por: flag lida **só no servidor** (nunca `NEXT_PUBLIC_*`), padrão **desligada**, importação dinâmica na página, teste de falha fechada (flag ausente/inválida = tela atual) e guardrail de alcance reescrito sem afrouxar o `noindex`. Origem: plano item 1; invariante 5.
5. **Prova antes de remover.** Dado qualquer remoção desta story (AC2, AC3, AC4, AC13, AC15), quando executada, então o Dev Agent Record traz, por arquivo ou diretório, **as duas provas** com saída "0 consumidores" **antes** do `git rm`: (i) `graphify affected "<arquivo ou símbolo>"` sobre o grafo atualizado (`graphify update .` antes), e (ii) grep pelo **nome-base sem extensão** (que pega caminho em string, `loadTsxModule`, `readFileSync` e import com ou sem `.ts`) em `web/src`, `web/tests`, `web/scripts`, `supabase/`, `.github/`, `package.json` raiz e de `web/`, e em `docs/` excluindo `docs/stories/`, `docs/_archive/` e `docs/relatorios/` (menção histórica aceita). **`graphify` sozinho não basta** (correção do @po: ele responde "No affected nodes" para `FluidoterapiaCalculator()`, que os testes carregam por caminho em string); se as duas provas divergirem, vale o grep e a divergência é registrada. Para pastas inteiras (AC13, AC15) a prova é o grep pelo nome da pasta. O @qa reexecuta uma amostra de ao menos um arquivo por onda. Origem: comando da sprint ("graphify affected antes de cada remoção").

### Item 2 — `jspdf`, `MotionConfig`, logo

6. **`jspdf` só no clique.** Dado `FreeEvolutionTable`, quando o usuário aciona "exportar PDF", então `jspdf` e `jspdf-autotable` são carregados por `await import(...)` (em `pdf-export.ts` ou no ponto de chamada) e **nenhum arquivo de `src` tem `import ... from 'jspdf'` ou `'jspdf-autotable'` estático** (guardrail); o PDF gerado tem o mesmo conteúdo (`pdf-table.ts` e `lab-free-integrity.test.ts` inalterados); a falha de carga cai no `catch` existente (`FreeEvolutionTable.tsx:64`); pela medição do AC1b (correção do @po: não há `First Load JS` no Next 16), o HTML pré-renderizado de `/ferramentas/planilha-laboratorial` passa a referenciar **0 chunks com o marcador `jsPDF`** (linha de base: 2) e a soma de bytes dos chunks iniciais fica **menor** que a linha de base (o número é registrado, não prometido); o guardrail contra import estático varre `src` inteiro e prova que a regex casa com uma amostra sintética de import estático (não pode passar por regex quebrada); **teste novo (E2E, grupo `public` em `tests/e2e-groups.json`) cria paciente e exame pela interface, com dados fictícios sem PII, e espera o evento `download`** do PDF, verde **antes** da mudança e depois dela, porque hoje não há prova do fluxo. Origem: plano item 2; auditoria P2 ("jspdf com import estático").
7. **`MotionConfig` local (D6).** Dado `framer-motion`, quando o provedor raiz é retirado de `layout.tsx`, então `MotionConfig reducedMotion="user"` passa a existir **dentro dos dois consumidores vivos** (`ProductDemo.tsx` e `Toast.tsx`), `MotionPreferencesProvider.tsx` é removido, `layout.tsx` não importa `framer-motion` direta nem indiretamente, e, pela medição do AC1b (correção do @po), o HTML pré-renderizado de `/ferramentas`, `/ferramentas/planilha-laboratorial` e `/ferramentas/controle-de-peso` referencia **0 chunks com o marcador `reducedMotion:"user"`** (linha de base: 1 em cada, chunk de 22.254 B) e `/` continua referenciando ao menos 1 (o `ProductDemo` segue animado com a preferência do usuário); `/auth/login` conferida por Playwright ou registrada como não medida; `motion-runtime.spec.ts` segue verde; o guardrail `ui-e-textos.test.ts:101` passa a exigir `<MotionConfig reducedMotion="user">` nos dois consumidores e **ganha** a asserção de que todo arquivo de `src` que importa `framer-motion` contém `<MotionConfig reducedMotion="user">` (um terceiro consumidor futuro não escapa), sem enfraquecer. A mudança em `Toast.tsx` é só o envoltório; a `ITER-005.1` (que também mexe no `Toast`) parte do estado pós-AC7. Origem: plano item 2 ("MotionConfig local").
8. **Logo conferido, não refeito.** Dado o estado já otimizado (Contexto), quando o item 6 remove os originais, então `VetDoRimLogo`, `Header`, `Footer` e `page.tsx` continuam usando só os 3 WebP (≤ 100.000 B cada) e o guardrail `ui-e-textos.test.ts:120-149` passa **sem edição na Onda 4**; na Onda 6b ele é estendido para ler `page.tsx` **mais** os arquivos da home pelo helper do AC10, com as mesmas regex (correção do @po: hoje ele lê `src/app/page.tsx`, e as seções que saem de lá ficariam fora da verificação); nenhum asset novo entra. Origem: plano item 2 ("logo otimizado"): já entregue, verificado aqui.

### Item 3 — Arquivos grandes

9. **`api/lab/export/route.ts` cortado.** Dado o corte do AC1, quando concluído, então `route.ts` mantém `GET`, autorização, CSRF, rate limit e consulta (e **o texto** `consumeClinicalRateLimit`, `'Retry-After'`, `.eq('status', EVOLUTION_LAUDO_STATUS)`), e tipos, rótulos, `buildCsv` e `buildXlsx` vão para `src/lib/lab/export-*.ts` (com teste de unidade; entram no piso de `src/lib/**`); `route.ts` fica com **≤ 230 linhas**; os testes `api-handlers-lab.test.ts` passam sem alterar valor esperado e há um teste novo que compara a saída de `buildCsv` (byte a byte) e as entradas XML de `buildXlsx` (conteúdo por entrada, não o ZIP inteiro) com valores capturados **antes** do corte; guardrails que liam o texto movido passam a ler o conjunto, e **as asserções negativas** sobre `route.ts` (`sql-e-migrations.test.ts:29`, sem `CANINE_REF|FELINE_REF|getRefForSpecies`) passam a valer para `route.ts` **e** para cada `src/lib/lab/export-*.ts` (senão o código movido escapa da proibição); `observation?.assessment.status` (`route.ts:143-147`) fica em `route.ts` ou a asserção positiva passa a ler o conjunto; `scripts/verify-sprint-3-safety.mjs` continua lendo `route.ts` e encontrando `consumeClinicalRateLimit` e `'Retry-After'`; `tests/coverage-floor.json` sem diff (o escopo `src/app/api/**` 91/78/93 continua atendido com a rota menor; se cair, a correção é teste). Origem: plano item 3.
10. **`app/page.tsx` cortado.** Dado o corte do AC1, quando concluído, então as 10 seções vão para Server Components em `src/components/marketing/home/` (ou pasta privada `_home`, conforme o AC1), dados e JSON-LD para um módulo próprio, `page.tsx` fica com **≤ 150 linhas** (metadata e composição) e **sem `'use client'` novo**; o HTML estático de `/` gerado pelo build é **idêntico** ao capturado no commit imediatamente anterior à Onda 6b (ajuste do @po: as Ondas 1 e 3 mudam o payload do layout, então a base do AC1c serve só de referência) (diff após normalizar hashes de chunk e id de build; qualquer diferença é explicada ou corrigida); os guardrails de `ui-e-textos.test.ts:106,126` e `iter005-contraste-{dourado,texto}.test.ts` (`:89-100` e `:146`) passam a ler `page.tsx` **mais** os arquivos da home por um helper único, com as mesmas expressões regulares; o helper falha se o conjunto lido tiver menos arquivos que o esperado ou se as asserções positivas (`Compromissos públicos verificáveis`, a extração de `accentColor`/`accentBg` e `className="artigo-cta `) não casarem em nenhum arquivo (sem isso, as negativas ficam verdes e cegas); `style={{`/hex **não aumentam** (só se movem). Origem: plano item 3.
11. **→ ITER-006.2 (corte do @po, D8).** Texto preservado para a story seguinte, com dois acréscimos obrigatórios: a varredura de `console.` por pasta exige **contagem mínima** (hoje 17 linhas em `index.ts`; `.every` em lista vazia é verdadeiro) e a lista de leitores inclui `rotas-e-autorizacao.test.ts:839-863` (ordem e linha exata do `console.warn` de `distributed_rate_limit_unavailable`). **`parse-laudo/index.ts` cortado sem deploy.** Dado o corte do AC1, quando concluído, então `index.ts` mantém `Deno.serve`, todos os pontos de chamada com **ordem** testada (lista do Contexto, Item 3), `isExtractionRateLimited`/`rateLimited` e as RPCs `claim_laudo_ia`/`finalize_laudo_ia`/`refund_laudo_ia`; schemas e prompts, `callGemini`/`callOpenAI`/`toGeminiSchema`, respostas HTTP e `buildProvenance`/hash vão para arquivos irmãos importados por `./x.ts`; `index.ts` fica com **≤ 520 linhas**; `npm run check:edge` passa; `deno.json` e `deno.lock` sem diff; **toda linha com `console.` em qualquer arquivo da pasta** tem `event=[a-z_]+` (a verificação de `scripts-workflows-e2e.test.ts` e de `verify-sprint-3-safety.mjs` passa a varrer a pasta toda); asserções que liam texto movido (`provenance_size_limit`, `pdf_sha256: input.pdfSha256`) passam a ler o conjunto; testes de `contracts.ts` inalterados. **Limite declarado:** sem Deno aqui, a tipagem e o empacotamento só são provados pelo job "Edge Runtime Contract" depois do push (ou por docker, se disponível ao @qa). **Nada é implantado**; a versão publicada (v11) segue como está. Origem: plano item 3; invariante 6.
12. **Guardrails não enfraquecidos.** Dado AC4, AC7, AC9, AC10 e AC14 (a parte do AC11 vai para a `ITER-006.2`), quando comparados antes/depois, então o @qa confere por diff que **cada asserção textual existente continua sendo exercida** (mesma regex, sobre o arquivo onde o texto passou a viver), que **cada asserção negativa** (`doesNotMatch`, `.every`, listas de exceção) cobre o conjunto para onde o código foi e **não** roda sobre conjunto vazio, e que o número de testes de guardrail não cai (só sobe ou fica igual, salvo os testes do caminho componente listados no AC4e); registra a tabela "asserção → arquivo antes → arquivo depois" no QA Results e faz ao menos **uma mutação por guardrail reapontado** (reintroduzir o texto proibido no arquivo novo e ver o teste falhar). Origem: restrição do plano ("refatora sem mudar comportamento"); lição da `ITER-005` (teste verde e cego).

### Item 6 — Logos e scripts de design

13. **Originais fora do HEAD (D4).** Dado que o dono confirma ter cópia fora do repositório **[Dono]**, quando a Onda 4b termina, então os 11 arquivos do Contexto (46.908.506 B) não estão no HEAD, `git ls-files web/public/logo` lista só os 3 WebP, `web/public` fica com **13 arquivos rastreados e 651.633 B** (soma de `stat -c %s` sobre `git ls-files -z web/public`; correção do @po: número exato no lugar de "≈ 0,6 MB"), um guardrail novo exige que `public/logo/` só tenha `.webp` de até 100.000 B (os originais não voltam por engano), e `build`, guardrail de logo (AC8) e `check:predeploy` seguem verdes. **O `.git` não encolhe** (45 MB): registrado em STATUS como limitação; reescrita de histórico **fora de escopo**. Origem: plano item 6.
14. **Scripts de design movidos e documentados.** Dado os 8 scripts do Contexto, quando movidos para **`web/scripts/design/`** (ajuste do @po: `design/scripts/` na raiz ficaria fora do `eslint src/ scripts/ tests/`, e o lint "verde" seria cego para eles; a raiz só é aceita se o @architect estender o lint a ela no mesmo commit), então há `README.md` na pasta nova dizendo que os insumos (PNG/SVG originais) não estão no repositório, que `vectorize*.mjs` precisam de `potrace` (não declarado) e que `sharp` é usada pelos scripts; o guardrail `scripts-workflows-e2e.test.ts:337-355` aponta para o novo caminho (mesmas proibições: `C:/Users/`, `.catch(console.error)`, "Kept existing favicon.ico unchanged", sem `unlink(`/`rm(` em `generate-assets-from-symbol.mjs`) e falha se algum dos 6 arquivos lidos não existir; `npm run lint` continua verde **e** uma mutação (erro de lint injetado num script movido, depois revertido) faz o `npm run lint` falhar, provando que o caminho novo é analisado; `sharp` **permanece** em `dependencies` (D5: decisão de removê-la é do @architect com o `next/image`). Origem: plano item 6 ("mover scripts de design").

### Item 7 — Framework de agentes

15. **Pegada reduzida à IDE-alvo (D3).** Dado o aval do dono para D3 **[Dono]**, quando a Onda 5 termina, então `.agent/`, `.antigravity/`, `.codex/`, `.cursor/` e `.kimi/` (112 arquivos, 965.904 B) não estão no HEAD; `core-config.yaml` tem `ide.selected: [claude-code]`, `ide.configs` só com `claude-code: true` e `ideSync.targets.{codex,cursor,antigravity,kimi}.enabled: false` (um `ide-sync` posterior não os recria; a linha `kimi.fallbackSources` deixa de apontar para `.codex/agents`); `.gitignore` ganha as cinco pastas; `.graphifyignore` e `.gitignore:45` são limpos; o guardrail `scripts-workflows-e2e.test.ts:550-575` passa a listar só os wrappers de `.claude/skills/AIOX/agents/{pm,po,sm}/SKILL.md` **mantendo** a asserção da matriz de autoridade; `.aiox-core/core/` e `constitution.md` com diff vazio; `.aiox-core` (exceto os campos de IDE do `core-config.yaml`), `.claude`, `.github/agents`, `AGENTS.md` raiz e `web/AGENTS.md` **sem diff**; a contagem antes/depois de arquivos e bytes vai para o STATUS. Origem: plano item 7; auditoria P2 (Governança).

### Itens 4 e 5 — **→ ITER-006.1** (texto preservado para a story seguinte)

16. **→ ITER-006.1.** **Variáveis semânticas sem hex, `style` e `!important`.** Dado a linha de base do AC1, quando concluído, então os valores de cor vivem só em tokens de `globals.css` (`@theme`, `:root`, `.dark`), os componentes usam utilitários/classes dos tokens (inclusive o `bg-[#0F2244]` ×48 e o cabeçalho `#1A2E5A→#152245` das duas tabelas), `style={{` desce de 153 para o que for dinâmico de verdade (valores calculados), `!important` fora do bloco `prefers-reduced-motion` desce a 0, e as tabelas de fundos dos `iter005-contraste-*.test.ts` são **atualizadas junto** (um teste que lista `dark:bg-[#…]` à mão não pode ficar para trás). Origem: plano item 4.
17. **→ ITER-006.1.** **Tema escuro nativo.** Os blocos `.dark .card-clinical …`, `.sobre-light-content`, `.artigos-content`, `.artigo-card`, `.cta-light-content`, `.bg-theme-*` deixam de existir: o tema vem das variáveis por tema; a home no escuro é visualmente igual à de hoje (revisão do @ux) e o **axe segue com 0 violações** nos mesmos cenários e temas da `ITER-005`. Origem: plano item 4.
18. **→ ITER-006.1.** **Paleta × manual (D2).** Registro da tabela "token → valor do código → valor do manual" e, só se o dono decidir (D2), a troca de valores; nenhuma troca pode regredir o axe nem os `iter005-contraste-*`; dourado como texto no claro segue `text-gold-700`. Origem: plano item 4 ("alinhar a paleta ao manual").
19. **→ ITER-006.1.** **Tabela evolutiva base.** Componente/estrutura compartilhada entre `LabEvolutionTable` e `FreeEvolutionTable` (cabeçalho, contêiner com `role="region"` e `tabIndex`, `scope`, grupo de categoria, legenda), com os dados e ações de cada uma por *props*/*slots*; preserva os trechos exigidos pelos guardrails do Contexto (Item 5); depende da `ITER-005.1` (AC12 da tabela do lab). Origem: plano item 5.

### Invariantes, gates e fechamento

20. **Invariantes e segurança.** Nenhuma migration; `supabase/migrations*`/`tests*` e `.staged` com diff vazio; `supabase/functions/` com diff vazio (o `parse-laudo` é da `ITER-006.2`); nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo (contagem antes/depois em `web/src` com `grep -rn "style={{"`: hoje 153 em 18 arquivos; depois **≤ 145** com D1 = B, porque saem os 6 de `PremiumBackground` e os 2 das contidas, ou **≤ 147** com D1 = A; correção do @po); `ClinicalReviewNotice`, `noindex` e a ausência das três contidas no sitemap intactos; diff vazio em `lib/*-calculator.ts`, `lib/tfg-calculator.ts`, `lib/aki-grading.ts` e `*.cases.ts`; nenhum texto de resultado clínico alterado; nenhum deploy; nenhuma PII. Origem: `.claude/CLAUDE.md`, invariantes 1 a 7.
21. **Gates verdes, STATUS e graphify.** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso: nenhum escopo cai abaixo de `tests/coverage-floor.json`, e **`tests/coverage-floor.json` fica sem diff** nesta story: piso não é rebaixado para acomodar remoção; qualquer mudança nele exige entrada nova em `historico` com justificativa do @qa e reabre a validação do @po), `npm run build`, `npm run check:predeploy`, `npm run check:edge` e `npm run check:migrations` verdes em `web/`; `docs/STATUS.md` atualizado (`main` corrigido de `a67c640` para o real, Sprint 6 e contagens do AC15, limitação do `.git`, tag das calculadoras, `ITER-006.1` e `ITER-006.2` pendentes) e `docs/README.md` indexa a story e `docs/architecture/cortes-iter-006.md`; `graphify update .` ao fim (se a ferramenta não estiver instalada, registrar). O CI remoto fica verde **depois** do push do @devops. Origem: gate de saída de `.claude/CLAUDE.md`.
22. **QA gate.** `@qa *qa-gate` reexecuta os gates, confere com evidência AC1 a AC10, AC12 a AC15 e AC20 a AC21 (os marcados **→ ITER-006.1** e **→ ITER-006.2** ficam fora; os condicionados a D1, D3 e D4 só contam se a decisão do dono veio, ver Definição de pronto), faz a revisão manual no lugar do CodeRabbit (equivalência de comportamento, guardrails não enfraquecidos, contenção clínica, nada inline novo) e registra o veredito e as limitações (bundle medido por chunks do build local, não em produção; `/auth/login` dinâmica). Origem: comando da sprint.

## Decisões

| # | Decisão | Quem decide | Padrão proposto (conservador e reversível) | Onde registrar | Bloqueia |
|---|---|---|---|---|---|
| **D1** | Três calculadoras contidas: **(A)** atrás de feature flag ou **(B)** fora do HEAD (tag/branch) | **Dono** | **B: tag `archive/calculadoras-contidas-<sha>` + remoção do HEAD.** Motivo: contenção máxima (sem configuração que as ligue), 1.443 linhas a menos para a `ITER-006.1`, reversível por `git checkout <tag>`; a flag mantém o código vivo e abre superfície no invariante 5. A reativação da Sprint 8 precisa reaplicar `Field` e tokens de qualquer forma | Esta tabela e Dev Agent Record | Só a Onda 2 (as demais andam) |
| **D2** | Paleta: alinhar os valores do código ao manual de marca (`#BFA27E`, `#F4F3EE`, `#0D1B2A`, `#2E4A45`, `#333333`) ou manter | **Dono** | **Manter os valores do código** (sem mudança visível), publicar a tabela token×manual e, no máximo, descrever a paleta digital no manual. Alinhar muda a identidade e pode regredir contraste (dourado do manual é mais claro). **Afeta só a `ITER-006.1`** | `ITER-006.1` | Nada nesta story |
| **D3** | Remover as pastas de outras IDEs (`.agent`, `.antigravity`, `.codex`, `.cursor`, `.kimi`) | **Dono** | **Remover as cinco** (112 arquivos; regeneráveis pelo `ide-sync` a partir de `.aiox-core/development/agents` e presentes no histórico), **desligar os alvos no `core-config.yaml`**, manter `.aiox-core`, `.claude`, `.github/agents`, `AGENTS.md` raiz e `web/AGENTS.md`. `.github/agents` (Copilot) e o `AGENTS.md` da raiz (Codex) ficam para o dono decidir depois; `.aiox-core` não é reduzido (gates de supply chain leem seus `package*.json`) | Esta tabela e Dev Agent Record | Só a Onda 5 (gate: confirmação do dono registrada) |
| **D4** | Remover do HEAD os logos originais | **Dono** | **Originais: saem do HEAD** depois que o dono confirmar cópia fora do repositório (Drive ou disco). *(Ajuste do @po: o destino dos scripts de design é técnico, não do dono: `web/scripts/design/` com README, coberto pelo lint e pelo guardrail; AC14, Onda 4a, não espera D4.)* Reescrever histórico (`filter-repo`) fica **fora de escopo**: o `.git` continua com 45 MB | Esta tabela e STATUS | Só a Onda 4b (confirmação da cópia) |
| D5 | Remover `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge` após o AC2; manter `sharp` | @architect (com @dev) | **Remover as 4** num commit próprio, passando `verify-supply-chain` e `check:audit`; **manter `sharp`** (usada pelos scripts e pelo `next/image` auto-hospedado, a confirmar) | Dev Agent Record | AC3 |
| D6 | Onde fica o `MotionConfig` local | @architect | Dentro de cada um dos dois consumidores vivos (`ProductDemo`, `Toast`), com `reducedMotion="user"`; provedor raiz removido | `cortes-iter-006.md` | AC7 |
| D7 | `!important` do bloco `prefers-reduced-motion` (`globals.css:820-823`) | @architect/@ux | **Manter** (padrão recomendado para reduzir movimento); a meta de `!important` da `ITER-006.1` é "0 fora desse bloco" | `ITER-006.1` | Nada nesta story |
| D8 | O corte de escopo | @po | **Decidido (2026-12-03):** itens 4 e 5 → `ITER-006.1` (como o @sm propôs); corte do `parse-laudo` (AC11 e a parte dele no AC12) → `ITER-006.2` **já**, não "se estourar" (sem Deno nem daemon Docker aqui, a prova viria só depois do push). Reversível sem reescrever ACs | Status, topo da story e Change Log | — |

### Respostas do dono (2026-12-03, perguntadas nesta sessão)

- **D1 (calculadoras contidas):** resposta textual do dono: "Cara eu quero concluir todas as ferramentas e não excluir elas me orienta como fazer isso e vamos homologar logo e manter as calculadoras ativas". **Efeito nesta story:** nem (A) flag nem (B) tag: os 3 componentes, o harness de caracterização e os testes ficam **intactos**. A **Onda 2 está cancelada** e o **AC4 não se aplica**; o AC5 continua valendo para as demais remoções. As calculadoras **continuam contidas** por `ClinicalReviewNotice` + `noindex` (invariante 5) até a homologação clínica formal (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md`: decisões P1 a P5, SKUs/ECC da dieta, 9 artefatos por motor e termo assinado). A reativação é trabalho de outra story (homologação), não desta.
- **D3 (pastas de outras IDEs):** "Remover (Recomendado)". Onda 5 liberada.
- **D4 (logos originais):** "Tenho cópia, remover". Onda 4b liberada.

## Definição de pronto

- **AC1 a AC10, AC12 a AC15, AC20 a AC22 atendidos e evidenciados** (saídas dos gates, as duas provas de "sem consumidores", medição de chunks por rota antes/depois, diff do HTML da home, tabela "asserção → arquivo" do AC12 com as mutações) no Dev Agent Record; AC11 e AC16 a AC19 não contam aqui.
- **Gate de saída:** `lint`, `typecheck` e `test` verdes (com piso), mais `build`, `check:predeploy`, `check:edge` e `check:migrations`.
- **Decisões do dono (ajuste do @po):** D1, D3 e D4 só valem com **resposta explícita do dono registrada** (data e texto) antes da onda correspondente; **não** se aplica "padrão sem resposta" a remoção de código clínico (D1), de pastas de IDE (D3) ou de arquivos sem cópia confirmada (D4). Se, ao fim das ondas liberadas, alguma dessas respostas não tiver vindo, o AC correspondente (AC4, AC15, AC13) **sai para uma story de continuação** pelo @po (como as `ITER-006.1/.2`), com registro no Change Log, e a story fecha sem ele; não fica parada esperando. D2 só afeta a `ITER-006.1`. D5 a D7 no Dev Agent Record; D8 decidida pelo @po.
- Contenção clínica e diff vazio dos motores e fixtures conferidos; nenhum deploy; nenhum push feito pelo executor.
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`. O CI remoto verde só depois do push do @devops (o "Edge Runtime Contract" deve seguir verde sem mudança em `supabase/functions/`).

## Fora de escopo

- **`ITER-006.1`:** variáveis semânticas, eliminação de hex/`style`/`!important`, tema escuro nativo, paleta × manual de marca (D2) e tabela evolutiva compartilhada (AC16 a AC19).
- **`ITER-006.2`** (corte do @po): corte de `supabase/functions/parse-laudo/index.ts` (AC11 e a parte dele no AC12); `supabase/functions/` fica **com diff vazio** nesta story.
- **`ITER-005.1`:** tabela do `/lab` com `scope`/foco, toast de erro persistente, `lab/error.tsx`, diálogo no lugar de `window.confirm`, `Field` nos formulários do lab.
- **Reescrever o histórico do git** para reduzir o `.git` (fora de escopo; decisão futura do dono com o @devops).
- **Deploy** da Edge Function, de migrations ou de qualquer coisa em produção; homologação e reativação das calculadoras (Sprint 8); mudar valor, limite, tabela ou texto clínico.
- Reduzir `.aiox-core`, `.claude`, `.github/agents` ou o `AGENTS.md` da raiz (D3 só trata as cinco pastas de outras IDEs); modificar `.aiox-core/core/` e `constitution.md` (L1).
- Corrigir CLIN-009 (vírgula decimal fora da IRIS), REL-005 e demais follow-ups da `ITER-005`.
- Trocar `jspdf` por outra biblioteca; remover `sharp`; novas dependências.

## CodeRabbit Integration

> **CodeRabbit Integration**: não disponível neste ambiente (a CLI só roda em WSL; `core-config.yaml` a habilita, modo WSL, mas não há WSL). **Revisão por @qa**, manual, em QA Results, com foco em: equivalência de comportamento (HTML da home, saídas CSV/XLSX, ordem das chamadas da Edge Function), guardrails não enfraquecidos (AC12), contenção clínica, nada inline novo, `package.json` e supply chain, e o que foi removido sem prova de "sem consumidores".

**Story Type Analysis**
- **Primary Type**: Architecture / Refactoring (remoção de código morto, cortes de módulo, redução de bundle e de repositório).
- **Secondary Type(s)**: Frontend (bundle, `MotionConfig`), Security (Edge Function e rota de export com guardrails textuais; supply chain), Infra (framework de agentes, `core-config.yaml`).
- **Complexity**: Alta (L; ver Complexidade).

**Specialized Agents**
- Primário: @architect (cortes), @dev (execução), @qa (linha de base, equivalência e gate).
- Consulta: @po (D8, validação), @ux-design-expert e squad design-system (auditoria do AC1d, insumo da `ITER-006.1`), @devops (push e tag remota), dono (D1 a D4).

**Quality Gates (cada ponto é manual, sem CodeRabbit)**
- [ ] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada onda; grep de "sem consumidores" registrado; conferência dos diffs que devem ser vazios.
- [ ] Pre-PR (@devops): `check:edge`, medição de chunks por rota, supply chain, tag das calculadoras, ausência de PII.
- [ ] Pre-Deployment: não se aplica (sem migration, sem deploy).

**Self-Healing Configuration**: não aplicável; o ciclo equivalente é o QA Loop do @qa (máx. 5 iterações).

**Focus Areas**: remoção só com prova; guardrail que muda de arquivo sem mudar de força; ordem das chamadas da Edge Function; HTML da home idêntico; contenção clínica.

## Tasks / Subtasks

Ondas independentes, cada uma em commits pequenos e reversíveis. Uma onda só começa quando o critério de saída da anterior está registrado no Dev Agent Record, **exceto** as marcadas "independente", que podem andar em paralelo depois da Onda 0.

**Liberação (@po, 2026-12-03):** **liberadas já**, nesta ordem: Onda 0 → Ondas 1, 3 e 4a (independentes entre si) → Onda 6a → Onda 6b → Onda 7. **Condicionadas à resposta explícita do dono, registrada no Dev Agent Record antes do primeiro `git rm` da onda:** Onda 2 (D1), Onda 4b (D4), Onda 5 (D3); entram a qualquer momento depois da Onda 0, sem bloquear as liberadas. Sem resposta até o fim da Onda 6b, ver Definição de pronto (o AC sai para uma story de continuação). A Onda 6c saiu para a `ITER-006.2`.

### Onda 0 — Cortes e linha de base (@architect + @qa; com o squad design-system para 0c)
**Saída:** `docs/architecture/cortes-iter-006.md` (AC1).
- [x] 0a. Rodar `npm run build` e medir chunks por rota pré-renderizada com marcadores (AC1b; o Next 16 não imprime `First Load JS`); `wc -l`, contagens, `.git`, `web/public`, `console.` do `parse-laudo` (AC1b); guardar o HTML de `/` (AC1c)
- [x] 0a. `graphify update .` (o grafo já existe em `graphify-out/`) e listar o raio de impacto dos arquivos a remover, **mais** o grep pelo nome-base (AC5)
- [x] 0b. Propor os cortes de `page.tsx` e `route.ts` (e o rascunho do `parse-laudo/index.ts` para a `ITER-006.2`) e a tabela de asserções positivas e negativas dos guardrails (AC1a)
- [x] 0c. Auditoria de padrões do design system como insumo da `ITER-006.1` (AC1d), sem código

### Onda 1 — Código morto e dependências (@dev; independente)
**Saída:** AC2, AC3, AC5.
- [x] Repetir o grep de "sem importador" e registrar; `git rm` dos 5 arquivos (AC2)
- [x] Commit à parte: remover as 4 dependências, atualizar o lock, rodar `verify-supply-chain` e `check:audit` (AC3)
- [x] `lint`, `typecheck`, `test`, `build`

### Onda 2 — Calculadoras contidas — **CANCELADA por D1 (dono, 2026-12-03): as calculadoras ficam e seguem para homologação; não executar nenhum item abaixo**
**Saída:** AC4, AC5.
- [ ] Criar a tag local `archive/calculadoras-contidas-<sha>`; registrar o hash
- [ ] Registrar a resposta do dono (D1) e a cobertura por arquivo dos 3 motores **antes**
- [ ] Remover os 3 componentes, os testes do caminho componente, `harness.ts`, `tsx-harness-hooks.mjs` e `stubs/`; enxugar `component-adapters.ts` mantendo `capturar` (AC4e); ajustar os 3 guardrails sem enfraquecer, com exceções nominais vazias; adicionar a asserção de inexistência
- [ ] Conferir diff vazio de `lib/*-calculator.ts`, de `*.cases.ts`, das 3 páginas e de `tests/coverage-floor.json`; `caracterizacao-*` (parte "depois") verdes; cobertura por arquivo dos motores **depois** ≥ 95/90/100 (senão, teste novo no motor)
- [ ] Se D1 = A: implementar a variante do AC4 (flag servidor, padrão desligada, falha fechada)

### Onda 3 — `jspdf` e `MotionConfig` (@dev; independente)
**Saída:** AC6, AC7, AC8.
- [x] 3a. E2E público de download do PDF **primeiro** (verde no estado atual, dados fictícios, grupo `public`), depois import dinâmico e guardrail contra import estático (AC6)
- [x] 3b. `MotionConfig` local em `ProductDemo` e `Toast`; remover o provedor raiz e ajustar o guardrail (inclusive "todo importador de `framer-motion` tem `MotionConfig`"); conferir chunks com o marcador (AC7)
- [x] 3c. Conferir o guardrail de logo (AC8); medição de chunks depois, comparada com a linha de base

### Onda 4a — Scripts de design (@dev; independente; liberada)
**Saída:** AC14, AC5.
- [x] Mover os 8 scripts para `web/scripts/design/` com `README.md`; ajustar o guardrail de scripts (falha se arquivo faltar); mutação de lint no caminho novo; `lint`, `test`

### Onda 4b — Logos originais (@dev; depende da confirmação do dono em D4)
**Saída:** AC13, AC5.
- [x] Registrar a confirmação do dono (cópia fora do repositório) antes do `git rm`
- [x] `git rm` dos 11 originais; guardrail "`public/logo/` só `.webp` ≤ 100.000 B"; `build`, `check:predeploy`; conferir 13 arquivos / 651.633 B em `web/public`
- [x] Registrar em STATUS que o `.git` não encolhe

### Onda 5 — Pegada do framework (@dev; depende da confirmação do dono em D3)
**Saída:** AC15, AC5.
- [x] Registrar a confirmação do dono; `git rm` das 5 pastas; ajustar `core-config.yaml` (só campos de IDE), `.gitignore`, `.graphifyignore` e o guardrail de wrappers (mantendo a asserção da matriz)
- [x] Confirmar diff vazio de `.aiox-core/core/`, `constitution.md`, `.claude`, `.github/agents`, `AGENTS.md` e `web/AGENTS.md`; contagens antes/depois para o STATUS

### Onda 6 — Cortes dos arquivos grandes (@dev; depende da 0; 6a e 6b são independentes entre si)
**Saída:** AC9, AC10, AC12.
- [x] 6a. `api/lab/export/route.ts`: capturar saídas CSV/XLSX antes; mover para `src/lib/lab/export-*.ts` com testes; reapontar guardrails (AC9)
- [x] 6b. `app/page.tsx`: **recapturar o HTML de `/` no commit imediatamente anterior** (as Ondas 1 e 3 mudam o payload do layout); seções e dados em módulos; helper de leitura nos guardrails (inclusive o de logo, AC8); comparar o HTML de `/` (AC10)
- [ ] ~~6c. `parse-laudo/index.ts`~~ → `ITER-006.2` (corte do @po, D8)
- [x] Tabela "asserção → arquivo antes → depois" com uma mutação por guardrail reapontado (AC12)

### Onda 7 — Fechamento (@dev, @devops e @qa)
**Saída:** AC20 a AC22.
- [x] Gates completos (AC21); buscas por inline novo, PII e dependências (AC20) (parte @dev; `check:predeploy` literal fica para o CI/@qa, ver Dev Agent Record)
- [x] Atualizar `docs/STATUS.md` (corrigir `main`) e `docs/README.md`; `graphify update .` (ou registrar que não está instalado)
- [ ] `@qa *qa-gate` (AC22)

### Dono (humano; só D1 a D4 destravam ondas específicas)
- [ ] D1: flag ou tag para as calculadoras (padrão B)
- [ ] D3: remover as cinco pastas de outras IDEs (padrão: sim)
- [ ] D4: confirmar cópia dos logos originais fora do repositório
- [ ] D2: paleta × manual (para a `ITER-006.1`)

## Dev Notes

- **Reaproveite, não recrie:** `tests/unit/support/contrast.ts` (cálculo de contraste), `tests/e2e/a11y-scenarios.ts` (cenários do axe, para o E2E do PDF), `tests/e2e-groups.json` (todo spec novo precisa estar num grupo; `e2e-groups.test.ts` falha senão), `scripts/verify-edge-functions.mjs`.
- **Ordem dentro da Onda 6:** `route.ts` (menor risco, coberto por testes de comportamento) → `page.tsx` (comparável por HTML). O `parse-laudo` é da `ITER-006.2`.
- **`parse-laudo` (insumo da `ITER-006.2`; correção do @po):** `extraOrigins` (`index.ts:34`) e `REQUEST_INTERPRETATION` (`:63`) leem `Deno.env` em tempo de módulo, e `REQUEST_SCHEMA`/`REQUEST_SYSTEM_PROMPT` (`:373-374`) derivam de `:63` (`PROMPT_VERSION`, `:48`, é constante): ao mover, passar por parâmetro ou manter a leitura em `index.ts`, para não mudar o momento da leitura. O `Map` do rate limit (`:42`) é estado de módulo: não duplicar. `function rateLimited(` precisa continuar em `index.ts` (ou o `verify-sprint-3-safety.mjs` é reapontado com a mesma exigência).
- **`page.tsx`:** pastas privadas `_x` não viram rota (conferir o guia do Next 16 antes). Manter `export const metadata` em `page.tsx`. `StaticDocumentTheme` (`:23`) e a CSP classe B: nenhum `headers()`/`cookies()` novo.
- **Calculadoras (D1 = B):** `git tag archive/calculadoras-contidas-<sha7> ca43fb8` é local; o **push da tag** é do @devops. A reativação lê da tag. As páginas continuam dizendo "temporariamente indisponível".
- **Dependências removidas:** conferir `web/package-lock.json` por `npm ls` só depois do `npm uninstall`; não rodar `npm install` genérico (muda versões). `sharp` fica.
- **Logos:** se o dono quiser os originais versionados em algum lugar, a alternativa é Git LFS ou um repositório de design à parte (decisão dele); não implementar nesta story.
- **Medição de bundle (correção do @po):** o `next build` do Next 16 **não** imprime `First Load JS` (guia `version-16.md:1003`). Usar o método das "Correções e medições do @po" (item 1): chunks referenciados pelo HTML pré-renderizado de cada rota, bytes e marcadores (`jsPDF`, `reducedMotion:"user"`), com o script de medição guardado fora de `src` (por exemplo `web/scripts/measure-route-chunks.mjs`, coberto pelo lint) ou o comando registrado literalmente no `cortes-iter-006.md`; o @qa confere que cada marcador **aparece** na linha de base (senão a medição "0 depois" é cega). Registrar também `du -sk .next/static/chunks`; comparar sempre no mesmo Node.
- **`ITER-006.1` (insumo):** a auditoria do AC1d deve listar `bg-[#0F2244]` ×48 como candidato a `bg-card`, os dois cabeçalhos `#1A2E5A→#152245` como candidato a token, e os 26 `!important` fora do reduced-motion por seletor.

## Testing

- **Unidade (`node:test`):** testes novos de `src/lib/lab/export-*.ts` (saída idêntica à capturada), guardrail "sem import estático de `jspdf`", guardrail "sem arquivo dos três componentes contidos", helper de leitura do conjunto (`page.tsx` + home, com contagem mínima de arquivos), guardrail "todo importador de `framer-motion` tem `MotionConfig`", guardrail "`public/logo/` só `.webp`"; suíte de caracterização **sem alterar valor esperado**; piso de cobertura sem queda.
- **E2E (Playwright, grupo `public`):** download do PDF da planilha (novo), `motion-runtime.spec.ts`, `public-smoke`, axe existente (0 violações, 2 temas) como rede de segurança de que nada mudou na tela.
- **Comparação antes/depois (@qa):** chunks por rota pré-renderizada com marcadores (método do AC1b); HTML estático de `/`; saídas CSV/XLSX; contagens de hex/`style`/`!important` (não sobem).
- **Limites declarados:** sem Deno local (a Edge Function cortada só é provada no CI/docker); tamanho de bundle medido no build local, não em produção; nenhuma prova de leitor de tela ou visual (não há mudança visual nesta story).

## Riscos

- **Teste verde e cego ao mover texto.** Os guardrails textuais leem arquivos por caminho; mover código sem reapontá-los os deixa passando sem verificar (ou falhando por motivo errado). Mitigação: AC1a (tabela de asserções), AC12 (conferência do @qa), helper de leitura do conjunto com as mesmas regex.
- **Cortar `parse-laudo` quebra a ordem das chamadas** (falha fechada do rate limit, prazo antes do claim, corte do finalize) sem Deno local para tipar. Mitigação: **saiu para a `ITER-006.2`** (corte do @po, D8); lá, fluxo ordenado fica em `index.ts`, só módulos puros saem, contagem mínima de `console.`, prova de tipagem antes do gate.
- **A Edge Function publicada (v11, 2026-11-05) já difere do repositório**; quem for implantar o código cortado herda também as Sprints 2-3. Fora desta story; runbook e confirmação do dono (invariante 6).
- **`jspdf` dinâmico sem teste de download** (hoje não existe). Mitigação: E2E novo primeiro, verde antes da mudança.
- **Remover o provedor raiz de `MotionConfig`** pode deixar um componente animado fora de `reducedMotion="user"`. Mitigação: só 2 consumidores vivos; `motion-runtime.spec.ts`; guardrail por consumidor.
- **Aposentar o harness** remove a prova "componente = função pura" das contidas. Mitigação: a tag guarda componente e harness; fixtures e testes do motor ficam; a decisão é do dono (D1); alternativa A mantém tudo.
- **Remover pastas de IDE** pode surpreender quem usa Codex/Cursor/Kimi. Mitigação: D3 com aval do dono; regeneráveis pelo `ide-sync`; histórico preservado; alvos desligados no `core-config.yaml` para não recriar.
- **Expectativa errada sobre o `.git`.** Tirar os logos do HEAD não reduz o clone (45 MB). Mitigação: registrado em AC13 e no STATUS; reescrever histórico é fora de escopo.
- **Escopo grande.** Cinco itens, sete ondas. Mitigação: corte já aplicado (itens 4 e 5 → `ITER-006.1`; `parse-laudo` → `ITER-006.2`), ondas independentes e commits pequenos, ondas do dono condicionadas e com saída prevista.
- **Medição de bundle cega** (acréscimo do @po): marcador que não aparece na linha de base faz "0 depois" passar sem medir nada. Mitigação: AC1b registra marcadores **presentes** antes (`jsPDF` 2 chunks na planilha; `reducedMotion:"user"` 1 chunk em cada rota de ferramenta).
- **Conflito com a `ITER-005.1` no `Toast.tsx`** (acréscimo do @po): o AC7 só envolve o conteúdo em `MotionConfig`; a `ITER-005.1` parte do estado pós-AC7.
- **Cobertura dos motores** (acréscimo do @po): os testes do caminho componente também exercitam os motores; removê-los pode baixar a cobertura por arquivo. Mitigação: medição antes/depois (AC4g), teste novo no motor, piso intocado.
- **Piso de cobertura:** arquivo novo em `src/lib`/`src/app/api` sem teste derruba o escopo. Mitigação: cada módulo novo nasce com teste.

## Complexidade

**L** (cerca de 4 a 5 dias de agente, sem contar as respostas do dono): Onda 0 e 6c são as mais caras (cortes com guardrails textuais e Edge Function sem Deno local); Ondas 1, 3, 4 e 5 são curtas e provadas por grep e por gate. A `ITER-006.1` (itens 4 e 5) estima-se em L. *(@po, 2026-12-03: com a 6c na `ITER-006.2`, esta story fica em **M-L**, cerca de 3 a 4 dias; a `ITER-006.2` estima-se em M.)* Valor de negócio: menos código a revisar na homologação clínica (−1.443 linhas contidas, −361 linhas de UI morta, −4 dependências), JavaScript carregado só onde há uso (`jspdf`, `framer-motion`), repositório e contexto de agente menores (−46,9 MB no HEAD, −112 arquivos de outras IDEs), e três arquivos grandes cortados em módulos revisáveis. Metas do plano: Arquitetura 72→80 (parte nesta story), Frontend 78→85 (principalmente na `ITER-006.1`); estimativas reavaliadas ao fim.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-03 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas**

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo, valor, corte e dependências explícitos; divergências do plano tabeladas |
| 2. Guia técnico | PASS | Arquivos e linhas, guardrails textuais por trecho, `check:edge`, harness, piso e CSP apontados |
| 3. Eficácia das referências | PASS | Fatos por `arquivo:linha` ou contagem; resumo no corpo |
| 4. Autocontenção | PASS | Medido × não medido declarado (bundle, Deno); sem prova pendente escondida |
| 5. Testes | PASS | Antes/depois por saída capturada; E2E novo do PDF; guardrails com a mesma força |
| 6. CodeRabbit | N/A | Indisponível; revisão por @qa (padrão `ITER-000` a `ITER-005`) |

**Ressalvas para o @po:** (1) D1 a D4 dependem do dono, com padrão conservador que permite seguir sem bloquear as Ondas 0, 1, 3 e 6; (2) D8: o corte (itens 4 e 5 → `ITER-006.1`) é proposta do @sm; (3) divergências do plano: 4 componentes mortos são uma cadeia com 4 dependências órfãs, logo já otimizado, "diretório com espaço" inexistente, `.git` não encolhe, 68,9% (não 77%) de arquivos de framework; (4) a `ITER-005.1` não existe e bloqueia só a `ITER-006.1`; (5) `docs/STATUS.md` está desatualizado quanto ao `main` (`a67c640` × `ca43fb8`).

## Validação do PO

**Data:** 2026-12-03 · **Validador:** @po (Pax), `*validate-story-draft`, modo autônomo · **Nota: 8,5/10 · Decisão: GO** (com os ajustes abaixo já aplicados) · **Confiança:** alta para as ondas liberadas; média para a Onda 2 (cobertura dos motores sem o caminho componente ainda não medida).

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | |
| 2 | Descrição completa | 1 | Problema, valor e divergências do plano tabeladas |
| 3 | ACs testáveis | 0,5 | AC1b, AC6 e AC7 mediam por "first-load JS da tabela de rotas", que o Next 16 não imprime; AC4e removia `component-adapters.ts`, usado pelos testes "depois"; AC13 com "≈ 0,6 MB"; AC5 aceitava só `graphify`. Todos corrigidos por medição de chunks com marcador, número exato e prova dupla |
| 4 | Escopo IN/OUT | 1 | Corte D8 decidido; `supabase/functions/` com diff vazio |
| 5 | Dependências | 1 | Sprints 0-5, D1/D3/D4 do dono, `ITER-005.1` (só para a `.1`), conflito de `Toast.tsx` resolvido por ordem |
| 6 | Complexidade | 1 | L declarado; M-L após o corte |
| 7 | Valor de negócio | 1 | |
| 8 | Riscos | 1 | Verde e cego, `.git`, harness; acrescentados medição cega, cobertura dos motores e `Toast` |
| 9 | Critério de pronto | 1 | Após o ajuste: decisões do dono sem "padrão por silêncio" para remoções; saída prevista se a resposta não vier |
| 10 | Alinhamento com o plano e a auditoria | 0,5 | 11 fatos corrigidos (ver "Correções e medições do @po"); `parse-laudo` cortado sem prova local |

**Rastreabilidade (Artigo IV).** AC1 ← comando da sprint (cortes pelo @architect, squad design-system); AC2-AC5 ← item 1 (AC3 é consequência direta do AC2; AC5 ← "graphify affected antes de cada remoção"); AC6-AC8 ← item 2 / auditoria P2 ("jspdf com import estático"); AC9, AC10, AC12 ← item 3 ("refatora sem mudar comportamento"); AC13-AC14 ← item 6 / auditoria P2 Governança; AC15 ← item 7; AC20-AC22 ← invariantes e gate de saída do `CLAUDE.md`. **Nenhum AC inventado.** Extensões justificadas como prova de não regressão: guardrail "todo importador de `framer-motion` tem `MotionConfig`" (AC7), guardrail "`public/logo/` só `.webp`" (AC13), mutações do AC12. Itens 4 e 5 com AC na `ITER-006.1`; o corte do `parse-laudo` com AC na `ITER-006.2`.

**Fatos conferidos (grep, `wc`, `git ls-files`, `stat`, `graphify explain/affected`, `npm run build`):** 11 correções listadas no Contexto ("Correções e medições do @po"); demais fatos da amostra **corretos** (linhas, cadeia de importadores, dependências órfãs, `jspdf`, `framer-motion`, 46.908.506 B de logos, 112 arquivos/965.904 B de IDE, 1.993 rastreados, `.git` 45 MB, guardrails citados). Linha de base de gates: lint OK, typecheck OK, test 753/753 com piso OK, build OK.

**Decisões do @po:**
- `[AUTO-DECISION]` D8, corte de escopo → **itens 4 e 5 → `ITER-006.1` confirmado; `parse-laudo` (AC11 e sua parte do AC12) → `ITER-006.2` já** (razão: mesmo critério da `ITER-005`, "fecha o que se prova por máquina antes do gate"; sem `deno` e sem daemon Docker a tipagem só seria provada depois do push, numa função crítica cuja v11 publicada já diverge).
- `[AUTO-DECISION]` Medição de bundle → **chunks referenciados pelo HTML pré-renderizado, com marcador presente na linha de base** (razão: Next 16 removeu `First Load JS`; o guia do próprio Next sugere Lighthouse, que não roda no CI daqui; a medição por chunks é determinística e já foi feita pelo @po).
- `[AUTO-DECISION]` Prova de "sem consumidores" → **`graphify affected` e grep pelo nome-base, valendo o grep na divergência** (razão: `graphify` não vê `loadTsxModule` nem `readFileSync`).
- `[AUTO-DECISION]` Destino dos scripts de design → **`web/scripts/design/`** (razão: na raiz sairiam do lint; é decisão técnica, não do dono; AC14 sai da dependência de D4 e vira Onda 4a liberada).
- `[AUTO-DECISION]` Decisões do dono D1/D3/D4 → **sem "padrão aplicado por silêncio"**; onda só com resposta registrada; sem resposta, o AC sai para story de continuação (razão: remoções de código clínico, de pastas e de arquivos sem cópia confirmada não são reversíveis o bastante para presumir aval).
- `[AUTO-DECISION]` Piso de cobertura → **`tests/coverage-floor.json` sem diff** (AC4g, AC9, AC21) (razão: remoção de teste não justifica rebaixar piso; queda se corrige com teste no motor).
- `[AUTO-DECISION]` Base do HTML de `/` (AC10) → **recapturada imediatamente antes da Onda 6b** (razão: as Ondas 1 e 3 mudam legitimamente o payload do layout).

**Ondas liberadas e ordem:** Onda 0 → Ondas 1, 3 e 4a (paralelas) → 6a → 6b → 7. **Condicionadas ao dono:** Onda 2 (D1), Onda 4b (D4), Onda 5 (D3).

**Template e executor:** seções do template presentes; nenhum placeholder. Executor (@architect, @dev; @qa só mede a linha de base, sem código) ≠ quality gate (@qa como revisor do gate, padrão do projeto de `ITER-000` a `ITER-005`; a task genérica sugere @architect, aceito o padrão do projeto). CodeRabbit habilitado no `core-config.yaml` mas indisponível (sem WSL); revisão manual pelo @qa registrada.

**Invariantes:** 1 (sem migration, AC20); 5 (contidas com `ClinicalReviewNotice`, `noindex`, fora do sitemap, varredura de alcance mantida, motores e fixtures com diff vazio, variante A só com flag de servidor desligada por padrão: AC4, AC20); 6 (nada em produção, `supabase/functions/` sem diff); 7 (E2E com dados fictícios, nenhum log alterado; o `parse-laudo` com seus `event=` saiu); fronteira L1/L2 (`.aiox-core/core/` e `constitution.md` com diff vazio, só campos de IDE do `core-config.yaml` (L3), scripts `ide-sync` (L2) intocados: AC15). Invariantes 2-4: não tocados.

## File List

Ondas 1, 3, 4a, 4b e 5 (@dev, 2026-12-03). Base `5feec54`. Ondas 6a, 6b e 7 logo abaixo.

**Removidos (129 arquivos, 47.885.851 B):**
- `web/src/components/marketing/animated-hero-demo.tsx`, `web/src/components/ui/animated-hero.tsx`, `web/src/components/ui/button.tsx`, `web/src/components/ui/PremiumBackground.tsx`, `web/src/lib/utils.ts` (Onda 1; 374 linhas, 11.220 B)
- `web/src/components/providers/MotionPreferencesProvider.tsx` (Onda 3; 221 B)
- `web/public/logo/5.png`, `5.svg` e os 9 `Monocromática - *.png|svg` (Onda 4b; 46.908.506 B)
- `.agent/` (31), `.antigravity/` (26), `.codex/` (30), `.cursor/` (13), `.kimi/` (12) (Onda 5; 112 arquivos, 965.904 B)

**Movidos (Onda 4a):** `web/scripts/{vectorize,vectorize-all,generate-assets-from-symbol,generate-favicon,remove-bg,test-two-color,update-logo-component}.mjs` e `generate-icons.js` → `web/scripts/design/` (raiz ajustada para `web/`)

**Criados:**
- `web/tests/e2e/planilha-pdf-download.spec.ts` (Onda 3, AC6)
- `web/scripts/design/README.md` (Onda 4a, AC14)

**Modificados:**
- `web/package.json`, `web/package-lock.json` (Onda 1, D5)
- `web/src/lib/lab-free/pdf-export.ts`, `web/src/components/marketing/ProductDemo.tsx`, `web/src/components/ui/Toast.tsx`, `web/src/app/layout.tsx` (Onda 3)
- `web/tests/e2e-groups.json`, `web/tests/unit/e2e-groups.test.ts` (Onda 3)
- `web/tests/unit/guardrails/ui-e-textos.test.ts` (Ondas 3 e 4b)
- `web/tests/unit/guardrails/scripts-workflows-e2e.test.ts` (Ondas 4a e 5)
- `.aiox-core/core-config.yaml` (só campos de IDE), `.gitignore`, `.graphifyignore` (Onda 5)
- `docs/STATUS.md` (linha "Sprint 6": limitação do `.git` e contagens do AC15)
- `docs/stories/ITER-006.limpeza-e-design-system.md` (Status, checkboxes, File List, Dev Agent Record, Change Log)

Ondas 6a, 6b e 7 (@dev, 2026-12-03). Base `665b1c9`.

**Criados:**
- `web/src/lib/lab/export-format.ts`, `web/src/lib/lab/export-csv.ts`, `web/src/lib/lab/export-xlsx.ts` (Onda 6a)
- `web/tests/unit/lab-export-output.test.ts` (Onda 6a; saídas capturadas antes do corte e testes dos módulos)
- `web/src/components/marketing/home/{home-data.ts,SectionHeading.tsx,HeroSection.tsx,PrinciplesSection.tsx,SpecialtiesSection.tsx,DemoSection.tsx,ToolsSection.tsx,AboutSection.tsx,EvidenceSection.tsx,ArticlesSection.tsx,ManifestoSection.tsx,FinalCtaSection.tsx}` (Onda 6b; 12 arquivos)
- `web/tests/unit/support/home-sources.json`, `web/tests/unit/support/home-sources.ts` (Onda 6b; manifesto e leitor do conjunto da home)

**Modificados:**
- `web/src/app/api/lab/export/route.ts` (Onda 6a; 467 → 220 linhas)
- `web/src/app/page.tsx` (Onda 6b; 965 → 54 linhas)
- `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts`, `web/tests/unit/guardrails/sql-e-migrations.test.ts` (Onda 6a)
- `web/tests/unit/guardrails/ui-e-textos.test.ts`, `web/tests/unit/guardrails/csp-e-headers.test.ts`, `web/tests/unit/iter005-contraste-dourado.test.ts`, `web/tests/unit/iter005-contraste-texto.test.ts` (Onda 6b)
- `docs/STATUS.md`, `docs/README.md` (Onda 7)
- `docs/stories/ITER-006.limpeza-e-design-system.md` (Status, checkboxes, File List, Dev Agent Record, Change Log)

## Dev Agent Record

**Agente:** @dev (Dex), `*develop` modo YOLO, 2026-12-03 · **Branch:** `claude/epic-babbage-iwn0h6` · **Base:** `5feec54` · **Escopo desta execução:** Ondas 1, 3, 4a, 4b e 5 (Onda 2 cancelada por D1; Ondas 6a, 6b e 7 ficam para outra execução). Sem push, sem tag, nada em `supabase/`.

### Commits (locais)

| Onda | Commit | Título |
|---|---|---|
| 1 (AC2) | `2722afb` | refactor(web): remove componentes de UI sem consumidor (cadeia animated-hero e PremiumBackground) |
| 1 (AC3, D5) | `42cc6f3` | chore(deps): remove dependências órfãs da cadeia morta (D5) |
| 3 (AC6, AC7, AC8) | `6920fa7` | perf(web): jspdf só no clique e MotionConfig local nos consumidores de framer-motion |
| 4a (AC14) | `01449ff` | chore(web): move scripts de design para web/scripts/design com README |
| 4b (AC13, D4) | `49fed4e` | chore(web): remove logos originais do HEAD e trava public/logo em WebP (D4) |
| 5 (AC15, D3) | `131499f` | chore(agents): remove pastas de outras IDEs e desliga seus alvos de sync (D3) |

Antes de cada commit: `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com piso (753 → 753 → 753 → 756 → 756 → 757 → 757). `npm run build` OK ao fim da Onda 1, da Onda 3, da 4b e ao fim de tudo.

### Confirmações do dono (antes do primeiro `git rm` da onda)

- **D4** (Onda 4b): "Tenho cópia, remover" (seção "Respostas do dono", 2026-12-03).
- **D3** (Onda 5): "Remover (Recomendado)" (idem).
- **D1**: manter as calculadoras e homologar; Onda 2 cancelada; componentes, harness e testes de caracterização intactos (diff vazio conferido, ver AC20).

### AC5 — provas de "sem consumidores" (antes de cada `git rm`)

`graphify update .` antes; grep pelo nome-base em `web/src`, `web/tests`, `web/scripts`, `supabase`, `.github`, `package.json` (raiz e `web/`) e `docs/` sem `stories/`, `_archive/`, `relatorios/` (as menções de planejamento em `docs/architecture/cortes-iter-006.md` são aceitas).

| Alvo | `graphify affected` | Grep (nome-base) | Resultado |
|---|---|---|---|
| `marketing/animated-hero-demo.tsx` | "No affected nodes found." | 0 fora do próprio arquivo | removido |
| `ui/animated-hero.tsx` | só `animated-hero-demo.tsx:L1/L10` | só `animated-hero-demo.tsx:1` | cadeia morta, removido |
| `ui/button.tsx` | só `animated-hero.tsx:L6/L35` e a demo | `ui/button` só em `animated-hero.tsx:6`; imports relativos `./button`/`../ui/button`: 0 | cadeia morta, removido |
| `lib/utils.ts` | só `button.tsx:L5/L47` e a cadeia | `lib/utils` só em `button.tsx:5`; relativos `./utils`, `../utils`, `../lib/utils`: 0 | cadeia morta, removido |
| `ui/PremiumBackground.tsx` | "No affected nodes found." | 0 fora do próprio arquivo | removido |
| 4 dependências (AC3) | n/a | `@radix-ui/react-slot`, `class-variance-authority` só em `button.tsx:2-3`; `clsx`, `tailwind-merge` só em `lib/utils.ts:1-2,6` (antes do `git rm`); 0 depois | removidas |
| `providers/MotionPreferencesProvider.tsx` | depois de tirar o uso de `layout.tsx` e `graphify update .`: "No affected nodes found." (antes: `layout.tsx:L4/L95`) | só `ui-e-textos.test.ts:85` (reapontado, T3.1) | removido |
| 8 scripts de design (movidos, não removidos) | os 8: "No affected nodes found." | só `scripts-workflows-e2e.test.ts:340-346` (reapontado, T4a.1) e o comentário `generate-icons.js:49` (citação de outro script da mesma pasta) | movidos |
| 11 logos originais | `graphify affected "web/public/logo/5.png"`: "No unique node match" (não indexa imagem) | `Monocromática`/`logo/5.(png\|svg)`: só a proibição em `ui-e-textos.test.ts:217-219` e os scripts de design (`vectorize.mjs:114`, `vectorize-all.mjs:188-213`, `generate-assets-from-symbol.mjs:10`); `src` usa só os 3 WebP (`VetDoRimLogo.tsx:64,87,104`, `Header.tsx:84`, `Footer.tsx:69`, `page.tsx:879`) | removidos |
| `.agent/`, `.antigravity/`, `.codex/`, `.cursor/`, `.kimi/` | n/a (`.graphifyignore`) | código/CI/docs: só `scripts-workflows-e2e.test.ts:568-579` (reapontado, T5.1) e `.graphifyignore:3-6`, `.gitignore:45` (limpos); fora do escopo de código também citam as pastas: `AGENTS.md` da raiz e scripts L2 de `.aiox-core/infrastructure/scripts/{ide-sync,codex-skills-sync}` (não tocados; ver divergências) | removidos |

### AC3 / D5 — dependências

- `npm uninstall @radix-ui/react-slot class-variance-authority clsx tailwind-merge` (npm 10.9.9) reescreveu partes do lock **sem relação** com as 4 (tirou ~50 campos `libc` e marcou `fsevents` como `dev`). `[AUTO-DECISION]` Lock churn → **desfeito; o lock foi editado de forma cirúrgica** a partir da cópia anterior (JSON com ida e volta idêntica byte a byte): saem só as 4 dependências diretas da raiz e os 4 pacotes que ficaram sem dependente (`@radix-ui/react-compose-refs`, `@radix-ui/react-slot`, `class-variance-authority`, `tailwind-merge`). Diff do lock: 59 linhas removidas, 0 acrescentadas. `npm ls --all` exit 0.
- `clsx@2.1.1` **continua no lock** como transitiva de `recharts@3.8.1` (`npm ls clsx`), o esperado (aviso 8 do @architect). `sharp` mantida (D5).
- `node web/scripts/verify-supply-chain.mjs` exit 0 (`web/package-lock.json`: 680 pacotes de registro verificados); `npm run check:audit` exit 0 (runtime 0 vulnerabilidades; árvore completa 0 não permitidas).

### AC6 / AC7 / AC8 — Onda 3

- **E2E primeiro:** `web/tests/e2e/planilha-pdf-download.spec.ts` (grupo `public`; `e2e-groups.test.ts` atualizado) cria paciente e 2 exames pela interface (reaproveita `createFreePatient`/`createFreeExam` de `a11y-scenarios.ts`; dados `Rex E2E`/`Tutor E2E`), espera o evento `download`, confere nome `VetDoRim_Rex_E2E_<data>.pdf`, cabeçalho `%PDF-` e ausência da mensagem de erro. **Verde no estado anterior** (import estático, build de `42cc6f3`: 1 passed) **e depois** (1 passed, e no grupo `public` completo). O spec e a troca do import estão no mesmo commit da onda (regra de um commit por onda).
- **`jspdf`:** `pdf-export.ts` carrega `jspdf` e `jspdf-autotable` por `await Promise.all([import('jspdf'), import('jspdf-autotable')])` dentro de `exportToPdf`, usando os exports `default` (os mesmos do import estático anterior). `FreeEvolutionTable.tsx`, `pdf-table.ts` e `lab-free-integrity.test.ts` sem diff; a falha de carga cai no `catch` existente.
- **`MotionConfig` (D6):** `<MotionConfig reducedMotion="user">` em volta da raiz do `ProductDemo` e só em volta do `<AnimatePresence>` do `ToastProvider`; `layout.tsx` perdeu import e envoltório (WhatsApp, cookies e PostHog não usam `framer-motion`). `git diff -w` do `ProductDemo` mostra só o envoltório (o resto é reindentação).
- **AC8:** guardrail de logo (`ui-e-textos.test.ts`, "rendered logos use bounded optimized derivatives") passou sem edição nas Ondas 3 e 4b.

**Medição de chunks** (script da linha de base `measure-route-chunks.mjs`, mesmo Node `v22.23.5`, `rm -rf web/.next && npm run build`):

| Rota | Linha de base (`84d24dc`) | Depois (HEAD `131499f`) |
|---|---|---|
| `/` | 13 chunks, 1.143.669 B (gzip 366.450); `jsPDF` 0; `reducedMotion:"user"` 1 (`3iykek-hbcu0_.js`, 22.254 B, provedor raiz) | 13 chunks, **1.143.054 B** (gzip 366.101); `jsPDF` 0; `reducedMotion:"user"` **1** (`18m46tu_t71mv.js`, 37.805 B, **o chunk do `ProductDemo`**: contém "Demonstração ilustrativa" e `jsx(MotionConfig,{reducedMotion:"user",…})`) |
| `/ferramentas` | 13, 996.212 B; 0 / 1 | 13, **994.085 B**; 0 / **0** |
| `/ferramentas/planilha-laboratorial` | 16, **1.563.160 B** (gzip 499.442); `jsPDF` **2** (128.558 + 418.248 B); `reducedMotion:"user"` 1 | **15, 1.112.542 B** (gzip 354.073); `jsPDF` **0**; `reducedMotion:"user"` **0** (−450.618 B, −28,8%) |
| `/ferramentas/controle-de-peso` | 13, 1.030.802 B; 0 / 1 | 13, **1.028.675 B**; 0 / **0** |
| `/auth/login`, `/lab` (ƒ) | não medidas | **não medidas** (dinâmicas, sem HTML pré-renderizado; Playwright de rede não rodado) |
| `du -sk .next/static/chunks` | 3960 (51 arquivos) | 3964 (50 `.js`); os chunks de `jspdf` continuam gerados para o carregamento sob demanda |

### AC14 — Onda 4a

- Os 8 scripts em `web/scripts/design/`. **Raiz ajustada (aviso 7 do @architect):** `const ROOT = path.join(__dirname, '..', '..')` nos 7 `.mjs` e `'../../public'`/`'../../public/logo.svg'` em `generate-icons.js`. Prova: script Node que resolve a raiz de cada arquivo: os 7 dão `/home/user/site-vet-do-rim/web` com `public/` e `src/components/ui/VetDoRimLogo.tsx` existentes; `generate-icons.js` resolve para `web/public`. O guardrail passou a exigir esse texto (mutação abaixo).
- `README.md` da pasta: insumos fora do repositório, `potrace` não declarado, `sharp` usada pelos scripts, raiz `web/`.
- `npm run lint` verde; `eslint.config.mjs` e o script `lint` sem diff (T4a.2).

### AC13 — Onda 4b

`git ls-files web/public/logo` = os 3 WebP; `web/public` = **13 arquivos, 651.633 B** (comando do `cortes-iter-006.md` §1.2). Guardrail novo em `ui-e-textos.test.ts`. STATUS registra que o `.git` não encolhe.

### AC15 — Onda 5

- `git rm -r` das 5 pastas (112 arquivos, 965.904 B; os números conferem com a linha de base). Arquivos rastreados: 1.995 em `5feec54` → 1.980 antes da Onda 5 → **1.868**.
- `core-config.yaml`: `ide.selected: [claude-code]`; `ide.configs` com só `claude-code: true`; `ideSync.targets.{codex,cursor,antigravity,kimi}.enabled: false`; `kimi.fallbackSources` removido. Conferido que `ide-sync/index.js:180` pula alvo com `enabled: false` e que `targets` do arquivo substitui o padrão do script.
- `.gitignore`: entram as 5 pastas (sai a linha `.codex/skills/meu-framework-agentes/`, coberta por `.codex/`); `.graphifyignore`: saem as 4 linhas (o `graphify` respeita `.gitignore` por padrão, `graphify/__main__.py` opção `--no-gitignore`).
- Diff vazio conferido (`git diff --stat 5feec54 HEAD -- …` sem saída): `.aiox-core/core`, `.aiox-core/constitution.md`, `.claude`, `.github`, `AGENTS.md`, `web/AGENTS.md`, `supabase/`, `web/tests/coverage-floor.json`, os 3 motores `lib/*-calculator.ts`, `lib/tfg-calculator.ts`, `lib/aki-grading.ts`, as 3 calculadoras contidas e `tests/unit/support/characterization/`.

### AC12 — asserção → arquivo antes → depois (Ondas 1 a 5) e mutações

| # | Guardrail | Antes | Depois | Mutação feita (quebra → falha → desfeita) |
|---|---|---|---|---|
| T1.1 | nenhum teste lê os 5 arquivos da Onda 1 | — | — | n/a (varreduras por diretório seguem não vazias; suíte verde) |
| T1.2 | `scripts-workflows-e2e.test.ts` (só `scripts` de `package.json`) | `package.json` | `package.json` | n/a; prova do AC3 = supply chain + audit |
| T3.1 | `ui-e-textos.test.ts` "root errors, … animation timers" (+) `<MotionConfig reducedMotion="user">` | `providers/MotionPreferencesProvider.tsx` | `ProductDemo.tsx` **e** `ui/Toast.tsx`; + teste novo "every src file that imports framer-motion wraps … MotionConfig" (varredura de `src` com piso ≥ 100 arquivos, importadores ≥ 2 e os dois nomeados, layout sem `framer-motion`/`MotionConfig`) | (a) `<MotionConfig>` sem `reducedMotion` no `Toast.tsx` → 2 testes falham; (b) arquivo temporário `ui/MutacaoTmp.tsx` importando `framer-motion` sem `MotionConfig` → falha nomeando o arquivo |
| T3.2-T3.4 | trechos de `ProductDemo`/`useMotionActivity`, "Demonstração ilustrativa", `dark:` na planilha | os mesmos | os mesmos | n/a (texto não mudou) |
| T3.5 | CSP: layout raiz sem `headers()`/`DocumentTheme` | `layout.tsx` | `layout.tsx` | n/a (mesmo arquivo) |
| T3.6 | (novo) "jspdf and jspdf-autotable are never imported statically in src" + autoteste das regex com 7 amostras positivas e 4 negativas (inclui `import('jspdf')` dinâmico) | — | todo `src` (≥ 100 arquivos) + positiva `import('jspdf')`/`import('jspdf-autotable')` em `pdf-export.ts` | `import jsPDF from 'jspdf'` reintroduzido em `pdf-export.ts` → falha ("import estático de jspdf: src/lib/lab-free/pdf-export.ts") |
| T3.7 | `lab-free-integrity.test.ts` | `pdf-table.ts` | `pdf-table.ts` (sem diff) | n/a |
| T4a.1 | `scripts-workflows-e2e.test.ts` "asset maintenance scripts fail closed" | `web/scripts/` (6) | `web/scripts/design/` (6) com `existsSync` de cada um + asserção nova da raiz `'..', '..'` | (a) `main().catch(console.error)` em `design/vectorize.mjs` → falha; (b) raiz revertida para `'..'` → falha "deve subir dois níveis até web/"; (c) `generate-favicon.mjs` retirado da pasta → falha "ausente" |
| T4a.2 | lint cobre o caminho novo | `scripts/` | `scripts/` (sem diff) | `export const mutacaoLint = require('node:fs')` em `design/vectorize.mjs` → `npm run lint` exit 1 (`@typescript-eslint/no-require-imports`). Observação: variável sem uso dá só *warning* e chave duplicada/`debugger` não são regra neste config (sem `eslint:recommended`), por isso a mutação usa uma regra de nível *error* |
| T4b.1 | logo em WebP nas 4 fontes | 4 fontes | as mesmas, **sem edição** (AC8) | n/a |
| T4b.2 | (novo) "public/logo holds only the bounded WebP derivatives" (lista exata dos 3 WebP, cada um arquivo `.webp` ≤ 100.000 B) | — | `web/public/logo/` | (a) `icon-512.png` copiado como `public/logo/mutacao.png` → falha; (b) `symbol-gold.webp` trocado por 120.000 B → falham o guardrail novo e o de logo |
| T5.1 | `scripts-workflows-e2e.test.ts` "agent wrappers resolve the canonical command authority matrix" | 12 wrappers (`.antigravity`, `.claude`, `.codex`, `.kimi`) | os 3 de `.claude/skills/AIOX/agents/{pm,po,sm}/SKILL.md`, `wrappers.length === 3` explícito, `existsSync` de cada um; asserções da matriz intactas | citação da matriz trocada em `.claude/skills/AIOX/agents/po/SKILL.md` → falha |
| T5.2 | nenhum teste lê `core-config.yaml`/`.graphifyignore`/`.gitignore` da raiz | — | — | gates de supply chain seguem lendo `.aiox-core/package*.json` (exit 0) |

Contagem de testes: 753 → **757** (+3 em `ui-e-textos` na Onda 3: autoteste das regex, varredura de `framer-motion` e varredura de `jspdf`; +1 na Onda 4b; nenhum teste removido; os reapontados mantêm o mesmo nome).

### Gates finais (HEAD `131499f`)

`npm run lint` 0 · `npm run typecheck` 0 · `npm test` **757/757**, piso OK (`src/lib/**` 68/74, 91,96% linhas / 91,82% branches / 93,92% funções; `src/app/api/**` 21/21, 92,39 / 79,55 / 94,55; motores 99,54/94,12/100, 100/100/100, 100/100/100) · `npm run build` OK (29/29 estáticas) · `check:edge` PASS · `check:migrations` PASS (44) · `verify-supply-chain` exit 0 · `check:audit` exit 0 · **E2E grupo `public`** contra o build de produção (mesmos comandos do `check:predeploy`: env de placeholder, `PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, `--workers=1`): **157 passed, 4 skipped** (os 4 de `auth.spec.ts` por credencial, pré-existentes; antes 156/4 + o spec novo), `--trace off`. `graphify update .` rodado ao fim.
`style={{` em `web/src`: **153 → 147** em 17 arquivos (−6 do `PremiumBackground`; com D1 as contidas ficam, logo o teto aplicável do AC20 é o de ≤ 147).

### Divergências e decisões autônomas

1. `[AUTO-DECISION]` **Marcador `jsPDF` × destructuring nomeado:** com `const { jsPDF } = await import('jspdf')`, o minificador preserva `jsPDF` como nome de propriedade no chunk da página, e a medição dava 1 chunk com `jsPDF` (98.653 B) mesmo sem a biblioteca. → **usar `{ default: jsPDF }`/`{ default: autoTable }`**, que é o mesmo export do import estático anterior (razão: comportamento igual, e a medição do AC6 deixa de ter falso positivo). Para o @qa: o marcador `jsPDF` casa também identificador de código de aplicação; conferir o conteúdo do chunk, não só a contagem.
2. `[AUTO-DECISION]` **Lock do D5 editado à mão** (ver AC3) para não versionar churn do npm local.
3. **`check:predeploy` não roda literalmente aqui:** o `@playwright/test` 1.61.1 procura `chromium_headless_shell-1228` e o sistema tem a revisão 1243 em `/opt/pw-browsers`. Rodei os mesmos passos (lint, typecheck, test, build com env de placeholder, grupo `public`) com um config local **não versionado** que só acrescenta `launchOptions.executablePath: '/opt/pw-browsers/chromium'` (apagado depois). O @qa/@devops deve rodar o `check:predeploy` real onde o navegador fixado existir (CI).
4. **`ide.configs.github-copilot: false`** (o AC15 pede "só `claude-code: true`"), mas o alvo `ideSync.targets.github-copilot` (e o `gemini`, que escreve em `.gemini/`, ignorado pelo git) **seguem `enabled: true`**, porque o AC15 lista só `codex/cursor/antigravity/kimi`. `.github/agents` continua versionado (D3). Decisão de coerência fica com o dono/@architect.
5. **`AGENTS.md` da raiz** ainda cita `.codex/skills` e `.codex/agents` como fallback (`AGENTS.md:52,55`), e os scripts L2 de `ide-sync`/`codex-skills-sync` citam as pastas removidas. Não tocados (AC15 exige diff vazio no `AGENTS.md`; L2 só estender). Referência agora obsoleta para quem usa Codex; o próprio `ide-sync` regenera se o alvo for religado.
6. **Guardrail de scripts não estendido** a `remove-bg.mjs` e `test-two-color.mjs` (sugestão opcional da T4a.1): os dois têm `.catch(console.error)` (`remove-bg.mjs:141`, `test-two-color.mjs:46`); estender exigiria mudar os scripts, fora do escopo de "mover". Ficam lidos pelo lint.
7. **Contagem de arquivos rastreados:** a linha de base do `cortes-iter-006.md` (1.994) é de `84d24dc`; em `5feec54` são 1.995 (o próprio doc de cortes).
8. **E2E do PDF:** escrito e verificado verde **antes** da troca do import, mas versionado no mesmo commit da Onda 3 (instrução de um commit por onda).

### Ondas 6a, 6b e 7 (segunda execução do @dev, 2026-12-03)

**Agente:** @dev (Dex), `*develop` YOLO · **Base:** `665b1c9` (árvore limpa) · sem push, sem tag, nada em `supabase/`, nas contidas, nos motores `lib/*-calculator.ts` nem em `.aiox-core/`.

| Onda | Commit | Título |
|---|---|---|
| 6a (AC9, AC12) | `4dffcc3` | refactor(web): corta api/lab/export/route.ts em módulos puros de formato, CSV e XLSX |
| 6b (AC8, AC10, AC12) | `ec3a9b6` | refactor(web): corta app/page.tsx em seções Server em components/marketing/home |
| 7 (AC20, AC21) | `350f85b` | docs: STATUS, README e Dev Agent Record |

Antes de cada commit: `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com piso (757 → **767** na 6a → **768** na 6b).

#### AC9 — Onda 6a (`api/lab/export/route.ts`)

- **Linhas:** `route.ts` **467 → 220** (≤ 230). Novos: `export-format.ts` 85 (tipo `ExamItem`, `categoryKey`, `PARAM_LABELS`, `CATEGORIA_LABELS`, `STATUS_LABELS`), `export-csv.ts` 55 (`escapeCsvCell`, `buildCsv`), `export-xlsx.ts` 131 (`escapeXml`, `buildXlsx`, `require('adm-zip')` tardio com o mesmo `eslint-disable`). Imports relativos com `.ts` (convenção de `src/lib/lab`).
- **Movido sem edição:** `diff` das faixas originais (`:219-294`, `:296-343`, `:345-467`) contra os módulos, tirando só o `export ` acrescentado: idêntico. Mantidas as duas assimetrias que são comportamento (status cai para `status_ref` no CSV e para `''` no XLSX; dois arrays de cabeçalho literais).
- **Rota:** `GET`, CSRF, validação antes de autenticar, `authorizeClinicalRoute` antes da cota, `consumeClinicalRateLimit` + `'Retry-After'`, `pets` por `id` e `clinic_id`, `laudos_pdf` com `.eq('status', EVOLUTION_LAUDO_STATUS)`, coleta com `observation?.assessment.status`, `sortExportItemsMostRecentFirst`, nome do arquivo e cabeçalhos: **linhas `:1-217` intactas** (só 3 imports trocados); a ordem dos 9 passos do `cortes-iter-006.md` §2.4 não mudou. `buildCsv(items, truncationNotice)` e `buildXlsx(items, pet.nome, truncationNotice)` com a assinatura exata. `route.ts` exporta só `GET`, `dynamic` e `runtime`. `scripts/verify-sprint-3-safety.mjs` exit 0 sem mudança.
- **Prova de equivalência (CSV/XLSX):** `web/tests/unit/lab-export-output.test.ts` foi escrito e rodado **verde contra a rota monolítica** (`665b1c9`) antes de qualquer corte. Fixtures sintéticas: 2 laudos (um com `extracao_local` e observação canônica: creatinina acima, potássio abaixo com unidade impressa `mEq/L`, hematócrito com referência não impressa, ALT sem observação; ureia só pela seção `bioquimica` com `unidades`; laboratório com aspas, vírgula e `<>&`; outro laudo sem data de coleta e com laboratório nulo), pet com `;` e aspas no nome; com e sem truncamento (`count` 250). Capturados os sha256 do **corpo CSV inteiro** e do **texto de cada uma das 6 entradas do ZIP** do XLSX (o ZIP inteiro tem data/hora):
  - CSV `0eaeaa48a6f0a9c02daf658b05e6d5b0e2bd987f1e56388b1009cb11c2825d52`; CSV truncado `b5954603611378165701badd56649d8cdfe31138de8b46a86732e9c153758be9`
  - XLSX `sheet1.xml` `b2a37657…c862c` / truncado `022c28a5…79d4`; `sharedStrings.xml` `19e7c406…8e31` / truncado `16fb5fd8…70eb`; `[Content_Types].xml` `88233bc4…aa4e`, `_rels/.rels` `0f1a5959…5125`, `xl/workbook.xml` `65b334f2…696d`, `xl/_rels/workbook.xml.rels` `a6806700…515b` (iguais com e sem truncamento)
  - **Depois do corte:** a mesma rota (agora pelos módulos) dá os mesmos hashes, e `buildCsv`/`buildXlsx` chamados **direto** com os itens que a rota monta também. Saída bruta guardada fora do git em `<scratchpad>/6a/capture-before-665b1c9.txt`.
- **Testes novos dos módulos** (mesmo arquivo): campos nulos e status sem rótulo no CSV e no XLSX, `laudos_pdf: null`, `escapeCsvCell` (null/undefined, número negativo, fórmula com `=`/tab+`@`, `;`, `\n`, `\r`), `escapeXml` (controles inválidos e entidades), saneamento e corte de 31 caracteres do nome da aba, `categoryKey` das 5 categorias. Cobertura por arquivo: `export-csv.ts` 55/55 linhas, 36/36 branches, 4/4 funções; `export-format.ts` 85/85, 10/10, 1/1; `export-xlsx.ts` 131/131, 29/31, 7/7; `route.ts` 220/220, 80/85, **2/2**.
- **Piso de `src/app/api/**` (risco 5):** a função anônima de `:132` (mapa de `extracao_local.items`), antes com 0 execução, agora é executada pelo teste com `extracao_local`. Funções **52/55 (94,55%) → 41/43 (95,35%)**, não os 93,02% previstos sem o teste; linhas 92,39 → 91,72 (piso 91); branches 79,55 → 85,12 (piso 78). `src/lib/**`: 92,16 / 92,03 / 94,05 (pisos 90/90/92). **`tests/coverage-floor.json` sem diff.**
- **Comportamento:** `api-handlers-lab.test.ts` 28/28 **sem alterar nenhum valor esperado** (arquivo sem diff).

#### AC10 — Onda 6b (`app/page.tsx`)

- **Recaptura (commit imediatamente anterior ao corte, `4dffcc3`):** `rm -rf web/.next && npm run build` (EXIT 0); `index.html` sha256 `20d70363…bd12`, `BUILD_ID` e `index.rsc` guardados fora do git em `<scratchpad>/6b/before/`; normalizado com `normalize-home-html.mjs` (id de build, chunks JS/CSS e `/_next/static/media/`, risco 1): **`e602205d834656b9b2d3c34508e0892375793f874a45770d1a23ded052a696d5`**.
- **Corte:** gerado por script (`<scratchpad>/6b/split_home.py`) que fatia `page.tsx` pelas faixas do `cortes-iter-006.md` §3.2 e só reindenta (JSX: espaço de indentação entre linhas não é renderizado). Conferência por multiconjunto de linhas (sem indentação) antes × depois: só diferem imports, os 4 `export`, os invólucros `export function X() { return ( … ) }`, os 10 banners `{/* … */}` que viram comentário JS acima de cada componente e as 10 tags `<XSection />`. Nenhuma linha de JSX perdida ou alterada.
- **Depois:** `rm -rf web/.next && npm run build` (EXIT 0, `/` continua `○`): normalizado **`e602205d834656b9b2d3c34508e0892375793f874a45770d1a23ded052a696d5` — idêntico** (`cmp` sem diferença; `index.html` bruto difere só pelo id de build/hash). O payload `index.rsc` normalizado também é idêntico (`ec1beb98…66f4fa` nos dois). Medição de chunks das 4 rotas **idêntica antes e depois** (mesmos nomes de chunk).
- **Arquivos:** `page.tsx` **965 → 54** linhas (imports, `metadata`, `<StaticDocumentTheme>`, `<script type="application/ld+json" dangerouslySetInnerHTML>` com `organizationSchema`, `<Header />`, `<main id="main-content">` com as 10 seções na ordem, `<Footer />`). Pasta `src/components/marketing/home/`: `home-data.ts` 97, `SectionHeading.tsx` 44, `HeroSection.tsx` 216, `PrinciplesSection.tsx` 18, `SpecialtiesSection.tsx` 58, `DemoSection.tsx` 38, `ToolsSection.tsx` 43, `AboutSection.tsx` 161, `EvidenceSection.tsx` 27, `ArticlesSection.tsx` 119, `ManifestoSection.tsx` 59, `FinalCtaSection.tsx` 104.
- **Server Components:** nenhum `'use client'` novo (grep na pasta: 0); nenhum `headers()`/`cookies()`/`next/headers`; `dangerouslySetInnerHTML` só o de sempre em `page.tsx`. As 5 `<Image>` foram com `import Image from 'next/image'` e `src` literal em cada arquivo (ADV-07 verde).
- **Inline não sobe (AC20):** `style={{` na home **82 → 82** (`page.tsx` + pasta), hex **77 → 77**; em `web/src` `style={{` segue **147** (agora em 26 arquivos, porque os 82 se espalharam por 11 arquivos; a contagem de ocorrências é a que o AC20 limita).

#### AC12 — Ondas 6a e 6b: asserção → arquivo antes → depois, com mutação

Mutações feitas uma a uma (quebrar, ver falhar, desfazer com a cópia do arquivo); árvore conferida limpa depois.

| # | Guardrail | Antes | Depois | Mutação → resultado |
|---|---|---|---|---|
| T6a.1 | `sql-e-migrations.test.ts` "evolution and export never classify…" (−) `CANINE_REF\|FELINE_REF\|getRefForSpecies` | `route.ts` | `route.ts` **e** cada um dos 4 `src/lib/lab/export-*.ts` (lista fixa com `existsSync`) | `// getRefForSpecies` em `export-csv.ts` → falha; `export-csv.ts` ausente → falha |
| T6a.2 | idem (+) `observation?.assessment.status` | `route.ts` | `route.ts` (a coleta ficou) | n/a (texto não mudou de arquivo) |
| T6a.3 | `rotas-e-autorizacao.test.ts` AC10 (+) `.eq('status', EVOLUTION_LAUDO_STATUS)` | `route.ts` | `route.ts` | n/a |
| T6a.4 | idem (−) `status === 'concluido'\|.eq('status', 'concluido')\|aguardando_revisao' \|\|` | 4 fontes | as 4 + `EXPORT_LIB_MODULES` (os 4 `export-*.ts`; `read` falha se faltar) | `s === 'concluido'` + comentário `status === 'concluido'` em `export-format.ts` → falha |
| T6a.5 | `rotas-e-autorizacao.test.ts` "ITER-001 AC8" (+) `buildCsv(items, truncationNotice)`, `buildXlsx(items, pet.nome, truncationNotice)` etc. | `route.ts` | `route.ts` | argumentos do `buildXlsx` reordenados na rota → falha |
| T6a.6/T6a.7 | `scripts-workflows-e2e.test.ts` e `verify-sprint-3-safety.mjs` (+) `consumeClinicalRateLimit`, `Retry-After`, `RATE_LIMITED` | `route.ts` | `route.ts` (script sem mudança, exit 0) | n/a |
| T6a.8 | inventário AST de autorização | `route.ts` | `route.ts` | n/a (consultas não saíram da rota) |
| T6a.9 | (novo) "ITER-006 AC9 (T6a.9): módulos do export são puros…" (−) `(?<!Buffer)\.from\(\|\.rpc\(\|createClient\|createServiceClient\|consumeClinicalRateLimit\|supabase` nos 3 módulos novos; autoteste da regex (casa `.from(`/`.rpc(`, não casa `Buffer.from(`); a rota importa os construtores e não define mais `buildCsv`/`buildXlsx`/`PARAM_LABELS` | — | 3 módulos + `route.ts` | `// supabase.from('pets')` em `export-xlsx.ts` → falha. Ajuste: a primeira versão da regex casava `Buffer.from(` (montagem do ZIP) e reprovava o código legítimo; virou lookbehind com autoteste negativo |
| T6a.10 | `inventario-handlers-de-rota.test.ts:81-133` | — | — | **divergência:** o arquivo não existe no repositório; a exigência "rota carregada" é do piso (`exigirTodosCarregados`, 21/21 rotas) e de `api-handlers-lab.test.ts`, ambos verdes |
| T6a.11 | `api-handlers-lab.test.ts` comportamento | importa `route.ts` | o mesmo, **sem diff** | + `lab-export-output.test.ts`: rótulo `Elevado` → `Alto` em `export-format.ts` → 5 testes falham (hashes da rota, dos construtores e dos rótulos) |
| T6b.1 | `ui-e-textos.test.ts` "public marketing excludes…" (−) métricas e depoimentos | `page.tsx` + 2 | **Conjunto H** (`readHomeSourcesInline`, manifesto) + os mesmos 2 | `98%` em `HeroSection.tsx` → falha |
| T6b.2 | idem (+) `Compromissos públicos verificáveis` | `page.tsx` | Conjunto H (casa em `EvidenceSection.tsx`) | texto encurtado em `EvidenceSection.tsx` → falha |
| T6b.3 | idem (+) 3 frases em `AnimatedStats`/`TestimonialsCarousel`/`ProductDemo` | os mesmos | os mesmos | n/a |
| T6b.4 | `ui-e-textos.test.ts` "rendered logos…" (−) logos legados | 4 fontes | `VetDoRimLogo`, `Header`, `Footer` + Conjunto H; + positiva nova `src="/logo/symbol-gold.webp"` | `src="/logo/5.png"` em `FinalCtaSection.tsx` → falha |
| T6b.5 | `iter005-contraste-dourado.test.ts` (+) `accentColor`/`accentBg` ≥ 3 e contraste; (+) `className="artigo-cta ` | `page.tsx` | Conjunto H via `support/home-sources.ts` | `accentColor: '#C8A97A'` em `home-data.ts` → falha de contraste; `artigo-cta` renomeado em `ArticlesSection.tsx` → falha |
| T6b.6 | `iter005-contraste-texto.test.ts` (−) `artigo-time … style={{ color: '#7A9BC8'` | `page.tsx` | cada arquivo do Conjunto H + positiva nova (`className="artigo-time ` existe em algum) | o `style` antigo em `ArticlesSection.tsx` → falha |
| T6b.7 | (novo, `csp-e-headers.test.ts`) "home classe B: page.tsx mantém StaticDocumentTheme; seções da home sem headers()/cookies()/nonce nem use client" | — (brecha: a negativa só via página/layouts) | Conjunto H sem `next/headers\|headers\(\)\|cookies\(\)\|x-nonce\|NonceDocumentTheme`, pasta `home/` sem `'use client'`; (+) `<StaticDocumentTheme\b`, JSON-LD e `metadata` em `page.tsx`; autoteste da regex | `import { headers } from 'next/headers'` em `AboutSection.tsx` → falha; `'use client'` em `DemoSection.tsx` → falha |
| T6b.8 | `csp-e-headers.test.ts` ADV-07 `<Image>` local, `usages >= 5` | todo `src` | todo `src` | n/a (verde; as 5 `<Image>` com import em cada arquivo) |
| T6b.9 | varreduras por diretório (`iris-e-funil`, `field-e-graficos`, `iter005-contraste-gradiente`, `referencias-clinicas`) | `page.tsx` | `page.tsx` + `home/` (automático) | n/a |
| Piso do conjunto | manifesto `minFiles: 13` | — | os 5 leitores do Conjunto H | `ManifestoSection.tsx` retirado da pasta (12 < 13) → falham os 5 testes que leem o conjunto |

**Risco 3 (guardrails só importam `node:*` e `typescript`):** fonte única = `web/tests/unit/support/home-sources.json` (`page`, `dir`, `minFiles: 13`); leitura inline idêntica em `ui-e-textos.test.ts` e `csp-e-headers.test.ts`, e exportada por `support/home-sources.ts` para os dois `iter005-*` (fora de `guardrails/`). `guardrails-sem-import.test.ts` verde.

Contagem de testes: 757 → **768** (+9 em `lab-export-output.test.ts`, +1 T6a.9, +1 T6b.7; nenhum removido; os reapontados mantêm o nome).

#### Onda 7 — gates e fechamento (HEAD `ec3a9b6` para o código)

- `npm run lint` 0 · `npm run typecheck` 0 · `npm test` **768/768**, piso OK (`src/lib/**` 71/77, 92,16 / 92,03 / 94,05; `src/app/api/**` 21/21, 91,72 / 85,12 / 95,35; motores 99,54/94,12/100, 100/100/100, 100/100/100) · `npm run build` OK (29/29 estáticas) · `npm run check:edge` PASS · `npm run check:migrations` PASS (44).
- **Chunks** (`measure-route-chunks.mjs`, build com o env de placeholder do predeploy), iguais aos de `131499f` e aos de antes da 6b: `/` 13 chunks, 1.143.054 B (gzip 366.101), `jsPDF` 0, `reducedMotion:"user"` 1 (`18m46tu_t71mv.js`, 37.805 B, chunk do `ProductDemo`); `/ferramentas` 13, 994.085 B, 0/0; `/ferramentas/planilha-laboratorial` 15, 1.112.542 B, 0/0; `/ferramentas/controle-de-peso` 13, 1.028.675 B, 0/0; `du -sk .next/static/chunks` 3964. `/auth/login` e `/lab`: não medidas (dinâmicas). Observação: com o env de placeholder o HTML normalizado de `/` tem outro hash (`f1ac955d…`) que o do par antes/depois da 6b, porque o env entra no HTML; a comparação do AC10 usou o mesmo env nos dois builds.
- **E2E grupo `public`** pelos passos do `check:predeploy` (env de placeholder, `PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, porta 3310, `--workers=1`, `--trace off`) com config local **não versionado** (`playwright.local-chromium.config.ts`, apagado depois) que só acrescenta `launchOptions.executablePath: '/opt/pw-browsers/chromium'` e `PLAYWRIGHT_CHANNEL=` vazio: **157 passed, 4 skipped** (os 4 de `auth.spec.ts` por credencial, pré-existentes), igual à referência.
- **AC20:** `supabase/`, `.aiox-core/`, as 3 contidas (`components/ferramentas/*Calculator.tsx`), as páginas de `/ferramentas`, `lib/*-calculator.ts`, `lib/tfg-calculator.ts`, `lib/aki-grading.ts`, `tests/unit/support/characterization/` e `tests/coverage-floor.json`: `git diff --stat 665b1c9 HEAD -- …` vazio. Nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo (só movidos). Nenhuma dependência nova. Fixtures de teste sintéticas (`Pet Sintetico`, `Lab Sintético`), sem PII; nenhum log novo.
- `docs/STATUS.md` (cabeçalho, §1 `main` = `ca43fb8`, branch, gates de 2026-12-03, linha da Sprint 6, `ITER-006.1`/`ITER-006.2`/homologação a redigir) e `docs/README.md` (story e `cortes-iter-006.md`). `graphify update .` rodado (`graphify-out/` ignorado pelo git).

#### Divergências e decisões autônomas (6a, 6b, 7)

1. `[AUTO-DECISION]` **Captura sem commit próprio:** o `cortes-iter-006.md` §2.5 sugere um primeiro commit só com a captura; a instrução desta execução é um commit por onda. → o teste de captura foi escrito e **verificado verde contra `665b1c9`** antes do corte e entrou no commit da 6a (razão: a prova é a execução antes do corte, registrada aqui com os hashes).
2. **`inventario-handlers-de-rota.test.ts` (T6a.10) não existe** no repositório; a exigência equivalente é o `exigirTodosCarregados` do piso (21/21).
3. **Write do editor converteu `'\uFEFF'` em BOM literal** na primeira versão de `export-csv.ts`; detectado pelo `diff` das faixas e refeito copiando as linhas da rota (o arquivo final tem a sequência de escape, como antes).
4. `[AUTO-DECISION]` **Scripts de medição não versionados** (`measure-route-chunks.mjs`, `normalize-home-html.mjs`): o `cortes-iter-006.md` §1.3 recomenda versioná-los em `web/scripts/`, mas nenhum AC exige e não estão na lista de arquivos desta execução; ficam no rascunho de sessão com os sha256 do §1.3 (razão: não acrescentar escopo).
5. **`style={{` por arquivo** passou de 17 para 26 arquivos (ocorrências iguais, 147): efeito esperado do corte; o AC20 limita ocorrências.

#### Pendências abertas pelo @dev (para o dono/@architect/@devops)

- **Coerência `ide.configs` × `ideSync`** no `core-config.yaml`: `github-copilot` e `gemini` estão desligados em `ide.configs`, mas os alvos `ideSync.targets.github-copilot` e `gemini` seguem `enabled: true` (o AC15 só listava `codex/cursor/antigravity/kimi`).
- **`AGENTS.md` da raiz** ainda cita `.codex/skills` e `.codex/agents` (`AGENTS.md:52,55`), pastas removidas na Onda 5 (o AC15 exige diff vazio nele).
- **`check:predeploy` literal só no CI** (Chromium fixado 1228 × 1243 aqui); o @qa/@devops confirma no CI depois do push.
- Stories a redigir pelo @sm: `ITER-006.1`, `ITER-006.2` e a de **homologação das calculadoras contidas** (D1).
- `@qa *qa-gate` (AC22) e push pelo @devops.

## QA Results

**Revisor:** Quinn (@qa) · **Data:** 2026-12-03 · **Base/head:** `ca43fb8..350f85b` (12 commits, branch `claude/epic-babbage-iwn0h6`) · **Gate:** [`docs/qa/gates/ITER-006-limpeza-e-design-system.yml`](../qa/gates/ITER-006-limpeza-e-design-system.yml) · **Modo:** YOLO, revisão independente; CodeRabbit indisponível (só WSL), revisão manual do delta inteiro.

**Veredito: PASS.** Status passa a `Done`: pronto em local/CI; nada em produção; push e PR só pelo @devops com confirmação do dono. Nenhum item bloqueia o push. Hashes: os 3 últimos commits tiveram só o trailer reescrito. Esta story e o STATUS agora citam `4dffcc3` (6a), `ec3a9b6` (6b) e `350f85b` (fechamento).

#### Gates reexecutados pelo @qa (local, Node v22.23.5)

| Gate | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | **768/768**, piso OK (`src/lib/**` 71/77, 92,16/92,03/94,05; `src/app/api/**` 21/21, 91,72/85,12/95,35; motores 99,54/94,12/100, 100/100/100, 100/100/100); `tests/coverage-floor.json` sem diff |
| `npm run build` | exit 0 (env de placeholder do predeploy) |
| `npm run check:edge` · `check:migrations` | PASS · PASS (44, sem mudança) |
| `verify-supply-chain.mjs` · `check:audit` | exit 0 · exit 0 (0 vulnerabilidades no runtime). Lock editado à mão: `npm ci --dry-run` exit 0 (680 pacotes) |
| E2E grupo `public` (passos do `check:predeploy`) | **157 passed / 4 skipped / 0 failed**, com axe, `motion-runtime` 4/4 e `planilha-pdf-download` 1/1 |

**Limitação:** o `check:predeploy` literal não roda aqui (Chromium 1228 fixado × 1243 no sistema). Rodei os mesmos passos com `--trace off` e um config local **não versionado** que só aponta `executablePath`, apagado ao fim. O literal fica para o CI.

#### Equivalência de comportamento (evidência própria)

- **HTML de `/` (AC10):** fiz um build próprio de `4dffcc3`, o commit anterior ao corte, num worktree temporário já removido, e um build do HEAD, os dois com o mesmo env. O HTML normalizado é **idêntico**: sha256 `f1ac955d…` nos dois. O bruto e o `index.rsc` só diferem no `BUILD_ID`, e os chunks das 4 rotas são os mesmos. Conferi também os artefatos do @dev em `6b/`. No código-fonte, comparei o multiconjunto de linhas: só mudam imports, `export`, invólucros e banners.
- **CSV/XLSX (AC9):** os sha256 fixados em `lab-export-output.test.ts` foram conferidos **contra `ca43fb8`**. Rodei os 2 testes "export capturado" na rota monolítica original e os dois deram ok. As faixas `route.ts:219-467` de `ca43fb8` batem com os 3 módulos, fora imports, cabeçalho e `export`.
- **Rota do export:** as linhas `1-217` são idênticas às de `ca43fb8`, fora 3 imports. A ordem se mantém: CSRF → validação → `authorizeClinicalRoute` (membership por clínica) → `consumeClinicalRateLimit` + `Retry-After` → consultas com `clinic_id`. Não há service role nem log novo.
- **`jspdf` no navegador** (script Playwright ad hoc contra o build do HEAD): os chunks do `jspdf` não são pedidos antes do clique. O duplo clique gera 1 download. Com esses chunks abortados, não há download, a mensagem de erro existente aparece e o botão volta habilitado.
- **Chunks (HEAD):** `/` 13 chunks, 1.143.054 B, `reducedMotion` 1 (o do `ProductDemo`). `/ferramentas` 994.085 B, 0/0. A planilha tem 15 chunks e 1.112.542 B, com 0 `jsPDF` (antes: 16, 1.563.160 B, 2). O controle de peso tem 1.028.675 B, 0/0. `/auth/login` e `/lab` não foram medidas (dinâmicas).

#### AC12: guardrails e mutações

- Guardrails `test(` passaram de 171 para **177**. Duas asserções saíram, ambas trocadas por versões mais fortes. Não achei nenhuma asserção verde e cega: as varreduras têm piso (`minFiles` 13, ≥ 100 arquivos, `existsSync`), as negativas sobre conjunto têm positiva e as listas de exceção não apontam para arquivo inexistente. A tabela asserção → arquivo do @dev (T3.1 a T6b.9) confere com o diff.
- **15 mutações próprias, todas detectadas:** M1 `FELINE_REF` em `export-xlsx.ts`; M2 `concluido` em `export-selection.ts`; M3 `.rpc(` em `export-format.ts`; M4 rótulo da creatinina; M5 `\r\n`→`\n` no CSV; M6 `next/headers` em `AboutSection.tsx`; M7 `'use client'` em `SpecialtiesSection.tsx`; M8 logo legado em `AboutSection.tsx`; M9 `accentColor` de baixo contraste; M10 `style` `#7A9BC8` no `artigo-time`; M11 métrica `500+`; M12 `MotionConfig` sem `reducedMotion` no `Toast`; M13 import estático de `jspdf-autotable`; M14 `C:/Users/` num script de design; M15 erro de lint em `scripts/design/remove-bg.mjs`. Sobre a M6: a primeira tentativa foi só um comentário e passou, por desenho, porque o leitor da CSP remove comentários. Refeita com código, foi detectada. Todas as mutações foram desfeitas e a árvore ficou limpa.

#### Remoções, contenção e segurança

- **AC5 (amostra):** a cadeia UI e o `MotionPreferencesProvider` foram provados por `git grep` em `ca43fb8` e por grep e `graphify` no HEAD. As 4 dependências têm 0 import. Os logos originais não têm referência em `src`, manifest, metadata ou MDX. As pastas de IDE não aparecem em CI, `package.json` nem scripts. O diff em `.aiox-core` só toca os campos de IDE do `core-config.yaml`.
- **Diffs vazios:** `supabase/`, `.aiox-core/core`, `constitution.md`, `.claude`, `.github`, `AGENTS.md`, `web/AGENTS.md`, `coverage-floor.json`, `characterization/`, as 3 contidas e suas páginas, os motores, `tfg-calculator.ts`, `aki-grading.ts` e `sitemap.ts`. Invariante 5 intacto (`ClinicalReviewNotice` + `noindex`, fora do sitemap).
- **CSP e segurança:** `style={{` passou de 153 para 147. `<style>`, `dangerouslySetInnerHTML` e `NEXT_PUBLIC_*` não mudaram. O `<script` +1 é só um comentário. Não há `'use client'` novo na home, a CSP híbrida está sem diff e a home tem guardrail de classe B. `console.*` segue em 60. Sem PII e sem segredo.

#### Itens abertos (nenhum bloqueia)

| ID | Sev. | Dono | Item |
|---|---|---|---|
| OBS-001 | low | dono/@architect | `core-config.yaml`: `ide.configs` desliga `github-copilot`/`gemini`, mas os alvos de `ideSync` seguem ligados |
| OBS-002 | low | dono/@architect | `AGENTS.md` da raiz (`:52,55`) ainda cita `.codex/` |
| OBS-003 | low | @dev (futuro) | A varredura de `framer-motion` só pega import estático (`import()`/`require` escapariam) |
| OBS-004 | low | dono | `remove-bg.mjs`/`test-two-color.mjs` com `.catch(console.error)` fora do guardrail; o README cita insumos `public/logo.png`/`logo.svg` ausentes (pré-existente) |
| DOC-001 | low | @qa | Hashes antigos na story e no STATUS: **corrigidos neste gate** |
| DOC-002 | info | @dev | "Imports relativos com `.ts`" só vale entre os módulos (a rota usa `@/`). `cortes-iter-006.md` fora da File List (entrega do @architect, está no Change Log) |

**Não verificável aqui:** o `check:predeploy` literal e o CI remoto (incluindo o Edge Runtime Contract), que só rodam depois do push. Firefox e WebKit também só pelo CI. O bundle foi medido no build local, não em produção.

### Gate Status

Gate: PASS → docs/qa/gates/ITER-006-limpeza-e-design-system.yml

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-03 | 0.1 | Story criada em Draft a partir da Sprint 6 do plano de iteração. Levantamento do estado real em `ca43fb8` (só leitura; sem build, sem Deno, sem `graphify`); divergências do plano registradas; corte proposto (itens 4 e 5 → `ITER-006.1`); decisões D1 a D4 do dono com padrão conservador e D5 a D8 técnicas | @sm (River) |
| 2026-12-03 | 0.2.0 | Validated GO (8,5/10) — Status: Draft → Ready. D8: itens 4 e 5 → `ITER-006.1`; corte do `parse-laudo` (AC11) → `ITER-006.2`. 11 fatos corrigidos (Next 16 sem `First Load JS` → medição por chunks com marcador; `component-adapters.ts`/`capturar` usado pelos testes "depois"; `graphify` cego ao harness; `style={{` em 18 arquivos, teto 145/147; leitores omitidos do `parse-laudo` e `.every` vazio; `Deno.env` em `:34`/`:63`; guardrail de logo lê `page.tsx`; `web/public` 13 arquivos/651.633 B; hex por regex; ambiente sem Docker daemon). ACs 1, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 20, 21, 22, D4, D8, DoD e ondas ajustados; ondas 0, 1, 3, 4a, 6a, 6b liberadas; 2, 4b, 5 condicionadas ao dono | @po (Pax) |
| 2026-12-03 | 0.2.1 | Onda 0 concluída (@architect): `docs/architecture/cortes-iter-006.md` com linha de base medida em `84d24dc` (= `ca43fb8` no código), cortes de `route.ts` e `page.tsx`, tabela do AC12 (Ondas 1, 3, 4a, 4b, 5, 6), D5 e D6, rascunho do `parse-laudo` para a `ITER-006.2` e auditoria de padrões (AC1d). Divergências registradas no doc (seção 8): marcador `reducedMotion:"user"` em `/` = 1 (não 3); HTML de `/` exige normalizar também `/_next/static/media/`; guardrails não podem importar helper compartilhado; scripts de design precisam ajustar a raiz ao mover. Status inalterado (Ready) | @architect (Aria) |
| 2026-12-03 | 0.3.0 | Status: Ready → InProgress (@dev, `*develop` YOLO). Ondas 1, 3, 4a, 4b e 5 concluídas em 6 commits locais (`2722afb`, `42cc6f3`, `6920fa7`, `01449ff`, `49fed4e`, `131499f`), sem push. Onda 2 cancelada (D1); Ondas 6a, 6b e 7 pendentes. Gates: lint, typecheck, test 757/757 com piso, build, check:edge, check:migrations, supply chain e audit verdes; E2E `public` 157 passed / 4 skipped. Divergências no Dev Agent Record | @dev (Dex) |
| 2026-12-03 | 0.4.0 | Status: InProgress → InReview (Ready for Review) (@dev, `*develop` YOLO). Ondas 6a (`4dffcc3`: `route.ts` 467 → 220 linhas, CSV/XLSX idênticos aos capturados antes do corte) e 6b (`ec3a9b6`: `page.tsx` 965 → 54 linhas, 12 arquivos Server em `components/marketing/home/`, HTML normalizado de `/` idêntico, sha256 `e602205d…`) e fechamento de docs (STATUS com `main` = `ca43fb8`, README, graphify). Gates: lint, typecheck, test 768/768 com piso, build, check:edge, check:migrations; E2E `public` 157 passed / 4 skipped. AC12 das Ondas 6a/6b com mutação por guardrail. Sem push; `@qa *qa-gate` pendente | @dev (Dex) |
| 2026-12-03 | 0.5.0 | `@qa *qa-gate` **PASS** (iteração 1). Status: InReview → Done (pronto em local/CI; nada em produção). Gates reexecutados: lint, typecheck, test 768/768 com piso, build, check:edge, check:migrations (44), supply chain, audit, E2E `public` 157/4/0 (config local não versionado; literal no CI). Equivalência com builds próprios: HTML de `/` idêntico (`f1ac955d…`, 4dffcc3 × HEAD); bytes de CSV/XLSX conferidos contra `ca43fb8`. 15 mutações, todas detectadas. 4 observações low (OBS-001 a OBS-004), nenhuma bloqueante. Hashes do @dev corrigidos para `4dffcc3`/`ec3a9b6`/`350f85b` | @qa (Quinn) |
