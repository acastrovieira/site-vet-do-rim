# Story HOMOL-001: Homologação clínica e reativação da calculadora de Reposição Eletrolítica

> **ID.** O prefixo `CLIN-001` **colide**: `CLIN-001` já é um achado do QA gate da `ITER-004` (`docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:342-358`, "10 achados clínicos dos motores fixados como comportamento atual") e `CLIN-005` a `CLIN-010` são achados do gate da `ITER-005`. Esta story usa **`HOMOL-001`**. Os achados `CLIN-001` e `CLIN-009` são **insumos** desta story (ver Contexto).

## Status

**Ready** — validada pelo @po (Pax) em 2026-12-03, `*validate-story-draft`, nota 8,5/10, GO (ver "Validação do PO"). Redigida pelo @sm (River) em 2026-12-03. Respostas do dono dadas **depois** do draft (fósforo, fontes) incorporadas pelo @po na seção "Decisões clínicas do dono". **Nada em produção.**

- **Liberadas agora (técnicas, sem efeito no ar):** Onda A (artefatos, incluindo o fósforo) → Onda B (motor de K⁺, HCO₃⁻, Ca²⁺) → Onda C (interface, página ainda contida) → Onda F (fósforo no motor e na interface, página ainda contida). A assinatura dos golden cases **não** trava B, C e F (tudo é reversível e nada vai ao ar), mas o AC13 só marca um caso como "homologado" com `assinado: true`.
- **Condicionada ao dono:** Onda D (reativação). Só abre com: golden cases assinados; **conferência pessoal das fontes marcada pelo dono** (hoje "Ainda vou conferir"); termo assinado; inventário de textos sem "proposta" pendente; D-acesso decidida; AC24(b) executado se o acesso for gateado. O guardrail AC28 impede a reativação por máquina sem isso.
- Perguntas ao dono ainda abertas: lista única no **fim** desta story.

