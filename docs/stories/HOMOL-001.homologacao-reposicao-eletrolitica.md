# Story HOMOL-001: Homologação clínica e reativação da calculadora de Reposição Eletrolítica

> **ID.** O prefixo `CLIN-001` **colide**: `CLIN-001` já é um achado do QA gate da `ITER-004` (`docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:342-358`, "10 achados clínicos dos motores fixados como comportamento atual") e `CLIN-005` a `CLIN-010` são achados do gate da `ITER-005`. Esta story usa **`HOMOL-001`**. Os achados `CLIN-001` e `CLIN-009` são **insumos** desta story (ver Contexto).

## Status

Draft — @sm (River), 2026-12-03, modo autônomo; aguarda `@po *validate-story-draft`. Decisões clínicas do dono registradas em 2026-12-03 (seção "Decisões clínicas do dono"). **Nada em produção.** Gates de dono marcados **[Dono]**: assinatura dos golden cases (fim da Onda A, destrava a B), informar as fontes (destrava a D) e assinatura do termo (destrava a D). A Onda F (fósforo) espera resposta do dono e **não bloqueia o Done**.

**Executor:** @dev (motor, interface, testes e redação técnica dos artefatos 1, 3, 4, 6, 7 e 9) com @analyst para o registro de fontes (artefato 2) quando o dono informar as referências; @ux-design-expert consultado para o texto e a semântica da interface (Onda C); @qa para a suíte sobre a versão assinada, a matriz de rastreabilidade e o `*qa-gate`; @devops só para `git push`/PR, com confirmação do dono. O dono (Clínico e Administrador responsável) decide e assina; **nenhum agente escolhe regra clínica**.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results (padrão `ITER-000` a `ITER-006`).
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`; `npm run check:migrations` só confirma que nada mudou. **Sem migration.**
**Fonte:** `docs/clinical/homologacao-clinica-checklist-2026-11-19.md` (§2.1 P1–P5, §3 os 9 artefatos, §4 termo), `docs/clinical/clinical-engine-revalidation-plan.md` (§2 estados, §3 matriz, §4 contrato, §5.2–5.4 casos K/HC/CA, §6 fontes, §9 bloqueio, §10 checklist, §11 artefatos), `docs/_archive/auditoria-ferramentas-clinicas-2026-07-22.md` (§4 e "Propostas clínicas" P1–P5), `.claude/CLAUDE.md` (invariantes 5 e 7), `docs/stories/ITER-006.limpeza-e-design-system.md` (D1: manter e homologar), `docs/stories/ITER-005.acessibilidade-e-ux.md` e `docs/ux/especificacao-contraste-e-field.md`, `docs/STATUS.md`, `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` (CLIN-001) e `ITER-005-acessibilidade-e-ux.yml` (CLIN-009).

## Story

**Como** médico veterinário responsável (Clínico e Administrador) por uma plataforma de nefrologia veterinária,
**quero** homologar formalmente a calculadora de Reposição Eletrolítica (potássio, bicarbonato e cálcio), com regras escritas, fontes registradas, casos de referência assinados por mim e um mecanismo de suspensão imediata,
**para que** ela volte ao ar para uso profissional sem que nenhum número prescritivo apareça fora do que eu aprovei, mantendo Fluidoterapia, Dieta renal, magnésio e fósforo contidos.

## Decisões clínicas do dono

Dadas pelo médico veterinário responsável (dono) **em 2026-12-03, nesta sessão**, registradas como recebidas. Esta story **não inventa nenhuma outra regra, valor ou fonte clínica** (Artigo IV).

| Item | Decisão (texto do dono, resumido sem alterar o sentido) |
|---|---|
| **P5 (escopo)** | Homologar e reativar agora **só a Reposição eletrolítica**. Fluidoterapia e Dieta renal continuam contidas e intactas (fora de escopo; nenhuma mudança nelas). |
| **P1 (hipercalemia)** | **Bloquear, sem mostrar dose de potássio, a partir de K⁺ ≥ 5,0 mEq/L.** A faixa de manutenção da tabela atual (hoje "≥ 3,5" sem teto) passa a valer até **< 5,0**. |
| **P2 (diurese/função renal)** | **Só avisar:** mostrar a dose com **aviso fixo** sobre conferir diurese (ausência de oligúria/anúria) e função renal. **Não bloqueia.** |
| **P3 (taxa de K⁺)** | Valem os **tetos graduados por faixa sérica já presentes em `K_TABLE`** (0,50 / 0,25 / 0,15 / 0,10 / 0,05 mEq/kg/h), no lugar do teto único de 0,5. |
| **P4 magnésio** | **Manter contido.** O módulo de magnésio não é reativado. |
| **P4 fósforo** | **Exigir fósforo sérico** e só calcular abaixo de um limite. **O limite e as taxas por faixa ainda NÃO foram informados.** Decisão pendente **D-fósforo** (ver Decisões); enquanto não houver resposta, o fósforo fica contido como o magnésio. |
| **Bicarbonato e cálcio** | **Reativar como estão.** Bicarbonato: déficit = (alvo − HCO₃⁻ medido) × 0,3 × peso; alvo padrão 14 mEq/L; doses de 25% e 50% do déficit; bloqueio quando alvo ≤ medido. Cálcio: volume = dose (mL/kg) × peso; gluconato 10% ou cloreto 10%. |
| **Fontes primárias** | O dono **ainda não informou** as referências bibliográficas de cada regra (o checklist cita "escala DiBartola" para o potássio, sem edição nem página). O artefato 2 fica como pendência **[Dono]** com campos a preencher; **não preencher com referência inventada.** |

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
- Os 3 casos de potássio com `exceedsLimit: true` (grep) e os 39 casos serão reexecutados contra o motor novo (AC14). Três grupos mudam de resultado por decisão do dono: K⁺ ≥ 5,0 (P1), teto graduado (P3), e as entradas inválidas (endurecimento técnico, D-T1).
- `web/tests/coverage-floor.json:29-33`: por arquivo, `src/lib/reposicao-eletrolitica-calculator.ts` em **95 / 90 / 100** (linhas / branches / funções), `aPartirDe: "onda-2"`. `src/lib/**` tem piso 90/90/92 (`:11-13`): arquivo novo em `src/lib` entra no piso e precisa de teste.
- Contraste e `Field`: `docs/ux/especificacao-contraste-e-field.md` (§6 `Field`, §6.6 foco no primeiro inválido e resumo em região viva); `tests/e2e/accessibility-axe.spec.ts` roda `wcag2a/2aa/21a/21aa` em cada cenário de `a11y-scenarios.ts` × 2 temas e **falha com qualquer violação**, com `a11y-exceptions.json` vazio.
- **Restrição de prova (decisiva para D-acesso).** O grupo E2E `public` (`tests/e2e-groups.json`) não tem login; os grupos autenticados (`authenticated-local`, `authenticated-remote`) estão **dormentes** (exigem stack Supabase local com Docker ou o ambiente de staging, e não há daemon Docker neste ambiente). Logo, **a calculadora atrás de `VetOnlyGate` só é alcançável por máquina no estado bloqueado** (como o cenário `ira-bloqueada`, `a11y-scenarios.ts:156-164`); os estados com resultado só seriam provados em grupo autenticado ou à mão. Se a página fosse pública, o axe e o E2E cobririam todos os estados agora.

### Estado e histórico úteis

- `docs/STATUS.md`: Sprint 6 Done em local/CI, sem push; produção com 31 migrations aplicadas. Esta story **não toca banco nem produção**.
- Plano de revalidação, estados (`:22-33`): `blocked` → `clinical_review` → `technical_validation` → `pilot` → `released` (e `suspended`); "não deve existir transição automática de `blocked` para `released`"; checklist final (`:337`): "O motor foi liberado primeiro no ambiente/papel de piloto aprovado".
- Divergências entre o plano e as decisões do dono (a registrar no termo, **não** a corrigir aqui): (1) plano §3 `:40` lista como "Bloqueio imediato" do potássio "função renal/diurese **não avaliadas**"; a decisão P2 é **só avisar**; (2) plano §3 `:41` exige para o bicarbonato "gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio, causa provável"; a decisão é reativar **como está** (sem esses campos); (3) plano §3 `:42` exige para o cálcio indicação, monitoramento, limite específico do produto; (4) plano §3 `:40` e K-06 exigem bomba/monitoramento. Cada uma vira **ressalva escrita e assinada** no termo (AC8), não é reinterpretada pela engenharia.

## Restrições explícitas

- **Contenção clínica (invariante 5):** `ClinicalReviewNotice` e `noindex` da Reposição só saem **depois** do termo assinado e do guardrail de liberação (AC28). Até lá a página segue como hoje, também nas Ondas A a C.
- **Fluidoterapia e Dieta renal intactas:** diff **vazio** em `web/src/lib/fluidoterapia-calculator.ts`, `web/src/lib/dieta-renal-calculator.ts`, `web/src/components/ferramentas/FluidoterapiaCalculator.tsx`, `DietaRenalCalculator.tsx`, nas respectivas páginas, em `tests/unit/support/characterization/{dieta,fluidoterapia}.cases.ts` e nos testes `caracterizacao-dieta`/`caracterizacao-fluidoterapia`; continuam provadamente contidas (AC30).
- **Magnésio e fósforo continuam contidos:** nenhuma página, rota, componente montado, texto de dose ou faixa deles chega ao usuário (AC17, AC19).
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
- **O dono**: assinatura dos golden cases (gate da Onda B), referências bibliográficas (gate da Onda D), aprovação dos textos, decisões D-acesso, D-fósforo e D-T1, assinatura do termo (gate da Onda D).
- `CLIN-009` (vírgula decimal) é **absorvido** para a Reposição por esta story (AC20); as demais telas seguem na story própria do CLIN-009.
- Independente de `ITER-005.1`, `ITER-006.1` e `ITER-006.2`. Toca `FerramentasShowcase.tsx` e `ferramentas/page.tsx` apenas no cartão da Reposição; conflito possível com a `ITER-006.1` (hex/`style`) é textual e se resolve na ordem de merge.

## Critérios de aceitação

Cada AC indica a origem (checklist, plano, decisão do dono ou achado). Os marcados **[Dono]** são verificações humanas e **não** contam para o Done técnico, mas **bloqueiam a onda** indicada. Os demais são verificáveis por máquina.

### Onda A — os 9 artefatos por motor (`clinical-engine-revalidation-plan.md` §11; checklist §3). Pasta única: `docs/clinical/eletrolitos/`

Escopo dos artefatos: **potássio, bicarbonato e cálcio** (motor `eletrolitos` versão `eletrolitos-1.0.0`). Magnésio e fósforo constam em cada artefato **como "contido, fora do escopo"**, sem regra nem valor. Um teste (`web/tests/unit/homologacao-eletrolitos-docs.test.ts`, AC2 e AC6) confere que os 9 arquivos existem, têm os cabeçalhos exigidos e que **nenhum campo `[PREENCHER — DONO]` do artefato 2 foi preenchido por agente**.

1. **Artefato 1: especificação clínica versionada** (`docs/clinical/eletrolitos/01-especificacao-clinica.md`). Dado o código atual e as decisões do dono, quando o @dev redige, então o arquivo traz: versão `eletrolitos-1.0.0` e estado `blocked`; escopo (K⁺, HCO₃⁻, Ca²⁺) e exclusões (Mg, P, Fluidoterapia, Dieta); **cada regra com `ruleId`** (ver Dev Notes: `ELE-K-01` a `ELE-K-06`, `ELE-HC-01` a `ELE-HC-04`, `ELE-CA-01` a `ELE-CA-03`, `ELE-GER-01` a `ELE-GER-03`) citando a decisão do dono (P1, P2, P3, bicarbonato, cálcio) ou a fórmula/tabela do código (`arquivo:linha`) de onde vem; as regras de arredondamento **atuais** (potássio: `toFixed(2)` mL de KCl, `toFixed(1)` mEq, `toFixed(2)` mEq/L, `toFixed(3)` mEq/h e mEq/kg/h, `Math.floor` na taxa segura; bicarbonato 1 casa; cálcio volume 1 casa e Ca elementar inteiro em mg) como **proposta a assinar**; **inventário de todos os textos clínicos** exibidos (os de `:125-172`, `:238`, `:276`, `:294-295` e o disclaimer `:459-465`), cada um marcado "mantido", "reescrito (proposta)" ou "removido"; e a lista de **limites de entrada** (D-T1). Origem: checklist §3 item 1; plano §11 item 1.
2. **Artefato 2: registro imutável de fontes** (`docs/clinical/eletrolitos/02-registro-de-fontes.md`). Dado que o dono não informou as referências, quando o @dev cria o arquivo, então ele traz **uma linha por regra** (`ruleId`) com **todos** os campos do plano §6 (`:179-194`: `sourceId`, `sourceSetVersion`, instituição/autoria, título, URL primária, data/versão da publicação, data de acesso ISO 8601, país/espécie/produto, regra extraída com página/seção/tabela, unidade como publicada, método de conversão, checksum/identificador, aprovador e data, estado, próxima revisão) **todos com o marcador literal `[PREENCHER — DONO]`**; `sourceSetVersion` = `eletrolitos-fontes-PENDENTE`; **nenhuma referência do `REFS` de `ReposicaoEletroliticaCalculator.tsx:409-415` é copiada como fonte** (a de DiBartola só aparece como "citada no checklist, sem edição nem página"). **[Dono]** informa as fontes; só então o @analyst/@dev preenchem e o `sourceSetVersion` recebe o identificador definitivo (Onda D). Origem: checklist §3 item 2; decisão do dono sobre fontes.
3. **Artefato 3: matriz de inputs, unidades canônicas, regras e bloqueios** (`docs/clinical/eletrolitos/03-matriz-inputs-regras-bloqueios.md`). Então o arquivo tabela, por motor, cada input (nome, unidade canônica, obrigatório/opcional, limites de entrada), cada regra e **cada condição de `blocked`** com `reasonCode`, incluindo: K⁺ ≥ 5,0 mEq/L (`ELE_K_HIPERCALEMIA`); alvo ≤ medido (`ELE_HC_SEM_DEFICIT`); produto de cálcio não reconhecido (`ELE_CA_PRODUTO_DESCONHECIDO`); entrada ausente, não finita, ≤ 0 ou fora do limite (`ELE_ENTRADA_INVALIDA`); e registra o **aviso fixo** do P2 como `warning` (não bloqueia). Origem: checklist §3 item 3; plano §3 e §4.
4. **Artefato 4: golden cases e casos de borda para assinatura** (`docs/clinical/eletrolitos/04-golden-cases.md` e a fixture executável `web/tests/unit/support/homologacao/eletrolitos.golden.ts`). Então o documento reproduz a tabela "Golden cases propostos" desta story com ID, entradas, saída esperada, **regra que a produz** e a coluna "assinatura do dono" **pendente** (nome/CRMV/data em branco); a fixture tem os mesmos casos, os mesmos IDs e **uma flag `assinado: false`** por caso. **[Dono]** assina; a Onda B não começa a fixar os valores como "homologados" antes disso (a implementação pode andar, mas o AC13 só passa para "homologado" com `assinado: true`). Origem: checklist §3 item 4; plano §5.2–5.4.
5. **Artefato 5: suíte automatizada e evidência** (`web/tests/unit/homologacao-eletrolitos.test.ts` e `docs/clinical/eletrolitos/05-evidencias-suite.md`). Então a suíte executa todos os golden cases e fronteiras contra o motor, os testes de propriedade do AC13 e os testes de interface do AC21, e o `05-evidencias-suite.md` registra comando, versão do Node, resultado e o **hash do pacote** (AC25) sobre o qual rodou. Origem: checklist §3 item 5.
6. **Artefato 6: matriz de rastreabilidade** (`docs/clinical/eletrolitos/06-matriz-rastreabilidade.md`). Então cada `ruleId` aparece com colunas `fonte → regra → código (arquivo:linha) → teste (arquivo e ID do caso) → interface (campo/texto)`, e um teste (`homologacao-eletrolitos-docs.test.ts`) falha se: um `ruleId` do motor não está na matriz; um `ruleId` da matriz não existe no código; um `ruleId` não tem teste. Origem: checklist §3 item 6.
7. **Artefato 7: parecer de privacidade/LGPD** (`docs/clinical/eletrolitos/07-parecer-lgpd.md`). Então o parecer registra **com evidência (grep e leitura)** que a calculadora **não persiste nem transmite dado clínico**: sem `fetch`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon` no componente; `PostHogProvider.tsx:31-35` com autocaptura e pageview desligados; sem `action` no `<form>`; o que **é** tratado (sessão Supabase e `profiles.role` no gate de papel; log de acesso da hospedagem) e **a hipótese do envio nativo** (GET com valores na URL antes da hidratação) com a mitigação do AC22. Um guardrail (AC22) trava a ausência desses símbolos no componente. Conclusão esperada: "não há dado identificável; nenhum dado clínico persistido ou enviado". Origem: checklist §3 item 7; invariante 7.
8. **Artefato 8: termo de homologação** (`docs/clinical/eletrolitos/08-termo-de-homologacao.md`). Então o arquivo traz, com campos em branco e `Status: AGUARDANDO ASSINATURA`: versão do motor, `sourceSetVersion`, **commit** e **sha256 de cada arquivo do pacote** (ver AC9), data, escopo exato (K⁺, HCO₃⁻, Ca²⁺; **exclui** Mg, P, Fluidoterapia, Dieta), estado a liberar (`pilot`, ver D-acesso), **as ressalvas/waivers** da seção "divergências entre o plano e as decisões do dono" (uma linha cada, com "aceita: sim/não" e justificativa do dono), e o bloco de assinatura do checklist (`:62-63`): nome/CRMV, data, commit/versão, assinatura. **[Dono]** assina. Origem: checklist §3 item 8 e §4.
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

Nota técnica sobre a borda (registrar em 01): a comparação `taxa > teto` em ponto flutuante é sensível (por exemplo, `0,06 × 41,666… / 10` fica em `0,24999999999999994`); os casos K17 a K21 foram escolhidos por darem igualdade **exata** no motor atual. A especificação deve fixar **como** a igualdade é decidida (proposta: comparar com tolerância absoluta de 1e-9 mEq/kg/h, ou em unidades inteiras); isso é decisão técnica a assinar, não clínica.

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
| ELE-G-C07 | cloreto 10% | 3 | 3,0 | 9 | 245 (244,8 bruto) | idem C02 | **depende da Pergunta Q4** (limite superior por produto; a dica de tela diz 0,1–0,2 mL/kg e o `max` é 3) | PENDENTE |

**Entradas inválidas** (todas `blocked` `ELE_ENTRADA_INVALIDA`, sem número; proposta D-T1)

| ID | Entrada | Hoje | Assinatura |
|---|---|---|---|
| ELE-G-I01 | peso, K⁺, taxa do fluido, HCO₃⁻ ou dose **ausentes, zero ou vírgula malformada** (por exemplo "1,2,3") | alguns casos retornam `null` (nada acontece), sem mensagem | PENDENTE |
| ELE-G-I02 | **valor negativo** (peso, K⁺, HCO₃⁻, dose, taxa) | dose/volume/taxa negativos (`ACHADO` `:280,611,699,781`) | PENDENTE |
| ELE-G-I03 | alvo de bicarbonato digitado **0** | vira 14 em silêncio (`:76`) | PENDENTE |
| ELE-G-I04 | valores acima dos limites de entrada hoje só no HTML (`max`), por exemplo peso > 200 kg, taxa do fluido > 500 mL/h, HCO₃⁻ > 40 | sem efeito no motor | PENDENTE |

### Onda B — motor, contrato e testes

10. **Contrato `ClinicalEngineResult<T>`.** Dado o plano §4 (`:50-80`), quando o @dev cria `web/src/lib/clinical/engine-result.ts`, então exporta o tipo exatamente como no plano (`status: "ok"` com `value`, `engineVersion`, `sourceSetVersion`, `reviewedRuleIds`; `status: "blocked"` com `reasonCode`, `userMessage`, `missingOrInvalidFields`) e dois construtores puros (`engineOk`, `engineBlocked`) com testes; **`blocked` não carrega resultado parcial, dose, sugestão numérica nem valor anterior**; `NaN`, infinito, negativo impossível, overflow e divisão por zero viram `blocked`. O arquivo entra no piso (95/90/100). Origem: P5 do checklist (`:31`); plano §4.
11. **Versões.** Então `web/src/lib/clinical/eletrolitos-versions.ts` exporta `ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.0.0'` e `ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'` (o segundo só muda na Onda D, quando o artefato 2 estiver preenchido; AC28 reprova a reativação com `PENDENTE`); toda saída `ok` carrega as duas versões e `reviewedRuleIds`. Mudar fórmula, tabela, coeficiente, limite, fonte ou arredondamento exige nova `engineVersion` (um teste congela os valores e hashes, AC25). Origem: plano §4 e §6.
12. **P1: hipercalemia.** Dado K⁺ ≥ 5,0 mEq/L, então `calcularPotassio` devolve `blocked` (`ELE_K_HIPERCALEMIA`) **sem nenhum campo de dose** (nem `kclMlToAdd`, nem opções A/B), inclusive com todos os outros campos válidos; K⁺ = 4,99 calcula; a constante `K_HIPERCALEMIA_BLOQUEIO_MEQ_L = 5.0` é exportada e **`K_TABLE` permanece byte a byte igual** (inclusive `max: 99` da última faixa, que passa a ser inalcançável; `CONSTANTES_ELETROLITOS` continua verdadeiro). Golden cases ELE-G-K07 a K09. Origem: P1 do dono.
13. **P3: tetos graduados.** Então `exceedsLimit` compara a taxa entregue por kg com o `maxRate` **da faixa encontrada** (`>`), e a "taxa segura" (Opção A) e o "KCl seguro" (Opção B) usam o mesmo `maxRate` no lugar do `0.5` fixo (`:55-57`); o `maxRate` aplicado aparece no resultado. Todos os golden cases do Potássio da tabela passam **com igualdade exata dos números** (e a regeneração pelo motor novo confere com a tabela da story; qualquer diferença **bloqueia** até o @dev e o dono reconciliarem). Golden cases ELE-G-K01 a K23. Origem: P3 do dono.
14. **Caracterização antiga substituída por golden sem perda de cobertura.** Dado `caracterizacao-eletrolitos.test.ts` (85 casos do comportamento antigo), então: (a) `eletrolitos.cases.ts` **não é editado** (permanece como linha de base congelada); (b) um teste novo `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` executa **todos os 39 + 15 + 13 casos** de potássio, bicarbonato e cálcio da linha de base contra o motor novo e exige, para cada um, ou "resultado numérico igual ao antigo" ou "mudou" **com o ID do caso numa lista explícita** classificada em `P1`, `P3` ou `D-T1`, cada classe com a regra que a causa; um caso sem classificação reprova; a lista é o "delta" que o dono assina no artefato 1; (c) os testes "componente → função pura" de potássio, bicarbonato e cálcio (que dependem do componente antigo) são **removidos junto com o componente antigo** (Onda C) e substituídos pelos testes do AC21 sobre a mesma entrada; (d) os 9 + 9 casos de fósforo e magnésio e seus testes (os dois caminhos) **continuam executando**, só com o caminho de importação atualizado (AC17), **sem alterar nenhum valor esperado**; (e) `tests/coverage-floor.json` não tem valor rebaixado e a cobertura por arquivo dos motores é medida antes e depois (registrada no Dev Agent Record). Origem: ITER-004 (CLIN-001); decisão de não rebaixar o piso.
15. **Bicarbonato e cálcio "como estão" + endurecimento técnico (D-T1).** Então as fórmulas, o alvo padrão 14, os 25% e 50%, os fatores 9,3 e 27,2 e os textos de infusão **não mudam** (golden B01 a B04, C01 a C05); o que muda é só o contrato e o tratamento de entrada inválida: `blocked` `ELE_HC_SEM_DEFICIT` (mensagem atual de `:81` mantida como `userMessage`), `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (produto diferente de `gluconato` e `cloreto`), e `blocked` `ELE_ENTRADA_INVALIDA` para ausente/zero/negativo/não finito/malformado/fora do limite (AC10). Os limites de entrada **são os `min`/`max` que já existem no HTML** (K⁺ 0,5–8; peso 0,5–200; taxa do fluido 1–500 mL/h; HCO₃⁻ 1–40; alvo 8–24; dose de cálcio 0,1–3 mL/kg), movidos para o motor sem alteração e **a confirmar pelo dono no termo** (D-T1, Pergunta Q6). Origem: decisão "reativar como estão"; plano §4, §9 e CA-03.
16. **Parser puro do formulário.** Então `web/src/lib/forms/eletrolitos-form.ts` (padrão de `ira-form.ts`) lê os campos de texto com `readDecimalInput` (vírgula ou ponto; malformado é erro com a mensagem "Resultado não é válido", a mesma da decisão do dono para a IRIS, `ira-form.ts:20-21`), chama o motor e devolve ou erros por campo ou o `ClinicalEngineResult`; testes cobrem "4,5", "4.5", "1,5", "0,5", "1e", "--5", "" e "1,2,3" nos campos de peso, K⁺, taxa, HCO₃⁻, alvo e dose. **Absorve o CLIN-009 para a Reposição.** Origem: CLIN-009; plano §4 ("a interface não recalcula nem corrige resultados do motor").
17. **Magnésio e fósforo contidos no código.** Então `calcularMagnesio`, `calcularFosforo` (e os tipos `MagnesioRes`, `FosforoRes`) saem de `reposicao-eletrolitica-calculator.ts` **sem mudar uma linha da lógica** para `web/src/lib/reposicao-eletrolitica-contida.ts`; os subcomponentes `FosforoCalc` e `MagnesioCalc` saem de `ReposicaoEletroliticaCalculator.tsx` **sem mudar o JSX** para `web/src/components/ferramentas/ReposicaoEletroliticaContida.tsx` (arquivo **não importado por nenhuma página**); os testes de caracterização de fósforo e magnésio (os 2 caminhos, 18 casos) passam **com os mesmos valores esperados**; `tests/coverage-floor.json` ganha entrada **nova** para `reposicao-eletrolitica-contida.ts` em 95/90/100 com linha em `historico`; um guardrail novo (AC29) prova que nenhuma página, direta ou transitivamente, alcança esses dois arquivos. Origem: P4 do dono (magnésio contido; fósforo contido até D-fósforo).

### Onda C — interface construída e testada, página ainda contida

18. **Componente novo montável, página inalterada.** Dado o motor da Onda B, quando o @dev reescreve `ReposicaoEletroliticaCalculator.tsx`, então ele oferece **só três módulos** (potássio, bicarbonato, cálcio); **a página `page.tsx` continua exatamente como hoje** (`ClinicalReviewNotice`, `noindex`, sem importar o componente) até o AC28; os guardrails atuais de contenção (`referencias-clinicas.test.ts:36-60,123-160`) continuam passando sem edição nesta onda. Origem: invariante 5; ondas sugeridas pelo dono.
19. **Magnésio e fósforo na interface: forma mais conservadora (proposta).** Então a interface **não tem aba, formulário, rótulo de dose, faixa nem número** de magnésio ou fósforo; mostra, abaixo das abas, **uma única nota estática** (proposta de texto, a aprovar no inventário do artefato 1): "Magnésio e fósforo não estão disponíveis nesta versão: permanecem em revisão clínica." Motivo: uma aba desabilitada ainda expõe rótulos e convida a "destravar"; a nota informa sem oferecer dado. Um teste prova que o HTML do componente não contém "mEq/kg/dia", "mmol", "MgSO", "KH₂PO₄" nem as faixas "0,75–1,0", "0,15–0,3", "1,0–2,0", "0,03–0,06". Origem: P4 do dono.
20. **`Field`, vírgula decimal e região viva.** Então todos os campos usam `Field` de `@/components/ui/Field` (rótulo, dica, erro, `aria-describedby`, `aria-invalid`), como `type="text"` com `inputMode="decimal"`, leitura por `readDecimalInput` (AC16); o formulário usa `FormErrorSummary` + `useFormErrorFeedback(formRef)` com foco no primeiro campo inválido (padrão `IRACalculator.tsx:219-282`); o resultado, o bloqueio e o aviso ficam em região `aria-live="polite"` montada desde o primeiro render; **nenhuma ação clínica depende só de cor** (o bloqueio e o "excede" têm texto e ícone); `field-e-graficos.test.ts:31-38,66-73` é atualizado: a exceção nominal da Reposição **sai** da lista (as outras duas contidas ficam) e a Reposição passa a constar entre os formulários que exigem `Field` + `FormErrorSummary` (`MIGRATED_FORMS`, `:75-80`). Origem: CLIN-009; ITER-005 AC7–AC9; plano §10 `:310-318`.
21. **Interface não recalcula nem corrige o motor; textos revisados.** Então o componente só formata o resultado do motor com as regras de arredondamento do artefato 1; os textos "Protocolo seguro", "Duas opções seguras", "PROTOCOLO REAJUSTADO" e "Limite absoluto: 0,5 mEq/kg/h" **deixam de existir** (o teto exibido é o `maxRate` da faixa; os rótulos viram, por proposta a aprovar, "Dentro do teto da faixa (x mEq/kg/h)" e "Acima do teto da faixa (x mEq/kg/h): ajuste uma das opções"); o **aviso fixo do P2** aparece junto de **toda** dose de potássio (proposta de texto, usando as palavras do dono: "Antes de administrar potássio, confira a diurese (ausência de oligúria/anúria) e a função renal do paciente."); o resultado mostra `engineVersion` e `sourceSetVersion`; **qualquer mudança de campo, módulo ou produto limpa o resultado anterior** (plano §10 `:316`); o texto "Indicação: pH < 7,1 ou HCO₃⁻ < 12 mEq/L" é mantido **apenas se o dono o aprovar** como texto informativo (Pergunta Q8; sem ele o cálculo continua o mesmo). Testes unitários do parser + apresentação (puros, sem DOM) cobrem cada texto e cada limpeza de estado. Origem: P2 do dono; plano §10.
22. **Privacidade da interface.** Então um guardrail novo lê o componente e `eletrolitos-form.ts` e **falha** se aparecerem `fetch(`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon`, `document.cookie` ou `<form ... action=`; e o botão de envio permanece `disabled` até a hidratação (estado `pronto` definido em `useEffect`) **ou** o formulário impede o envio nativo por outro meio provado, de modo que valores digitados nunca vão para a URL (mitigação da hipótese do artefato 7). Origem: invariante 7; checklist §3 item 7.
23. **Semântica de abas e contraste.** Então as abas têm `role="tablist"`/`role="tab"`/`aria-selected` e navegação por setas **ou** são botões com `aria-pressed` (decisão do @ux-design-expert registrada no Dev Agent Record); os emojis decorativos saem ou ficam `aria-hidden`; nenhum `style={{` novo; os 6 testes `iter005-contraste-*.test.ts` continuam verdes e, se o componente usar classes de fundo ou texto fora das tabelas existentes, a tabela do teste é estendida (mesma força). Origem: ITER-005; `docs/ux/especificacao-contraste-e-field.md`.
24. **Prova de interface (limite honesto).** Então: (a) testes unitários do AC21 cobrem a lógica de interface; (b) um spec E2E novo `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` (grupo `authenticated-local`, **dormente** neste ambiente) cobre, com usuário sintético vet, os fluxos K⁺ 2,0 (excede), K⁺ 5,0 (bloqueio), bicarbonato bloqueado e cálcio, a digitação de "4,5" e "1,5", a região viva e o **axe com 0 violações nos estados com resultado nos dois temas**; (c) **neste ambiente só se prova por máquina o estado bloqueado do gate** (cenário `reposicao-bloqueada` em `a11y-scenarios.ts`, 2 temas) e o HTML do componente por testes unitários; a execução do (b) fica como **[Dono/@qa]** com o stack local (ou à mão, com sessão vet) antes da Onda D. Se o dono escolher acesso **público** em D-acesso, (b) passa para o grupo `public` e roda aqui. Origem: restrição de prova (Contexto); ITER-005 AC22.

### Onda D — reativação (gate **[Dono]**: termo assinado e fontes registradas)

Só começa quando: AC2 preenchido, AC4 assinado, AC8 assinado, `sourceSetVersion` definitivo e (se aplicável) AC24(b) executado.

25. **Pacote assinado = pacote testado.** Dado o termo assinado, então `web/scripts/hash-pacote-homologacao.mjs` (novo) imprime o sha256 de: `01-especificacao-clinica.md`, `03-matriz-inputs-regras-bloqueios.md`, `04-golden-cases.md`, `eletrolitos.golden.ts`, `reposicao-eletrolitica-calculator.ts`, `engine-result.ts`, `eletrolitos-versions.ts`, `eletrolitos-form.ts` e `ReposicaoEletroliticaCalculator.tsx`; o termo registra esses hashes, o commit e a data; `05-evidencias-suite.md` registra que a suíte rodou sobre esses hashes. Origem: plano §10 `:294,308` ("assinou o mesmo hash/versão do pacote").
26. **Acesso (D-acesso; recomendação: `VetOnlyGate`, estado `pilot`).** Então `page.tsx` monta `<VetOnlyGate initialStatus={serverStatus}>{serverStatus === 'allowed' ? <ReposicaoEletroliticaCalculator /> : null}</VetOnlyGate>` com `export const dynamic = 'force-dynamic'`; a função de papel do servidor é **extraída** de `injuria-renal-aguda/page.tsx:29-52` para `web/src/lib/ferramentas/vet-gate-status.ts` (com teste; a página da IRA passa só a importá-la, **sem mudar comportamento**; `iter005`/`clin009` e o E2E da IRA continuam verdes); a autorização é **por `profiles.role` do papel `vet`/`admin` como a IRA já faz** (esta é a regra de gate de ferramenta, **não** autorização de dado clínico por clínica, que não se aplica: a calculadora não lê dado de clínica). Origem: padrão da IRA; restrição de prova.
27. **Mecanismo de suspensão imediata, fail-closed (artefato 9).** Então existe **um único interruptor versionado**: `web/src/lib/clinical/eletrolitos-state.ts` exporta `ELETROLITOS_ESTADO: 'blocked' | 'pilot' | 'released' | 'suspended'` (hoje `'blocked'`; vira `'pilot'` na Onda D). A página e o motor leem **só essa constante**: com qualquer valor ≠ `'pilot'`/`'released'`, a página renderiza `ClinicalReviewNotice` (sem montar o componente) e o motor devolve `blocked` (`ELE_SUSPENSO`) para qualquer entrada, **inclusive se a página já estiver carregada** (o motor checa a constante a cada chamada; plano §9 `:281`: "nem continuar disponível apenas porque a falha ocorreu depois do carregamento"). Suspender = trocar a constante para `'suspended'` e fazer deploy (rollback fail-closed = reverter o commit de reativação). Testes: cada estado ≠ pilot/released bloqueia **todos** os golden cases; o guardrail AC28 liga o estado ao termo. **Limite declarado (registrar no artefato 9):** o interruptor exige novo deploy; um interruptor sem deploy (variável de ambiente lida no servidor) é uma **alternativa a decidir** (Pergunta Q9), com o custo de abrir configuração em produção (invariante 6). Origem: checklist §3 item 9; plano §2 e §9.
28. **Guardrail de liberação (fail-closed no CI).** Então um teste novo `web/tests/unit/guardrails/homologacao-liberacao.test.ts` falha se, **e só se**, a página da Reposição deixou de conter `ClinicalReviewNotice` ou `ELETROLITOS_ESTADO` ≠ `'blocked'` **e** qualquer uma destas for falsa: `08-termo-de-homologacao.md` com `Status: ASSINADO`, nome/CRMV e data preenchidos; versão do termo = `ELETROLITOS_ENGINE_VERSION`; `sourceSetVersion` sem `PENDENTE`; hashes do termo = hashes calculados na hora (AC25); `04-golden-cases.md` sem nenhuma linha `PENDENTE`; `02-registro-de-fontes.md` sem `[PREENCHER — DONO]`. Antes da Onda D o teste passa por a página estar contida. Origem: invariante 5; plano §2 (sem transição automática).
29. **Fluidoterapia, Dieta, Mg e P provadamente contidos.** Então `referencias-clinicas.test.ts` é editado **sem enfraquecer**: (a) `containedTools` (`:38-52`) perde a Reposição e mantém Fluidoterapia e Dieta; (b) `CONTAINED_ROUTES` (`:66`) e a lista `forbidden` (`:125-131`) passam a ter: `lib/fluidoterapia-calculator.ts`, `FluidoterapiaCalculator.tsx`, `DietaRenalCalculator.tsx`, **`lib/reposicao-eletrolitica-contida.ts` e `ReposicaoEletroliticaContida.tsx`**; (c) um teste novo afirma que **a única página** que alcança `lib/reposicao-eletrolitica-calculator.ts` e `ReposicaoEletroliticaCalculator.tsx` é `app/ferramentas/reposicao-eletrolitica/page.tsx`; (d) o teste de sitemap mantém Fluidoterapia e Dieta fora e passa a exigir a decisão de D-sitemap para a Reposição; (e) mutações: reintroduzir um import de `ReposicaoEletroliticaContida` ou de `FluidoterapiaCalculator` em qualquer página faz o teste falhar (registrar no Dev Agent Record). Origem: P5 do dono.
30. **Página, cartões, sitemap e E2E.** Então: `page.tsx` perde `ClinicalReviewNotice` e `robots: { index: false }` **apenas** nesta onda (o texto de contenção "Em revisão clínica" da página vira o cabeçalho da ferramenta), mantendo o `ilha-clara`, `Header` e `Footer`; os cartões de `ferramentas/page.tsx:76-87` e `FerramentasShowcase.tsx:88-97` passam de "Em revisão / Ver status" para o acesso real ("Login vet"); `sitemap.ts` **não** inclui a Reposição nesta story (D-sitemap, recomendação conservadora: ficar fora durante o piloto; a decisão de indexar é posterior); `tools-functional.spec.ts` (`:15-19,41-42,312-318`) e `seo-metadata.spec.ts` (`:26,43-60`) são ajustados: "Em revisão" e "Ver status" passam de 3 para **2**, "Login vet" de 1 para **2**, a Reposição sai de `clinicalReviewRoutes` e entra em `professionalToolRoutes` (estado bloqueado do gate), e Fluidoterapia e Dieta **continuam** nos testes de contenção; `a11y-scenarios.ts:273` troca `contida-reposicao-eletrolitica` por `reposicao-bloqueada` (heading "Acesso restrito a profissionais" ou "Não foi possível validar seu acesso", como `ira-bloqueada`), 2 temas, **0 violações**. Origem: invariante 5; D-acesso.
31. **Rollback e suspensão testados.** Então um teste unitário (e o E2E do estado bloqueado) prova: com `ELETROLITOS_ESTADO = 'suspended'` a página mostra a contenção e o motor bloqueia tudo (AC27); o procedimento do artefato 9 é executado **em local** (trocar a constante, rodar `npm test` e `npm run build`, conferir o HTML) e o resultado vai ao Dev Agent Record. **[Dono]** confirma o canal de incidente e o responsável de plantão. Origem: plano §10 `:327,338`.

### Onda F — fósforo (condicionada à resposta do dono; **não bloqueia o Done**)

32. **Fósforo só com resposta do dono (D-fósforo).** Dado que o dono informe (a) o **limite sérico** abaixo do qual se calcula (com unidade), (b) as **taxas por faixa** e a duração, (c) produto/diluição e (d) monitoramento, então: `calcularFosforo` passa ao contrato, **exige fósforo sérico** (campo novo, vírgula decimal, `Field`), **bloqueia** acima do limite e quando o fósforo não foi medido, e **os pontos médios fixos (0,045/0,02 mmol/kg/h) deixam de existir**; novos golden cases (assinados) e artefatos 1 a 9 do fósforo (`docs/clinical/eletrolitos/fosforo/…`) entram **antes** do código; só então o módulo sai de `reposicao-eletrolitica-contida.ts`. **Sem a resposta até o fim da Onda D, o AC32 sai para `HOMOL-001.1`** por decisão do @po (Change Log), e a story fecha sem ele. Origem: P4 do dono (fósforo).

### Invariantes, gates e fechamento

33. **Invariantes e segurança.** Nenhuma migration; `supabase/` e `supabase/migrations*`/`tests*` com diff vazio; nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo (contagem antes/depois em `web/src`); diff vazio nos arquivos de Fluidoterapia e Dieta (lista da seção Restrições); nenhum deploy; nenhuma PII em fixtures, logs e relatórios; o único consumidor de service role continua sendo o que já era (a story não adiciona nenhum). Origem: `.claude/CLAUDE.md`, invariantes 1 a 7.
34. **Gates verdes e piso.** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso: nenhum escopo cai abaixo de `tests/coverage-floor.json`; motor da Reposição ≥ 95/90/100; arquivos novos de `src/lib` ≥ piso do escopo e, os nomeados, 95/90/100 com linha em `historico`), `npm run build`, `npm run check:predeploy` (ou os mesmos passos com a ressalva do Chromium do ambiente, como na `ITER-006`) e `npm run check:migrations` verdes em `web/`; E2E grupo `public` verde com a mudança de contagens do AC30; `docs/STATUS.md` e `docs/README.md` atualizados (story, pasta `docs/clinical/eletrolitos/`, estado do motor, `main`); `graphify update .` ao fim. O CI remoto fica verde **depois** do push do @devops, com confirmação do dono. Origem: gate de saída de `.claude/CLAUDE.md`.
35. **QA gate.** `@qa *qa-gate` reexecuta os gates, confere com evidência AC1 a AC31 e AC33 a AC35 (AC32 só se a Onda F ocorreu; AC2, AC4, AC8 e AC24(b) são **[Dono]**/dormentes e registrados como tal), faz a revisão manual no lugar do CodeRabbit (nenhuma regra clínica sem origem na decisão do dono ou no código existente; golden cases = motor; textos do inventário; contenção das outras três; guardrails não enfraquecidos), roda **mutações** (ver Testing) e registra o veredito e as limitações (axe dos estados com resultado só em grupo autenticado). Origem: comando da sprint.

