# Plano do axe, do teclado e linha de base de acessibilidade — ITER-005

**Story:** `docs/stories/ITER-005.acessibilidade-e-ux.md` (Onda 0b; insumo de AC22, AC23 e AC24; decisão D4)
**Autor:** @qa (Quinn) · **Data:** 2026-12-02 · **Código medido:** branch `claude/great-euler-fw4v1w`, HEAD `c31839a` (código de aplicação idêntico ao `main` `a67c640`; os commits seguintes só mexem em docs)
**Escopo:** fluxos **públicos** (grupo `public` do E2E). O `/lab` e os grupos `authenticated-*` ficam para a `ITER-005.1`.

---

## 1. D4: dependência e versão

| Item | Valor |
|---|---|
| Pacote | `@axe-core/playwright` |
| Versão fixada | **`4.14.1`** (exata, sem `^`), `devDependency` de `web/` |
| Motor | `axe-core` `4.14.1` (dependência `~4.14.1` do pacote; a cópia que já existia via `eslint-plugin-jsx-a11y` subiu de `4.11.4` para `4.14.1`, deduplicada; o `eslint-plugin-jsx-a11y@6.10.2` aceita `^4.10.0`) |
| Compatibilidade | `peerDependencies: playwright-core >= 1.0.0`; o projeto usa `@playwright/test` `1.61.1`; `engines.node >= 22.12.0` (o projeto exige `>= 22.18.0`) |
| Lockfile | gerado pelo npm 11 (`npm install --package-lock-only --save-dev --save-exact`), diff de 23 linhas: só a entrada nova e a troca de versão do `axe-core`. O npm 10 local removia os campos `libc` de 15 pacotes opcionais; esse lockfile foi descartado para não gerar ruído |
| `node scripts/verify-supply-chain.mjs` | PASS (`web/package-lock.json`: 684 pacotes do registro verificados, antes 683; scripts de ciclo de vida inalterados: 4 revisados; nenhum pacote novo com script de instalação) |
| `npm run check:audit` | PASS (runtime de produção com 0 vulnerabilidades; árvore completa sem achado não permitido) |

**Política de atualização:** a versão só muda por story, com o mesmo par de verificações. Subir o `axe-core` pode trazer regras novas: a atualização inclui reexecutar a medição da seção 6 e tratar o que aparecer antes de mudar a versão.

---

## 2. Rotas e estados que o axe cobre (grupo `public`, AC22)

Cada linha roda **duas vezes**: tema claro e tema escuro. O spec do AC22 (Onda 5) deve cobrir no mínimo esta lista; a medição de base (seção 6) usou exatamente esta lista, com os ids abaixo.