**Executor:** @dev (motor, interface, testes e redação técnica dos artefatos 1, 3, 4, 6, 7 e 9) com @analyst para o registro de fontes (artefato 2) quando o dono informar as referências; @ux-design-expert consultado para o texto e a semântica da interface (Onda C); @qa para a suíte sobre a versão assinada, a matriz de rastreabilidade e o `*qa-gate`; @devops só para `git push`/PR, com confirmação do dono. O dono (Clínico e Administrador responsável) decide e assina; **nenhum agente escolhe regra clínica**.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results (padrão `ITER-000` a `ITER-006`).
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`; `npm run check:migrations` só confirma que nada mudou. **Sem migration.**
**Fonte:** `docs/clinical/homologacao-clinica-checklist-2026-11-19.md` (§2.1 P1–P5, §3 os 9 artefatos, §4 termo), `docs/clinical/clinical-engine-revalidation-plan.md` (§2 estados, §3 matriz, §4 contrato, §5.2–5.4 casos K/HC/CA, §6 fontes, §9 bloqueio, §10 checklist, §11 artefatos), `docs/_archive/auditoria-ferramentas-clinicas-2026-07-22.md` (§4 e "Propostas clínicas" P1–P5), `.claude/CLAUDE.md` (invariantes 5 e 7), `docs/stories/ITER-006.limpeza-e-design-system.md` (D1: manter e homologar), `docs/stories/ITER-005.acessibilidade-e-ux.md` e `docs/ux/especificacao-contraste-e-field.md`, `docs/STATUS.md`, `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` (CLIN-001) e `ITER-005-acessibilidade-e-ux.yml` (CLIN-009).

## Story

**Como** médico veterinário responsável (Clínico e Administrador) por uma plataforma de nefrologia veterinária,
**quero** homologar formalmente a calculadora de Reposição Eletrolítica (potássio, bicarbonato, cálcio e fósforo IV abaixo de 1,5 mg/dL), com regras escritas, fontes registradas e conferidas por mim, casos de referência assinados por mim e um mecanismo de suspensão imediata,
**para que** ela volte ao ar para uso profissional sem que nenhum número prescritivo apareça fora do que eu aprovei, mantendo Fluidoterapia, Dieta renal e magnésio contidos.

## Decisões clínicas do dono

Dadas pelo médico veterinário responsável (dono) **em 2026-12-03, nesta sessão**, registradas como recebidas. Esta story **não inventa nenhuma outra regra, valor ou fonte clínica** (Artigo IV).

| Item | Decisão (texto do dono, resumido sem alterar o sentido) |
|---|---|
| **P5 (escopo)** | Homologar e reativar agora **só a Reposição eletrolítica**. Fluidoterapia e Dieta renal continuam contidas e intactas (fora de escopo; nenhuma mudança nelas). |
| **P1 (hipercalemia)** | **Bloquear, sem mostrar dose de potássio, a partir de K⁺ ≥ 5,0 mEq/L.** A faixa de manutenção da tabela atual (hoje "≥ 3,5" sem teto) passa a valer até **< 5,0**. |
| **P2 (diurese/função renal)** | **Só avisar:** mostrar a dose com **aviso fixo** sobre conferir diurese (ausência de oligúria/anúria) e função renal. **Não bloqueia.** |
| **P3 (taxa de K⁺)** | Valem os **tetos graduados por faixa sérica já presentes em `K_TABLE`** (0,50 / 0,25 / 0,15 / 0,10 / 0,05 mEq/kg/h), no lugar do teto único de 0,5. |
| **P4 magnésio** | **Manter contido.** O módulo de magnésio não é reativado. |
| **P4 fósforo** | **Exigir fósforo sérico** e só calcular abaixo de um limite. *(Limite e taxa informados depois, em 2026-12-03: ver "Respostas do dono depois do draft", item A. D-fósforo **resolvida**.)* |
| **Bicarbonato e cálcio** | **Reativar como estão.** Bicarbonato: déficit = (alvo − HCO₃⁻ medido) × 0,3 × peso; alvo padrão 14 mEq/L; doses de 25% e 50% do déficit; bloqueio quando alvo ≤ medido. Cálcio: volume = dose (mL/kg) × peso; gluconato 10% ou cloreto 10%. |
| **Fontes primárias** | *(Informadas depois, em 2026-12-03, com conferência pessoal nas obras **PENDENTE**: ver item B abaixo.)* |

### Respostas do dono depois do draft (2026-12-03), registradas pelo @po

Texto recebido do dono (médico veterinário responsável), transcrito sem acréscimo. **Nenhuma regra, valor ou fonte além destas foi adicionada por agente (Artigo IV).** Nenhum agente teve acesso às obras citadas.

**A) Fósforo (resolve o D-fósforo; a Onda F deixa de estar condicionada):**
- Oferecer cálculo IV só com **fósforo sérico < 1,5 mg/dL**, "após confirmação da indicação clínica".
- Taxa inicial do projeto: **0,02 mmol de fosfato/kg/h por 6 horas** (total 0,12 mmol/kg = 0,02 × 6), declarada como escolha de protocolo dentro da faixa publicada de **0,01 a 0,03 mmol/kg/h por 6 h**; a interface mostra a faixa e que a taxa individual é critério clínico.
- Após as 6 h: **nova dosagem de fósforo, cálcio, potássio e sódio antes de decidir pela continuidade** (texto de aviso).
- **1,5 a 3,0 mg/dL: sem cálculo IV automático**; orientar considerar via oral; impossibilidade de via oral exige decisão clínica individual.
- A regra antiga de **0,045 mmol/kg/h ("grave") fica pendente de fonte e NÃO é oferecida** (sai da interface reativada; não é homologada).
- Contraindicação de fosfato IV em paciente oligúrico ou hipercalcêmico: o dono decidiu **"Só avisar"** (aviso fixo junto do resultado, sem bloqueio e sem checkbox).
- **Não informado pelo dono (pergunta aberta; nada inventado):** comportamento para fósforo ≥ 3,0 mg/dL (padrão desta story: não calcular, como na faixa 1,5–3,0, **sem texto clínico novo**); produto/concentração do fosfato e conversão para mL (padrão: o motor devolve só taxa em mmol/kg/h e mmol/h, duração e total em mmol, como o motor atual).

**B) Fontes (artefato 2).** Status de todas: **"informada pelo dono; conferência pessoal nas obras PENDENTE"**. Resposta textual do dono à pergunta se já conferiu: **"Ainda vou conferir"**. O termo de homologação e a Onda D só fecham depois de o dono marcar a conferência.
- **Potássio:** S. P. DiBartola e H. A. de Morais, cap. 5 "Disorders of Potassium: Hypokalemia and Hyperkalemia", pp. 92–119, em *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, org. Stephen P. DiBartola, 4ª ed., Elsevier/Saunders, 2012. O dono citou também uma reprodução da escala na tabela 5 das diretrizes australianas de 2024 sobre paralisia por carrapato (**citada, incompleta**: sem título nem autores) e observou que ela **distingue a concentração de K adicionada ao fluido da velocidade máxima de infusão do fluido**, o que importa ao comparar as unidades do código.
- **Bicarbonato:** S. P. DiBartola, cap. 10 "Metabolic Acid-Base Disorders", pp. 253–286, mesma obra. A conferir pelo dono: qual déficit, o coeficiente aplicado ao peso (código: 0,3) e a fração do déficit para correção inicial (código: 25% e 50%).
- **Cálcio:** P. A. Schenck, D. J. Chew, L. A. Nagode e T. J. Rosol, cap. 6 "Disorders of Calcium: Hypercalcemia and Hypocalcemia", pp. 120–194, mesma obra. A conferir pelo dono: qual medida aciona o cálculo (cálcio total ou ionizado) e se a dose do código está em cálcio elementar ou no sal.
- **Fósforo:** K. Visser 't Hooft, K. J. Drobatz e C. R. Ward, "Hypophosphatemia", *Compendium*, dezembro de 2005, figura 2, p. 908, e seção de recomendações: fonte direta de "< 1,5 mg/dL → 0,01–0,03 mmol/kg/h IV por 6 h". O dono mencionou que o livro de DiBartola descreve um intervalo IV mais amplo (0,01 a 0,06 mmol/kg/h), sem associar 0,045 a um corte sérico.
- A correspondência das regras de potássio, bicarbonato e cálcio com o código **permanece pendente de conferência do dono**: o artefato 6 traz a tabela "valor no código × o que conferir na obra" para ele preencher (AC6).
- As referências do `REFS` do componente atual (`:409-415`) **continuam não sendo fonte de regra**; só valem as acima.

**C) Decisões anteriores mantidas:** P5 só reposição eletrolítica; P1 bloqueio K⁺ ≥ 5,0; P2 só avisar; P3 tetos graduados da `K_TABLE`; magnésio contido; bicarbonato e cálcio reativados como estão.

## Contexto

Fatos verificados no repositório em 2026-12-03, sobre `main` em `4b4dc69` (Sprints 0 a 6; PR #34 mergeado; CI do main run `47113988081` success), branch `claude/epic-babbage-iwn0h6`. Formato `arquivo:linha`. **Só leitura**: nenhum gate foi executado nesta redação. Não existe `accumulated-context.md`; a coerência vem de `docs/STATUS.md` e das stories `ITER-000` a `ITER-006`. Os valores da tabela de golden cases foram calculados por um script **fora do repositório** (scratchpad), aplicando as fórmulas e a tabela atuais mais as decisões acima; o @dev **deve** regenerá-los pelo motor novo e compará-los (AC13).

### O motor atual (`web/src/lib/reposicao-eletrolitica-calculator.ts`, 138 linhas)

- **Potássio.** `K_TABLE` `:19-25` (limites superiores 2,0 / 2,5 / 3,0 / 3,5 / **99**; KCl por 250 mL 20 / 15 / 10 / 7 / 5 mEq; `maxRate` 0,50 / 0,25 / 0,15 / 0,10 / 0,05; o último rótulo já diz "3,5 – 5,0 (manutenção)"). Busca da faixa `:49` com `k < r.max` (**limite superior exclusivo**: 2,0 cai na faixa 2,0–2,5; 3,5 cai na manutenção). **`maxRate` nunca é lido**: o teto é fixo `> 0.5` em `:55`, `0.5 * w` em `:56` e `:57`. Guarda `:47` só testa valor falso (`!k`): **K⁺ negativo ou ≥ 5,0 passa**; qualquer K⁺ ≥ 3,5 (até 99 e acima) recebe KCl de manutenção sem teto. A tabela por 250 mL é escalada ao frasco `:50`.
- **Bicarbonato** `:72-93`: alvo `entrada.target || 14` `:76` (campo vazio **ou 0** vira 14); bloqueio `target <= hco3m` `:79` (texto em `:81`); déficit `(target − hco3m) × 0,3 × w` `:84`; arredondamento 1 casa em `:87-90`. Valores negativos passam pela guarda `!hco3m || !w` e produzem dose negativa.
- **Cálcio** `:100-111`: `volume = dose × w`; fator `product === 'gluconato' ? 9,3 : 27,2` mg/mL `:104` (**qualquer produto diferente de "gluconato" usa o fator do cloreto, cerca de 3× maior**); `elementalCa = round(volume × fator)` em mg, inteiro `:108`; texto de tempo de infusão por produto `:109`.
- **Fósforo** `:118-124` (taxa fixa 0,045 mmol/kg/h se "grave", senão 0,02; duração 6 h nos dois ramos) e **magnésio** `:131-138` (ponto médio fixo 0,875 cão / 0,225 gato mEq/kg/dia; MgSO₄ 50% = 4 mEq/mL): exatamente os pontos médios que o checklist (`:30`) e o plano (`clinical-engine-revalidation-plan.md:44`, MG-01) proíbem como protocolo.
- Nenhuma importação de `ClinicalEngineResult`, `engineVersion` ou `sourceSetVersion` existe em `web/src`, `web/tests` ou `web/scripts` (grep): **o contrato do plano (§4, `:50-80`) não existe no código.** Os motores devolvem `KRes | null`, `BicarbonatoOutcome | null` etc.

### A interface atual (`web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`, 499 linhas; não montada por nenhuma página)

- `Field` **local** `:31-39` (sem `aria-describedby`, sem erro, sem `aria-invalid`); `type="number"` com `parseFloat` em todos os campos (`:74-78`, `:189-191`, `:256-258`, `:312-313`, `:364-365`): é o padrão do **CLIN-009** (high, `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:562-588`: "4,5" vira 45; a nota diz "ReposicaoEletrolitica 10" campos e "contidas junto da homologação"). Existe o leitor pronto `web/src/lib/forms/decimal-input.ts` (`readDecimalInput`, `readPositiveDecimal`), o `Field` compartilhado `web/src/components/ui/Field.tsx:111` (`Field`, `FormErrorSummary`) e o padrão de parsing puro `web/src/lib/forms/ira-form.ts` usado por `IRACalculator.tsx:7-10,219-221,271-282`.
- Textos de resultado (a revisar pelo dono, plano §10 `:318`: "Textos não usam 'seguro', 'recomendado' ou 'protocolo' fora do escopo homologado"): "⛔ LIMITE ULTRAPASSADO — PROTOCOLO REAJUSTADO" `:125`; "ultrapassando o limite máximo absoluto de **0,5 mEq/kg/h**" `:130`; "Duas opções seguras" `:131`; "✅ Protocolo seguro — … (limite: 0,5 mEq/kg/h)" `:150`; "**Limite absoluto: 0,5 mEq/kg/h** — nunca ultrapassar" `:172`; "Indicação: pH < 7,1 ou HCO₃⁻ < 12 mEq/L" `:238` (o cálculo, porém, roda para qualquer HCO₃⁻ abaixo do alvo); dicas de dose do cálcio "Gluconato: 0,5–1,5 mL/kg | CaCl₂: 0,1–0,2 mL/kg" `:276` com `max="3"` para os dois produtos `:277`.
- Resultado com `aria-live="polite"` já existe (`:120,224,230,287,339,391`), mas o resultado anterior **não é limpo** quando o usuário muda um campo (plano §10 `:316`).
- `REFS` `:409-415`: DiBartola 2012 (sem página), Kogika e de Morais 2017 (hipocalemia), Dhupa 1995 (magnésio), Schermerhorn 2014 (fosfato) e Hopper e Epstein 2012 (**sódio**). **Nenhuma delas é registrada como fonte de regra** (o dono ainda não informou as fontes) e a de sódio não corresponde a nenhuma regra desta calculadora. Elas **não podem** ser lidas como fonte homologada.
- Abas `:419-425` com emoji e botões sem semântica de aba (`:436-446`); CTA para `/lab` `:473`; `<form onSubmit>` sem `method`/`action` (`:87,206,266,321,373`).
- Nenhum `fetch(`, `localStorage`, `sessionStorage`, `posthog` ou `sendBeacon` no componente (grep em 2026-12-03). `PostHogProvider.tsx:31-35`: `autocapture: false`, `capture_pageview: false`, `capture_pageleave: false`, `disable_session_recording: true`. Hipótese de vazamento a conferir (artefato 7): sem JavaScript hidratado, o envio nativo de um `<form>` sem `method` é um GET que põe os valores digitados na URL.

### A página e a contenção (invariante 5)

- `web/src/app/ferramentas/reposicao-eletrolitica/page.tsx`: `robots: { index: false, follow: true }` `:13`; monta `<ClinicalReviewNotice toolName="reposição eletrolítica" />` `:36`; não importa o componente. Fora de `web/src/app/sitemap.ts:8-18`.
- `web/src/app/ferramentas/injuria-renal-aguda/page.tsx`: padrão do gate por papel no servidor: `export const dynamic = 'force-dynamic'` `:19`; `resolveServerVetStatus()` `:29-52` (cookie `sb-*`, `getUser`, `profiles.role`, `vet`/`admin` = `allowed`); `<VetOnlyGate initialStatus={serverStatus}>{serverStatus === 'allowed' ? <IRACalculator /> : null}</VetOnlyGate>`. A função **não é exportável** de um `page.tsx` (Next só aceita certos exports); reaproveitar exige extraí-la para `src/lib/`.
- Guardrails que travam a contenção: `web/tests/unit/guardrails/referencias-clinicas.test.ts:36-60` (as 3 páginas têm `ClinicalReviewNotice`, `noindex` e não contêm o nome do componente; lista `:38-52`), `:66` (`CONTAINED_ROUTES`), `:68-75` (fora do sitemap), `:123-160` (nenhuma página indexável alcança `lib/reposicao-eletrolitica-calculator.ts` nem o componente; lista `forbidden`); `web/tests/unit/guardrails/field-e-graficos.test.ts:31-38,66-73` (exceção **nominal** do `Field` local das 3 contidas; exige definição local e **proíbe** importar `ui/Field`, para o harness); E2E `web/tests/e2e/tools-functional.spec.ts:15-19` (`clinicalReviewRoutes`), `:41-42` ("Em revisão" e "Ver status" **3** vezes em `/ferramentas`), `:312-318` (as 3 contêm "Ferramenta temporariamente indisponível"); `web/tests/e2e/seo-metadata.spec.ts:26,43-60` (fora do sitemap e `noindex`); `web/tests/e2e/a11y-scenarios.ts:273` (`contida-reposicao-eletrolitica`); `web/src/app/ferramentas/page.tsx:76-87` e `web/src/components/marketing/FerramentasShowcase.tsx:88-97` (cartão "Em revisão / Ver status").
- `web/tests/unit/clinical-homologation-gates.test.ts` (269 linhas): **não** trata de eletrólitos (testes de IRIS, IRA, controle de peso e planilha, `:61,101,166,247`); a contenção das 3 contidas migrou para `guardrails/referencias-clinicas.test.ts:36-60` (a origem está comentada em `:32-34`). Nada a editar nele além de, no máximo, uma referência cruzada.

### Caracterização e piso de cobertura

- `web/tests/unit/caracterizacao-eletrolitos.test.ts` (128 linhas) fixa o comportamento **antigo**, sem validação clínica, contra `web/tests/unit/support/characterization/eletrolitos.cases.ts` (896 linhas, que a `ITER-005` e a `ITER-006` proíbem alterar): **85 casos** (potássio 39, bicarbonato 15, cálcio 13, fósforo 9, magnésio 9), 8 comentários `ACHADO:` (`:171,280,299,592,611,699,730,781`). Dois caminhos: "componente → função pura" pelo harness (`loadTsxModule`, `submitComponentForm`) e "depois, função pura". `CONSTANTES_ELETROLITOS` `:886-896` congela `K_TABLE` (inclui `max: 99`), `KCL_CONCENTRATIONS` e `BAG_SIZES_ML`.
- Os 3 casos de potássio com `exceedsLimit: true` (grep) e os 39 casos serão reexecutados contra o motor novo (AC14). Três grupos mudam de resultado por decisão do dono: K⁺ ≥ 5,0 (P1), teto graduado (P3), e as entradas inválidas (contrato, D-T1a).
- `web/tests/coverage-floor.json:29-33`: por arquivo, `src/lib/reposicao-eletrolitica-calculator.ts` em **95 / 90 / 100** (linhas / branches / funções), `aPartirDe: "onda-2"`. `src/lib/**` tem piso 90/90/92 (`:11-13`): arquivo novo em `src/lib` entra no piso e precisa de teste.
- Contraste e `Field`: `docs/ux/especificacao-contraste-e-field.md` (§6 `Field`, §6.6 foco no primeiro inválido e resumo em região viva); `tests/e2e/accessibility-axe.spec.ts` roda `wcag2a/2aa/21a/21aa` em cada cenário de `a11y-scenarios.ts` × 2 temas e **falha com qualquer violação**, com `a11y-exceptions.json` vazio.
- **Restrição de prova (decisiva para D-acesso).** O grupo E2E `public` (`tests/e2e-groups.json`) não tem login; os grupos autenticados (`authenticated-local`, `authenticated-remote`) estão **dormentes** (exigem stack Supabase local com Docker ou o ambiente de staging, e não há daemon Docker neste ambiente). Logo, **a calculadora atrás de `VetOnlyGate` só é alcançável por máquina no estado bloqueado** (como o cenário `ira-bloqueada`, `a11y-scenarios.ts:156-164`); os estados com resultado só seriam provados em grupo autenticado ou à mão. Se a página fosse pública, o axe e o E2E cobririam todos os estados agora.

### Estado e histórico úteis

- `docs/STATUS.md`: Sprint 6 Done em local/CI, sem push; produção com 31 migrations aplicadas. Esta story **não toca banco nem produção**.
- Plano de revalidação, estados (`:22-33`): `blocked` → `clinical_review` → `technical_validation` → `pilot` → `released` (e `suspended`); "não deve existir transição automática de `blocked` para `released`"; checklist final (`:337`): "O motor foi liberado primeiro no ambiente/papel de piloto aprovado".
- Divergências entre o plano e as decisões do dono (a registrar no termo, **não** a corrigir aqui): (1) plano §3 `:40` lista como "Bloqueio imediato" do potássio "função renal/diurese **não avaliadas**"; a decisão P2 é **só avisar**; (2) plano §3 `:41` exige para o bicarbonato "gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio, causa provável"; a decisão é reativar **como está** (sem esses campos); (3) plano §3 `:42` exige para o cálcio indicação, monitoramento, limite específico do produto; (4) plano §3 `:40` e K-06 exigem bomba/monitoramento. Cada uma vira **ressalva escrita e assinada** no termo (AC8), não é reinterpretada pela engenharia. Com a resposta A, somam-se: (5) plano §3 `:43` lista como bloqueio do fósforo "função renal não avaliada", "fósforo não medido", "unidade desconhecida", "ausência do plano de monitoramento" e exige cálcio e magnésio como inputs; a decisão do dono exige só o fósforo medido e **só avisa** sobre oligúria/hipercalcemia; (6) plano §6 `:184` exige "URL primária direta" e checksum: as fontes informadas são livro e revista impressos, sem URL informada.

### Correções e medições do @po (2026-12-03, `4b4dc69`, `web/node_modules` instalado)

Amostragem conferida por leitura, `grep`, `wc` e recálculo independente (script fora do repositório): **corretos** os números de linha do motor (`:19-25,47,49,55-57,76,79,84,87-90,104,108,118-124,131-138`), do componente (`:31,87,120,125,130-131,150,172,206,238,266,276-277,409-415,473`), da página (`:13,36`), da IRA (`:29-52`), dos guardrails (`referencias-clinicas.test.ts:36-60,66,123-160`; `field-e-graficos.test.ts:31-38,66-80`), do E2E (`tools-functional.spec.ts:41-42`; `a11y-scenarios.ts:156-164,273`), do piso (`coverage-floor.json:29`), as contagens 85 = 39 + 15 + 13 + 9 + 9 e os 8 `ACHADO:`, e **todos** os valores da tabela de golden cases (K01–K23, B01–B07, C01–C07). Correções:

1. **Limites de entrada já existem hoje** (fato que faltava): os campos são `type="number"` com `min`/`max`/`step` **sem `noValidate`** (`ReposicaoEletroliticaCalculator.tsx:89,92,95,208,211,214,274,277`), então o **navegador recusa o envio** fora de K⁺ 0,5–8, peso 0,5–200, taxa 1–500, HCO₃⁻ 1–40, alvo 8–24, dose de Ca 0,1–3. A troca para `type="text"` + `noValidate` (padrão `IRACalculator.tsx:270`, AC20) **apagaria esses limites em silêncio**. Logo, manter os mesmos `min`/`max` no parser (AC16) **preserva** o comportamento atual (não é endurecimento novo); mudar os valores ou levá-los ao motor é decisão do dono (D-T1b). O `step` (0,1 e 1) é granularidade de digitação, não regra clínica: deixa de existir com a vírgula decimal (registrado no artefato 1 para ciência). Consequência: com o alvo limitado a 8–24, o caso "alvo digitado 0 vira 14" deixa de ser alcançável pela tela.
2. **D-T1 entrava por padrão** (Artigo IV): dividido em **D-T1a** (só o que o contrato do plano §4 `:77` exige e não muda nenhum resultado de entrada válida) e **D-T1b** (pendente do dono, desligado por padrão). Ver Decisões.
3. **D-T2 recomendava tolerância de 1e-9** na comparação `taxa > teto`: uma tolerância **relaxa** o teto (taxa um pouco acima deixaria de exceder). Padrão corrigido: comparação estrita sobre o valor bruto, ordem das operações fixada na especificação; tolerância só com decisão do dono.
4. **"noindex sai (ordem do dono)"** (D-sitemap, AC30) **não tem origem** em nenhuma resposta registrada (a resposta D1 da `ITER-006` é "manter as calculadoras ativas", sobre não excluir). Padrão corrigido: `noindex` **fica** durante o piloto; indexar é pergunta ao dono.
5. **Varredura de alcance cega às páginas `noindex`:** `referencias-clinicas.test.ts:136-139` só percorre páginas **indexáveis**; uma página `noindex` que importasse `ReposicaoEletroliticaContida` não seria pega. AC17/AC29 passam a exigir varredura de **todas** as páginas e layouts.
6. **AC20 × Dev Notes:** o AC20 tirava a exceção nominal da Reposição sem dizer que `ReposicaoEletroliticaContida.tsx` (que fica no harness, sem `ui/Field`) **entra** no lugar; o AC20 agora diz.
7. **Cálcio não tem medida sérica na entrada:** o motor calcula `dose × peso` sem nenhum campo de cálcio medido (`:100-111`); "qual medida aciona o cálculo" (fonte B) é conferência do dono e, se ele exigir uma medida, é regra nova (nova versão do motor), não ajuste desta story.
8. **Fósforo atual:** o subcomponente (`:305-353`) não tem campo de fósforo sérico; as opções dizem "Moderada (1,0–2,0 mg/dL) — 0,01–0,03" e "Grave (< 1,0 mg/dL) — 0,03–0,06" e o aviso cita KH₂PO₄ e diluição: **nada disso** vem das respostas do dono. O ramo "moderada" do motor já usa 0,02 × peso por 6 h (`:121-123`), igual à taxa escolhida pelo dono.
9. Caminho: `PostHogProvider.tsx` fica em `web/src/components/providers/` (`:32-35`).

## Restrições explícitas

- **Contenção clínica (invariante 5):** `ClinicalReviewNotice` e `noindex` da Reposição só saem **depois** do termo assinado e do guardrail de liberação (AC28). Até lá a página segue como hoje, também nas Ondas A a C.
- **Fluidoterapia e Dieta renal intactas:** diff **vazio** em `web/src/lib/fluidoterapia-calculator.ts`, `web/src/lib/dieta-renal-calculator.ts`, `web/src/components/ferramentas/FluidoterapiaCalculator.tsx`, `DietaRenalCalculator.tsx`, nas respectivas páginas, em `tests/unit/support/characterization/{dieta,fluidoterapia}.cases.ts` e nos testes `caracterizacao-dieta`/`caracterizacao-fluidoterapia`; continuam provadamente contidas (AC30).
- **Magnésio continua contido:** nenhuma página, rota, componente montado, texto de dose ou faixa dele chega ao usuário (AC17, AC19). **Fósforo** só chega ao usuário pela regra da resposta A (fósforo sérico < 1,5 mg/dL, 0,02 mmol/kg/h por 6 h) e só depois da Onda D; **0,045 mmol/kg/h, "grave", "moderada", KH₂PO₄ e as faixas antigas nunca aparecem** (AC19, AC32).
- **Endurecimento que muda comportamento clínico não entra por padrão:** limites de entrada novos ou diferentes, textos novos e tolerâncias são **proposta** marcada e dependem do dono (D-T1b, D-T2, inventário de textos); o guardrail AC28 impede a reativação com proposta pendente.
- **Nenhuma regra, valor ou fonte clínica inventada (Artigo IV):** toda regra do motor traça a uma decisão do dono acima ou a uma fórmula/tabela **já existente** no código; o que é proposta técnica ou de texto está marcado "proposta" e depende de aprovação do dono no termo.
- **Os valores esperados dos golden cases** vêm só das fórmulas e da tabela existentes mais as decisões; **nada** é "plausível" a olho. A coluna de assinatura fica pendente até o dono assinar.
- **Sem migration; nada em produção.** `supabase/` com diff vazio; `check:migrations` só confirma. Nada em produção sem runbook e confirmação do dono (invariante 6). Nenhum push (exclusivo do @devops).
- **Sem PII** em logs, eventos, fixtures e relatórios (invariante 7): os golden cases usam só números; nenhum nome, paciente ou identificador.
- **CSP (ITER-003/005):** nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo; a contagem de `style={{` em `web/src` não sobe.
- **Piso de cobertura não é rebaixado:** nenhum valor de `tests/coverage-floor.json` diminui; entradas **novas** (arquivos novos) entram em 95/90/100 com linha em `historico` do @qa.
- **Next.js 16:** antes de mexer em `page.tsx` com `cookies()`/`dynamic`, ler o guia relevante em `web/node_modules/next/dist/docs/` (`web/AGENTS.md`).
- **L1/L2:** não modificar `.aiox-core/core/` nem `constitution.md`.

## Dependências

- `ITER-006` no `main` (`4b4dc69`): `Field`, tokens de contraste, axe, harness de caracterização, piso de cobertura, `decimal-input.ts` e a decisão D1 (manter as calculadoras e homologar).
- **O dono**: assinatura dos golden cases, **conferência pessoal das fontes já informadas**, aprovação dos textos, decisões D-acesso, D-indexação, D-T1b e D-T4, assinatura do termo (todos gates da Onda D; nenhum trava A, B, C ou F).
- `CLIN-009` (vírgula decimal) é **absorvido** para a Reposição por esta story (AC20); as demais telas seguem na story própria do CLIN-009.
- Independente de `ITER-005.1`, `ITER-006.1` e `ITER-006.2`. Toca `FerramentasShowcase.tsx` e `ferramentas/page.tsx` apenas no cartão da Reposição; conflito possível com a `ITER-006.1` (hex/`style`) é textual e se resolve na ordem de merge.

## Critérios de aceitação

Cada AC indica a origem (checklist, plano, decisão do dono ou achado). Os marcados **[Dono]** são verificações humanas e **não** contam para o Done técnico, mas **bloqueiam a onda** indicada. Os demais são verificáveis por máquina.

### Onda A — os 9 artefatos por motor (`clinical-engine-revalidation-plan.md` §11; checklist §3). Pasta única: `docs/clinical/eletrolitos/`

Escopo dos artefatos: **potássio, bicarbonato, cálcio e fósforo IV** (motor `eletrolitos` versão `eletrolitos-1.0.0`). Magnésio consta em cada artefato **como "contido, fora do escopo"**, sem regra nem valor; a regra antiga de fósforo 0,045 ("grave") consta como **"pendente de fonte, não oferecida"**. Um teste (`web/tests/unit/homologacao-eletrolitos-docs.test.ts`, AC2 e AC6) confere que os 9 arquivos existem, têm os cabeçalhos exigidos, que **nenhum campo `[PREENCHER — DONO]` foi preenchido por agente** e que nenhuma fonte aparece como conferida sem marcação do dono.

1. **Artefato 1: especificação clínica versionada** (`docs/clinical/eletrolitos/01-especificacao-clinica.md`). Dado o código atual e as decisões do dono, quando o @dev redige, então o arquivo traz: versão `eletrolitos-1.0.0` e estado `blocked`; escopo (K⁺, HCO₃⁻, Ca²⁺, P IV < 1,5 mg/dL) e exclusões (Mg, P 0,045, Fluidoterapia, Dieta); **cada regra com `ruleId`** (ver Dev Notes: `ELE-K-01` a `ELE-K-06`, `ELE-HC-01` a `ELE-HC-04`, `ELE-CA-01` a `ELE-CA-03`, `ELE-P-01` a `ELE-P-05`, `ELE-GER-01` a `ELE-GER-03`) citando a decisão do dono (P1, P2, P3, bicarbonato, cálcio, resposta A) ou a fórmula/tabela do código (`arquivo:linha`) de onde vem; as regras de arredondamento **atuais** (potássio: `toFixed(2)` mL de KCl, `toFixed(1)` mEq, `toFixed(2)` mEq/L, `toFixed(3)` mEq/h e mEq/kg/h, `Math.floor` na taxa segura; bicarbonato 1 casa; cálcio volume 1 casa e Ca elementar inteiro em mg; fósforo 2 casas em mmol/h e mmol, `:123`) como **proposta a assinar**; a **comparação estrita** `taxa > teto` sobre o valor bruto com a ordem das operações fixada (D-T2); **inventário de todos os textos clínicos** exibidos (os de `:125-172`, `:238`, `:276`, `:294-295`, o disclaimer `:459-465` e os textos novos do P1, P2, P3 e do fósforo), cada um com estado `mantido`, `removido` ou `proposta — PENDENTE` (este último só vira `aprovado` por marcação do dono; AC28); os **limites de entrada** atuais do HTML preservados no parser e o fim do `step` (correção 1 do @po); e o **delta** do AC14. Origem: checklist §3 item 1; plano §11 item 1.
2. **Artefato 2: registro imutável de fontes** (`docs/clinical/eletrolitos/02-registro-de-fontes.md`). Dadas as fontes informadas pelo dono (resposta B), quando o @dev (com o @analyst) cria o arquivo, então ele traz **uma linha por regra** (`ruleId`) com **todos** os campos do plano §6 (`:179-194`); os campos que o dono informou (autoria, título, capítulo, páginas, obra, organizador, edição, editora, ano; para o fósforo, revista, mês/ano, figura 2, p. 908, seção de recomendações) são transcritos **literalmente** da resposta B; **todos os demais** (URL primária ou identificador, data de acesso ISO 8601, página/tabela exata da regra dentro do capítulo, unidade como publicada, checksum, aprovador e data, próxima revisão) ficam com o marcador literal `[PREENCHER — DONO]`; cada linha tem o campo **`Conferência do dono: PENDENTE`** e a nota "nenhum agente teve acesso às obras"; a reprodução australiana de 2024 aparece como **"citada, incompleta"**; a menção do intervalo 0,01–0,06 do DiBartola aparece como contexto informado pelo dono, **não** como fonte de regra; `sourceSetVersion` = `eletrolitos-fontes-PENDENTE`; **nenhuma referência do `REFS` de `ReposicaoEletroliticaCalculator.tsx:409-415` é copiada como fonte**. **[Dono]** marca a conferência (`CONFERIDA em AAAA-MM-DD`) e completa os campos; só então o `sourceSetVersion` recebe o identificador definitivo (Onda D). Origem: checklist §3 item 2; resposta B.
3. **Artefato 3: matriz de inputs, unidades canônicas, regras e bloqueios** (`docs/clinical/eletrolitos/03-matriz-inputs-regras-bloqueios.md`). Então o arquivo tabela, por motor, cada input (nome, unidade canônica, obrigatório/opcional, limites de entrada), cada regra e **cada condição de `blocked`** com `reasonCode`, incluindo: K⁺ ≥ 5,0 mEq/L (`ELE_K_HIPERCALEMIA`); alvo ≤ medido (`ELE_HC_SEM_DEFICIT`); produto de cálcio não reconhecido (`ELE_CA_PRODUTO_DESCONHECIDO`); fósforo sérico de 1,5 até < 3,0 mg/dL (`ELE_P_SEM_CALCULO_IV`, com a orientação de via oral do dono como `userMessage`); fósforo ≥ 3,0 mg/dL (`ELE_P_SEM_REGRA`, mensagem neutra sem texto clínico, **pendente do dono**); entrada ausente, malformada, não finita, negativa ou zero (`ELE_ENTRADA_INVALIDA`, D-T1a); e registra como `warning` (não bloqueia) o **aviso fixo** do P2 e os **avisos fixos do fósforo** (indicação clínica, faixa 0,01–0,03 e critério individual, nova dosagem após 6 h, contraindicação em oligúria/hipercalcemia). Origem: checklist §3 item 3; plano §3 e §4; resposta A.
4. **Artefato 4: golden cases e casos de borda para assinatura** (`docs/clinical/eletrolitos/04-golden-cases.md` e a fixture executável `web/tests/unit/support/homologacao/eletrolitos.golden.ts`). Então o documento reproduz a tabela "Golden cases propostos" desta story (inclusive os do fósforo) com ID, entradas, saída esperada, **regra que a produz** e a coluna "assinatura do dono" **PENDENTE** (nome/CRMV/data em branco); a fixture tem os mesmos casos, os mesmos IDs e **uma flag `assinado: false`** por caso. **[Dono]** assina. A implementação (Ondas B, C, F) anda sem a assinatura, mas nenhum caso é marcado "homologado" sem `assinado: true` e a Onda D não abre com caso `PENDENTE` (AC28). Origem: checklist §3 item 4; plano §5.2–5.5.
5. **Artefato 5: suíte automatizada e evidência** (`web/tests/unit/homologacao-eletrolitos.test.ts` e `docs/clinical/eletrolitos/05-evidencias-suite.md`). Então a suíte executa todos os golden cases e fronteiras contra o motor, os testes de propriedade do AC13 e os testes de interface do AC21, e o `05-evidencias-suite.md` registra comando, versão do Node, resultado e o **hash do pacote** (AC25) sobre o qual rodou. Origem: checklist §3 item 5.
6. **Artefato 6: matriz de rastreabilidade** (`docs/clinical/eletrolitos/06-matriz-rastreabilidade.md`). Então cada `ruleId` aparece com colunas `fonte → regra → código (arquivo:linha) → teste (arquivo e ID do caso) → interface (campo/texto)`, e um teste (`homologacao-eletrolitos-docs.test.ts`) falha se: um `ruleId` do motor não está na matriz; um `ruleId` da matriz não existe no código; um `ruleId` não tem teste. O arquivo traz ainda a tabela **"valor no código × o que conferir na obra"** (resposta B), uma linha por valor, com as colunas `valor no código (arquivo:linha)`, `o que conferir`, `fonte informada`, `resultado da conferência [PREENCHER — DONO]`, contendo **no mínimo**: (K) limites das faixas e limite superior exclusivo; KCl 20/15/10/7/5 mEq **por 250 mL** (= 80/60/40/28/20 mEq/L); a coluna 0,50/0,25/0,15/0,10/0,05 que o código usa como **teto de K⁺ em mEq/kg/h** (P3), com a pergunta explícita "a obra publica esta coluna como teto de K⁺ (mEq/kg/h) ou como velocidade máxima do fluido (mL/kg/h)?" (observação do dono sobre a reprodução de 2024); KCl 19,1% = 2,56 e 10% = 1,34 mEq/mL; (HC) qual déficit, coeficiente 0,3, alvo 14, frações 25% e 50%, NaHCO₃ 8,4% = 1 mEq/mL; (Ca) medida que aciona (o código **não tem** campo de cálcio medido), dose em mL/kg da solução a 10% (sal) × cálcio elementar, 9,3 e 27,2 mg de Ca/mL, tempos de infusão e dicas 0,5–1,5 / 0,1–0,2 mL/kg; (P) corte < 1,5 mg/dL, faixa 0,01–0,03 mmol/kg/h por 6 h, escolha 0,02. Origem: checklist §3 item 6; resposta B.
7. **Artefato 7: parecer de privacidade/LGPD** (`docs/clinical/eletrolitos/07-parecer-lgpd.md`). Então o parecer registra **com evidência (grep e leitura)** que a calculadora **não persiste nem transmite dado clínico**: sem `fetch`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon` no componente; `PostHogProvider.tsx:31-35` com autocaptura e pageview desligados; sem `action` no `<form>`; o que **é** tratado (sessão Supabase e `profiles.role` no gate de papel; log de acesso da hospedagem) e **a hipótese do envio nativo** (GET com valores na URL antes da hidratação) com a mitigação do AC22. Um guardrail (AC22) trava a ausência desses símbolos no componente. Conclusão esperada: "não há dado identificável; nenhum dado clínico persistido ou enviado". Origem: checklist §3 item 7; invariante 7.
8. **Artefato 8: termo de homologação** (`docs/clinical/eletrolitos/08-termo-de-homologacao.md`). Então o arquivo traz, com campos em branco e `Status: AGUARDANDO ASSINATURA`: versão do motor, `sourceSetVersion`, **commit** e **sha256 de cada arquivo do pacote** (ver AC25), data, escopo exato (K⁺, HCO₃⁻, Ca²⁺, P IV < 1,5 mg/dL a 0,02 mmol/kg/h por 6 h; **exclui** Mg, P 0,045, Fluidoterapia, Dieta), estado a liberar (`pilot`, ver D-acesso), a linha **"conferência pessoal das fontes: PENDENTE"** (o dono a troca por data), **as ressalvas/waivers** da seção "divergências entre o plano e as decisões do dono" (itens 1 a 6, uma linha cada, com "aceita: sim/não" e justificativa do dono), e o bloco de assinatura do checklist (`:62-63`): nome/CRMV, data, commit/versão, assinatura. **[Dono]** assina. Origem: checklist §3 item 8 e §4.
9. **Artefato 9: plano de monitoramento, incidente, suspensão imediata e rollback fail-closed** (`docs/clinical/eletrolitos/09-plano-monitoramento-rollback.md`). Então o arquivo define: o **mecanismo de suspensão do AC27** (arquivo/constante, como acionar, quem aciona, tempo esperado, como verificar); o canal de incidente (e-mail/contato do responsável: **[Dono]** informa; sem PII no repositório se for contato pessoal, usar referência ao cofre); critérios objetivos de suspensão (plano §9, `:263-279`); responsável por vigiar fontes; procedimento de rollback testado (AC27, AC31); e o **log permitido** (só `engineVersion`, `ruleId`, `reasonCode`, sem valor clínico; plano §4 `:79`). Origem: checklist §3 item 9; plano §9.

#### Tabela de golden cases propostos (para o dono assinar)

Convenções: peso 10 kg, taxa do fluido 50 mL/h, frasco 250 mL, KCl 19,1% (2,56 mEq/mL), salvo indicação. "Teto" é o `maxRate` da faixa (mEq/kg/h); "excede" = taxa entregue por kg **>** teto (semântica atual `>`: igual ao teto **não** excede). Opção A = reduzir a taxa do fluido (mL/h, `floor`); Opção B = mL de KCl para o frasco à taxa informada. Arredondamentos de exibição = os atuais (AC1). Coluna "assinatura do dono": **PENDENTE** em todas as linhas.

**Potássio: fronteiras de faixa (K⁺ mEq/L)**

| ID | K⁺ | Faixa (teto) | KCl no frasco (mEq) · mL KCl | Conc. no frasco (mEq/L) | Taxa entregue (mEq/h · mEq/kg/h) | Resultado | Opção A (mL/h) · B (mL) | Assinatura |
|---|---|---|---|---|---|---|---|---|
| ELE-G-K01 | 1,9 | < 2,0 (0,50) | 20 · 7,81 | 80,00 | 4,000 · 0,400 | dentro do teto | n/a | PENDENTE |
| ELE-G-K02 | 2,0 | 2,0–2,5 (0,25) | 15 · 5,86 | 60,00 | 3,000 · 0,300 | **excede** | 41 · 4,88 | PENDENTE |
| ELE-G-K03 | 2,5 | 2,5–3,0 (0,15) | 10 · 3,91 | 40,00 | 2,000 · 0,200 | **excede** | 37 · 2,93 | PENDENTE |
| ELE-G-K04 | 3,0 | 3,0–3,5 (0,10) | 7 · 2,73 | 28,00 | 1,400 · 0,140 | **excede** | 35 · 1,95 | PENDENTE |
| ELE-G-K05 | 3,5 | manutenção (0,05) | 5 · 1,95 | 20,00 | 1,000 · 0,100 | **excede** | 25 · 0,98 | PENDENTE |
| ELE-G-K06 | 4,9 | manutenção (0,05) | 5 · 1,95 | 20,00 | 1,000 · 0,100 | **excede** | 25 · 0,98 | PENDENTE |
| ELE-G-K07 | 4,99 | manutenção (0,05) | 5 · 1,95 | 20,00 | 1,000 · 0,100 | **excede** | 25 · 0,98 | PENDENTE |
| ELE-G-K08 | **5,0** | **bloqueado (P1)** | **sem dose** | n/a | n/a | `blocked` `ELE_K_HIPERCALEMIA` | n/a | PENDENTE |
| ELE-G-K09 | 8,0 | bloqueado (P1) | sem dose | n/a | n/a | `blocked` `ELE_K_HIPERCALEMIA` | n/a | PENDENTE |

**Potássio: teto graduado em cada faixa (K⁺ varia, 10 kg; taxa do fluido 10 mL/h, abaixo do teto)**

| ID | K⁺ | Teto | Taxa entregue (mEq/kg/h) | Resultado | Assinatura |
|---|---|---|---|---|---|
| ELE-G-K10 | 1,9 | 0,50 | 0,080 | dentro | PENDENTE |
| ELE-G-K11 | 2,0 | 0,25 | 0,060 | dentro | PENDENTE |
| ELE-G-K12 | 2,5 | 0,15 | 0,040 | dentro | PENDENTE |
| ELE-G-K13 | 3,0 | 0,10 | 0,028 | dentro | PENDENTE |
| ELE-G-K14 | 3,5 | 0,05 | 0,020 | dentro | PENDENTE |

**Potássio: igual ao teto não excede; logo acima excede (borda do `>`)**

| ID | K⁺ | Peso (kg) | Taxa do fluido (mL/h) | Taxa entregue (mEq/kg/h) | Teto | Resultado | Assinatura |
|---|---|---|---|---|---|---|---|
| ELE-G-K15 | 1,9 | 10 | 62,5 | 0,500 | 0,50 | **não excede** (igual) | PENDENTE |
| ELE-G-K16 | 1,9 | 10 | 63 | 0,504 | 0,50 | **excede**; A 62 mL/h; B 7,75 mL | PENDENTE |
| ELE-G-K17 | 2,0 | 12 | 50 | 0,250 | 0,25 | não excede (igual) | PENDENTE |
| ELE-G-K18 | 2,0 | 12 | 51 | 0,255 | 0,25 | **excede**; A 50 mL/h; B 5,74 mL | PENDENTE |
| ELE-G-K19 | 2,5 | 10 | 37,5 | 0,150 | 0,15 | não excede (igual) | PENDENTE |
| ELE-G-K20 | 3,0 | 14 | 50 | 0,100 | 0,10 | não excede (igual) | PENDENTE |
| ELE-G-K21 | 3,5 | 20 | 50 | 0,050 | 0,05 | não excede (igual) | PENDENTE |

Nota técnica sobre a borda (registrar em 01): a comparação `taxa > teto` em ponto flutuante é sensível (por exemplo, `0,06 × 41,666… / 10` fica em `0,24999999999999994`); os casos K17 a K21 foram escolhidos por darem igualdade **exata** no motor atual. A especificação deve fixar **como** a igualdade é decidida. **Padrão (correção do @po):** comparação estrita `>` sobre o valor bruto, com a ordem das operações do motor atual fixada no artefato 1 (um erro de arredondamento para cima conta como "excede", o lado conservador). Uma tolerância (por exemplo 1e-9) **relaxaria** o teto e só entra com decisão do dono (D-T2).

**Potássio: outros frascos e concentrações**

| ID | K⁺ | Peso (kg) | Fluido (mL/h) | Frasco (mL) · KCl | Faixa (teto) | KCl (mEq · mL) | Taxa (mEq/kg/h) | Resultado | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-K22 | 2,5 | 5 | 100 | 500 · 10% (1,34 mEq/mL) | 0,15 | 20 · 14,93 | 0,800 | **excede**; A 18 mL/h; B 2,80 mL | PENDENTE |
| ELE-G-K23 | 2,0 | 5 | 20 | 1000 · 10% (1,34 mEq/mL) | 0,25 | 60 · 44,78 | 0,240 | dentro | PENDENTE |

**Bicarbonato** (fórmula e alvo atuais; "alvo" vazio = 14 mEq/L)

| ID | HCO₃⁻ medido (mEq/L) | Peso (kg) | Alvo (mEq/L) | Déficit (mEq) | Dose 25% (mEq) | Dose 50% (mEq) | NaHCO₃ 8,4% (mL) | Resultado | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-B01 | 8 | 10 | vazio (14) | 18 | 4,5 | 9 | 18 | ok | PENDENTE |
| ELE-G-B02 | 13,9 | 10 | vazio (14) | 0,3 | 0,1 | 0,1 | 0,3 | ok (mostra o efeito do arredondamento a 1 casa) | PENDENTE |
| ELE-G-B03 | 8 | 4 | 20 | 14,4 | 3,6 | 7,2 | 14,4 | ok | PENDENTE |
| ELE-G-B04 | 6,5 | 3,3 | vazio (14) | 7,4 | 1,9 | 3,7 | 7,4 | ok (déficit bruto 7,425) | PENDENTE |
| ELE-G-B05 | 14 | 10 | vazio (14) | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_SEM_DEFICIT` (alvo = medido) | PENDENTE |
| ELE-G-B06 | 15 | 10 | vazio (14) | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_SEM_DEFICIT` (medido > alvo) | PENDENTE |
| ELE-G-B07 | 12 | 10 | 12 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_SEM_DEFICIT` (alvo digitado = medido) | PENDENTE |

**Cálcio** (fatores atuais: gluconato 10% = 9,3 mg Ca/mL; cloreto 10% = 27,2 mg Ca/mL)

| ID | Produto | Peso (kg) | Dose (mL/kg) | Volume (mL) | Ca elementar (mg) | Tempo de infusão (texto atual) | Resultado | Assinatura |
|---|---|---|---|---|---|---|---|---|
| ELE-G-C01 | gluconato 10% | 10 | 1,0 | 10 | 93 | "10–20 min (hipocalcemia) / 5–15 min (hipercalemia)" | ok | PENDENTE |
| ELE-G-C02 | cloreto 10% | 10 | 0,1 | 1 | 27 (27,2 bruto) | "10–20 min (apenas IV central)" | ok | PENDENTE |
| ELE-G-C03 | gluconato 10% | 4,2 | 0,5 | 2,1 | 20 (19,53 bruto) | idem C01 | ok | PENDENTE |
| ELE-G-C04 | cloreto 10% | 10 | 0,2 | 2 | 54 (54,4 bruto) | idem C02 | ok | PENDENTE |
| ELE-G-C05 | gluconato 10% | 10 | 1,5 | 15 | 140 (139,5 bruto; arredonda para cima) | idem C01 | ok | PENDENTE |
| ELE-G-C06 | produto ausente ou não reconhecido | 10 | 1,0 | n/a | n/a | n/a | `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (hoje usaria o fator do cloreto) | PENDENTE |
| ELE-G-C07 | cloreto 10% | 3 | 3,0 | 9 | 245 (244,8 bruto) | idem C02 | ok com o padrão (limite 0,1–3 para os dois produtos, como hoje); **muda se o dono limitar por produto** (pergunta 3 do fim) | PENDENTE |

**Fósforo IV** (resposta A do dono; fósforo sérico em mg/dL; peso 10 kg salvo indicação; taxa 0,02 mmol/kg/h × peso; duração 6 h; total = 0,02 × 6 × peso = 0,12 mmol/kg; exibição com 2 casas como o motor atual `:123`, proposta a assinar; em todo resultado `ok`, os avisos fixos: indicação clínica confirmada, faixa publicada 0,01–0,03 mmol/kg/h por 6 h e taxa individual como critério clínico, nova dosagem de P, Ca, K e Na após 6 h antes de continuar, contraindicação em oligúria/hipercalcemia)

| ID | P sérico (mg/dL) | Peso (kg) | Taxa (mmol/kg/h) | Taxa absoluta (mmol/h): bruto · exibido | Duração (h) | Total (mmol): bruto · exibido | Resultado | Assinatura |
|---|---|---|---|---|---|---|---|---|
| ELE-G-P01 | 1,4 | 10 | 0,02 | 0,2 · 0,2 | 6 | 1,2 · 1,2 | ok (logo abaixo do corte) | PENDENTE |
| ELE-G-P02 | **1,5** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV` (corte é "< 1,5": 1,5 não calcula); mensagem: considerar via oral; sem via oral, decisão clínica individual | PENDENTE |
| ELE-G-P03 | 2,9 | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV` (dentro da faixa 1,5–3,0) | PENDENTE |
| ELE-G-P04 | **3,0** | 10 | n/a | n/a | n/a | n/a | sem cálculo; **padrão** `blocked` `ELE_P_SEM_REGRA` com mensagem neutra sem texto clínico; **o texto depende da pergunta 4 do fim** (3,0 e acima) | PENDENTE |
| ELE-G-P05 | 1,0 | 4,2 | 0,02 | 0,084 · 0,08 | 6 | 0,504 · 0,5 | ok (total em 6 h com peso fracionado; mostra o arredondamento) | PENDENTE |
| ELE-G-P06 | 0,8 | 25 | 0,02 | 0,5 · 0,5 | 6 | 3 · 3 | ok (total em 6 h = 0,12 × 25) | PENDENTE |
| ELE-G-P07 | ausente | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (fósforo sérico é obrigatório; resposta A) | PENDENTE |

Propriedade (sem linha própria): **nenhuma entrada** produz taxa diferente de 0,02 mmol/kg/h nem o valor 0,045.

**Entradas inválidas** (D-T1a: contrato do plano §4 `:77`, entra por padrão; D-T1b: proposta do @sm, **pendente do dono, desligada por padrão**)

| ID | Entrada | Hoje | Com esta story | Assinatura |
|---|---|---|---|---|
| ELE-G-I01 | peso, K⁺, taxa do fluido, frasco, concentração, HCO₃⁻, dose ou fósforo **ausentes, zero ou malformados** (por exemplo "1,2,3") | `null` (nada acontece, sem mensagem); zero já é tratado como ausente (`!k`, `!w`) | `blocked` `ELE_ENTRADA_INVALIDA` com o campo em `missingOrInvalidFields` (D-T1a: só troca "nada" por mensagem) | PENDENTE |
| ELE-G-I02 | **valor negativo** ou não finito no motor (peso, K⁺, HCO₃⁻, dose, taxa) | dose/volume/taxa negativos (`ACHADO` `:280,611,699,781`); pela tela, o `min` do HTML já impede | `blocked` `ELE_ENTRADA_INVALIDA` (D-T1a; plano §4 `:77`) | PENDENTE |
| ELE-G-I03 | produto de cálcio diferente de `gluconato` e `cloreto` (só alcançável fora da tela, que oferece os dois) | usa o fator do cloreto | `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (D-T1a; plano §3 Cálcio) | PENDENTE |
| ELE-G-I04 | fora dos limites que **o navegador já impõe hoje** (K⁺ 0,5–8, peso 0,5–200, fluido 1–500, HCO₃⁻ 1–40, alvo 8–24, dose 0,1–3), por exemplo peso 201 | o navegador recusa o envio | **igual**: o parser recusa com erro no campo (preservação; correção 1 do @po). Mudar valores ou repetir no motor = D-T1b (pergunta 6 do fim) | PENDENTE |

### Onda B — motor, contrato e testes

10. **Contrato `ClinicalEngineResult<T>`.** Dado o plano §4 (`:50-80`), quando o @dev cria `web/src/lib/clinical/engine-result.ts`, então exporta o tipo exatamente como no plano (`status: "ok"` com `value`, `engineVersion`, `sourceSetVersion`, `reviewedRuleIds`; `status: "blocked"` com `reasonCode`, `userMessage`, `missingOrInvalidFields`) e dois construtores puros (`engineOk`, `engineBlocked`) com testes; **`blocked` não carrega resultado parcial, dose, sugestão numérica nem valor anterior**; `NaN`, infinito, negativo impossível, overflow e divisão por zero viram `blocked`. O arquivo entra no piso (95/90/100). Origem: P5 do checklist (`:31`); plano §4.
11. **Versões.** Então `web/src/lib/clinical/eletrolitos-versions.ts` exporta `ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.0.0'` e `ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'` (o segundo só muda na Onda D, quando o artefato 2 estiver preenchido; AC28 reprova a reativação com `PENDENTE`); toda saída `ok` carrega as duas versões e `reviewedRuleIds`. Mudar fórmula, tabela, coeficiente, limite, fonte ou arredondamento exige nova `engineVersion` (um teste congela os valores e hashes, AC25). Origem: plano §4 e §6.
12. **P1: hipercalemia.** Dado K⁺ ≥ 5,0 mEq/L, então `calcularPotassio` devolve `blocked` (`ELE_K_HIPERCALEMIA`) **sem nenhum campo de dose** (nem `kclMlToAdd`, nem opções A/B), inclusive com todos os outros campos válidos; K⁺ = 4,99 calcula; a constante `K_HIPERCALEMIA_BLOQUEIO_MEQ_L = 5.0` é exportada e **`K_TABLE` permanece byte a byte igual** (inclusive `max: 99` da última faixa, que passa a ser inalcançável; `CONSTANTES_ELETROLITOS` continua verdadeiro). Golden cases ELE-G-K07 a K09. Origem: P1 do dono.
13. **P3: tetos graduados.** Então `exceedsLimit` compara a taxa entregue por kg com o `maxRate` **da faixa encontrada** (`>` estrito sobre o valor bruto, sem tolerância; D-T2), e a "taxa segura" (Opção A) e o "KCl seguro" (Opção B) usam o mesmo `maxRate` no lugar do `0.5` fixo (`:55-57`); o `maxRate` aplicado aparece no resultado. Todos os golden cases do Potássio da tabela passam **com igualdade exata dos números** (e a regeneração pelo motor novo confere com a tabela da story; qualquer diferença **bloqueia** até o @dev e o dono reconciliarem). Golden cases ELE-G-K01 a K23. Origem: P3 do dono.
14. **Caracterização antiga substituída por golden sem perda de cobertura.** Dado `caracterizacao-eletrolitos.test.ts` (85 casos do comportamento antigo), então: (a) `eletrolitos.cases.ts` **não é editado** (permanece como linha de base congelada); (b) um teste novo `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` executa **todos os 39 + 15 + 13 casos** de potássio, bicarbonato e cálcio da linha de base contra o motor novo e exige, para cada um, ou "resultado numérico igual ao antigo" ou "mudou" **com o ID do caso numa lista explícita** classificada em `P1`, `P3` ou `D-T1a`, cada classe com a regra que a causa; um caso sem classificação reprova; a lista é o "delta" que o dono assina no artefato 1; (c) os testes "componente → função pura" de potássio, bicarbonato e cálcio (que dependem do componente antigo) são **removidos junto com o componente antigo** (Onda C) e substituídos pelos testes do AC21 sobre a mesma entrada; (d) os 9 + 9 casos de fósforo **antigo** e magnésio e seus testes (os dois caminhos) **continuam executando** contra o código contido (AC17), só com o caminho de importação atualizado, **sem alterar nenhum valor esperado** (o fósforo novo tem golden próprios, P01–P07, e não substitui essa linha de base); (e) `tests/coverage-floor.json` não tem valor rebaixado e a cobertura por arquivo dos motores é medida antes e depois (registrada no Dev Agent Record). Origem: ITER-004 (CLIN-001); decisão de não rebaixar o piso.
15. **Bicarbonato e cálcio "como estão" + contrato (D-T1a).** Então as fórmulas, o alvo padrão 14 (campo vazio), os 25% e 50%, os fatores 9,3 e 27,2 e os textos de infusão **não mudam** (golden B01 a B04, C01 a C07); o que muda é só o contrato e o tratamento de entrada que hoje não produz resultado válido (D-T1a, golden I01 a I03): `blocked` `ELE_HC_SEM_DEFICIT` (mensagem atual de `:81` mantida como `userMessage`), `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (produto diferente de `gluconato` e `cloreto`) e `blocked` `ELE_ENTRADA_INVALIDA` para ausente/zero/negativo/não finito/malformado (AC10). **Nenhum limite de entrada novo entra no motor por padrão**; os limites atuais ficam no parser (AC16). Limite de dose por produto, limites diferentes dos atuais ou limites no motor = **D-T1b, pendente do dono** (perguntas 3 e 6 do fim), implementados só com resposta registrada e nova `engineVersion`. Origem: decisão "reativar como estão"; plano §4 `:77`, §3 Cálcio.
16. **Parser puro do formulário.** Então `web/src/lib/forms/eletrolitos-form.ts` (padrão de `ira-form.ts`) lê os campos de texto com `readDecimalInput` (vírgula ou ponto; malformado é erro com a mensagem "Resultado não é válido", a mesma da decisão do dono para a IRIS, `ira-form.ts:20-21`), **aplica os mesmos `min`/`max` que o HTML impõe hoje** (K⁺ 0,5–8; peso 0,5–200; taxa do fluido 1–500 mL/h; HCO₃⁻ 1–40; alvo 8–24; dose de cálcio 0,1–3 mL/kg; valores lidos de uma constante única citando `ReposicaoEletroliticaCalculator.tsx:89-277` no comentário), recusando fora deles com erro no campo, **como o navegador faz hoje**; o campo novo de fósforo sérico (mg/dL, Onda F) só exige valor positivo (não existe limite atual a preservar e nenhum é inventado); chama o motor e devolve ou erros por campo ou o `ClinicalEngineResult`; testes cobrem "4,5", "4.5", "1,5", "0,5", "1e", "--5", "" e "1,2,3" nos campos de peso, K⁺, taxa, HCO₃⁻, alvo, dose e fósforo, e cada limite em `min`, `max`, logo abaixo e logo acima (golden I04). **Absorve o CLIN-009 para a Reposição.** Origem: CLIN-009; correção 1 do @po (preservação); plano §4 ("a interface não recalcula nem corrige resultados do motor").
17. **Magnésio e fósforo antigo contidos no código.** Então `calcularMagnesio`, o `calcularFosforo` **atual** (com `level` e 0,045) e os tipos `MagnesioRes`, `FosforoRes` saem de `reposicao-eletrolitica-calculator.ts` **sem mudar uma linha da lógica** para `web/src/lib/reposicao-eletrolitica-contida.ts` (linha de base congelada da caracterização; o 0,045 fica "pendente de fonte, não oferecido"); os subcomponentes `FosforoCalc` e `MagnesioCalc` atuais saem de `ReposicaoEletroliticaCalculator.tsx` **sem mudar o JSX** para `web/src/components/ferramentas/ReposicaoEletroliticaContida.tsx` (arquivo **não importado por nenhuma página**); os testes de caracterização de fósforo antigo e magnésio (os 2 caminhos, 18 casos) passam **com os mesmos valores esperados**; `tests/coverage-floor.json` ganha entrada **nova** para `reposicao-eletrolitica-contida.ts` em 95/90/100 com linha em `historico`; um guardrail novo (AC29) prova que **nenhuma página nem layout, indexável ou `noindex`**, direta ou transitivamente, alcança esses dois arquivos. O fósforo novo é **outra** função (`calcularFosforoIV`, AC32). Origem: P4 do dono (magnésio contido); resposta A (0,045 não oferecido).

### Onda C — interface construída e testada, página ainda contida

18. **Componente novo montável, página inalterada.** Dado o motor da Onda B, quando o @dev reescreve `ReposicaoEletroliticaCalculator.tsx`, então ele oferece **só três módulos** (potássio, bicarbonato, cálcio; o fósforo entra na Onda F como quarto); **a página `page.tsx` continua exatamente como hoje** (`ClinicalReviewNotice`, `noindex`, sem importar o componente) até o AC28; os guardrails atuais de contenção (`referencias-clinicas.test.ts:36-60,123-160`) continuam passando sem edição nesta onda. Origem: invariante 5; ondas sugeridas pelo dono.
19. **Magnésio e fósforo antigo fora da interface.** Então a interface **não tem aba, formulário, rótulo de dose, faixa nem número** de magnésio nem do fósforo antigo; a nota "Magnésio não está disponível nesta versão: permanece em revisão clínica." é **proposta de texto** (`proposta — PENDENTE` no inventário; sem aprovação, sai). Um teste prova que o HTML renderizado do componente (todos os módulos) não contém "mEq/kg/dia", "MgSO", "KH₂PO₄", "0,045", "Grave", "Moderada" nem as faixas "0,75–1,0", "0,15–0,3", "1,0–2,0", "0,03–0,06", "0,01–0,06". Origem: P4 do dono; resposta A.
20. **`Field`, vírgula decimal e região viva.** Então todos os campos usam `Field` de `@/components/ui/Field` (rótulo, dica, erro, `aria-describedby`, `aria-invalid`), como `type="text"` com `inputMode="decimal"`, leitura por `readDecimalInput` (AC16); o formulário usa `FormErrorSummary` + `useFormErrorFeedback(formRef)` com foco no primeiro campo inválido (padrão `IRACalculator.tsx:219-282`); o resultado, o bloqueio e o aviso ficam em região `aria-live="polite"` montada desde o primeiro render; **nenhuma ação clínica depende só de cor** (o bloqueio e o "excede" têm texto e ícone); `field-e-graficos.test.ts:31-38,66-73` é atualizado: na exceção nominal, `ReposicaoEletroliticaCalculator.tsx` é **trocado** por `ReposicaoEletroliticaContida.tsx` (que continua no harness, com `Field` local e sem `ui/Field`; a lista continua com 3 itens e não é ampliada), Fluidoterapia e Dieta ficam, e a Reposição passa a constar entre os formulários que exigem `Field` + `FormErrorSummary` (`MIGRATED_FORMS`, `:75-80`). Origem: CLIN-009; ITER-005 AC7–AC9; plano §10 `:310-318`.
21. **Interface não recalcula nem corrige o motor; textos revisados.** Então o componente só formata o resultado do motor com as regras de arredondamento do artefato 1; os textos "Protocolo seguro", "Duas opções seguras", "PROTOCOLO REAJUSTADO" e "Limite absoluto: 0,5 mEq/kg/h" **deixam de existir** (o teto exibido é o `maxRate` da faixa; os rótulos viram, por proposta a aprovar, "Dentro do teto da faixa (x mEq/kg/h)" e "Acima do teto da faixa (x mEq/kg/h): ajuste uma das opções"); o **aviso fixo do P2** aparece junto de **toda** dose de potássio (proposta de texto, usando as palavras do dono: "Antes de administrar potássio, confira a diurese (ausência de oligúria/anúria) e a função renal do paciente."); o resultado mostra `engineVersion` e `sourceSetVersion`; **qualquer mudança de campo, módulo ou produto limpa o resultado anterior** (plano §10 `:316`); o texto "Indicação: pH < 7,1 ou HCO₃⁻ < 12 mEq/L" é mantido **apenas se o dono o aprovar** como texto informativo (pergunta 5 do fim; sem ele o cálculo continua o mesmo). **Todo texto novo ou reescrito** (bloqueio do P1, aviso do P2, rótulos do teto, mensagens do fósforo) entra no inventário como `proposta — PENDENTE` e só vai ao ar aprovado (AC28). Testes unitários do parser + apresentação (puros, sem DOM) cobrem cada texto e cada limpeza de estado. Origem: P2 do dono; plano §10.
22. **Privacidade da interface.** Então um guardrail novo lê o componente e `eletrolitos-form.ts` e **falha** se aparecerem `fetch(`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon`, `document.cookie` ou `<form ... action=`; e o botão de envio permanece `disabled` até a hidratação (estado `pronto` definido em `useEffect`) **ou** o formulário impede o envio nativo por outro meio provado, de modo que valores digitados nunca vão para a URL (mitigação da hipótese do artefato 7). Origem: invariante 7; checklist §3 item 7.
23. **Semântica de abas e contraste.** Então as abas têm `role="tablist"`/`role="tab"`/`aria-selected` e navegação por setas **ou** são botões com `aria-pressed` (decisão do @ux-design-expert registrada no Dev Agent Record); os emojis decorativos saem ou ficam `aria-hidden`; nenhum `style={{` novo; os 6 testes `iter005-contraste-*.test.ts` continuam verdes e, se o componente usar classes de fundo ou texto fora das tabelas existentes, a tabela do teste é estendida (mesma força). Origem: ITER-005; `docs/ux/especificacao-contraste-e-field.md`.
24. **Prova de interface (limite honesto).** Então: (a) testes unitários do AC21 cobrem a lógica de interface; (b) um spec E2E novo `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` (grupo `authenticated-local`, **dormente** neste ambiente) cobre, com usuário sintético vet, os fluxos K⁺ 2,0 (excede), K⁺ 5,0 (bloqueio), bicarbonato bloqueado, cálcio, fósforo 1,4 (resultado com os avisos) e 1,5 (sem cálculo), a digitação de "4,5" e "1,5", a região viva e o **axe com 0 violações nos estados com resultado nos dois temas**; (c) **neste ambiente só se prova por máquina o estado bloqueado do gate** (cenário `reposicao-bloqueada` em `a11y-scenarios.ts`, 2 temas) e o HTML do componente por testes unitários; a execução do (b) fica como **[Dono/@qa]** com o stack local (ou à mão, com sessão vet) antes da Onda D. Se o dono escolher acesso **público** em D-acesso, (b) passa para o grupo `public` e roda aqui. Origem: restrição de prova (Contexto); ITER-005 AC22.

### Onda D — reativação (gate **[Dono]**: termo assinado e fontes conferidas)

Só começa quando: Ondas A, B, C e F com saída registrada (ou F cortada, ver AC32); AC2 com **todas** as linhas `Conferência do dono: CONFERIDA em …` e sem `[PREENCHER — DONO]` (ou com ressalva assinada no termo para o campo que a obra impressa não tem); AC4 sem `PENDENTE`; inventário de textos do AC1 sem `proposta — PENDENTE`; D-acesso e D-indexação respondidas; AC8 assinado; `sourceSetVersion` definitivo; e (se o acesso for gateado) AC24(b) executado. **Se a conferência mudar qualquer valor do código** (por exemplo, a coluna de tetos do potássio), a Onda D não abre: a mudança vira nova `engineVersion`, novos golden assinados e nova rodada de B/C, decidida pelo @po no Change Log.

25. **Pacote assinado = pacote testado.** Dado o termo assinado, então `web/scripts/hash-pacote-homologacao.mjs` (novo) imprime o sha256 de: `01-especificacao-clinica.md`, `03-matriz-inputs-regras-bloqueios.md`, `04-golden-cases.md`, `eletrolitos.golden.ts`, `reposicao-eletrolitica-calculator.ts`, `engine-result.ts`, `eletrolitos-versions.ts`, `eletrolitos-form.ts` e `ReposicaoEletroliticaCalculator.tsx`; o termo registra esses hashes, o commit e a data; `05-evidencias-suite.md` registra que a suíte rodou sobre esses hashes. Origem: plano §10 `:294,308` ("assinou o mesmo hash/versão do pacote").
26. **Acesso (D-acesso; recomendação: `VetOnlyGate`, estado `pilot`; vale a opção que o dono escolher, ver Decisões).** Com `VetOnlyGate`, então `page.tsx` monta `<VetOnlyGate initialStatus={serverStatus}>{serverStatus === 'allowed' ? <ReposicaoEletroliticaCalculator /> : null}</VetOnlyGate>` com `export const dynamic = 'force-dynamic'`; a função de papel do servidor é **extraída** de `injuria-renal-aguda/page.tsx:29-52` para `web/src/lib/ferramentas/vet-gate-status.ts` (com teste; a página da IRA passa só a importá-la, **sem mudar comportamento**; `iter005`/`clin009` e o E2E da IRA continuam verdes); a autorização é **por `profiles.role` do papel `vet`/`admin` como a IRA já faz** (esta é a regra de gate de ferramenta, **não** autorização de dado clínico por clínica, que não se aplica: a calculadora não lê dado de clínica). Origem: padrão da IRA; restrição de prova.
27. **Mecanismo de suspensão imediata, fail-closed (artefato 9).** Então existe **um único interruptor versionado**: `web/src/lib/clinical/eletrolitos-state.ts` exporta `ELETROLITOS_ESTADO: 'blocked' | 'pilot' | 'released' | 'suspended'` (hoje `'blocked'`; vira `'pilot'` na Onda D). A página e o motor leem **só essa constante**: com qualquer valor ≠ `'pilot'`/`'released'`, a página renderiza `ClinicalReviewNotice` (sem montar o componente) e o motor devolve `blocked` (`ELE_SUSPENSO`) para qualquer entrada, **inclusive se a página já estiver carregada** (o motor checa a constante a cada chamada; plano §9 `:281`: "nem continuar disponível apenas porque a falha ocorreu depois do carregamento"). Suspender = trocar a constante para `'suspended'` e fazer deploy (rollback fail-closed = reverter o commit de reativação). Testes: cada estado ≠ pilot/released bloqueia **todos** os golden cases; o guardrail AC28 liga o estado ao termo. **Limite declarado (registrar no artefato 9):** o interruptor exige novo deploy; um interruptor sem deploy (variável de ambiente lida no servidor) é uma **alternativa a decidir** (pergunta 10 do fim), com o custo de abrir configuração em produção (invariante 6). Origem: checklist §3 item 9; plano §2 e §9.
28. **Guardrail de liberação (fail-closed no CI).** Então um teste novo `web/tests/unit/guardrails/homologacao-liberacao.test.ts` falha se, **e só se**, a página da Reposição deixou de conter `ClinicalReviewNotice` ou `ELETROLITOS_ESTADO` ≠ `'blocked'` **e** qualquer uma destas for falsa: `08-termo-de-homologacao.md` com `Status: ASSINADO`, nome/CRMV e data preenchidos; versão do termo = `ELETROLITOS_ENGINE_VERSION`; `sourceSetVersion` sem `PENDENTE`; hashes do termo = hashes calculados na hora (AC25); `04-golden-cases.md` sem nenhuma linha `PENDENTE`; `02-registro-de-fontes.md` sem `[PREENCHER — DONO]` e sem `Conferência do dono: PENDENTE`; `06-matriz-rastreabilidade.md` sem `[PREENCHER — DONO]` na tabela de conferência; `01-especificacao-clinica.md` sem `proposta — PENDENTE` no inventário de textos; termo sem "conferência pessoal das fontes: PENDENTE". Antes da Onda D o teste passa por a página estar contida. Mutações (Dev Agent Record): cada condição falsa isolada faz o teste falhar. Origem: invariante 5; plano §2 (sem transição automática).
29. **Fluidoterapia, Dieta, Mg e P provadamente contidos.** Então `referencias-clinicas.test.ts` é editado **sem enfraquecer**: (a) `containedTools` (`:38-52`) perde a Reposição e mantém Fluidoterapia e Dieta; (b) `CONTAINED_ROUTES` (`:66`) e a lista `forbidden` (`:125-131`) passam a ter: `lib/fluidoterapia-calculator.ts`, `FluidoterapiaCalculator.tsx`, `DietaRenalCalculator.tsx`, **`lib/reposicao-eletrolitica-contida.ts` e `ReposicaoEletroliticaContida.tsx`**; (c) um teste novo, varrendo **todas** as páginas e layouts de `src/app` (indexáveis **e** `noindex`; o filtro atual `:136-139` não serve para isso), afirma que **a única página** que alcança `lib/reposicao-eletrolitica-calculator.ts` e `ReposicaoEletroliticaCalculator.tsx` é `app/ferramentas/reposicao-eletrolitica/page.tsx` e que **nenhuma** alcança `reposicao-eletrolitica-contida.ts` nem `ReposicaoEletroliticaContida.tsx`; (d) o teste de sitemap mantém Fluidoterapia, Dieta **e a Reposição** fora (D-indexação: padrão fora); (e) mutações: reintroduzir um import de `ReposicaoEletroliticaContida` ou de `FluidoterapiaCalculator` em qualquer página faz o teste falhar (registrar no Dev Agent Record). Origem: P5 do dono.
30. **Página, cartões, sitemap e E2E.** Então: `page.tsx` perde `ClinicalReviewNotice` **apenas** nesta onda (o texto de contenção "Em revisão clínica" da página vira o cabeçalho da ferramenta), mantendo o `ilha-clara`, `Header` e `Footer`; **`robots: { index: false, follow: true }` permanece** durante o piloto (D-indexação, padrão conservador; só sai com resposta do dono registrada); os cartões de `ferramentas/page.tsx:76-87` e `FerramentasShowcase.tsx:88-97` passam de "Em revisão / Ver status" para o acesso real ("Login vet"); `sitemap.ts` **não** inclui a Reposição nesta story; `tools-functional.spec.ts` (`:15-19,41-42,312-318`) e `seo-metadata.spec.ts` (`:26,43-60`) são ajustados (o `noindex` da Reposição continua verificado enquanto D-indexação não mudar): "Em revisão" e "Ver status" passam de 3 para **2**, "Login vet" de 1 para **2**, a Reposição sai de `clinicalReviewRoutes` e entra em `professionalToolRoutes` (estado bloqueado do gate), e Fluidoterapia e Dieta **continuam** nos testes de contenção; `a11y-scenarios.ts:273` troca `contida-reposicao-eletrolitica` por `reposicao-bloqueada` (heading "Acesso restrito a profissionais" ou "Não foi possível validar seu acesso", como `ira-bloqueada`), 2 temas, **0 violações**. Origem: invariante 5; D-acesso.
31. **Rollback e suspensão testados.** Então um teste unitário (e o E2E do estado bloqueado) prova: com `ELETROLITOS_ESTADO = 'suspended'` a página mostra a contenção e o motor bloqueia tudo (AC27); o procedimento do artefato 9 é executado **em local** (trocar a constante, rodar `npm test` e `npm run build`, conferir o HTML) e o resultado vai ao Dev Agent Record. **[Dono]** confirma o canal de incidente e o responsável de plantão. Origem: plano §10 `:327,338`.

### Onda F — fósforo IV (**liberada**: D-fósforo resolvida pela resposta A; depois da C e antes da D; página ainda contida)

32. **Fósforo IV pela regra do dono.** Dado a resposta A e os artefatos da Onda A já com o fósforo (regras `ELE-P-01` a `ELE-P-05`, golden P01 a P07), então: (a) `calcularFosforoIV({ fosforoSericoMgDl, pesoKg })` em `reposicao-eletrolitica-calculator.ts`, no contrato `ClinicalEngineResult`, com as constantes exportadas `FOSFORO_CORTE_IV_MG_DL = 1.5`, `FOSFORO_TAXA_MMOL_KG_H = 0.02`, `FOSFORO_DURACAO_H = 6` e `FOSFORO_FAIXA_PUBLICADA_MMOL_KG_H = [0.01, 0.03]` (só para exibição); fósforo **< 1,5** → `ok` com taxa por kg (0,02 mmol/kg/h) e taxa absoluta (mmol/h) em **campos distintos** (plano P-01/P-02), duração 6 h e total em mmol, valores brutos; **1,5 ≤ P < 3,0** → `blocked` `ELE_P_SEM_CALCULO_IV` com a orientação de via oral do dono; **P ≥ 3,0** → `blocked` `ELE_P_SEM_REGRA`, mensagem neutra **sem texto clínico novo** (padrão até a pergunta 4 do fim); fósforo ausente/inválido → `ELE_ENTRADA_INVALIDA`; estado suspenso → `ELE_SUSPENSO`; (b) **nenhum** caminho produz 0,045, "grave", "moderada", produto, diluição ou mL (padrão até a pergunta 8 do fim); (c) a interface ganha o módulo **Fósforo** com o campo "Fósforo sérico (mg/dL)" (`Field`, vírgula decimal, AC16/AC20) e peso; o resultado `ok` mostra, junto e sempre, os **4 avisos fixos** do dono (indicação clínica confirmada; faixa publicada 0,01 a 0,03 mmol/kg/h por 6 h e taxa individual como critério clínico; nova dosagem de fósforo, cálcio, potássio e sódio após as 6 h antes de decidir pela continuidade; contraindicação em paciente oligúrico ou hipercalcêmico, **só aviso, sem bloqueio e sem checkbox**), com redação no inventário como `proposta — PENDENTE`; (d) a função entra na cobertura do arquivo (95/90/100 mantido) e nos testes de suspensão (AC27, AC31) e de privacidade (AC22); (e) golden P01 a P07 passam com igualdade exata e a propriedade "nenhuma taxa ≠ 0,02" passa. **Regra de corte (decisão do @po):** se, ao abrir a Onda D, a Onda F não tiver saída registrada ou o dono quiser reativar sem o fósforo, o AC32 vai para `HOMOL-001.1` (Change Log), o módulo não é montado e a D segue com K⁺, HCO₃⁻ e Ca²⁺. Origem: resposta A do dono.

### Invariantes, gates e fechamento

33. **Invariantes e segurança.** Nenhuma migration; `supabase/` e `supabase/migrations*`/`tests*` com diff vazio; nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo (contagem antes/depois em `web/src`); diff vazio nos arquivos de Fluidoterapia e Dieta (lista da seção Restrições); nenhum deploy; nenhuma PII em fixtures, logs e relatórios; o único consumidor de service role continua sendo o que já era (a story não adiciona nenhum). Origem: `.claude/CLAUDE.md`, invariantes 1 a 7.
34. **Gates verdes e piso.** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso: nenhum escopo cai abaixo de `tests/coverage-floor.json`; motor da Reposição ≥ 95/90/100; arquivos novos de `src/lib` ≥ piso do escopo e, os nomeados, 95/90/100 com linha em `historico`), `npm run build`, `npm run check:predeploy` (ou os mesmos passos com a ressalva do Chromium do ambiente, como na `ITER-006`) e `npm run check:migrations` verdes em `web/`; E2E grupo `public` verde com a mudança de contagens do AC30; `docs/STATUS.md` e `docs/README.md` atualizados (story, pasta `docs/clinical/eletrolitos/`, estado do motor, `main`); `graphify update .` ao fim. O CI remoto fica verde **depois** do push do @devops, com confirmação do dono. Origem: gate de saída de `.claude/CLAUDE.md`.
35. **QA gate.** `@qa *qa-gate` reexecuta os gates, confere com evidência AC1 a AC35 (AC32 salvo se cortado para `HOMOL-001.1`; AC2, AC4, AC8 e AC24(b) são **[Dono]**/dormentes e registrados como tal), faz a revisão manual no lugar do CodeRabbit (nenhuma regra clínica sem origem na decisão do dono ou no código existente; golden cases = motor; textos do inventário; contenção das outras três; guardrails não enfraquecidos), roda **mutações** (ver Testing) e registra o veredito e as limitações (axe dos estados com resultado só em grupo autenticado). Origem: comando da sprint.