## Decisões

| # | Decisão | Quem decide | Recomendação conservadora | Onde registrar | Bloqueia |
|---|---|---|---|---|---|
| **D-fósforo** | Limite sérico de fósforo e taxas por faixa (e produto, duração, monitoramento) | **Dono** | Manter o fósforo **contido** como o magnésio (já é o padrão enquanto não houver resposta); não derivar limite nem taxa do código atual | Esta tabela e `docs/clinical/eletrolitos/fosforo/` | **Só a Onda F** (AC32) |
| **D-acesso** | Calculadora **pública** ou atrás de `VetOnlyGate` | **Dono** | **`VetOnlyGate` (papel `vet`/`admin`), estado `pilot`** (plano §10 `:337`: liberar primeiro no papel de piloto). Motivo: a dose de KCl é prescritiva e o público do site inclui tutores; a IRA já usa o padrão. **Custo declarado:** estados com resultado só são provados por máquina em grupo autenticado (dormente) ou à mão; a opção pública os prova agora, mas expõe a dose a leigos | Termo (AC8) e Dev Agent Record | Onda D (AC26) |
| **D-sitemap** | Incluir a Reposição no `sitemap.ts` | **Dono** | **Não incluir** durante o piloto; `noindex` sai (ordem do dono) mas a rota fica fora do sitemap e atrás do gate | Termo | Onda D (AC30) |
| **D-T1** | Endurecimento técnico do contrato: entradas ausentes, zero, negativas, malformadas, fora dos limites do HTML e produto de cálcio desconhecido viram `blocked`; alvo digitado 0 deixa de virar 14 | **Dono** (aprovar no termo) | Aprovar: é requisito do plano §4/§9/CA-03 (nenhuma dose negativa, nenhum fator trocado em silêncio) e **não altera** nenhuma fórmula ou valor decidido | Artefatos 1 e 3, termo | Onda B (AC15) |
| D-T2 | Como a igualdade ao teto é decidida em ponto flutuante | @architect (com @dev), assinado pelo dono no artefato 1 | Tolerância absoluta de 1e-9 mEq/kg/h na comparação `taxa > teto` | Artefato 1 | AC13 (borda) |
| D-T3 | Onde fica a função de papel do servidor | @architect | Extrair para `src/lib/ferramentas/vet-gate-status.ts` (a IRA importa), em vez de duplicar | Dev Agent Record | AC26 |
| D-T4 | Interruptor da suspensão: constante versionada (exige deploy) × variável de ambiente (sem deploy) | **Dono** (Pergunta Q9) | Constante versionada (nenhuma configuração nova em produção; invariante 6) | Artefato 9 | AC27 |
| D-T5 | Como provar o axe dos estados com resultado se a página é gateada | @qa + @architect | Spec no grupo `authenticated-local` + execução [Dono/@qa] antes da Onda D; estado bloqueado no `public` | Dev Agent Record | AC24 |

