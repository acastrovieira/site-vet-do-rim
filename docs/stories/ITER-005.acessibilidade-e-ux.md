# Story ITER-005: Acessibilidade e UX (Sprint 5)

## Status

Draft

**Executor:** @ux-design-expert, com o squad **design-chief**, especifica (tokens de contraste com medição, contrato do componente `Field`, padrão de foco e erro, texto do aviso IRIS, alternativa textual dos gráficos, política de toasts) **antes** de qualquer implementação; @dev implementa; @qa adiciona o axe ao Playwright, escreve os testes de teclado e de árvore de acessibilidade, entrega o roteiro de leitor de tela e fecha com `*qa-gate`; @devops faz push e PR depois do Done (exclusivo).
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: a CLI só roda em WSL e este ambiente não tem WSL (mesmo padrão de `ITER-000` a `ITER-004`); revisão manual do @qa, registrada em QA Results.
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (com cobertura e piso da `ITER-004`), `npm run build`, `npm run check:predeploy` (que roda o grupo `public` de E2E, onde o axe entra), `npm run check:migrations` (só para provar que nada mudou no banco).
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 5, linhas 158-178), `docs/relatorios/auditoria-geral-2026-12-01.md` (nota Frontend/UX/acessibilidade 61 na seção 1; seção 3, P1: "Contraste reprovado (calculado)", "Estadiamento IRIS com inputs sem nome acessível; erros de formulário não associados aos campos nas calculadoras e formulários do lab", "Funil do LeadGate contraditório"; seção 3, P2 Frontend: "`Field` redefinido 6 vezes; jspdf com import estático; toasts de erro somem em 6 s; sem `error.tsx` no `/lab`; tema escuro inconsistente; 247 cores hex literais"; seção 5, iteração 5), `docs/STATUS.md`, e o QA Results da `ITER-003` (SEC-003 e CSP-404, `docs/stories/ITER-003.blindagem-e-isolamento.md:1221,1223` e recomendação (d) em `:1175`).

## Story

**Como** dono de uma plataforma clínica veterinária usada por profissionais e por tutores, com ferramentas públicas e uma área logada,
**quero** que os fluxos principais sejam utilizáveis por teclado e por leitor de tela, com texto legível nos dois temas, erros associados aos campos, tabelas e gráficos com alternativa textual, e um funil de entrada que não prometa o que a conta não entrega,
**para que** nenhum usuário seja excluído por contraste, nome de campo ausente ou erro mudo, e para que uma regressão de acessibilidade seja pega pelo CI (axe) em vez de ser descoberta por um usuário.

## Decisão do dono (registrada em 2026-12-02)

**Decisão #3 do plano (estadiamento IRIS, estágios 2 a 4): resultado aberto, com aviso.** Não exige conta profissional nem conta de nenhum tipo. Origem: dono (médico veterinário), 2026-12-02, informada ao @sm pelo orquestrador. Consequências nesta story: o gate de cadastro dos estágios 2 a 4 sai (AC12); o aviso passa a acompanhar o resultado (AC13).

**O que o dono não ditou:** a redação do aviso. É entregável do @ux-design-expert e **precisa ser aprovada pelo dono antes do merge** (AC13). O @sm não escreve texto clínico aqui.

**Divergência de registro:** `docs/STATUS.md:108` ainda lista esta decisão como pendente ("Resultado dos estágios IRIS 2–4 ... Bloqueia: Sprint 5"). Atualizar é tarefa da Onda 4 (AC31).

## Contexto

Fatos verificados no repositório em 2026-12-02, sobre `main` em `a67c640` (já contém as Sprints 0 a 4). Formato `arquivo:linha`; caminhos relativos a `web/` quando começam em `src/`, `tests/` ou `scripts/`. O que não foi conferido está marcado "não verificado". Nada foi executado contra produção e nenhum código foi alterado para escrever esta story.

### Item 1 do plano: tokens de contraste

- **Tokens e valores atuais** (`src/app/globals.css`): `--color-science-400: #7A9BC8` (`:62`); `--color-gold-400: #C8A97A` (`:69`), `--color-gold-500: #B8922A` (`:70`), `--color-gold-600: #8E7020` (`:71`); tema claro `--bg-main: #F5F8FF` (`:87`), `--text-muted: #7A9BC8` (`:91`); tema escuro `--bg-main: #0C1E3D` (`:640`), `--text-muted: #6F98D1` (`:644`). `.text-gradient-brand` é alias de `.text-gradient-clinical` e usa `linear-gradient(135deg, #3E71B8 0%, #1A3A6B 60%, #091530 100%)` com `-webkit-text-fill-color: transparent` (`:153-159`); a variante dourada `.text-gradient-gold` / `.dark .dark\:text-gradient-gold` está em `:160-166`.
- **Razões de contraste.** Calculei com a fórmula de luminância relativa do WCAG em Node (comando abaixo; o script não está versionado, o executor entrega o seu no AC2). Os dois números da auditoria batem (2,69:1 e 2,10:1).

| Par (texto sobre fundo) | Razão |
|---|---:|
| `--text-muted` claro `#7A9BC8` sobre `#F5F8FF` (bg-main) | 2,69:1 |
| `#7A9BC8` sobre `#FFFFFF` (card) | 2,86:1 |
| `--text-muted` escuro `#6F98D1` sobre `#0C1E3D` / `#0F2244` (card escuro) | 5,59:1 / 5,32:1 |
| dourado `#C8A97A` (gold-400) sobre `#FFFFFF` / `#F5F8FF` | 2,23:1 / 2,10:1 |
| `#B8922A` (gold-500) sobre `#FFFFFF` | 2,92:1 |
| `#8E7020` (gold-600) sobre `#FFFFFF` / `#F5F8FF` | 4,68:1 / **4,40:1** |
| `.text-gradient-brand`, ponto inicial `#3E71B8` sobre `#0C1E3D` | 3,36:1 |
| `.text-gradient-brand`, ponto médio `#1A3A6B` sobre `#0C1E3D` | 1,47:1 |
| `.text-gradient-brand`, ponto final `#091530` sobre `#0C1E3D` / `#0A1628` | 1,09:1 / 1,00:1 |

  Comando: `node` com `lin(c)=c<=.03928?c/12.92:((c+.055)/1.055)**2.4`, `L=.2126*R+.7152*G+.0722*B` e `ratio=(Lmax+.05)/(Lmin+.05)`, aplicado aos pares acima. Leitura: o dourado mais escuro (`gold-600`) passa sobre branco, mas **não** sobre o `#F5F8FF` do fundo da página (4,40:1, abaixo de 4,5:1 para texto normal). Não medi os badges nem os utilitários do Tailwind (`text-slate-400`, `text-amber-*` etc.): ficam como tarefa de medição (AC2, AC6).
- **Divergência do plano e da auditoria sobre `--text-muted`:** o token é declarado em `globals.css:91` e `:644`, mas **nenhum `var(--text-muted)` o consome** em `src/` (busca em `.tsx` e `.css`: só as duas definições; `text-muted-foreground` em `components/ui/animated-hero.tsx:68` é outra coisa). O texto secundário de baixo contraste vem dos utilitários: `text-slate-400` sem prefixo `dark:` em **169 ocorrências, 47 arquivos**; `dark:text-science-400` em 89 ocorrências (`science-400` = `#7A9BC8`, `:62`). O valor de `slate-400` no Tailwind v4 do projeto não foi conferido.
- **Dourado como texto:** `text-gold-400` sem prefixo `dark:` em 21 ocorrências, 8 arquivos (`components/lab/ClinicSwitcher.tsx:42,103`, `components/lab/LabShell.tsx:177,197,205,214`, `components/marketing/Footer.tsx:78,82`, `FerramentasShowcase.tsx:124`, `TestimonialsCarousel.tsx:40`, `Header.tsx:97,101`, `ProductDemo.tsx:35,89,214,303,306`, `app/ferramentas/page.tsx:124,155,191,228`). **Em quais há fundo claro não foi verificado** (exige renderização; o Header, o Footer e o `LabShell` têm fundo navy). O @ux-design-expert mapeia pelo axe e por captura nos dois temas.
- **`.text-gradient-brand` sem variante escura:** 9 usos em 9 arquivos; 2 têm `dark:text-gradient-gold` (`app/blog/page.tsx:47`, `app/ferramentas/page.tsx:128`) e **7 não têm**: `app/not-found.tsx:35` (com `aria-hidden`), `reposicao-eletrolitica/page.tsx:29`, `estadiamento-iris/page.tsx:43`, `fluidoterapia/page.tsx:30`, `calculadora-tfg/page.tsx:51`, `injuria-renal-aguda/page.tsx:71`, `planilha-laboratorial/page.tsx:58` ("Laboratorial", o título citado na auditoria). O axe não consegue medir texto com `background-clip: text` e preenchimento transparente (provável; confirmar na Onda 4), então esse caso exige a medição própria do AC2.
- **Badges:** `.badge-clinical` (`globals.css:376-388`) tem **0 usos** em `.tsx` (código morto, Sprint 6). Os badges reais são utilitários: estágio em `TFGCalculator.tsx:10-35` (`bg-*-500` com texto branco em `:127`), pastilhas pastel em `IRISStagingModel.tsx:43,60,77,94,110-119`, pastilha dourada em `app/ferramentas/page.tsx:124,155` e `FerramentasShowcase.tsx:124`, avatar e item ativo dourados em `LabShell.tsx:197,214`. Razão **não medida**.
- Não existe regra global `:focus-visible` em `globals.css` (busca sem ocorrência); o foco é definido por componente (`focus:ring-2`, `focus:outline-none`).

### Item 2: `Field` único e erros associados