| id | Rota | Estado (como se chega) |
|---|---|---|
| `home` | `/` | carga, com consentimento de analytics gravado (sem banner) |
| `home-cookie-banner` | `/` | carga **sem** consentimento: banner de cookies aberto |
| `blog` | `/blog` | carga |
| `ferramentas` | `/ferramentas` | carga |
| `iris-modelo-carga` | `/ferramentas/estadiamento-iris` | carga |
| `iris-modelo-estagio3` | `/ferramentas/estadiamento-iris` | resultado: creatinina 3,5, SDMA 30, UPC 0,7, PAS 165 → **estágio 3** aberto, com subestágios |
| `tfg-carga` | `/ferramentas/calculadora-tfg` | carga |
| `tfg-erro` | `/ferramentas/calculadora-tfg` | envio vazio: erros de espécie e creatinina exibidos |
| `tfg-estagio1` | `/ferramentas/calculadora-tfg` | resultado: cão, creatinina 1,0 → estágio 1 |
| `tfg-estagio3-gate` | `/ferramentas/calculadora-tfg` | resultado: gato, creatinina 3,5 → estágio 3 com `LeadGateOverlay` (estado de hoje; deixa de existir com AC20/AC21) |
| `ira-bloqueada` | `/ferramentas/injuria-renal-aguda` | `VetOnlyGate` anônimo ("Acesso restrito a profissionais") |
| `peso-carga` | `/ferramentas/controle-de-peso` | carga, histórico vazio |
| `peso-erro` | `/ferramentas/controle-de-peso` | formulário aberto e enviado vazio: erros de campo |
| `peso-resultado` | `/ferramentas/controle-de-peso` | registro salvo (paciente sintético), histórico e exportação visíveis |
| `planilha-carga` | `/ferramentas/planilha-laboratorial` | carga, sem pacientes |
| `planilha-paciente-erro` | idem | **diálogo aberto** "Novo Paciente" enviado vazio: lista de erros |
| `planilha-paciente-criado` | idem | paciente criado pela interface: painel do paciente |
| `planilha-exame-erro` | idem | **diálogo aberto** de exame com data vazia: erro exibido |
| `planilha-dois-exames` | idem | dois exames criados pela interface: aba "Laboratorial" com a tabela evolutiva gratuita |
| `planilha-graficos` | idem | dois exames, aba "Gráficos" com seletor de parâmetros e gráfico |
| `login-carga` | `/auth/login` | carga |
| `login-erro` | `/auth/login` | envio vazio: alerta "Preencha o e-mail e a senha" |
| `cadastro-carga` | `/auth/cadastro` | carga |
| `cadastro-erro` | `/auth/cadastro` | nome, e-mail sintético e senha fora da política: alerta da política de senha (o envio vazio só aciona a validação nativa do navegador, que o axe não enxerga) |
| `contida-dieta-renal` | `/ferramentas/dieta-renal` | carga (contida: `ClinicalReviewNotice`) |
| `contida-fluidoterapia` | `/ferramentas/fluidoterapia` | carga (contida) |
| `contida-reposicao-eletrolitica` | `/ferramentas/reposicao-eletrolitica` | carga (contida) |

**Ajustes obrigatórios quando a Onda 4 terminar (unificação de IRIS, D2):**
- Os estados `tfg-*` saem e entram na tela sobrevivente `/ferramentas/estadiamento-iris`: `iris-erro` (se a tela unificada tiver validação: envio/entrada inválida com erro exibido), `iris-estagio1` e `iris-estagio3` (resultado completo **aberto com o aviso**, AC20). Os botões `aria-pressed` (espécie, linguagem) entram nos dois valores: `iris-estagio3-tutor` e `iris-estagio3-veterinario`.
- `/ferramentas/calculadora-tfg` deixa de ser rota de axe e passa a ser asserção de redirecionamento 308 (AC21), fora do axe.
- `planilha-graficos` passa a incluir a **alternativa textual** visível/expandida (AC13), se ela for um controle de abrir e fechar: os dois estados entram.

**Condições de execução (para resultado estável e sem PII):**
- Build de produção (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, `--workers=1`), como o job "E2E Public".
- `page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })` e `localStorage.theme = 'light' | 'dark'` antes da navegação (o tema é do `next-themes`, `attribute: 'class'`, padrão `system`). O teste **confere** que `<html>` tem (ou não) a classe `dark` antes de rodar o axe; na base, os 54 casos bateram.
- `localStorage.vetdorim_analytics_consent = 'declined'`, exceto no estado `home-cookie-banner`.
- Requisições a `example.supabase.co` (placeholder do CI) abortadas por `page.route`, para não depender de rede.
- Esperar o estado (asserção visível) antes do axe; nada de `waitForTimeout` como sincronização principal (a medição de base usou 300 ms extras só como folga).
- Dados sintéticos: `Rex E2E`, `Thor E2E`, `Tutor E2E`, `tutor-e2e@example.invalid`, valores clínicos fixos acima.

---

## 3. Tags, política de exceções e critério de aprovação

### 3.1 Tags

`withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])`, exatamente como o AC22. Não entram `best-practice`, `wcag22*`, `experimental` nem `wcag2aaa` (podem ser medidos à parte como informação, nunca como gate desta story).

### 3.2 Critério

**Zero violações** em todas as linhas da seção 2, nos dois temas. Nenhuma regra é desligada globalmente (`disableRules` sem escopo é proibido; o @qa recusa no gate).

### 3.3 Exceções (D4): por padrão, nenhuma

Uma exceção só existe se **todas** as condições abaixo forem verdadeiras:

