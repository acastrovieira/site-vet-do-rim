# 06 — Matriz de rastreabilidade: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 6; plano §10 e §11 item 6; checklist §3 item 6)
- **Motor:** `eletrolitos-1.0.0` · **Fontes:** `eletrolitos-fontes-PENDENTE` (conferência do dono PENDENTE em todas)
- O teste `web/tests/unit/homologacao-eletrolitos-docs.test.ts` falha se um `ruleId` do motor não está nesta matriz, se um `ruleId` desta matriz não existe no código ou se um `ruleId` não tem teste. As regras `ELE-P-*` só passam a existir no código na Onda F (o teste exige isso assim que `calcularFosforoIV` existir).

## 1. fonte → regra → código → teste → interface

Código: `web/src/lib/reposicao-eletrolitica-calculator.ts` (motor `eletrolitos-1.0.0`). Teste: `web/tests/unit/homologacao-eletrolitos.test.ts` (golden pelo ID) e `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts`. Interface: componente reescrito na Onda C (`web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`); até lá a página segue contida.

| ruleId | Fonte (02) | Regra | Código | Teste (caso) | Interface |
|---|---|---|---|---|---|
| ELE-K-01 | SRC-ELE-K-DIBARTOLA-2012-CAP5 | faixa `K⁺ < limite` | Onda B: `faixaPotassio` | K01–K14, K15–K23 | rótulo da faixa (Onda C) |
| ELE-K-02 | SRC-ELE-K-DIBARTOLA-2012-CAP5 | KCl por 250 mL escalado; mL de KCl | Onda B: `calcularPotassio` | K01–K07, K22, K23 | "KCl a adicionar", "mEq KCl/frasco", "Conc. no frasco" (Onda C) |
| ELE-K-03 | SRC-ELE-K-DIBARTOLA-2012-CAP5; P3 | teto da faixa; `>` estrito | Onda B: `calcularPotassio` | K02–K07, K10–K21 | TXT-K-10 (Onda C) |
| ELE-K-04 | decisão P1 | K⁺ ≥ 5,0 bloqueia | Onda B: `K_HIPERCALEMIA_BLOQUEIO_MEQ_L` | K08, K09 | TXT-K-08 (Onda C) |
| ELE-K-05 | decisão P2 | aviso fixo | Onda B: `avisos` do resultado | K01–K07 | TXT-K-09 (Onda C) |
| ELE-K-06 | SRC-ELE-K-DIBARTOLA-2012-CAP5; P3 | Opções A e B com o teto | Onda B: `calcularPotassio` | K02–K07, K16, K18, K22 | TXT-K-05 (Onda C) |
| ELE-HC-01 | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | déficit × 0,3 | Onda B: `calcularBicarbonato` | B01–B04 | "Déficit total", "Volume NaHCO₃ 8,4%" |
| ELE-HC-02 | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | alvo padrão 14 | Onda B: `BICARBONATO_ALVO_PADRAO_MEQ_L` | B01, B02, B04–B06 | dica do alvo (TXT-HC-03) |
| ELE-HC-03 | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | doses 25% e 50% | Onda B: `calcularBicarbonato` | B01–B04 | "Dose 25%", "Dose 50%" |
| ELE-HC-04 | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | alvo ≤ medido bloqueia | Onda B: `calcularBicarbonato` | B05–B07 | TXT-HC-01 |
| ELE-CA-01 | SRC-ELE-CA-SCHENCK-2012-CAP6 | volume = dose × peso | Onda B: `calcularCalcio` | C01–C05, C07 | "Volume total" |
| ELE-CA-02 | SRC-ELE-CA-SCHENCK-2012-CAP6 | 9,3 / 27,2 mg/mL; tempo de infusão | Onda B: `CALCIO_PRODUTOS` | C01–C05, C07 | "Ca elementar", TXT-CA-01 |
| ELE-CA-03 | técnica (D-T1a) | produto desconhecido bloqueia | Onda B: `calcularCalcio` | C06, I03 | TXT-CA-05 |
| ELE-P-01 | SRC-ELE-P-VISSERTHOOFT-2005 | P obrigatório; IV só < 1,5 | Onda F | P01–P07 | campo "Fósforo sérico (mg/dL)" (Onda F) |
| ELE-P-02 | SRC-ELE-P-VISSERTHOOFT-2005 | 0,02 mmol/kg/h × 6 h | Onda F | P01, P05, P06 | taxa por kg e absoluta (Onda F) |
| ELE-P-03 | decisão do dono (resposta A) | 1,5–3,0 sem IV | Onda F | P02, P03 | TXT-P-02 |
| ELE-P-04 | padrão; pendente do dono | ≥ 3,0 sem cálculo | Onda F | P04 | TXT-P-03 |
| ELE-P-05 | SRC-ELE-P-VISSERTHOOFT-2005; decisão do dono | 4 avisos fixos | Onda F | P01, P05, P06 | TXT-P-04 |
| ELE-GER-01 | técnica (plano §4) | entrada inválida bloqueia | Onda B: `engine-result.ts` e motor | I01, I02, P07 | TXT-GER-04 |
| ELE-GER-02 | técnica (plano §4) | só valores brutos no motor | Onda B: motor + `eletrolitos-form.ts` (apresentação) | todos os `ok` | formatação (Onda C) |
| ELE-GER-03 | técnica (plano §2, §9) | estado ≠ piloto/liberado bloqueia | Onda B: `eletrolitos-state.ts` | teste de estado | TXT-GER-05 |

_(Onda B: a coluna "Código" passa a citar `arquivo:linha`; ver a versão atualizada abaixo quando preenchida.)_

## 2. Valor no código × o que conferir na obra (para o dono preencher)