## Decisões

| # | Decisão | Quem decide | Recomendação conservadora | Onde registrar | Bloqueia |
|---|---|---|---|---|---|
| ~~D-fósforo~~ | Limite sérico e taxa do fósforo | Dono | **Resolvida em 2026-12-03** (resposta A): < 1,5 mg/dL, 0,02 mmol/kg/h por 6 h; 0,045 não oferecido | Seção "Respostas do dono depois do draft" | — |
| **D-acesso** | Calculadora **pública** ou atrás de `VetOnlyGate` | **Dono** (pergunta 9 do fim) | **`VetOnlyGate` (papel `vet`/`admin`), estado `pilot`.** As duas opções cumprem o pedido do dono de "manter as calculadoras ativas" (resposta D1 da `ITER-006`, sobre não excluir); a diferença é **para quem** e **o que se prova por máquina**. Custos abaixo | Termo (AC8) e Dev Agent Record | Onda D (AC26) |
| **D-indexação** | Tirar o `noindex` e/ou pôr a Reposição no `sitemap.ts` | **Dono** (pergunta 9 do fim) | **Manter `noindex` e fora do sitemap durante o piloto** (correção 4 do @po: não há ordem do dono para tirar o `noindex`); indexar é decisão posterior, com o motor em `released` | Termo | Onda D (AC30) |
| **D-T1a** | Contrato: entrada ausente, zero, malformada, negativa ou não finita e produto de cálcio desconhecido viram `blocked` com mensagem | @po (técnica) | **Entra por padrão**: exigido pelo plano §4 `:77`; hoje essas entradas dão "nada" ou dose negativa (nunca um resultado clínico válido); nenhuma entrada válida muda de resultado. O dono toma ciência no artefato 1 | Artefatos 1 e 3 | Onda B (AC15) |
| **D-T1b** | Limites de entrada **diferentes** dos que o navegador impõe hoje, limites repetidos no motor, limite de dose de cálcio por produto, limite para o fósforo sérico | **Dono** (perguntas 3 e 6 do fim) | **Desligado por padrão**: o parser só preserva os `min`/`max` atuais (correção 1). Qualquer mudança entra com resposta registrada e nova `engineVersion` | Artefatos 1 e 3, termo | Onda D (só se respondida) |
| D-T2 | Como a igualdade ao teto é decidida em ponto flutuante | @architect (com @dev); tolerância só com o dono | **Comparação estrita `>` sobre o bruto**, ordem das operações fixada no artefato 1 (correção 3: tolerância relaxa o teto) | Artefato 1 | AC13 (borda) |
| D-T3 | Onde fica a função de papel do servidor | @architect | Extrair para `src/lib/ferramentas/vet-gate-status.ts` (a IRA importa), em vez de duplicar | Dev Agent Record | AC26 |
| D-T4 | Interruptor da suspensão: constante versionada (exige deploy) × variável de ambiente (sem deploy) | **Dono** (pergunta 10 do fim) | Constante versionada (nenhuma configuração nova em produção; invariante 6) | Artefato 9 | AC27 |
| D-T5 | Como provar o axe dos estados com resultado se a página é gateada | @qa + @architect | Spec no grupo `authenticated-local` + execução [Dono/@qa] antes da Onda D; estado bloqueado no `public` | Dev Agent Record | AC24 |