- **Seis definições locais** (a auditoria confere): `TFGCalculator.tsx:37` (`InputField`), `DietaRenalCalculator.tsx:34` (`InputField`), `FluidoterapiaCalculator.tsx:32` (`Field`), `IRACalculator.tsx:173` (`Field`), `ReposicaoEletroliticaCalculator.tsx:31` (`Field`), `ControlePesoTool.tsx:162` (`InputField`). Todas ligam `<label htmlFor>` ao `id`, mostram o hint em `<p>` sem `id` e **não** referenciam hint nem erro por `aria-describedby`. Não existe componente `Field` compartilhado em `src/components/ui/` (`Toast`, `ThemeToggle`, `CookieBanner`, `VetDoRimLogo`, `PremiumBackground`, `button`, `animated-hero`).
- **Quem já tem `aria-invalid`/`aria-describedby` por campo:** só `ControlePesoTool.tsx:336-337,356-357` (padrão local com `id` de erro: `nomePaciente-erro`, `data-erro`) e `lab-free/FreePatientForm.tsx:134-135,190-191,205-206` (aponta todos os campos para um único `free-patient-errors`, e usa `ref` com foco, `petNameRef`). `lab-free/FreeExamForm.tsx:139` tem `aria-describedby` do erro geral e `.focus()` (1 ocorrência). `components/lab/ReviewFields.tsx:91` tem `aria-invalid` para unidade ausente.
- **Formulários do `/lab` e erros hoje** (contagem por arquivo: `<label`, `htmlFor`, `role="alert"`, `aria-invalid`, `aria-describedby`): `components/lab/ManualExamForm.tsx` (418 linhas; 4 labels com `htmlFor`; 1 `role="alert"` geral em `:250-255`; nenhum por campo; erros de data e de montagem do lançamento vão para um único `errorMessage`, `:127,156,167`), `app/lab/pacientes/novo/PacienteForm.tsx` (8/8/1/0/0), `app/lab/tutores/novo/TutorForm.tsx` (8/8/1/0/0), `app/lab/perfil/ProfileForm.tsx` (8/8/1/0/0, com `aria-live` 1), `components/lab/ReviewFields.tsx` (7 `<label>`, só 1 com `htmlFor`; os outros 6, em `:64,102,122,165,175,185`, envolvem o input como filho, o que associa por aninhamento), `app/lab/tutores/[id]/TutorPetActions.tsx` (campos dos diálogos de óbito e exclusão, `:284-352,447-463`, com `htmlFor` e `role="alert"`). Os dois formulários de busca (`app/lab/pacientes/page.tsx:108`, `app/lab/tutores/page.tsx:102`) são `GET` com `role="search"`.
- **Calculadoras públicas ativas** (renderizadas por página): `TFGCalculator` (`calculadora-tfg`), `IRISStagingModel` (`estadiamento-iris`), `IRACalculator` (`injuria-renal-aguda`, atrás do `VetOnlyGate`), `ControlePesoTool` (`controle-de-peso`). `TFGCalculator` mostra erro de campo em `<p>` solto (`:315,335`), sem `aria-invalid` nem `aria-describedby`, e sem foco no primeiro erro (`validate`, `:239-263`).
- **Calculadoras contidas** (`DietaRenalCalculator`, `FluidoterapiaCalculator`, `ReposicaoEletroliticaCalculator`): nenhuma página as importa (busca em `src/`: só as próprias definições e o guardrail `tests/unit/guardrails/referencias-clinicas.test.ts:41-49,127-129`); as três páginas renderizam `ClinicalReviewNotice` e `noindex`. Ou seja, **o `Field` nelas não é visível ao usuário nem testável por E2E**. E há um acoplamento: o harness de caracterização da `ITER-004` carrega **`FluidoterapiaCalculator.tsx` e `ReposicaoEletroliticaCalculator.tsx`** (`tests/unit/caracterizacao-fluidoterapia.test.ts:24-27`, `caracterizacao-eletrolitos.test.ts:25-27`), transpilados em memória com `react` trocado por um stub que **exporta só `useState`** (`tests/unit/support/characterization/stubs/react.mjs`) e `@/` resolvido para `src/` (`tsx-harness-hooks.mjs`). Um `Field` compartilhado que importe `useId`, `cloneElement` etc. de `react` **quebra o carregamento** desses dois testes (import nomeado inexistente no stub). `caracterizacao-dieta.test.ts` não carrega o componente (só a lib).
- **Lint de acessibilidade hoje:** `eslint.config.mjs` herda `eslint-config-next`; conferi por `eslint --print-config` que só 6 regras `jsx-a11y` estão ativas, todas como aviso (severidade 1): `alt-text`, `aria-props`, `aria-proptypes`, `aria-unsupported-elements`, `role-has-required-aria-props`, `role-supports-aria-props`. Não há `label-has-associated-control`.

### Item 3: estadiamento IRIS (as duas telas)

- **As duas telas de IRIS** são páginas públicas diferentes:
  - `/ferramentas/calculadora-tfg` (`src/app/ferramentas/calculadora-tfg/page.tsx:59`) renderiza `TFGCalculator` (446 linhas): formulário com botão "Classificar faixa de estadiamento IRIS", `calcularTFG` (`lib/tfg-calculator.ts:139`), `ResultCard` com recomendações e o gate dos estágios 2 a 4.
  - `/ferramentas/estadiamento-iris` (`src/app/ferramentas/estadiamento-iris/page.tsx:51`) renderiza `IRISStagingModel` (425 linhas): cálculo ao vivo (`useMemo`, `:130-151`), alternância Tutor/Veterinário, cartões dos 4 estágios, sem gate. Mostra o mesmo conteúdo clínico (e mais) sem exigir conta: **é a divergência que a auditoria aponta**.
  - Ambas declaram `canonical: '/ferramentas/estadiamento-iris'` (`calculadora-tfg/page.tsx:15`, `estadiamento-iris/page.tsx:12`) e estão no sitemap (`src/app/sitemap.ts:10,12`).
- **Textos clínicos duplicados e diferentes:** `IRISStagingModel` guarda os textos por estágio no próprio componente (`STAGE_META`, `:38-107`: "Não Azotêmico", "Azotemia Leve" etc., faixas de creatinina e SDMA como texto, recomendações para tutor e para veterinário, sinais clínicos), além de `PROT_META` e `BP_META` (`:109-120`). `lib/tfg-calculator.ts` tem outro conjunto (`STAGE_META` em `:55-80`: "Estágio 1 — DRC Precoce" etc.; `getRecommendations`, `:118-134`). As faixas numéricas conferem por leitura (creatinina 1,4/2,8/5,0 cão e 1,6/2,8/5,0 gato; SDMA 18/35/54 cão e 18/25/38 gato; `lib/tfg-calculator.ts:39-52,89-99` × `IRISStagingModel.tsx:48,65,82,99,49,66,83,100`), **mas os textos descritivos divergem**. Qual redação sobrevive na tela única é escolha entre textos já existentes, não invenção, e passa pela aprovação do dono (AC13). Não validei clinicamente nenhum valor.
- **Como o gate funciona hoje** (`TFGCalculator.tsx`): `calcularTFG` devolve `requiresAuth: finalStage >= 2` (`lib/tfg-calculator.ts:35,171`, comentário "STORY-302"); o componente decide `isUnlocked` por `localStorage.getItem('vetdorim_leads_unlocked') === 'true'` (`:215`, e de novo em `:272`) ou por `createClient().auth.getSession()` (`:223-231`); para estágio >= 2 sem desbloqueio mostra o nome do estágio e `LeadGateOverlay` (`:58-101,419-440`: "Ver estadiamento completo", links `/auth/cadastro` e `/auth/login`). O evento PostHog `iris_staging_used` envia `requires_auth` (`:287-293`).
- **A flag morta:** `vetdorim_leads_unlocked` é **lida** em `TFGCalculator.tsx:215,272` e **nunca gravada** (busca de `setItem` em `src/`: só `NonceDocumentGate.tsx:33`, `peso-controller.ts:95`, `analytics-consent.ts:37`, `lab-free/storage.ts:451`). Origem: commit `05d2130`. Nenhum teste a cita.
- **Testes que dependem do gate:** `tests/e2e/tools-functional.spec.ts:67-80` ("IRIS range tool returns a result and signup gate for advanced stages", espera o heading `Ver estadiamento completo`); `tests/unit/clinical-homologation-gates.test.ts:60-90` afirma `requiresAuth` falso no estágio 1 (`:70`) e verdadeiro no estágio 3 (`:83`).
- **Acessibilidade das duas telas:**
  - `IRISStagingModel`: os quatro `<label>` (`:208`) **não têm `htmlFor` e não envolvem o input** (o input fica em `<div className="relative">` irmão, `:212-221`): inputs sem nome acessível (confirma a auditoria). Os botões de espécie (`:164-176`) e de linguagem (`:184-194`) não têm `aria-pressed`, nem `type="button"`; o texto traz emoji (`🐕 Cão`). Não existe `aria-live` no arquivo (busca sem ocorrência). O estágio atual é marcado por opacidade, anel e cor (`:337-345`).
  - `TFGCalculator`: o `aria-live="polite"` fica dentro de `{result && (...)}` (`:413-414`), ou seja, **só é montado depois do resultado** (a região viva precisa existir antes). O botão mostra "Calculando…" depois de uma espera artificial de 600 ms (`:279-284`).
- **Avisos já existentes para IRIS** (base para o aviso do AC13): `calculadora-tfg/page.tsx:61-66` (rodapé: "Ferramenta educativa baseada nas faixas IRIS 2026. O estadiamento só se aplica após diagnóstico de DRC em paciente estável e hidratado ... Não substitui avaliação clínica presencial nem o julgamento do médico-veterinário"), `estadiamento-iris/page.tsx:45-48` (introdução: "O resultado precisa ser confirmado pelo médico-veterinário") e `:53-56` (rodapé equivalente), `lib/tfg-calculator.ts:122-132` (recomendações que abrem com "Confirmar DRC em paciente estável ..."). Estão no rodapé da página, em `text-xs` e `slate-400`, longe do resultado.
- **`ClinicalReviewNotice` não serve para o aviso do IRIS.** `components/ferramentas/ClinicalReviewNotice.tsx` diz "Ferramenta temporariamente indisponível ... foi retirada preventivamente" e é usado só nas três páginas contidas (`reposicao-eletrolitica/page.tsx:36`, `dieta-renal/page.tsx:49`, `fluidoterapia/page.tsx:38`); reutilizá-lo no IRIS afirmaria que a ferramenta foi retirada. Os textos existentes acima servem como ponto de partida, sujeitos à aprovação do dono.

### Item 4: tabela evolutiva e gráficos

- **Tabela do `/lab`** (`components/lab/LabEvolutionTable.tsx`, 353 linhas): tem `<caption className="sr-only">` (`:122`) e botão de categoria com `aria-expanded` (`:237`), mas **nenhum `scope`** (os `<th>` de `:128-161` e o nome do parâmetro, que é `<td>` em `:292-296`, não declaram cabeçalho de linha ou de coluna), e o contêiner `overflow-x-auto` (`:120`) **não é focável nem rotulado**. Texto de unidade em `text-slate-400` (`:299`).
- **Tabela do `lab-free`** (`components/ferramentas/lab-free/FreeEvolutionTable.tsx`): **já resolvida**, ao contrário do que o plano sugere para as duas: `scope="col"` (`:189,192,196`), `scope="rowgroup"` (`:290`), `scope="row"` (`:305`), contêiner com `tabIndex={0}`, `aria-label="Planilha evolutiva; deslize horizontalmente ..."` e anel de foco (`:181-183`), `<caption>` (`:186`). Serve de modelo para o `/lab` e entra só como guarda de regressão.
- **Gráficos:** o único consumidor de `recharts` (`web/package.json:63`) é `components/ferramentas/lab-free/FreeChartsView.tsx` (`LineChart` em `:153` e `:188`, `ResponsiveContainer` em `:152` e `:187`), carregado por `dynamic` em `FreeDashboard.tsx:9` e exibido na aba `charts` (`:222`). O arquivo **não tem `aria-*`, `role`, `sr-only`, `<figure>` nem tabela** (busca sem ocorrência): sem alternativa textual. **Divergência do plano ("gráficos do lab"):** a área logada `/lab` **não tem gráfico** (busca por `recharts`, `Chart` em `components/lab` e `app/lab`: nenhuma); o gráfico está na planilha pública. Em `ControlePesoTool.tsx:62` há um SVG de tendência com `aria-hidden`, mas os valores existem em texto na lista de registros (`:552-580`, peso em kg), então é decorativo (conferido por leitura).

### Item 5: toasts, `error.tsx`, atrasos e `window.confirm`