1. É **falso positivo comprovado** do axe (o elemento cumpre o critério WCAG e há evidência: cálculo, leitura da especificação WCAG ou issue do `axe-core`), **ou** depende de algo fora do escopo desta story que tenha story/follow-up nomeado.
2. É **por regra × rota × seletor** (nunca por regra inteira): implementada com `.exclude(seletor)` no `AxeBuilder` daquela rota, ou com filtro do resultado pelo trio regra/rota/seletor.
3. Está registrada na lista versionada `web/tests/e2e/a11y-exceptions.json` (nome sugerido; o spec do AC22 lê dessa lista, e um teste unitário confere o formato), com os campos: `rule`, `route`, `state`, `theme` (`light`/`dark`/`both`), `selector`, `reason`, `evidence`, `owner`, `approvedBy`, `approvedOn`, `expires` (story ou data em que a exceção cai).
4. Foi **aprovada pelo @qa** (registrado no Dev Agent Record e em QA Results). Exceção que esconda texto clínico ilegível, campo sem nome ou erro não anunciado **não é aprovável**.

O @dev **não** cria exceção sozinho; propõe ao @qa. O gate (AC27) lista todas as exceções vivas. Na Onda 0b a lista é **vazia** e nada na linha de base justifica exceção: todas as violações medidas são reais (seção 6.3).

### 3.4 Relatório sem PII

O relatório do spec guarda só: regra, impacto, contagem de nós, seletor CSS e, para contraste, cores e razão. **Não** guarda `html`, `failureSummary`, texto digitado nem capturas com dados. Os dados digitados são sintéticos mesmo assim.

---

## 4. Resultados "incomplete" (precisam de revisão)

O axe devolve "incomplete" quando não consegue decidir. Política:

| Motivo (`messageKey`) | O que significa | Tratamento |
|---|---|---|
| `bgGradient` | texto sobre fundo com gradiente (inclui `.text-gradient-brand`, `.text-gradient-sky`, `bg-gradient-to-r`) | **coberto pelo teste de contraste calculado do AC6**, que avalia cada ponto do gradiente contra o fundo real nos dois temas. O spec do AC22 não falha por isso, mas o AC6 tem de listar cada classe de gradiente usada como texto nas rotas da seção 2 (na base: `.text-gradient-brand`, `.text-gradient-sky`) |
| `bgImage`, `imgNode` | texto sobre imagem | revisão visual do @ux; se for texto informativo, o @dev garante fundo sólido/sobreposição com contraste calculável |
| `elmPartiallyObscured`, `elmPartiallyObscuring`, `bgOverlap` | elemento sobreposto (cabeçalho fixo, decoração) | o spec do AC22 rola até o topo antes do axe; o resíduo é revisado pelo @qa por amostragem no gate |
| `pseudoContent`, `shortTextContent` | conteúdo em pseudo-elemento ou texto de 1 caractere (ícones, setas) | aceitável se for decorativo (`aria-hidden`); senão, vira violação manual |
| `aria-prohibited-attr`, `th-has-data-cells` (base: tabela evolutiva gratuita, `planilha-dois-exames`) | atributo ARIA em elemento sem papel; cabeçalho sem dados | revisar no gate da Onda 5; o contêiner `.overflow-x-auto` com `aria-label` sem `role` é candidato a `role="region"` (decisão do @dev com o @ux) |

**Regra:** o spec do AC22 grava a contagem de "incomplete" por motivo e rota. Aumento de "incomplete" de um motivo **não** coberto pela tabela acima exige revisão antes do gate. "Incomplete" não é "passou": no QA Results ele aparece separado.

---

## 5. Teclado por Playwright (AC23)

Spec novo (por exemplo `web/tests/e2e/accessibility-keyboard.spec.ts`) no grupo `public`, só com `page.keyboard` (nenhum `click()` nos passos verificados).

