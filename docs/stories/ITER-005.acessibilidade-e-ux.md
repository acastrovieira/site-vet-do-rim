# Story ITER-005: Acessibilidade e UX (Sprint 5)

## Status

Draft

**Executor:** @ux-design-expert, com o squad design-chief, para a especificação dos tokens de contraste (com razões de contraste medidas) e do componente `Field` (API, estados, comportamento de foco), antes de qualquer implementação; @dev para a implementação (tokens, `Field`, tabela e gráficos, toasts, `error.tsx`, diálogo no lugar de `window.confirm`, funil e unificação das telas de IRIS); @qa para a lista de rotas e a política de exceções do axe, o axe no Playwright, a validação de teclado, o roteiro de leitor de tela e o `*qa-gate`.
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
- **Três das calculadoras não estão montadas em página nenhuma.** `DietaRenalCalculator`, `FluidoterapiaCalculator` e `ReposicaoEletroliticaCalculator` não são importadas por nenhum `page.tsx` (as páginas só renderizam `ClinicalReviewNotice` e o texto "temporariamente indisponível"; o E2E `tools-functional.spec.ts:96-102` confirma que não há botão "Calcular"). Elas só rodam no harness de caracterização. **Consequência:** o `Field` aplicado nelas não chega ao usuário, o axe não as alcança e a mexida carrega o risco do harness sem benefício imediato (ver D3 e Riscos). `IRACalculator` (`injuria-renal-aguda/page.tsx:116`), `ControlePesoTool` (`controle-de-peso/page.tsx:76`) e `TFGCalculator`/`IRISStagingModel` são as calculadoras montadas.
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

- **Decisão pendente do dono nº 3 (bloqueia o item 6): D1 abaixo, "aguardando o dono".** Nenhum agente escolhe pelo dono. O AC20 está escrito com as duas respostas, de modo que a decisão entre uma e outra não exige reescrever a story: o orquestrador registra D1 e o @dev implementa o ramo escolhido. Tudo o que não depende de D1 (tokens, `Field`, tabela, gráficos, toasts, `error.tsx`, atrasos, diálogo, unificação das rotas, axe) segue sem esperar.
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
- **Decisão pendente do dono nº 3 (D1)** bloqueia **apenas** o AC20 (desfecho dos estágios 2-4) e a Onda 4; as ondas 0 a 3 não dependem dela.
- **A Sprint 6** (remoção de componentes mortos, feature flag das três calculadoras, variáveis semânticas e tema escuro nativo, logos) vem depois e **não** é antecipada aqui (ver Fora de escopo).
- A story herda `ITER-004` como `Done` (QA gate CONCERNS, iteração 2). Seus follow-ups abertos (REL-004: instalação de navegador lenta no CI) afetam o tempo do job "E2E Public" quando o axe entrar.

## Critérios de aceitação

Cada critério indica o item do plano (Sprint 5, 1 a 7), a meta do plano, o comando da sprint ou o achado da auditoria (seções 3 e 5 de `docs/relatorios/auditoria-geral-2026-12-01.md`) que o origina. Os ACs marcados **[Dono]** são verificações humanas e **não** bloqueiam o Done.

### Especificação (comando da sprint: "@ux-design-expert com o squad design-chief especifica tokens de contraste e o componente Field")

1. **Especificação publicada antes de qualquer implementação.** Dado o código em `a67c640`, quando o @ux-design-expert (squad design-chief) conclui a Onda 0a, então existe `docs/ux/especificacao-contraste-e-field.md` (nome sugerido) com: (a) a **tabela de pares texto/fundo** (tema claro e escuro; fundos reais `--bg-main`, `--bg-alt`, `--card-bg`, branco, `#0A1628`, `#0C1E3D`, `#0F2244`) com a **razão de contraste medida** (fórmula e data registradas), o limiar aplicável (4,5:1 texto normal; 3:1 texto grande e componentes de interface) e o veredito antes/depois; (b) para cada token proposto, nome, valor claro, valor escuro e onde substitui o uso atual (`text-slate-400`, `text-science-400`, `text-gold-*`, `.text-gradient-brand`, badges); (c) o componente `Field`: API (props), estados (padrão, foco, erro, desabilitado, obrigatório), regras de associação (`label for`, `aria-describedby` na ordem dica → erro, `aria-invalid`), mensagem de erro, e o **comportamento de foco** (primeiro inválido, ordem do DOM, resumo para leitor de tela); (d) o inventário dos textos clínicos exibidos pelas duas telas de IRIS (para o AC21); (e) o desenho do diálogo de confirmação, do toast de erro persistente e do `lab/error.tsx` (só estrutura e rótulos em português). Origem: comando da sprint; plano itens 1, 2, 5.

### Tokens de contraste (plano item 1; auditoria P1 "Contraste reprovado")