- **Toasts** (`components/ui/Toast.tsx`, 212 linhas, componente próprio com `framer-motion`, sem biblioteca de terceiros): todos os tipos somem em **6000 ms** (`:191`, e a barra de progresso `duration: 6` em `:161`); o botão de fechar existe (`:147`); `role` é `alert` para erro e aviso e `status` para os demais (`:97`); a lista é cortada em 5 (`[...prev.slice(-4), novo]`, `:189`), o que **despeja o toast mais antigo, inclusive um erro que se queira persistente**. Não há pausa ao passar o mouse ou receber foco. O `ToastProvider` é montado só em `components/lab/LabShell.tsx:152`; os consumidores são 3 arquivos, 12 chamadas: `app/lab/tutores/[id]/TutorPetActions.tsx:138,147,188,197`, `app/lab/tutores/novo/TutorForm.tsx:46,55,88,97`, `app/lab/pacientes/novo/PacienteForm.tsx:62,71,107,116`.
- **`app/lab/error.tsx` não existe** (`app/lab/` tem `layout.tsx`, `loading.tsx`, `page.tsx`, `pacientes/`, `perfil/`, `tutores/`). Existem `app/error.tsx` (usa `reset`, não exibe stack, loga só `digest` e `name`) e `app/global-error.tsx`. **Limite do Next 16:** `error.js` embrulha `loading`, `not-found`, `page` e layouts aninhados, mas **não** o `layout.js` do mesmo segmento (`web/node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md:96`). Um `app/lab/error.tsx` portanto **não** pega o erro lançado pelo próprio `app/lab/layout.tsx` (`throwServerQueryFailure('CLINIC_CONTEXT_QUERY_FAILED')`, `:50`), que continua indo para `app/error.tsx`. A mesma doc registra a prop `retry` como estável a partir da 16.3.0 (`error.md:117-121,331`; o projeto usa `next` 16.4.5); `reset` continua existindo (`:155-157`).
- **Atrasos artificiais** (busca de `setTimeout` e `new Promise(r => setTimeout...)` em `src/`): reais são 2, ambos "simular latência" antes de calcular: `TFGCalculator.tsx:281` (600 ms; o comentário diz "Simula latência mínima para UX") e `DietaRenalCalculator.tsx:233` (500 ms; componente **contido**, não renderizado). Os demais `setTimeout` são legítimos ou de outra natureza: `VetOnlyGate.tsx:29` (timeout de 8 s da checagem de acesso, `:9`), `useAccessibleDialog.ts:49` (foco), `lab-free/FreeLabApp.tsx:116` e `ControlePesoTool.tsx:196` (adiam carga), `lib/client-mutation.ts:33` e `lib/lab-free/storage.ts:478` (abortam por tempo), decorativos (`animated-hero.tsx:20`, `ProductDemo.tsx:171`). **A avaliar pelo UX** (não são atraso artificial): `app/auth/redefinir-senha/ResetForm.tsx:60` redireciona 3 s depois do sucesso e `app/lab/perfil/ProfileForm.tsx:89,171,220` apaga a mensagem de **sucesso** depois de 3 a 4 s (as mensagens de erro não são apagadas).
- **`window.confirm`: 2 usos**, ambos na área logada: `components/lab/AiResultReview.tsx:85` (rejeitar a leitura da IA; o texto informa que a análise já consumiu 1 unidade da cota e não é devolvida) e `components/lab/LaudoUploader.tsx:324` (trocar arquivo com reserva pendente). Nenhum teste depende do `confirm`. O projeto já tem o padrão acessível: `hooks/useAccessibleDialog.ts` (foco preso, Escape, restauração de foco) usado em 5 arquivos (`FreePatientList`, `FreeEvolutionTable`, `FreeExamForm`, `FreePatientForm`, `TutorPetActions`, este com dois diálogos `aria-modal`, `:253-256,417-420`).

### Item 6: funil, política de papéis, flag morta

- **"LeadGate" são duas coisas com o mesmo nome:** (a) `lab-free/LeadGate.tsx` (46 linhas), bloco "Criar Conta Gratuita" com `ctaHref='/auth/cadastro'` (`:20`), usado 4 vezes em `FreeDashboard.tsx:226-240` (IA, nuvem, "Portal do Tutor", "Gestão de Prontuários Completa") e 1 em `FreeExamForm.tsx:186`; e o banner `FreeLabApp.tsx:250` ("para backup na nuvem, sincronização segura e leitura automática de PDFs via IA, crie sua conta gratuita"); (b) `LeadGateOverlay` dentro de `TFGCalculator.tsx:58` (o gate do IRIS, item 3).
- **Onde a política de papéis está definida:** `src/lib/route-authorization.ts:4-11` (`ROLE_RULES`: `/admin` só `admin`; `/lab` `admin` e `vet`; `/portal` só `tutor`), `roleHome` (`:83-87`) e `parseAppRole` (`:89-91`). `app/lab/layout.tsx:40-43` aplica `role !== 'vet' && role !== 'admin'` e redireciona. **O cadastro público só cria tutor:** `components/auth/CadastroForm.tsx:20,43-45,160` e `app/auth/cadastro/page.tsx:33-36` ("Auto cadastro disponível para tutores. O acesso profissional permanece indisponível ..."). **Contradição do funil:** os CTAs do `lab-free` e do IRIS prometem IA, nuvem, "Portal do Tutor" e prontuário a quem "cria conta gratuita", mas essa conta é de tutor, que `/lab` redireciona para `/portal`.
- **`VetOnlyGate`** (`components/ferramentas/VetOnlyGate.tsx`, 174 linhas): usado só em `injuria-renal-aguda/page.tsx:115`. Decide por `profiles.role === 'vet' || 'admin'` no cliente (`:45-53`) e no servidor (`injuria-renal-aguda/page.tsx:28-47`, com `parseAppRole`), repetindo a regra em dois lugares. O texto do bloqueio já diz que o auto cadastro profissional está indisponível (`VetOnlyGate.tsx:136-137`), mas o botão primário leva a `/auth/cadastro` ("Ver situação do acesso profissional", `:153-157`). **Relação com o IRIS:** hoje não há; com a decisão #3 o IRIS deixa de ter gate e o `VetOnlyGate` fica só na IRA. **Ressalva de arquitetura:** a invariante 2 proíbe autorizar por `profiles.role`; aqui o gate é de exibição de uma calculadora sem dado clínico (o `IRACalculator` é importado de qualquer forma no bundle da página), então não é fronteira de segurança. Mudar para membership é decisão de produto e de arquitetura, fora desta story (D15).
- **`injuria-renal-aguda` é a única página pública que depende da sessão:** `export const dynamic = 'force-dynamic'` (`:11`) e `cookies()` (`:29`); a `ITER-003` já registrou (QA Results, "Observação" da classe B) que ela sai `private, no-store` e é a única exceção. O inventário `tests/unit/iter003-csp-hybrid.test.ts:186-208` proíbe `headers()` e `NonceDocumentTheme` na classe B, mas **não** proíbe `cookies()`. Esta story não adiciona mais nenhuma.
- **SEC-003 (achado em aberto da `ITER-003`):** os links de páginas públicas (classe B, estática, CSP sem nonce) para a área logada e `/auth` (classe A, CSP com nonce) usam `next/link` e dependem do `NonceDocumentGate` (`components/providers/NonceDocumentGate.tsx:27-58`: recarrega o documento uma vez quando o nonce não está presente). O @qa observou prefetch de `/lab?_rsc=…` e `/auth/login?_rsc=…` a partir de `/` e recomendou, em (d), navegação dura (`<a href>` ou `prefetch={false}` mais `<a>`) no Header, nos CTAs das ferramentas e no `VetOnlyGate`, mantendo o portão como rede de proteção (`ITER-003...md:1175`; SEC-003 em `:1223`, severidade baixa). Pontos de `<Link>` que apontam para a classe A em componentes públicos (conferidos por busca): `components/marketing/Header.tsx:12` (`/lab` em `navLinks`, renderizado por `Link` em `:112-116` e `:174-178`) e `:132,186` (`/auth/login`), `components/marketing/Footer.tsx:32` (`/lab`, `Link` em `:171-173`), `app/page.tsx:664` (`/lab`) e `:903` (`/auth/login`), `app/not-found.tsx:74` (`/auth/login`), `components/ferramentas/VetOnlyGate.tsx:108,144,153,160`, `IRACalculator.tsx:417` (`/lab`), `TFGCalculator.tsx:84,91,190` (`/auth/cadastro`, `/auth/login`, `/lab`) e, nas contidas, `FluidoterapiaCalculator.tsx:230` e `ReposicaoEletroliticaCalculator.tsx:473` (`/lab`). Já usam `<a href>`: `DietaRenalCalculator.tsx:456`, `lab-free/LeadGate.tsx:35`, `FreeLabApp.tsx:250`.
- **CSP-404 (opcional):** caminho inexistente sob prefixo da classe A recebe a CSP com nonce e o 404 global pré-renderizado, sem nonce, e a página fica sem hidratação (4 violações `script-src-elem`; `ITER-003...md:1221`). O 404 global é estático por desenho (`app/not-found.tsx:19`, `StaticDocumentTheme`).

### Item 7: axe e a base de testes da `ITER-004`

- **`@axe-core/playwright` não está instalado** (`web/package.json:devDependencies`: `@playwright/test ^1.61.1` e nada de axe). `axe-core` 4.11.4 existe no lockfile só como dependência transitiva de desenvolvimento de `eslint-plugin-jsx-a11y` (`package-lock.json:3572-3581`, `dev: true`), instalado em `node_modules/axe-core`; não há `node_modules/@axe-core`. Playwright instalado: 1.61.1; `locator.ariaSnapshot()` e `toMatchAriaSnapshot` existem nos tipos; `page.accessibility` **não** existe mais nos tipos (busca sem ocorrência), então a "árvore de acessibilidade" se obtém por `ariaSnapshot`.
- **Como os E2E são listados e rodados hoje (`ITER-004`):** fonte única `tests/e2e-groups.json` (grupos `public` com 11 specs, `cross-browser`, `public-manual`, `authenticated-local`, `authenticated-remote`); `tests/unit/e2e-groups.test.ts` falha se existir `*.spec.ts` sem grupo; `scripts/run-e2e-group.mjs` roda um grupo; `scripts/predeploy-check.mjs:122-137` roda o grupo `public` contra o build de produção com `--workers=1`; no CI o job "E2E Public" (`.github/workflows/ci.yml:300-349`) usa o mesmo grupo e publica a contagem de executados e pulados. Um spec novo de axe **precisa entrar no grupo `public`** para rodar no CI e no `check:predeploy`; os fluxos autenticados só rodam no grupo `authenticated-local`, dormente até `vars.E2E_AUTH_LOCAL_ENABLED` (`ci.yml:428-447`). `accessibility-navigation.spec.ts` (já no grupo `public`) cobre skip link, `prefers-reduced-motion`, `aria-labelledby` e o menu móvel; não há axe.
- **`npm test` (Sprint 4):** `web/package.json:18` é `node scripts/run-unit-tests.mjs` (descoberta por glob em `tests/unit/`, ignora `support/`), com cobertura e piso em `tests/coverage-floor.json`: `src/lib/**` 90/90/92 e `src/app/api/**` 91/78/93 (linhas/branches/funções), mais piso por arquivo para os três motores clínicos (95/90/100). Código novo em `src/lib/` conta para o piso e precisa de teste; `src/components/**` não entra no piso. Testes textuais ficam em `tests/unit/guardrails/`.
- **Motores clínicos:** os três contidos foram extraídos (`src/lib/fluidoterapia-calculator.ts`, `src/lib/reposicao-eletrolitica-calculator.ts`; dieta já era pura) com fixtures de caracterização em `tests/unit/support/characterization/` (`git diff` vazio desde a extração, QA Results da `ITER-004`). Esta story não toca essas fixtures nem os valores esperados (AC11, AC30).
- **Lint:** `npm run lint` cobre `src/ scripts/ tests/` (`package.json:14`); a regra contra `as unknown as` está em `eslint.config.mjs`.