| # | Verificação | Como medir |
|---|---|---|
| K1 | **Ordem de foco** na tela de IRIS unificada: skip link → navegação → espécie (botões) → linguagem (botões) → creatinina → SDMA → UPC → PAS → (botão de calcular, se existir) → links do resultado | `Tab` repetido; a cada passo, `page.evaluate(() => document.activeElement)` resolvido para papel + nome acessível (`getByRole(...).evaluate(el => el === document.activeElement)` ou `toBeFocused()`); compara com a lista esperada; ordem igual à ordem visual (o Y do retângulo do foco não pode voltar para cima dentro do formulário) |
| K2 | **Operação sem mouse**: `Enter` e `Espaço` acionam os botões de espécie e de linguagem; `aria-pressed` muda e o resultado acompanha | `focus()` pelo `Tab`, `keyboard.press('Space')`, `toHaveAttribute('aria-pressed', 'true')` e o anterior em `false` |
| K3 | **Foco visível** em todo controle alcançado no K1 e no K5 | para o elemento focado: `outline-style != 'none'` com `outline-width >= 2px`, **ou** `box-shadow` não vazio (anel do Tailwind); e contraste do indicador com o fundo ≥ 3:1 (WCAG 1.4.11), medido pelo auxiliar do AC6 com a cor computada |
| K4 | **Foco no primeiro erro** (AC8): planilha gratuita (novo paciente; exame), controle de peso, IRIS | enviar por `Enter` com campos inválidos; `toBeFocused()` no **primeiro inválido em ordem de DOM**; o campo tem `aria-invalid="true"` e `aria-describedby` que aponta para o texto do erro; a região viva do resumo contém a quantidade e os nomes; corrigir o campo remove `aria-invalid` e o texto; envio sem erro não move o foco |
| K5 | **Planilha gratuita**: o seletor de parâmetros (`aria-pressed`) e a alternativa textual dos gráficos (AC13) são alcançáveis por `Tab` e acionáveis por `Espaço`/`Enter`; a alternativa acompanha a seleção | `Tab` até o seletor, `Space`, conferir `aria-pressed` e o conteúdo da alternativa |
| K6 | **Diálogos públicos** (novo paciente, exame da planilha): foco inicial dentro, `Tab` preso, `Escape` fecha e devolve o foco ao acionador | já parcialmente coberto em `tools-functional.spec.ts`; estender para o diálogo de exame |
| K7 | **Árvore de acessibilidade** da tela de IRIS: campos com nome igual ao rótulo (não ao placeholder), botões sem emoji no nome, região viva presente desde o primeiro render | `toMatchAriaSnapshot` |

**Atenção (falso negativo do axe na base):** os 4 campos do `IRISStagingModel` têm `<label>` sem `htmlFor` e passam no axe porque o `placeholder="0,00"` vira o nome acessível. O axe **não** pega esse problema; K7 pega (nome esperado = "Creatinina sérica", não "0,00").

Fora desta story (→ `ITER-005.1`): tabela do `/lab` (AC12), diálogo de `window.confirm` (AC17), toast (AC14).

---

## 6. Linha de base medida (antes de qualquer correção)

### 6.1 Como foi medido

- Build de produção `npm run build` em `web/` com os placeholders públicos do CI (`NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co`), exit 0.
- Spec de medição **`web/tests/e2e/accessibility-axe-baseline.spec.ts`**, grupo **`a11y-baseline`** de `web/tests/e2e-groups.json` (fora do CI; **não falha por violação**, só grava um JSON por rota × tema em `A11Y_BASELINE_OUT`). Comando (de `web/`):
  `A11Y_BASELINE_OUT=<dir> PLAYWRIGHT_USE_PRODUCTION_SERVER=1 node scripts/run-e2e-group.mjs a11y-baseline --workers=1`
- Neste ambiente o Chromium pré-instalado foi apontado por um config local temporário (`executablePath`), **não versionado**.
- 27 estados × 2 temas = **54 medições, 54 concluídas** (duas execuções completas; contagens idênticas). `axe-core` 4.14.1. Tema conferido em todas (classe `dark` presente só no escuro).

### 6.2 Totais por regra (violações)

| Regra | Impacto | Critério WCAG | Nós (claro) | Nós (escuro) | Total | Estados afetados |
|---|---|---|---|---|---|---|
| `color-contrast` | serious | 1.4.3 (AA) | 223 | 50 | **273** | 25 de 27 |
| `label-content-name-mismatch` | serious | 2.5.3 (A, WCAG 2.1) | 52 | 52 | **104** | 27 de 27 |
| `link-in-text-block` | serious | 1.4.1 (A) | 0 | 4 | **4** | 2 (cadastro) |
| **Total** | | | **275** | **106** | **381** | |