2. **Texto secundário legível nos dois temas.** Dado o texto secundário/mudo (hoje `text-slate-400`, `text-science-400`/`-300`, e o token `--text-muted`, que não tem consumidor), quando o contraste é calculado sobre os fundos reais da especificação (AC1), então todo par de texto normal é **≥ 4,5:1** no tema claro e no escuro (hoje 2,56 a 2,86 no claro), e a correção **alcança os usos reais** (por mapeamento de classes, utilitário ou token efetivamente consumido), não só a variável. Origem: plano item 1; auditoria P1 (`--text-muted` 2,69:1).
3. **Dourado como texto no tema claro.** Dado texto dourado sobre fundo claro, quando medido, então ≥ 4,5:1 (hoje 2,10 sobre `#F5F8FF`); o dourado sobre fundo escuro (7,42) e os preenchimentos/logotipos **não mudam**. O valor candidato `#8E7020` **não basta** sobre `#F5F8FF` (4,40) nem `#EBF1FC` (4,13): o @ux define o valor que passa nos fundos reais. Origem: plano item 1 ("dourado como texto no tema claro"); auditoria P1 (2,10:1).
4. **`.text-gradient-brand` legível no escuro.** Dado um título com `.text-gradient-brand` sobre fundo escuro, quando renderizado no tema escuro, então todos os pontos do gradiente têm contraste ≥ 3:1 (texto grande) contra o fundo da página (hoje 1,61 e 1,00 nos dois últimos pontos), sem alterar o aspecto no tema claro. Os 7 usos sem `dark:text-gradient-gold` (Contexto) ficam cobertos pela correção da classe ou por um par de classes único. Origem: plano item 1 ("`.text-gradient-brand` no escuro"); auditoria P1 (título "Laboratorial" quase invisível).
5. **Badges.** Dado cada badge (selos de estágio do IRIS, círculos numerados do TFG/IRA, selos do `FerramentasShowcase`, `.badge-clinical`), quando medido, então texto/fundo ≥ 4,5:1 (texto abaixo de 18,66px negrito) e a informação do estágio não depende só da cor (o número ou o nome está no texto). Hoje branco sobre `-500` mede 2,15 a 3,76. Origem: plano item 1 ("badges").
6. **Prova de contraste por máquina.** Dado os pares da especificação, quando `npm test` roda, então um teste unitário lê os valores de `globals.css` e dos mapeamentos, calcula a razão e **falha** se algum par ficar abaixo do limiar; o auxiliar de cálculo vive em `tests/unit/support/` (não em `src/lib`, para não mexer no piso de cobertura) e cobre o gradiente ponto a ponto, que o axe não avalia. Origem: plano item 1; critério "verificável por máquina".

### Componente `Field` (plano item 2; auditoria P1 "erros de formulário não associados", P2 "`Field` redefinido 6 vezes")

7. **Um único `Field`.** Dado a especificação (AC1), quando o componente é implementado em `web/src/components/ui/` (caminho final do @dev), então um controle dentro de um `Field` com dica e erro tem: nome acessível igual ao rótulo (`label for`/`id` gerado e estável); `aria-describedby` apontando para a dica e, quando existe, o erro; `aria-invalid="true"` só com erro; indicação de obrigatório acessível em texto (não só o asterisco); erro e dica com contraste do AC2. Teste unitário do que for função pura e `toMatchAriaSnapshot` no E2E público. Origem: plano item 2.
8. **Foco no primeiro erro.** Dado um formulário com erros de validação, quando o usuário envia por teclado (Enter ou botão), então o foco vai ao **primeiro campo inválido em ordem de DOM** e um resumo (quantidade e nomes dos campos) é anunciado em região viva; corrigir o campo remove `aria-invalid` e o texto de erro; sem erros, o foco não se move. Testado em Playwright com `page.keyboard` nos formulários públicos (planilha gratuita, controle de peso, IRIS) e nos do `/lab` no ciclo autenticado local. Origem: plano item 2 ("foco no primeiro erro").
9. **Aplicação e fim das duplicatas.** Dado o código depois da Onda 2, quando se busca as definições locais, então `Field`/`InputField` locais deixam de existir nos 6 arquivos do Contexto e as calculadoras **montadas** (IRIS, IRA, controle de peso) e os formulários do lab (`ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`, `ReviewFields`; mais `FreePatientForm` e `FreeExamForm` da planilha gratuita) usam o `Field`; a validação de `PacienteForm` e `TutorForm` aparece **no campo** (o toast pode continuar como reforço, nunca como único canal). As três calculadoras contidas (Dieta, Fluidoterapia, Reposição) entram na migração **salvo D3 decidir excluí-las**. Um guardrail textual impede reintroduzir `function Field`/`InputField` local em `src/components`. Origem: plano item 2 ("aplicado às calculadoras e formulários do lab").
10. **Caracterização intacta.** Dado o `Field` aplicado às calculadoras contidas (se D3 = incluir), quando `npm test` roda, então `caracterizacao-{dieta,fluidoterapia,eletrolitos}.test.ts` passam **sem alterar nenhum valor esperado**; o diff de `tests/unit/support/characterization/*.cases.ts` é vazio; a quantidade e a ordem dos `useState` e os `name` dos campos de cada componente caracterizado não mudam, e o handler continua síncrono com a mesma sequência de setters. Qualquer ajuste de `stubs/` ou `tsx-harness-hooks.mjs` fica registrado e revisado pelo @qa. Origem: restrição do plano ("continuam contidos"); risco herdado da `ITER-004`.

### Estadiamento IRIS (plano item 3; auditoria P1 "inputs sem nome acessível")

11. **IRIS operável e nomeado.** Dado a tela de estadiamento (a sobrevivente do AC21), quando inspecionada pela árvore de acessibilidade, então: cada campo (creatinina, SDMA, UPC, pressão) tem **nome acessível** e a unidade/dica está associada (`aria-describedby`); os botões de espécie e de linguagem têm **`aria-pressed`** coerente com o estado e nome sem ruído de emoji (emoji `aria-hidden`); existe **uma região `aria-live` montada desde o primeiro render** (vazia até haver resultado) que anuncia o estágio e a base (creatinina/SDMA/ambos) quando o resultado muda, sem ser recriada a cada cálculo; tudo é operável só por teclado, com foco visível. Origem: plano item 3 ("nomes acessíveis, `aria-pressed`, `aria-live` sempre montado").

### Tabela e gráficos (plano item 4)

12. **Tabela evolutiva do `/lab`.** Dado `LabEvolutionTable`, quando renderizada, então os cabeçalhos de coluna têm `scope="col"`, os de linha (parâmetro) `scope="row"` e os de grupo de categoria `scope="rowgroup"` onde existirem (padrão de `FreeEvolutionTable.tsx:189-305`); o contêiner de rolagem horizontal é **focável por teclado** (`tabIndex={0}`) com nome acessível e foco visível, e as setas rolam a tabela; os trechos exigidos pelos guardrails (`aria-expanded={!isCollapsed}`, "Faixa impressa no laudo quando completa", `laudos.filter(isLaudoInEvolution)`) continuam presentes. Origem: plano item 4; auditoria P1.
13. **Alternativa textual dos gráficos.** Dado `FreeChartsView` (único uso de `recharts`; `/lab` não tem gráficos hoje), quando há parâmetros selecionados, então cada gráfico tem nome acessível e uma **alternativa textual equivalente** (tabela de datas, valores, unidade e faixa de referência, ou resumo textual com os mesmos dados) disponível a leitor de tela e a teclado, que **acompanha a seleção**; os botões do seletor de parâmetros expõem `aria-pressed`; nenhuma informação fica só na cor da linha. Origem: plano item 4 ("alternativa textual para os gráficos").