### Interação com a `ITER-003` (CSP híbrida)

- Páginas públicas (classe B) são **estáticas, sem nonce, com CSP estática** (`'unsafe-inline'` em script por decisão do dono); a área logada e `/auth/**` (classe A) são dinâmicas, com nonce e sem `'unsafe-inline'` em script. O teste `tests/unit/iter003-csp-hybrid.test.ts` classifica caminhos (`:40-73`, inclui `/ferramentas/calculadora-tfg` como estática em `:53`) e faz o inventário de páginas e layouts (`:186-208`). `src/app/ferramentas/layout.tsx:9` envolve as ferramentas em `StaticDocumentTheme`; `src/components/providers/DocumentTheme.tsx` só lê `headers()` na classe A.
- Consequência para esta story: componente novo em página pública não pode introduzir script inline nem ler `headers()` ou `cookies()`; um redirecionamento ou remoção de rota pública precisa manter `iter003-csp-hybrid.test.ts` verde; o axe e qualquer ferramenta de teste não podem exigir afrouxar a CSP nem `bypassCSP` (a `ITER-003` corrigiu um E2E que dependia disso, TEST-001).

### Estado de produção

- **Informado pelo solicitante desta story (2026-12-02):** a produção roda hoje o app novo (com código das `ITER-002` e `ITER-003`) sobre um banco **sem** as migrations dessas iterações, pendência do dono. `docs/STATUS.md:31` ainda registra isso como "Não verificado". **O merge desta story no `main` publica em produção automaticamente.** A story não depende da aplicação das migrations para o Done, e não contém nenhuma mudança de banco.

### Contagem de arquivos afetados por item (previsão por busca; o File List real vem dos executores)

| Item do plano | Arquivos de código | Observação |
|---|---:|---|
| 1. Tokens | 1 (`globals.css`) + 7 páginas com `text-gradient-brand` sem variante escura + até 8 com `text-gold-400` + ~5 com badges; **se** a varredura de `text-slate-400` entrar (D1): até 47 | mínimo ~13, máximo ~60 |
| 2. `Field` | 1 novo + 7 existentes (IRA, ControlePeso, ManualExamForm, PacienteForm, TutorForm, ProfileForm, ReviewFields) + TutorPetActions; IRIS em `Field` conta no item 3 | opcionais por D3/D13: +3 contidas, +2 `lab-free`, +5 de autenticação |
| 3. IRIS | `IRISStagingModel` (vira a tela única), `TFGCalculator` (removido), 2 páginas, `tools-functional.spec.ts`, 1 componente de aviso novo | `lib/tfg-calculator.ts` fica intacto (D4) |
| 4. Tabela e gráficos | `LabEvolutionTable`, `FreeChartsView` (+ guarda em `FreeEvolutionTable`) | 2 de código |
| 5. Toasts, erro, atrasos, `confirm` | `Toast.tsx`, `app/lab/error.tsx` (novo), `AiResultReview`, `LaudoUploader`, 1 diálogo de confirmação novo | 3 consumidores do toast não mudam se a API for compatível |
| 6. Funil | `Header`, `Footer`, `app/page.tsx`, `not-found.tsx`, `VetOnlyGate`, `IRACalculator`, `injuria-renal-aguda/page.tsx`, `route-authorization.ts`, `FreeDashboard`, `FreeExamForm`, `FreeLabApp`, `lab-free/LeadGate`, `FerramentasShowcase`, `sitemap.ts`, `next.config.ts` | ~15 |
| 7. axe | `package.json` + lockfile, `tests/e2e-groups.json`, 2 a 3 specs novos | 0 em `src/` |

## Restrições explícitas

- **Sem lógica clínica nova.** Nenhum valor, faixa, fórmula, limite, arredondamento ou texto de resultado clínico é alterado. `src/lib/tfg-calculator.ts` fica **intacto** na saída de estágio, subestágio e recomendações (D4); `tests/unit/aki-delta-golden.test.ts`, `clinical-homologation-gates.test.ts` (estágios e faixas), `tests/unit/caracterizacao-*.test.ts` e `tests/unit/support/characterization/` continuam verdes **sem alterar valor esperado**. O texto clínico exibido na tela única de IRIS é escolhido entre textos que já existem no produto (Contexto, item 3); nada novo é escrito pelo @dev ou pelo @sm.
- **Invariante 5 (calculadoras contidas):** Dieta, Fluidoterapia e Reposição Eletrolítica continuam com `ClinicalReviewNotice`, `noindex` e fora do sitemap; **não são reativadas** e nenhuma página passa a importá-las. Se algum `Field`/`confirm`/atraso for tocado nelas (D3), o guardrail `referencias-clinicas.test.ts` e o harness de caracterização continuam verdes.
- **Páginas públicas continuam estáticas.** Nenhum componente novo em página pública lê `headers()` ou `cookies()` nem injeta script inline; `iter003-csp-hybrid.test.ts` verde; a tabela de rotas do `next build` não pode ganhar nenhuma rota pública dinâmica além das que já são (`injuria-renal-aguda`; e as de `/auth`, classe A).
- **Sem mudança de banco.** Nenhuma migration; `supabase/` sem diff. Se algum item exigir migration, o executor sinaliza e para, e o @po revê (nenhum previsto).
- **Sem PII** em logs, eventos, relatórios do axe, capturas, fixtures e roteiros. Fixtures: dados sintéticos (e-mails de domínio reservado, nomes de pet fictícios). O evento `iris_staging_used` não passa a enviar nada novo.
- **Sem nova dependência pesada sem justificativa.** O axe é a única dependência prevista (D8), de desenvolvimento, versão exata fixada, aprovada por `node scripts/verify-supply-chain.mjs` e `npm run check:audit`. Nenhuma biblioteca de UI, de toasts ou de diálogos nova.
- **Nada em produção sem runbook e confirmação do dono.** O deploy é automático no merge do `main`; por isso o merge só acontece depois do QA gate **e** da aprovação do texto do aviso pelo dono (AC13). Esta story não faz commit nem push (exclusivos do @devops, depois do Done).
- **Segurança herdada:** service role só no servidor depois de autorizar; rotas de cron com `CRON_SECRET`; tenancy por `clinic_id` e membership; nada disso é tocado aqui.
- **A pasta `web/` usa Next.js 16** (`web/AGENTS.md`). Antes de mexer em `error.tsx`, `redirects`, `Link`/`prefetch` e metadados, o @dev lê o guia correspondente em `web/node_modules/next/dist/docs/`.
- **WCAG:** alvo **2.1 AA** nos fluxos principais (lista no AC26). Fora: AAA e os critérios novos da 2.2.

## Dependências

- **Sprint 4 (`ITER-004`) no `main`**, que fornece o `npm test` por glob com piso, a lista única de E2E, o harness de caracterização e o job "E2E Public". Esta story reaproveita, não refaz.
- **Sprint 3 (`ITER-003`)** no `main`: CSP híbrida, `NonceDocumentGate`, `StaticDocumentTheme`. Origem de SEC-003 e CSP-404.
- **Decisão do dono #3 tomada** (registrada acima). **Aprovação do texto do aviso pelo dono** bloqueia o merge (AC13), não o início do trabalho.
- **Independente das migrations pendentes** das `ITER-002` e `ITER-003` (nenhuma mudança de banco). O estado de produção em Riscos não condiciona o Done.
- **Plano:** "Depende de: —" (`plano-iteracao-2026-12.md:24`); o item "alternativa textual para os gráficos" depende só do `FreeChartsView`.
- **Squad design-chief:** existe em `.claude/agents/design-chief.md` (e `.agent/workflows/design-chief.md`); o conteúdo do squad não foi lido para esta story.

## Critérios de aceitação

Cada critério indica o item do plano (Sprint 5, itens 1 a 7), a decisão do dono ou o achado que o origina. Os marcados **[Dono]** dependem de um ato humano; os que bloqueiam o merge estão indicados.

### Especificação (comando da sprint: "@ux-design-expert com o squad design-chief especifica")

1. **Especificação UX antes da implementação.** Dado o código em `a67c640`, quando o @ux-design-expert (com o design-chief) conclui a Onda 0, então existe `docs/ux/ITER-005-especificacao-acessibilidade-e-ux.md` (nome sugerido) com, no mínimo: (a) a tabela de contraste **antes e depois**, par a par, nos dois temas, com o comando de medição (AC2) e as decisões de D1; (b) o contrato do `Field` (props, associação de label, hint e erro, indicação de obrigatório em texto, `aria-invalid`, `aria-describedby`, foco no primeiro erro; D2); (c) o padrão de foco visível e de erro (resumo e campo); (d) a **proposta** de texto do aviso IRIS com a **origem de cada frase** (arquivo:linha de um texto já existente, ou "novo" marcado para o dono), e a escolha, entre os textos existentes, da redação por estágio da tela única (D4); (e) a alternativa textual dos gráficos (D14); (f) a política de toasts e o padrão do diálogo de confirmação (D6, D7); (g) a lista de páginas e estados do axe (AC26); (h) o texto dos CTAs do funil por papel (D10). Nenhuma implementação começa antes de a Onda 0 estar registrada. Origem: comando da sprint.

### Item 1: tokens de contraste

2. **Medição reproduzível e protegida por teste.** Existe função pura em `src/lib/` (nome a definir pelo @dev; razão de contraste WCAG entre duas cores, com tratamento de transparência sobre um fundo) e um teste de unidade em `tests/unit/` que lê os tokens de `src/app/globals.css` e **falha** se qualquer par listado na especificação (AC1a) ficar abaixo do limite (4,5:1 para texto normal; 3:1 para texto grande, a partir de 18 pt, ou 14 pt em negrito; critério de contraste mínimo, 1.4.3). Os pares incluem o gradiente do `.text-gradient-brand` **em todos os pontos de parada**. A função e o teste contam para o piso de `src/lib/**` (sem baixá-lo). Origem: plano item 1; auditoria P1 ("Contraste reprovado (calculado)").
3. **Texto secundário e `--text-muted`.** Dado o tema claro e o escuro, quando o texto secundário (dicas, legendas, unidades, rodapés de aviso) aparece sobre os fundos da especificação nas páginas da lista do AC26, então a razão medida é >= 4,5:1 (ou >= 3:1 se for texto grande). O token `--text-muted`, hoje sem consumidor (Contexto), é **usado** pelo novo valor ou **removido**, conforme D1; não fica um token morto com valor reprovado. Origem: plano item 1.
4. **Dourado como texto no tema claro.** Nenhum texto dourado fica sobre fundo claro com razão < 4,5:1 (ou < 3:1 se grande) nas páginas do AC26. Registre que `gold-600` (`#8E7020`) mede 4,68:1 sobre branco e 4,40:1 sobre `#F5F8FF` (Contexto): o valor escolhido é conferido sobre cada fundo em que aparece, não sobre um só. Origem: plano item 1.
5. **`.text-gradient-brand` no tema escuro.** Dado o tema escuro, quando um título usa `.text-gradient-brand` (as 7 páginas sem variante escura, Contexto), então todo o texto fica legível: o gradiente tem variante para o escuro ou o título usa a variante dourada já existente (`dark:text-gradient-gold`), com razão >= 3:1 em cada ponto de parada do gradiente (título grande). O título "Laboratorial" da planilha é verificado nominalmente. Origem: plano item 1; auditoria P1.
6. **Badges.** Os badges de estágio e de status das páginas do AC26 (lista final na especificação; no mínimo os de `IRISStagingModel` e os dourados de `app/ferramentas/page.tsx` e `FerramentasShowcase.tsx`) passam em AA nos dois temas. O estágio nunca é indicado só por cor (texto "Estágio N" ou equivalente presente). `.badge-clinical` (0 usos) não é "consertado": fica para a Sprint 6. Origem: plano item 1.