Nenhuma violação `critical`. Nenhuma outra regra das tags falhou (inclusive `label`, `button-name`, `aria-*`, `region`, `document-title`).

### 6.3 Matriz rota × tema (nós com violação: contraste / nome-rótulo / link)

| Estado | Claro | Escuro |
|---|---|---|
| `iris-modelo-estagio3` | **34** (32 / 2 / 0) | 12 (10 / 2 / 0) |
| `ferramentas` | **28** (26 / 2 / 0) | 11 (9 / 2 / 0) |
| `iris-modelo-carga` | 20 (18 / 2 / 0) | 2 (0 / 2 / 0) |
| `planilha-exame-erro` | 15 (13 / 2 / 0) | 2 (0 / 2 / 0) |
| `planilha-dois-exames` | 14 (11 / 3 / 0) | 3 (0 / 3 / 0) |
| `peso-resultado` | 13 (11 / 2 / 0) | 4 (2 / 2 / 0) |
| `blog` | 12 (10 / 2 / 0) | 11 (9 / 2 / 0) |
| `peso-erro` | 12 (10 / 2 / 0) | 4 (2 / 2 / 0) |
| `planilha-graficos` | 12 (9 / 3 / 0) | 4 (1 / 3 / 0) |
| `peso-carga` | 10 (8 / 2 / 0) | 4 (2 / 2 / 0) |
| `planilha-paciente-erro` | 10 (8 / 2 / 0) | 2 (0 / 2 / 0) |
| `planilha-paciente-criado` | 9 (7 / 2 / 0) | 2 (0 / 2 / 0) |
| `planilha-carga` | 8 (6 / 2 / 0) | 2 (0 / 2 / 0) |
| `tfg-carga`, `tfg-erro`, `tfg-estagio1`, `tfg-estagio3-gate` | 8 cada (6 / 2 / 0) | 2 cada (0 / 2 / 0) |
| `home`, `home-cookie-banner` | 6 cada (4 / 2 / 0) | 6 cada (4 / 2 / 0) |
| `cadastro-carga`, `cadastro-erro` | 6 cada (5 / 1 / 0) | 4 cada (1 / 1 / **2**) |
| `ira-bloqueada` | 5 (3 / 2 / 0) | 5 (3 / 2 / 0) |
| `login-carga`, `login-erro` | 5 cada (4 / 1 / 0) | 2 cada (1 / 1 / 0) |
| `contida-dieta-renal` | 3 (1 / 2 / 0) | 2 (0 / 2 / 0) |
| `contida-fluidoterapia`, `contida-reposicao-eletrolitica` | 2 cada (0 / 2 / 0) | 2 cada (0 / 2 / 0) |

**Rotas piores:** `/ferramentas/estadiamento-iris` (estágio 3 aberto, claro: 34), `/ferramentas` (claro: 28), `/ferramentas/estadiamento-iris` carga (claro: 20), `/ferramentas/planilha-laboratorial` com diálogo de exame (claro: 15), `/blog` (12 claro, 11 escuro: a pior no escuro junto com IRIS).

### 6.4 De onde vêm as violações (agrupadas, para o @dev e o @ux)

**`label-content-name-mismatch` (104 nós, 3 origens):**
- Logotipo do cabeçalho público, `components/marketing/Header.tsx:79-82` (`aria-label="Vet do Rim — Início"` com texto visível diferente): todas as rotas com cabeçalho de marketing.
- Logotipo do rodapé, `components/marketing/Footer.tsx:67` (`aria-label="Vet do Rim"`).
- Link de volta das telas de auth, `app/auth/{login,cadastro}/page.tsx` (`aria-label="Vet do Rim — Voltar ao site"`, seletor `.mb-10`).
- Abas do painel da planilha gratuita, `lab-free/FreeDashboard.tsx:183` (`aria-label={t.label}` esconde o contador visível, ex.: "Laboratorial 2").
Correção típica (decisão do @dev): o nome acessível tem de **começar** pelo texto visível (WCAG 2.5.3), ou tirar o `aria-label` e deixar o texto visível nomear o link.