## Perguntas que ainda dependem do dono

1. **Q1 (fontes).** Referência completa de cada regra: escala de potássio (edição/página de DiBartola ou outra), tetos por faixa, fórmula do bicarbonato (fator 0,3, alvo 14, frações 25/50%), conteúdo de cálcio por mL de cada produto, tempos de infusão. Sem isso o artefato 2 fica vazio e a Onda D não abre. (Alternativa a decidir: registrar cada regra como "decisão clínica do responsável, data" com ressalva escrita no termo; o plano §6 pede URL primária, então seria uma exceção sua.)
2. **Q2 (fósforo).** Limite sérico (valor e unidade), taxas por faixa, duração, produto/diluição, monitoramento.
3. **Q3 (acesso e indexação).** `VetOnlyGate` (recomendado) ou público; entrar ou não no sitemap.
4. **Q4 (cálcio por produto).** A tela diz gluconato 0,5–1,5 mL/kg e cloreto 0,1–0,2 mL/kg (`ReposicaoEletroliticaCalculator.tsx:276`), mas o campo aceita até 3 mL/kg para os dois (cloreto 3 mL/kg × 3 kg = 245 mg de Ca elementar, mais de 15× o teto da dica). Impor limite superior por produto? Quais valores?
5. **Q5 (textos).** Aprovar ou reescrever o aviso do P2, o bloqueio do P1, os rótulos "dentro/acima do teto" e a nota de magnésio/fósforo (inventário do artefato 1).
6. **Q6 (limites de entrada).** Confirmar K⁺ 0,5–8, peso 0,5–200 kg, taxa do fluido 1–500 mL/h, HCO₃⁻ 1–40, alvo 8–24, dose de cálcio 0,1–3 mL/kg como limites do motor.
7. **Q7 (efeito do P3).** Com 10 kg e 50 mL/h (5 mL/kg/h), **4 das 5 faixas** (K⁺ ≥ 2,0) excedem o teto graduado e mostram as opções A/B, porque a dose de KCl por 250 mL da tabela já entrega acima do teto da própria faixa a essa taxa. É a intenção? (Não muda a regra; só confirma que o dono viu o efeito.)
8. **Q8 (bicarbonato "como está" × plano).** Aceitar por escrito, no termo, que o bicarbonato é liberado **sem** os campos exigidos pelo plano §3 (gasometria/contexto, amostra datada, perfusão, ventilação, sódio, causa) e que o texto "Indicação: pH < 7,1 ou HCO₃⁻ < 12" fica só informativo (o cálculo roda para qualquer HCO₃⁻ abaixo do alvo). Idem para o P2 (plano manda bloquear sem diurese/função renal avaliadas; a decisão é só avisar) e para monitoramento/bomba do potássio.
9. **Q9 (suspensão).** Suspender por constante versionada (novo deploy) ou por variável de ambiente (sem deploy)? Canal de incidente e responsável de plantão.
10. **Q10 (assinatura dos golden cases).** Revisar e assinar a tabela da Onda A, incluindo K15 a K21 (igual ao teto), B02 (efeito do arredondamento) e C07.