**Custo de cada opção de D-acesso (para o dono decidir):**

| | **A. `VetOnlyGate` (recomendada)** | **B. Pública** |
|---|---|---|
| Quem usa | Só quem entra com conta de papel `vet`/`admin` (como a IRA hoje); visitante sem conta vê "Acesso restrito a profissionais" | Qualquer visitante, inclusive tutores |
| Dose prescritiva (mL de KCl, NaHCO₃, cálcio; mmol de fosfato) | Só para profissionais | Exposta a leigos |
| Aderência ao plano | Cumpre plano §2 (`pilot` = "papel e ambiente aprovados") e §10 `:337` | Diverge: vira ressalva assinada no termo |
| Prova por máquina neste ambiente | Só o estado bloqueado (axe e E2E `public`); os estados com resultado exigem o spec autenticado (grupo dormente: stack local com Docker) ou teste à mão com sessão vet **antes** da Onda D (AC24 b) | Todos os estados provados agora pelo E2E e axe do grupo `public` |
| Trabalho | Extrair `vet-gate-status.ts`, página `force-dynamic` com cookies (AC26) | Menor (sem gate) |
| Reversão | Passar a pública depois exige novo termo | Fechar depois exige novo termo; o que foi exposto não volta |

**Perguntas ao dono:** lista única no fim da story ("Perguntas ao dono ainda abertas"). As perguntas Q1 a Q10 do draft foram **consolidadas** lá; Q2 (fósforo) e a parte de Q1 sobre quais obras foram **respondidas** em 2026-12-03.

