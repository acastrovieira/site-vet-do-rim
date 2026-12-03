# Cortes e linha de base da ITER-006 (Onda 0)

**Story:** [`docs/stories/ITER-006.limpeza-e-design-system.md`](../stories/ITER-006.limpeza-e-design-system.md) (AC1; Onda 0)
**Autor:** @architect (Aria), 2026-12-03 · **Estado do código medido:** `84d24dc` (= `ca43fb8` + só o arquivo da story; `git diff --name-status ca43fb8 HEAD` lista apenas `A docs/stories/ITER-006.limpeza-e-design-system.md`)
**Ambiente:** Node `v22.23.5`, Next `16.4.5` (Turbopack), `web/node_modules` instalado, `graphify` em `/root/.local/bin`.
**Natureza:** documento de decisão. Nenhum arquivo de `web/src`, `web/tests`, `web/scripts` ou `supabase/` foi alterado na Onda 0.

Decisões do dono já registradas na story e respeitadas aqui: **D1** = as calculadoras contidas ficam (Onda 2 cancelada, AC4 não se aplica; por isso a Onda 2 não aparece neste documento), **D3** e **D4** = remover.

---

## 1. Linha de base (AC1b e AC1c)

### 1.1 Build e chunks por rota pré-renderizada

Método (o Next 16 não imprime mais `First Load JS` nem `size`: `web/node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md:1003`): para cada rota pré-renderizada, os `/_next/static/chunks/*.js` referenciados pelo HTML em `web/.next/server/app/<rota>.html`, soma de bytes sem compressão, soma `gzip -9` (zlib do Node) e quantos chunks contêm cada marcador.

Comandos literais (da raiz do repositório):

```bash
rm -rf web/.next && npm run build                     # EXIT=0; "✓ Compiled successfully", 29/29 páginas estáticas
cd web && node <BASE>/measure-route-chunks.mjs .next  # rotas padrão: / /ferramentas /ferramentas/planilha-laboratorial /ferramentas/controle-de-peso
du -sk .next/static/chunks
```

`<BASE>` = `/tmp/claude-0/-home-user-site-vet-do-rim/483cb22b-6515-5673-a87f-de6a00527e1b/scratchpad/baseline/` (fora do git; ver 1.3). Marcadores: `jsPDF` (código do `jspdf`), `reducedMotion:"user"` (o `MotionConfig` compilado) e, só como referência, a substring solta `reducedMotion` (casa também o núcleo do `framer-motion`).

| Rota (build) | Chunks JS | Bytes | gzip -9 | `jsPDF` | `reducedMotion:"user"` | `reducedMotion` (solto) |
|---|---:|---:|---:|---:|---:|---:|
| `/` (○) | 13 | 1.143.669 | 366.450 | 0 | **1** (`3iykek-hbcu0_.js`, 22.254 B) | 3 |
| `/ferramentas` (○) | 13 | 996.212 | 319.881 | 0 | 1 (o mesmo chunk) | 1 |
| `/ferramentas/planilha-laboratorial` (○) | 16 | **1.563.160** | 499.442 | **2** (`1hizrktxqo7x-.js` 128.558 B; `2vfcc37lyu2gh.js` 418.248 B) | 1 (o mesmo chunk) | 1 |
| `/ferramentas/controle-de-peso` (○) | 13 | 1.030.802 | 330.261 | 0 | 1 (o mesmo chunk) | 1 |
| `/auth/login` (ƒ) | **não medida** | | | | | |
| `/lab` (ƒ) | **não medida** | | | | | |

- `/auth/login` e `/lab` são dinâmicas (`ƒ` no build): não há HTML em `.next/server/app/`. Playwright não foi rodado na Onda 0: ficam **não medidas** (permitido pelo AC1b e pelo AC7).
- `du -sk .next/static/chunks` = **3960** (51 arquivos).
- **Os dois marcadores aparecem na linha de base** (requisito do @po contra medição cega): `jsPDF` em 2 chunks da planilha; `reducedMotion:"user"` em 1 chunk de cada uma das 4 rotas.
- **Reprodutibilidade conferida:** um segundo `rm -rf web/.next && npm run build` sobre o mesmo commit deu números idênticos nas 4 rotas (bytes, gzip e marcadores) e os mesmos nomes de chunk JS.
- **Divergência com a story (Contexto, "Correções do @po", item 2):** o @po registrou "`/` … 3 `reducedMotion`". Com o marcador exato `reducedMotion:"user"` o número é **1**; os 3 são os chunks que contêm a substring solta `reducedMotion` (`267o7zmetgqob.js` 122.421 B, núcleo do `framer-motion` usado pelo `ProductDemo`; `32waf_qbdh1x6.js` 37.745 B; e o de 22.254 B). Para o AC7 vale o marcador exato. Consequência: depois do AC7, o `/` só continua com "ao menos 1" se o chunk do `ProductDemo` passar a conter `reducedMotion:"user"` (ele vai conter, porque o JSX compilado de `<MotionConfig reducedMotion="user">` vira o literal `reducedMotion:"user"`), e o @qa precisa conferir isso no build depois, não presumir.

### 1.2 Contagens que os ACs usam