## Definição de pronto

- AC1 a AC31, AC33 a AC35 atendidos e evidenciados no Dev Agent Record (saídas dos gates, regeneração dos golden cases pelo motor e comparação com a tabela, tabela de mutações, medição de cobertura por arquivo antes/depois, contagem de `style={{`).
- **[Dono]** AC2 (fontes), AC4 (golden assinados) e AC8 (termo assinado) cumpridos **antes da Onda D**; a reativação sem eles é impossível por máquina (AC28). Se o dono não responder, a story fecha **sem** a Onda D (Status `Done` parcial pelo @po, com a Onda D e a F em `HOMOL-001.1`) e a página segue contida: o gate protege o estado.
- Fluidoterapia e Dieta com diff vazio e provadamente contidas; magnésio e fósforo inalcançáveis a partir de qualquer página.
- Nenhum deploy; nenhum push feito pelo executor. `@qa *qa-gate` com PASS, CONCERNS ou WAIVED.

## Fora de escopo

- **Fluidoterapia e Dieta renal** (decisão P5): nenhuma mudança, inclusive de texto e de `Field`.
- **Magnésio** (contido por decisão) e **fósforo** (Onda F, condicionada).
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

Ondas na ordem do dono: A → B → C → D (+ F). Uma onda só começa quando o critério de saída da anterior está no Dev Agent Record, **exceto** quando indicado. Commits pequenos e reversíveis.