## Definição de pronto

- AC1 a AC35 atendidos e evidenciados no Dev Agent Record (saídas dos gates, regeneração dos golden cases pelo motor e comparação com a tabela, tabela de mutações, medição de cobertura por arquivo antes/depois, contagem de `style={{`); AC32 salvo se cortado para `HOMOL-001.1` pela regra do próprio AC.
- **[Dono]** conferência das fontes (AC2/AC6), golden assinados (AC4), textos aprovados (AC1) e termo assinado (AC8) cumpridos **antes da Onda D**; a reativação sem eles é impossível por máquina (AC28). Se o dono não responder, a story fecha **sem** a Onda D (Status `Done` parcial pelo @po, com a Onda D em `HOMOL-001.1`) e a página segue contida: o gate protege o estado.
- Fluidoterapia e Dieta com diff vazio e provadamente contidas; magnésio e fósforo antigo (0,045) inalcançáveis a partir de qualquer página.
- Nenhum deploy; nenhum push feito pelo executor. `@qa *qa-gate` com PASS, CONCERNS ou WAIVED.

## Fora de escopo

- **Fluidoterapia e Dieta renal** (decisão P5): nenhuma mudança, inclusive de texto e de `Field`.
- **Magnésio** (contido por decisão) e a regra antiga de fósforo **0,045 mmol/kg/h** (pendente de fonte, não oferecida); produto, diluição e mL do fosfato (até resposta do dono); qualquer regra para fósforo ≥ 3,0 mg/dL além de "não calcular".
- Medida sérica de cálcio como gatilho do cálculo (se a conferência do dono exigir, é regra nova em outra versão do motor).
- Mudar qualquer fórmula, valor, tabela, fator ou texto clínico além do que as decisões do dono determinam; escolher fontes; interpolar faixas.
- Dados de paciente, prontuário, persistência, exportação ou integração com o Lab (o CTA para `/lab` do componente atual `:473` é revisto no inventário de textos; não se cria integração).
- Corrigir o CLIN-009 nas demais telas (IRA, controle de peso, `PacienteForm`, Fluidoterapia, Dieta); `REL-005`, `ITER-005.1`, `ITER-006.1`, `ITER-006.2`.
- Banco, migrations, Edge Functions, deploy, variáveis de ambiente de produção, telemetria clínica (qualquer telemetria exige parecer próprio).