### Item 2: componente `Field`

7. **`Field` único.** Existe um componente `Field` compartilhado (local sugerido: `src/components/ui/Field.tsx`) que implementa o contrato do AC1b; as definições locais `TFGCalculator.InputField`, `IRACalculator.Field` e `ControlePesoTool.InputField` deixam de existir (as outras três, nas calculadoras contidas, seguem D3). Dado um campo com hint e erro, quando renderizado, então o `<label>` está associado ao controle, o hint e o erro têm `id` e estão em `aria-describedby`, o erro põe `aria-invalid="true"` no controle, e obrigatório é indicado por texto (não só por asterisco colorido). O componente funciona com `input`, `select` e `textarea`. Origem: plano item 2; auditoria P2 ("`Field` redefinido 6 vezes").
8. **Aplicação às calculadoras e aos formulários do lab.** O `Field` é usado em: `IRACalculator`, `ControlePesoTool`, a tela única de IRIS (AC21), `ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`, `ReviewFields` e os campos dos diálogos de `TutorPetActions`. Dado um campo inválido depois do envio, então ele tem `aria-invalid="true"` e `aria-describedby` apontando para o elemento que contém a mensagem. **As regras de validação e os textos das mensagens de erro não mudam**; só a associação e a apresentação. Origem: plano item 2; auditoria P1 ("erros de formulário não associados aos campos").
9. **Foco no primeiro erro.** Dado um envio com um ou mais campos inválidos, então o foco vai ao primeiro campo inválido na ordem do DOM e há um resumo de erros anunciado por leitor de tela (região `role="alert"` ou equivalente da especificação) quando houver mais de um erro; um erro geral de formulário (como o de `ManualExamForm`, `:250-255`) continua anunciado. Origem: plano item 2 ("foco no primeiro erro").
10. **Guarda contra regressão do `Field`.** Um guardrail (`tests/unit/guardrails/`) falha se aparecer nova definição local de `Field`/`InputField` em `src/components/` ou `src/app/` fora do componente compartilhado, e o ESLint passa a tratar como **erro** (não aviso) as regras `jsx-a11y` escolhidas na especificação, ao menos `label-has-associated-control`, nos arquivos migrados (escopo por `files` em `eslint.config.mjs`, sem quebrar o lint do resto). Origem: plano item 2; lacuna do lint (Contexto).
11. **Compatibilidade com o harness de caracterização.** Depois das mudanças, `tests/unit/caracterizacao-*.test.ts` e `tests/unit/support/characterization/` têm **`git diff` vazio** e passam. Se o `Field` compartilhado importar algo de `react` que o stub (`stubs/react.mjs`, só `useState`) não exporta, as calculadoras contidas **não** o adotam (D3) ou o stub é estendido em arquivo separado **sem alterar fixture nem valor esperado**. Origem: restrição de lógica clínica; `ITER-004`.

### Item 3: estadiamento IRIS e decisão do dono