| Medida | Valor | Comando literal (da raiz) |
|---|---:|---|
| `web/src/app/page.tsx` | **965** linhas | `wc -l web/src/app/page.tsx` |
| `web/src/app/api/lab/export/route.ts` | **467** linhas | `wc -l web/src/app/api/lab/export/route.ts` |
| `supabase/functions/parse-laudo/index.ts` | **981** linhas | `wc -l supabase/functions/parse-laudo/index.ts` |
| Hex em `web/src` (`.ts/.tsx/.css`) | **438** ocorrências (368 linhas) | `grep -rhoE '#[0-9a-fA-F]{3,8}\b' web/src --include=*.ts --include=*.tsx --include=*.css \| wc -l` |
| Hex em `globals.css` / `page.tsx` | **185** / **77** | `grep -oE '#[0-9a-fA-F]{3,8}\b' <arquivo> \| wc -l` (a story cita 181 para `globals.css` com outra regex; o número que vale é o do comando ao lado) |
| `style={{` em `web/src` | **153** em **18** arquivos (82 em `page.tsx`) | `grep -rn "style={{" web/src \| wc -l`; `grep -rl "style={{" web/src \| wc -l` |
| `!important` | **30** ocorrências em **29** linhas, todas em `globals.css` (26 fora do bloco `prefers-reduced-motion` `:820-823`) | `grep -o '!important' web/src/app/globals.css \| wc -l`; `grep -c '!important' web/src/app/globals.css`; fora de `globals.css`: 0 |
| `.git` | **46.133.251 B** (`du -sh` 45M; `size-pack` 43,68 MiB) | `du -sb .git`; `git count-objects -vH` |
| `web/public` rastreado | **24** arquivos, **47.560.139 B** | `git ls-files web/public \| wc -l`; `git ls-files -z web/public \| xargs -0 stat -c %s \| awk '{s+=$1} END {print s}'` |
| 11 logos originais | **46.908.506 B** (47.560.139 − 651.633) | `git ls-files -z web/public/logo \| xargs -0 stat -c '%s %n'` |
| `web/public` esperado após AC13 | 13 arquivos, **651.633 B** | idem, depois da Onda 4b |
| Arquivos rastreados (total) | **1.994** no HEAD (1.993 em `ca43fb8` + a story) | `git ls-files \| wc -l`; `git ls-tree -r --name-only ca43fb8 \| wc -l` |
| `.aiox-core` / `.claude` | 1.147 (12.543.368 B) / 115 (869.758 B) | `git ls-files <dir> \| wc -l` e soma de `stat -c %s` |
| `.agent` / `.antigravity` / `.codex` / `.cursor` / `.kimi` | 31 / 26 / 30 / 13 / 12 = **112** arquivos; 162.574 + 262.272 + 254.184 + 19.715 + 267.159 = **965.904 B** | idem |
| `.github/agents` | 12 arquivos, 21.585 B (fica; D3) | idem |
| Linhas com `console.` em `parse-laudo/*.ts` | `index.ts` **17**; `contracts.ts` 0; `database.types.ts` 0 | `grep -c 'console\.' supabase/functions/parse-laudo/<arquivo>` |
| Gates (medidos nesta sessão em `ca43fb8`, antes da Onda 0) | lint OK, typecheck OK, `npm test` **753/753** com piso OK, build OK | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` |

### 1.3 HTML pré-renderizado de `/` (AC1c) e método de comparação do AC10

Guardado **fora do git** em `/tmp/claude-0/-home-user-site-vet-do-rim/483cb22b-6515-5673-a87f-de6a00527e1b/scratchpad/baseline/` (o diretório de rascunho é de sessão: a Onda 6b recaptura de qualquer forma, ver abaixo):

| Arquivo | sha256 | O que é |
|---|---|---|
| `index.html` (184.337 B) | `bc42d1b423a66ae3d78536a49d10762cc7d4b99c64cbe01fdf677f0d22b233e6` | cópia de `web/.next/server/app/index.html`, build 1 (`BUILD_ID` `up3p1OZEtP1e9fnwRy4_1`) |
| `index.build2.html` | `d092e43e4fa7dc7e48092943c0e1d55af365c4f5b8ed7bdbd3a7386e0d26fbe8` | mesmo commit, build 2 (`BUILD_ID` `TfOSEw1PSb5Frz8WxPLwI`) |
| `index.normalized.html` | `ac0e9ba6d34f76845a2c37bdd58f1cbd15ca63a48be4322dbb2e2855f33ad4a8` | build 1 normalizado (idêntico ao build 2 normalizado) |
| `index.rsc` | `ee08c87ed8bc50d3d6b4a803b621086005c11cea8a0896c751df162e29581e2a` | payload RSC de `/`, build 1 (referência) |
| `measure-route-chunks.mjs` | `980366216304faa76ac3a7d0c4349ffbf0a0ead889170d2fdbe8e93cafcbfc6e` | script de medição da seção 1.1 |
| `normalize-home-html.mjs` | `c092586b2f453bbfaee4fecd240f739225ba7299837a044e35ad09bd0965dbbb` | normalizador abaixo |
| `route-chunks.jsonl`, `build.log`, `build2.log`, `BUILD_ID*` | | saídas brutas |

**Achado que muda o método do AC10:** dois builds do **mesmo** commit geram `index.html` **diferentes** byte a byte: o id de build (1 ocorrência), o nome do chunk CSS (`2h_bflkew8g_n.css` × `27j9y09uceq84.css`) e o hash/ordem das fontes pré-carregadas em `/_next/static/media/*.woff2`. A normalização que a story prevê ("hashes de chunk e id de build") **não basta**: é preciso normalizar também `/_next/static/media/`. Com as três normalizações, os dois builds ficam idênticos (sha256 `ac0e9ba6…` nos dois). Normalizador (17 linhas, guardado no diretório acima):

```js
// node normalize-home-html.mjs <index.html> <BUILD_ID> > saida.html
html = html.split(buildId).join('__BUILD_ID__')
html = html.replace(/\/_next\/static\/chunks\/[A-Za-z0-9_.~-]+\.(js|css)/g, '/_next/static/chunks/__CHUNK__.$1')
html = html.replace(/\/_next\/static\/media\/[A-Za-z0-9_.~-]+\.(woff2|woff|ttf|png|jpg|svg)/g, '/_next/static/media/__MEDIA__.$1')
```

Recomendação ao @dev/@qa: versionar esses dois scripts em `web/scripts/` (cobertos pelo lint; a story sugere `web/scripts/measure-route-chunks.mjs`) na primeira onda que precisar deles, e **recapturar o HTML de `/` no commit imediatamente anterior à Onda 6b** (como a story já determina), comparando normalizado × normalizado. A cópia desta Onda 0 é só referência.

### 1.4 Raio de impacto dos arquivos a remover (0a, AC5)

`graphify update .` rodado (4.003 nós, 9.112 arestas). `graphify affected` e grep pelo nome-base (em `web/src`, `web/tests`, `web/scripts`, `supabase`, `.github`, `package.json` raiz e `web/`, e `docs/` sem `stories/`, `_archive/`, `relatorios/`):

| Alvo (onda) | `graphify affected` | Grep pelo nome-base | Conclusão |
|---|---|---|---|
| `marketing/animated-hero-demo.tsx` (1) | "No affected nodes found" | 0 fora do próprio arquivo | sem consumidor |
| `ui/animated-hero.tsx` (1) | só `animated-hero-demo.tsx:L1/L10` | só `animated-hero-demo.tsx:1` | cadeia morta |
| `ui/button.tsx` (1) | só `animated-hero.tsx:L6/L35` e `animated-hero-demo` | `ui/button` só em `animated-hero.tsx:6` | cadeia morta |
| `lib/utils.ts` (1) | só `button.tsx:L5/L47` e a cadeia | `lib/utils` só em `button.tsx:5` | cadeia morta |
| `ui/PremiumBackground.tsx` (1) | "No affected nodes found" | 0 fora do próprio arquivo | sem consumidor |
| 4 dependências (1, AC3) | n/a | `@radix-ui/react-slot` e `class-variance-authority` só em `button.tsx:2-3`; `clsx`/`tailwind-merge` só em `lib/utils.ts:1-2` | órfãs após AC2 (ver D5 sobre o lock) |
| `providers/MotionPreferencesProvider.tsx` (3) | `app/layout.tsx:L4/L95` | `layout.tsx:4,95,101` e **`tests/unit/guardrails/ui-e-textos.test.ts:85`** | consumidor de teste: reapontar (tabela do AC12, linha T3.1) |
| 8 scripts de design (4a, movidos) | `vectorize-all.mjs` e `generate-icons.js`: "No affected nodes found" | só `scripts-workflows-e2e.test.ts:337-355` e referências cruzadas entre os próprios scripts (`update-logo-component.mjs`, `vectorize-all.mjs`, `generate-icons.js`) | reapontar o guardrail |
| 11 logos originais (4b) | n/a (graphify não indexa imagens) | `Monocromática` e `logo/5.(png\|svg)` só em `ui-e-textos.test.ts` (proibição) e `scripts/vectorize-all.mjs` | sem consumidor de runtime |
| `.antigravity`, `.codex`, `.kimi` (5) | n/a (`.graphifyignore`) | só `scripts-workflows-e2e.test.ts:550-575` | reapontar o guardrail |
| `.agent/`, `.cursor` (5) | n/a | 0 | sem consumidor no código |

O @dev repete as duas provas **na hora** de cada `git rm` (AC5); esta tabela é o retrato da Onda 0, não substitui aquela prova.

---

## 2. Corte de `web/src/app/api/lab/export/route.ts` (AC9)

### 2.1 Estado atual (467 linhas)

| Faixa | Conteúdo |
|---|---|
| `:1-21` | imports |
| `:23-24` | `export const dynamic = 'force-dynamic'`; `export const runtime = 'nodejs'` |
| `:26-36` | comentário de contrato |
| `:37-217` | `GET` (CSRF, parâmetros, autorização, cota, consultas, coleta, ordenação, nome do arquivo, resposta) |
| `:223-239` | `type ExamItem` |
| `:241-248` | `categoryKey` |
| `:253-279` / `:281-287` / `:289-294` | `PARAM_LABELS` / `CATEGORIA_LABELS` / `STATUS_LABELS` |
| `:299-307` / `:309-343` | `escapeCsvCell` / `buildCsv` |
| `:349-357` / `:359-467` | `escapeXml` / `buildXlsx` (com `require('adm-zip')` em `:456-457`) |

### 2.2 Módulos de destino

Convenção de `src/lib/lab/` (verificada): imports relativos com extensão `.ts` (`./reference-values.ts`, `../civil-date.ts`), para os testes de unidade importarem o módulo direto no Node. Nome `export-*.ts` casa com o `src/lib/lab/export-selection.ts` já existente (32 linhas), que **também** entra no conjunto do AC9 (é inofensivo: não tem os textos proibidos).

| Módulo novo | Recebe (faixas de `route.ts` atual) | Exporta | Importa | Tamanho-alvo |
|---|---|---|---|---:|
| `src/lib/lab/export-format.ts` | `:223-239` (`ExamItem`), `:241-248` (`categoryKey`), `:250-294` (os três mapas de rótulo) | `type ExamItem`, `categoryKey`, `PARAM_LABELS`, `CATEGORIA_LABELS`, `STATUS_LABELS` | `getCategoryForLabKey`, `type HemogramaKey` de `./reference-values.ts` | ~80 |
| `src/lib/lab/export-csv.ts` | `:296-343` (`escapeCsvCell`, `buildCsv`) | `escapeCsvCell`, `buildCsv(items, truncationNotice)` | `type ExamItem` e os três mapas de `./export-format.ts` | ~50 |
| `src/lib/lab/export-xlsx.ts` | `:345-467` (`escapeXml`, `buildXlsx`) | `escapeXml`, `buildXlsx(items, petNome, truncationNotice)` | idem; `require('adm-zip')` **dentro** da função, com o mesmo `// eslint-disable-next-line @typescript-eslint/no-require-imports` | ~125 |

Regras do movimento (sem mudança de comportamento):
- Corpo das funções **copiado sem edição**, inclusive as duas diferenças que parecem descuido e são comportamento: no CSV o status cai para `item.status_ref` quando não há rótulo (`:332`), no XLSX cai para `''` (`:395`); e os dois arrays de cabeçalho literais (`:310-322` e `:360-364`). Não "unificar".
- `require('adm-zip')` continua tardio e dentro de `buildXlsx` (o teste `api-handlers-lab.test.ts:370-388` injeta `globalThis.require`; o teste novo do `export-xlsx.ts` precisa fazer o mesmo).
- Nenhum módulo novo faz acesso a dados (`.from(`, `.rpc(`, `createClient`, `createServiceClient`, `consumeClinicalRateLimit`): o guardrail AST de autorização (`rotas-e-autorizacao.test.ts:446`) só enxerga `route.ts`, então consulta movida para `src/lib` escaparia dele. Por isso a coleta (`:121-172`) e as duas consultas **ficam** na rota, e o AC12 ganha uma asserção negativa de "módulo puro" (linha T6a.9 da tabela).

### 2.3 O que fica em `route.ts`

`:1-217` como estão, com três trocas de import: sai `getCategoryForLabKey` de `:14` (fica `type HemogramaKey`, usado em `:133`); entram `buildCsv` de `@/lib/lab/export-csv`, `buildXlsx` de `@/lib/lab/export-xlsx` e `categoryKey`, `type ExamItem` de `@/lib/lab/export-format` (a rota usa o alias `@/`, como já faz). Tamanho estimado **~220 linhas** (≤ 230 do AC9). Ficam, como texto, tudo o que os guardrails procuram em `route.ts`: `consumeClinicalRateLimit` (`:20,74`), `'Retry-After'` (`:81`), `RATE_LIMITED` (`:77`), `.eq('status', EVOLUTION_LAUDO_STATUS)` (`:110`), `observation?.assessment.status` (`:143-147`), `exportTruncationNotice(` (`:119`), `sortExportItemsMostRecentFirst(` (`:174`), **`buildCsv(items, truncationNotice)` (`:191`) e `buildXlsx(items, pet.nome, truncationNotice)` (`:206`) com essa assinatura exata** (lidos por `rotas-e-autorizacao.test.ts:920-927`), `_parcial` (`:185`), `'X-Export-Truncated'` (`:187`). `route.ts` não passa a exportar nada além de `GET`, `dynamic` e `runtime` (`rotas-e-autorizacao.test.ts:432`).

### 2.4 Ordem de chamada que não pode mudar

1. `sec-fetch-site === 'cross-site'` → `recordSecurityEvent` + 403 (`:38-48`), antes de qualquer leitura;
2. leitura e validação de `petId`, `format`, `from`, `to` → 400 (`:50-68`), **antes** de autenticar;
3. `createServerClient()` (`:70`);
4. `authorizeClinicalRoute(supabase, { mutation: false })` → `authorizationFailureJson` (`:72-73`), **antes** da cota;
5. `consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.export)` → 429 com `Retry-After`; `unavailable` → leitura liberada com `X-RateLimit-Policy: degraded-read-only` (`:74-89`);
6. `pets` filtrado por `id` **e** `clinic_id` → 404 (`:92-101`);
7. `laudos_pdf` por `pet_id`, `clinic_id`, `status = EVOLUTION_LAUDO_STATUS`, `created_at` desc, `limit(EXPORT_LAUDO_LIMIT)`, `count: 'exact'` → 500 sem detalhe (`:105-117`);
8. `exportTruncationNotice` (`:119`) → coleta com `isStoredResultadoIA` e filtro de período (`:121-172`) → `sortExportItemsMostRecentFirst` (`:174`) → 404 se vazio (`:176-181`);
9. nome do arquivo e cabeçalhos (`:183-188`) → `buildCsv` (`:190-202`) ou `buildXlsx` (`:204-216`).

Provas que já existem: `api-handlers-lab.test.ts:239-420` (401/403 sem cota, 403 CSRF antes de consulta, 400 antes de autenticar, 404 entre clínicas, CSV com fórmula neutralizada e limite de 200, parcial, 429 sem leitura, degradado, 500, XLSX "PK"); `rotas-e-autorizacao.test.ts:446` (AST: autorização antes de corpo, cota, banco).

### 2.5 Testes novos e piso de cobertura (riscos medidos)

- **Captura antes do corte** (primeiro commit da Onda 6a, ainda sem mexer na rota): teste que chama `GET` pelo harness existente com as fixtures sintéticas de `api-handlers-lab.test.ts:212-235` e guarda (a) o corpo CSV byte a byte e (b) o texto de cada entrada do ZIP do XLSX (`[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/worksheets/sheet1.xml`, `xl/sharedStrings.xml`), não o ZIP inteiro (o ZIP tem data/hora). Depois do corte, o mesmo teste compara `buildCsv`/`buildXlsx` chamados direto com os valores capturados. Incluir um caso com aviso de truncamento e um com `null` em valor/ref/unidade/laboratório.
- **Piso `src/app/api/**`** (medido no `coverage/lcov.info` da linha de base): linhas 2.818/3.050 = 92,39% (piso 91), branches 560/704 = 79,55% (piso 78), funções **52/55 = 94,55% (piso 93)**. As faixas `:218-467` têm 250 linhas e 12 funções, todas executadas, e 27 de 57 branches cobertos. Depois do corte: linhas ≈ 2.568/2.800 = **91,71%**; branches ≈ 533/647 = 82,4%; funções **40/43 = 93,02%** (margem de 0,02 ponto). Passa, mas **qualquer** função nova não executada na rota reprova o piso. A função anônima de `:132` (mapa de `extracao_local.items`) tem **0 execuções**: um teste do export com `extracao_local` (evidência local com `observation`) é a correção natural se o piso apertar e, além disso, cobre o caminho de unidade/referência impressa que hoje não tem teste de comportamento. `tests/coverage-floor.json` não muda (AC9).
- **Piso `src/lib/**`**: branches 2.516/2.740 = 91,82% (piso 90). Se os módulos novos entrarem só com os 27/57 branches de hoje: 2.543/2.797 = **90,92%**. Os testes novos devem cobrir os branches hoje não cobertos (linhas do `route.ts` atual sem execução de branch: `:243-246` (categorias de `categoryKey`), `:300` (célula `null`), `:325-335` (campos `null` no CSV), `:388-402` (`null` e truncamento no XLSX), `:425` (fallback do nome da aba)).

---

## 3. Corte de `web/src/app/page.tsx` (AC10)

### 3.1 Estado atual (965 linhas; Server Component)

`page.tsx` não tem `'use client'`, nem `onClick`/`useState` (grep). Estrutura: imports `:1-23`; `metadata` `:25-30`; `organizationSchema` `:32-40`; `especialidades` `:42-75`; `diferenciais` `:77-84`; `artigosFeatured` `:86-120`; `SectionHeading` `:122-165`; `HomePage` `:170-965`, que monta `<StaticDocumentTheme>` (`:173`), o JSON-LD (`:174-177`), `<Header />` (`:178`), `<main id="main-content">` (`:180-960`) com 10 seções e `<Footer />` (`:962`).

Contagens por faixa (comando: `sed -n a,bp web/src/app/page.tsx` + os greps da 1.2):

| Seção | Faixa | Linhas | hex | `style={{` | Usa |
|---|---|---:|---:|---:|---|
| topo (dados, `SectionHeading`) | `:1-181` | 181 | 14 | 0 | `accentColor/accentBg` (`:95-96,106-107,117-118`) |
| Hero | `:182-390` | 209 | 18 | 21 | `Link`×2, `Image` (`:345`), `ArrowRight`, `BookOpen`, `Sparkles` |
| Princípios | `:391-403` | 13 | 1 | 1 | `PracticePrinciples` (Server) |
| Especialidades | `:404-455` | 52 | 2 | 4 | `SectionHeading`, `especialidades` |
| Demo | `:456-487` | 32 | 2 | 2 | `SectionHeading`, `ProductDemo` (Client) |
| Ferramentas | `:488-522` | 35 | 2 | 2 | `SectionHeading`, `FerramentasShowcase` (Client), `Link`, `ArrowRight` |
| Sobre | `:523-675` | 153 | 21 | 22 | `Image` (`:555`), `Link`, `ArrowRight`, `diferenciais` |
| Evidência pública | `:676-696` | 21 | 2 | 1 | `SectionHeading` com "Compromissos públicos verificáveis" (`:689`), `PublicEvidenceCommitments` (Server) |
| Artigos | `:697-808` | 112 | 7 | 11 | `artigosFeatured`, `Link`×2, `ArrowRight`, `artigo-time` (`:779`), `className="artigo-cta ` (`:794`) |
| Manifesto | `:809-862` | 54 | 4 | 11 | `Image` (`:815`) |
| CTA final | `:863-959` | 97 | 4 | 7 | `Image`×2 (`/logo/symbol-gold.webp` `:879`; `:923`), `Link`×2, `ArrowRight` |
| fim | `:960-965` | 6 | 0 | 0 | |
| **Total** | | 965 | **77** | **82** | |

### 3.2 Destino (pasta `web/src/components/marketing/home/`)

`[AUTO-DECISION]` Pasta: `src/components/marketing/home/` e **não** `src/app/_home/` (razão: é a primeira opção do AC10; mantém a home junto dos componentes de marketing que ela já usa; `_home` funcionaria (pastas privadas saem do roteamento, `web/node_modules/next/dist/docs/01-app/01-getting-started/02-project-structure.md:257-261`) mas poria componentes dentro de `src/app`, que é varrido por `iter003-csp-hybrid.test.ts:149-164` e pela varredura de alcance de `referencias-clinicas.test.ts:136-153`, sem ganho).

| Arquivo | Recebe | Tipo | Exporta | Tamanho-alvo |
|---|---|---|---|---:|
| `home-data.ts` | `:32-120` (`organizationSchema`, `especialidades`, `diferenciais`, `artigosFeatured`) **com os literais `accentColor: '#…',\n    accentBg: '#…'` intactos** | módulo de dados (sem JSX) | as 4 constantes | ~95 |
| `SectionHeading.tsx` | `:122-165` | Server | `SectionHeading` | ~48 |
| `HeroSection.tsx` | `:182-389` | Server | `HeroSection` | ~215 |
| `PrinciplesSection.tsx` | `:391-402` | Server | `PrinciplesSection` | ~18 |
| `SpecialtiesSection.tsx` | `:404-454` | Server | `SpecialtiesSection` | ~58 |
| `DemoSection.tsx` | `:456-486` | Server (renderiza o Client `ProductDemo`) | `DemoSection` | ~38 |
| `ToolsSection.tsx` | `:488-521` | Server (renderiza o Client `FerramentasShowcase`) | `ToolsSection` | ~42 |
| `AboutSection.tsx` | `:523-674` | Server | `AboutSection` | ~160 |
| `EvidenceSection.tsx` | `:676-695` | Server | `EvidenceSection` | ~27 |
| `ArticlesSection.tsx` | `:697-807` | Server | `ArticlesSection` | ~118 |
| `ManifestoSection.tsx` | `:809-861` | Server | `ManifestoSection` | ~58 |
| `FinalCtaSection.tsx` | `:863-958` | Server | `FinalCtaSection` | ~103 |

**`'use client'`: nenhum novo (12 arquivos Server).** Justificativa por arquivo: nenhuma das faixas usa estado, efeito, evento ou API de navegador (grep sem `onClick`, `useState`, `useEffect`); a interatividade da home já vive em Client Components existentes que **continuam** sendo a fronteira: `ProductDemo.tsx:1`, `FerramentasShowcase.tsx:1` e `Header.tsx:1` têm `'use client'`; `AnimatedStats.tsx`, `TestimonialsCarousel.tsx` e `Footer.tsx` não têm. Marcar uma seção como Client (a) moveria o JSX dela e de tudo o que importa para o JavaScript do cliente (sobe os chunks de `/`, contra o AC10 e a linha de base 1.1), (b) quebraria em tempo de build ou de execução, porque `especialidades`/`diferenciais`/`artigosFeatured` carregam **componentes de ícone** (`FlaskConical`, `Shield` etc.) como valores, que não são serializáveis como props de Server para Client (`web/node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md:298`), e (c) mudaria o payload RSC. `next/image` e `next/link` funcionam em Server Components como hoje.

**O que fica em `page.tsx` (~60 linhas, ≤ 150):** imports; `export const metadata` (`:25-30`, obrigatório na página); `HomePage` com exatamente esta composição, nesta ordem: `<StaticDocumentTheme>` → `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }} />` → `<Header />` → `<main id="main-content">` → Hero, Princípios, Especialidades, Demo, Ferramentas, Sobre, Evidência, Artigos, Manifesto, CTA final → `</main>` → `<Footer />` → `</StaticDocumentTheme>`.

- `[AUTO-DECISION]` **O elemento `<script … dangerouslySetInnerHTML>` do JSON-LD fica em `page.tsx`; só o objeto `organizationSchema` vai para `home-data.ts`** (razão: o AC10 pede "dados e JSON-LD para um módulo próprio", o AC20 proíbe `dangerouslySetInnerHTML` novo e a contagem por arquivo é o jeito de o @qa conferir; mover o elemento faria o uso "aparecer" num arquivo novo sem ganho; o dado é que é JSON-LD, a renderização é da página). Trade-off: `page.tsx` segue com 1 `dangerouslySetInnerHTML` (o mesmo de hoje).
- **`<StaticDocumentTheme>` tem de ficar em `page.tsx`:** o inventário da CSP híbrida lê só a página e a cadeia de layouts e exige `<StaticDocumentTheme\b` para rota classe B (`iter003-csp-hybrid.test.ts:186-206`; cópia textual em `csp-e-headers.test.ts:188-206`; o layout raiz não pode tê-lo, `csp-e-headers.test.ts:190-191`).
- Nenhum `headers()`/`cookies()` novo (a página é ○ estática; um `headers()` numa seção tornaria `/` dinâmica e não haveria HTML para o AC10).
- `style={{` e hex **só se movem**: 82 e 77 no total da home antes e depois (somar `page.tsx` + pasta `home/`).

### 3.3 Helper de leitura do conjunto da home (exigência do AC10) e restrição dos guardrails

**Restrição verificada:** arquivos em `tests/unit/guardrails/` **não podem importar** nada além de `node:*` e `typescript` (`guardrails-sem-import.test.ts:14,50-56`). Logo, `ui-e-textos.test.ts` e `csp-e-headers.test.ts` (guardrails) **não podem** importar um helper de `tests/unit/support/`, enquanto `iter005-contraste-dourado.test.ts` e `iter005-contraste-texto.test.ts` (fora de `guardrails/`) podem (já importam `./support/contrast.ts`, `iter005-contraste-dourado.test.ts:9`). Um "helper único" em código é impossível sem violar o AC6 da `ITER-004`.

`[AUTO-DECISION]` **A fonte única é um manifesto de dados**, `web/tests/unit/support/home-sources.json`, com `{ "page": "src/app/page.tsx", "dir": "src/components/marketing/home", "minFiles": 13 }`, lido por `readFileSync` (permitido em guardrail) por duas implementações mínimas e idênticas da mesma regra (`page` + todos os `.ts/.tsx` de `dir`, recursivo, ordenados; falha se `< minFiles`): uma inline em cada guardrail que precisar e uma exportada por `tests/unit/support/home-sources.ts` para os testes `iter005-*` (razão: o conjunto é descoberto por `readdirSync`, então uma seção nova entra sozinha; o piso `minFiles` = 1 + 12 impede conjunto vazio ou pasta renomeada; o JSON garante que as duas leituras usam a mesma definição). Alternativa rejeitada: lista nominal de arquivos (deixa arquivo novo fora da verificação). Alternativa rejeitada: mover os guardrails para fora de `guardrails/` (perde a regra de não executar código).

Asserções positivas que **têm** de casar em algum arquivo do conjunto (senão as negativas ficam verdes e cegas): `Compromissos públicos verificáveis` (vai para `EvidenceSection.tsx`), a extração `accentColor: '(#…)',\s*accentBg: '(#…)'` com `>= 3` casamentos (vai para `home-data.ts`), `className="artigo-cta ` (vai para `ArticlesSection.tsx`), e `<StaticDocumentTheme\b` (fica em `page.tsx`).

---

## 4. Tabela do AC12: asserção → arquivo lido antes → arquivo lido depois

Escopo: **todo** teste em `web/tests/` (e os dois scripts de gate que leem por texto) que lê por caminho ou por trecho um arquivo que as Ondas 1, 3, 4a, 4b, 5 e 6 cortam, movem ou removem. Onda 2 fora (cancelada). Sinal: **(+)** asserção positiva (`match`/`includes`/`ok`), **(−)** negativa (`doesNotMatch`, `.every`, listas). "Conjunto H" = `page.tsx` + `src/components/marketing/home/**` pelo manifesto da 3.3. "Conjunto E" = `route.ts` + `src/lib/lab/export-*.ts` (4 arquivos: `export-selection.ts`, `export-format.ts`, `export-csv.ts`, `export-xlsx.ts`), lido por uma lista que **falha se algum dos 4 não existir** (`existsSync`) para não rodar sobre conjunto menor.

### Onda 1 — código morto e dependências

| # | Teste | Asserção | Antes | Depois | Observação |
|---|---|---|---|---|---|
| T1.1 | (nenhum) | nenhum teste lê os 5 arquivos por caminho ou trecho (grep da 1.4) | — | — | só varreduras por diretório os incluem hoje (`csp-e-headers.test.ts:106` ADV-07 em `src`; `iter005-contraste-gradiente.test.ts:29-39` em `src`; `field-e-graficos.test.ts:45` e `iris-e-funil.test.ts:46` em `src/components`): o conjunto encolhe 5 arquivos e segue não vazio (ADV-07 exige `usages >= 5`, `csp-e-headers.test.ts:134`, e as 5 `<Image>` da home continuam em `src`) |
| T1.2 | `scripts-workflows-e2e.test.ts:319,592,604,622` | (+) leem `web/package.json`, mas só `scripts` | `package.json` | `package.json` | a remoção das 4 dependências não toca essas asserções; a prova do AC3 é `verify-supply-chain.mjs` + `check:audit` |

### Onda 3 — `jspdf` e `MotionConfig`

| # | Teste | Asserção | Antes | Depois | Como não ficar cego · mutação |
|---|---|---|---|---|---|
| T3.1 | `ui-e-textos.test.ts:79-102` | (+) `<MotionConfig reducedMotion="user">` (`:101`) | `providers/MotionPreferencesProvider.tsx` (`:85`) | `marketing/ProductDemo.tsx` **e** `ui/Toast.tsx` (cada um) | + asserção nova: todo arquivo de `src` que importa `framer-motion` contém `<MotionConfig reducedMotion="user">`, com piso `importadores >= 2` e autoteste da regex de import numa amostra sintética. Mutação: tirar o `MotionConfig` do `Toast.tsx` → falha |
| T3.2 | `ui-e-textos.test.ts:79-102` | (+) `clearInterval`, `performance.now()`, `playing && canAnimate` em `ProductDemo.tsx`; (+) 5 trechos de `useMotionActivity.ts` | os mesmos arquivos | os mesmos arquivos | só o envoltório muda; texto fica |
| T3.3 | `ui-e-textos.test.ts:105-118` | (+) `Demonstração ilustrativa com dados fictícios` em `ProductDemo.tsx` | `ProductDemo.tsx` | `ProductDemo.tsx` | sem mudança |
| T3.4 | `ui-e-textos.test.ts:425-441` | (+) `dark:` em 9 arquivos da planilha, inclusive `FreeEvolutionTable.tsx` (`:433`) e `FreeDashboard.tsx` | os mesmos | os mesmos | se o `import()` do `jspdf` for para `FreeEvolutionTable.tsx`, o arquivo continua tendo `dark:` |
| T3.5 | `csp-e-headers.test.ts:188-206` e `iter003-csp-hybrid.test.ts:186-206` | (−) layout raiz sem `next/headers\|headers()\|x-nonce\|ThemeProvider\|DocumentTheme`; cadeia de layouts para cada página | `app/layout.tsx` | `app/layout.tsx` | o arquivo é o mesmo (só perde o provedor): não fica cego |
| T3.6 | (novo, AC6) | (−) nenhum `import … from 'jspdf'`/`'jspdf-autotable'` estático em `src` | — | todo `src` (varredura) | piso de arquivos varridos e autoteste da regex com amostra sintética de import estático (exigência do AC6). Mutação: reintroduzir `import jsPDF from 'jspdf'` em `pdf-export.ts` → falha |
| T3.7 | `lab-free-integrity.test.ts:8` | importa `src/lib/lab-free/pdf-table.ts` | `pdf-table.ts` | `pdf-table.ts` | `pdf-table.ts` sem diff (AC6) |
| T3.8 | E2E `motion-runtime.spec.ts`, `accessibility-navigation.spec.ts` | comportamento em `/` com e sem `reducedMotion` | runtime | runtime | rede de segurança de comportamento |

### Onda 4a — scripts de design para `web/scripts/design/`

| # | Teste | Asserção | Antes | Depois | Como não ficar cego · mutação |
|---|---|---|---|---|---|
| T4a.1 | `scripts-workflows-e2e.test.ts:337-355` | (−) sem `.catch(console.error)` e sem `C:/Users/` em 5 scripts; (−) sem `unlink(\|rm(` em `generate-assets-from-symbol.mjs`; (−) sem `copyFileSync…favicon.ico` e (+) `Kept existing favicon.ico unchanged` em `generate-icons.js` | `web/scripts/{generate-assets-from-symbol,generate-favicon,vectorize,vectorize-all,update-logo-component}.mjs`, `generate-icons.js` | `web/scripts/design/` (mesmos 6) | `scriptsRoot` passa a `scripts/design` e o teste faz `existsSync` dos 6 antes de ler (AC14). Pode estender as negativas a `remove-bg.mjs` e `test-two-color.mjs` (só reforça). Mutação: escrever `.catch(console.error)` em `design/vectorize.mjs` → falha |
| T4a.2 | `scripts-workflows-e2e.test.ts:620-628` | (+) `lint` = `eslint src/ scripts/ tests/`; exatamente um `"off"` no `eslint.config.mjs`, para `scripts/**/*.js` e `scripts/**/*.cjs` | `package.json`, `eslint.config.mjs` | os mesmos, **sem diff** | `scripts/design/` já é coberto pelo `scripts/` e pelo glob `**` (`eslint.config.mjs:12`); `generate-icons.js` (CommonJS) segue sob o override. Mutação do AC14: erro de lint num script movido → `npm run lint` falha |

### Onda 4b — logos originais

| # | Teste | Asserção | Antes | Depois | Observação |
|---|---|---|---|---|---|
| T4b.1 | `ui-e-textos.test.ts:120-149` | (−) nenhuma das 4 fontes cita `/logo/5.png`, `/logo/Monocromática - Dourada.png`, `- Fundo Escuro.png`; (+) os 3 WebP existem com ≤ 100.000 B; (+) `symbol-gold.webp … loading="eager"` no `Footer.tsx` | `VetDoRimLogo.tsx`, `Header.tsx`, `Footer.tsx`, `src/app/page.tsx` | os mesmos (Onda 4b não muda o teste, AC8) | a extensão para o Conjunto H é da Onda 6b (T6b.4) |
| T4b.2 | (novo, AC13) | (−) `public/logo/` só `.webp` ≤ 100.000 B | — | `web/public/logo/` | piso: exatamente os 3 WebP. Mutação: copiar um `.png` para `public/logo/` → falha |

### Onda 5 — pastas de outras IDEs

| # | Teste | Asserção | Antes | Depois | Como não ficar cego |
|---|---|---|---|---|---|
| T5.1 | `scripts-workflows-e2e.test.ts:550-575` | (+) cada wrapper cita `docs/architecture/command-authority-matrix.md`; (+) a matriz diz que só o @devops faz `git push` e "não autoriza ações remotas" | 12 wrappers: `.antigravity/agents/{pm,po,sm}.md`, `.claude/skills/AIOX/agents/{pm,po,sm}/SKILL.md`, `.codex/agents/{pm,po,sm}.md`, `.kimi/skills/aiox-{pm,po,sm}/SKILL.md` | só `.claude/skills/AIOX/agents/{pm,po,sm}/SKILL.md` | `readFileSync` já falha se um arquivo faltar; manter `wrappers.length === 3` explícito e as asserções da matriz intactas. Mutação: tirar a citação da matriz de `.claude/skills/AIOX/agents/po/SKILL.md` → falha |
| T5.2 | (nenhum) | nenhum teste lê `core-config.yaml`, `.graphifyignore` ou o `.gitignore` da raiz (o de `:607` é `web/.gitignore`) | — | — | gates `verify-supply-chain.mjs:19-20` e `verify-dependency-audit.mjs:133-139` leem `.aiox-core/`, que não muda |

### Onda 6a — `api/lab/export/route.ts`

| # | Teste | Asserção | Antes | Depois | Como não ficar cego · mutação |
|---|---|---|---|---|---|
| T6a.1 | `sql-e-migrations.test.ts:18-31` | (−) `CANINE_REF\|FELINE_REF\|getRefForSpecies` | `route.ts` | **Conjunto E** (cada arquivo) | mutação: `getRefForSpecies` num comentário de `export-csv.ts` → falha |
| T6a.2 | `sql-e-migrations.test.ts:18-31` | (+) `observation\?\.assessment\.status` | `route.ts` | `route.ts` (a coleta fica, `:143-147`) | — |
| T6a.3 | `rotas-e-autorizacao.test.ts:586-598` | (+) `.eq('status', EVOLUTION_LAUDO_STATUS)` | `route.ts` | `route.ts` (`:110`) | — |
| T6a.4 | `rotas-e-autorizacao.test.ts:597` | (−) `status === 'concluido'\|.eq('status', 'concluido')\|aguardando_revisao' \|\|` | `route.ts` | **Conjunto E** | mutação: `status === 'concluido'` em `export-format.ts` → falha |
| T6a.5 | `rotas-e-autorizacao.test.ts:914-927` | (+) `exportTruncationNotice(`, `sortExportItemsMostRecentFirst(`, `buildCsv(items, truncationNotice)`, `buildXlsx(items, pet.nome, truncationNotice)`, `_parcial`, `'X-Export-Truncated'` | `route.ts` | `route.ts` | as chamadas ficam com a mesma assinatura (2.3) |
| T6a.6 | `scripts-workflows-e2e.test.ts:496-508` | (+) `consumeClinicalRateLimit`, `Retry-After`, `RATE_LIMITED` | `route.ts` | `route.ts` | — |
| T6a.7 | `scripts/verify-sprint-3-safety.mjs:7-18` | (+) `consumeClinicalRateLimit` e `'Retry-After'` no texto | `route.ts` | `route.ts` (sem mudar o script, AC9) | — |
| T6a.8 | `rotas-e-autorizacao.test.ts:424,432,446,468` | inventário AST: rota classificada; só `export function GET`; autorização antes de corpo/cota/banco/service role; sem service role | `route.ts` | `route.ts` | o AST só vê `route.ts`: por isso as consultas não saem da rota |
| T6a.9 | (novo, AC9/AC12) | (−) módulos `src/lib/lab/export-{format,csv,xlsx}.ts` sem `\.from\(\|\.rpc\(\|createClient\|createServiceClient\|consumeClinicalRateLimit\|supabase` | — | os 3 módulos novos | fecha a brecha da T6a.8. Mutação: `supabase.from('pets')` em `export-xlsx.ts` → falha |
| T6a.10 | `inventario-handlers-de-rota.test.ts:81-133` | rota importada e executada por teste | `route.ts` (via `api-handlers-lab.test.ts:36`) | o mesmo | — |
| T6a.11 | `api-handlers-lab.test.ts:239-420` | comportamento (401/403/404/400/429/500/CSV/XLSX) | importa `route.ts` | o mesmo, **sem alterar valor esperado** | + teste novo de saída capturada (2.5) |

