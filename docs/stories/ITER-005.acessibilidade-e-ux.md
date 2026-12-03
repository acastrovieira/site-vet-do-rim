# Story ITER-005: Acessibilidade e UX (Sprint 5)

## Status

Done — pronto em local/CI; nada em produção; leitor de tela real pendente do dono (AC24a). QA gate CONCERNS (2026-12-02). Antes de publicar a tela unificada de IRIS em produção, o dono precisa decidir CLIN-005 e CLIN-006 (UPC = 0 e entradas negativas).

> **Corte de escopo do @po (2026-12-02):** esta story entrega os **fluxos públicos** (ferramentas, IRIS, funil, planilha gratuita, tokens, axe no grupo `public`), todos provados por máquina no CI. O que só é alcançável na área `/lab` (tabela evolutiva, toast, `lab/error.tsx`, diálogo no lugar de `window.confirm`, `Field` nos formulários do lab e o axe/teclado autenticados) vai para a **`ITER-005.1`** (a redigir pelo @sm): AC12, AC14, AC15, AC17, AC1(e) e as partes "lab" de AC8, AC9, AC22, AC23 e AC24. Os números dos ACs foram mantidos para preservar a rastreabilidade; os que saíram estão marcados **→ ITER-005.1**.

**Executor:** @ux-design-expert, com o squad design-chief, para a especificação dos tokens de contraste (com razões de contraste medidas) e do componente `Field` (API, estados, comportamento de foco), antes de qualquer implementação; @dev para a implementação (tokens, `Field`, gráficos da planilha gratuita, remoção do atraso artificial, funil e unificação das telas de IRIS); @qa para a lista de rotas e a política de exceções do axe, o axe no Playwright, a validação de teclado, o roteiro de leitor de tela e o `*qa-gate`.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: não disponível neste ambiente (a CLI só roda em WSL); revisão por @qa, registrada em QA Results (mesmo padrão de `ITER-000` a `ITER-004`).
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`; como entra uma dependência de desenvolvimento, `node scripts/verify-supply-chain.mjs` e `npm run check:audit`. Sem migration nesta sprint (`npm run check:migrations` só confirma que nada mudou).
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 5, linhas 158-178; decisão pendente nº 3, linha 245), `docs/relatorios/auditoria-geral-2026-12-01.md` (nota Frontend/UX/acessibilidade 61 na seção 1; P1 "Contraste reprovado", "Estadiamento IRIS com inputs sem nome acessível; erros de formulário não associados aos campos", "Funil do LeadGate contraditório"; P2 "Field redefinido 6 vezes", "toasts de erro somem em 6 s; sem `error.tsx` no `/lab`"; seção 5, iteração 5) e `docs/STATUS.md`.

## Story

**Como** veterinário que usa as ferramentas públicas e a área `/lab` com teclado, leitor de tela ou baixa visão, e como dono de uma plataforma clínica que precisa ser utilizável por qualquer profissional,
**quero** texto legível nos dois temas, formulários cujos erros sejam anunciados e levem o foco ao campo errado, estadiamento IRIS operável sem mouse, tabelas e gráficos com alternativa, erros que não desaparecem sozinhos e um funil de cadastro que não prometa o que o papel da conta não dá,
**para que** os fluxos principais cheguem ao WCAG 2.1 AA verificável e o caminho do visitante até o acesso profissional seja coerente com a política de papéis.

## Contexto

Fatos verificados no repositório em 2026-12-02, sobre `main` em `a67c640` (já contém as Sprints 0 a 4). Formato `arquivo:linha`. O que não pôde ser conferido está marcado "não verificado". **Nada foi executado** neste levantamento (dependências de `web/` não instaladas neste ambiente): só leitura, busca textual e cálculo de contraste a partir dos valores hex. Não existe `accumulated-context.md` no repositório; a coerência com as sprints anteriores vem de `docs/STATUS.md` e das stories `ITER-000` a `ITER-004`.

### Tokens de contraste (item 1)

- **Definição dos tokens.** `web/src/app/globals.css:86-99` (`:root`, tema claro) e `:638-647` (`.dark`). `--text-muted` vale `#7A9BC8` no claro (`:91`) e `#6F98D1` no escuro (`:644`). O tema escuro é por classe (`@custom-variant dark`, `:4`). Dourado: `--color-gold-400 #C8A97A`, `-500 #B8922A`, `-600 #8E7020` (`:69-71`). Gradientes de texto em `:134-166`: `.text-gradient-brand` (alias de `.text-gradient-clinical`, `:153-159`) é um gradiente navy `#3E71B8 → #1A3A6B → #091530`; `.text-gradient-gold` e `.dark .dark\:text-gradient-gold` (`:160-166`).
- **Razões de contraste calculadas neste levantamento** (fórmula WCAG a partir do hex; o @ux refaz e registra o método): `--text-muted` claro `#7A9BC8` sobre `#F5F8FF` = **2,69**; `#7A9BC8` sobre branco = 2,86; `--text-muted` escuro `#6F98D1` sobre `#0C1E3D` = 5,59 (passa); dourado `#C8A97A` sobre `#F5F8FF` = **2,10** e sobre branco = 2,23; `#B8922A` sobre branco = 2,92; `#8E7020` sobre branco = 4,68, **mas sobre `#F5F8FF` = 4,40 e sobre `#EBF1FC` = 4,13** (ainda reprova); dourado `#C8A97A` sobre navy escuro `#0C1E3D` = 7,42 (passa); `text-slate-400` (`#94A3B8`) sobre branco = 2,56. Gradiente `.text-gradient-brand` sobre o fundo escuro `#0A1628` das páginas de ferramentas: pontos `#3E71B8` = 3,68, `#1A3A6B` = **1,61**, `#091530` = **1,00**. Confirma os valores da auditoria (2,69 e 2,10).
- **Divergência do enunciado do plano: `--text-muted` não tem nenhum consumidor.** Busca por `var(--text-muted)` e `text-muted` em `web/`: só as duas definições em `globals.css` (e `text-muted-foreground` em `components/ui/animated-hero.tsx:68`, outra coisa). O texto secundário real da interface usa a paleta do Tailwind: `text-slate-400` (190 ocorrências em `.tsx`) e `text-science-400`/`-300`/`clinical-*` (130 ocorrências em 34 arquivos pelo regex amplo do levantamento). Corrigir só `--text-muted` não muda nada na tela; o @ux precisa decidir como a correção alcança esses usos (AC2).
- **Dourado como texto no claro:** 71 ocorrências de `text-gold-400/500/600` ou hex equivalente em 36 arquivos; sem prefixo `dark:`/`hover:` são 24 (`ProductDemo.tsx` 6, `ferramentas/page.tsx` 5, `LabShell.tsx` 4, `Header.tsx` 2, `Footer.tsx` 2, `FerramentasShowcase.tsx` 2, `ClinicSwitcher.tsx` 2, `TestimonialsCarousel.tsx` 1); parte está sobre fundo escuro (passa), o @ux classifica uso a uso pelo fundo real.
- **`.text-gradient-brand` no escuro:** usado em 9 lugares (`blog/page.tsx:47`, `ferramentas/page.tsx:128`, `calculadora-tfg/page.tsx:51`, `estadiamento-iris/page.tsx:43`, `fluidoterapia/page.tsx:30`, `injuria-renal-aguda/page.tsx:71`, `planilha-laboratorial/page.tsx:58`, `reposicao-eletrolitica/page.tsx:29`, `not-found.tsx:35`, este último `aria-hidden`). Só `blog/page.tsx` e `ferramentas/page.tsx` combinam com `dark:text-gradient-gold`; **os outros 7 ficam com gradiente navy sobre fundo navy no escuro** (é o "Laboratorial" quase invisível da auditoria).
- **Badges:** `.badge-clinical` (`globals.css:376`); selos de estágio em `IRISStagingModel.tsx:43-94,238-248,367` (texto `-800` sobre `-100`: 6,37 a 6,80, passa; rótulo `text-[9px]` "IRIS" dentro do selo e `text-[11px]` nas dicas são outro problema de tamanho); `PROT_META`/`BP_META` (`:109-120`, `-700` sobre `-100`: 4,84 a 5,30); círculos numerados `text-white` sobre `bg-emerald-500`/`amber-500`/`orange-500`/`red-500` em `TFGCalculator.tsx:10-34,127,424` e `IRACalculator.tsx:102-106,346` (branco sobre as cores `-500`: **2,54 / 2,15 / 2,80 / 3,76**; `red-700` 6,47 passa); selos de `FerramentasShowcase.tsx:25-85,124` (`text-gold-400` sobre `bg-gold-400/20`, não calculado). O texto é negrito de 18px (`text-lg`), abaixo do limiar de "texto grande" do WCAG (14pt negrito ≈ 18,66px), então vale 4,5:1.
- **Hex literais:** 418 ocorrências de `#RRGGBB` em `web/src` (`.tsx`, `.ts`, `.css`; a auditoria diz 247 com outro método). Eliminá-los é da Sprint 6 (item 4); esta story não faz essa limpeza.
- **Manual de marca:** o dourado do manual é `#BFA27E` (`docs/manual-marca-vet-do-rim.md:99`), o do código é `#C8A97A`; alinhar a paleta ao manual é Sprint 6 (item 4). Esta story só escurece o dourado **quando usado como texto sobre fundo claro**, sem tocar em logotipos nem em preenchimentos.

### Formulários e `Field` (item 2)

- **`Field` está definido 6 vezes**, com a mesma forma (label + filho + dica, sem erro): `ControlePesoTool.tsx:162` (`InputField`), `DietaRenalCalculator.tsx:34` (`InputField`), `FluidoterapiaCalculator.tsx:32`, `IRACalculator.tsx:173`, `ReposicaoEletroliticaCalculator.tsx:31`, `TFGCalculator.tsx:37` (`InputField`). Nenhum renderiza erro nem recebe `aria-invalid`/`aria-describedby`. Os erros de `TFGCalculator.tsx:315,335` e `FluidoterapiaCalculator.tsx:349,356` são `<p className="mt-1 text-xs text-red-600">` soltos, sem `id` e sem ligação ao controle. A dica usa `text-slate-400` (2,56:1).
- **Não existe componente de campo compartilhado** (`components/ui/` tem `Toast`, `button`, `ThemeToggle`, `CookieBanner`, `VetDoRimLogo`, `PremiumBackground`, `CookiePreferencesButton`, `animated-hero`).
- **Uso atual de `aria-invalid`/`aria-describedby` em `web/src`** (busca completa): `ControlePesoTool.tsx:336-337,356-357` (2 campos, com `id` de erro), `FreePatientForm.tsx:100,134-135,190-191,205-206` (aponta para uma lista única de erros), `FreeExamForm.tsx:139`, `ReviewFields.tsx:91` (só `aria-invalid`), `LaudoUploader.tsx:582,592`, mais os `aria-describedby` de modais (`TutorPetActions.tsx:255,419`, `FreeEvolutionTable.tsx:243`, `FreePatientList.tsx:275`). **Ausentes** em `IRACalculator`, `TFGCalculator`, `Fluidoterapia`, `Reposição`, `Dieta`, `ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`.
- **Formulários do lab** (contagem `label`/controles/`htmlFor`): `ManualExamForm.tsx` 4/6/4, `PacienteForm.tsx` 8/8/8, `TutorForm.tsx` 8/8/8, `ProfileForm.tsx` 8/8/8, `ReviewFields.tsx` 7/8/1 (rótulos que envolvem o `input`, exceto "Unidade" com `htmlFor` e `aria-invalid`). A validação de `PacienteForm.tsx:61-77` e de `TutorForm.tsx:46-55` sai **só por toast** (`type: 'warning'`, "Campos obrigatórios", "Revise os campos"): não há erro no campo nem foco no primeiro inválido. `ManualExamForm.tsx:249-256` mostra um `role="alert"` único acima do formulário.
- **Três das calculadoras não estão montadas em página nenhuma.** `DietaRenalCalculator`, `FluidoterapiaCalculator` e `ReposicaoEletroliticaCalculator` não são importadas por nenhum `page.tsx` (as páginas só renderizam `ClinicalReviewNotice` e o texto "temporariamente indisponível"; o E2E `tools-functional.spec.ts:96-102` confirma que não há botão "Calcular"). Elas só rodam no harness de caracterização (correção do @po: só `FluidoterapiaCalculator.tsx` e `ReposicaoEletroliticaCalculator.tsx` são carregados como componente pelo harness, `caracterizacao-{fluidoterapia,eletrolitos}.test.ts:24-25`; a caracterização da dieta testa só `lib/dieta-renal-calculator.ts`, e o componente da Dieta não é executado por nenhum teste). A auditoria já as classifica como "calculadoras mortas" (seção 3, P2). **Consequência:** o `Field` aplicado nelas não chega ao usuário, o axe não as alcança e a mexida carrega o risco do harness sem benefício imediato (ver D3 e Riscos). `IRACalculator` (`injuria-renal-aguda/page.tsx:116`), `ControlePesoTool` (`controle-de-peso/page.tsx:76`) e `TFGCalculator`/`IRISStagingModel` são as calculadoras montadas.
- **Harness de caracterização (ITER-004).** `web/tests/unit/support/characterization/`: `harness.ts`, `component-adapters.ts`, `tsx-harness-hooks.mjs`, `stubs/{react,react-jsx-runtime,next-link,lucide-react}.mjs` e as fixtures `dieta.cases.ts` (4.542 linhas), `fluidoterapia.cases.ts` (2.607), `eletrolitos.cases.ts` (896), usadas por `tests/unit/caracterizacao-{dieta,fluidoterapia,eletrolitos}.test.ts`. Dependências do harness que a mexida pode quebrar: (i) o stub de `react` só tem `useState` (`stubs/react.mjs`); um `Field` que importe `useId`, `useRef` ou `useEffect` falha na ligação do módulo ao ser resolvido por `@/` (`tsx-harness-hooks.mjs:25-33`); (ii) os adaptadores leem o **índice** de cada `useState` (`FLUIDOTERAPIA_STATE`, `component-adapters.ts:17`) e exigem sequências exatas de setters (`desfechoFormularioFluidoterapia`, `desfechoSetResUnico`, `desfechoBicarbonato`); qualquer `useState` novo antes dos existentes, ou setter novo no handler, lança "sequência de setters inesperada"; (iii) `submitComponentForm` exige exatamente 1 `<form>` com `onSubmit` **síncrono** que use só `e.preventDefault()` e `new FormData(e.currentTarget)` (`harness.ts:70-100`); focar o primeiro erro dentro do handler (por exemplo `e.currentTarget.querySelector`) quebra; (iv) os campos são lidos por `name` (`fd.get('species')`, `'weight'`, ...).
- **Lab-free** (`/ferramentas/planilha-laboratorial`, formulários `FreePatientForm.tsx`, `FreeExamForm.tsx`) já tem parte da semântica (lista de erros com `role="alert"`); entra no escopo como formulário "do lab" em sentido amplo (família `lab-free`), com a mesma `Field`.

### Estadiamento IRIS: as duas telas e o funil (itens 3 e 6)