12. **Resultado dos estágios 2 a 4 aberto, sem conta (decisão #3).** Dado um visitante anônimo, quando ele calcula um estágio 2, 3 ou 4 (por exemplo gato, creatinina 2,4, SDMA 25, UPC 0,7, pressão 165, o caso do E2E atual), então o resultado completo (estágio, subestágios e recomendações) aparece **sem login e sem cadastro**; `LeadGateOverlay`, `isUnlocked`, a leitura de `localStorage` e a chamada `createClient().auth.getSession()` do componente de IRIS deixam de existir; o evento `iris_staging_used` deixa de enviar `requires_auth` (mantém `species` e `stage`). `lib/tfg-calculator.ts` continua devolvendo os mesmos estágios e textos para as mesmas entradas (D4). O E2E `tools-functional.spec.ts:67-80` é reescrito para o novo contrato (resultado completo e aviso visíveis; sem heading "Ver estadiamento completo"). Origem: decisão #3 do dono; plano item 6.
13. **Aviso clínico junto do resultado, com texto aprovado pelo dono.** Dado um resultado de IRIS (todos os estágios; no mínimo 2 a 4), então um aviso visível, no mesmo bloco do resultado e legível (contraste do AC3), acompanha-o, e é anunciado junto com o resultado. O texto é o da especificação (AC1d), **montado a partir de textos já existentes no produto** (Contexto, item 3) ou marcado "novo" para o dono; **nenhuma redação clínica nova** entra sem aprovação. `ClinicalReviewNotice` **não** é reutilizado (afirma "ferramenta retirada"; Contexto). **[Dono, bloqueia o merge]** Registro da aprovação (data e texto final) no Change Log desta story e em `docs/STATUS.md` §4 antes do `*push` do @devops. Origem: decisão #3; instrução do dono de que o texto seja aprovado antes do merge.
14. **Acessibilidade da tela de IRIS.** Dado a tela única: (a) todo campo tem nome acessível (via `Field`); (b) os controles de espécie e de linguagem expõem estado por `aria-pressed` (ou por grupo de rádio, se a especificação preferir) e têm `type="button"` e nome que não dependa do emoji; (c) existe uma região `aria-live="polite"` **presente no DOM desde a primeira renderização** (antes de haver resultado) que recebe o resumo do resultado (estágio e subestágios) quando ele muda, sem remontar a região; (d) o estágio atual é indicado por texto ou por `aria-current`, não só por opacidade, anel e cor; (e) o cálculo ao vivo não anuncia a cada tecla (D4: anúncio ao sair do campo ou por botão, conforme a especificação). Origem: plano item 3; auditoria P1 ("inputs sem nome acessível").

### Item 4: tabela evolutiva e gráficos

15. **Tabela evolutiva do `/lab`.** `LabEvolutionTable` passa a ter: `scope="col"` nos cabeçalhos de coluna, o nome do parâmetro como cabeçalho de linha (`<th scope="row">`), o contêiner de rolagem horizontal focável (`tabIndex={0}`) com `role="region"` e `aria-label` descritivo e anel de foco visível, de modo que o teclado role a tabela (setas) sem mouse; o `<caption>` e o `aria-expanded` das categorias continuam. A tabela do `lab-free` (`FreeEvolutionTable`) **não regride** (guarda no AC28). Origem: plano item 4.
16. **Alternativa textual dos gráficos.** Cada gráfico de `FreeChartsView` tem (a) nome e descrição acessíveis que dizem o parâmetro, o número de pontos e o intervalo de datas, e (b) uma alternativa em dados, acessível por teclado (tabela de data e valor do mesmo `chartData`, em região recolhível ou `sr-only`, conforme D14), incluindo as linhas de referência quando existirem. A alternativa mostra **só números e datas já exibidos**: nenhuma interpretação clínica, tendência ou texto novo. O gráfico visual deixa de ser a única forma de obter a informação. Origem: plano item 4. (O `/lab` logado não tem gráficos; o sparkline do `ControlePesoTool` já tem os valores em texto e permanece `aria-hidden`.)

### Item 5: toasts, `error.tsx`, atrasos e `confirm`

17. **Toasts de erro persistentes.** Dado um toast de tipo `error` ou `warning`, quando ele aparece, então **permanece até ser dispensado** (o botão "Fechar notificação" continua, e é alcançável por teclado); `success` e `info` têm duração definida na especificação e **pausam** ao receber mouse ou foco; um erro persistente **nunca é despejado** por novos toasts (política de `Toast.tsx:189` ajustada, D6); a barra de progresso só existe para os tipos que expiram; o toast não rouba o foco; os papéis `alert`/`status` são mantidos. A API `useToast().toast({ type, title, message })` continua compatível (os 3 consumidores e 12 chamadas não mudam). A regra de duração e despejo fica em função pura testável (em `src/lib/`, com teste). Origem: plano item 5; critério de tempo ajustável (2.2.1); auditoria P2 ("toasts de erro somem em 6 s").
18. **`app/lab/error.tsx`.** Existe `src/app/lab/error.tsx`, componente cliente com mensagem em português, ação de nova tentativa (`retry` ou `reset`, D9), link de volta ao `/lab`, foco movido para o título ou mensagem ao aparecer, e que **não renderiza `error.message`, stack nem dado de paciente** (loga só `digest` e `name`, como `app/error.tsx`). Registrado que ele **não** cobre erros lançados por `app/lab/layout.tsx` (limite do Next 16; Contexto), que seguem para `app/error.tsx`. Um teste (render com props sintéticas, ou guardrail) prova a existência, o `'use client'` e a ausência de `error.message` na saída. Origem: plano item 5; auditoria P2 ("sem `error.tsx` no `/lab`").
19. **Sem atrasos artificiais.** Nenhum fluxo de UI renderizado em produção espera tempo fixo entre a ação e o resultado: o atraso de `TFGCalculator.tsx:281` desaparece com a unificação (AC21). O de `DietaRenalCalculator.tsx:233` (componente contido, não renderizado) é removido **se** o harness de caracterização continuar verde sem alterar valor esperado (AC11); senão fica registrado como exceção no Dev Agent Record (D3). Os temporizadores legítimos listados no Contexto não são tocados; o redirecionamento de 3 s de `ResetForm.tsx:60` e o apagamento de sucesso de `ProfileForm` são avaliados pela especificação (tempo ajustável) e mantidos ou ajustados com justificativa. Origem: plano item 5.
20. **Sem `window.confirm`.** `AiResultReview.tsx:85` e `LaudoUploader.tsx:324` passam a usar um diálogo de confirmação acessível (`role="alertdialog"` ou `dialog` com `aria-modal`, título e descrição associados, foco inicial na ação segura, foco preso, Escape fecha, foco volta ao disparador), construído sobre `useAccessibleDialog`, **com o texto das mensagens preservado** (inclusive o aviso de que a análise já consumiu 1 unidade da cota). Busca por `window.confirm` e `confirm(` em `src/` volta 0 ocorrências, e um guardrail impede a volta. Origem: plano item 5.

### Item 6: funil, tela única de IRIS, flag morta, navegação

21. **Uma tela de IRIS.** Existe **um** componente de estadiamento IRIS e **uma** URL canônica; a outra URL responde com redirecionamento permanente ou equivalente decidido em D4/D11; o sitemap lista só a canônica; os links internos (`Footer.tsx:27`, `FerramentasShowcase.tsx:22,32`, `app/page.tsx:261,911`, `not-found.tsx:61`, `ferramentas/page.tsx:25`, e os dois posts do blog que citam uma das URLs) apontam para ela; os testes que citam a URL antiga (`tools-functional.spec.ts:9,68`, `public-flows.spec.ts:10,61`, `guardrails/referencias-clinicas.test.ts:71`, `iter003-csp-hybrid.test.ts:53`) são atualizados **sem enfraquecer** o que afirmam; `lib/tfg-calculator.ts` não muda (`git diff` vazio nos valores e textos clínicos). Dado `GET` na URL abandonada, então o cliente chega à canônica. Origem: plano item 6 ("unificar as duas telas de IRIS").
22. **Funil alinhado à política de papéis.** A política vive em **um lugar**: `src/lib/route-authorization.ts` (`ROLE_RULES`, `roleHome`); a regra "veterinário ou admin" deixa de ser repetida em `VetOnlyGate.tsx:53` e `injuria-renal-aguda/page.tsx:46` (helper compartilhado, D15; sem trocar `profiles.role` por membership nesta story). Dado um visitante anônimo, um tutor e um profissional, então nenhum CTA do funil leva a uma ação que a política proíbe: os blocos `lab-free/LeadGate` e o banner de `FreeLabApp.tsx:250` não prometem IA, nuvem, "Portal do Tutor" ou prontuário a quem "cria conta gratuita" se essa conta é de tutor; o botão primário de `VetOnlyGate` para anônimo não leva a um cadastro que não habilita o profissional (D10); o tutor logado é levado ao `/portal`, o profissional ao `/lab`. O texto exato dos CTAs é da especificação (AC1h), e qualquer promessa de produto ("Portal do Tutor") é confirmada pelo @po. Origem: plano item 6; auditoria P1 ("Funil do LeadGate contraditório").
23. **Flag morta removida.** Busca por `vetdorim_leads_unlocked` em `src/` volta 0 ocorrências, e um guardrail impede a volta. Origem: plano item 6.
24. **Navegação comum para a área logada (SEC-003).** Os links dos componentes públicos para `/lab`, `/portal`, `/dashboard`, `/admin` e `/auth/**` listados no Contexto (Header, Footer, `app/page.tsx`, `not-found.tsx`, `VetOnlyGate`, `IRACalculator`, e `TFGCalculator` se ainda existir) usam navegação comum (`<a href>`, ou `prefetch={false}` mais `<a>`), sem prefetch do RSC da classe A. Dado um clique em "Entrar" no Header, então o navegador faz uma requisição de **documento** nova e nenhuma requisição `_rsc` para `/auth/login` ou `/lab` parte da página pública (verificado no Playwright). O `NonceDocumentGate` permanece como rede de proteção. Um guardrail falha se um componente público passar a usar `<Link>` para um prefixo da classe A (a lista vem de `AUTHENTICATED_PREFIXES` e `NONCE_DOCUMENT_PREFIXES`). Origem: QA Results da `ITER-003`, SEC-003, recomendação (d).
25. **[Opcional, decisão do @po antes do `Ready`] CSP-404.** Se aceito (D12): dado um caminho inexistente sob prefixo da classe A (`/auth/xyz`, `/lab/xyz` com sessão), então a página 404 recebe o nonce e hidrata sem violação de CSP; o 404 público global continua estático. Se não aceito: registrado como follow-up com dono, **sem** AC. Origem: QA Results da `ITER-003`, CSP-404.

### Item 7: axe, teclado e leitor de tela

26. **axe no E2E público, com lista definida.** Existe `tests/e2e/accessibility-axe.spec.ts` (nome sugerido), **dentro do grupo `public`** de `tests/e2e-groups.json`, que roda o axe (tags WCAG 2.0 A/AA e 2.1 A/AA) e exige **0 violações** nas páginas e estados abaixo, em tema claro **e** escuro (`page.emulateMedia({ colorScheme })`, já que o tema padrão é `system`, `DocumentTheme.tsx:13`): `/`, `/ferramentas`, a tela única de IRIS vazia e **com resultado de estágio 3** (e o aviso), `/ferramentas/controle-de-peso` (vazio e com erro de campo), `/ferramentas/injuria-renal-aguda` (anônimo, bloqueado), `/ferramentas/planilha-laboratorial` (vazia e com um paciente e um exame sintéticos criados pela interface, mostrando a tabela e a aba de gráficos), as três páginas contidas (aviso), `/blog` e um post, `/legal/privacidade`, `/auth/login`, `/auth/cadastro` (vazio e com erro), `/auth/recuperar-senha`. Exceções só por regra desativada em lista versionada com **ID da regra, página e motivo**; nenhuma exceção "global". O spec não usa `bypassCSP` nem afrouxa a CSP. O resultado do axe lista regra e seletor, **nunca** conteúdo digitado. O texto com `background-clip: text` (gradiente) é coberto pelo teste do AC2, porque o axe tende a não medi-lo. Origem: plano item 7.
27. **axe na área logada (grupo autenticado, dormente).** Existe spec equivalente no grupo `authenticated-local` cobrindo, no mínimo: `/lab`, `/lab/pacientes`, `/lab/pacientes/novo`, `/lab/tutores/novo`, `/lab/perfil`, o formulário de lançamento manual, o revisor de leitura (`ReviewFields`) e a tabela evolutiva de um paciente sintético, nos dois temas. Entregue **pronto e dormente** como os demais autenticados. O @qa o **executa uma vez em stack Supabase local** se o ambiente permitir (a CLI e o Docker existem em `/usr/local/bin/supabase` e `/usr/bin/docker`; se o daemon sobe, **não verificado**) e registra o resultado; se não for possível, registra "não executado" e o motivo, sem dar o AC por cumprido além do código. Origem: plano item 7.
28. **Teclado e árvore de acessibilidade, automatizados.** Specs Playwright (no grupo `public`, e no autenticado para o que exigir login) verificam: (a) ordem de Tab e ativação por Enter/Espaço na tela de IRIS, com `aria-pressed` alternando; (b) região viva de IRIS **presente antes** do resultado e com o resumo depois; (c) envio inválido leva o foco ao primeiro campo inválido e `aria-describedby` aponta para um elemento existente com o texto do erro (por exemplo em `controle-de-peso` e na tela de IRIS); (d) a rolagem horizontal da tabela evolutiva é alcançável por Tab e rola com setas (planilha pública; `/lab` no autenticado); (e) o diálogo de confirmação prende o foco, fecha com Escape e devolve o foco (autenticado); (f) nenhuma armadilha de teclado nas páginas do AC26; (g) `locator.ariaSnapshot()`/`toMatchAriaSnapshot` confere nome, papel e estado dos controles de IRIS e do diálogo. Origem: plano item 7; comando da sprint ("valida teclado e leitor de tela").
29. **Roteiro de leitor de tela entregue; execução humana separada.** O @qa entrega `docs/qa/roteiro-leitor-de-tela-iter-005.md` (nome sugerido) com os passos, os fluxos (IRIS, formulário com erro, tabela evolutiva, diálogo de confirmação, toast de erro), o leitor e o navegador usados e o que esperar ouvir. O roteiro é executado pelo dono ou por QA humano com leitor de tela real (NVDA, VoiceOver ou equivalente) e o resultado vai ao STATUS. **Esta etapa não é verificável pelo agente neste ambiente e não bloqueia o Done**; o QA gate registra "não verificado" para o que só ela cobre (anúncio real, ordem de leitura, voz). Origem: comando da sprint.

### Transversais e fechamento

30. **Invariantes e segurança.** `src/lib/tfg-calculator.ts`, `src/lib/dieta-renal-calculator.ts`, `src/lib/fluidoterapia-calculator.ts`, `src/lib/reposicao-eletrolitica-calculator.ts` e `tests/unit/support/characterization/` com `git diff` limitado ao que o AC11, AC12 e AC21 permitem (nenhuma constante, tabela, fórmula ou texto de resultado alterados); as três páginas contidas com `ClinicalReviewNotice`, `noindex` e fora do sitemap; `supabase/` e `supabase/migration-integrity.json` sem diff; nenhum `headers()`/`cookies()` novo, nenhum script inline novo e nenhum segredo ou PII em arquivo novo (busca textual); `iter003-csp-hybrid.test.ts` verde; o `next build` não adiciona rota pública dinâmica (comparar a tabela de rotas antes e depois). Origem: restrições; `.claude/CLAUDE.md`, invariantes 1 a 7.
31. **Gates verdes, STATUS e graphify.** Em `web/`: `npm run lint`, `npm run typecheck`, `npm test` (com cobertura e piso da `ITER-004`, sem baixar nenhum piso), `npm run build`, `npm run check:predeploy` (com o axe no grupo `public`) e `npm run check:migrations` verdes. `docs/STATUS.md` é atualizado: a decisão #3 sai de "Pendentes do dono" e entra em "Registradas" (data 2026-12-02, "aberto com aviso"), a Sprint 5 aparece com o estado real, e **nada** de produção é marcado como feito. `docs/README.md` indexa os documentos novos. `graphify update .` ao fim (se o `graphify` não estiver instalado, registrar como na `ITER-004`, DOC-001). O CI remoto só roda depois do push do @devops. Origem: gate de saída de `.claude/CLAUDE.md`.
32. **QA gate.** `@qa *qa-gate` reexecuta os gates do AC31, confere AC1 a AC31 com evidência (inclusive a medição do AC2 por comando, mutações próprias para provar que o axe e os guardrails detectam regressão, e a ausência de mudança clínica), faz a revisão manual no lugar do CodeRabbit e registra o veredito em QA Results. Para o que depende de leitor de tela real, de stack autenticado ou do dono, registra explicitamente "não verificado". Origem: comando da sprint.

## Decisões

Decisões **do dono** (só duas): a #3 (tomada, acima) e a **aprovação do texto do aviso IRIS** (AC13). Todas as demais são **decisões técnicas ou de produto do executor indicado**, registradas no Dev Agent Record.

| # | Decisão | Quem decide | Opções | Bloqueia |
|---|---|---|---|---|
| D1 | Estratégia dos tokens de contraste | @ux-design-expert com @dev | (A) ajustar `--text-muted` e criar token(s) de texto secundário AA, migrando só os usos das páginas do AC26; (B) sobrescrever a paleta `slate-400` e afins no `@theme` (um ponto, 169 usos em 47 arquivos mudam de cor de uma vez); (C) trocar a classe em cada uso. Recomendação do @sm: A, e deixar a varredura completa para a Sprint 6 (variáveis semânticas) | AC3, AC4, AC5, AC6 |
| D2 | API do `Field` | @ux-design-expert com @dev | composição (contexto com `useId`), render-prop com `id`/`aria-*` injetados, ou `cloneElement`. Restrição: ver D3 sobre o stub de `react` | AC7 |
| D3 | `Field`, atraso e `confirm` nas 3 calculadoras contidas | @dev com @qa | **Padrão: não tocar** `Fluidoterapia` e `Reposição` (carregadas pelo harness com stub só de `useState`; invisíveis ao usuário; saem na Sprint 6). `Dieta` opcional (não é carregada pelo harness). Se tocar, só com harness verde e `git diff` vazio nas fixtures | AC7, AC11, AC19 |
| D4 | Tela única de IRIS | @ux-design-expert (@po para URL e SEO) | base: `IRISStagingModel` (ao vivo, Tutor/Veterinário, sem gate) ou `TFGCalculator` (envio por botão); cálculo ao vivo com anúncio ao sair do campo ou botão "Classificar"; URL canônica `/ferramentas/estadiamento-iris` (as duas páginas já declaram esse canonical). **`lib/tfg-calculator.ts` fica intacto**, inclusive o campo `requiresAuth` (sem consumidor depois; sua remoção mexeria em lib clínica e em `clinical-homologation-gates.test.ts:70,83`, e fica para a Sprint 6) | AC12, AC14, AC21 |
| D5 | **Texto do aviso IRIS** | **Dono** (médico veterinário); @ux-design-expert propõe | só a partir de textos existentes (Contexto) ou marcados "novo" | **O merge** (AC13) |
| D6 | Política de toasts | @ux-design-expert | duração de `success`/`info`; pausa em hover e foco; o que acontece com um erro persistente quando chegam mais de 5 toasts (agrupar repetidos, não despejar erro, limite visual); região viva persistente ou por cartão | AC17 |
| D7 | Diálogo de confirmação | @dev | componente `ConfirmDialog` único sobre `useAccessibleDialog`, reaproveitável pelos 2 usos | AC20 |
| D8 | Dependência do axe | @qa com @devops | `@axe-core/playwright` (par oficial) ou `axe-core` direto com `page.evaluate`. Versão exata, `verify-supply-chain` e `check:audit`; não confiar no `axe-core` transitivo do lockfile. Conferir que a injeção funciona sob a CSP (não verificado) | AC26 |
| D9 | `retry` ou `reset` em `error.tsx` | @dev | `retry` (estável desde 16.3.0, `error.md:117-121,331`) ou `reset` (como `app/error.tsx`); manter o mesmo padrão nos dois arquivos | AC18 |
| D10 | CTA do funil quando o profissional não tem auto cadastro | @po (produto) com @ux-design-expert | "Entrar" para quem já tem conta; texto honesto sobre acesso profissional (já existe em `VetOnlyGate.tsx:136-137` e `cadastro/page.tsx:34-35`); sem inventar processo de aprovação | AC22 |
| D11 | Mecanismo do redirecionamento da URL abandonada | @dev | `redirects()` em `next.config.ts` (hoje inexistente) ou `permanentRedirect` na página; conferir o efeito na classificação de CSP e no cache; ler a doc do Next 16 | AC21 |
| D12 | Incluir CSP-404 (AC25)? | @po | sim (renderizar o `not-found` da classe A com nonce, sem tornar dinâmico o 404 público) ou não (follow-up) | AC25 |
| D13 | `Field` em formulários fora da lista do plano | @po | auth (5 formulários: `LoginForm`, `CadastroForm`, `RecoverForm`, `ResetForm`, `app/auth/confirmar/page.tsx`) e `lab-free` (`FreePatientForm`, `FreeExamForm`, que já têm `aria-invalid`/`aria-describedby` parciais). **Padrão: fora**, mas o axe cobre as páginas de `/auth` | AC7, AC8 |
| D14 | Forma da alternativa dos gráficos | @ux-design-expert | tabela visível recolhível ("Ver dados") ou `sr-only`; resumo textual calculado dos dados (sem interpretação) | AC16 |
| D15 | Regra "veterinário ou admin" | @dev (@architect se mexer em autorização) | helper em `route-authorization.ts` usado por `VetOnlyGate` e pela página IRA. **Não** trocar para membership aqui | AC22 |

## Definição de pronto

- AC1 a AC24 e AC26 a AC32 atendidos e evidenciados no Dev Agent Record (saídas dos gates, nomes dos testes, medições antes e depois, prova das mutações). AC25 só se D12 aceitar. **AC13 inclui a aprovação do dono, que bloqueia o merge** (se o dono não aprovar a tempo, o @po escolhe entre manter `InReview` ou fatiar: entregar a story sem a remoção do gate, com o IRIS como hoje).
- Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes, mais `build`, `check:predeploy` e `check:migrations`.
- axe com 0 violações nas páginas e estados do AC26 nos dois temas; spec autenticado entregue e, se possível, executado uma vez em stack local (AC27).
- Contraste: tabela antes e depois medida por comando, com o teste do AC2 verde.
- Páginas públicas continuam estáticas; `iter003-csp-hybrid.test.ts` verde; nenhuma mudança clínica ou de banco.
- Decisões D1 a D4 e D6 a D15 registradas no Dev Agent Record; D5 registrada com a aprovação do dono antes do merge.
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`.
- **Fora do Done:** a execução do roteiro com leitor de tela real (AC29), a execução autenticada hospedada, e qualquer ação em produção (o merge publica automaticamente).

## Fora de escopo

- Reativar, homologar ou alterar valores das calculadoras contidas; remover os componentes mortos ou movê-las para trás de flag ou branch (Sprint 6, item 1).
- Variáveis semânticas, tema escuro nativo, eliminação de hex literais, `style` inline e `!important`, alinhamento da paleta ao manual de marca, `.badge-clinical` morto (Sprint 6, item 4).
- Base compartilhada da tabela evolutiva entre `lab` e `lab-free` (Sprint 6, item 5); `jspdf` dinâmico, logo, quebra de arquivos grandes.
- Trocar `profiles.role` por membership no `VetOnlyGate` e na página IRA (decisão de produto e de arquitetura; D15).
- Criar processo de aprovação de profissionais ou novo cadastro profissional (o funil só deixa de prometer o que não existe).
- Remover `requiresAuth` de `lib/tfg-calculator.ts` (D4).
- WCAG 2.2 e nível AAA; acessibilidade do PDF exportado; internacionalização.
- Aplicar `Field` em `/auth` e `lab-free` (D13), salvo decisão do @po.
- Revalidação de viewport mobile: `docs/README.md:101` diz "UX será refeita na Sprint 5", mas o plano não lista mobile nesta sprint; o spec `mobile-layout.spec.ts` já existe. O @po confirma se há algo a incluir.
- Qualquer mudança em `supabase/`, em produção, em painéis, ou aplicação de migrations.

## CodeRabbit Integration

> **CodeRabbit Integration**: não disponível neste ambiente (a CLI só roda em WSL). **Revisão por @qa**, manual, registrada em QA Results, com foco em: regressão de comportamento nos formulários migrados para `Field` (validações e mensagens idênticas), estáticas públicas intactas, ausência de mudança clínica, spec de axe que passa por falta de cobertura (exceções e `incomplete`), links de funil e de SEC-003, e ausência de PII em relatórios.

**Story Type Analysis**
- **Primary Type**: Frontend (acessibilidade, design system leve, UX).
- **Secondary Type(s)**: Testing (axe, teclado, árvore de acessibilidade), Architecture (política de papéis em um ponto), Security (SEC-003, restrições de CSP).
- **Complexity**: Alta (L; XL se os opcionais D3, D12 e D13 entrarem; ver Complexidade).

**Specialized Agents**
- Primário: @ux-design-expert com squad design-chief (especificação), @dev (implementação), @qa (axe, teclado, roteiro, gate).
- Consulta: @po (D10, D12, D13 e confirmação das promessas de produto do funil), @architect (somente se D15 virar autorização por membership), @devops (push e PR, e o custo do axe no job "E2E Public").

**Quality Gates (manuais, sem CodeRabbit)**
- [ ] Pre-Commit (@dev): lint, typecheck, `npm test`, `npm run build`; conferência de que nenhuma validação ou mensagem de erro mudou.
- [ ] Pre-PR (@devops): `check:predeploy` verde com o axe, tabela de rotas do build sem rota pública nova dinâmica, ausência de segredo.
- [ ] Pre-Deployment: o merge publica em produção; só depois do QA gate **e** da aprovação do texto do aviso.

**Focus Areas**: regressão silenciosa de validação; texto clínico novo sem aprovação; axe sem cobertura real (gradiente, estados dinâmicos); `Field` quebrando o harness; página pública virando dinâmica; toasts persistentes empilhando.

## Tasks / Subtasks

Fluxo em ondas. Uma onda só começa quando o critério de saída da anterior está registrado no Dev Agent Record. Blocos "paralelo" podem andar juntos.

### Onda 0: especificação UX (@ux-design-expert com design-chief; @qa e @po em paralelo)
**Entrada:** story `Ready` (validada pelo @po; decidir D12, D13 e D10 antes). **Saída:** `docs/ux/ITER-005-especificacao-acessibilidade-e-ux.md` e o roteiro de leitor de tela em rascunho. ACs: AC1.
- [ ] Medir o contraste atual e proposto, par a par, nos dois temas, com o comando versionado (AC1a; D1)
- [ ] Contrato do `Field`, padrão de foco e de erro, política de toasts e do diálogo (AC1b, c, f; D2, D6, D7)
- [ ] Tela única de IRIS: base, redação por estágio entre textos existentes, **proposta do texto do aviso com a origem de cada frase** (AC1d; D4, D5)
- [ ] Alternativa textual dos gráficos e CTAs do funil por papel (AC1e, h; D10, D14)
- [ ] (@qa) Lista de páginas e estados do axe e inventário do que é verificável aqui e do que exige leitor de tela real (AC1g, AC26, AC29)
- [ ] (@dev, leitura) Conferir o que a doc do Next 16 diz sobre `error.tsx`, `redirects`, `Link` (D9, D11) e registrar

### Onda 1: tokens e `Field` (@dev)
**Depende de:** Onda 0. **Saída:** gates verdes; contraste medido e testado; `Field` aplicado onde não depende do IRIS. ACs: AC2 a AC11.
- [ ] Função de contraste em `src/lib/` e teste que lê `globals.css` (AC2)
- [ ] Ajustar tokens, `--text-muted`, dourado, `.text-gradient-brand` escuro e badges (AC3 a AC6)
- [ ] Criar `Field`; aplicar a `IRACalculator`, `ControlePesoTool`, `ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`, `ReviewFields`, `TutorPetActions` (AC7, AC8)
- [ ] Foco no primeiro erro e resumo (AC9)
- [ ] Guardrail e regras `jsx-a11y` como erro nos arquivos migrados (AC10)
- [ ] Rodar a caracterização e confirmar `git diff` vazio nas fixtures (AC11)
- [ ] `npm run lint`, `typecheck`, `test`

### Onda 2: IRIS e funil (@dev)
**Depende de:** Onda 1 (`Field`). **Saída:** tela única, gate removido, aviso (texto provisório marcado), navegação comum. ACs: AC12 a AC14, AC21 a AC25.
- [ ] Tela única de IRIS com `Field`, `aria-pressed`, região viva sempre montada (AC14, AC21)
- [ ] Remover `LeadGateOverlay`, `isUnlocked`, flag e `requires_auth` do evento; aviso junto do resultado com o texto da especificação (AC12, AC13, AC23)
- [ ] Redirecionamento, sitemap, links internos e testes que citam a URL antiga (AC21; D11)
- [ ] `<a href>` nos links da classe B para a classe A e guardrail (AC24)
- [ ] Política de papéis em um ponto; copy dos CTAs de `lab-free` e `VetOnlyGate` (AC22; D10, D15)
- [ ] (se D12) CSP-404 (AC25)
- [ ] Reescrever `tools-functional.spec.ts:67-80` para o novo contrato; `npm run lint`, `typecheck`, `test`, `build`

### Onda 3: lab (@dev)
**Depende de:** Onda 1. Pode andar em paralelo com a Onda 2. ACs: AC15 a AC20.
- [ ] `LabEvolutionTable`: `scope`, `th` de linha, região rolável focável (AC15)
- [ ] `FreeChartsView`: nome, descrição e dados em texto (AC16)
- [ ] `Toast`: persistência de erro, pausa, despejo, função pura com teste (AC17)
- [ ] `app/lab/error.tsx` com teste (AC18)
- [ ] Atrasos artificiais (AC19) e `ConfirmDialog` no lugar de `window.confirm` (AC20)
- [ ] `npm run lint`, `typecheck`, `test`, `build`

### Onda 4: axe, teclado, fechamento e gate (@qa; @dev para STATUS)
**Depende de:** Ondas 1 a 3. ACs: AC26 a AC32.
- [ ] Dependência do axe, spec no grupo `public`, lista de exceções, dois temas (AC26; D8)
- [ ] Spec autenticado dormente e execução local se possível (AC27)
- [ ] Specs de teclado e `ariaSnapshot` (AC28)
- [ ] Roteiro de leitor de tela (AC29)
- [ ] Mutações do @qa: reintroduzir um contraste ruim, remover um `aria-describedby`, voltar um `<Link>` para `/lab`, remover a região viva; confirmar que cada uma é pega (AC32)
- [ ] (@dev) `docs/STATUS.md` (decisão #3 em Registradas; Sprint 5), `docs/README.md`, `graphify update .` (AC31)
- [ ] `@qa *qa-gate` (AC32)

### Depois do Done (fora do Done desta story)
- [ ] @devops: commit, push e PR, **só depois** da aprovação do aviso pelo dono (AC13); o merge publica em produção
- [ ] Dono ou QA humano: executar o roteiro com leitor de tela real e colar o resultado no STATUS (AC29)

### Dono (humano)
- [ ] **Aprovar o texto do aviso IRIS** (e a escolha entre os textos existentes por estágio) antes do merge (AC13, D5)
- [ ] Ciente de que o merge publica em produção automaticamente e de que a produção está com app novo e banco sem as migrations das `ITER-002` e `ITER-003` (pendência do dono; não bloqueia esta story)
- [ ] Executar o roteiro com leitor de tela (AC29)

## Dev Notes

- **Reaproveite:** `hooks/useAccessibleDialog.ts` (diálogos), o padrão de erro de `ControlePesoTool.tsx:336-357` (ids de erro), o padrão de rolagem acessível de `FreeEvolutionTable.tsx:181-189`, `MotionPreferencesProvider` (`reducedMotion="user"`) para o Toast, e `route-authorization.ts` para a política.
- **Next 16:** `error.tsx` recebe `retry` (estável desde 16.3.0) e `reset`; o erro do layout do mesmo segmento não é pego. Antes de `redirects()` e `Link`/`prefetch`, leia `web/node_modules/next/dist/docs/01-app/02-guides/redirecting.md` e `.../03-api-reference/02-components/link.md`.
- **Harness de caracterização:** o stub de `react` só exporta `useState`. `Field` compartilhado com `useId` só pode ser importado pelas calculadoras contidas se o stub for estendido sem tocar fixtures; o padrão é não tocá-las (D3).
- **Piso de cobertura:** novo código de lógica vai para `src/lib/` com teste (contraste, política de toast); componentes `.tsx` não entram no piso. O piso não pode baixar.
- **E2E:** todo `*.spec.ts` novo precisa estar em um grupo de `tests/e2e-groups.json` (`e2e-groups.test.ts`). O grupo `public` roda com `--workers=1` no `check:predeploy`; o axe aumenta o tempo do job "E2E Public" e do predeploy (medir; a instalação de navegadores já tem o follow-up REL-004 da `ITER-004`).
- **axe:** tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`; tema escuro por `emulateMedia({ colorScheme: 'dark' })`; os estados (resultado do IRIS, erro de formulário, tabela da planilha) exigem interação antes de varrer; para a planilha, crie paciente e exame **pela interface** (não grave `localStorage` à mão). Gradiente com `background-clip: text` fica para o teste do AC2.
- **Axe e CSP:** não usar `bypassCSP`. Se a injeção do axe falhar sob a CSP das páginas de `/auth` (classe A), registre e resolva sem afrouxar a CSP.
- **Links e SEC-003:** `<a href>` perde a navegação suave e o prefetch; é o efeito desejado entre classes. Não use `router.push` para a classe A a partir de página pública.
- **Grafo:** `graphify affected` em `Field`, `Toast` e `route-authorization` antes de mudar; `graphify update .` ao fim.

## Testing

- **Unidade (`node:test`):** razão de contraste e pares dos tokens (AC2); política de toast (AC17); `error.tsx` (AC18); guardrails (nova definição local de `Field`, `window.confirm`, `vetdorim_leads_unlocked`, `<Link>` público para a classe A); os testes de caracterização e de homologação seguem iguais.
- **E2E público (Playwright, grupo `public`):** axe nos dois temas (AC26), teclado e `ariaSnapshot` (AC28), IRIS sem gate (AC12), requisição de documento no clique de "Entrar" (AC24).
- **E2E autenticado (grupo `authenticated-local`, dormente):** axe da área logada (AC27), diálogo de confirmação, tabela do `/lab`, toast de erro persistente.
- **Verificável neste ambiente (agente):** axe, navegação por teclado automatizada, árvore de acessibilidade via `ariaSnapshot`, razão de contraste por cálculo, build e tabela de rotas, lint, typecheck e unidade. **Não verificável pelo agente:** anúncio real por leitor de tela (voz, ordem de leitura, verbosidade), qualquer fluxo autenticado sem stack Supabase local (daemon do Docker não verificado), cache de borda e produção. Esses ficam como passo do dono ou de QA humano (AC29) e como "não verificado" no QA gate.
- **Manual do @qa:** revisão visual nos dois temas das páginas do AC26 (marca preservada), conferência do texto do aviso contra a aprovação do dono.

## Riscos

- **Texto clínico do aviso inventado ou sem aprovação.** Mitigação: só textos existentes ou marcados "novo"; aprovação do dono bloqueia o merge (AC13); fatiamento previsto se não vier a tempo (Definição de pronto).
- **Abrir os estágios 2 a 4 sem conta amplia o público do resultado**, inclusive tutores. Fato: `/ferramentas/estadiamento-iris` já mostra o mesmo conteúdo sem gate hoje. Decisão do dono; o aviso é a mitigação.
- **O merge publica em produção automaticamente.** Informado pelo solicitante: produção com app novo e banco **sem** as migrations das `ITER-002` e `ITER-003` (pendência do dono; `STATUS.md:31` ainda diz "não verificado"). Esta story é só front-end e não depende dessas migrations, mas o merge também leva ao ar tudo o que já está no `main`. Mitigação: o @devops confirma o estado antes do merge; nada de banco aqui.
- **Mudança de cor altera a identidade visual** (dourado, gradiente). Mitigação: valor mínimo para AA, conferência visual do @ux-design-expert, e a Sprint 6 trata a paleta.
- **Refatoração para `Field` regride validação ou mensagens em formulários com dado real**, a maioria só testável autenticado (E2E dormente). Mitigação: validações e textos intactos (AC8), revisão do diff, execução local do spec autenticado se o stack subir (AC27); senão "não verificado".
- **Acoplamento com o harness de caracterização** quebra os testes das calculadoras contidas. Mitigação: AC11 e D3.
- **axe dá falso negativo** (gradiente com `background-clip`, conteúdo só após interação) **ou falso positivo**, e **aumenta o tempo** do job "E2E Public". Mitigação: teste do AC2, estados varridos explicitamente, lista de exceções com motivo, medição do tempo.
- **Navegação dura perde fluidez** nos links da classe B para a A. É o efeito pretendido (SEC-003); o portão continua como rede de proteção.
- **Unificar as telas quebra links e SEO** (duas URLs no sitemap e no blog). Mitigação: redirecionamento permanente, sitemap, canonical e links internos atualizados (AC21).
- **Toast persistente empilha** e cobre a tela, ou um erro some por despejo. Mitigação: D6 e a função pura testada.
- **`app/lab/error.tsx` dá falsa segurança:** não pega erro do layout do `/lab`. Mitigação: registrado no AC18.
- **Página pública vira dinâmica** por leitura de `cookies()`/`headers()` num componente novo. Mitigação: AC30, inventário de CSP, tabela de rotas do build.
- **Telemetria:** retirar `requires_auth` do evento do PostHog muda um campo que o dono pode usar em painel. O nome do evento e os demais campos ficam. Aviso ao @po.
- **Escopo grande.** 32 ACs em 5 ondas. Corte natural, preservando a ordem: (a) Ondas 0 e 1 (especificação, tokens, `Field`), (b) Onda 2 (IRIS e funil), (c) Onda 3 (lab), (d) Onda 4 (axe e QA). O @po decide se divide em `ITER-005.1` e `ITER-005.2` se a Onda 2 passar do esperado.
- **Leitor de tela real não é automatizável aqui.** Mitigação: roteiro (AC29), `ariaSnapshot` e axe cobrem a estrutura, não a experiência.

## Complexidade

**L** (acima dos 3 a 4 dias do plano se o `Field` atingir 9 arquivos de formulário, a unificação do IRIS exigir reescrever E2E e links, e o axe pedir estados dinâmicos); **XL** se D3, D12 e D13 entrarem. Estimativa do @sm, não medição. Valor de negócio: acessibilidade verificável no CI nos fluxos principais, funil coerente com a política de papéis e decisão do dono sobre o IRIS aplicada. Meta do plano: Frontend 61 para 78 (estimativa, reavaliada ao fim da sprint). Divisão em ondas: 0 especificação UX, 1 tokens e `Field`, 2 IRIS e funil, 3 lab (tabela, gráficos, toasts, `error.tsx`, `confirm`), 4 axe e QA.

## Validação do PO

_A preencher pelo @po (`*validate-story-draft`)._

## File List

_Preenchida pelos executores (@ux-design-expert, @dev, @qa) conforme implementam. Registrar caminhos criados, modificados e removidos, por onda._

## Dev Agent Record

_Registro por onda: decisões D1 a D15, medições de contraste antes e depois, contagem de testes, provas de mutação, exceções do axe._

## QA Results

_A preencher pelo @qa (`*qa-gate`). Registrar o que foi verificado, o que não foi (leitor de tela real, fluxos autenticados sem stack, produção) e os achados com severidade._

### Gate Status

_Pendente._

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-02 | 0.1 | Story criada em Draft a partir da Sprint 5 do plano de iteração. Levantamento do estado real em `a67c640`; decisão do dono sobre o IRIS (aberto, com aviso) registrada; texto do aviso fica como entregável do @ux-design-expert, a aprovar pelo dono antes do merge; SEC-003 incorporado; CSP-404 como opcional do @po | @sm (River) |