### Onda 6b — `app/page.tsx`

| # | Teste | Asserção | Antes | Depois | Como não ficar cego · mutação |
|---|---|---|---|---|---|
| T6b.1 | `ui-e-textos.test.ts:105-118` | (−) sem `500+\|98%\|Histórias reais\|Ana Paula S.\|Carlos Menezes\|Rodrigo Almeida` e sem as 3 frases de depoimento (`/i`) em `[home, AnimatedStats, TestimonialsCarousel]` | `page.tsx` + 2 | **Conjunto H** + os mesmos 2 | mutação: `98%` em `HeroSection.tsx` → falha |
| T6b.2 | `ui-e-textos.test.ts:114` | (+) `Compromissos públicos verificáveis` | `page.tsx` | Conjunto H (casa em `EvidenceSection.tsx`) | positiva obrigatória do helper |
| T6b.3 | `ui-e-textos.test.ts:115-117` | (+) `Decisão clínica humana` (`AnimatedStats.tsx`), `Indicadores com metodologia` (`TestimonialsCarousel.tsx`), `Demonstração ilustrativa…` (`ProductDemo.tsx`) | os mesmos | os mesmos | sem mudança |
| T6b.4 | `ui-e-textos.test.ts:120-149` | (−) logos legados nas fontes de logo | `VetDoRimLogo.tsx`, `Header.tsx`, `Footer.tsx`, `page.tsx` | os 3 + **Conjunto H** (AC8) | mutação: `/logo/5.png` em `FinalCtaSection.tsx` → falha |
| T6b.5 | `iter005-contraste-dourado.test.ts:88-107` | (+) `accentColor: '(#…)',\s*accentBg: '(#…)'` com `>= 3`; contraste de cada par ≥ 4,5:1; (+) `className="artigo-cta ` | `page.tsx` | Conjunto H (via `support/home-sources.ts`) | a regex exige a vírgula e o `accentBg` na sequência: `home-data.ts` mantém o formato de `:95-96`. Mutação: trocar um `accentColor` por `#C8A97A` → falha de contraste |
| T6b.6 | `iter005-contraste-texto.test.ts:145-147` | (−) `artigo-time[^>]*style=\{\{\s*color:\s*'#7A9BC8'` | `page.tsx` | Conjunto H | mutação: o `style` antigo em `ArticlesSection.tsx` → falha |
| T6b.7 | `iter003-csp-hybrid.test.ts:186-206` e `csp-e-headers.test.ts:188-206` | (+) `<StaticDocumentTheme\b` na página/layouts; (−) `NonceDocumentTheme\|x-nonce\|headers()` | `page.tsx` + layouts | `page.tsx` + layouts (**`StaticDocumentTheme` fica em `page.tsx`**) | **brecha:** a negativa não vê a pasta `home/`. Asserção nova num guardrail (`csp-e-headers.test.ts`): Conjunto H sem `next/headers\|headers\(\)\|cookies\(\)\|x-nonce\|NonceDocumentTheme` e sem `'use client'` em `home/`. Mutação: `import { headers } from 'next/headers'` em `AboutSection.tsx` → falha |
| T6b.8 | `csp-e-headers.test.ts:106-135` | ADV-07: `<Image>` com `src` literal local; `usages >= 5` | todo `src` | todo `src` | as 5 `<Image>` vão para `home/` com `src` literal e `import Image from 'next/image'` em cada arquivo (a regex exige o import no arquivo) |
| T6b.9 | varreduras por diretório: `iris-e-funil.test.ts:46` (atraso artificial em `src/components` + `src/app`), `field-e-graficos.test.ts:45` (`Field` local em `src/components`), `iter005-contraste-gradiente.test.ts:29-39` (classes de gradiente em `src`), `referencias-clinicas.test.ts:136-153` (alcance a partir das páginas) | (−) | `page.tsx` | `page.tsx` + `home/` (já dentro das varreduras) | não ficam cegas: passam a varrer os arquivos novos automaticamente |
| T6b.10 | E2E `motion-runtime.spec.ts`, `public-smoke`, `seo-metadata`, `accessibility-axe.spec.ts` | comportamento de `/` (`data-demo-scene`, `data-practice-principles`, metadata, axe 2 temas) | runtime | runtime | rede de segurança; a prova principal é o HTML normalizado idêntico (1.3) |