**`color-contrast` no tema claro (223 nós), pares mais frequentes (cor do texto sobre fundo, razão mínima medida pelo axe):**

| Ocorrências | Texto / fundo | Razão mín. | Origem provável (classe) | AC |
|---|---|---|---|---|
| 60 | `#90a1b9` / `#ffffff` | 2,63 | `text-slate-400` (dicas, unidades, metadados) | AC2 |
| 31 | `#90a1b9` / `#f5f8ff` | 2,47 | `text-slate-400` sobre `--bg-main` | AC2 |
| 23 + 14 + 13 + 4 | `#62748e` / `#f5f8ff`, `#f6f8ff`, `#f1f5f9`, tons de alerta | 3,90 a 4,48 | `text-slate-500` (Tailwind v4, mais claro que o v3) | AC2 (o @ux deve incluir `text-slate-500` no mapeamento: a story só cita `slate-400`) |
| 12 + 10 + 5 | `#90a1b9` / `#f8fafc`, `#f6f8ff`, outros | 2,47 a 2,56 | `text-slate-400` em cartões | AC2 |
| 7 + 2 + 1 | `#c8a97a` / `#f6f8ff`, `#f1f0f2`, `#f5f8ff` | **1,96 a 2,10** | `text-gold-400` como texto no claro | AC3 |
| 6 | `#7a9bc8` / `#ffffff` | 2,85 | `.artigo-time` (blog) | AC2 |
| 5 (+5 no escuro) | `#ffffff` / `#009689` | 3,66 | botão `bg-teal-600` do controle de peso | AC2/AC5 |
| 3 | `#009689` / `#f5f8ff` | 3,45 | link `text-teal-600` | AC2 |
| 3 | `#e17100` / `#f7f2e6` | 2,86 | selo "Em revisão" `text-amber-600` (índice de ferramentas) | AC5 |
| 2 | `#00d492` / `#ddf4f4` | **1,69** | selo `text-emerald-400` (índice de ferramentas) | AC5 |
| 3 | `#e7000b` / `#fef2f2` | 4,36 | `text-red-600` sobre `bg-red-50` (lista de erros da planilha; aviso do `VetOnlyGate`) | AC7 (erro do `Field` com contraste); AC2 no gate |
| ~20 | vários / fundos dos selos de estágio | **1,52 a 3,42** | cartões de estágio do `IRISStagingModel` não selecionados (`opacity-60` e texto `-400/-500` sobre fundos `-50`) | AC5, AC11 |
| 2 | `#8e7020` / `#faf7f2` | 4,37 | selo dourado do blog | AC3 |

**`color-contrast` no tema escuro (50 nós):** `text-science-500` (`#4f72a6`) sobre cartões e fundos escuros (2,77 a 4,04; índice de ferramentas e telas de auth), links `text-brand-600` sem `dark:` nos cartões de artigo do blog e da home (`#1a3a6b` sobre `#1d2e4b`/`#0f2244`: **1,20 a 1,39**), `#0068bf` sobre `#0f2244` (2,80), `text-white/40` em metadados do blog (3,49), dourado `#8e7020` sobre navy (3,36), selos de estágio do IRIS no escuro (2,46 a 4,47), branco sobre `bg-teal-600` (3,66), um botão branco sobre `#7dc4f9` (1,88, planilha/gráficos) e o cartão do `VetOnlyGate` em `ira-bloqueada`, que **continua branco no tema escuro** (sem variante `dark:`) e repete os 3 nós do claro (`text-slate-400` 2,63; `text-red-600` sobre `bg-red-50` 4,36).

**`link-in-text-block` (4 nós, só escuro):** links "termos" e "privacidade" dentro do texto do cadastro, distinguíveis só pela cor (WCAG 1.4.1): precisam de sublinhado ou contraste ≥ 3:1 com o texto em volta.

### 6.5 "Incomplete" na base