### Onda A — artefatos documentais e golden cases para assinatura (@dev + @qa; @analyst para a 02)
**Saída:** AC1 a AC9 como **rascunho assinável**; gate **[Dono]** de assinatura dos golden cases (AC4).
- [ ] A0. Ler `web/node_modules/next/dist/docs/` só se for tocar `page.tsx` (não é desta onda); rodar `graphify update .` e `graphify affected "calcularPotassio()"` para o raio de impacto (e grep, porque o harness é cego ao `graphify`)
- [ ] A1. Regenerar a tabela de golden cases com um script **fora do repositório** aplicando fórmulas + decisões, conferir com os valores desta story (AC4)
- [ ] A2. Criar `docs/clinical/eletrolitos/01` a `09` com cabeçalhos e campos (AC1 a AC9); `02` com `[PREENCHER — DONO]`; `08` com `AGUARDANDO ASSINATURA`
- [ ] A3. `homologacao-eletrolitos-docs.test.ts` (existência, cabeçalhos, `[PREENCHER — DONO]` não editado, matriz × `ruleId`) — o teste de `ruleId` × código só vira obrigatório na Onda B
- [ ] A4. Entregar ao dono: tabela de golden cases + as Perguntas Q1 a Q10
- [ ] **[Dono]** assinar os golden cases (Q10) e responder Q4, Q5, Q6, Q7, Q8