Contagem de testes de guardrail: nenhuma linha acima remove teste; T3.1, T3.6, T4b.2, T6a.9 e T6b.7 acrescentam asserções. O AC12 exige que o número não caia.

---

## 5. D5 e D6

### D5 — dependências órfãs: **remover as 4; manter `sharp`**

- **Remover** `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge` (`web/package.json:43,49,50,65`) num commit só delas, depois do AC2. Prova: uso único na cadeia morta (1.4).
- **Atenção ao lock:** `npm ls` mostra `clsx@2.1.1` também como dependência transitiva de `recharts@3.8.1` e de `class-variance-authority`. Depois do `npm uninstall`, `node_modules/clsx` **continua** no `package-lock.json` (via `recharts`); some só da lista de dependências diretas. O critério de "zero uso" do AC3 é o grep em `src`, `tests`, `scripts`, não a ausência no lock.
- **Manter `sharp`** (`web/package.json:64`, pinado `0.35.5`): (1) `overrides` tem `"sharp": "$sharp"` (`web/package.json:85`), referência que o npm só aceita para dependência **direta**: tirar `sharp` exigiria mexer também no override; (2) `next@16.4.5` declara `sharp ^0.35.5` como `optionalDependency` (otimização de imagem do `next/image` quando auto-hospedado com `next start`); o pino direto + override é o que mantém a versão auditada; (3) os scripts de design usam `sharp`. Custo de manter: zero no JavaScript do cliente (é só de servidor/build). Trade-off: um pacote nativo a mais em `npm ci`; a story já põe "remover `sharp`" fora de escopo.