| Regra | Nós (claro + escuro) | Motivos (amostra de até 40 nós por regra e rota) |
|---|---|---|
| `color-contrast` | 1.462 | `bgGradient` 878, `elmPartiallyObscured` 144, `imgNode` 28, `bgOverlap` 14, `shortTextContent` 10, `pseudoContent` 4, `elmPartiallyObscuring` 2 |
| `aria-prohibited-attr` | 2 | contêiner `.overflow-x-auto` da tabela evolutiva gratuita (`planilha-dois-exames`) |
| `th-has-data-cells` | 2 | tabela evolutiva gratuita (`planilha-dois-exames`) |

A home concentra 135 "incomplete" de contraste por tema (fundos com gradiente e decoração). Os textos em gradiente identificados: `.text-gradient-brand`, `.text-gradient-sky` (e textos sobre `bg-gradient-to-r`). Esses ficam com o AC6.

### 6.6 O que não foi medido, e por quê

- **`/lab`, `/portal` e qualquer tela autenticada:** fora do escopo (→ `ITER-005.1`).
- **Tela de IRIS unificada, aviso do ramo A e redirecionamento:** ainda não existem (Onda 4). Os estados `tfg-*` medem o código de hoje.
- **Alternativa textual dos gráficos (AC13) e região viva do IRIS (AC11):** não existem hoje; a ausência delas **não** aparece como violação no axe (o axe não exige alternativa de gráfico SVG sem papel nem região viva).
- **Página de IRA desbloqueada (vet logado):** exige sessão profissional; fica no `authenticated-local` (→ `ITER-005.1`).
- **`/auth/recuperar-senha`, `/auth/redefinir-senha`, `/legal/*`, posts do blog:** fora da lista mínima do AC22; não medidos. Podem entrar no spec do AC22 sem custo, se o @po quiser (recomendação do @qa: incluir ao menos um post do blog, que é página pública de entrada).
- **Teclado (seção 5) e leitor de tela:** não medidos nesta onda; o teclado é spec da Onda 5, o leitor de tela é humano (seção 7).
- **Firefox e WebKit:** o axe roda só em Chromium (grupo `public`).

### 6.7 O que o @dev precisa zerar (insumo da Onda 5)

Todas as 27 linhas da seção 2, nos dois temas, com o ajuste da Onda 4 (estados `tfg-*` migram para a tela unificada). Por origem:
1. Contraste de texto secundário no claro (`text-slate-400`, `text-slate-500`, `.artigo-time`, `text-teal-600`) e no escuro (`text-science-500`, `text-white/40`) — AC2.
2. Dourado como texto no claro (`text-gold-400`, `#8e7020` sobre bege) — AC3.
3. Selos e badges (índice de ferramentas, cartões de estágio do IRIS, botão `bg-teal-600`, botão claro da planilha) — AC5.
4. Links de cor `text-brand-600`/`#0068bf` sem variante escura no blog — AC2/AC4 (mesma camada de tema).
5. Erro `text-red-600` sobre `bg-red-50` — AC7 (o erro do `Field` precisa de ≥ 4,5:1).
6. Nome × rótulo visível do logotipo (cabeçalho, rodapé, auth) e das abas da planilha — achado fora dos ACs de texto; entra no AC22 (zero violações). As telas de auth estão no AC22 e a story diz que achados nelas são tratados como achado (follow-up) **se** não couberem: o @qa recomenda corrigir já, porque é a mesma mudança do logotipo.
7. Links "termos"/"privacidade" do cadastro no escuro — AC22 (achado de auth; mesma observação).

---

## 7. Limitação declarada (leitor de tela)

Nenhum agente tem leitor de tela real neste ambiente. O axe cobre só parte dos critérios WCAG (estimativa usual: cerca de um terço a metade dos problemas detectáveis), não avalia texto em gradiente e não ouve o que é anunciado. Ficam **fora** da prova por máquina: ordem e verbosidade do anúncio, se a região `aria-live` é lida ao mudar, se o erro é lido ao receber foco, se o nome dos botões soa natural, e o julgamento visual. Esses pontos estão no roteiro `docs/qa/roteiro-leitor-de-tela-ITER-005.md` (AC24) para o dono executar (AC24a, não bloqueia o Done). **Conformidade WCAG 2.1 AA completa só é afirmada depois do AC24a.** O QA Results do gate repete esta limitação.