### Onda B — motor, contrato, caracterização e testes (@dev + @qa; depende da assinatura dos golden)
**Saída:** AC10 a AC17.
- [ ] B1. `clinical/engine-result.ts`, `eletrolitos-versions.ts`, `eletrolitos-state.ts` (`'blocked'`) com testes (AC10, AC11, AC27 parte do estado)
- [ ] B2. `calcularPotassio` (P1, P3, contrato), bicarbonato e cálcio (contrato + D-T1), com `ruleId`s (AC12, AC13, AC15)
- [ ] B3. Mover Mg e P sem mudar lógica (`reposicao-eletrolitica-contida.ts`), ajustar imports dos testes antigos e do `coverage-floor.json` (entrada nova) (AC17)
- [ ] B4. `eletrolitos-form.ts` (CLIN-009) com testes de vírgula (AC16)
- [ ] B5. `homologacao-eletrolitos.test.ts` (golden, fronteiras, propriedades) e `caracterizacao-eletrolitos-delta.test.ts` com a lista classificada (AC13, AC14); medir cobertura por arquivo antes/depois
- [ ] B6. Preencher `03`, `05` (rascunho), `06` e fechar o teste de `ruleId` × código

### Onda C — interface construída e testada; página ainda contida (@dev + @ux-design-expert + @qa)
**Saída:** AC18 a AC24.
- [ ] C0. Spike do @architect/@qa: confirmar a via de prova do axe dos estados com resultado (D-T5)
- [ ] C1. Reescrever o componente (3 módulos, `Field`, resumo, região viva, textos, versões, limpeza de estado, aba semântica); mover `FosforoCalc`/`MagnesioCalc` para `ReposicaoEletroliticaContida.tsx` (AC17, AC18 a AC23)
- [ ] C2. Guardrail de privacidade e de ausência de Mg/P (AC19, AC22); atualizar `field-e-graficos.test.ts` (AC20)
- [ ] C3. Spec `reposicao-eletrolitica-autenticado.spec.ts` (grupo `authenticated-local`) e registro em `e2e-groups.json` (AC24)
- [ ] C4. Confirmar que `page.tsx` e os guardrails de contenção **não mudaram** (AC18); `lint`, `typecheck`, `test`, `build`