### D6 — onde fica o `MotionConfig`: **dentro de cada um dos dois consumidores vivos**

Decisão: `<MotionConfig reducedMotion="user">` (a) em `ProductDemo.tsx`, envolvendo a raiz do JSX retornado por `export function ProductDemo()` (`:375`); (b) em `Toast.tsx`, envolvendo **só** o bloco `<AnimatePresence mode="sync">…</AnimatePresence>` dentro de `ToastProvider` (`:204-208`), não o `{children}` (o resto do `/lab` não usa `framer-motion`). `MotionPreferencesProvider.tsx` é removido e `layout.tsx:4,95,101` perde o import e o envoltório.

- Por que funciona sem mudar o HTML: `MotionConfig` é provedor de contexto, não renderiza elemento; o HTML de `/` não muda por causa dele.
- Efeito medido esperado: o chunk `3iykek-hbcu0_.js` (22.254 B) sai de `/ferramentas`, da planilha e do controle de peso (0 `reducedMotion:"user"` depois); em `/`, o marcador passa a vir do chunk do `ProductDemo` (conferir no build, 1.1).
- Alternativas rejeitadas: (B) um wrapper compartilhado `MotionScope` importado pelos dois: centraliza a configuração, mas o guardrail do AC7 pede o literal em cada importador de `framer-motion`, e o wrapper seria ele mesmo um terceiro importador; (C) `useReducedMotion()` e lógica manual em cada animação: mais código e risco de mudar comportamento; (D) manter o provedor raiz só nas rotas que precisam (layout de segmento): `/` não tem layout próprio e criaria um layout novo na raiz da home, mexendo no inventário da CSP. Ordem com a `ITER-005.1`: ela parte do `Toast.tsx` já envolvido (a story já registra).

