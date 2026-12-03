# 06 — Matriz de rastreabilidade: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 6; plano §10 e §11 item 6; checklist §3 item 6). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Motor:** `eletrolitos-1.1.0` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- O teste `web/tests/unit/homologacao-eletrolitos-docs.test.ts` falha se um `ruleId` do motor não está nesta matriz, se um `ruleId` desta matriz não existe no código ou se um `ruleId` não tem golden case. As regras `ELE-P-*` existem no código desde a Onda F (`calcularFosforoIV`).
- Nenhum agente teve acesso às obras: a coluna de resultado da seção 2 é só do dono.

## 1. fonte → regra → código → teste → interface

Código: `web/src/lib/reposicao-eletrolitica-calculator.ts` (motor `eletrolitos-1.1.0`, Onda B; a coluna cita `arquivo:linha` de uma linha que traz o `ruleId`, conferido pelo teste dos documentos). Teste: `web/tests/unit/homologacao-eletrolitos.test.ts` (golden pelo ID). Interface: componente novo das Ondas C e F (`web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`, textos em `web/src/lib/clinical/eletrolitos-apresentacao.ts`, com os IDs do inventário do 01 §6); nenhuma página o monta enquanto o estado for `blocked` (a página segue contida).

| ruleId | Fonte (02) | Regra | Código | Teste (caso) | Interface |
|---|---|---|---|---|---|
| ELE-K-01 | SRC-ELE-K-DIBARTOLA-2012-CAP5; fronteira ↓ decisão do dono | faixa `K⁺ < limite` (tabela 5-2) | `reposicao-eletrolitica-calculator.ts:161` | K01–K11, K26, K27 | rótulo da faixa (Onda C) |
| ELE-K-02 | SRC-ELE-K-DIBARTOLA-2012-CAP5 | KCl em mEq/L escalado ao frasco; mL de KCl | `reposicao-eletrolitica-calculator.ts:173` | K01–K11, K15, K17, K19, K22, K26, K27 | "KCl no frasco" (mEq e mL) (Onda C) |
| ELE-K-03 | SRC-ELE-K-DIBARTOLA-2012-CAP5 (nota de rodapé) | teto 0,5 sobre o K total, `>` estrito, veredito em decimal exato (`clinical/decimal-exato.ts`) | `reposicao-eletrolitica-calculator.ts:163` | K14–K21, K25; `eletrolitos-teto-exato.test.ts` (oráculo racional) | TXT-K-10 (Onda C) |
| ELE-K-04 | decisão P1 | K⁺ ≥ 5,0 bloqueia | `reposicao-eletrolitica-calculator.ts:159` | K12, K13 | TXT-K-06 |
| ELE-K-05 | decisão P2 | aviso fixo de diurese e função renal | `reposicao-eletrolitica-calculator.ts:96` | todo `ok` de potássio | TXT-K-08 (Onda C) |
| ELE-K-06 | decisão do dono (item 1); resposta 5 | K⁺ do fluido-base obrigatório, 0 válido; aviso de infusões | `reposicao-eletrolitica-calculator.ts:152` | K19–K24, I05 | campo "K⁺ do fluido-base (mEq/L)", TXT-K-09 (Onda C) |
| ELE-K-07 | resposta 4 do dono (bloqueia sem números) | excedeu → bloqueio sem dose | `reposicao-eletrolitica-calculator.ts:171` | K14, K16, K18, K20, K21, K25 | TXT-K-07 |
| ELE-K-08 | decisão do dono (resposta 10, 2026-12-03, "Sempre que passar de 60"); fundamento informado: SRC-ELE-K-DIBARTOLA-2012-CAP5, p. 107 | aviso sempre que o K total na bolsa (KCl da faixa + K⁺ do fluido-base) > 60 mEq/L, estrito, em decimal exato, em qualquer faixa | `reposicao-eletrolitica-calculator.ts:175` | K01, K17, K22, K28, K29, K30, K32, K33, K34 (com aviso); K31 (60 exato, sem aviso) | TXT-K-11 (Onda C) |
| ELE-HC-01 | SRC-ELE-HC-BRYANT-2010 | 0,3 × peso × déficit de base (déficit = \|BE\|) | `reposicao-eletrolitica-calculator.ts:207` | B01–B05, B10 | TXT-HC-07 (total; Onda E) |
| ELE-HC-02 | SRC-ELE-HC-BRYANT-2010 | extremos 25% e 50% | `reposicao-eletrolitica-calculator.ts:209` | B01–B05, B10 | TXT-HC-04 (Onda C) |
| ELE-HC-03 | SRC-ELE-HC-BRYANT-2010 | avisos (fração, lentamente, gasometria em 30 min) | `reposicao-eletrolitica-calculator.ts:213` | B01–B05, B10 | TXT-HC-05, TXT-HC-06 (Onda C) |
| ELE-HC-04 | decisão do dono (resposta 6, 2026-12-03, "BE com sinal") | base excess com sinal, obrigatório; BE < 0 → déficit = \|BE\|; zero (inclusive −0) ou positivo bloqueia, sinal em decimal exato | `reposicao-eletrolitica-calculator.ts:246` | B06–B09, I07 | campo "Base excess (mEq/L)" (Onda E); TXT-HC-08 |
| ELE-HC-05 | decisão do dono (resposta 7, 2026-12-03) | total da fórmula (100%) exibido como total, não como dose; nenhum mL de NaHCO₃ (`HOMOL-001.2`) | `reposicao-eletrolitica-calculator.ts:225` | B01–B05, B10 | TXT-HC-07 (Onda E) |
| ELE-CA-01 | decisão do dono (item 3; unidade: resposta 1) | ionizado obrigatório, em mmol/L, sem corte | `reposicao-eletrolitica-calculator.ts:289` | C15, C28 e todo `ok` de cálcio | campo "Cálcio ionizado (mmol/L)" (TXT-UI-21); linha "Cálcio ionizado" |
| ELE-CA-02 | decisão do dono (item 3); D-T1a; resposta 11 | espécie e apresentação obrigatórias (sem escolha → entrada inválida; informada fora da lista → produto desconhecido) | `reposicao-eletrolitica-calculator.ts:353` | C16, C17, C29, I03, I06 | grupos de opção sem opção marcada (Onda C) |
| ELE-CA-03 | SRC-ELE-CA-BSAVA-2020; resposta 2 | faixa por espécie e apresentação, em decimal exato, bloqueia abaixo e acima; volume = dose × peso | `reposicao-eletrolitica-calculator.ts:363` | C01–C12, C14, C18–C28 | TXT-CA-09 |
| ELE-CA-04 | SRC-ELE-CA-BSAVA-2020 | cloreto no gato: não calcular | `reposicao-eletrolitica-calculator.ts:360` | C13 | TXT-CA-10 |
| ELE-CA-05 | decisão do dono (item 3) | avisos do cálcio | `reposicao-eletrolitica-calculator.ts:293` | todo `ok` de cálcio | TXT-CA-05 a TXT-CA-08 (Onda C) |
| ELE-CA-06 | decisão do dono (resposta 3, 2026-12-03) | volume exibido com 2 casas, truncado, em decimal exato (`exibirVolumeCalcio`, `textoTruncado`) | `reposicao-eletrolitica-calculator.ts:322` | C01, C02, C05, C06, C09, C10, C14, C18–C28 | linha "Volume (mL)" (TXT-UI-35) |
| ELE-P-01 | SRC-ELE-P-VISSERTHOOFT-2005 | P obrigatório; IV só < 1,5 | `reposicao-eletrolitica-calculator.ts:436` | P01–P07 | campo "Fósforo sérico (mg/dL)" (Onda F) |
| ELE-P-02 | SRC-ELE-P-VISSERTHOOFT-2005 | 0,02 mmol/kg/h × 6 h | `reposicao-eletrolitica-calculator.ts:441` | P01, P05, P06 | taxa por kg e absoluta (Onda F) |
| ELE-P-03 | decisão do dono (resposta A) | 1,5–3,0 sem IV | `reposicao-eletrolitica-calculator.ts:440` | P02, P03 | TXT-P-02 |
| ELE-P-04 | decisão do dono (item 4) | ≥ 3,0 mensagem exata | `reposicao-eletrolitica-calculator.ts:439` | P04, P08 | TXT-P-03 |
| ELE-P-05 | decisão do dono (resposta A) | 4 avisos fixos | `reposicao-eletrolitica-calculator.ts:405` | P01, P05, P06 | TXT-P-04 a TXT-P-07 (Onda F) |
| ELE-GER-01 | técnica (plano §4) | entrada inválida bloqueia | `reposicao-eletrolitica-calculator.ts:151` | I01, I02, B06–B08, C15, C16, K23, K24, P07 | TXT-GER-04 |
| ELE-GER-02 | técnica (plano §4) | só valores brutos no motor | `reposicao-eletrolitica-calculator.ts:12` | todos os `ok` | formatação (Onda C) |
| ELE-GER-03 | técnica (plano §2, §9) | estado ≠ piloto/liberado bloqueia | `reposicao-eletrolitica-calculator.ts:150` | teste de estado | TXT-GER-05 |
| ELE-GER-04 | pedido do dono (2026-12-03; AC36) | aviso fixo de responsabilidade em todas as abas, em todo estado e em todo cartão; não dispensável | `ReposicaoEletroliticaCalculator.tsx:143` | regra de tela: `reposicao-eletrolitica-interface.test.ts` (todos os estados das 4 abas e todos os cartões dos golden) e guardrail da interface | TXT-GER-08 (Onda E) |