### Onda D — reativação (**[Dono]**: termo assinado + fontes)
**Saída:** AC25 a AC31.
- [ ] **[Dono]** informar as fontes (Q1), responder Q3 e Q9, assinar o termo
- [ ] D1. Preencher `02`, `05`, `07`, `08`, `09` com hashes, commit, data; `ELETROLITOS_SOURCE_SET_VERSION` definitivo; `ELETROLITOS_ESTADO = 'pilot'` (AC25, AC27)
- [ ] D2. Extrair `vet-gate-status.ts`, montar a página com `VetOnlyGate`, remover `ClinicalReviewNotice` e `noindex` (AC26, AC30)
- [ ] D3. Guardrail de liberação e reescrita dos guardrails de contenção sem enfraquecer, com mutações (AC28, AC29)
- [ ] D4. Cartões, showcase, E2E, `a11y-scenarios.ts` (AC30); teste de suspensão e rollback em local (AC31)
- [ ] D5. Gates completos (AC34); STATUS, README, `graphify update .`
- [ ] **[Dono/@qa]** executar o spec autenticado (AC24 b) com o stack local, se aplicável

### Onda F — fósforo (**[Dono]**: resposta de D-fósforo; condicional)
**Saída:** AC32.
- [ ] F1. Artefatos 1 a 9 do fósforo e golden cases assinados **antes** do código
- [ ] F2. Motor com fósforo sérico obrigatório e bloqueio; interface; retirar o fósforo do contido
- [ ] F3. Sem resposta até o fim da D: mover o AC32 para `HOMOL-001.1` (Change Log do @po)

### Fechamento (@qa)
- [ ] `@qa *qa-gate` (AC35)

## Dev Notes

- **`ruleId`s propostos** (a matriz AC6 os usa; o dono assina no artefato 1): `ELE-K-01` faixa por K⁺ (`k < max`, limite superior exclusivo); `ELE-K-02` KCl por 250 mL escalado ao frasco; `ELE-K-03` teto graduado por faixa (P3); `ELE-K-04` bloqueio K⁺ ≥ 5,0 (P1); `ELE-K-05` aviso fixo de diurese e função renal (P2); `ELE-K-06` opções A/B com o `maxRate` da faixa; `ELE-HC-01` déficit; `ELE-HC-02` alvo padrão 14; `ELE-HC-03` doses 25% e 50%; `ELE-HC-04` bloqueio alvo ≤ medido; `ELE-CA-01` volume = dose × peso; `ELE-CA-02` Ca elementar por produto; `ELE-CA-03` produto desconhecido bloqueia; `ELE-GER-01` entrada inválida; `ELE-GER-02` arredondamento só na apresentação; `ELE-GER-03` estado suspenso bloqueia. **Nenhum `ruleId` tem fonte até Q1.**
- **Arredondamento só na apresentação (plano §4 `:78`).** O motor devolve valores brutos e a camada de apresentação aplica os arredondamentos assinados; o arredondamento **atual** do motor (bicarbonato e cálcio já arredondam dentro do motor, `:87-90,107-108`) muda de lugar sem mudar o número exibido: a suíte compara o **texto exibido** com o dos golden cases, e o valor bruto com a tabela de "bruto".
- **Reaproveite, não recrie:** `web/src/lib/forms/decimal-input.ts`, `ira-form.ts` (modelo), `ui/Field.tsx` (`Field`, `FormErrorSummary`), `hooks/useFormErrorFeedback.ts`, `VetOnlyGate.tsx`, `a11y-scenarios.ts`/`accessibility-axe.spec.ts`, `tests/e2e-groups.json` (todo spec novo entra num grupo; `e2e-groups.test.ts` falha senão), `tests/unit/support/characterization/*` (não alterar `*.cases.ts`), `tests/unit/support/contrast.ts`.
- **Harness × `Field`.** `field-e-graficos.test.ts:66-73` proíbe `ui/Field` no componente por causa do harness (ITER-005 AC10). Depois da Onda C o componente **sai** do harness (os testes de K/HCO₃/Ca passam a ser sobre `eletrolitos-form.ts`, sem DOM); os subcomponentes Mg/P, que **continuam** no harness, ficam em `ReposicaoEletroliticaContida.tsx` **sem** `Field` (por isso a exceção nominal das contidas passa a valer para esse arquivo, **não** para o componente novo).
- **Piso.** `coverage-floor.json` por arquivo: manter `reposicao-eletrolitica-calculator.ts` em 95/90/100 (agora só K/HCO₃/Ca; o código de Mg/P sai e leva consigo suas linhas e testes); entradas novas: `reposicao-eletrolitica-contida.ts`, `clinical/engine-result.ts`, `forms/eletrolitos-form.ts`, `ferramentas/vet-gate-status.ts`, todas 95/90/100, `aPartirDe: "HOMOL-001"`, com `historico` do @qa. `src/lib/supabase/{client,server,service}.ts` seguem excluídos; `vet-gate-status.ts` recebe o cliente por injeção para ser testável.
- **Next 16.** Páginas com `cookies()`/`force-dynamic` mudam o modo de renderização (a IRA já é assim; CSP híbrida da ITER-003). Ler o guia antes de editar `page.tsx`.
- **Comparação de pontos flutuantes (D-T2).** Casos K17 a K21 foram escolhidos por igualdade exata no motor atual; qualquer reescrita da aritmética (por exemplo, ordem das multiplicações) pode quebrar a igualdade; por isso a comparação e a ordem das operações entram na especificação.
- **Mutações do @qa (mínimo).** (1) trocar `>=` por `>` no bloqueio de 5,0; (2) voltar o teto para `0.5` em um dos três usos; (3) trocar a ordem dos limites da `K_TABLE`; (4) alterar `0.3` ou `14`; (5) trocar 9,3 por 27,2; (6) remover a limpeza de resultado ao mudar campo; (7) trocar `'blocked'` por `'pilot'` com termo não assinado; (8) importar `ReposicaoEletroliticaContida` em uma página; (9) editar um golden sem trocar a `engineVersion`; (10) preencher `[PREENCHER — DONO]` sem autoria. Cada uma precisa ser **detectada** (registrar no Dev Agent Record).
- **Graphify** não enxerga o harness por caminho em string: usar grep pelo nome-base além do `graphify affected` (aprendizado da `ITER-006`).