---

## 6. Rascunho do corte de `parse-laudo/index.ts` (insumo da `ITER-006.2`, **só documento**)

`supabase/functions/` fica com diff vazio na `ITER-006`. Regras herdadas da story: só arquivos irmãos em `supabase/functions/parse-laudo/` importados por `./x.ts`; `deno.json` e `deno.lock` sem diff; ordem de chamadas e mensagens de log idênticas; prova de tipagem/empacotamento **antes** do gate (Deno local, docker com daemon, ou CI de branch de trabalho pelo @devops).

### 6.1 Proposta de módulos

| Módulo | Recebe (faixas atuais de `index.ts`) | Observação |
|---|---|---|
| `responses.ts` | `ok`, `unauthorized`, `forbidden`, `authorizationUnavailable`, `methodNotAllowed` (`:69-107`); `respond` (`:551-556`); `handleClaimRpcError` (`:558-572`, leva 2 linhas `console.`) | **`rateLimited` fica** em `index.ts` (`verify-sprint-3-safety.mjs:25` exige `function rateLimited(` no texto de `index.ts`) |
| `prompts.ts` | `PROMPT_VERSION` (`:48`, literal `const PROMPT_VERSION = "2026-08-29.1"` intacto), `HEMOGRAMA_SCHEMA` (`:235-336`), `SYSTEM_PROMPT` (`:338`), `EXTRACTION_ONLY_SYSTEM_PROMPT` (`:345`), `NEUTRAL_INTERPRETATION` (`:348-353`), `EXTRACTION_ONLY_SCHEMA` (`:356-366`), o comentário de `:50-62`, e uma função pura `requestContract(interpretation: boolean)` que devolve `{ schema, systemPrompt }` | **sem `Deno.env`** |
| `providers.ts` | `toGeminiSchema`, `geminiType`, `callGemini`, `callOpenAI` (`:376-545`), recebendo o contrato por parâmetro (`callGeminiWith(contract, …)`); leva as 2 linhas `console.warn(... event=provider_retry)` (`:482,543`) | |
| `provenance.ts` | `isPdf` (`:145-149`), `arrayBufferToBase64` (`:171-181`), `sha256Hex` (`:183-186`), `buildProvenance` (`:188-232`, leva `console.error("[parse-laudo] event=provenance_size_limit")`), importando `PROMPT_VERSION` e `HEMOGRAMA_SCHEMA` de `./prompts.ts` para manter os textos `prompt_version: PROMPT_VERSION`, `schema_name: HEMOGRAMA_SCHEMA.name`, `schema_version: HEMOGRAMA_SCHEMA.version`, `pdf_sha256: input.pdfSha256`, `pdf_bytes: input.pdfBytes` | `interpretation_requested` passa a vir de `input.interpretationRequested` (hoje lê `REQUEST_INTERPRETATION`, `:213,227`); nenhum guardrail lê esse trecho |
| `classify.ts` (ou junto de `providers.ts`) | `classifyUnknown` (`:155-169`) | puro |