Linhas do código **anterior** a esta story (`web/src/lib/reposicao-eletrolitica-calculator.ts` e `ReposicaoEletroliticaCalculator.tsx` em `4b4dc69`). Nenhum agente teve acesso às obras: a coluna de resultado é só do dono.

| # | Valor no código (arquivo:linha) | O que conferir | Fonte informada | Resultado da conferência |
|---|---|---|---|---|
| K1 | Limites das faixas de K⁺ 2,0 / 2,5 / 3,0 / 3,5 mEq/L, limite superior **exclusivo** (`calculator.ts:19-25`, `:49`) | Os limites são esses? Em cada borda (2,0; 2,5; 3,0; 3,5), o valor pertence à faixa de cima (como no código) ou à de baixo? | SRC-ELE-K-DIBARTOLA-2012-CAP5 | [PREENCHER — DONO] |
| K2 | KCl 20 / 15 / 10 / 7 / 5 mEq **por 250 mL** (= 80 / 60 / 40 / 28 / 20 mEq/L) (`calculator.ts:20-24`) | A obra publica esses valores e nessa unidade (por 250 mL ou por litro)? | SRC-ELE-K-DIBARTOLA-2012-CAP5 | [PREENCHER — DONO] |
| K3 | Coluna 0,50 / 0,25 / 0,15 / 0,10 / 0,05 usada como **teto de K⁺ em mEq/kg/h** (P3) (`calculator.ts:20-24`) | A obra publica esta coluna como teto de K⁺ (mEq/kg/h) ou como velocidade máxima do fluido (mL/kg/h)? (observação do dono sobre a reprodução de 2024) | SRC-ELE-K-DIBARTOLA-2012-CAP5; reprodução australiana de 2024 (citada, incompleta) | [PREENCHER — DONO] |
| K4 | KCl 19,1% = 2,56 mEq/mL e KCl 10% = 1,34 mEq/mL (`calculator.ts:28-31`) | Concentrações dos produtos usados no Brasil | SRC-ELE-K-DIBARTOLA-2012-CAP5 (ou rótulo do produto) | [PREENCHER — DONO] |
| K5 | Faixa de manutenção "3,5 – 5,0" e bloqueio a partir de 5,0 (P1) (`calculator.ts:24`) | Corte de 5,0 coerente com a obra? (o corte é decisão do dono) | decisão P1; SRC-ELE-K-DIBARTOLA-2012-CAP5 | [PREENCHER — DONO] |
| HC1 | Déficit = (alvo − medido) × 0,3 × peso (`calculator.ts:84`) | Qual déficit a obra usa (bicarbonato, base) e o coeficiente aplicado ao peso (código: 0,3) | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | [PREENCHER — DONO] |
| HC2 | Alvo padrão 14 mEq/L (`calculator.ts:76`) | Alvo publicado | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | [PREENCHER — DONO] |
| HC3 | Frações de 25% e 50% do déficit (`calculator.ts:88-89`) | Fração do déficit para correção inicial | SRC-ELE-HC-DIBARTOLA-2012-CAP10 | [PREENCHER — DONO] |
| HC4 | NaHCO₃ 8,4% = 1 mEq/mL (`calculator.ts:90`) | Concentração do produto | SRC-ELE-HC-DIBARTOLA-2012-CAP10 (ou rótulo) | [PREENCHER — DONO] |
| CA1 | O código **não tem** campo de cálcio medido (`calculator.ts:100-111`) | Qual medida aciona o cálculo (cálcio total ou ionizado)? Se exigir uma, é regra nova (outra versão do motor) | SRC-ELE-CA-SCHENCK-2012-CAP6 | [PREENCHER — DONO] |
| CA2 | Dose em mL/kg **da solução a 10% (sal)**; cálcio elementar derivado (`calculator.ts:103,108`) | A dose publicada está em cálcio elementar ou no sal? | SRC-ELE-CA-SCHENCK-2012-CAP6 | [PREENCHER — DONO] |
| CA3 | 9,3 mg de Ca/mL (gluconato 10%) e 27,2 mg de Ca/mL (cloreto 10%) (`calculator.ts:104`) | Teor de cálcio elementar de cada produto | SRC-ELE-CA-SCHENCK-2012-CAP6 (ou rótulo) | [PREENCHER — DONO] |
| CA4 | Tempos de infusão "10–20 min (hipocalcemia) / 5–15 min (hipercalemia)" e "10–20 min (apenas IV central)" (`calculator.ts:109`) | Tempos publicados por produto e indicação | SRC-ELE-CA-SCHENCK-2012-CAP6 | [PREENCHER — DONO] |
| CA5 | Dicas de dose 0,5–1,5 mL/kg (gluconato) e 0,1–0,2 mL/kg (cloreto) (`ReposicaoEletroliticaCalculator.tsx:276`) | Doses publicadas por produto (pergunta 3) | SRC-ELE-CA-SCHENCK-2012-CAP6 | [PREENCHER — DONO] |
| P1 | Corte < 1,5 mg/dL (resposta A) | Corte publicado e unidade (mg/dL) | SRC-ELE-P-VISSERTHOOFT-2005, figura 2, p. 908 | [PREENCHER — DONO] |
| P2 | Faixa 0,01–0,03 mmol/kg/h por 6 h (resposta A) | Faixa e duração publicadas | SRC-ELE-P-VISSERTHOOFT-2005, figura 2, p. 908 | [PREENCHER — DONO] |
| P3 | Escolha de 0,02 mmol/kg/h (resposta A; o ramo "moderada" antigo já usava 0,02, `calculator.ts:121-123`) | Escolha de protocolo dentro da faixa publicada (decisão do dono) | decisão do dono; SRC-ELE-P-VISSERTHOOFT-2005 | [PREENCHER — DONO] |