### Toasts, `error.tsx`, atrasos e confirmação (plano item 5)

14. **Toast de erro persistente.** Dado um toast `type: 'error'`, quando exibido, então **não** é descartado por temporizador (nem há barra de progresso), permanece até o usuário fechá-lo pelo botão (alcançável por teclado, sem roubar o foco); os tipos `success`, `info` e `warning` mantêm o comportamento atual (6 s). A política de duração é uma função pura em `src/lib` com teste unitário (também cobre o piso). Verificação em E2E só no ciclo autenticado local (o provedor só existe no `LabShell`). Origem: plano item 5; auditoria P2 ("toasts de erro somem em 6 s").
15. **`app/lab/error.tsx`.** Dado uma exceção em página do `/lab`, quando o limite de erro do segmento é acionado, então a navegação do lab permanece, aparece título em português, botão "Tentar novamente" (`reset`) e link para `/lab`, **sem** stack, mensagem de erro nem dado do paciente; o log registra só `digest` e `name`, como `app/error.tsx`. Verificação: guardrail textual do arquivo e do contrato, mais forçar uma exceção localmente pelo @dev (não commitada); a prova em E2E é uma limitação declarada (sem rota de teste em produção). Origem: plano item 5; auditoria P2.
16. **Sem atrasos artificiais.** Dado o código depois da Onda 3, quando se busca `new Promise((r) => setTimeout(` em `src/components`, então não há ocorrência em fluxo de cálculo/UI (`TFGCalculator.tsx:281` e `DietaRenalCalculator.tsx:233` removidos); o estado de "calculando" que ficar sem uso é removido; o resultado aparece de forma síncrona; o texto do botão não promete espera. Os `setTimeout` legítimos (timeouts de rede, foco, animações decorativas) não são afetados. Guardrail impede o retorno. Origem: plano item 5 ("remover atrasos artificiais").
17. **Diálogo acessível no lugar de `window.confirm`.** Dado `AiResultReview.rejectReading` e `LaudoUploader.handleClearPdf`, quando o usuário aciona a ação, então abre um diálogo (`role="dialog"`/`alertdialog`, rótulo e descrição ligados) construído sobre `useAccessibleDialog`, com foco inicial na ação segura (cancelar), foco preso, Escape cancela, o foco volta ao acionador, e o **texto de aviso atual é preservado** (cota consumida não devolvida; reserva descartada). Nenhum `window.confirm` permanece em `src`; guardrail impede o retorno. O fluxo de confirmação e de recusa continua igual (mesmas chamadas de API). Origem: plano item 5 ("remover `window.confirm`").

### Funil e unificação (plano item 6; auditoria P1 "Funil do LeadGate contraditório")

18. **Flag morta removida.** Dado `src/`, quando se busca `vetdorim_leads_unlocked`, então não há ocorrência (as leituras de `TFGCalculator.tsx:215,272` deixam de existir; o valor nunca foi gravado, não há migração de dado). Guardrail impede o retorno. Origem: plano item 6 ("remover a flag morta").
19. **`LeadGate` da planilha gratuita alinhado à política de papéis.** Dado a planilha gratuita, quando um visitante vê os gates "Leitura com Inteligência Artificial", "Sincronização na Nuvem", "Portal do Tutor", "Gestão de Prontuários" e o upload do `FreeExamForm`, então nenhum CTA nem texto promete essas funções a uma "conta gratuita" criada pelo auto-cadastro (que só cria tutor); o texto e o destino refletem que o acesso profissional é concedido por aprovação (mesmo vocabulário de `VetOnlyGate`: "acesso profissional em implantação"), e o link de entrada para quem já tem conta profissional aponta para `/auth/login`. Teste E2E público: nenhum link "Criar conta" para `/auth/cadastro` acompanha uma promessa de função profissional. Texto exato: especificação (AC1). Origem: plano item 6 ("alinhado à política de papéis"); auditoria P1.
20. **Desfecho dos estágios 2-4 conforme D1 (aguardando o dono; os dois ramos cabem na mesma story).** Dado um resultado de estágio 2, 3 ou 4 na tela de IRIS:
    - **Ramo A (D1 = aberto com aviso):** o resultado completo (nome, descrição, subestágios, recomendações e monitoramento que a tela de TFG já exibe) aparece para qualquer visitante, **com um aviso visível** de que o estadiamento é de apoio e deve ser confirmado pelo médico-veterinário (reaproveitando o texto que as duas páginas já têm, sem texto clínico novo); `LeadGateOverlay` deixa de existir; o campo `requiresAuth` de `lib/tfg-calculator.ts` pode ser mantido sem uso na interface ou removido, **sem mudar nenhum valor clínico**, ajustando só as asserções de `requiresAuth` em `clinical-homologation-gates.test.ts:70,83` se for removido.
    - **Ramo B (D1 = só conta profissional):** o resultado completo só aparece para `admin`/`vet`; tutor e visitante veem o estágio (número e nome, como hoje) e um bloco com o motivo, e o CTA segue o AC19 (nada de "Criar conta grátis"); o desbloqueio **deixa de valer para qualquer sessão** (`TFGCalculator.tsx:226-228`) e passa a depender do papel, resolvido pelo padrão existente de `injuria-renal-aguda/page.tsx` (`resolveServerVetStatus` + `VetOnlyGate initialStatus`) ou equivalente, nunca por `localStorage` nem por valor enviado pelo cliente. **Limite declarado:** o motor e os textos continuam no pacote do navegador; o gate é de produto (não é controle de acesso a dado clínico de clínica) e o AC documenta essa limitação no Dev Agent Record e no STATUS. Se o ramo B exigir tornar a página dinâmica (cookies), o custo de cache fica registrado (Riscos).
    - Em qualquer ramo: `requires_auth` do evento `iris_staging_used` só é enviado se continuar significando algo; a mudança do evento é registrada. Origem: plano item 6; decisão pendente nº 3 do plano.