**Fica em `index.ts`:** imports; `ALLOWED_ORIGINS` com a leitura de `Deno.env` em tempo de módulo (`:33-35`); constantes `:36-41`; o `Map` `extractionRateBuckets` (`:42`, estado de módulo, não duplicar); `REQUEST_INTERPRETATION = Deno.env.get(...)` (`:63`) e `const REQUEST_CONTRACT = requestContract(REQUEST_INTERPRETATION)` também em tempo de módulo (mesmo momento de leitura de hoje, `:373-374`); `isExtractionRateLimited` e `rateLimited` (`:108-143`); dois invólucros locais `callGemini(apiKey, model, base64Pdf, fileName, deadline)` e `callOpenAI(…)` que chamam `providers.ts` com `REQUEST_CONTRACT`, para manter **o texto das chamadas** `callGemini(geminiKey, modelUsed, base64Pdf, fileName, deadline)` e `callOpenAI(openaiKey, modelUsed, base64Pdf, fileName, deadline)` (lidos por `rotas-e-autorizacao.test.ts:1088`); e todo o `Deno.serve` (`:576-981`, 406 linhas) sem reordenar nada. Estimativa: **~505 a 515 linhas** contra o teto de 520 do AC11. É apertado: se passar, a saída é mover mais comentário de cabeçalho, nunca tirar código do `Deno.serve`.

### 6.2 Asserções que leem `index.ts` e decisão

| Leitor | Asserções (+/−) | Decisão |
|---|---|---|
| `rotas-e-autorizacao.test.ts:839-880` | (+) ordem `decideDistributedRateLimit(` → `distributedRateLimitUnavailableResponse()` → corpo/claim/storage/provedores; (+) linha exata `console.warn("[parse-laudo] event=distributed_rate_limit_unavailable")`; (−) 2 padrões antigos | **fica em `index.ts`** (tudo no `Deno.serve`) |
| `rotas-e-autorizacao.test.ts:988-1071` | (+) `.rpc("claim_laudo_ia",`/`finalize`/`refund`; `const idempotencyKey = crypto.randomUUID()` com contagem `== 1`; ordem `confirmRefund` → refund; (+) `const PROMPT_VERSION = "2026-08-29.1"`, `p_provenance: provenance`, `prompt_version: PROMPT_VERSION`, `pdf_sha256: input.pdfSha256`, `pdf_bytes: input.pdfBytes`, `schema_name/version: HEMOGRAMA_SCHEMA.*`, `p_error_code: classified.code`; (−) cota antiga, `.update({ status:`, `.in("status", …)` | RPCs e `randomUUID` ficam; **as de proveniência passam a ler o conjunto da pasta**; a contagem `randomUUID == 1` passa a valer **sobre o conjunto** (nenhum módulo novo pode chamar `randomUUID`); negativas sobre o conjunto |
| `rotas-e-autorizacao.test.ts:1073-1087` | (+) `.from(claimResult.storage_bucket).download(claimResult.storage_path)`; (−) `expectedStoragePath`, `storage_path.startsWith` | fica em `index.ts`; negativas sobre o conjunto |
| `rotas-e-autorizacao.test.ts:1088-1137` | (+) `createDeadline(PROVIDER_BUDGET_MS)` antes do claim; `withDeadline(supabase.storage`; chamadas dos provedores com a assinatura acima; `canFinalizeWithinLease(deadline)` antes do finalize; `reviewRequired: true,\n laudoStatus: "aguardando_revisao"`; (+) `maxOutputTokens: MAX_OUTPUT_TOKENS` e `max_output_tokens: MAX_OUTPUT_TOKENS`; (−) `AbortSignal.timeout(30_000)`, `parts[0]`, `populate_exam_result_items` | ordem e chamadas ficam em `index.ts`; **`MAX_OUTPUT_TOKENS` e `parts[0]` vão com os provedores**: essas passam a ler o conjunto |
| `rotas-e-autorizacao.test.ts:1138-1160` | (+) `event=authorization_unavailable`, `event=rate_limit_exceeded`, `isExtractionRateLimited(user.id)` | ficam em `index.ts` |
| `scripts-workflows-e2e.test.ts:357-…` | (+) `callProviderWithRetries({`; `redirect: "error"` com contagem `== 2`; `.select("role")`; `return authorizationUnavailable(corsHeaders)`, `return forbidden(corsHeaders)`, `decidePreClaim(`; (−) várias | `callProviderWithRetries` e os 2 `redirect: "error"` **vão para `providers.ts`**: conjunto, com a contagem sobre o conjunto; os `return …(corsHeaders)` ficam (chamadas no `Deno.serve`) |
| `scripts-workflows-e2e.test.ts:510-516` e `verify-sprint-3-safety.mjs:20-23` | (−) toda linha com `console.` tem `event=[a-z_]+` (`.every`) | **varrer a pasta** e exigir **contagem mínima 17** (hoje 17 em `index.ts`; depois ~11 em `index.ts`, 2 em `responses.ts`, 2 em `providers.ts`, 1 em `provenance.ts`, soma 17): `.every` em lista vazia é verdadeiro |
| `verify-sprint-3-safety.mjs:25` | (+) `isExtractionRateLimited(user.id)` e `function rateLimited(` | ficam em `index.ts` |
| `sql-e-migrations.test.ts:33-62` | (+) `const pdfSha256 = await sha256Hex(pdfBytes)`, `p_provenance: provenance`, `event=provenance_size_limit[\s\S]*pdf_sha256: input.pdfSha256`, `O objeto original permanece no Storage privado`; (−) `.remove([claimResult.storage_path])`, `storage_deleted_at: new Date` | a chamada `sha256Hex(pdfBytes)` e `p_provenance` ficam; **`provenance_size_limit … pdf_sha256` lê o conjunto** (vai inteiro para `provenance.ts`, com a ordem interna preservada); negativas sobre o conjunto |
| `scripts/remote-readiness-check.mjs:198` | existência de `index.ts` | fica |
| `web/scripts/verify-edge-functions.mjs` / CI "Edge Runtime Contract" / `deploy-edge-function.yml:90-100` | varredura recursiva de `.ts`, imports relativos aceitos, bundle por diretório com `--entrypoint /app/index.ts` | sem mudança de configuração |