## Testing

- **Unidade (`node:test`):** `homologacao-eletrolitos.test.ts` (golden, fronteiras de faixa, igualdade ao teto, bicarbonato, cálcio, `blocked` sem número, propriedades: peso vezes dois dobra o absoluto e mantém o por-kg, monotonicidade do déficit, nenhuma saída negativa); `caracterizacao-eletrolitos-delta.test.ts`; `eletrolitos-form.test.ts` (vírgula, malformado); `engine-result.test.ts`; `eletrolitos-state.test.ts`; `vet-gate-status.test.ts`; `homologacao-eletrolitos-docs.test.ts`; `guardrails/homologacao-liberacao.test.ts`; guardrail de privacidade e de ausência de Mg/P; guardrails de contenção reescritos; os 6 `iter005-contraste-*` e o piso de cobertura sem queda.
- **E2E:** grupo `public`: estado bloqueado da Reposição (heading do gate), contenção de Fluidoterapia e Dieta, contagens de cartões, sitemap sem as três, axe do estado bloqueado em 2 temas, `noindex` das duas contidas. Grupo `authenticated-local` (dormente aqui): `reposicao-eletrolitica-autenticado.spec.ts` com axe dos estados com resultado.
- **Comparação antes/depois (@qa):** delta classificado dos 67 casos de K/HCO₃/Ca; os 18 casos de Mg/P idênticos; cobertura por arquivo; contagem de `style={{`; diff vazio das contidas.
- **Limites declarados:** o axe e o E2E dos estados com resultado exigem sessão vet (grupo autenticado dormente; sem Docker neste ambiente) se o acesso for gateado; a homologação **clínica** é do dono e não é provada por máquina; tamanho e comportamento em produção não são medidos (nada sobe).

## Riscos

- **Reativar sem fonte.** Mitigação: o guardrail AC28 impede a reativação com `[PREENCHER — DONO]` ou `PENDENTE`; o dono pode optar por registrar "decisão clínica do responsável" com ressalva (Q1).
- **Assinar golden cases com valores errados.** Mitigação: valores derivados só das fórmulas e da tabela existentes, regenerados pelo motor e comparados; arredondamento e igualdade em ponto flutuante expostos (B02, K17 a K21).
- **Efeito do P3 não percebido** (Q7): com as taxas usuais, quase toda faixa excede o teto e a ferramenta passa a mostrar as opções A/B na maioria dos casos. Mitigação: pergunta explícita ao dono e golden K02 a K06.
- **Divergência plano × decisão do dono** (P2 só avisa; bicarbonato sem contexto; sem bomba/monitoramento). Mitigação: ressalvas escritas e assinadas no termo (AC8), não reinterpretadas; o plano de revalidação **não** é editado por esta story.
- **Bloqueio por K⁺ ≥ 5,0 sem verificar função renal ou unidade** (um K⁺ digitado em outra unidade, por exemplo mmol/L = mEq/L para o K⁺, mas µmol ou mg/dL não): a interface rotula "mEq/L" e o motor não converte; unidade desconhecida não existe como campo. Mitigação: rótulo e dica de unidade no `Field` e texto de bloqueio.
- **Envio nativo do `<form>` antes da hidratação põe valores na URL** (LGPD/invariante 7; hipótese a provar no navegador). Mitigação: AC22.
- **Prova limitada do axe dos estados com resultado** se o acesso for gateado (grupo autenticado dormente). Mitigação: spec escrito e executado por **[Dono/@qa]** com stack local antes da Onda D; opção pública (D-acesso) elimina o limite ao custo de expor a dose.
- **Mover Mg/P quebra a caracterização ou o piso.** Mitigação: mover sem mudar lógica, mesmos valores esperados, entrada nova no piso, `historico` do @qa.
- **Conflito de merge com `ITER-006.1`** em `FerramentasShowcase.tsx`/`ferramentas/page.tsx`. Mitigação: só o cartão da Reposição é tocado; ordem de merge decidida pelo @devops.
- **Promover de `blocked` para `released` por engano.** Mitigação: estado `pilot` na Onda D; `released` é decisão posterior do dono, com novo termo (plano §2: sem transição automática).
- **Dono sem resposta.** Mitigação: a story fecha sem a Onda D (Definição de pronto); nada vai ao ar sem o termo.

## Complexidade

**L** (cerca de 4 a 6 dias de agente, sem contar as respostas e assinaturas do dono): a Onda A é redação e conferência; a B é a mais densa (contrato, P1/P3, delta de caracterização, mover Mg/P, parser); a C reescreve o componente e os guardrails de `Field`; a D é curta, mas protegida por gates que dependem do dono. Valor: fecha a primeira calculadora clínica com termo assinado, fonte registrada, contrato fail-closed, interruptor de suspensão e guardrail de liberação no CI, deixando o molde para Fluidoterapia e Dieta.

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

_(a preencher pelo @po em `*validate-story-draft`)_

## File List

_(prevista; o @dev atualiza ao implementar)_

**Criados (previstos):**
- `docs/clinical/eletrolitos/01-especificacao-clinica.md` a `09-plano-monitoramento-rollback.md` (9 arquivos; mais `fosforo/` na Onda F)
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
- `web/src/lib/reposicao-eletrolitica-calculator.ts` (contrato, P1, P3, D-T1; sem Mg/P)
- `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (reescrito)
- `web/src/app/ferramentas/reposicao-eletrolitica/page.tsx` (**só na Onda D**), `web/src/app/ferramentas/injuria-renal-aguda/page.tsx` (só importa `vet-gate-status.ts`, Onda D)
- `web/src/app/ferramentas/page.tsx`, `web/src/components/marketing/FerramentasShowcase.tsx` (cartão da Reposição, Onda D)
- `web/tests/unit/caracterizacao-eletrolitos.test.ts` (só Mg/P e imports), `web/tests/unit/guardrails/referencias-clinicas.test.ts`, `web/tests/unit/guardrails/field-e-graficos.test.ts`, `web/tests/coverage-floor.json` (**só entradas novas** + `historico`)
- `web/tests/e2e/tools-functional.spec.ts`, `seo-metadata.spec.ts`, `a11y-scenarios.ts`, `web/tests/e2e-groups.json`
- `docs/STATUS.md`, `docs/README.md`, esta story

**Sem alteração (conferir diff vazio):** `tests/unit/support/characterization/*.cases.ts`, `web/src/lib/{fluidoterapia,dieta-renal}-calculator.ts`, `FluidoterapiaCalculator.tsx`, `DietaRenalCalculator.tsx`, suas páginas, `supabase/`, `.aiox-core/core/`.

## Dev Agent Record

_(a preencher pelo @dev)_ Registrar por onda: commits, comandos e resultados dos gates, regeneração dos golden cases (motor × tabela), delta classificado, cobertura por arquivo antes/depois, contagem de `style={{`, tabela de mutações (10), decisão de D-T5 e D-acesso, e as respostas do dono (data e texto) a Q1 a Q10.

## QA Results

_(a preencher pelo @qa em `*qa-gate`)_

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-03 | 0.1 | Story criada em Draft (@sm, `*draft`, modo autônomo). ID `HOMOL-001` porque `CLIN-001` já é achado do gate da `ITER-004`. Decisões clínicas do dono de 2026-12-03 registradas textualmente (P5, P1, P2, P3, P4 magnésio e fósforo, bicarbonato e cálcio, fontes). Levantamento do motor, componente, página e guardrails em `4b4dc69`; 9 artefatos como ACs com caminho em `docs/clinical/eletrolitos/`; tabela de 41 golden cases propostos, calculados fora do repositório, com assinatura pendente; ondas A, B, C, D e F; 10 perguntas ao dono. | @sm |