- **As duas telas de IRIS são duas rotas públicas com dois componentes e o mesmo motor.** `/ferramentas/calculadora-tfg` (`calculadora-tfg/page.tsx` + `TFGCalculator.tsx`: formulário com botão "Classificar faixa de estadiamento IRIS", validação, atraso artificial e funil) e `/ferramentas/estadiamento-iris` (`estadiamento-iris/page.tsx` + `IRISStagingModel.tsx`: resultado ao vivo por `useMemo`, alternância de espécie e de linguagem tutor/veterinário, sem funil). **Ambas usam `web/src/lib/tfg-calculator.ts`** (`getStageByCreatinine`, `getStageBySdma`, `getProteinuriaSubstage`, `getHypertensionSubstage`, `calcularTFG`): o estadiamento não diverge entre elas; só divergem apresentação e textos (`STAGE_META` duplicado: um em `lib/tfg-calculator.ts:55-90`, outro em `IRISStagingModel.tsx:38+`). As duas declaram `alternates.canonical: '/ferramentas/estadiamento-iris'` (`calculadora-tfg/page.tsx:17`, `estadiamento-iris/page.tsx:12`) e **ambas estão no sitemap** (`sitemap.ts:10,12`). Referências à rota de TFG: `app/page.tsx:261,911`, `not-found.tsx:61`, `marketing/Footer.tsx:27`, `marketing/FerramentasShowcase.tsx:22`, `tests/e2e/{public-flows,tools-functional}.spec.ts`, `tests/unit/iter003-csp-hybrid.test.ts:53`, `tests/unit/guardrails/referencias-clinicas.test.ts:71`; para a rota de estadiamento: `ferramentas/page.tsx:25`, `FerramentasShowcase.tsx:32`, dois posts MDX, `cross-browser-smoke.spec.ts:44`, `public-smoke.spec.ts:45`, `seo-metadata.spec.ts:20`. Não há `redirects()` em `next.config.ts`.
- **Nomes e estados do `IRISStagingModel`.** Os quatro campos usam `<label>` **sem `htmlFor` e sem envolver o `input`** (`:207-226`): ficam sem nome acessível (o achado da auditoria). Os botões de espécie e de linguagem (`:165-175`, `:185-193`) não têm `aria-pressed` e o nome acessível inclui emoji ("🐕 Cão", "🩺 Veterinário"). **Não há nenhuma região `aria-live`** no componente: o resultado (`:233`) aparece sem anúncio. No `TFGCalculator.tsx:413-414` a região `aria-live="polite"` só existe dentro de `{result && ...}`, ou seja, é montada junto com o conteúdo, padrão que muitos leitores de tela não anunciam. O mesmo padrão aparece em `IRACalculator.tsx:341`, `FluidoterapiaCalculator.tsx:78` e nos contêineres da Reposição e da Dieta (não faz parte do item 3, ver observação em Dev Notes).
- **Funil do `TFGCalculator`** (`requiresAuth = finalStage >= 2`, `lib/tfg-calculator.ts:171`): estágios 2-4 mostram só nome e descrição do estágio e o `LeadGateOverlay` (`TFGCalculator.tsx:58-101`) "Crie uma conta gratuita para acessar o protocolo IRIS completo, recomendações clínicas e exportação do resultado", com os links `/auth/cadastro` e `/auth/login`. **Desbloqueio:** `isUnlocked` vira `true` para **qualquer sessão** (`:226-228`, `getSession()` com `session?.user`), inclusive tutor. **O auto-cadastro só cria tutor** (`CadastroForm.tsx:20,43-45`; a opção veterinário é `disabled`, `:159`), `/lab` exige `admin` ou `vet` (`lib/route-authorization.ts:8-11`; `app/lab/layout.tsx` redireciona tutor para `/portal`) e `VetOnlyGate` (usado em `injuria-renal-aguda/page.tsx:115`, com status resolvido no servidor) diz que "o auto cadastro profissional permanece indisponível". Resultado: o CTA "Criar conta grátis" leva a uma conta de tutor que **desbloqueia a conduta clínica** que a política de papéis reserva a profissionais. Já `/ferramentas/estadiamento-iris` mostra o mesmo conteúdo sem nenhum gate.
- **A "flag morta"** é `vetdorim_leads_unlocked`: lida em `TFGCalculator.tsx:215` e `:272` (`localStorage.getItem(...) === 'true'`) e **nunca gravada** em lugar nenhum de `web/` (busca completa: só as 2 leituras).
- **`LeadGate` da planilha gratuita** (`lab-free/LeadGate.tsx`; usado em `FreeDashboard.tsx:226-241`, 4 vezes, e `FreeExamForm.tsx:186`): promete "Leitura com Inteligência Artificial", "Sincronização na Nuvem", "Portal do Tutor" e "Gestão de Prontuários Completa" com o CTA padrão "Criar Conta Gratuita" para `/auth/cadastro`; `FreeLabApp.tsx:250` repete o link. Funções profissionais prometidas a quem só pode abrir conta de tutor. O gate de `injuria-renal-aguda/page.tsx` (`resolveServerVetStatus`, `:28-52`; `force-dynamic`, `:11`) é o padrão existente de decisão por papel no servidor.
- **Analytics:** `TFGCalculator.tsx:288` emite `iris_staging_used` (PostHog, com `requires_auth`); `IRISStagingModel` não emite evento. Análise só em caminhos permitidos por `isAnalyticsAllowedPath` (`lib/analytics*.ts:7`).

### Tabela evolutiva e gráficos (item 4)

- **Tabela do `/lab`** (`components/lab/LabEvolutionTable.tsx:121-165`): `<table>` com `<caption class="sr-only">` (bom) mas **todos os `<th>` sem `scope`** (`:128,134,137,144,161`), contêiner `overflow-x-auto` (`:120`) **sem `tabIndex` e sem nome**: usuário de teclado não rola a tabela. Guardrails textuais leem esse arquivo (`tests/unit/guardrails/ui-e-textos.test.ts:254-260`, `rotas-e-autorizacao.test.ts:587-595`, `sql-e-migrations.test.ts:20`) e exigem trechos como `aria-expanded={!isCollapsed}`, `Faixa impressa no laudo quando completa` e `laudos.filter(isLaudoInEvolution)`: a edição não pode removê-los.
- **Tabela da planilha gratuita** (`lab-free/FreeEvolutionTable.tsx:181-186,189-196,289-305`) **já tem** `tabIndex={0}`, `aria-label` do contêiner, `scope="col"`/`"row"`/`"rowgroup"`: serve de referência (reaproveitar o padrão), não de trabalho. **Divergência do plano:** o item 4 trata só "a tabela evolutiva do lab"; a do lab-free já cumpre.
- **Gráficos.** `recharts` só é usado em `lab-free/FreeChartsView.tsx` (`:152-179` um gráfico por parâmetro até 3; `:187-208` comparativo acima de 3). **O `/lab` não tem gráficos hoje** (gráficos longitudinais no `/lab` são candidato da Sprint 8). Nenhum dos `ResponsiveContainer` tem nome, descrição ou alternativa textual; o seletor de parâmetros (`:112-132`) são botões sem `aria-pressed` e a cor é o único indicador de seleção.

### Toasts, `error.tsx`, atrasos e `window.confirm` (item 5)

- **Toast** (`components/ui/Toast.tsx`): `setTimeout(() => dismiss(id), 6000)` para **todos** os tipos, inclusive `error` (`:191`), e barra de progresso de 6 s (`:156-162`). `role="alert"`/`aria-live="assertive"` para erro e aviso (`:97-98`) e botão "Fechar notificação" já existem. Estilo por `style={{...}}` e cores hex dentro do arquivo (`:43-75,100-106`). O provedor só existe em `LabShell.tsx:152`; consumidores: `TutorPetActions.tsx`, `TutorForm.tsx`, `PacienteForm.tsx`.
- **`web/src/app/lab/error.tsx` não existe.** Existem `src/app/error.tsx` (limite genérico, `'use client'`, registra só `digest` e `name`, sem stack), `src/app/global-error.tsx`, `src/app/not-found.tsx` e `src/app/lab/loading.tsx`. Sem `lab/error.tsx`, uma exceção de página do `/lab` cai no `error.tsx` da raiz, que não conhece a navegação do lab. O comportamento do segmento de erro no Next 16 está em `web/node_modules/next/dist/docs/` (**não verificado** aqui, sem `node_modules`).
- **Atrasos artificiais em fluxo de UI:** `TFGCalculator.tsx:281` (`await new Promise((r) => setTimeout(r, 600))`, "Simula latência mínima para UX de cálculo") e `DietaRenalCalculator.tsx:233` (`setTimeout(r, 500)`, calculadora contida). Os demais `setTimeout` do código não são atraso de cálculo (timeouts de rede/foco, `ProfileForm` reseta mensagem de sucesso em 3-4 s, animações em `animated-hero.tsx:20` e `ProductDemo.tsx:171`).
- **`window.confirm`:** 2 usos, ambos em decisão com consequência: `AiResultReview.tsx:85` (rejeitar a leitura da IA, texto avisa que a cota consumida não volta) e `LaudoUploader.tsx:324` (trocar o arquivo descarta a reserva pendente). Já existe o hook `hooks/useAccessibleDialog.ts` (foco preso, Escape, foco restaurado), usado em `FreePatientList`, `FreeEvolutionTable`, `FreeExamForm`, `FreePatientForm` e `TutorPetActions`: o diálogo deve reaproveitá-lo.

### E2E e axe (item 7)

- **`web/tests/e2e/accessibility-navigation.spec.ts`** tem 4 testes (skip link `#main-content` em `/ferramentas`, `prefers-reduced-motion`, `aria-labelledby` da home sem alvo órfão, navegação mobile com foco e Escape). Não mede contraste, nome acessível nem regras do axe.
- **`@axe-core/playwright` não é dependência** (`web/package.json`: sem `axe`; `@playwright/test ^1.61.1`). Entrar como `devDependency` com versão exata, passando `verify-supply-chain` e `check:audit` (regra de dependências da `ITER-004`).
- **Grupos de E2E:** `web/tests/e2e-groups.json` é a fonte única (`public`, `cross-browser`, `public-manual`, `authenticated-local`, `authenticated-remote`); `tests/unit/e2e-groups.test.ts` **falha** se existir `*.spec.ts` em `tests/e2e/` sem grupo. O grupo `public` roda no CI (job "E2E Public") e no `check:predeploy` contra o build de produção (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, `--workers=1`). Páginas do `/lab` e o `Toast` (provedor só no `LabShell`) só são alcançáveis nos grupos `authenticated-*`: `authenticated-local` roda contra Supabase local e está **dormente** no CI até `vars.E2E_AUTH_LOCAL_ENABLED`; `authenticated-remote` depende do dono. **Consequência:** o que é do `/lab` só é provado por máquina no ciclo local autenticado, não no CI padrão.
- **Pontos de fixação de tema para o teste:** `ThemeProvider.tsx` e `DocumentTheme.tsx` (`components/providers/`); o @dev confirma o mecanismo (classe `.dark`, armazenamento) antes de escrever o teste de tema escuro.

### Contenção clínica e harness (invariante 5)

- As três páginas contidas continuam com `ClinicalReviewNotice` e `robots: { index: false, follow: true }` e fora do sitemap (`sitemap.ts`); `lib/dieta-renal-calculator.ts`, `lib/fluidoterapia-calculator.ts`, `lib/reposicao-eletrolitica-calculator.ts` têm testes de caracterização cujas fixtures (`*.cases.ts`) **não podem mudar**. `lib/tfg-calculator.ts` e `lib/aki-grading.ts` são motores clínicos: valores, limites e textos não mudam nesta story. `tests/unit/clinical-homologation-gates.test.ts:67-83` lê `requiresAuth` (`:70,83`).

### Divergências de estado fora do código