21. **Uma só tela de IRIS.** Dado as rotas `/ferramentas/calculadora-tfg` e `/ferramentas/estadiamento-iris`, quando a unificação termina, então existe **uma** rota e **um** componente de estadiamento (rota sobrevivente: D2), a outra rota responde com **redirecionamento permanente** para ela, `canonical`, JSON-LD e `sitemap.ts` listam só a sobrevivente, e todos os links internos, posts MDX e testes (E2E e unitários, incluindo `iter003-csp-hybrid.test.ts:53` e `guardrails/referencias-clinicas.test.ts:71`) foram atualizados; o motor `lib/tfg-calculator.ts` continua a **fonte única** de cálculo e **não muda**; **cada texto clínico exibido na tela unificada já existe literalmente numa das duas telas atuais ou em `lib/tfg-calculator.ts`** (inventário antes/depois do AC1(d), conferido pelo @qa); o evento `iris_staging_used` continua emitido. Funcionalidades das duas telas (alternância tutor/veterinário do modelo ao vivo; subestágios e recomendações do TFG) são preservadas ou a retirada de alguma é decidida e registrada com o @po. Origem: plano item 6 ("unificar as duas telas de IRIS").

### axe, teclado e leitor de tela (plano item 7; comando da sprint)

22. **axe no E2E.** Dado `@axe-core/playwright` (versão exata, D4) como `devDependency`, quando o job "E2E Public" e o `check:predeploy` rodam, então um spec novo (por exemplo `web/tests/e2e/accessibility-axe.spec.ts`), **registrado em `web/tests/e2e-groups.json`** no grupo `public` (e, para as rotas do `/lab`, em `authenticated-local`, dormente no CI), executa o axe com as tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` sobre as rotas e estados definidos pelo @qa na Onda 0b (no mínimo: `/`, `/blog`, `/ferramentas`, a tela de IRIS, `/ferramentas/injuria-renal-aguda` no estado bloqueado, `/ferramentas/controle-de-peso`, `/ferramentas/planilha-laboratorial` com paciente e exame criados pela interface, `/auth/login`, `/auth/cadastro`, as três páginas contidas) **nos temas claro e escuro** e **também em estados** (resultado calculado, erros de formulário exibidos, diálogo aberto), com **zero violações**. Exceções só numa lista versionada com regra, rota, motivo e responsável; regra desligada globalmente não é aceita. O resultado "incompleto" de contraste em texto com gradiente é coberto pelo AC6. O relatório não contém PII. `npm run check:predeploy` e `tests/unit/e2e-groups.test.ts` passam. Origem: plano item 7; comando da sprint.
23. **Teclado verificado por Playwright.** Dado os fluxos alterados, quando o spec de teclado roda, então: Tab alcança todos os controles em ordem lógica com foco visível; `Enter`/`Espaço` acionam os botões `aria-pressed` do IRIS e o estado muda; envio com erro leva o foco ao primeiro inválido (AC8); o contêiner de rolagem da tabela é alcançado por Tab e rola com setas (AC12); o diálogo do AC17 e o toast do AC14 são verificados no ciclo autenticado local. O spec novo ou ampliado entra em `e2e-groups.json`. Origem: comando da sprint ("valida teclado").
24. **Roteiro de leitor de tela (humano).** Dado a conclusão da Onda 5, quando o @qa fecha o gate, então existe `docs/qa/roteiro-leitor-de-tela-ITER-005.md` (nome sugerido) com passos curtos e resultado esperado para: IRIS (campos, botões `aria-pressed`, anúncio do resultado), um formulário com erro (foco e leitura do erro e do resumo), tabela evolutiva, alternativa dos gráficos, toast de erro, diálogo de confirmação e `lab/error.tsx`, para ao menos um leitor de tela de desktop e um móvel. **[Dono]** AC24a: executar o roteiro e colar o resultado no STATUS (sem PII). **Não bloqueia o Done**; o QA Results registra a **limitação declarada** (nenhum agente tem leitor de tela real) e a conformidade AA completa só é afirmada depois do AC24a. Origem: comando da sprint ("valida teclado e leitor de tela").

### Invariantes, gates e fechamento

25. **Invariantes e segurança.** Nenhuma migration nova; `.staged` com `git diff` vazio; nenhum `style={{}}`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo (contagem medida pelo @dev antes e depois, guardrail ou conferência do @qa); `ClinicalReviewNotice`, `noindex` e a ausência das três contidas no sitemap intactos; diff de `lib/*-calculator.ts`, `lib/tfg-calculator.ts` e `lib/aki-grading.ts` sem mudança de número, limite ou texto clínico (exceto o tratamento de `requiresAuth` no ramo A do AC20); só a dependência do AC22 entra, passando `verify-supply-chain` e `check:audit`. Origem: `.claude/CLAUDE.md`, invariantes 1 a 7; restrições da story.
26. **Gates verdes, STATUS e graphify.** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura; nenhum escopo cai abaixo do piso de `tests/coverage-floor.json`), `npm run build` e `npm run check:predeploy` verdes em `web/`. `docs/STATUS.md` atualizado: `main` e branch corrigidos (hoje `525aaa3` registrado, real `a67c640`), contagens, Sprint 5 como `InReview`/`Done` local, D1 com a decisão do dono, AC24a pendente; `docs/README.md` indexa a story, a especificação do AC1 e o roteiro do AC24 e corrige a linha da `ITER-004`. `graphify update .` ao fim (se a ferramenta não estiver instalada, registrar). O CI remoto fica verde **depois** do push do @devops (a story não faz push). Origem: gate de saída de `.claude/CLAUDE.md` e do plano.
27. **QA gate.** `@qa *qa-gate` reexecuta os gates, confere AC1 a AC26 com evidência, faz a revisão manual no lugar do CodeRabbit (regressão clínica, mudança de cor de marca, estados cobertos pelo axe, falsa sensação de conformidade) e registra o veredito e a limitação do AC24 em QA Results. Origem: comando da sprint ("Feche com @qa *qa-gate").

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| **D1** | **Aguardando o dono (decisão pendente nº 3 do plano).** O resultado dos estágios IRIS 2-4 fica **(A)** aberto com aviso, ou **(B)** exige conta profissional. Os dois ramos estão escritos no AC20; o orquestrador preenche a resposta. Não foi pré-escolhida. **Resposta registrada:** _(preencher: A ou B, data, quem)_ | **Dono** | Esta tabela, `docs/STATUS.md` §4 (mover de "Pendentes" para "Registradas") | **Só o AC20 e a Onda 4**; não bloqueia as ondas 0 a 3 |
| D2 | `[AUTO-DECISION]` Qual rota sobrevive à unificação: **`/ferramentas/estadiamento-iris`** (motivo: o `canonical` das duas páginas já aponta para ela, é a rota do sitemap e dos posts MDX e do `ferramentas/page.tsx`); `/ferramentas/calculadora-tfg` vira redirecionamento permanente. O modelo de interação (resultado ao vivo ou botão de calcular) e o conjunto de funções preservadas ficam na especificação do @ux; o mecanismo do redirecionamento (`redirects()` ou `permanentRedirect`) é do @dev conforme os guias do Next 16 | @ux-design-expert com @po (revisão) | Especificação do AC1 e Dev Agent Record | AC21 |
| D3 | Incluir ou excluir da migração para `Field` as três calculadoras contidas (Dieta, Fluidoterapia, Reposição), que **não estão montadas em página** e têm harness de caracterização. **Padrão adotado: incluir** (segue o plano, "aplicado às calculadoras"), protegido pelo AC10. O @po pode decidir **excluir** (código morto, Sprint 6 as move para trás de flag) sem reescrever a story: o AC9 já prevê a exceção | @po | Change Log | AC9, AC10 |
| D4 | Versão exata de `@axe-core/playwright` e a política de exceções do axe (lista versionada, quem aprova) | @qa, com @dev | Dev Agent Record e especificação do @qa (Onda 0b) | AC22 |
| D5 | Nomes e valores dos tokens de contraste (claro e escuro) e como a correção alcança os usos de `text-slate-400`/`text-science-*`/`text-gold-*` sem ainda adotar o sistema de variáveis semânticas da Sprint 6 | @ux-design-expert (design-chief) | Especificação do AC1 | AC2 a AC5 |

## Definição de pronto

- **AC1 a AC23 e AC25 a AC27 atendidos e evidenciados** (saídas dos gates, relatório do axe sem PII, razões de contraste, nomes dos testes) no Dev Agent Record. **AC20** atendido no ramo escolhido em D1; enquanto D1 estiver "aguardando o dono", a story **não pode ir a `Done`**, mas as ondas 0 a 3 podem ser entregues e revisadas (o @po pode cortar o AC20 e a Onda 4 numa `ITER-005.1`).
- **AC24 (parte automática):** o roteiro existe e o limite está declarado. **AC24a [Dono]** (leitor de tela real) fica pendente e **não bloqueia o Done**; só depois dele se afirma conformidade AA completa.
- **Gate de saída:** `npm run lint`, `npm run typecheck` e `npm test` verdes (com o piso de cobertura), mais `build` e `check:predeploy`.
- **axe sem violações** nas rotas, temas e estados do AC22 (com a lista de exceções, se houver, aprovada pelo @qa); teclado verificado por Playwright (AC23).
- **Caracterização das calculadoras contidas verde sem alterar valor esperado** e `*.cases.ts` sem diff (AC10); contenção intacta (AC25).
- Nenhuma migration; `.staged` intocado; sem inline novo (CSP).
- Decisões D2 a D5 registradas; D1 registrada pelo dono.
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`.
- **Nada é aplicado em produção por esta story.** A publicação segue o fluxo `@devops *push` com confirmação do dono. A meta do plano (Frontend 61 para 78) é estimativa, reavaliada ao fim da sprint.

## Fora de escopo

- Remover componentes mortos (os 4 de UI e as três calculadoras), feature flag das calculadoras contidas, `jspdf` dinâmico, quebra de `app/page.tsx` e de `parse-laudo`, variáveis semânticas e tema escuro nativo, eliminação dos 418 hex literais, de `style` inline e de `!important`, alinhamento da paleta ao manual de marca, tabela evolutiva compartilhada entre `lab` e `lab-free`, logos: **Sprint 6**.
- Mudar qualquer valor, tabela, limite, arredondamento ou texto de resultado clínico; homologação clínica e reativação das calculadoras contidas (Sprint 8).
- Gráficos longitudinais no `/lab`, SDMA/UPC no `/lab` e estadiamento a partir do histórico (Sprint 8); cadastro/aprovação de veterinário (Sprint 8) — o AC19 só alinha o texto ao estado atual.
- Autorização por clínica, rotas de API, migrations, RLS.
- `aria-live` sempre montado em `IRACalculator` e nas calculadoras contidas: observação abaixo, sem AC (não consta do item 3 do plano); o @po decide se vira follow-up.
- Teste automatizado de `lab/error.tsx` em tempo de execução e verificação em CI de Toast/diálogo do `/lab` (só no ciclo autenticado local, dormente).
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
- [ ] Pre-Commit (@dev): lint, typecheck e `npm test` antes de marcar a story para revisão; conferência de que `*.cases.ts` não mudou; contagem de `style={{`/inline antes e depois.
- [ ] Pre-PR (@devops): conferir o spec novo no `e2e-groups.json`, o tempo do job "E2E Public", a dependência nova (versão exata, supply chain), ausência de PII no relatório do axe.
- [ ] Pre-Deployment: não se aplica a esta story; sem migration.

**Self-Healing Configuration**: não aplicável (sem CodeRabbit). O ciclo equivalente é o QA Loop do @qa (máx. 5 iterações; `workflow-execution.md`).

**Focus Areas**: contraste real nos fundos reais (não só o token); `Field` sem quebrar o harness; foco e anúncio de erro; unificação das rotas sem perder SEO nem testes; funil coerente com `route-authorization.ts`; nada inline novo.

## Tasks / Subtasks

Fluxo em ondas. Uma onda só começa quando o critério de saída da anterior está registrado no Dev Agent Record. Dentro de uma onda, os blocos marcados "paralelo" podem andar juntos.

### Onda 0 — Especificação e linha de base (0a @ux-design-expert + design-chief; 0b @qa; paralelas)
**Entrada:** story `Ready`. **Saída:** `docs/ux/especificacao-contraste-e-field.md` (AC1) e `docs/qa/` com a lista de rotas/estados do axe, a política de exceções (D4) e a **linha de base de violações** medida antes de qualquer mudança. ACs: AC1; insumo de AC22 a AC24.
- [ ] 0a. Medir e tabelar os pares de contraste reais (claro/escuro, fundos reais), propor tokens (D5) e o mapeamento para `text-slate-400`/`text-science-*`/`text-gold-*`, `.text-gradient-brand` e badges (AC1 a, b)
- [ ] 0a. Especificar o `Field` (API, estados, associação ARIA, foco no primeiro erro, resumo) e o inventário de textos clínicos das duas telas de IRIS (AC1 c, d)
- [ ] 0a. Desenhar o diálogo de confirmação, o toast de erro persistente e `lab/error.tsx` (AC1 e)
- [ ] 0b. Definir as rotas e os estados do axe (AC22), a política de exceções e a versão de `@axe-core/playwright` (D4)
- [ ] 0b. Se o ambiente permitir, rodar o axe sobre `a67c640` e registrar a linha de base (violações por regra e rota; sem PII); se não permitir, declarar a limitação
- [ ] 0b. Rascunhar o roteiro de leitor de tela (AC24)

### Onda 1 — Tokens de contraste (@dev)
**Depende de:** 0a. **Saída:** AC2 a AC6 verdes. ACs: AC2 a AC6.
- [ ] Teste de contraste calculado em `tests/unit/` com auxiliar em `tests/unit/support/`, escrito **primeiro** (falha nos pares atuais) (AC6)
- [ ] Implementar os tokens e o mapeamento em `globals.css` e nos usos, sem `style` inline novo e sem tocar em logotipos (AC2 a AC5)
- [ ] Corrigir `.text-gradient-brand` no escuro e os 7 usos sem par `dark:` (AC4)
- [ ] `npm run lint`, `typecheck`, `test`

### Onda 2 — `Field` e formulários (@dev; blocos 2b e 2c paralelos depois do 2a)
**Depende de:** 0a e 1. **Saída:** AC7 a AC10. ACs: AC7 a AC10.
- [ ] 2a. Implementar o `Field` em `components/ui/` com testes do que for função pura; ajustar, **se necessário**, só o stub de `react` do harness (registrar) (AC7)
- [ ] 2a. Foco no primeiro erro e resumo em região viva (AC8)
- [ ] 2b. Migrar `ControlePesoTool`, `IRACalculator` (IRA) e os formulários do lab e da planilha gratuita; erro no campo em `PacienteForm`/`TutorForm` (AC9)
- [ ] 2c. Migrar as três calculadoras contidas (se D3 = incluir) mantendo `useState`, `name` e handler síncrono; rodar `caracterizacao-*` a cada arquivo; conferir `git diff` de `*.cases.ts` vazio (AC9, AC10)
- [ ] Guardrail contra `Field`/`InputField` local novo (AC9)
- [ ] `npm run lint`, `typecheck`, `test`

### Onda 3 — Tabela, gráficos, toasts, erro, atrasos e confirmação (@dev; blocos paralelos entre si)
**Depende de:** 0a e 1. **Saída:** AC12 a AC17. ACs: AC12 a AC17.
- [ ] 3a. `LabEvolutionTable` com `scope` e rolagem por teclado, preservando os trechos dos guardrails (AC12)
- [ ] 3b. `FreeChartsView` com alternativa textual e `aria-pressed` (AC13)
- [ ] 3c. Política de duração do toast em função pura em `src/lib` com teste; erro persistente (AC14)
- [ ] 3d. `app/lab/error.tsx` (ler o guia do Next 16 antes) (AC15)
- [ ] 3e. Remover atrasos artificiais e estado de "calculando" que sobrar; guardrail (AC16)
- [ ] 3f. Diálogo sobre `useAccessibleDialog` no lugar dos 2 `window.confirm`; guardrail (AC17)
- [ ] `npm run lint`, `typecheck`, `test`, `build`

### Onda 4 — IRIS e funil (@dev; depende de D1)
**Depende de:** Ondas 1 e 2 e **D1 registrada pelo dono**. **Saída:** AC11, AC18 a AC21. ACs: AC11, AC18 a AC21.
- [ ] Unificar as duas rotas de IRIS (D2): componente único, redirecionamento permanente, `canonical`, JSON-LD, `sitemap.ts`, links internos, MDX e testes (AC21)
- [ ] Nomes acessíveis, `aria-pressed`, região `aria-live` sempre montada (AC11)
- [ ] Remover `vetdorim_leads_unlocked` e o desbloqueio por qualquer sessão (AC18)
- [ ] Alinhar `lab-free/LeadGate` e `FreeLabApp.tsx:250` à política de papéis (AC19)
- [ ] Implementar o desfecho dos estágios 2-4 conforme **D1** (ramo A ou B do AC20); registrar o limite do ramo B
- [ ] Conferir o inventário de textos clínicos antes/depois e que `lib/tfg-calculator.ts` não mudou (AC21, AC25)
- [ ] `npm run lint`, `typecheck`, `test`, `build`

### Onda 5 — axe, teclado e roteiro (@qa; com @dev para o que o axe acusar)
**Depende de:** Ondas 1 a 4. **Saída:** AC22 a AC24. ACs: AC22 a AC24.
- [ ] Escrever o spec do axe, registrá-lo em `e2e-groups.json` (`public` e `authenticated-local`) e fazer `tests/unit/e2e-groups.test.ts` passar (AC22)
- [ ] Spec de teclado dos fluxos alterados (AC23)
- [ ] Tratar as violações com o @dev; exceções só pela lista versionada (AC22)
- [ ] Concluir o roteiro de leitor de tela (AC24) e a limitação declarada

### Onda 6 — Fechamento (@dev, @devops e @qa)
**Depende de:** Ondas 0 a 5 e D1. ACs: AC25 a AC27.
- [ ] Gates completos (AC26); busca textual por inline novo, PII e dependências (AC25)
- [ ] Atualizar `docs/STATUS.md` (corrigir `main`) e `docs/README.md`; `graphify update .` (AC26)
- [ ] `@qa *qa-gate` (AC27)

### Dono (humano; nada aqui bloqueia o Done, exceto D1 para o AC20)
- [ ] Responder **D1** (A ou B)
- [ ] AC24a: executar o roteiro de leitor de tela em ao menos um leitor de desktop e um móvel e colar o resultado (sem PII) no STATUS

## Dev Notes

- **Reaproveite, não recrie:** `hooks/useAccessibleDialog.ts` (diálogo), o padrão de `FreeEvolutionTable.tsx:181-196,289-305` (rolagem focável e `scope`), `resolveServerVetStatus` + `VetOnlyGate initialStatus` (`injuria-renal-aguda/page.tsx:28-52,115`) para o ramo B, `lib/route-authorization.ts` (`parseAppRole`, regras de papel), `lib/tfg-calculator.ts` (motor único de IRIS), `tests/e2e-groups.json` + `scripts/run-e2e-group.mjs`, `tests/unit/e2e-groups.test.ts`.
- **Harness (risco principal da Onda 2):** o `Field` não pode usar hooks de React que o stub não tenha **na árvore que o harness importa**; como o harness resolve `@/` e transpila `.tsx`, qualquer módulo importado pelas calculadoras caracterizadas entra no grafo. Opções do @dev: (a) estender o stub (`useId`, `useRef`, `useEffect` como no-ops), registrando; (b) manter hooks em um arquivo que as calculadoras contidas não importem. Foco no primeiro erro **não pode** viver dentro do `handleSubmit`/`calc` das calculadoras caracterizadas (o evento do harness só tem `preventDefault` e `currentTarget.fields`): deve ficar em efeito dentro do `Field` ou em um wrapper do formulário. Preservar `name`, ordem e quantidade de `useState` (`FLUIDOTERAPIA_STATE` usa índices 0 a 5) e o `onSubmit` síncrono.
- **`--text-muted` sem consumidor:** a correção tem de ser pela camada que os componentes usam (classes do Tailwind v4 / `@theme` em `globals.css`), com mapeamento claro de `text-slate-400`/`text-science-400`. Não migrar para variáveis semânticas amplas (Sprint 6).
- **Gradiente e axe:** `background-clip: text` com `-webkit-text-fill-color: transparent` faz o axe devolver "incompleto" para contraste; por isso o AC6 calcula os pontos do gradiente.
- **Temas no E2E:** descobrir o mecanismo de tema (`ThemeProvider.tsx`, `DocumentTheme.tsx`; classe `.dark`) antes do spec; as páginas de ferramentas públicas são estáticas (classe B da CSP).
- **Unificação de IRIS:** o redirecionamento deve preservar `canonical` e entrar no sitemap só uma vez; conferir o `isAnalyticsAllowedPath` e o evento `iris_staging_used` na tela sobrevivente; atenção a `public-flows.spec.ts:59-62` (link "Consultar faixas IRIS" aponta para `/ferramentas/calculadora-tfg`) e `tools-functional.spec.ts:67-94` (seletores `#species`, `#creatinina`, botão "Classificar faixa" e heading "Ver estadiamento completo" mudam com a unificação).
- **Ramo B de D1:** tornar uma página pública dinâmica (cookies) perde o cache de borda da classe B; alternativa é o gate no cliente (como `VetOnlyGate` sem `initialStatus`), que é só interface. O @dev e o @po escolhem com o custo à vista; invariante 2 trata autorização de dado de clínica por membership, e este gate **não** autoriza dado de clínica.
- **Observação (sem AC):** o padrão "região `aria-live` montada junto do resultado" se repete em `IRACalculator.tsx:341`, `FluidoterapiaCalculator.tsx:78`, `ReposicaoEletroliticaCalculator.tsx:120,224,230,287,339,391` e `DietaRenalCalculator.tsx:396`; só o IRIS está no item 3 do plano. Sugerir ao @po um follow-up para o IRA (calculadora montada).
- **`ProfileForm.tsx:89,171,220`:** mensagens de sucesso são redefinidas em 3-4 s; não verificado se isso é problema de tempo ajustável; fora do escopo.
- **Contraste do manual de marca:** o dourado do manual (`#BFA27E`) tem contraste ainda menor sobre claro que `#C8A97A`; usar dourado como texto no claro exige o tom escuro da especificação, não o do manual.
- **Grafo:** `graphify explain "authorizeClinicAccess()"` não é relevante aqui; usar `graphify affected` nos componentes de `components/ferramentas/` e em `globals.css` antes de remover as definições locais de `Field`; `graphify update .` ao fim.

## Testing

- **Unidade (`node:test`):** contraste calculado (AC6), política de duração do toast (AC14), função(ões) puras do `Field` (AC7), guardrails textuais (sem `window.confirm`, sem `vetdorim_leads_unlocked`, sem `new Promise((r) => setTimeout(` em componentes, sem `Field` local, `lab/error.tsx` existe com o contrato, `LabEvolutionTable` com `scope` e `tabIndex`), `e2e-groups.test.ts`, e a suíte de caracterização **sem mudança de valor esperado** (AC10). Arquivos novos em `src/lib` entram no piso de cobertura.
- **E2E (Playwright):** `accessibility-axe.spec.ts` (AC22) e teclado/árvore de acessibilidade (AC23) no grupo `public`; Toast, diálogo, `lab/error` e formulários do `/lab` no grupo `authenticated-local` (dormente no CI, executável localmente). Dados sintéticos; `emulateMedia` para tema e movimento reduzido.
- **Manual:** roteiro de leitor de tela (AC24, dono), revisão visual do @ux das cores novas, revisão do @qa no lugar do CodeRabbit.
- **Limites declarados:** o axe cobre só parte das regras do WCAG; não avalia gradiente nem o anúncio real do leitor de tela; o `/lab` só é provado por máquina no ciclo local autenticado; `lab/error.tsx` sem prova em execução automatizada.

## Riscos

- **`Field` quebra o harness de caracterização.** O stub de `react` só tem `useState`; os adaptadores dependem do índice dos estados e de sequências exatas de setters; o handler tem de ser síncrono. Mitigação: AC10 (testes verdes sem alterar valor esperado, `*.cases.ts` sem diff), migrar as calculadoras contidas uma a uma rodando `caracterizacao-*`, foco do primeiro erro fora do handler, D3 (excluí-las reduz o risco sem custo ao usuário, já que não estão montadas).
- **Mudança de cor altera a identidade de marca** (dourado, azul secundário) ou deixa o tema escuro pior. Mitigação: o tom novo só vale para texto sobre fundo claro; preenchimentos, logos e o escuro (que já passa) não mudam; revisão visual do @ux; paleta × manual fica na Sprint 6.
- **Corrigir `--text-muted` não corrige a tela** (sem consumidores). Mitigação: AC2 exige que a correção alcance os usos reais e o axe valida no navegador.
- **Falsa sensação de conformidade.** O axe acha parte dos problemas e não vê gradiente nem leitor de tela. Mitigação: AC6 (cálculo), AC23 (teclado), AC24 (roteiro humano) e limitação declarada em QA Results.
- **D1 não respondida bloqueia o `Done`.** Mitigação: AC20 escrito para os dois ramos; ondas 0 a 3 independem; corte opcional em `ITER-005.1` (Onda 4 e AC18 a AC21).
- **Ramo B é gate de produto, não controle de acesso:** motor e textos ficam no pacote do navegador (e a página `estadiamento-iris` hoje mostra tudo). Tornar a página dinâmica custa cache. Mitigação: limite declarado no AC20, custo registrado, decisão do @po.
- **Unificar as rotas quebra links, SEO ou testes.** Seis lugares de código, dois posts MDX, três specs E2E e dois testes unitários referenciam as rotas. Mitigação: redirecionamento permanente, `canonical` e sitemap atualizados, busca textual das duas rotas, `check:predeploy`; texto clínico só removido se duplicado (AC21).
- **Texto clínico alterado sem querer** ao fundir as duas telas (há dois `STAGE_META`). Mitigação: inventário antes/depois (AC1 d, AC21), revisão do @qa; texto novo volta ao veterinário.
- **O axe nas páginas estáticas pode ficar instável** (animações do framer-motion, instalação lenta de navegador no CI, REL-004 da `ITER-004`). Mitigação: `reducedMotion`, esperar estados estáveis, um navegador (Chromium) no job `public`.
- **Piso de cobertura:** arquivo novo em `src/lib` sem teste derruba o escopo. Mitigação: toda função pura nova nasce com teste; componentes não entram no piso.
- **Regressão visual sem baseline automatizada** (não há testes de captura de tela). Mitigação: revisão visual do @ux e verificação manual nos dois temas; E2E de layout existentes (`mobile-layout`, `tools-functional`) seguem verdes.
- **Escopo grande para uma story.** Mitigação: cortes naturais, a decidir pelo @po: (a) Ondas 0 a 3 (tokens, `Field`, tabela, toasts, erro, confirmação), (b) Onda 4 (IRIS e funil, depende de D1), (c) Onda 5 (axe e teclado). A ordem de dependência está nas ondas.
- **Dependência nova** (`@axe-core/playwright`) amplia a cadeia de suprimentos. Mitigação: versão exata, `verify-supply-chain`, `check:audit`, apenas `devDependency`.

## Complexidade

L a XL (5 a 8 dias de agente, acima dos 3 a 4 do plano: a especificação do @ux, as 6 migrações de `Field` mais 7 formulários do lab com o risco do harness, a unificação das duas telas de IRIS com reconciliação de textos e a nova camada de axe/teclado somam trabalho que o plano tratou como itens curtos). Valor de negócio: usuários de teclado, leitor de tela e baixa visão passam a conseguir usar as ferramentas e o lab, e o funil deixa de prometer a um tutor o que só um profissional acessa. Meta do plano: Frontend 61 para 78 (estimativa, reavaliada ao fim da sprint; a parte de leitor de tela só se confirma após o AC24a).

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

_Pendente (`@po *validate-story-draft`). Ao dar GO, o @po muda o Status para `Ready` e registra aqui a nota e os ajustes._

## File List

_Vazia. Preenchida pelos executores (@ux-design-expert, @dev, @qa) conforme implementam. Registrar caminhos criados, modificados e removidos, por onda._

## Dev Agent Record

_Vazio. Cada executor registra por onda: decisões, comandos e resultados dos gates, razões de contraste medidas, contagens antes/depois, ajustes no harness, lista de exceções do axe._

## QA Results

_Vazio. Preenchido pelo @qa em `*qa-gate`: veredito, evidência por AC, revisão manual (sem CodeRabbit), limitação declarada do leitor de tela (AC24), follow-ups._

### Gate Status

_Pendente._

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-02 | 0.1 | Story criada em Draft a partir da Sprint 5 do plano de iteração. Levantamento do estado real em `a67c640`; divergências do plano registradas no Contexto; D1 (decisão pendente nº 3) registrada como "aguardando o dono", com o AC20 escrito para os dois ramos; D2 e D3 como `[AUTO-DECISION]` | @sm (River) |