## 2. Valor no motor × fonte declarada (para o dono preencher)

Coluna "Valor no motor": Onda B (o motor novo é escrito no caminho `web/src/lib/reposicao-eletrolitica-calculator.ts`). A coluna "Resultado da conferência" é **só do dono**: `[PREENCHER — DONO]` até ele preencher. As linhas do potássio cuja conferência o dono declarou trazem a transcrição da declaração dele (`DONO (2026-12-03): conferida, tabela 5-2, p. 107`).

| # | Valor no motor | Fonte e localização | Status declarado pelo dono | Resultado da conferência |
|---|---|---|---|---|
| K1 | Faixas de K⁺ da tabela 5-2 com limite superior exclusivo 2,0 / 2,5 / 3,0 / 3,5 / 5,0 mEq/L; fronteira ↓ (2,0 → 60; 2,5 → 40; 3,0 → 28; 3,5 → 20), **decisão de implementação do dono** | SRC-ELE-K-DIBARTOLA-2012-CAP5, tabela 5-2, p. 107 | conferida pelo dono em 2026-12-03 | DONO (2026-12-03): conferida, tabela 5-2, p. 107 |
| K2 | KCl 80 / 60 / 40 / 28 / 20 mEq/L (= 20 / 15 / 10 / 7 / 5 mEq por 250 mL do código antigo) | SRC-ELE-K-DIBARTOLA-2012-CAP5, tabela 5-2, p. 107 | conferida pelo dono em 2026-12-03 | DONO (2026-12-03): conferida, tabela 5-2, p. 107 |
| K3 | Teto 0,5 mEq/kg/h sobre o K total | SRC-ELE-K-DIBARTOLA-2012-CAP5, nota de rodapé da tabela 5-2, p. 107 | conferida pelo dono em 2026-12-03 | DONO (2026-12-03): conferida, tabela 5-2, p. 107 |
| K4 | Vazão máxima do fluido 6 / 8 / 12 / 18 / 25 mL/kg/h: **não usada pelo sistema** (decisão do dono) | SRC-ELE-K-DIBARTOLA-2012-CAP5, tabela 5-2, p. 107 | conferida pelo dono em 2026-12-03 | DONO (2026-12-03): conferida, tabela 5-2, p. 107 |
| K5 | Concentrações de KCl 19,1% = 2,56 mEq/mL e 10% = 1,34 mEq/mL (vêm do código antigo `:28-31`; definem o mL de KCl) | **sem fonte declarada** (pergunta 7a do `PARA-O-DONO.md`) | não declarado | [PREENCHER — DONO] |
| K6 | Bloqueio a partir de K⁺ 5,0 mEq/L (P1), embora a tabela 5-2 inclua 5,0 na faixa 3,6–5,0 | decisão do dono P1 (ressalva 7) | decisão do dono | [PREENCHER — DONO] |
| K7 | Aviso de concentração sempre que o K total na bolsa (KCl da faixa + K⁺ do fluido-base) > 60 mEq/L, em qualquer faixa (o cálculo e o teto não mudam) | decisão do dono (respostas "a" e 10); fundamento informado: SRC-ELE-K-DIBARTOLA-2012-CAP5, p. 107 | fundamento informado; conferência do trecho não declarada | [PREENCHER — DONO] |
| HC1 | Coeficiente 0,3 (NaHCO₃ = 0,3 × peso × déficit de base) | SRC-ELE-HC-BRYANT-2010, página PENDENTE | conferência declarada no texto do dono; página pendente | [PREENCHER — DONO] |
| HC2 | Extremos 25% e 50% ("um quarto a metade") | SRC-ELE-HC-BRYANT-2010, página PENDENTE | conferência declarada no texto do dono; página pendente | [PREENCHER — DONO] |
| HC3 | Repetir a gasometria em 30 minutos | SRC-ELE-HC-BRYANT-2010, página PENDENTE | conferência declarada no texto do dono; página pendente | [PREENCHER — DONO] |
| HC4 | NaHCO₃ 8,4% = 1 mEq/mL (conversão para mL decidida pelo dono, resposta 7): a conferir, não usado; **nenhuma constante no motor**, mL não exibido (`HOMOL-001.2`) | **sem fonte declarada** (pergunta 4 do `PARA-O-DONO.md`) | não declarado | [PREENCHER — DONO] |
| CA1 | Gluconato de cálcio 10%, cão: 0,5–1,5 mL/kg (limite superior inicial 1,5) | SRC-ELE-CA-BSAVA-2020, p. 60 | informada; conferência não declarada | [PREENCHER — DONO] |
| CA2 | Gluconato de cálcio 10%, gato: 1,0–1,5 mL/kg, lentamente, titulado ao efeito (limite superior inicial 1,5) | SRC-ELE-CA-BSAVA-2020, p. 60 | informada; conferência não declarada | [PREENCHER — DONO] |
| CA3 | Cloreto de cálcio 10%, cão: 5–10 mg do sal/kg = 0,05–0,10 mL/kg (limite superior inicial 0,10) | SRC-ELE-CA-BSAVA-2020, p. 60 | informada; conferência não declarada | [PREENCHER — DONO] |
| CA4 | Cloreto de cálcio 10%, gato: pendente, não calcular | SRC-ELE-CA-BSAVA-2020, p. 60 (a seção felina consultada especifica gluconato) | informada; conferência não declarada | [PREENCHER — DONO] |
| CA5 | Fatores de cálcio elementar 9,3 mg/mL (gluconato 10%) e 27,2 mg/mL (cloreto 10%) (exibição decidida pelo dono, resposta 8): a conferir, não usado; **nenhuma constante no motor**, mg não exibido (`HOMOL-001.2`) | **sem fonte declarada** (pergunta 3 do `PARA-O-DONO.md`) | não declarado | [PREENCHER — DONO] |
| P1 | Corte < 1,5 mg/dL para cálculo IV | SRC-ELE-P-VISSERTHOOFT-2005, figura 2, p. 908 | declarada ("esta conferência documenta as decisões clínicas acima"); marcação formal pendente | [PREENCHER — DONO] |
| P2 | Faixa publicada 0,01–0,03 mmol/kg/h por 6 h | SRC-ELE-P-VISSERTHOOFT-2005, figura 2, p. 908 | idem | [PREENCHER — DONO] |
| P3 | Escolha de 0,02 mmol/kg/h (escolha de protocolo do dono dentro da faixa) | decisão do dono (resposta A) | decisão do dono | [PREENCHER — DONO] |
| P4 | Corte 3,0 mg/dL para a mensagem "Sem cálculo de reposição intravenosa para este valor." | decisão do dono (item 4) | decisão do dono | [PREENCHER — DONO] |