## CodeRabbit Integration

> **CodeRabbit Integration**: não disponível neste ambiente (a CLI só roda em WSL). **Revisão por @qa**, manual, em QA Results, com foco em: origem de cada regra (decisão do dono ou código existente), golden cases iguais ao motor, textos do inventário, contenção das três outras ferramentas, guardrails não enfraquecidos, ausência de PII e de dado clínico persistido.

**Story Type Analysis**
- **Primary Type**: Clinical governance / Backend lógico (motor clínico puro) + Frontend.
- **Secondary Type(s)**: Security/Privacy (LGPD, gate por papel), Accessibility (axe, `Field`), Documentation (9 artefatos).
- **Complexity**: Alta (L).

**Specialized Agents**
- Primário: @dev (motor, interface, testes, redação técnica), @qa (suíte, matriz, mutações, gate).
- Consulta: @analyst (registro de fontes), @ux-design-expert (texto e semântica), @architect (D-T2, D-T3, D-T5), @po (validação, cortes), @devops (push), **dono** (todas as decisões e as assinaturas).

**Quality Gates (manuais, sem CodeRabbit)**
- [ ] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada onda; golden cases regenerados; diff vazio nas contidas.
- [ ] Pre-PR (@devops): `build`, `check:predeploy`, mutações do guardrail de liberação, ausência de PII.
- [ ] Pre-Deployment: **não se aplica** nesta story (sem deploy); qualquer publicação exige runbook e confirmação do dono (invariante 6).

**Self-Healing Configuration**: não aplicável; ciclo equivalente = QA Loop do @qa (máx. 5 iterações).

**Focus Areas**: nenhuma regra inventada; assinatura antes da reativação; fail-closed em estado, versão e entrada; Fluidoterapia e Dieta contidas.

## Tasks / Subtasks

Ordem: **A → B → C → F → D**. A, B, C e F estão **liberadas** (técnicas; a página segue contida); D é **condicionada ao dono**. Uma onda só começa quando o critério de saída da anterior está no Dev Agent Record. Commits pequenos e reversíveis.

### Onda A — artefatos documentais e golden cases para assinatura (@dev + @qa; @analyst para a 02)
**Saída:** AC1 a AC9 como **rascunho assinável**; gate **[Dono]** de assinatura dos golden cases (AC4).
- [ ] A0. Ler `web/node_modules/next/dist/docs/` só se for tocar `page.tsx` (não é desta onda); rodar `graphify update .` e `graphify affected "calcularPotassio()"` para o raio de impacto (e grep, porque o harness é cego ao `graphify`)
- [ ] A1. Regenerar a tabela de golden cases com um script **fora do repositório** aplicando fórmulas + decisões, conferir com os valores desta story (AC4)
- [ ] A2. Criar `docs/clinical/eletrolitos/01` a `09` com cabeçalhos e campos (AC1 a AC9); `02` com `[PREENCHER — DONO]`; `08` com `AGUARDANDO ASSINATURA`
- [ ] A3. `homologacao-eletrolitos-docs.test.ts` (existência, cabeçalhos, `[PREENCHER — DONO]` não editado, matriz × `ruleId`) — o teste de `ruleId` × código só vira obrigatório na Onda B
- [ ] A4. Entregar ao dono: tabela de golden cases (com P01–P07), a tabela de conferência do artefato 6 e a lista "Perguntas ao dono ainda abertas"
- [ ] **[Dono]** conferir as fontes, assinar os golden cases e responder as perguntas (não trava B, C e F; trava D)

### Onda B — motor, contrato, caracterização e testes (@dev + @qa; liberada depois da A; não espera a assinatura)
**Saída:** AC10 a AC17.
- [ ] B1. `clinical/engine-result.ts`, `eletrolitos-versions.ts`, `eletrolitos-state.ts` (`'blocked'`) com testes (AC10, AC11, AC27 parte do estado)
- [ ] B2. `calcularPotassio` (P1, P3, contrato), bicarbonato e cálcio (contrato + D-T1a; **sem** D-T1b), com `ruleId`s (AC12, AC13, AC15)
- [ ] B3. Mover Mg e o fósforo antigo sem mudar lógica (`reposicao-eletrolitica-contida.ts`), ajustar imports dos testes antigos e do `coverage-floor.json` (entrada nova) (AC17)
- [ ] B4. `eletrolitos-form.ts` (CLIN-009) com testes de vírgula e dos limites atuais preservados (AC16)
- [ ] B5. `homologacao-eletrolitos.test.ts` (golden, fronteiras, propriedades) e `caracterizacao-eletrolitos-delta.test.ts` com a lista classificada (AC13, AC14); medir cobertura por arquivo antes/depois
- [ ] B6. Preencher `03`, `05` (rascunho), `06` e fechar o teste de `ruleId` × código

### Onda C — interface construída e testada; página ainda contida (@dev + @ux-design-expert + @qa)
**Saída:** AC18 a AC24.
- [ ] C0. Spike do @architect/@qa: confirmar a via de prova do axe dos estados com resultado (D-T5)
- [ ] C1. Reescrever o componente (3 módulos, `Field`, resumo, região viva, textos, versões, limpeza de estado, aba semântica); mover `FosforoCalc`/`MagnesioCalc` para `ReposicaoEletroliticaContida.tsx` (AC17, AC18 a AC23)
- [ ] C2. Guardrail de privacidade e de ausência de Mg/P (AC19, AC22); atualizar `field-e-graficos.test.ts` (AC20)
- [ ] C3. Spec `reposicao-eletrolitica-autenticado.spec.ts` (grupo `authenticated-local`) e registro em `e2e-groups.json` (AC24)
- [ ] C4. Confirmar que `page.tsx` e os guardrails de contenção **não mudaram** (AC18); `lint`, `typecheck`, `test`, `build`

### Onda F — fósforo IV (@dev + @qa; **liberada**; depois da C, antes da D)
**Saída:** AC32.
- [ ] F1. `calcularFosforoIV` no contrato com as constantes da resposta A; golden P01–P07 e propriedade "taxa sempre 0,02" (AC32 a, b, e)
- [ ] F2. Módulo Fósforo na interface (`Field`, vírgula, 4 avisos fixos, sem produto/mL) e nos testes de privacidade, suspensão e ausência de 0,045 (AC19, AC22, AC32 c, d)
- [ ] F3. Atualizar `03`, `05`, `06` com `ELE-P-01` a `ELE-P-05`; `lint`, `typecheck`, `test`, `build`; página ainda contida