---

## 7. Auditoria de padrões do design system (AC1d, insumo da `ITER-006.1`, sem código)

Inventário medido em `web/src` (comandos `grep` ao lado). A auditoria visual com o squad design-system de Brad Frost fica para a `ITER-006.1`, que parte destes números.

| Padrão | Estado | Candidato a token/componente |
|---|---|---|
| Botão | 120 `<button` em 41 arquivos (`grep -rho '<button\b'`); classes globais `.btn-primary` (`globals.css:259`), `.btn-secondary` (`:291`), `.btn-ghost-light` (`:312`) com poucos usos em `.tsx` (`btn-primary` 2, `btn-secondary` 2); fundo dominante em `<button className="…">` de linha única: `bg-brand-600` 8, `bg-white` 7, `bg-brand-700` 5, `bg-slate-100` 3, `bg-brand-500` 3. `ui/button.tsx` (cva) é código morto e sai na Onda 1: **não** serve de base | variantes `primary/secondary/ghost/danger` por classe de token, não por `cva` (sem dependência nova) |
| Cartão | `.card-clinical` (`globals.css:206`) com 4 usos; `.card-stat` (`:218`) e `.card-premium` (`:231`) **sem consumidor**; `bg-white dark:bg-[#0F2244]` repetido | `bg-card` (= `--card-bg`), remover `card-stat`/`card-premium` |
| Badge/selo | 33 `className` com `rounded-full` + `text-xs`/`text-[10-11px]`; sem componente | componente/classe `badge` com variantes de status |
| Campo | `ui/Field.tsx` (ITER-005) com 5 importadores; 26 arquivos com `<input` | migrar formulários do lab (já é escopo da `ITER-005.1`) |
| Tabela | 7 arquivos com `<table` (`LabEvolutionTable`, `FreeEvolutionTable`, `FreeChartsView`, `FreeExamForm`, `lab/tutores`, `lab/pacientes`, `injuria-renal-aguda`) | base compartilhada das duas evolutivas (AC19) |

Mapa hex → token (arbitrários de Tailwind, `grep -rhoE '(bg|text|border|from|to|via|ring|fill|stroke|shadow)-\[#[0-9A-Fa-f]{3,8}\]'`):

| Valor | Usos | Já existe como | Proposta |
|---|---:|---|---|
| `bg-[#0F2244]` | **48** | `--color-navy-800` (`globals.css:22`), `--color-brand-700` (`:53`), `--card-bg` escuro (`:685`) | `bg-card` / `dark:bg-navy-800` |
| `bg-[#0A1628]` | 4 | — (fora da paleta; listado à mão em `iter005-contraste-texto.test.ts:48-57`) | token novo de superfície escura ou `navy-900`; atualizar a tabela do teste junto |
| `bg-[#111827]`, `bg-[#0A0A0C]` | 3 + 3 | — (idem, listados no teste) | idem |
| `from-[#0C1E3D]` / `to-[#091530]` / `bg-[#0C1E3D]` | 3 / 3 / 2 | `--bg-main` escuro (`:677`) / `--color-navy-900` (`:23`) | `from-bg-main` / `to-navy-900` |
| `#25D366` (`bg-`, `text-`, `shadow-`) | 5 | cor da marca WhatsApp | token externo `whatsapp` |
| `fill-[#F4F3EE]`, `fill-[#0D1B2A]` | 2 + 2 | valores do manual de marca (`VetDoRimLogo.tsx`) | tokens de marca (decisão D2) |
| `linear-gradient(135deg, #1A2E5A 0%, #152245 100%)` em `style` | 5 componentes: `LabEvolutionTable.tsx:130`, `FreeEvolutionTable.tsx:190`, `FreePatientList.tsx:170`, `FreeDashboard.tsx:122`, `FluidoterapiaCalculator.tsx:183` (mais `#1A2E5A` na paleta de `FreeChartsView.tsx:28`) | fora da paleta | token `--table-header` (gradiente) |
| `!important` | 26 fora de `prefers-reduced-motion`, em `.dark .card-clinical h3/p` (`:751-752`), `.dark .sobre-light-content …` (`:756-762`), `.dark .sobre-deco-bg` (`:765-766`), `.dark .check-icon-bg`/`.diff-icon-bg` (`:768-769`), `.dark .artigos-content …` (`:772-775`), `.dark .artigo-card …` (`:776-782`), `.dark .cta-light-content …` (`:785-786`), `.dark .cta-fade-left` (`:788`) | todas classes da home | tema por variáveis (AC17); as classes se movem com as seções na Onda 6b sem mudar |

---

## 8. Riscos e divergências para o @dev e o @qa

1. **HTML de `/` não é determinístico entre builds** (1.3): normalizar id de build, chunks JS/CSS **e** `/_next/static/media/`. Sem a terceira normalização, o AC10 falha por ruído.
2. **Marcador `reducedMotion:"user"` em `/` = 1, não 3** (1.1). Conferir depois do AC7 que o chunk do `ProductDemo` passou a ter o marcador.
3. **Helper "único" da home não pode ser código compartilhado com guardrails** (`guardrails-sem-import.test.ts`): manifesto JSON + duas leituras mínimas (3.3).
4. **CSP híbrida:** `<StaticDocumentTheme>` fica em `page.tsx`; a negativa de `headers()/nonce` precisa cobrir a pasta `home/` (T6b.7).
5. **Piso de funções de `src/app/api/**` fica com margem de 0,02 ponto** depois da Onda 6a (2.5); o teste do export com `extracao_local` é a correção e cobre um caminho hoje sem teste.
6. **Assinaturas `buildCsv(items, truncationNotice)` e `buildXlsx(items, pet.nome, truncationNotice)` são lidas como texto** (`rotas-e-autorizacao.test.ts:920-927`): não renomear nem reordenar argumentos.
7. **Scripts de design (Onda 4a) calculam a raiz por `path.join(__dirname, '..')`** (`vectorize.mjs:8`, `vectorize-all.mjs:8`, `generate-assets-from-symbol.mjs:7`, `generate-favicon.mjs:14`, `remove-bg.mjs:12`, `test-two-color.mjs:6`, `update-logo-component.mjs:6`) ou `'../public…'` (`generate-icons.js:5-6`). Movidos para `web/scripts/design/`, passariam a ler e **escrever** em `web/scripts/public/`. O `git mv` precisa trocar `'..'` por `'../..'` (e `../public` por `../../public`); nenhum teste pega isso: conferir à mão e registrar no Dev Agent Record.
8. **`clsx` continua no lock** como transitiva de `recharts` (D5).
9. **Contagem de hex:** registrar sempre com o comando da 1.2 (438 total; 185 em `globals.css`), não com os números antigos da story (432/181).
10. **`parse-laudo` (para a `ITER-006.2`):** teto de 520 linhas é apertado (~505-515); contagens textuais (`randomUUID == 1`, `redirect: "error" == 2`) passam a valer sobre o conjunto da pasta; `console.` com contagem mínima 17.

## 9. Registro de decisões autônomas

- `[AUTO-DECISION]` Pasta da home → `src/components/marketing/home/` (razão: 3.2).
- `[AUTO-DECISION]` JSON-LD → objeto em `home-data.ts`, elemento `<script>` fica em `page.tsx` (razão: AC20, 3.2).
- `[AUTO-DECISION]` Helper do conjunto da home → manifesto `tests/unit/support/home-sources.json` + leituras mínimas (razão: restrição de import dos guardrails, 3.3).
- `[AUTO-DECISION]` Coleta e consultas do export ficam em `route.ts`; só tipos, rótulos, CSV e XLSX saem (razão: o guardrail AST de autorização só lê a rota, 2.2).
- `[AUTO-DECISION]` Três módulos `export-format/csv/xlsx` em vez de um (razão: CSV e XLSX evoluem separados e o teste de cada um fica focado; o rótulo é compartilhado).
- `[AUTO-DECISION]` D5 → remover as 4, manter `sharp` (razão: 5).
- `[AUTO-DECISION]` D6 → `MotionConfig` em cada consumidor, no `Toast` só em volta do `AnimatePresence` (razão: 5).
- `[AUTO-DECISION]` `/auth/login` e `/lab` → "não medidas" na Onda 0 (razão: rotas dinâmicas; Playwright não foi rodado; o AC1b permite).