- `docs/STATUS.md` §1 diz `main` = `525aaa3` e a branch de trabalho `claude/great-euler-fw4v1w` "sem push"; o `main` atual é `a67c640` (merge do PR #31, que traz a Sprint 4). `docs/README.md:24` descreve a `ITER-004` como "InReview local", enquanto a story e o STATUS dizem `Done` (local/CI). Corrigir faz parte do AC de fechamento.

## Restrições explícitas

- **Decisão do dono nº 3 (D1) registrada em 2026-12-02: ramo A.** O resultado dos estágios IRIS 2-4 fica **aberto com aviso**, sem barreira de cadastro nesse ponto. O AC20 descreve só o ramo A; o ramo B (só conta profissional) ficou como alternativa descartada. Nada nesta story depende mais de decisão do dono, exceto o AC24a (leitor de tela, que não bloqueia o Done).
- **Contenção clínica (invariante 5).** `Dieta`, `Fluidoterapia` e `Reposição` continuam contidas (`ClinicalReviewNotice` + `noindex`, fora do sitemap). **Nenhum valor, fórmula, limite, tabela, arredondamento ou texto de resultado clínico muda** em `lib/*-calculator.ts`, `lib/tfg-calculator.ts`, `lib/aki-grading.ts` nem nos componentes. Qualquer rótulo clínico que o @ux queira reescrever volta ao veterinário (fora do escopo).
- **Testes de caracterização.** As fixtures `tests/unit/support/characterization/*.cases.ts` não mudam (o diff delas tem de ser vazio). Os testes `caracterizacao-{dieta,fluidoterapia,eletrolitos}.test.ts` seguem verdes **sem alterar nenhum valor esperado**. Se o harness precisar de ajuste estrutural (por exemplo, o stub de `react` aprender `useId`), o ajuste é só em `stubs/`, `tsx-harness-hooks.mjs` ou `component-adapters.ts`, registrado no Dev Agent Record e revisado pelo @qa; nunca no `*.cases.ts` nem nos testes.
- **CSP com nonce (ITER-003).** Nada de `<style>` ou `<script>` inline novo, nada de `dangerouslySetInnerHTML` novo e **nenhum `style={{ ... }}` novo**: estilo vai para classes/variáveis em `globals.css`. A política de estilo (`security-headers.ts:129`, `style-src` com `'unsafe-inline'`) existe hoje e **não** autoriza novo uso. A área logada usa nonce; as páginas públicas são estáticas e sem nonce (classes A e B, `STATUS.md` §4, decisão de 2026-12-02); transformar uma página pública em dinâmica (cookies) tem custo de cache e é tratado em D1/Riscos.
- **Migrations append-only; sem migration nesta sprint.** Se qualquer tarefa exigir migration, o executor sinaliza e para; o @po revê a story. `supabase/migrations_staged/` e `supabase/tests_staged/` não são tocados.
- **Sem PII** em fixtures, logs, relatórios do axe e artefatos de CI (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico). Os cenários de E2E usam dados sintéticos (como `Thor E2E` em `tools-functional.spec.ts:109`). O relatório do axe guarda regra, rota e seletor, nunca o texto digitado.
- **Dependências:** só `@axe-core/playwright` (devDependency, versão exata, D4). Nada de biblioteca de componentes, de ícones ou de formulário nova.
- **Service role** nunca em `'use client'`; esta story não toca em rotas de API nem em Supabase.
- **Next.js 16:** antes de mexer em `error.tsx`, redirecionamentos, `permanentRedirect`, `cookies()` ou páginas dinâmicas, o @dev lê o guia correspondente em `web/node_modules/next/dist/docs/` (`web/AGENTS.md`).
- **Autoridade:** `git push`, `gh pr create/merge` e gestão de MCP só com o @devops e confirmação do dono; esta story não faz commit nem push.
- **Verificação por máquina × verificação humana (declarada, não escondida).** Provável por máquina: axe (regras WCAG 2.0/2.1 A e AA do axe) nas rotas e estados do AC22; contraste **calculado** a partir dos tokens (AC6); teclado e árvore de acessibilidade via Playwright (`toMatchAriaSnapshot`, `getByRole`, foco). **Não provável por agentes:** o que um leitor de tela real anuncia (ordem, verbosidade, se a região `aria-live` é lida, se o erro é lido ao receber foco), contraste de texto em gradiente (o axe marca como "incompleto") e julgamento visual. Esses itens viram o roteiro do AC24 para o dono (ou para quem ele indicar) e uma **limitação declarada** em QA Results; nenhum agente afirma conformidade com leitor de tela.
- **Plano é estimativa:** a meta de nota (Frontend 61 para 78) é reavaliada ao fim; a de acessibilidade completa só se confirma após o roteiro manual.

## Dependências

- **Sprints 0 a 4 (`ITER-000` a `ITER-004`)** no `main` (`a67c640`). A `ITER-004` fornece o glob de testes com piso de cobertura (`web/tests/coverage-floor.json`: `src/lib/**` e `src/app/api/**`; componentes não entram no piso, mas todo arquivo novo em `src/lib` entra), o harness de caracterização, `e2e-groups.json` e o job "E2E Public". A `ITER-003` fornece a CSP híbrida e o hook de áreas A/B.
- **Decisão do dono nº 3 (D1):** registrada em 2026-12-02 (ramo A); não bloqueia mais nenhuma onda.
- **`ITER-005.1`** (a redigir pelo @sm, depois desta): recebe AC12, AC14, AC15, AC17, AC1(e) e as partes "lab" de AC8, AC9, AC22, AC23 e AC24. Depende do `Field` e dos tokens entregues aqui.
- **A Sprint 6** (remoção de componentes mortos, feature flag das três calculadoras, variáveis semânticas e tema escuro nativo, logos) vem depois e **não** é antecipada aqui (ver Fora de escopo).
- A story herda `ITER-004` como `Done` (QA gate CONCERNS, iteração 2). Seus follow-ups abertos (REL-004: instalação de navegador lenta no CI) afetam o tempo do job "E2E Public" quando o axe entrar.

## Critérios de aceitação

Cada critério indica o item do plano (Sprint 5, 1 a 7), a meta do plano, o comando da sprint ou o achado da auditoria (seções 3 e 5 de `docs/relatorios/auditoria-geral-2026-12-01.md`) que o origina. Os ACs marcados **[Dono]** são verificações humanas e **não** bloqueiam o Done.

### Especificação (comando da sprint: "@ux-design-expert com o squad design-chief especifica tokens de contraste e o componente Field")

1. **Especificação publicada antes de qualquer implementação.** Dado o código em `a67c640`, quando o @ux-design-expert (squad design-chief) conclui a Onda 0a, então existe `docs/ux/especificacao-contraste-e-field.md` (nome sugerido) com: (a) a **tabela de pares texto/fundo** (tema claro e escuro; fundos reais `--bg-main`, `--bg-alt`, `--card-bg`, branco, `#0A1628`, `#0C1E3D`, `#0F2244`) com a **razão de contraste medida** (fórmula e data registradas), o limiar aplicável (4,5:1 texto normal; 3:1 texto grande e componentes de interface) e o veredito antes/depois; (b) para cada token proposto, nome, valor claro, valor escuro e onde substitui o uso atual (`text-slate-400`, `text-science-400`, `text-gold-*`, `.text-gradient-brand`, badges); (c) o componente `Field`: API (props), estados (padrão, foco, erro, desabilitado, obrigatório), regras de associação (`label for`, `aria-describedby` na ordem dica → erro, `aria-invalid`), mensagem de erro, e o **comportamento de foco** (primeiro inválido, ordem do DOM, resumo para leitor de tela); (d) o inventário dos textos clínicos exibidos pelas duas telas de IRIS (para o AC21); (e) **→ ITER-005.1** (desenho do diálogo de confirmação, do toast de erro persistente e do `lab/error.tsx`). Origem: comando da sprint; plano itens 1, 2.

### Tokens de contraste (plano item 1; auditoria P1 "Contraste reprovado")

2. **Texto secundário legível nos dois temas.** Dado o texto secundário/mudo (hoje `text-slate-400`, `text-science-400`/`-300`, e o token `--text-muted`, que não tem consumidor), quando o contraste é calculado sobre os fundos reais da especificação (AC1), então todo par de texto normal é **≥ 4,5:1** no tema claro e no escuro (hoje 2,56 a 2,86 no claro), e a correção **alcança os usos reais** (por mapeamento de classes, utilitário ou token efetivamente consumido), não só a variável. **Limite de escopo (@po):** confirmado por grep em 2026-12-02 que `--text-muted` só tem as duas definições e que `text-slate-400` tem 193 ocorrências em 47 `.tsx` (76 em `app/lab` + `components/lab`, 80 em `components/ferramentas`, 24 em `app/auth` + `components/auth`). A correção é **uma mudança na camada de tema** (`globals.css`: token consumido por uma classe/utilitário único, ou remapeamento do texto secundário no tema claro) que alcança todos os usos de uma vez; **edição arquivo a arquivo** só é aceita nos arquivos que esta story já edita por outro AC e nos renderizados pelas rotas públicas do AC22. Fica proibido: reescrever classes nos arquivos do `/lab` que nenhum outro AC toca, mudar `bg-`/`border-`/`placeholder-` `slate-400` por tabela (só texto) e adotar as variáveis semânticas da Sprint 6. Se o mecanismo escolhido pelo @ux não alcançar algum uso fora das rotas públicas, o resíduo é listado na especificação (AC1) e vai para a `ITER-005.1`/Sprint 6, nunca ignorado em silêncio. Origem: plano item 1; auditoria P1 (`--text-muted` 2,69:1).
3. **Dourado como texto no tema claro.** Dado texto dourado sobre fundo claro, quando medido, então ≥ 4,5:1 (hoje 2,10 sobre `#F5F8FF`); o dourado sobre fundo escuro (7,42) e os preenchimentos/logotipos **não mudam**. O valor candidato `#8E7020` **não basta** sobre `#F5F8FF` (4,40) nem `#EBF1FC` (4,13): o @ux define o valor que passa nos fundos reais. Origem: plano item 1 ("dourado como texto no tema claro"); auditoria P1 (2,10:1).
4. **`.text-gradient-brand` legível no escuro.** Dado um título com `.text-gradient-brand` sobre fundo escuro, quando renderizado no tema escuro, então todos os pontos do gradiente têm contraste ≥ 3:1 (texto grande) contra o fundo da página (hoje 1,61 e 1,00 nos dois últimos pontos), sem alterar o aspecto no tema claro. Os 7 usos sem `dark:text-gradient-gold` (Contexto) ficam cobertos pela correção da classe ou por um par de classes único. Origem: plano item 1 ("`.text-gradient-brand` no escuro"); auditoria P1 (título "Laboratorial" quase invisível).
5. **Badges.** Dado cada badge (selos de estágio do IRIS, círculos numerados do TFG/IRA, selos do `FerramentasShowcase`, `.badge-clinical`), quando medido, então texto/fundo ≥ 4,5:1 (texto abaixo de 18,66px negrito) e a informação do estágio não depende só da cor (o número ou o nome está no texto). Hoje branco sobre `-500` mede 2,15 a 3,76. Origem: plano item 1 ("badges").
6. **Prova de contraste por máquina.** Dado os pares da especificação, quando `npm test` roda, então um teste unitário lê os valores de `globals.css` e dos mapeamentos, calcula a razão e **falha** se algum par ficar abaixo do limiar; o auxiliar de cálculo vive em `tests/unit/support/` (não em `src/lib`, para não mexer no piso de cobertura) e cobre o gradiente ponto a ponto, que o axe não avalia. Origem: plano item 1; critério "verificável por máquina".

### Componente `Field` (plano item 2; auditoria P1 "erros de formulário não associados", P2 "`Field` redefinido 6 vezes")

7. **Um único `Field`.** Dado a especificação (AC1), quando o componente é implementado em `web/src/components/ui/` (caminho final do @dev), então um controle dentro de um `Field` com dica e erro tem: nome acessível igual ao rótulo (`label for`/`id` gerado e estável); `aria-describedby` apontando para a dica e, quando existe, o erro; `aria-invalid="true"` só com erro; indicação de obrigatório acessível em texto (não só o asterisco); erro e dica com contraste do AC2. Teste unitário do que for função pura e `toMatchAriaSnapshot` no E2E público. Origem: plano item 2.
8. **Foco no primeiro erro.** Dado um formulário com erros de validação, quando o usuário envia por teclado (Enter ou botão), então o foco vai ao **primeiro campo inválido em ordem de DOM** e um resumo (quantidade e nomes dos campos) é anunciado em região viva; corrigir o campo remove `aria-invalid` e o texto de erro; sem erros, o foco não se move. Testado em Playwright com `page.keyboard` nos formulários públicos (planilha gratuita, controle de peso, IRIS; o `IRACalculator` fica atrás do `VetOnlyGate` e é coberto por teste do que for função pura e pela árvore de acessibilidade, não por E2E público). Os formulários do `/lab` (ciclo autenticado local): **→ ITER-005.1**. Origem: plano item 2 ("foco no primeiro erro").
9. **Aplicação e fim das duplicatas (fluxos públicos).** Dado o código depois da Onda 2, quando se busca as definições locais, então `Field`/`InputField` locais deixam de existir em `ControlePesoTool.tsx`, `IRACalculator.tsx` e na tela de IRIS unificada (o `InputField` de `TFGCalculator.tsx` some com a unificação do AC21, ou é migrado se o componente sobreviver), e esses componentes mais `FreePatientForm` e `FreeExamForm` da planilha gratuita usam o `Field`. **D3 = excluir:** `DietaRenalCalculator.tsx`, `FluidoterapiaCalculator.tsx` e `ReposicaoEletroliticaCalculator.tsx` **não são tocados** (diff vazio) e mantêm suas definições locais; um guardrail textual impede reintroduzir `function Field`/`InputField` local em `src/components`, com **lista de exceções nominal** só para esses 3 arquivos (motivo: contidos, sem página, Sprint 6 os move para trás de flag). Os formulários do lab (`ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`, `ReviewFields`; erro no campo em `PacienteForm`/`TutorForm`): **→ ITER-005.1**. Origem: plano item 2 ("aplicado às calculadoras e formulários do lab"; o @po aplica às calculadoras **montadas** nesta story e aos formulários do lab na 005.1).
10. **Caracterização intacta e contidas intocadas.** Dado D3 = excluir, quando `npm test` roda, então `caracterizacao-{dieta,fluidoterapia,eletrolitos}.test.ts` passam **sem alterar nenhum valor esperado**; o `git diff` de `tests/unit/support/characterization/` (fixtures, harness, stubs, adaptadores) e dos três componentes contidos é **vazio**. Se o `Field` entrar por qualquer caminho no grafo que o harness importa, o @dev para e sinaliza ao @po. Origem: restrição do plano ("continuam contidos"); risco herdado da `ITER-004`; decisão D3.

### Estadiamento IRIS (plano item 3; auditoria P1 "inputs sem nome acessível")

11. **IRIS operável e nomeado.** Dado a tela de estadiamento (a sobrevivente do AC21), quando inspecionada pela árvore de acessibilidade, então: cada campo (creatinina, SDMA, UPC, pressão) tem **nome acessível** e a unidade/dica está associada (`aria-describedby`); os botões de espécie e de linguagem têm **`aria-pressed`** coerente com o estado e nome sem ruído de emoji (emoji `aria-hidden`); existe **uma região `aria-live` montada desde o primeiro render** (vazia até haver resultado) que anuncia o estágio e a base (creatinina/SDMA/ambos) quando o resultado muda, sem ser recriada a cada cálculo; tudo é operável só por teclado, com foco visível. Origem: plano item 3 ("nomes acessíveis, `aria-pressed`, `aria-live` sempre montado").

### Tabela e gráficos (plano item 4)

12. **→ ITER-005.1.** _(Texto preservado para a 005.1.)_ **Tabela evolutiva do `/lab`.** Dado `LabEvolutionTable`, quando renderizada, então os cabeçalhos de coluna têm `scope="col"`, os de linha (parâmetro) `scope="row"` e os de grupo de categoria `scope="rowgroup"` onde existirem (padrão de `FreeEvolutionTable.tsx:189-305`); o contêiner de rolagem horizontal é **focável por teclado** (`tabIndex={0}`) com nome acessível e foco visível, e as setas rolam a tabela; os trechos exigidos pelos guardrails (`aria-expanded={!isCollapsed}`, "Faixa impressa no laudo quando completa", `laudos.filter(isLaudoInEvolution)`) continuam presentes. Origem: plano item 4; auditoria P1.
13. **Alternativa textual dos gráficos.** Dado `FreeChartsView` (único uso de `recharts`; `/lab` não tem gráficos hoje), quando há parâmetros selecionados, então cada gráfico tem nome acessível e uma **alternativa textual equivalente** (tabela de datas, valores, unidade e faixa de referência, ou resumo textual com os mesmos dados) disponível a leitor de tela e a teclado, que **acompanha a seleção**; os botões do seletor de parâmetros expõem `aria-pressed`; nenhuma informação fica só na cor da linha. Origem: plano item 4 ("alternativa textual para os gráficos").

### Toasts, `error.tsx`, atrasos e confirmação (plano item 5)

14. **→ ITER-005.1.** _(Texto preservado para a 005.1.)_ **Toast de erro persistente.** Dado um toast `type: 'error'`, quando exibido, então **não** é descartado por temporizador (nem há barra de progresso), permanece até o usuário fechá-lo pelo botão (alcançável por teclado, sem roubar o foco); os tipos `success`, `info` e `warning` mantêm o comportamento atual (6 s). A política de duração é uma função pura em `src/lib` com teste unitário (também cobre o piso). Verificação em E2E só no ciclo autenticado local (o provedor só existe no `LabShell`). Origem: plano item 5; auditoria P2 ("toasts de erro somem em 6 s").
15. **→ ITER-005.1.** _(Texto preservado para a 005.1.)_ **`app/lab/error.tsx`.** Dado uma exceção em página do `/lab`, quando o limite de erro do segmento é acionado, então a navegação do lab permanece, aparece título em português, botão "Tentar novamente" (`reset`) e link para `/lab`, **sem** stack, mensagem de erro nem dado do paciente; o log registra só `digest` e `name`, como `app/error.tsx`. Verificação: guardrail textual do arquivo e do contrato, mais forçar uma exceção localmente pelo @dev (não commitada); a prova em E2E é uma limitação declarada (sem rota de teste em produção). Origem: plano item 5; auditoria P2.
16. **Sem atrasos artificiais.** Dado o código depois da Onda 4, quando se busca `new Promise((r) => setTimeout(` em `src/components`, então a única ocorrência restante é `DietaRenalCalculator.tsx:233` (calculadora contida e sem página, intocada por D3; exceção nominal do guardrail); o atraso de `TFGCalculator.tsx:281` deixa de existir (removido ou eliminado junto com o componente na unificação do AC21); o estado de "calculando" que ficar sem uso é removido; o resultado aparece de forma síncrona; o texto do botão não promete espera. Os `setTimeout` legítimos (timeouts de rede, foco, animações decorativas) não são afetados. Guardrail impede o retorno. Origem: plano item 5 ("remover atrasos artificiais").
17. **→ ITER-005.1.** _(Texto preservado para a 005.1; a parte "`window.confirm`" do item 5 do plano é toda do `/lab`.)_ **Diálogo acessível no lugar de `window.confirm`.** Dado `AiResultReview.rejectReading` e `LaudoUploader.handleClearPdf`, quando o usuário aciona a ação, então abre um diálogo (`role="dialog"`/`alertdialog`, rótulo e descrição ligados) construído sobre `useAccessibleDialog`, com foco inicial na ação segura (cancelar), foco preso, Escape cancela, o foco volta ao acionador, e o **texto de aviso atual é preservado** (cota consumida não devolvida; reserva descartada). Nenhum `window.confirm` permanece em `src`; guardrail impede o retorno. O fluxo de confirmação e de recusa continua igual (mesmas chamadas de API). Origem: plano item 5 ("remover `window.confirm`").

### Funil e unificação (plano item 6; auditoria P1 "Funil do LeadGate contraditório")

18. **Flag morta removida.** Dado `src/`, quando se busca `vetdorim_leads_unlocked`, então não há ocorrência (as leituras de `TFGCalculator.tsx:215,272` deixam de existir; o valor nunca foi gravado, não há migração de dado). Guardrail impede o retorno. Origem: plano item 6 ("remover a flag morta").
19. **`LeadGate` da planilha gratuita alinhado à política de papéis.** Dado a planilha gratuita, quando um visitante vê os gates "Leitura com Inteligência Artificial", "Sincronização na Nuvem", "Portal do Tutor", "Gestão de Prontuários" e o upload do `FreeExamForm`, então nenhum CTA nem texto promete essas funções a uma "conta gratuita" criada pelo auto-cadastro (que só cria tutor); o texto e o destino refletem que o acesso profissional é concedido por aprovação (mesmo vocabulário de `VetOnlyGate`: "acesso profissional em implantação"), e o link de entrada para quem já tem conta profissional aponta para `/auth/login`. Teste E2E público: nenhum link "Criar conta" para `/auth/cadastro` acompanha uma promessa de função profissional. **Coerência com D1 = ramo A (@po):** a mesma regra vale para a tela de IRIS unificada: como o resultado completo fica aberto, **não existe CTA de cadastro condicionado ao resultado** (nada de "crie uma conta para ver/desbloquear a conduta, o protocolo ou as recomendações"); se a tela tiver um convite ao acesso profissional, é o mesmo bloco/vocabulário deste AC (aprovação, `/auth/login`), nunca "Criar conta grátis", e não promete nada que o resultado aberto já não mostre. O teste E2E público cobre a planilha gratuita **e** a tela de IRIS (estágio 2-4 calculado). Texto exato: especificação (AC1). Origem: plano item 6 ("alinhado à política de papéis"); auditoria P1.
20. **Desfecho dos estágios 2-4: ramo A (D1, decisão do dono de 2026-12-02).** Dado um resultado de estágio 2, 3 ou 4 na tela de IRIS, quando calculado por qualquer visitante (sem sessão, tutor ou vet), então:
    - o resultado completo (nome, descrição, subestágios, recomendações e monitoramento que a tela de TFG já exibe) aparece **igual para todos**, **com um aviso visível** junto ao resultado de que o estadiamento é de apoio e deve ser confirmado pelo médico-veterinário, reaproveitando literalmente um texto que as páginas já têm (por exemplo `estadiamento-iris/page.tsx:47`, "O resultado precisa ser confirmado pelo médico-veterinário.", ou `calculadora-tfg/page.tsx:64-65`), **sem texto clínico novo**;
    - `LeadGateOverlay`, o estado `isUnlocked` e a consulta de sessão do cliente (`getSession()`, `TFGCalculator.tsx:226-228`) deixam de existir na tela de IRIS: a página continua **estática** (classe B da CSP, sem cookies);
    - `lib/tfg-calculator.ts` **não muda** (diff vazio, coerente com AC21 e AC25): o campo `requiresAuth` permanece no motor, **sem uso na interface**; `clinical-homologation-gates.test.ts` não muda. A remoção do campo, se desejada, é limpeza da Sprint 6;
    - a propriedade `requires_auth` deixa de ser enviada no evento `iris_staging_used` (passaria a ser sempre falsa e enganosa); o evento continua emitido com as demais propriedades, e a mudança é registrada no Dev Agent Record;
    - teste: unitário/guardrail de que a tela não referencia `LeadGateOverlay`, `requiresAuth` nem `getSession`; E2E público de estágio 3 mostrando recomendações e o aviso, sem link para `/auth/cadastro`.
    - _Ramo B (só conta profissional): **descartado** pelo dono em 2026-12-02._
    Origem: plano item 6; decisão do dono nº 3 (D1).
21. **Uma só tela de IRIS.** Dado as rotas `/ferramentas/calculadora-tfg` e `/ferramentas/estadiamento-iris`, quando a unificação termina, então existe **uma** rota e **um** componente de estadiamento (rota sobrevivente: D2), a outra rota responde com **redirecionamento permanente** para ela, `canonical`, JSON-LD e `sitemap.ts` listam só a sobrevivente, e todos os links internos, posts MDX e testes (E2E e unitários, incluindo `iter003-csp-hybrid.test.ts:53` e `guardrails/referencias-clinicas.test.ts:71`) foram atualizados; o motor `lib/tfg-calculator.ts` continua a **fonte única** de cálculo e **não muda**; **cada texto clínico exibido na tela unificada já existe literalmente numa das duas telas atuais ou em `lib/tfg-calculator.ts`** (inventário antes/depois do AC1(d), conferido pelo @qa); o evento `iris_staging_used` continua emitido. Funcionalidades das duas telas (alternância tutor/veterinário do modelo ao vivo; subestágios e recomendações do TFG) são preservadas ou a retirada de alguma é decidida e registrada com o @po. Origem: plano item 6 ("unificar as duas telas de IRIS").

### axe, teclado e leitor de tela (plano item 7; comando da sprint)

22. **axe no E2E.** Dado `@axe-core/playwright` (versão exata, D4) como `devDependency`, quando o job "E2E Public" e o `check:predeploy` rodam, então um spec novo (por exemplo `web/tests/e2e/accessibility-axe.spec.ts`), **registrado em `web/tests/e2e-groups.json`** no grupo `public` (as rotas do `/lab` em `authenticated-local`: **→ ITER-005.1**), executa o axe com as tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` sobre as rotas e estados definidos pelo @qa na Onda 0b (no mínimo: `/`, `/blog`, `/ferramentas`, a tela de IRIS, `/ferramentas/injuria-renal-aguda` no estado bloqueado, `/ferramentas/controle-de-peso`, `/ferramentas/planilha-laboratorial` com paciente e exame criados pela interface, `/auth/login`, `/auth/cadastro`, as três páginas contidas) **nos temas claro e escuro** e **também em estados** (resultado calculado, erros de formulário exibidos, diálogo aberto), com **zero violações**. Exceções só numa lista versionada com regra, rota, motivo e responsável; regra desligada globalmente não é aceita. O resultado "incompleto" de contraste em texto com gradiente é coberto pelo AC6. O relatório não contém PII. `npm run check:predeploy` e `tests/unit/e2e-groups.test.ts` passam. Origem: plano item 7; comando da sprint.
23. **Teclado verificado por Playwright.** Dado os fluxos alterados, quando o spec de teclado roda, então: Tab alcança todos os controles em ordem lógica com foco visível; `Enter`/`Espaço` acionam os botões `aria-pressed` do IRIS e o estado muda; envio com erro leva o foco ao primeiro inválido (AC8); a alternativa textual dos gráficos e o seletor `aria-pressed` da planilha gratuita são alcançáveis por Tab (AC13). Tabela do `/lab` (AC12), diálogo (AC17) e toast (AC14): **→ ITER-005.1**. O spec novo ou ampliado entra em `e2e-groups.json`. Origem: comando da sprint ("valida teclado").
24. **Roteiro de leitor de tela (humano).** Dado a conclusão da Onda 5, quando o @qa fecha o gate, então existe `docs/qa/roteiro-leitor-de-tela-ITER-005.md` (nome sugerido) com passos curtos e resultado esperado para: IRIS (campos, botões `aria-pressed`, anúncio do resultado e do aviso), um formulário público com erro (foco e leitura do erro e do resumo) e a alternativa dos gráficos da planilha gratuita (tabela evolutiva do lab, toast, diálogo e `lab/error.tsx` entram no roteiro da `ITER-005.1`), para ao menos um leitor de tela de desktop e um móvel. **[Dono]** AC24a: executar o roteiro e colar o resultado no STATUS (sem PII). **Não bloqueia o Done**; o QA Results registra a **limitação declarada** (nenhum agente tem leitor de tela real) e a conformidade AA completa só é afirmada depois do AC24a. Origem: comando da sprint ("valida teclado e leitor de tela").

### Invariantes, gates e fechamento

25. **Invariantes e segurança.** Nenhuma migration nova; `.staged` com `git diff` vazio; nenhum `style={{}}`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo (contagem medida pelo @dev antes e depois, guardrail ou conferência do @qa); `ClinicalReviewNotice`, `noindex` e a ausência das três contidas no sitemap intactos; diff de `lib/*-calculator.ts`, `lib/tfg-calculator.ts` e `lib/aki-grading.ts` **vazio**; diff de `DietaRenalCalculator.tsx`, `FluidoterapiaCalculator.tsx`, `ReposicaoEletroliticaCalculator.tsx` e de `tests/unit/support/characterization/` **vazio** (D3); nenhum texto de resultado clínico novo nos componentes (inventário do AC21); só a dependência do AC22 entra, passando `verify-supply-chain` e `check:audit`. Origem: `.claude/CLAUDE.md`, invariantes 1 a 7; restrições da story.
26. **Gates verdes, STATUS e graphify.** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura; nenhum escopo cai abaixo do piso de `tests/coverage-floor.json`), `npm run build` e `npm run check:predeploy` verdes em `web/`. `docs/STATUS.md` atualizado: `main` e branch corrigidos (hoje `525aaa3` registrado, real `a67c640`), contagens, Sprint 5 como `InReview`/`Done` local (parcial: `ITER-005.1` pendente), D1 já registrada pelo @po em 2026-12-02 (conferir), AC24a pendente; `docs/README.md` indexa a story, a especificação do AC1 e o roteiro do AC24 e corrige a linha da `ITER-004`. `graphify update .` ao fim (se a ferramenta não estiver instalada, registrar). O CI remoto fica verde **depois** do push do @devops (a story não faz push). Origem: gate de saída de `.claude/CLAUDE.md` e do plano.
27. **QA gate.** `@qa *qa-gate` reexecuta os gates, confere com evidência os ACs desta story (AC1 a AC26, exceto os marcados **→ ITER-005.1**), faz a revisão manual no lugar do CodeRabbit (regressão clínica, mudança de cor de marca, estados cobertos pelo axe, falsa sensação de conformidade) e registra o veredito e a limitação do AC24 em QA Results. Origem: comando da sprint ("Feche com @qa *qa-gate").

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| **D1** | O resultado dos estágios IRIS 2-4 fica (A) aberto com aviso ou (B) exige conta profissional (decisão pendente nº 3 do plano). **Resposta registrada: ramo A — aberto com aviso, sem barreira de cadastro nesse ponto. Data: 2026-12-02. Quem: dono (resposta direta ao orquestrador), registrada pelo @po.** Efeito: AC20 só no ramo A; AC19 vale também para a tela de IRIS (sem CTA de cadastro condicionado ao resultado); a página de IRIS continua estática | **Dono** | Esta tabela; `docs/STATUS.md` §4 "Registradas"; plano, "Decisões pendentes do dono", item 3 | Nada (decidida) |
| D2 | `[AUTO-DECISION]` Qual rota sobrevive à unificação: **`/ferramentas/estadiamento-iris`** (motivo: o `canonical` das duas páginas já aponta para ela, é a rota do sitemap e dos posts MDX e do `ferramentas/page.tsx`); `/ferramentas/calculadora-tfg` vira redirecionamento permanente. O modelo de interação (resultado ao vivo ou botão de calcular) e o conjunto de funções preservadas ficam na especificação do @ux; o mecanismo do redirecionamento (`redirects()` ou `permanentRedirect`) é do @dev conforme os guias do Next 16. **Confirmada pelo @po (2026-12-02)** por grep: `canonical` de ambas = `/ferramentas/estadiamento-iris` (`calculadora-tfg/page.tsx:17`, `estadiamento-iris/page.tsx:12`); `sitemap.ts:10,12` lista as duas (a `:10` sai); sem `redirects()` em `next.config.ts`; links a atualizar: `app/page.tsx:261,911`, `not-found.tsx:61`, `marketing/Footer.tsx:27`, `marketing/FerramentasShowcase.tsx:22`, `tests/e2e/tools-functional.spec.ts:9,68`, `tests/e2e/public-flows.spec.ts:10,61`, `tests/unit/iter003-csp-hybrid.test.ts:53`, `tests/unit/guardrails/referencias-clinicas.test.ts:71`; JSON-LD com `id="calculadora-tfg-schema"` (`calculadora-tfg/page.tsx:37`) sai com a página. A sobrevivente já é a dos dois posts MDX, de `ferramentas/page.tsx:25`, `FerramentasShowcase.tsx:32`, `seo-metadata.spec.ts:20` e `frontend-safety.test.ts:228` (`isAnalyticsAllowedPath`) | @ux-design-expert com @po (revisão) | Especificação do AC1 e Dev Agent Record | AC21 |
| D3 | Incluir ou excluir da migração para `Field` as três calculadoras contidas (Dieta, Fluidoterapia, Reposição). **Decisão do @po (2026-12-02): EXCLUIR.** Motivo: (1) benefício zero para o usuário hoje: nenhuma `page.tsx` as importa (confirmado por grep; as páginas só montam `ClinicalReviewNotice`) e o axe não as alcança; (2) risco real em código clínico protegido: `Fluidoterapia` e `Reposição` são carregadas pelo harness da `ITER-004`, cujo stub de `react` só tem `useState` (`stubs/react.mjs`), lê os estados por índice e rejeita handler assíncrono (`harness.ts:99`); (3) a auditoria as chama de "calculadoras mortas" e a Sprint 6 (item 1) as move para trás de flag, e a Sprint 8 decide a homologação: mexer agora é retrabalho. O "aplicado às calculadoras" do plano é cumprido nas calculadoras **montadas** (IRIS, IRA, controle de peso); a reaplicação nas contidas acompanha a reativação delas. Consequências: AC9 (exceção nominal no guardrail), AC10 (diff vazio), AC16 (o atraso da Dieta fica, como exceção nominal), Onda 2c removida | @po | Esta tabela e Change Log | Nada (decidida) |
| D4 | Versão exata de `@axe-core/playwright` e a política de exceções do axe (lista versionada, quem aprova) | @qa, com @dev | Dev Agent Record e especificação do @qa (Onda 0b) | AC22 |
| D5 | Nomes e valores dos tokens de contraste (claro e escuro) e como a correção alcança os usos de `text-slate-400`/`text-science-*`/`text-gold-*` sem ainda adotar o sistema de variáveis semânticas da Sprint 6 | @ux-design-expert (design-chief) | Especificação do AC1 | AC2 a AC5 |

### Pendentes do dono (registradas pelo @dev na Onda 6; não bloqueiam o InReview)

| # | Pendência | Estado atual mantido |
|---|---|---|
| (a) | **UPC = 0 — DECIDIDA pelo dono em 2026-12-02 (fecha CLIN-005 e CLIN-006):** nos campos opcionais da tela de IRIS (SDMA, UPC e pressão arterial), zero digitado mostra "Resultado não é válido", com erro no campo e sem classificação; campo em branco é "não avaliado". Negativo e texto não numérico seguem a mesma regra do zero (extensão do orquestrador: entrada impossível). Implementado em `web/src/lib/iris-staging.ts` (`parseIrisForm`), com teste unitário escrito antes e teste de navegador em `iris-unificada.spec.ts`. `lib/tfg-calculator.ts` sem mudança. | Implementada |
| (b) | **Pares P1–P6** de textos clínicos equivalentes (§7.7 da especificação): mantidos os dois textos de cada par (caminho conservador do orquestrador); enxugar é revisão clínica do dono | Os dois textos de cada par |
| (c) | **Revisão visual:** `slate-400` e `slate-500` com a mesma cor no tema claro; gradiente da marca dourado no tema escuro | Como implementado na Onda 1 |

## Definição de pronto

- **AC1 (a-d), AC2 a AC11, AC13, AC16, AC18 a AC23 e AC25 a AC27 atendidos e evidenciados** (saídas dos gates, relatório do axe sem PII, razões de contraste, nomes dos testes) no Dev Agent Record, no escopo desta story (os itens marcados **→ ITER-005.1** não contam aqui). **AC20** no ramo A (D1, 2026-12-02).
- **AC24 (parte automática):** o roteiro existe e o limite está declarado. **AC24a [Dono]** (leitor de tela real) fica pendente e **não bloqueia o Done**; só depois dele se afirma conformidade AA completa.
- **Gate de saída:** `npm run lint`, `npm run typecheck` e `npm test` verdes (com o piso de cobertura), mais `build` e `check:predeploy`.
- **axe sem violações** nas rotas, temas e estados do AC22 (com a lista de exceções, se houver, aprovada pelo @qa); teclado verificado por Playwright (AC23).
- **Caracterização das calculadoras contidas verde sem alterar valor esperado**; diff vazio nos três componentes contidos e em `tests/unit/support/characterization/` (AC10, D3); contenção intacta (AC25).
- Nenhuma migration; `.staged` intocado; sem inline novo (CSP).
- Decisões D2, D4 e D5 registradas na especificação/Dev Agent Record; D1 e D3 já registradas (2026-12-02).
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`.
- **Nada é aplicado em produção por esta story.** A publicação segue o fluxo `@devops *push` com confirmação do dono. A meta do plano (Frontend 61 para 78) é estimativa, reavaliada ao fim da sprint.

## Fora de escopo

- Remover componentes mortos (os 4 de UI e as três calculadoras), feature flag das calculadoras contidas, `jspdf` dinâmico, quebra de `app/page.tsx` e de `parse-laudo`, variáveis semânticas e tema escuro nativo, eliminação dos 418 hex literais, de `style` inline e de `!important`, alinhamento da paleta ao manual de marca, tabela evolutiva compartilhada entre `lab` e `lab-free`, logos: **Sprint 6**.
- **`ITER-005.1` (corte do @po):** tabela evolutiva do `/lab` (AC12), toast de erro persistente (AC14), `app/lab/error.tsx` (AC15), diálogo no lugar de `window.confirm` (AC17), desenho desses três no AC1(e), `Field` e foco no primeiro erro nos formulários do lab (`ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`, `ReviewFields`), axe e teclado no grupo `authenticated-local`, roteiro de leitor de tela dessas telas. Candidato a entrar na 005.1 como follow-up: `aria-live` sempre montado no `IRACalculator` (calculadora montada).
- **Calculadoras contidas (D3 = excluir):** `DietaRenalCalculator`, `FluidoterapiaCalculator` e `ReposicaoEletroliticaCalculator` não são tocadas (nem `Field`, nem atraso da Dieta, nem `aria-live`); voltam ao tema na Sprint 6 (flag) ou na reativação (Sprint 8).
- Mudar qualquer valor, tabela, limite, arredondamento ou texto de resultado clínico; homologação clínica e reativação das calculadoras contidas (Sprint 8).
- Gráficos longitudinais no `/lab`, SDMA/UPC no `/lab` e estadiamento a partir do histórico (Sprint 8); cadastro/aprovação de veterinário (Sprint 8) — o AC19 só alinha o texto ao estado atual.
- Autorização por clínica, rotas de API, migrations, RLS.
- `aria-live` sempre montado em `IRACalculator` e nas calculadoras contidas: observação abaixo, sem AC (não consta do item 3 do plano); decisão do @po: o do `IRACalculator` vira candidato da `ITER-005.1`; o das contidas fica com elas (D3).
- Teste automatizado de `lab/error.tsx` em tempo de execução e verificação em CI de Toast/diálogo do `/lab` (tema da `ITER-005.1`).
- Auditoria de acessibilidade completa fora dos fluxos listados no AC22; testes de leitor de tela por agentes (impossível neste ambiente).
- Auth (`LoginForm`, `CadastroForm`, `RecoverForm`, `ResetForm`): não são "calculadoras nem formulários do lab" no plano; entram no AC22 (axe) e, se o axe acusar, tratados como achado (follow-up), sem migração para `Field` nesta story.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: não disponível neste ambiente. A CLI só roda em WSL; `core-config.yaml` a habilita (`coderabbit_integration.enabled: true`, modo WSL), mas o ambiente desta story não tem WSL. **Revisão por @qa**, manual, registrada em QA Results (mesmo padrão de `ITER-000` a `ITER-004`), com foco em: regressão de valores clínicos e de contenção, mudança de cor que altere a identidade de marca, estados cobertos pelo axe (não só a carga inicial), falsa sensação de conformidade (axe cobre parte das regras), CSP (nada inline novo), e dependência nova.

**Story Type Analysis**
- **Primary Type**: Frontend (acessibilidade, UX, componentes, tokens).
- **Secondary Type(s)**: Architecture (componente compartilhado `Field` que substitui 6 definições; unificação de duas rotas), Security (funil e política de papéis; CSP com nonce; dependência de teste), API (nenhuma rota muda; só consumo).
- **Complexity**: Alta (L a XL; ver Complexidade).

**Specialized Agents**
- Primário: @ux-design-expert (squad design-chief) para a especificação; @dev para a implementação; @qa para axe, teclado, roteiro e gate.
- Consulta: @architect (lugar do `Field` em `components/ui/` e a unificação de rotas), @po (D2, D3, corte da story, ramo de D1 aplicado).

**Quality Gates (como não há CodeRabbit, cada ponto é manual)**
- [x] Pre-Commit (@dev): lint, typecheck e `npm test` antes de marcar a story para revisão; conferência de que `*.cases.ts` não mudou; contagem de `style={{`/inline antes e depois.
- [ ] Pre-PR (@devops): conferir o spec novo no `e2e-groups.json`, o tempo do job "E2E Public", a dependência nova (versão exata, supply chain), ausência de PII no relatório do axe.
- [ ] Pre-Deployment: não se aplica a esta story; sem migration.

**Self-Healing Configuration**: não aplicável (sem CodeRabbit). O ciclo equivalente é o QA Loop do @qa (máx. 5 iterações; `workflow-execution.md`).

**Focus Areas**: contraste real nos fundos reais (não só o token); `Field` sem quebrar o harness; foco e anúncio de erro; unificação das rotas sem perder SEO nem testes; funil coerente com `route-authorization.ts`; nada inline novo.

## Tasks / Subtasks

Fluxo em ondas. Uma onda só começa quando o critério de saída da anterior está registrado no Dev Agent Record. Dentro de uma onda, os blocos marcados "paralelo" podem andar juntos.

### Onda 0 — Especificação e linha de base (0a @ux-design-expert + design-chief; 0b @qa; paralelas)
**Entrada:** story `Ready`. **Saída:** `docs/ux/especificacao-contraste-e-field.md` (AC1) e `docs/qa/` com a lista de rotas/estados do axe, a política de exceções (D4) e a **linha de base de violações** medida antes de qualquer mudança. ACs: AC1; insumo de AC22 a AC24.
- [x] 0a. Medir e tabelar os pares de contraste reais (claro/escuro, fundos reais), propor tokens (D5) e o mapeamento para `text-slate-400`/`text-science-*`/`text-gold-*`, `.text-gradient-brand` e badges (AC1 a, b)
- [x] 0a. Especificar o `Field` (API, estados, associação ARIA, foco no primeiro erro, resumo) e o inventário de textos clínicos das duas telas de IRIS (AC1 c, d)
- [x] 0b. Definir as rotas e os estados do axe do grupo `public` (AC22), a política de exceções e a versão de `@axe-core/playwright` (D4)
- [x] 0b. Se o ambiente permitir, rodar o axe sobre `a67c640` e registrar a linha de base (violações por regra e rota; sem PII); se não permitir, declarar a limitação
- [x] 0b. Rascunhar o roteiro de leitor de tela (AC24)

### Onda 1 — Tokens de contraste (@dev)
**Depende de:** 0a. **Saída:** AC2 a AC6 verdes. ACs: AC2 a AC6.
- [x] Teste de contraste calculado em `tests/unit/` com auxiliar em `tests/unit/support/`, escrito **primeiro** (falha nos pares atuais) (AC6)
- [x] Implementar os tokens e o mapeamento em `globals.css` e nos usos, sem `style` inline novo e sem tocar em logotipos (AC2 a AC5)
- [x] Corrigir `.text-gradient-brand` no escuro e os 7 usos sem par `dark:` (AC4)
- [x] `npm run lint`, `typecheck`, `test`

### Onda 2 — `Field` e formulários públicos (@dev; 2b depois do 2a)
**Depende de:** 0a e 1. **Saída:** AC7 a AC10. ACs: AC7 a AC10.
- [x] 2a. Implementar o `Field` em `components/ui/` com testes do que for função pura (AC7); o harness de caracterização **não** é tocado (D3)
- [x] 2a. Foco no primeiro erro e resumo em região viva (AC8)
- [x] 2b. Migrar `ControlePesoTool`, `IRACalculator` (IRA), `FreePatientForm` e `FreeExamForm` (AC9); o `InputField` do `TFGCalculator` sai na Onda 4 (unificação)
- [x] Guardrail contra `Field`/`InputField` local novo, com exceção nominal só para as 3 contidas (AC9); conferir diff vazio das contidas e de `tests/unit/support/characterization/` (AC10)
- [x] `npm run lint`, `typecheck`, `test`

### Onda 3 — Gráficos da planilha gratuita (@dev)
**Depende de:** 0a e 1. **Saída:** AC13. (AC12, AC14, AC15 e AC17 → `ITER-005.1`; o AC16 é feito na Onda 4, junto da unificação, porque o atraso está no `TFGCalculator`.)
- [x] 3b. `FreeChartsView` com alternativa textual e `aria-pressed` (AC13)
- [x] `npm run lint`, `typecheck`, `test`, `build`

### Onda 4 — IRIS e funil (@dev)
**Depende de:** Ondas 1 e 2 (D1 registrada em 2026-12-02: ramo A). **Saída:** AC11, AC16, AC18 a AC21. ACs: AC11, AC16, AC18 a AC21.
- [x] Unificar as duas rotas de IRIS (D2): componente único, redirecionamento permanente, `canonical`, JSON-LD, `sitemap.ts`, links internos, MDX e testes (AC21)
- [x] Nomes acessíveis, `aria-pressed`, região `aria-live` sempre montada (AC11)
- [x] Remover `vetdorim_leads_unlocked` e o desbloqueio por qualquer sessão (AC18)
- [x] Remover o atraso artificial do `TFGCalculator.tsx:281` (ou eliminá-lo com o componente) e o estado de "calculando" que sobrar; guardrail com exceção nominal da Dieta (AC16)
- [x] Alinhar `lab-free/LeadGate`, `FreeLabApp.tsx:250` e qualquer convite de acesso na tela de IRIS à política de papéis (AC19)
- [x] Desfecho dos estágios 2-4 no **ramo A** (AC20): resultado completo aberto com aviso reaproveitado; sem `LeadGateOverlay`, `isUnlocked`, `getSession`; `requires_auth` fora do evento; `lib/tfg-calculator.ts` intocado
- [x] Conferir o inventário de textos clínicos antes/depois e que `lib/tfg-calculator.ts` não mudou (AC21, AC25)
- [x] `npm run lint`, `typecheck`, `test`, `build`

### Onda 5 — axe, teclado e roteiro (@qa; com @dev para o que o axe acusar)
**Depende de:** Ondas 1 a 4. **Saída:** AC22 a AC24. ACs: AC22 a AC24.
- [x] Escrever o spec do axe, registrá-lo em `e2e-groups.json` (grupo `public`) e fazer `tests/unit/e2e-groups.test.ts` passar (AC22)
- [x] Spec de teclado dos fluxos alterados (AC23)
- [x] Tratar as violações com o @dev; exceções só pela lista versionada (AC22)
- [x] Concluir o roteiro de leitor de tela (AC24) e a limitação declarada

### Onda 6 — Fechamento (@dev, @devops e @qa)
**Depende de:** Ondas 0 a 5. ACs: AC25 a AC27.
- [x] Gates completos (AC26); busca textual por inline novo, PII e dependências (AC25)
- [x] Atualizar `docs/STATUS.md` (corrigir `main`) e `docs/README.md`; `graphify update .` (AC26) — `graphify` não instalado neste ambiente: não executado (registrado)
- [ ] `@qa *qa-gate` (AC27)

### Dono (humano; nada aqui bloqueia o Done)
- [x] Responder **D1**: ramo A, 2026-12-02 (registrado pelo @po)
- [ ] AC24a: executar o roteiro de leitor de tela em ao menos um leitor de desktop e um móvel e colar o resultado (sem PII) no STATUS

## Dev Notes

- **Reaproveite, não recrie:** o vocabulário de `VetOnlyGate` ("acesso profissional em implantação") para o AC19, `lib/route-authorization.ts` (regras de papel, só como referência de política), `lib/tfg-calculator.ts` (motor único de IRIS), `tests/e2e-groups.json` + `scripts/run-e2e-group.mjs`, `tests/unit/e2e-groups.test.ts`.
- **Harness (D3 = excluir, @po 2026-12-02):** como as três contidas não são tocadas, o `Field` não entra no grafo que o harness importa e pode usar `useId`/`useRef`/`useEffect` livremente. A análise abaixo fica como referência para quem reativar as contidas: o `Field` não pode usar hooks de React que o stub não tenha **na árvore que o harness importa**; como o harness resolve `@/` e transpila `.tsx`, qualquer módulo importado pelas calculadoras caracterizadas entra no grafo. Opções do @dev: (a) estender o stub (`useId`, `useRef`, `useEffect` como no-ops), registrando; (b) manter hooks em um arquivo que as calculadoras contidas não importem. Foco no primeiro erro **não pode** viver dentro do `handleSubmit`/`calc` das calculadoras caracterizadas (o evento do harness só tem `preventDefault` e `currentTarget.fields`): deve ficar em efeito dentro do `Field` ou em um wrapper do formulário. Preservar `name`, ordem e quantidade de `useState` (`FLUIDOTERAPIA_STATE` usa índices 0 a 5) e o `onSubmit` síncrono.
- **`--text-muted` sem consumidor:** a correção tem de ser pela camada que os componentes usam (classes do Tailwind v4 / `@theme` em `globals.css`), com mapeamento claro de `text-slate-400`/`text-science-400`. Não migrar para variáveis semânticas amplas (Sprint 6).
- **Gradiente e axe:** `background-clip: text` com `-webkit-text-fill-color: transparent` faz o axe devolver "incompleto" para contraste; por isso o AC6 calcula os pontos do gradiente.
- **Temas no E2E:** descobrir o mecanismo de tema (`ThemeProvider.tsx`, `DocumentTheme.tsx`; classe `.dark`) antes do spec; as páginas de ferramentas públicas são estáticas (classe B da CSP).
- **Unificação de IRIS:** o redirecionamento deve preservar `canonical` e entrar no sitemap só uma vez; conferir o `isAnalyticsAllowedPath` e o evento `iris_staging_used` na tela sobrevivente; atenção a `public-flows.spec.ts:59-62` (link "Consultar faixas IRIS" aponta para `/ferramentas/calculadora-tfg`) e `tools-functional.spec.ts:67-94` (seletores `#species`, `#creatinina`, botão "Classificar faixa" e heading "Ver estadiamento completo" mudam com a unificação).
- **D1 = ramo A:** a tela de IRIS não consulta sessão nem papel; continua estática (classe B da CSP). Não importar cliente Supabase na tela unificada.
- **Observação (sem AC):** o padrão "região `aria-live` montada junto do resultado" se repete em `IRACalculator.tsx:341`, `FluidoterapiaCalculator.tsx:78`, `ReposicaoEletroliticaCalculator.tsx:120,224,230,287,339,391` e `DietaRenalCalculator.tsx:396`; só o IRIS está no item 3 do plano. Sugerir ao @po um follow-up para o IRA (calculadora montada).
- **`ProfileForm.tsx:89,171,220`:** mensagens de sucesso são redefinidas em 3-4 s; não verificado se isso é problema de tempo ajustável; fora do escopo.
- **Contraste do manual de marca:** o dourado do manual (`#BFA27E`) tem contraste ainda menor sobre claro que `#C8A97A`; usar dourado como texto no claro exige o tom escuro da especificação, não o do manual.
- **Grafo:** `graphify explain "authorizeClinicAccess()"` não é relevante aqui; usar `graphify affected` nos componentes de `components/ferramentas/` e em `globals.css` antes de remover as definições locais de `Field`; `graphify update .` ao fim.

## Testing

- **Unidade (`node:test`):** contraste calculado (AC6), função(ões) puras do `Field` (AC7), guardrails textuais (sem `vetdorim_leads_unlocked`; sem `new Promise((r) => setTimeout(` em componentes, exceção nominal da Dieta; sem `Field` local, exceção nominal das 3 contidas; tela de IRIS sem `LeadGateOverlay`/`requiresAuth`/`getSession`), `e2e-groups.test.ts`, e a suíte de caracterização **sem mudança de valor esperado** e sem diff (AC10). Arquivos novos em `src/lib` entram no piso de cobertura. (Toast, `window.confirm`, `lab/error.tsx`, `LabEvolutionTable`: `ITER-005.1`.)
- **E2E (Playwright):** `accessibility-axe.spec.ts` (AC22) e teclado/árvore de acessibilidade (AC23) no grupo `public`; IRIS estágio 3 aberto com aviso e sem link de cadastro (AC19, AC20); redirecionamento 308 de `/ferramentas/calculadora-tfg` (AC21). Dados sintéticos; `emulateMedia` para tema e movimento reduzido.
- **Manual:** roteiro de leitor de tela (AC24, dono), revisão visual do @ux das cores novas, revisão do @qa no lugar do CodeRabbit.
- **Limites declarados:** o axe cobre só parte das regras do WCAG; não avalia gradiente nem o anúncio real do leitor de tela; os tokens alcançam o `/lab` pela camada de tema (AC2), mas o axe do `/lab` é da `ITER-005.1`.

## Riscos

- **`Field` quebra o harness de caracterização.** Eliminado por D3 = excluir (as contidas não são tocadas). Resíduo: o `Field` entrar indiretamente no grafo do harness (por exemplo, um componente compartilhado importado pelas contidas). Mitigação: AC10 (diff vazio nas contidas e no harness; `caracterizacao-*` verdes).
- **Mudança de cor altera a identidade de marca** (dourado, azul secundário) ou deixa o tema escuro pior. Mitigação: o tom novo só vale para texto sobre fundo claro; preenchimentos, logos e o escuro (que já passa) não mudam; revisão visual do @ux; paleta × manual fica na Sprint 6.
- **Corrigir `--text-muted` não corrige a tela** (sem consumidores). Mitigação: AC2 exige que a correção alcance os usos reais e o axe valida no navegador.
- **Falsa sensação de conformidade.** O axe acha parte dos problemas e não vê gradiente nem leitor de tela. Mitigação: AC6 (cálculo), AC23 (teclado), AC24 (roteiro humano) e limitação declarada em QA Results.
- **D1 respondida (ramo A, 2026-12-02).** Risco residual: o resultado aberto mostra recomendações a qualquer visitante, como `/ferramentas/estadiamento-iris` já faz hoje. Mitigação: aviso visível reaproveitado (AC20), nenhum texto clínico novo (AC21), nenhum CTA que prometa "desbloquear" (AC19).
- **Unificar as rotas quebra links, SEO ou testes.** Seis lugares de código, dois posts MDX, três specs E2E e dois testes unitários referenciam as rotas. Mitigação: redirecionamento permanente, `canonical` e sitemap atualizados, busca textual das duas rotas, `check:predeploy`; texto clínico só removido se duplicado (AC21).
- **Texto clínico alterado sem querer** ao fundir as duas telas (há dois `STAGE_META`). Mitigação: inventário antes/depois (AC1 d, AC21), revisão do @qa; texto novo volta ao veterinário.
- **O axe nas páginas estáticas pode ficar instável** (animações do framer-motion, instalação lenta de navegador no CI, REL-004 da `ITER-004`). Mitigação: `reducedMotion`, esperar estados estáveis, um navegador (Chromium) no job `public`.
- **Piso de cobertura:** arquivo novo em `src/lib` sem teste derruba o escopo. Mitigação: toda função pura nova nasce com teste; componentes não entram no piso.
- **Regressão visual sem baseline automatizada** (não há testes de captura de tela). Mitigação: revisão visual do @ux e verificação manual nos dois temas; E2E de layout existentes (`mobile-layout`, `tools-functional`) seguem verdes.
- **Escopo grande para uma story.** Decidido pelo @po (2026-12-02): corte por **superfície verificável**: esta story fica com os fluxos públicos (provados no CI pelo grupo `public`); o `/lab` (provado só no ciclo autenticado local) vai para a `ITER-005.1`.
- **Dependência nova** (`@axe-core/playwright`) amplia a cadeia de suprimentos. Mitigação: versão exata, `verify-supply-chain`, `check:audit`, apenas `devDependency`.

## Complexidade

**Depois do corte do @po (2026-12-02): L** (cerca de 4 a 5 dias de agente: especificação, tokens, `Field` em 5 componentes públicos, unificação de IRIS no ramo A, gráficos da planilha, axe/teclado públicos); a `ITER-005.1` estima-se em M. Estimativa original do @sm, antes do corte: L a XL (5 a 8 dias de agente, acima dos 3 a 4 do plano: a especificação do @ux, as 6 migrações de `Field` mais 7 formulários do lab com o risco do harness, a unificação das duas telas de IRIS com reconciliação de textos e a nova camada de axe/teclado somam trabalho que o plano tratou como itens curtos). Valor de negócio: usuários de teclado, leitor de tela e baixa visão passam a conseguir usar as ferramentas e o lab, e o funil deixa de prometer a um tutor o que só um profissional acessa. Meta do plano: Frontend 61 para 78 (estimativa, reavaliada ao fim da sprint; a parte de leitor de tela só se confirma após o AC24a).

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-02 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalva (D1 aguardando o dono)**

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo, valor, dependências e relação com as Sprints 4 e 6 explícitos |
| 2. Guia técnico | PASS | Arquivos e linhas, tokens, harness, CSP e E2E apontados |
| 3. Eficácia das referências | PASS | Referências por arquivo:linha e seção; resumo no corpo |
| 4. Autocontenção | PASS | Suposições, limites do axe e casos de borda declarados |
| 5. Testes | PASS | Máquina × humano separados; cenários e grupos de E2E nomeados |
| 6. CodeRabbit | N/A | Indisponível neste ambiente; revisão por @qa registrada (padrão `ITER-000` a `ITER-004`) |

**Ressalvas para o @po:** (1) D1 depende do dono; (2) D2 e D3 foram tomadas como `[AUTO-DECISION]` e podem ser revertidas sem reescrever ACs; (3) divergências do plano registradas no Contexto (`--text-muted` sem consumidor; tabela do lab-free já cumpre o item 4; `/lab` sem gráficos; três calculadoras não montadas; as duas telas de IRIS usam o mesmo motor); (4) corte sugerido em `ITER-005.1` se a Onda 2 estourar.

## Validação do PO

**Data:** 2026-12-02 · **Validador:** @po (Pax), `*validate-story-draft`, modo autônomo · **Nota: 9/10 · Decisão: GO** (com os ajustes abaixo já aplicados) · **Confiança:** alta para os fluxos públicos.

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | |
| 2 | Descrição completa | 1 | Problema, usuários e valor explícitos |
| 3 | ACs testáveis | 1 | Dado/Quando/Então; ACs condicionais (AC9/10 por D3, AC20 por D1) resolvidos nesta validação |
| 4 | Escopo IN/OUT | 0,5 | AC2 sem limite para 193 usos de `text-slate-400` (corrigido); corte da story definido |
| 5 | Dependências | 1 | Sprints 0-4, D1, `ITER-005.1` |
| 6 | Complexidade | 1 | L-XL declarado; L após o corte |
| 7 | Valor de negócio | 1 | |
| 8 | Riscos | 1 | Harness, marca, falsa conformidade, unificação |
| 9 | Critério de pronto | 1 | Máquina × humano separados; AC24a não bloqueia |
| 10 | Alinhamento com o plano/auditoria | 0,5 | Contradição AC20 (ramo A permitia mudar `lib/tfg-calculator.ts`) × AC21/AC25 ("motor não muda"), corrigida; AC16 tocava a Dieta contida, corrigido |

**Rastreabilidade (Artigo IV).** Todo AC rastreia a um item 1-7 do plano, ao comando da sprint ou a achado da auditoria (linhas 14, 69-71, 80, 117): AC1 comando; AC2-6 item 1 / P1; AC7-10 item 2 / P1 e P2; AC11 item 3 / P1; AC12-13 item 4; AC14-17 item 5 / P2; AC18-21 item 6 / P1 e decisão nº 3; AC22-24 item 7 / comando; AC25-27 invariantes e gate de saída. **Nenhum AC inventado.** Extensões justificadas: AC6 (teste de contraste calculado: cobre o gradiente que o axe não avalia) e o "resumo em região viva" do AC8 (parte de "foco no primeiro erro"). Nenhum item do escopo sem AC; o item 5 e a parte "lab" dos itens 2 e 4 ficam com AC na `ITER-005.1`.

**Fatos conferidos por grep (2026-12-02):** (1) `--text-muted` só em `globals.css:91,644`, sem consumidor; `text-slate-400` = 193 ocorrências em 47 `.tsx` (o @sm disse 190) → AC2 recebeu limite de escopo; (2) nenhuma `page.tsx` importa `DietaRenalCalculator`, `FluidoterapiaCalculator` ou `ReposicaoEletroliticaCalculator`; o harness carrega só Fluidoterapia e Reposição (correção no Contexto: a Dieta é caracterizada pela `lib`); (3) `canonical` das duas rotas IRIS = `/ferramentas/estadiamento-iris`, ambas no `sitemap.ts:10,12`, sem `redirects()` em `next.config.ts`, links da rota de TFG exatamente onde o Contexto diz; (4) `Toast.tsx:191` `setTimeout(..., 6000)`, `vetdorim_leads_unlocked` só lido em `TFGCalculator.tsx:215,272`, `window.confirm` em `AiResultReview.tsx:85` e `LaudoUploader.tsx:324`, `app/lab/error.tsx` inexistente, `@axe-core` ausente do `package.json`, opção `vet` `disabled` em `CadastroForm.tsx:159`, stub de `react` só com `useState` e `harness.ts:99` rejeitando handler assíncrono: **todos corretos**.

**Decisões do @po:**
- `[AUTO-DECISION]` D3: incluir as contidas no `Field`? → **excluir** (razão: zero benefício ao usuário, não montadas; risco no harness de código clínico protegido; Sprint 6/8 as retomam). Ver tabela de Decisões.
- `[AUTO-DECISION]` D2: rota sobrevivente → **confirmada** `/ferramentas/estadiamento-iris`, redirecionamento permanente (308) de `/ferramentas/calculadora-tfg` (razão: `canonical`, sitemap, MDX e índice de ferramentas já apontam para ela).
- `[AUTO-DECISION]` Corte de escopo: 27 ACs para uma story é grande → **cortar por superfície verificável** (razão: esta story fecha os fluxos públicos com prova de máquina no CI; o `/lab` só é provável no ciclo autenticado local e forma um pacote coeso). **Ficam aqui:** AC1(a-d), AC2-AC11, AC13, AC16, AC18-AC27 (AC8, AC9, AC22, AC23, AC24 só na parte pública). **Vão para `ITER-005.1`:** AC1(e), AC12, AC14, AC15, AC17 e a parte "lab" de AC8, AC9, AC22, AC23, AC24; candidato: `aria-live` do `IRACalculator`.
- `[AUTO-DECISION]` `requiresAuth` no ramo A → **manter no motor, sem uso na interface** (razão: `lib/tfg-calculator.ts` com diff vazio, coerente com AC21 e AC25; `clinical-homologation-gates.test.ts` intacto; remoção é limpeza da Sprint 6).
- `[AUTO-DECISION]` `requires_auth` no evento `iris_staging_used` → **deixa de ser enviado** (razão: com o ramo A seria sempre falso e enganoso).
- D1 registrada (ramo A, dono, 2026-12-02); coerência AC19 × AC20 × AC21 conferida: com o resultado aberto, nenhum CTA de cadastro "desbloqueia conduta"; o convite de acesso, se houver, usa o vocabulário de aprovação do AC19; a página de IRIS fica estática.

**Template e executor:** seções completas; nenhum placeholder restante (o de D1 foi preenchido). Executor (@ux-design-expert, @dev, @qa) ≠ quality gate (@qa como revisor do gate, padrão do projeto em `ITER-000` a `ITER-004`; a task genérica sugere @architect, aceito o padrão do projeto). CodeRabbit habilitado no `core-config.yaml` mas indisponível (sem WSL); revisão manual pelo @qa registrada.

**Invariantes:** contenção (AC25, D3), nenhum valor/fórmula/texto clínico alterado (AC20, AC21, AC25 com diff vazio), CSP sem inline novo (Restrições, AC25), sem migration, sem PII (Restrições, AC22): cobertos.

## File List

Fonte: `git diff --name-status a67c640..HEAD` (A = criado, M = modificado, D = removido), consolidada pelo @dev na Onda 6.

**Docs (Ondas 0, 5, 6):** A `docs/stories/ITER-005.acessibilidade-e-ux.md` · A `docs/ux/especificacao-contraste-e-field.md` (0a) · A `docs/qa/plano-axe-ITER-005.md` (0b) · A `docs/qa/roteiro-leitor-de-tela-ITER-005.md` (0b rascunho, 5 final) · M `docs/STATUS.md` · M `docs/README.md` · M `docs/plano-iteracao-2026-12.md` (D1 registrada pelo @po)

**Dependência (0b, D4):** M `web/package.json` (`@axe-core/playwright` `4.14.1` exato, devDependency) · M `web/package-lock.json`

**Tema e contraste (Onda 1):** M `web/src/app/globals.css` · M `web/src/app/page.tsx` · M `web/src/app/blog/page.tsx` · M `web/src/app/ferramentas/page.tsx` · M `web/src/app/ferramentas/controle-de-peso/page.tsx` · M `web/src/app/ferramentas/fluidoterapia/page.tsx` · M `web/src/app/ferramentas/reposicao-eletrolitica/page.tsx` · M `web/src/app/ferramentas/injuria-renal-aguda/page.tsx` · M `web/src/app/not-found.tsx` · M `web/src/app/auth/login/page.tsx` · M `web/src/app/auth/cadastro/page.tsx` · M `web/src/components/auth/CadastroForm.tsx` · M `web/src/components/marketing/Header.tsx` · M `web/src/components/marketing/Footer.tsx` · M `web/src/components/marketing/FerramentasShowcase.tsx` · A `web/tests/unit/support/contrast.ts` · A `web/tests/unit/iter005-contraste-{texto,dourado,gradiente,selos,field,ferramentas}.test.ts`

**`Field` e formulários (Onda 2):** A `web/src/components/ui/Field.tsx` · A `web/src/hooks/useFormErrorFeedback.ts` · A `web/src/lib/forms/field-a11y.ts` · M `web/src/components/ferramentas/ControlePesoTool.tsx` · M `web/src/components/ferramentas/IRACalculator.tsx` · M `web/src/components/ferramentas/lab-free/FreePatientForm.tsx` · M `web/src/components/ferramentas/lab-free/FreeExamForm.tsx` · M `web/src/components/ferramentas/lab-free/FreeDashboard.tsx` · A `web/tests/unit/iter005-field-a11y.test.ts` · A `web/tests/unit/guardrails/field-e-graficos.test.ts` · M `web/tests/unit/guardrails/ui-e-textos.test.ts`

**Gráficos da planilha (Onda 3):** M `web/src/components/ferramentas/lab-free/FreeChartsView.tsx` · M `web/src/components/ferramentas/lab-free/FreeEvolutionTable.tsx` · A `web/src/lib/lab-free/chart-text-alternative.ts` · M `web/src/lib/lab-free/reference-status.ts` · A `web/tests/unit/iter005-planilha-a11y.test.ts`

**IRIS e funil (Onda 4):** M `web/src/components/ferramentas/IRISStagingModel.tsx` · A `web/src/lib/iris-staging.ts` · M `web/src/app/ferramentas/estadiamento-iris/page.tsx` · D `web/src/app/ferramentas/calculadora-tfg/page.tsx` · D `web/src/components/ferramentas/TFGCalculator.tsx` · M `web/next.config.ts` (`redirects()`, 308) · M `web/src/app/sitemap.ts` · M `web/src/components/ferramentas/lab-free/LeadGate.tsx` · M `web/src/components/ferramentas/lab-free/FreeLabApp.tsx` · A `web/tests/unit/iter005-iris-unificada.test.ts` · A `web/tests/unit/guardrails/iris-e-funil.test.ts` · M `web/tests/unit/guardrails/referencias-clinicas.test.ts` · M `web/tests/unit/iter003-csp-hybrid.test.ts` · A `web/tests/e2e/iris-unificada.spec.ts` · M `web/tests/e2e/public-flows.spec.ts` · M `web/tests/e2e/tools-functional.spec.ts` · M `web/tests/e2e/weight-history-safety.spec.ts` · M `web/tests/e2e/cross-browser-smoke.spec.ts`

**axe, teclado e roteiro (Onda 5):** A `web/tests/e2e/accessibility-axe.spec.ts` · A `web/tests/e2e/accessibility-keyboard.spec.ts` · A `web/tests/e2e/a11y-scenarios.ts` · A `web/tests/e2e/a11y-exceptions.json` · A `web/tests/unit/a11y-exceptions.test.ts` · M `web/tests/e2e-groups.json` · M `web/tests/unit/e2e-groups.test.ts` · `web/tests/e2e/accessibility-axe-baseline.spec.ts` criado na Onda 0b e **removido** na Onda 5 (substituído pelo spec definitivo; não aparece no diff líquido). Arquivos de `web/src` tocados de novo na Onda 5: `Field.tsx`, `Header.tsx`, `FreeExamForm.tsx`, `FreeDashboard.tsx`, `LeadGate.tsx`, `FreeChartsView.tsx`, `FreeEvolutionTable.tsx`.

**Diff vazio (AC10, AC25):** `supabase/`, `web/src/lib/tfg-calculator.ts`, `web/src/lib/{dieta-renal,fluidoterapia,reposicao-eletrolitica}-calculator.ts`, `web/src/lib/aki-grading.ts`, `DietaRenalCalculator.tsx`, `FluidoterapiaCalculator.tsx`, `ReposicaoEletroliticaCalculator.tsx`, `web/tests/unit/support/characterization/**`.

## Dev Agent Record

Consolidado pelo @dev (Dex) na Onda 6 a partir dos commits `59ed1b7`…`58373d7` (os executores anteriores não editaram esta seção). Modo YOLO.

### Onda 0 (@ux-design-expert, @qa)
- Especificação do @ux: `docs/ux/especificacao-contraste-e-field.md` (pares medidos, tokens D5, `Field`, tela de IRIS, inventário dos textos clínicos §7.7).
- Plano e linha de base do @qa: `docs/qa/plano-axe-ITER-005.md`; `@axe-core/playwright` `4.14.1` exato (D4), `verify-supply-chain` e `check:audit` PASS. **Linha de base: 381 violações** em 27 estados × 2 temas — 273 `color-contrast`, 104 `label-content-name-mismatch`, 4 `link-in-text-block`.

### Ondas 1 e 2a (@dev)
- axe depois da Onda 1: contraste 273 → 15, nome × rótulo 104 → 4.
- Texto secundário pela camada de tema (`--text-color-*`); ilha clara no escuro como classe explícita `.ilha-clara`, em vez do seletor de atributo `[class*="dark:bg-"]` proposto na especificação (decisão 4 do @ux revista na implementação); `--color-gold-700` para dourado como texto sobre fundo claro; `.text-gradient-brand` legível no escuro; selos ≥ 4,5:1; nome acessível dos logotipos igual ao texto visível e links do cadastro sublinhados.
- `Field`, `FieldGroup`, `FormErrorSummary` em `components/ui/Field.tsx`; foco no primeiro inválido e resumo em região viva (`useFormErrorFeedback`). Harness de caracterização intocado (D3).

### Ondas 2b e 3 (@dev)
- Campos migrados para o `Field`: `ControlePesoTool`, `IRACalculator`, `FreePatientForm`, `FreeExamForm`; `tone="light"` no `Field` para ilhas claras no tema escuro (IRA).
- Guardrail das abas da planilha antes × depois (nome começa pelo texto visível, WCAG 2.5.3).
- Gráficos: alternativa textual em `<details>` + tabela que acompanha a seleção; seletor com `aria-pressed` e ícone além da cor.
- Strings novas de interface (não clínicas): "Informe a creatinina sérica atual" (IRA), "mínimo {n}" / "máximo {n}".

### Onda 4 (@dev)
- Tela única de IRIS em `/ferramentas/estadiamento-iris` (formulário com envio, espécie sem padrão, região viva sempre montada, resultado aberto com aviso — ramo A); `/ferramentas/calculadora-tfg` → **308** por `redirects()` em `next.config.ts`; `TFGCalculator.tsx` e a página antiga removidos; `lib/tfg-calculator.ts` com **diff vazio**; `requires_auth` fora do evento `iris_staging_used`.
- Inventário dos **43 textos** (§7.7 da especificação) conferido; nenhum texto clínico novo.
- Pisos de sanidade de contagem ajustados **30 → 29** e **8 → 7** por remoção real de página (a rota antiga), não por enfraquecimento.
- Funil: `LeadGate` e banner da planilha com o vocabulário de aprovação e só `/auth/login`; `vetdorim_leads_unlocked` removida.

### Onda 5 (@dev, esta execução)
- **AC19 (resto):** cortados "Crie uma conta gratuita para testar." (`FreeExamForm`) e " criando uma conta gratuita" (`FreeDashboard`), §8.1; guardrail novo: nenhum "conta gratuita" em `lab-free/` e todo `<button>` do `LeadGate` com `type="button"` (hoje ele não tem `<button>`, só o link de entrada). Título do gate `h4 → h3`.
- **AC22:** `accessibility-axe.spec.ts` no grupo `public`; estados em `a11y-scenarios.ts` (fonte única): os 27 do plano com o ajuste da Onda 4 (`iris-carga`, `iris-erro`, `iris-estagio1`, `iris-estagio3-tutor`, `iris-estagio3-veterinario`, `iris-estagio3-gato` no lugar dos `tfg-*`) mais `blog-post`, `peso-ecc-aberto`, `planilha-avancado` e `planilha-graficos-tabela` = **31 estados × 2 temas = 62 testes**, tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, falha com qualquer violação. `[AUTO-DECISION]` destino do spec da linha de base → **removido**, com o grupo `a11y-baseline` (motivo: o spec novo usa os mesmos estados e grava o mesmo resumo sem PII com `A11Y_REPORT_OUT`; manter os dois duplicaria código). Exceções: `a11y-exceptions.json` **vazia**, formato conferido por `tests/unit/a11y-exceptions.test.ts`; exceção sem violação correspondente reprova.
- **axe antes × depois desta onda:** antes (medido com o spec novo em `57a591a`, que difere de `7f4d210` só pelos textos do AC19 e pelo `h4 → h3` do `LeadGate`, nenhum dos dois coberto pelas tags) **0 violações** nas 62 medições; depois **0**. Por regra: `color-contrast` 0 → 0, `label-content-name-mismatch` 0 → 0, `link-in-text-block` 0 → 0. O link `text-teal-600` (3,45:1) da página de controle de peso já estava `text-teal-700` desde `ed81d8e`; ganhou teste de contraste calculado. `heading-order` é regra `best-practice` (fora das tags do AC22); mesmo assim os títulos fora de ordem foram corrigidos (`LeadGate` e gráficos `h4 → h3`).
- **"incomplete" (plano §4), por motivo, 62 medições:** `color-contrast:bgGradient` 1.034, `elmPartiallyObscured` 129, `imgNode` 40, `bgOverlap` 38, `shortTextContent` 9, `pseudoContent` 4, `emptyValue` 2 (novo, 1 nó por tema no estado `peso-ecc-aberto`: revisão do @qa), `aria-prohibited-attr` 2 e `th-has-data-cells` 2 (planilha evolutiva). Tratado: contêiner rolável da planilha evolutiva com `role="region"` (o `aria-label` sem papel era o `aria-prohibited-attr`).
- **Duração do spec do axe:** 62 testes em **~80 s** (85 s com a subida do servidor de produção), `--workers=1`, Chromium do ambiente — bem abaixo do limite de ~5 min.
- **AC23:** `accessibility-keyboard.spec.ts` no grupo `public` (9 testes): K1 ordem de foco da IRIS do skip link ao envio, nos dois temas, com o foco nunca subindo dentro do formulário; K2/K4 envio válido por Enter não move o foco; K3 foco visível em cada parada (anel ≥ 2 px com contraste ≥ 3:1 contra o fundo adjacente, ou anel nativo); K4 primeiro inválido + resumo em `role="status"` + correção limpa o erro (peso, paciente e exame da planilha; IRIS já em `iris-unificada.spec.ts`); menu do ECC só por teclado (ECC como primeiro inválido quando é o único faltante); gate da IRA por Tab; K5/K7 abas, seletor `aria-pressed` (`toMatchAriaSnapshot`) e `<details>` da alternativa textual; K6 diálogos com Tab preso e Escape devolvendo o foco.
- **Corrigido em `web/src` pelo que o teclado achou (K3):** (1) `Field`: anel em `:focus-within` — no Chromium, o Tab no botão do calendário de `input type="date"` tira `:focus`/`:focus-visible` do campo e o anel sumia, sem outro indicador; (2) skip link `ring-gold-400` no claro (2,23:1) → `ring-brand-500 dark:ring-gold-400`; (3) inputs da tabela de parâmetros do exame: `focus:ring-1 focus:ring-brand-100` (1,2:1) → `focus:ring-2 focus:ring-brand-500 dark:focus:ring-gold-400`. Pares acrescentados aos testes de contraste calculado (`iter005-contraste-ferramentas.test.ts`, `iter005-contraste-field.test.ts`).
- **E2E da outra frente executados** (build de produção, Chromium do ambiente): grupo `public` completo **153 passed, 4 skipped** (pré-existentes de `auth.spec.ts` por credencial), 0 failed — inclui `tools-functional`, `weight-history-safety`, `iris-unificada`, axe e teclado. `cross-browser-smoke` no projeto `chromium-tablet-smoke`: 2 de 3 testes estáveis; **"free lab prevents silent loss when two tabs save the same revision" é intermitente e pré-existente**: falhou 2 de 6 repetições também em `a67c640` (antes da ITER-005), e ~1 de 3 aqui. Nas falhas, a aba perdedora fica sem o diálogo e sem o paciente (o próprio cenário que o teste protege). Causa em `lib/lab-free/storage.ts`/`FreeLabApp.tsx` (concorrência entre abas, Sprints anteriores), fora do escopo: não corrigido nem enfraquecido; follow-up abaixo. Firefox e WebKit: navegadores não instalados neste ambiente (não executados).
- **AC24:** roteiro concluído com as telas e rótulos finais e a limitação declarada (nenhum agente testou com leitor de tela real).
- **Cabeçalhos no 308 (só relato, configuração de segurança intocada):** `next start` local — `GET /ferramentas/calculadora-tfg` → `308`, só `location` e `Refresh`, **sem** os cabeçalhos de `headers()` (`X-Frame-Options`, `X-Content-Type-Options`, HSTS, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP) e sem CSP. Comparação: os redirects do `proxy.ts` (`/lab` e `/portal` sem sessão → `307`) trazem todos os cabeçalhos e a CSP com nonce; o destino `200` traz todos. O guia do Next 16 (`proxy.md`, "Execution order") lista `headers` antes de `redirects`, mas o servidor local não aplica `headers()` à resposta de `redirects()`. Corpo do 308 = só o caminho de destino (texto). Risco baixo (sem HTML), mas é divergência da política "headers em tudo". Comportamento na Vercel **não verificado**. Para o @architect/@qa: aceitar, ou mover o redirecionamento para o `proxy.ts` ou para um `page.tsx` com `permanentRedirect()`.

### Onda 6 (@dev) — AC25 e AC26
- `git diff a67c640..HEAD --stat -- supabase/` **vazio**; `.staged` vazio; diff vazio em `lib/tfg-calculator.ts`, `lib/{dieta-renal,fluidoterapia,reposicao-eletrolitica}-calculator.ts`, `lib/aki-grading.ts`, nas 3 calculadoras contidas e em `tests/unit/support/characterization/**`.
- Inline em `web/src`, `a67c640` × `HEAD` (ocorrências): `style={{` 155 → 153; `<style` 0 → 0; `<script` 3 → 3; `dangerouslySetInnerHTML` 6 → 5 (o JSON-LD da página removida). Nenhuma linha adicionada com esses padrões.
- Dependências: só `@axe-core/playwright` `4.14.1` (devDependency); `verify-supply-chain` PASS (684 pacotes do registro), `check:audit` PASS (0 vulnerabilidades em produção).
- PII: busca de e-mail/CPF/telefone nas linhas adicionadas em `web/tests` e `web/src` → só `tutor-e2e@example.invalid` (sintético). Relatório do axe sem `html`/`failureSummary`/texto digitado.
- `graphify`: não instalado neste ambiente → `graphify update .` **não executado**.
- Gates: ver Change Log 0.4.0 e `docs/STATUS.md` §1.

### Follow-ups propostos
- **REL-005 (medium, @dev/@qa):** intermitência do `cross-browser-smoke` "two tabs save the same revision" (pré-existente em `a67c640`); investigar perda do diálogo da aba perdedora.
- **SEC-004 (low, @architect):** 308 do `redirects()` sem os cabeçalhos de segurança.
- `emptyValue` em `peso-ecc-aberto` ("incomplete" novo, fora da tabela do plano §4): revisão do @qa.

## QA Results

**Revisor:** Quinn (@qa) · **Data:** 2026-12-02 · **Base/head:** `a67c640..df056b8` (branch `claude/great-euler-fw4v1w`) · **Gate:** [`docs/qa/gates/ITER-005-acessibilidade-e-ux.yml`](../qa/gates/ITER-005-acessibilidade-e-ux.yml) · **Modo:** YOLO, revisão adversarial; CodeRabbit indisponível (só WSL), revisão manual.

**Veredito: CONCERNS, sem bloqueador.** Status passa a `Done`, com a ressalva: pronto em local/CI; nada em produção; leitor de tela real pendente do dono. **Condição antes de produção:** decisão do dono sobre CLIN-005 e CLIN-006.

#### Gates reexecutados pelo @qa (local, Node v22.23.5)

| Gate | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | **747/747**, piso OK (`src/lib/**` 91,84/91,78/93,91; `src/app/api/**` 21/21, 92,39/79,55/94,55) |
| `npm run check:migrations` | PASS (44, sem mudança) |
| `npm run check:edge` | PASS |
| `npm run build` (dentro do predeploy) | exit 0; `/ferramentas/estadiamento-iris` estática |
| `npm run check:predeploy` | exit 0; supply chain e audit PASS; Playwright `public` **153 passed / 4 skipped / 0 failed** (confere com o @dev) |

**CI real:** run `46966960036` (`df056b8`, `workflow_dispatch`): **success na tentativa 1**. Quality Gates, Build, Database Contract, Database Types, Edge Runtime Contract, E2E Public (153/4), E2E Smoke chromium-tablet, firefox e webkit (3 passed cada) e o gate hosted: success. E2E Authenticated (local): success, porque está dormente. E2E Authenticated (hosted): skipped. Nenhuma reexecução.

#### IRIS unificada (risco clínico)
- `git diff a67c640..HEAD -- web/src/lib/tfg-calculator.ts` está **vazio**. `iris-staging.ts` entrega `calcularTFG(input)` sem transformação. `STAGE_META`/`PROT_META`/`BP_META` são idênticos aos de `a67c640`.
- **Casos próprios:** 11 puros (fronteiras cão 1,4 e gato 1,6; 2,8/2,81; 5,0/5,01; SDMA gato 26 e cão 35/36; UPC 0,2/0,41/0,5; PA 139/159/160/180), com `deepEqual` contra o motor; 4 no navegador (build de produção), com a tela comparada a `calcularTFG`: título, subtítulo, descrição, referências, proteinúria, recomendações, monitoramento e região viva conferem.
- **Mutações:** espécie invertida, UPC↔PA, base invertida e cartão SDMA trocado foram **detectadas** pelos testes. **Sobrevivem a unit e aos 24 E2E de IRIS:** recomendações que ignoram a linguagem e cartão com o `STAGE_META` do estágio errado (TEST-005). Tudo revertido com `git checkout`.
- **UPC = 0:** confirmado por leitura e no navegador. Na base, a tela sobrevivente mostrava "Não Proteinúrico" (`upc >= 0`); a unificada mostra "Não avaliado" (`parseFloat || undefined` do `TFGCalculator`). **Veredito:** é mudança de saída clínica. O @qa aceita como pendência do dono, sem exigir reversão agora: a direção é conservadora, a regra já existia em produção na outra rota e a mudança foi divulgada. Mas ela bloqueia a publicação em produção até a decisão (CLIN-005). O @qa recomenda voltar a passar 0 ao motor.
- **Entradas análogas:** PA = 0 e SDMA = 0 → não avaliados nas duas telas (sem mudança). **Negativos mudaram e não foram divulgados (CLIN-006):** UPC −1 → "Não proteinúrico" com selo; PA −10 → "Normotenso"; SDMA −5 → "−5 µg/dL". A tela sobrevivente ignorava negativos; `noValidate` deixa passar.
- **Vírgula × ponto (CLIN-007, pré-existente, high):** no `type=number`, digitar "1,5" na creatinina gera "15" → **Estágio 4**, inclusive com locale pt-BR emulado. Reproduzido igual em `a67c640`, então não é regressão. Story própria.
- **Inventário clínico:** nenhum texto clínico novo; `µ`/`μ` preservados; aviso do ramo A no cartão e no fim da região viva.

#### Invariantes, axe, teclado, guardrails, segurança e funil
- Diffs vazios: `supabase/`, `.staged`, os 5 motores, os 3 componentes contidos, `tests/unit/support/characterization/`, caracterização e `clinical-homologation-gates`. As páginas contidas ganharam só a classe `ilha-clara`; notice, `noindex` e sitemap intactos.
- **axe (AC22):** 62/62 com 0 violações; `a11y-exceptions.json` vazio; nenhuma regra desligada nem `exclude`. Falha provada: `text-slate-300` no texto vazio da IRIS dá `color-contrast` 1,41:1; campo sem rótulo dá `label (critical)`. Limite do axe: placeholder conta como nome (o AC11 do E2E cobre). `emptyValue` em `peso-ecc-aberto` = `#observacoes` vazia, benigno.
- **Teclado (AC23):** 9/9; as asserções provam o que dizem. O `:focus-within` do `Field` também mostra o anel no clique com mouse em select e date; é estético, aceito (A11Y-005, low).
- **Guardrails alterados:** todos equivalentes ou mais fortes. Abas: sem `aria-label`, nome começando por `{t.label}`. Pisos 30→29 e 8→7 = contagem real. Âncora do sitemap e lista de CSP estática: só troca de rota.
- **CSP:** `style={{` 155→153, nenhuma linha nova com inline; a IRIS é estática e sem Supabase. O **308 sai sem nenhum cabeçalho de segurança** no `next start` (SEC-004, low; Vercel não verificada).
- **Funil:** `vetdorim_leads_unlocked` ausente; nenhum "conta gratuita", "Criar conta" nem `/auth/cadastro` na planilha ou na IRIS; estágios 2–4 abertos com aviso.

#### Teste intermitente (REL-005, high, pré-existente)
Falhou 3/10 em HEAD e 2/10 em `a67c640` (worktree temporário, removido), então **é pré-existente**. A cópia de diagnóstico (removida) **prova defeito de produto, não corrida do teste**: em 6/10, os dois diálogos fecham, só 1 paciente fica gravado e nenhuma aba mostra o alerta. O rascunho da aba perdedora some em silêncio. Com `retries: 2` no CI, o job tende a sair flaky e verde, escondendo o defeito. Antes de tornar o check obrigatório, corrigir `lib/lab-free/storage.ts`/`FreeLabApp.tsx` e decidir com o @devops se flaky conta como falha.

#### Issues

| ID | Sev. | Dono | Bloqueia | Resumo |
|---|---|---|---|---|
| CLIN-005 | medium | dono → @dev | Done não; **produção sim** | UPC = 0 → "Não avaliado" na rota sobrevivente |
| CLIN-006 | medium | dono + @dev | Done não; **produção sim** | UPC, PA e SDMA negativos classificados (não divulgado) |
| CLIN-007 | high | @dev + @ux | não (pré-existente) | "1,5" vira 15 no `type=number` → estágio errado |
| REL-005 | high | @dev (+ @devops) | não (pré-existente) | perda silenciosa de rascunho entre abas; flaky mascarado por retry |
| TEST-005 | medium | @dev | não | mutações de `STAGE_META`/linguagem sobrevivem |
| SEC-004 | low | @architect | não | 308 sem cabeçalhos de segurança |
| A11Y-005 | low | @ux | não | anel `:focus-within` no clique |
| DOC-006 | low | @dev | não | `graphify` não executado; `next dev` regrava `web/AGENTS.md` |

#### Limitação declarada e não verificado
**Nenhum agente testou com leitor de tela real.** A conformidade WCAG 2.1 AA completa só é afirmada depois do AC24a (dono). O roteiro `docs/qa/roteiro-leitor-de-tela-ITER-005.md` corresponde às telas finais (rótulos, ordem, resumo e região viva conferidos contra o código). Também não verificado: Firefox e WebKit locais (só no CI), o 308 na Vercel, a vírgula num Chrome com interface em pt-BR real e a revisão visual da marca.

### Re-gate — iteração 2 (delta `df056b8..39a305e`)

**Revisor:** Quinn (@qa) · **Data:** 2026-12-02 · **Veredito: CONCERNS, sem bloqueador.** A condição da iteração 1 foi cumprida: **CLIN-005 e CLIN-006 fechados.** Status segue `Done` (local/CI; nada em produção).

**Decisão do dono (2026-12-02):** "se digitar zero tem que falar que o resultado é inválido; se não preencher o campo mostra como não avaliado" (SDMA, UPC, pressão). O orquestrador estendeu a regra a negativo e a texto não numérico. Vale a decisão do dono, embora divirja da sugestão do @qa na iteração 1 (passar UPC 0 ao motor).

- **Delta lido inteiro.** `tfg-calculator.ts` com diff vazio desde `a67c640`. `ecaf198` mexe só no bloco do Next em `web/AGENTS.md`. Único texto novo: "Resultado não é válido" (palavras do dono). `SDMA_LABEL` usa µ U+00B5 (como antes); faixas e unidade seguem com μ U+03BC (conferido por code point).
- **Regra (por leitura e por teste):** em branco (`null`, `''`, espaços) → `undefined` → o motor devolve "não avaliado"; `0`, `0.0`, negativo e não numérico → erro no campo, sem resultado; positivos passam intactos. Resumo, foco no primeiro inválido e `aria-invalid` funcionam nos 3 opcionais (medido no build de produção).
- **Mutações (todas revertidas):** `<= 0` → `< 0`; sem a checagem de `sdma`, de `upc` ou de `pressao`; não numérico → `invalid: false`. **As 5 foram detectadas** pelo teste unitário novo.
- **`Number()` × `parseFloat`:** no Chrome do ambiente (en-US e pt-BR), o `type=number` sanitiza o valor antes do envio: "1e2", ".5", "+5"→"5" e "5."→"5" passam e são aceitos por `Number()`. **Nenhuma entrada legítima é recusada.** A diferença em relação ao `parseFloat` da creatinina não é alcançável pela interface hoje. Aceitável e sem issue própria. Unificar o parsing entra na story do CLIN-007.
- **CLIN-008 (novo, medium):** entrada malformada ("1e", "--5", "-") vira `""` no `type=number` (`validity.badInput`). A tela mostra então o estágio com "Não avaliado", sem erro. A extensão "não numérico é inválido" não vale no navegador; a regra literal do dono está cumprida.
- **CLIN-007 agravado na prática:** no UPC, "0,5" → 5 e "0,05" → 5, os dois classificados como "Proteinúrico". O @qa recomenda que o dono decida se a correção entra antes de publicar a tela unificada.
- **axe ad hoc no novo estado de erro:** 0 violações nos dois temas, em 3 estados (3 opcionais inválidos; só UPC; 5 campos). Vale acrescentar o cenário `iris-erro-opcional` em `a11y-scenarios.ts` (@dev); o @qa não acrescentou.
- **Roteiro de leitor de tela:** passo 1.8a acrescentado (UPC 0 → resumo, foco e "Resultado não é válido"; em branco → "Não avaliado"); 4.1 inclui o 1.8a. Versão 1.1.

| Gate (reexecutado pelo @qa) | Resultado |
|---|---|
| `npm run lint` / `typecheck` | exit 0 / exit 0 |
| `npm test` | **748/748**, piso OK (`src/lib/**` 91,86/91,84/93,91; `src/app/api/**` 21/21) |
| `npm run check:predeploy` | exit 0 (3m37s); Playwright `public` **154 passed / 4 skipped / 0 failed** |

**CI real:** run `46971935232` (`39a305e`, `workflow_dispatch`), **success na tentativa 1**. Quality Gates (748/748), Build, Database Contract, Database Types, Edge Runtime Contract, E2E Public (154/4), E2E Smoke chromium-tablet e webkit (3 passed cada) e o gate hosted: success. **E2E Smoke firefox: success com 1 flaky.** O teste do REL-005 estourou 60 s na 1ª tentativa e passou no retry. Local dormente: success. Hosted: skipped. Nenhuma reexecução.

| ID | Sev. | Dono | Estado |
|---|---|---|---|
| CLIN-005 | medium | dono → @dev | **fechado** (39a305e) |
| CLIN-006 | medium | dono + @dev | **fechado** (39a305e) |
| CLIN-007 | high | @dev + @ux | aberto (pré-existente; agora provado no UPC) |
| REL-005 | high | @dev (+ @devops) | aberto (pré-existente; flaky no firefox-smoke da run 46971935232) |
| CLIN-008 | medium | @dev | **novo**, aberto: entrada malformada vira "Não avaliado" |
| TEST-005 | medium | @dev | aberto |
| SEC-004 | low | @architect | aberto |
| A11Y-005 | low | @ux | aceito |
| DOC-006 | low | @dev | aberto |

**Não verificado nesta iteração:** leitor de tela real (AC24a do dono); badInput e vírgula em Firefox, Safari e celular; mutações no componente (cobertura pelo E2E novo, conferida por leitura); Vercel.

### Re-gate — iteração 3 (delta `c1791a6..4c86a4b`)

**Revisor:** Quinn (@qa) · **Data:** 2026-12-02 · **Veredito: CONCERNS, sem bloqueador.** **CLIN-007 e CLIN-008 fechados** na tela de IRIS (correção autorizada pelo dono: "Pode corrigir a vírgula agora, antes do PR"). Status segue `Done` (local/CI; nada em produção).

- **Delta lido inteiro.** `tfg-calculator.ts` com diff vazio desde `a67c640`. Nenhum texto clínico novo (só placeholders "Ex: 2,4" e "Ex: 0,35"); µ/μ intactos. Os 4 campos: `type="text"`, `inputMode="decimal"`, `autoComplete="off"`; `step/min/max` saem sem perda (com `noValidate` nunca bloquearam).
- **Ataque ao leitor (Chrome canal `chrome`, build de produção, en-US e pt-BR, digitação tecla a tecla):** "1,5" = "1.5" na creatinina (Estágio 2 do cão); "0,05" = "0.05" (Não Proteinúrico) e "0,5" = "0.5" (Limítrofe) no UPC. Recusados com erro no campo: "1e", "--5", "-", "1,5,2", "2,4 mg/dL", dígitos arábico-índicos, separador "٫", NBSP no meio, largura total. Aceitos sem ambiguidade: " 2,4 ", "2,", ",5". **Nenhuma entrada plausível lida errado.** "1.500"/"1,500" → 1,5 é aceitável (nenhum campo chega a mil na unidade do rótulo; era igual na base). Único caso teórico: creatinina em µmol/L com ponto de milhar ("1.200") lida como 1,2 mg/dL → CLIN-010 (low). SDMA/UPC/PA sem teto: igual à base (PA "1500" → "Hipertenso", observação).
- **Celular emulado (Pixel 7, iPhone 13):** os 4 campos com `inputmode="decimal"`; "1,5" e "0,05" funcionam. O teclado virtual real não é emulado.
- **Mutações (todas revertidas):** remover separadores (×10), sem trocar a vírgula, aceitar "-" ou "+/-", sem `trim`, `invalid` tratado como em branco: **7 detectadas.** 2 sobrevivem e são equivalentes (regex com vários separadores; `\p{Nd}` com flag `u`), porque `Number()` recusa o que passaria.
- **Guardrail de imports:** mais forte (lista fechada exata + o leitor não pode importar nada).
- **Acessibilidade:** `spinbutton` → `textbox`. Perde-se o anúncio de "caixa de rotação", as setas e o mín/máx exposto pelo Chrome; nada disso era texto falado e a faixa da creatinina continua na mensagem de erro. Nome, dica, erro, obrigatório e `aria-invalid` preservados. axe + teclado no predeploy: 71/71. axe ad hoc no erro dos 3 opcionais: **0 violações** nos dois temas. Roteiro de leitor de tela atualizado para **1.2** (placeholder "Ex: 2,4", campo de edição sem setas, passo 1.8b da vírgula, 4.1 com o teclado decimal).
- **CLIN-009 (novo, high, pré-existente, fora do escopo):** o mesmo defeito segue fora da IRIS. **Controle de peso: "4,5" kg vira 45 kg e é registrado sem aviso** (provado no navegador). **IRA: creatinina "1,5" vira 15** (markup exato do componente no Chrome; a página exige sessão de veterinário, que não existe aqui). PacienteForm e as 3 contidas: mesmo padrão, por leitura. Dono: @dev + @ux; priorização pelo dono.

| Gate (reexecutado pelo @qa) | Resultado |
|---|---|
| `npm run lint` / `typecheck` | exit 0 / exit 0 |
| `npm test` | **753/753**, piso OK |
| `npm run check:predeploy` | exit 0; Playwright `public` **156 passed / 4 skipped / 0 failed** |

**CI real em `4c86a4b`:** runs `46979028508` (`workflow_dispatch`) e `46979041243` (`pull_request`, PR #32), as duas **success na tentativa 1**. Nas duas: Quality Gates (753/753), Build, Database Contract, Database Types, Edge Runtime Contract, E2E Public (156/4), os 3 E2E Smoke (3 passed cada, **sem flaky**), gate hosted success, local dormente success, hosted skipped. Nenhuma reexecução. O REL-005 não apareceu, mas segue aberto (é intermitente).

| ID | Sev. | Dono | Estado |
|---|---|---|---|
| CLIN-007 | high | @dev + @ux | **fechado** (4c86a4b) na IRIS |
| CLIN-008 | medium | @dev | **fechado** (4c86a4b) |
| CLIN-009 | high | @dev + @ux (prioridade: dono) | **novo**, aberto: vírgula em IRA, peso, PacienteForm e contidas |
| REL-005 | high | @dev (+ @devops) | aberto (sem flaky nas 2 runs) |
| TEST-005 | medium | @dev | aberto |
| CLIN-010 | low | dono + @ux | **novo**, aberto: µmol/L com milhar lido como mg/dL (teórico; igual à base) |
| DOC-007 | low | @dev | **novo**, aberto: exemplo do `Field.tsx` ainda com `type="number"` |
| SEC-004 | low | @architect | aberto |
| A11Y-005 | low | @ux | aceito |
| DOC-006 | low | @dev | aberto |

**Não verificado nesta iteração:** teclado virtual de celular real; leitor de tela real (AC24a); Firefox/WebKit locais (o smoke do CI não digita vírgula); a IRA dentro da página real (sem sessão); PacienteForm e contidas no navegador; CodeRabbit (CLI só em WSL).

### Gate Status

Gate: CONCERNS (iteração 3) → docs/qa/gates/ITER-005-acessibilidade-e-ux.yml

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-02 | 0.1 | Story criada em Draft a partir da Sprint 5 do plano de iteração. Levantamento do estado real em `a67c640`; divergências do plano registradas no Contexto; D1 (decisão pendente nº 3) registrada como "aguardando o dono", com o AC20 escrito para os dois ramos; D2 e D3 como `[AUTO-DECISION]` | @sm (River) |
| 2026-12-02 | 0.2.0 | D1 registrada (dono, ramo A: resultado IRIS 2-4 aberto com aviso); AC20 reescrito no ramo A (ramo B descartado), AC19 estendido à tela de IRIS; `lib/tfg-calculator.ts` com diff vazio (`requiresAuth` mantido sem uso; `requires_auth` sai do evento). D3 decidida: excluir as 3 contidas (AC9, AC10, AC16, AC25 ajustados; Onda 2c removida). D2 confirmada por grep. AC2 com limite de escopo. Corte: AC1(e), AC12, AC14, AC15, AC17 e a parte "lab" de AC8/9/22/23/24 → `ITER-005.1`. Correção no Contexto (Dieta não é carregada pelo harness) | @po (Pax) |
| 2026-12-02 | 0.2.1 | Validated GO (9/10) — Status: Draft → Ready | @po (Pax) |
| 2026-12-02 | 0.3.0 | Status: Ready → InProgress (Onda 0 a 4: especificação, plano/linha de base, tokens, `Field`, gráficos, IRIS e funil; commits `0a5e1e2`…`7f4d210`) | @ux-design-expert, @qa, @dev |
| 2026-12-02 | 0.4.0 | Onda 5 e Onda 6 (parte do @dev): AC19 (resto), AC22 (axe zero violações, 62 medições), AC23 (teclado), AC24 (roteiro final), AC25 (invariantes), AC26 (STATUS, README). File List e Dev Agent Record consolidados. Status: InProgress → InReview | @dev (Dex) |
| 2026-12-02 | 0.5.0 | `*qa-gate` **CONCERNS** (iteração 1). Gates locais verdes (747/747; predeploy 153/4/0); CI run `46966960036` success na tentativa 1. Issues: CLIN-005 e CLIN-006 (medium; bloqueiam só a produção até decisão do dono), CLIN-007 e REL-005 (high, pré-existentes), TEST-005 (medium), SEC-004, A11Y-005 e DOC-006 (low). Status: InReview → Done (pronto em local/CI; nada em produção; leitor de tela real pendente do dono) | @qa (Quinn) |
| 2026-12-02 | 0.5.1 | Decisão do dono sobre zero em campo opcional da IRIS implementada (fecha CLIN-005 e CLIN-006): zero, negativo ou não numérico → "Resultado não é válido"; em branco → "não avaliado". Gates: lint, typecheck, test 748/748, `check:predeploy` exit 0 (Playwright 154 passed, 4 skipped). Reavaliação do @qa só deste delta pendente. | orquestrador (@dev) |
| 2026-12-02 | 0.5.2 | Re-gate `*qa-gate` **CONCERNS** (iteração 2, delta `df056b8..39a305e`): CLIN-005 e CLIN-006 fechados, então a condição de produção da iteração 1 está cumprida. Gates reexecutados: 748/748; predeploy 154/4/0. CI run `46971935232` success na tentativa 1 (firefox-smoke com 1 flaky do REL-005). 5 mutações detectadas; axe ad hoc no novo estado de erro com 0 violações nos dois temas. Novo CLIN-008 (medium). CLIN-007 provado também no UPC. Roteiro de leitor de tela 1.1 (passo 1.8a). Status: Done (sem mudança) | @qa (Quinn) |
| 2026-12-02 | 0.5.3 | CLIN-007 e CLIN-008 corrigidos a pedido do dono ("pode corrigir a vírgula agora, antes do PR"): os 4 campos numéricos da tela de IRIS passam de `type="number"` para `type="text"` com `inputMode="decimal"`; leitura por `web/src/lib/forms/decimal-input.ts` (vírgula ou ponto como decimal, um separador só, sem milhar; sinal, expoente e texto recusados). Entrada malformada: creatinina → "Creatinina inválida (0–30 mg/dL)"; opcionais → "Resultado não é válido". Placeholders "Ex: 2.4" e "Ex: 0.35" passam a "Ex: 2,4" e "Ex: 0,35". Guardrail de imports da tela: lista fechada ampliada só com o leitor puro. `lib/tfg-calculator.ts` sem mudança. Testes escritos antes (vermelho → verde). Gates: lint, typecheck, test 753/753, `check:predeploy` exit 0 (Playwright 156 passed, 4 skipped). Fora do escopo, mesmo padrão `type="number"` ainda em `IRACalculator`, `ControlePesoTool`, `PacienteForm` e nas 3 calculadoras contidas (follow-up CLIN-009). | orquestrador (@dev) |
| 2026-12-02 | 0.5.4 | Re-gate `*qa-gate` **CONCERNS** (iteração 3, delta `c1791a6..4c86a4b`): **CLIN-007 e CLIN-008 fechados** na tela de IRIS. Gates reexecutados: 753/753; predeploy 156/4/0. CI runs `46979028508` e `46979041243` (PR #32) success na tentativa 1, sem flaky. 7 mutações detectadas (2 equivalentes sobrevivem). Nenhuma entrada plausível lida errado. Novos: CLIN-009 (high, pré-existente: vírgula em IRA, controle de peso, PacienteForm e contidas; "4,5" kg vira 45), CLIN-010 e DOC-007 (low). Roteiro de leitor de tela 1.2. Status: Done (sem mudança) | @qa (Quinn) |
| 2026-12-03 | 0.5.5 | CLIN-009 (parcial), a pedido do dono, depois do merge do PR #32: vírgula decimal corrigida no controle de peso (`ControlePesoTool`) e na calculadora de IRA (`IRACalculator`). Campos passam a `type="text"` + `inputMode="decimal"`, lidos por `lib/forms/decimal-input.ts` (`readPositiveDecimal`) e pelo novo `lib/forms/ira-form.ts` (`parseIraForm`). `aki-grading.ts` e `peso-controller.ts` sem mudança; creatinina anterior e intervalo em branco continuam chegando ao motor como antes. Entrada malformada nesses dois campos passa a ser erro ("Resultado não é válido"). Placeholders com vírgula. Guardrail novo: IRIS, peso e IRA sem `type="number"` nem `parseFloat`. Gates: lint, typecheck, test 757/757, `check:predeploy` exit 0 (Playwright 157 passed, 4 skipped). Não verificado: a IRA no navegador (a página exige sessão de veterinário); coberta por teste unitário do leitor. Seguem abertos em CLIN-009: `PacienteForm` (→ ITER-005.1) e as 3 calculadoras contidas. | orquestrador (@dev) |