### Onda D — reativação (**[Dono]**: termo assinado + fontes conferidas)
**Saída:** AC25 a AC31.
- [ ] **[Dono]** marcar a conferência das fontes (artefatos 2 e 6), assinar os golden, aprovar os textos, responder D-acesso, D-indexação e D-T4, assinar o termo
- [ ] D0. @po: aplicar a regra de corte do AC32 se a F não fechou; se a conferência mudou algum valor, abrir nova rodada (nova `engineVersion`) antes de seguir
- [ ] D1. Preencher `02`, `05`, `07`, `08`, `09` com hashes, commit, data; `ELETROLITOS_SOURCE_SET_VERSION` definitivo; `ELETROLITOS_ESTADO = 'pilot'` (AC25, AC27)
- [ ] D2. Extrair `vet-gate-status.ts`, montar a página com `VetOnlyGate`, remover `ClinicalReviewNotice` e `noindex` (AC26, AC30)
- [ ] D3. Guardrail de liberação e reescrita dos guardrails de contenção sem enfraquecer, com mutações (AC28, AC29)
- [ ] D4. Cartões, showcase, E2E, `a11y-scenarios.ts` (AC30); teste de suspensão e rollback em local (AC31)
- [ ] D5. Gates completos (AC34); STATUS, README, `graphify update .`
- [ ] **[Dono/@qa]** executar o spec autenticado (AC24 b) com o stack local, se aplicável

### Fechamento (@qa)
- [ ] `@qa *qa-gate` (AC35)

## Dev Notes

- **`ruleId`s propostos** (a matriz AC6 os usa; o dono assina no artefato 1): `ELE-K-01` faixa por K⁺ (`k < max`, limite superior exclusivo); `ELE-K-02` KCl por 250 mL escalado ao frasco; `ELE-K-03` teto graduado por faixa (P3); `ELE-K-04` bloqueio K⁺ ≥ 5,0 (P1); `ELE-K-05` aviso fixo de diurese e função renal (P2); `ELE-K-06` opções A/B com o `maxRate` da faixa; `ELE-HC-01` déficit; `ELE-HC-02` alvo padrão 14; `ELE-HC-03` doses 25% e 50%; `ELE-HC-04` bloqueio alvo ≤ medido; `ELE-CA-01` volume = dose × peso; `ELE-CA-02` Ca elementar por produto; `ELE-CA-03` produto desconhecido bloqueia; `ELE-P-01` fósforo sérico obrigatório e cálculo IV só com P < 1,5 mg/dL; `ELE-P-02` taxa 0,02 mmol/kg/h × peso por 6 h, total 0,12 mmol/kg × peso (taxa por kg e absoluta em campos distintos); `ELE-P-03` 1,5 ≤ P < 3,0: sem cálculo IV, orientação de via oral; `ELE-P-04` P ≥ 3,0: sem cálculo, mensagem neutra (pendente do dono); `ELE-P-05` avisos fixos do fósforo (indicação, faixa 0,01–0,03 e critério individual, nova dosagem após 6 h, contraindicação só aviso); `ELE-GER-01` entrada inválida; `ELE-GER-02` arredondamento só na apresentação; `ELE-GER-03` estado suspenso bloqueia. **Fontes:** as da resposta B, todas com conferência do dono **PENDENTE**; `ELE-K-04`, `ELE-K-05`, `ELE-P-03` (texto) e `ELE-P-05` (contraindicação só aviso) são **decisões do dono**, registradas como tal no artefato 2.
- **Arredondamento só na apresentação (plano §4 `:78`).** O motor devolve valores brutos e a camada de apresentação aplica os arredondamentos assinados; o arredondamento **atual** do motor (bicarbonato e cálcio já arredondam dentro do motor, `:87-90,107-108`) muda de lugar sem mudar o número exibido: a suíte compara o **texto exibido** com o dos golden cases, e o valor bruto com a tabela de "bruto".
- **Reaproveite, não recrie:** `web/src/lib/forms/decimal-input.ts`, `ira-form.ts` (modelo), `ui/Field.tsx` (`Field`, `FormErrorSummary`), `hooks/useFormErrorFeedback.ts`, `VetOnlyGate.tsx`, `a11y-scenarios.ts`/`accessibility-axe.spec.ts`, `tests/e2e-groups.json` (todo spec novo entra num grupo; `e2e-groups.test.ts` falha senão), `tests/unit/support/characterization/*` (não alterar `*.cases.ts`), `tests/unit/support/contrast.ts`.
- **Harness × `Field`.** `field-e-graficos.test.ts:66-73` proíbe `ui/Field` no componente por causa do harness (ITER-005 AC10). Depois da Onda C o componente **sai** do harness (os testes de K/HCO₃/Ca passam a ser sobre `eletrolitos-form.ts`, sem DOM); os subcomponentes Mg/P, que **continuam** no harness, ficam em `ReposicaoEletroliticaContida.tsx` **sem** `Field` (por isso a exceção nominal das contidas passa a valer para esse arquivo, **não** para o componente novo).
- **Piso.** `coverage-floor.json` por arquivo: manter `reposicao-eletrolitica-calculator.ts` em 95/90/100 (agora só K/HCO₃/Ca; o código de Mg/P sai e leva consigo suas linhas e testes); entradas novas: `reposicao-eletrolitica-contida.ts`, `clinical/engine-result.ts`, `forms/eletrolitos-form.ts`, `ferramentas/vet-gate-status.ts`, todas 95/90/100, `aPartirDe: "HOMOL-001"`, com `historico` do @qa. `src/lib/supabase/{client,server,service}.ts` seguem excluídos; `vet-gate-status.ts` recebe o cliente por injeção para ser testável.
- **Next 16.** Páginas com `cookies()`/`force-dynamic` mudam o modo de renderização (a IRA já é assim; CSP híbrida da ITER-003). Ler o guia antes de editar `page.tsx`.
- **Comparação de pontos flutuantes (D-T2).** Casos K17 a K21 foram escolhidos por igualdade exata no motor atual; qualquer reescrita da aritmética (por exemplo, ordem das multiplicações) pode quebrar a igualdade; por isso a comparação e a ordem das operações entram na especificação.
- **Mutações do @qa (mínimo).** (1) trocar `>=` por `>` no bloqueio de 5,0; (2) voltar o teto para `0.5` em um dos três usos; (3) trocar a ordem dos limites da `K_TABLE`; (4) alterar `0.3` ou `14`; (5) trocar 9,3 por 27,2; (6) remover a limpeza de resultado ao mudar campo; (7) trocar `'blocked'` por `'pilot'` com termo não assinado; (8) importar `ReposicaoEletroliticaContida` em uma página; (9) editar um golden sem trocar a `engineVersion`; (10) preencher `[PREENCHER — DONO]` sem autoria; (11) trocar `<` por `<=` no corte de 1,5 do fósforo; (12) reintroduzir 0,045 ou `level` no fósforo novo; (13) remover um dos 4 avisos fixos do fósforo; (14) trocar `Conferência do dono: PENDENTE` por `CONFERIDA` sem data; (15) remover um limite preservado do parser (por exemplo peso 200). Cada uma precisa ser **detectada** (registrar no Dev Agent Record).
- **Graphify** não enxerga o harness por caminho em string: usar grep pelo nome-base além do `graphify affected` (aprendizado da `ITER-006`).

## Testing

- **Unidade (`node:test`):** `homologacao-eletrolitos.test.ts` (golden, fronteiras de faixa, igualdade ao teto, bicarbonato, cálcio, `blocked` sem número, propriedades: peso vezes dois dobra o absoluto e mantém o por-kg, monotonicidade do déficit, nenhuma saída negativa); `caracterizacao-eletrolitos-delta.test.ts`; `eletrolitos-form.test.ts` (vírgula, malformado); `engine-result.test.ts`; `eletrolitos-state.test.ts`; `vet-gate-status.test.ts`; `homologacao-eletrolitos-docs.test.ts`; `guardrails/homologacao-liberacao.test.ts`; guardrail de privacidade e de ausência de Mg/P; guardrails de contenção reescritos; os 6 `iter005-contraste-*` e o piso de cobertura sem queda.
- **E2E:** grupo `public`: estado bloqueado da Reposição (heading do gate), contenção de Fluidoterapia e Dieta, contagens de cartões, sitemap sem as três, axe do estado bloqueado em 2 temas, `noindex` das duas contidas. Grupo `authenticated-local` (dormente aqui): `reposicao-eletrolitica-autenticado.spec.ts` com axe dos estados com resultado.
- **Comparação antes/depois (@qa):** delta classificado dos 67 casos de K/HCO₃/Ca; os 18 casos de Mg/P idênticos; cobertura por arquivo; contagem de `style={{`; diff vazio das contidas.
- **Limites declarados:** o axe e o E2E dos estados com resultado exigem sessão vet (grupo autenticado dormente; sem Docker neste ambiente) se o acesso for gateado; a homologação **clínica** é do dono e não é provada por máquina; tamanho e comportamento em produção não são medidos (nada sobe).

## Riscos

- **Reativar sem fonte conferida.** As fontes foram informadas, mas o dono ainda vai conferir e nenhum agente teve acesso às obras. Mitigação: o guardrail AC28 impede a reativação com `[PREENCHER — DONO]`, `Conferência do dono: PENDENTE` ou termo sem a data da conferência.
- **Unidade da coluna de tetos do potássio (o mais sério).** O código usa 0,50/0,25/0,15/0,10/0,05 como teto de K⁺ em **mEq/kg/h** (P3); o dono observou que a reprodução de 2024 da escala distingue a concentração de K no fluido da **velocidade máxima de infusão do fluido**. Se a obra publicar a segunda coluna como velocidade do fluido, os tetos do código não têm correspondência direta na fonte e a decisão P3 precisa ser revista **pelo dono** (nova `engineVersion`, novos golden). O efeito já visível (com 5 mL/kg/h, 4 das 5 faixas excedem o teto) é coerente com essa suspeita, mas **nenhum agente conclui nada sobre a obra**. Mitigação: a pergunta 1 do fim pede essa conferência **antes** de assinar os golden do potássio; retrabalho em B/C é reversível; nada vai ao ar antes.
- **Cálcio sem medida sérica.** O cálculo não pede cálcio medido; se a conferência indicar que uma medida (total ou ionizado) deve acionar o cálculo, é regra nova. Mitigação: fora de escopo declarado; termo registra a ressalva.
- **Limites apagados em silêncio** pela troca para `type="text"` + `noValidate`. Mitigação: AC16 preserva os `min`/`max` atuais no parser, com teste de cada borda e mutação (15).
- **Assinar golden cases com valores errados.** Mitigação: valores derivados só das fórmulas e da tabela existentes, regenerados pelo motor e comparados; arredondamento e igualdade em ponto flutuante expostos (B02, K17 a K21).
- **Efeito do P3 não percebido** (pergunta 1 do fim): com as taxas usuais, quase toda faixa excede o teto e a ferramenta passa a mostrar as opções A/B na maioria dos casos. Mitigação: pergunta explícita ao dono e golden K02 a K06.
- **Divergência plano × decisão do dono** (P2 só avisa; bicarbonato sem contexto; sem bomba/monitoramento). Mitigação: ressalvas escritas e assinadas no termo (AC8), não reinterpretadas; o plano de revalidação **não** é editado por esta story.
- **Bloqueio por K⁺ ≥ 5,0 sem verificar função renal ou unidade** (um K⁺ digitado em outra unidade, por exemplo mmol/L = mEq/L para o K⁺, mas µmol ou mg/dL não): a interface rotula "mEq/L" e o motor não converte; unidade desconhecida não existe como campo. Mitigação: rótulo e dica de unidade no `Field` e texto de bloqueio.
- **Envio nativo do `<form>` antes da hidratação põe valores na URL** (LGPD/invariante 7; hipótese a provar no navegador). Mitigação: AC22.
- **Prova limitada do axe dos estados com resultado** se o acesso for gateado (grupo autenticado dormente). Mitigação: spec escrito e executado por **[Dono/@qa]** com stack local antes da Onda D; opção pública (D-acesso) elimina o limite ao custo de expor a dose.
- **Mover Mg/P quebra a caracterização ou o piso.** Mitigação: mover sem mudar lógica, mesmos valores esperados, entrada nova no piso, `historico` do @qa.
- **Conflito de merge com `ITER-006.1`** em `FerramentasShowcase.tsx`/`ferramentas/page.tsx`. Mitigação: só o cartão da Reposição é tocado; ordem de merge decidida pelo @devops.
- **Promover de `blocked` para `released` por engano.** Mitigação: estado `pilot` na Onda D; `released` é decisão posterior do dono, com novo termo (plano §2: sem transição automática).
- **Dono sem resposta.** Mitigação: a story fecha sem a Onda D (Definição de pronto); nada vai ao ar sem o termo.
- **Fósforo IV sem os bloqueios do plano** (cálcio, magnésio, função renal, monitoramento; plano §3 `:43`): a decisão do dono é exigir só o fósforo e **só avisar** a contraindicação. Mitigação: ressalva 5 no termo; avisos fixos testados (mutação 13).
- **Tamanho da story** (L, 35 ACs). Mitigação: regra de corte do AC32 (fósforo → `HOMOL-001.1`) e a saída "Done sem a Onda D".

## Complexidade

**L** (cerca de 5 a 7 dias de agente, sem contar as respostas e assinaturas do dono): a Onda A é redação e conferência; a B é a mais densa (contrato, P1/P3, delta de caracterização, mover Mg e o fósforo antigo, parser); a C reescreve o componente e os guardrails de `Field`; a F (fósforo) acrescenta cerca de 1 dia: uma função com um corte e uma taxa fixa, um campo, 7 golden e 4 avisos, reaproveitando contrato, parser, `Field`, suspensão, guardrails e o mesmo termo; a D é curta, mas protegida por gates que dependem do dono. **Avaliação do @po sobre o corte:** mantida **uma** story, porque separar o fósforo duplicaria o pacote de homologação (segundo termo, segundo hash, segunda Onda D) por pouco código; a regra de corte do AC32 manda o fósforo para `HOMOL-001.1` se ele atrasar a reativação dos outros três. Valor: fecha a primeira calculadora clínica com termo assinado, fonte registrada, contrato fail-closed, interruptor de suspensão e guardrail de liberação no CI, deixando o molde para Fluidoterapia e Dieta.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-03 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas**

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo, valor e escopo (K⁺, HCO₃⁻, Ca²⁺; Mg e P contidos; Fluidoterapia e Dieta fora) explícitos; decisões do dono registradas textualmente; colisão de ID (`CLIN-001`) tratada |
| 2. Guia técnico | PASS | Fatos por `arquivo:linha` do motor, do componente, da página, dos guardrails, do E2E, do sitemap e do piso; contrato do plano e estados citados |
| 3. Eficácia das referências | PASS | Plano §4/§5/§6/§10/§11 e checklist §3/§4 por seção e linha |
| 4. Autocontenção | PASS com ressalva | Prova por máquina das telas gateadas é limitada (grupos autenticados dormentes; sem Docker); declarado em AC24, D-acesso, Testing e Riscos |
| 5. Testes | PASS | Golden cases derivados só do que existe; delta classificado dos 67 casos; 18 casos de Mg/P preservados; mutações listadas |
| 6. CodeRabbit | N/A | Indisponível; revisão por @qa |
| Artigo IV (No Invention) | PASS | Nenhuma regra, valor ou fonte além das decisões do dono e do código; propostas de texto e de limites marcadas e submetidas ao dono; fontes e fósforo como pendência |

**Ressalvas para o @po:** (1) Ondas D e F dependem do dono (fontes, assinatura, D-fósforo); a story fecha sem elas se não houver resposta; (2) as divergências entre o plano e as decisões do dono (P2, bicarbonato sem contexto, bomba/monitoramento) viram ressalvas assinadas, não correções; (3) o endurecimento técnico (D-T1) e os limites de entrada vêm do HTML atual e precisam do "de acordo" do dono; (4) a recomendação `VetOnlyGate` troca verificabilidade por segurança clínica; (5) `check:predeploy` literal pode não rodar neste ambiente (Chromium), como na `ITER-006`.

## Validação do PO

**Data:** 2026-12-03 · **Validador:** @po (Pax), `*validate-story-draft`, modo autônomo · **Nota: 8,5/10 · Decisão: GO** (com os ajustes abaixo já aplicados) · **Confiança:** alta para A, B, C e F (técnicas, reversíveis, página contida); média para a D (depende da conferência das fontes, que pode mudar o P3).

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | |
| 2 | Descrição completa | 1 | Atualizada com o fósforo (resposta A) |
| 3 | ACs testáveis | 0,5 | Corrigidos: limites atuais sumiriam com `type="text"` (AC16 agora os preserva com teste de borda); varredura de alcance cega a páginas `noindex` (AC17/AC29 varrem todas); AC20 sem o substituto da exceção nominal; AC28 sem conferência de fontes nem inventário de textos. Fósforo com golden P01–P07 e propriedade "taxa sempre 0,02" |
| 4 | Escopo IN/OUT | 0,5 | D-T1 inteiro entrava por padrão (dividido em D-T1a técnico × D-T1b do dono); "noindex sai (ordem do dono)" sem origem (padrão agora: fica no piloto) |
| 5 | Dependências | 1 | Dono (conferência, golden, textos, termo, D-acesso, D-indexação, D-T4); `ITER-006` no `main` |
| 6 | Complexidade | 1 | L; avaliação de corte registrada (uma story, com regra de corte do fósforo) |
| 7 | Valor de negócio | 1 | |
| 8 | Riscos | 1 | Acrescentados: unidade da coluna de tetos do K⁺, cálcio sem medida, limites apagados, fósforo sem bloqueios do plano, tamanho |
| 9 | Critério de pronto | 1 | Saída "Done sem D" mantida; gates do dono enumerados |
| 10 | Alinhamento com plano, checklist e decisões do dono | 0,5 | D-T2 propunha tolerância que relaxa o teto (padrão agora estrito); divergências 5 e 6 do plano (fósforo, URL) acrescentadas às ressalvas do termo |

**Rastreabilidade (Artigo IV).** AC1–AC9 ← checklist §3 e plano §11; AC2/AC6 ← resposta B (texto do dono, sem acréscimo; conferência PENDENTE); AC10–AC11 ← plano §4 e §6; AC12 ← P1; AC13 ← P3; AC14 ← CLIN-001; AC15 ← "bicarbonato e cálcio como estão" + plano §4 `:77` (D-T1a); AC16 ← CLIN-009 + preservação dos limites atuais; AC17/AC19 ← P4 (magnésio) e resposta A (0,045 fora); AC20–AC24 ← ITER-005 e plano §10; AC25–AC31 ← plano §2, §9, §10 e invariante 5; AC32 ← resposta A; AC33–AC35 ← `.claude/CLAUDE.md`. **Nenhuma regra clínica de agente entra por padrão:** limites novos, limite de cálcio por produto, tolerância, mensagem para P ≥ 3,0, produto/mL do fosfato e todo texto novo ficam como proposta ou pergunta; o único "endurecimento" ligado (D-T1a) só troca "nada"/dose negativa por bloqueio com mensagem e vem do plano.

**Fatos conferidos:** ver "Correções e medições do @po" no Contexto (9 correções; amostra de linhas, contagens e **todos** os golden K/B/C recalculados de forma independente, iguais; P01–P07 calculados pela regra A). Gates não executados nesta validação (story só de documento; nenhum código tocado).

**Decisões do @po:**
- `[AUTO-DECISION]` Fósforo em story separada? → **Não; fica como Onda F liberada, entre C e D, com regra de corte para `HOMOL-001.1`** (razão: reaproveita todo o pacote; separar duplicaria termo, hash e Onda D; o corte protege a reativação dos outros três).
- `[AUTO-DECISION]` Fósforo antigo (0,045, `level`) → **vai para o arquivo contido sem mudar a lógica; o novo é outra função** (razão: `eletrolitos.cases.ts` não pode ser editado e a linha de base de 9 casos continua executando; o dono disse que 0,045 fica "pendente de fonte", não que seja apagado).
- `[AUTO-DECISION]` Fósforo ≥ 3,0 → **não calcula, `ELE_P_SEM_REGRA`, mensagem neutra** (razão: caminho conservador indicado pelo dono; sem texto clínico novo); 3,0 exato fica nessa classe até a resposta.
- `[AUTO-DECISION]` Limites de entrada → **preservados no parser** (razão: já existem hoje via navegador; tirá-los seria mudar comportamento; mudá-los é do dono).
- `[AUTO-DECISION]` D-T1 → **dividido**; D-T2 → **estrito**; `noindex` → **fica no piloto** (razões nas correções 2 a 4).
- `[AUTO-DECISION]` Assinatura dos golden → **não trava B, C e F; trava D** (razão: tudo reversível e contido; o draft era contraditório entre o cabeçalho da Onda B e o AC4).
- `[AUTO-DECISION]` D-acesso → **recomendação mantida (`VetOnlyGate`), custos das duas opções tabelados para o dono** (razão: "manter ativas" vale para as duas; a diferença é exposição da dose × prova por máquina).

**Ondas liberadas e ordem:** A → B → C → F (liberadas). **Condicionada ao dono:** D (conferência das fontes, golden assinados, textos aprovados, D-acesso, D-indexação, termo).

**Template e executor:** seções presentes, nenhum placeholder de template. Executor @dev (com @analyst, @ux-design-expert) ≠ quality gate @qa (padrão do projeto `ITER-000` a `ITER-006`). CodeRabbit habilitado no `core-config.yaml` mas indisponível (sem WSL); revisão manual do @qa registrada.

**Invariantes:** 1 (sem migration, AC33); 2 (a calculadora não lê dado de clínica; o gate por `profiles.role` é de ferramenta, como a IRA, não autorização de dado; @architect confirma em D-T3); 3 (nenhum service role novo); 5 (página contida até AC28; Fluidoterapia e Dieta com diff vazio; Mg e fósforo antigo inalcançáveis por varredura de todas as páginas); 6 (nada em produção; push só @devops com confirmação do dono); 7 (golden só numéricos; guardrail de privacidade; log só `engineVersion`/`ruleId`/`reasonCode`). Piso de cobertura: nenhum valor rebaixado, entradas novas 95/90/100.

## File List

_(prevista; o @dev atualiza ao implementar)_

**Criados (previstos):**
- `docs/clinical/eletrolitos/01-especificacao-clinica.md` a `09-plano-monitoramento-rollback.md` (9 arquivos, cobrindo K⁺, HCO₃⁻, Ca²⁺ e fósforo IV)
- `web/src/lib/clinical/engine-result.ts`, `eletrolitos-versions.ts`, `eletrolitos-state.ts`
- `web/src/lib/forms/eletrolitos-form.ts`
- `web/src/lib/reposicao-eletrolitica-contida.ts`
- `web/src/components/ferramentas/ReposicaoEletroliticaContida.tsx`
- `web/src/lib/ferramentas/vet-gate-status.ts`
- `web/scripts/hash-pacote-homologacao.mjs`
- `web/tests/unit/support/homologacao/eletrolitos.golden.ts`
- `web/tests/unit/homologacao-eletrolitos.test.ts`, `homologacao-eletrolitos-docs.test.ts`, `caracterizacao-eletrolitos-delta.test.ts`, `eletrolitos-form.test.ts`, `engine-result.test.ts`, `vet-gate-status.test.ts`, `guardrails/homologacao-liberacao.test.ts`
- `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts`

**Modificados (previstos):**
- `web/src/lib/reposicao-eletrolitica-calculator.ts` (contrato, P1, P3, D-T1a, `calcularFosforoIV`; sem Mg e sem o fósforo antigo)
- `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (reescrito)
- `web/src/app/ferramentas/reposicao-eletrolitica/page.tsx` (**só na Onda D**), `web/src/app/ferramentas/injuria-renal-aguda/page.tsx` (só importa `vet-gate-status.ts`, Onda D)
- `web/src/app/ferramentas/page.tsx`, `web/src/components/marketing/FerramentasShowcase.tsx` (cartão da Reposição, Onda D)
- `web/tests/unit/caracterizacao-eletrolitos.test.ts` (só Mg/P e imports), `web/tests/unit/guardrails/referencias-clinicas.test.ts`, `web/tests/unit/guardrails/field-e-graficos.test.ts`, `web/tests/coverage-floor.json` (**só entradas novas** + `historico`)
- `web/tests/e2e/tools-functional.spec.ts`, `seo-metadata.spec.ts`, `a11y-scenarios.ts`, `web/tests/e2e-groups.json`
- `docs/STATUS.md`, `docs/README.md`, esta story

**Sem alteração (conferir diff vazio):** `tests/unit/support/characterization/*.cases.ts`, `web/src/lib/{fluidoterapia,dieta-renal}-calculator.ts`, `FluidoterapiaCalculator.tsx`, `DietaRenalCalculator.tsx`, suas páginas, `supabase/`, `.aiox-core/core/`.

## Dev Agent Record

_(a preencher pelo @dev)_ Registrar por onda: commits, comandos e resultados dos gates, regeneração dos golden cases (motor × tabela), delta classificado, cobertura por arquivo antes/depois, contagem de `style={{`, tabela de mutações (15), decisão de D-T5 e D-acesso, e as respostas do dono (data e texto) às perguntas 1 a 11 do fim.

## QA Results

_(a preencher pelo @qa em `*qa-gate`)_

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-03 | 0.1 | Story criada em Draft (@sm, `*draft`, modo autônomo). ID `HOMOL-001` porque `CLIN-001` já é achado do gate da `ITER-004`. Decisões clínicas do dono de 2026-12-03 registradas textualmente (P5, P1, P2, P3, P4 magnésio e fósforo, bicarbonato e cálcio, fontes). Levantamento do motor, componente, página e guardrails em `4b4dc69`; 9 artefatos como ACs com caminho em `docs/clinical/eletrolitos/`; tabela de 41 golden cases propostos, calculados fora do repositório, com assinatura pendente; ondas A, B, C, D e F; 10 perguntas ao dono. | @sm |
| 2026-12-03 | 0.2 | @po: incorporadas as respostas do dono dadas depois do draft (A fósforo: < 1,5 mg/dL, 0,02 mmol/kg/h por 6 h, 1,5–3,0 sem IV, 0,045 não oferecido, contraindicação só aviso; B fontes informadas com conferência pessoal PENDENTE; C decisões anteriores mantidas), textualmente e sem acréscimo. Onda F liberada (entre C e D) com golden P01–P07 e regra de corte para `HOMOL-001.1`. Correções: D-T1 dividido (D-T1a técnico por padrão; D-T1b do dono, desligado), D-T2 estrito sem tolerância, limites atuais do navegador preservados no parser, `noindex` mantido no piloto (D-indexação), varredura de alcance sobre todas as páginas, exceção nominal do `Field` trocada para o arquivo contido, AC28 com conferência de fontes e inventário de textos, tabela de conferência "código × obra" no artefato 6, custos de D-acesso tabelados, perguntas ao dono consolidadas no fim. | @po |
| 2026-12-03 | 0.3 | Validated GO (8,5/10) — Status: Draft → Ready. Liberadas A, B, C, F; D condicionada ao dono. | @po |

## Perguntas ao dono ainda abertas

Lista única (consolidada pelo @po em 2026-12-03; as perguntas já respondidas saíram). Nenhuma delas trava o trabalho técnico das Ondas A, B, C e F; **todas** precisam de resposta antes da reativação (Onda D). Entre parênteses, o padrão que vale enquanto não houver resposta.

1. **Conferência das fontes.** Ao conferir as obras, preencha a tabela "valor no código × o que conferir" (artefato 6). O ponto mais importante: na escala do potássio, a coluna 0,50 / 0,25 / 0,15 / 0,10 / 0,05 que o sistema usa como **teto de potássio em mEq/kg/h** aparece na obra assim, ou como **velocidade máxima do fluido (mL/kg/h)**, como você observou na reprodução de 2024? Hoje, com 10 kg a 5 mL/kg/h, 4 das 5 faixas passam do teto. Opções: (a) a obra confirma os valores do sistema; (b) a obra diverge, e você define a regra corrigida (nova versão e novos casos de referência). Também a conferir: bicarbonato (qual déficit, 0,3, 25% e 50%) e cálcio (cálcio total ou ionizado aciona o cálculo; dose em sal ou em cálcio elementar). *Recomendação: conferir o potássio antes de assinar os casos de referência dele.* (Padrão: nada vai ao ar sem a conferência marcada.)
2. **Identificação das obras.** O registro de fontes pede link ou identificador e data de acesso; livro e revista impressos não têm link, e a diretriz australiana de 2024 está sem título e autores. Opções: (a) informar ISBN do livro, volume/número do *Compendium* e título/autores da diretriz; (b) aceitar no termo a ressalva "fonte impressa, sem link"; (c) retirar a diretriz australiana do registro. *Recomendação: (a) para o livro e a revista; (c) para a diretriz, se não houver referência completa.* (Padrão: campos em branco; D não abre.)
3. **Dose máxima de cálcio por produto.** A tela sugere gluconato 0,5–1,5 mL/kg e cloreto 0,1–0,2 mL/kg, mas aceita até 3 mL/kg para os dois (cloreto 3 mL/kg num paciente de 3 kg dá 245 mg de cálcio elementar). Opções: (a) manter 0,1–3 mL/kg para os dois, como hoje; (b) limitar cada produto ao máximo da própria sugestão (gluconato 1,5; cloreto 0,2). *Recomendação conservadora: (b).* (Padrão: (a), como hoje.)
4. **Fósforo de 3,0 mg/dL para cima.** Você definiu "1,5 a 3,0: sem IV, considerar via oral". Opções para 3,0 exato e acima: (a) não calcular e só dizer "sem cálculo para este valor", sem orientação clínica; (b) mostrar a mesma orientação da faixa 1,5–3,0; (c) outro texto seu. *Recomendação conservadora: (a).* (Padrão: (a).)
5. **Textos da tela.** Aprovar ou reescrever, no inventário (artefato 1): o bloqueio de K⁺ ≥ 5,0; o aviso de diurese e função renal; "dentro/acima do teto da faixa"; as mensagens e os 4 avisos do fósforo; a nota "Magnésio não está disponível nesta versão". E decidir os textos antigos sem fonte conferida, por exemplo "Indicação: pH < 7,1 ou HCO₃⁻ < 12" e "ECG contínuo e ionograma a cada 4–6 h": (a) manter como informativos; (b) retirar. *Recomendação conservadora: aprovar os que repetem suas palavras e (b) para os sem fonte conferida.* (Padrão: texto não aprovado não vai ao ar.)
6. **Limites de digitação.** Hoje o navegador já recusa K⁺ fora de 0,5–8 mEq/L, peso fora de 0,5–200 kg, fluido fora de 1–500 mL/h, HCO₃⁻ fora de 1–40, alvo fora de 8–24 e dose de cálcio fora de 0,1–3 mL/kg; o fósforo sérico não tem limite. Opções: (a) manter exatamente esses; (b) mudar algum (diga qual e para quanto). *Recomendação: (a).* (Padrão: (a).)
7. **Ressalvas ao plano de revalidação**, para assinar no termo (nenhuma muda o cálculo): potássio só avisa sobre diurese e função renal (o plano mandava bloquear) e não exige bomba/monitoramento; bicarbonato sem gasometria, horário da amostra, perfusão, ventilação, sódio e causa; cálcio sem medida, indicação e monitoramento; fósforo sem exigir cálcio, magnésio e função renal, com a contraindicação só como aviso. Opções por item: (a) aceitar a ressalva; (b) transformar em bloqueio. *Recomendação: (a) nos itens que você já decidiu; (b) só se mudar de ideia.* (Padrão: sem assinatura, D não abre.)
8. **Fosfato: produto e volume em mL.** Opções: (a) mostrar só taxa (mmol/kg/h e mmol/h), duração e total em mmol, e o veterinário converte; (b) informar produto e concentração para o sistema mostrar mL. *Recomendação conservadora: (a).* (Padrão: (a).)
9. **Quem acessa e se aparece no Google.** Opções de acesso: (a) só veterinários logados (`VetOnlyGate`), como a IRA; (b) aberta a qualquer visitante, inclusive tutores (os custos estão na tabela "Custo de cada opção de D-acesso"). Busca: (c) fora do Google durante o piloto; (d) indexar já. *Recomendação conservadora: (a) e (c).* (Padrão: D não abre sem resposta.)
10. **Suspensão e incidente.** Para tirar a calculadora do ar: (a) por alteração no código com novo deploy (mais controlado, leva o tempo de um deploy); (b) por configuração no servidor, sem deploy (mais rápido, abre configuração em produção). E informe o canal de incidente e quem fica de plantão (contato pessoal fica fora do repositório). *Recomendação conservadora: (a).* (Padrão: (a); D não abre sem canal e plantão.)
11. **Assinar os casos de referência** (artefato 4): potássio K01–K23 (inclusive K15–K21, "igual ao teto não excede"), bicarbonato B01–B07 (B02 mostra o arredondamento), cálcio C01–C07 (C07 depende da pergunta 3), fósforo P01–P07 e entradas inválidas I01–I04. (Assinatura do dono: PENDENTE.)
