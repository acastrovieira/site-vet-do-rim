# 04 — Golden cases e casos de borda para assinatura: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 4; plano §5.2 a §5.5; checklist §3 item 4). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Motor:** `eletrolitos-1.1.0` · **Fontes:** `eletrolitos-fontes-PENDENTE` · **Estado:** `blocked`
- **Fixture executável (mesmos IDs):** `web/tests/unit/support/homologacao/eletrolitos.golden.ts`, com `assinado: false` em todos os casos. Só o dono troca para `true`, junto com a assinatura nesta tabela.
- **Origem dos valores:** só as regras da revisão do dono (itens 1 a 4), P1, P2, a resposta A e os padrões conservadores das perguntas abertas, como registrados na story. Nada foi estimado a olho. Os 65 casos da story foram recalculados de forma independente pelo @po e os do aviso de concentração (K28 a K34, decisões do dono de 2026-12-03, respostas "a" e 10) foram calculados pelo @dev pelas mesmas regras; regenerados pelo @dev por um script fora do repositório (A-R2) e são conferidos pelo motor novo com igualdade exata em `web/tests/unit/homologacao-eletrolitos.test.ts` (potássio, bicarbonato, cálcio, entradas inválidas; o fósforo, na Onda F).
- **Assinatura do dono:** coluna "Assinatura" = `PENDENTE` em todas as linhas. Para assinar, o dono troca `PENDENTE` por `nome / CRMV / AAAA-MM-DD` e põe `assinado: true` no caso correspondente da fixture. A Onda D não abre com nenhum `PENDENTE` (AC28).
- **Nenhum agente teve acesso às obras.**

Convenções: "bruto" = número do motor em ponto flutuante, na ordem das operações do `01` §3; "exibido" = texto com os arredondamentos **propostos** no `01` §4 (a assinar) e vírgula decimal. Um bloqueio (`blocked`) nunca mostra dose nem número parcial.

## Potássio

Tabela 5-2 (p. 107) declarada pelo dono; fronteira ↓ (decisão de implementação do dono); teto **único** de 0,5 mEq/kg/h sobre o K total (K⁺ do fluido-base + KCl), comparado com `>` estrito sobre o valor bruto, antes de qualquer arredondamento (igual ao teto não excede); resposta 4 do dono: excedeu → `blocked` `ELE_K_ACIMA_TETO`, sem dose. Salvo indicação: frasco 250 mL, KCl 19,1% (2,56 mEq/mL), K⁺ do fluido-base 0. Coluna "Fluido": mL/h e, entre parênteses, mL/kg/h. Em todo `ok` aparecem o aviso P2 (diurese e função renal) e o aviso de que fosfato de potássio e outras infusões simultâneas não estão somados. A vazão máxima do fluido da obra não gera alerta em nenhum caso. **Aviso de concentração (decisões do dono de 2026-12-03, respostas "a" e 10, "Sempre que passar de 60"):** a calculadora avisa que a concentração passa de 60 mEq/L e do risco em acesso periférico sempre que o K total na bolsa (KCl da faixa + K⁺ do fluido-base) for maior que 60 mEq/L, em qualquer faixa, com comparação estrita em decimal exato (regra `ELE-K-08`; casos K01, K17, K22, K28, K29, K30, K32, K33, K34); 60 exato não avisa (K31). Não bloqueia e não muda o cálculo nem o teto. **Teto excedido (resposta 4):** o bloqueio mostra só "O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose.", sem dose.

| ID | K⁺ sérico (mEq/L) | Peso (kg) | Fluido mL/h | K⁺ fluido-base (mEq/L) | Frasco · KCl | KCl da faixa (mEq/L) | KCl no frasco: mEq · mL (exibido) | K total (mEq/L) | Dose: mEq/h · mEq/kg/h (exibido) | Resultado | Regras | Assinatura |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ELE-G-K01 | 1,9 | 10 | 50 (5) | 0 | padrão | 80 | 20,0 · 7,81 | 80,00 | 4,000 · 0,400 | ok (exemplo do dono) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K02 | 2,3 | 10 | 50 (5) | 0 | padrão | 60 | 15,0 · 5,86 | 60,00 | 3,000 · 0,300 | ok (exemplo do dono) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K03 | 2,8 | 10 | 50 (5) | 0 | padrão | 40 | 10,0 · 3,91 | 40,00 | 2,000 · 0,200 | ok (exemplo do dono) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K04 | 3,2 | 10 | 50 (5) | 0 | padrão | 28 | 7,0 · 2,73 | 28,00 | 1,400 · 0,140 | ok (exemplo do dono) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K05 | 4,0 | 10 | 50 (5) | 0 | padrão | 20 | 5,0 · 1,95 | 20,00 | 1,000 · 0,100 | ok (exemplo do dono) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K06 | 2,0 | 10 | 50 (5) | 0 | padrão | 60 (fronteira ↓) | 15,0 · 5,86 | 60,00 | 3,000 · 0,300 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K07 | 2,5 | 10 | 50 (5) | 0 | padrão | 40 (fronteira ↓) | 10,0 · 3,91 | 40,00 | 2,000 · 0,200 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K08 | 3,0 | 10 | 50 (5) | 0 | padrão | 28 (fronteira ↓) | 7,0 · 2,73 | 28,00 | 1,400 · 0,140 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K09 | 3,5 | 10 | 50 (5) | 0 | padrão | 20 (fronteira ↓) | 5,0 · 1,95 | 20,00 | 1,000 · 0,100 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K10 | 4,9 | 10 | 50 (5) | 0 | padrão | 20 | 5,0 · 1,95 | 20,00 | 1,000 · 0,100 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K11 | 4,99 | 10 | 50 (5) | 0 | padrão | 20 | 5,0 · 1,95 | 20,00 | 1,000 · 0,100 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K12 | 5,0 | 10 | 50 (5) | 0 | padrão | n/a | sem dose | n/a | n/a | `blocked` `ELE_K_HIPERCALEMIA` (P1) | ELE-K-04 | PENDENTE |
| ELE-G-K13 | 8,0 | 10 | 50 (5) | 0 | padrão | n/a | sem dose | n/a | n/a | `blocked` `ELE_K_HIPERCALEMIA` (P1) | ELE-K-04 | PENDENTE |
| ELE-G-K14 | 3,0 | 10 | 180 (18) | 0 | padrão | n/a | sem dose | n/a | não exibida (bruto 5,04 · 0,504) | `blocked` `ELE_K_ACIMA_TETO` (exemplo do dono: 28 × 18 ÷ 1000) | ELE-K-01, ELE-K-03, ELE-K-06, ELE-K-07 | PENDENTE |
| ELE-G-K15 | 4,0 | 10 | 250 (25) | 0 | padrão | 20 | 5,0 · 1,95 | 20,00 | 5,000 · 0,500 | ok (igual ao teto não excede) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K16 | 4,0 | 10 | 251 (25,1) | 0 | padrão | n/a | sem dose | n/a | não exibida (bruto 5,02 · 0,502) | `blocked` `ELE_K_ACIMA_TETO` | ELE-K-01, ELE-K-03, ELE-K-06, ELE-K-07 | PENDENTE |
| ELE-G-K17 | 1,9 | 10 | 62,5 (6,25) | 0 | padrão | 80 | 20,0 · 7,81 | 80,00 | 5,000 · 0,500 | ok (igual ao teto não excede) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K18 | 1,9 | 10 | 63 (6,3) | 0 | padrão | n/a | sem dose | n/a | não exibida (bruto 5,04 · 0,504) | `blocked` `ELE_K_ACIMA_TETO` | ELE-K-01, ELE-K-03, ELE-K-06, ELE-K-07 | PENDENTE |
| ELE-G-K19 | 3,5 | 10 | 200 (20) | 4,0 | padrão | 20 | 5,0 · 1,95 | 24,00 | 4,800 · 0,480 | ok (soma do fluido-base) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K20 | 3,5 | 10 | 210 (21) | 4,0 | padrão | n/a | sem dose | n/a | não exibida (bruto 5,04 · 0,504) | `blocked` `ELE_K_ACIMA_TETO` (só o KCl daria 0,42) | ELE-K-01, ELE-K-03, ELE-K-06, ELE-K-07 | PENDENTE |
| ELE-G-K21 | 4,0 | 10 | 250 (25) | 4,0 | padrão | n/a | sem dose | n/a | não exibida (bruto 6 · 0,6) | `blocked` `ELE_K_ACIMA_TETO` (compare K15) | ELE-K-01, ELE-K-03, ELE-K-06, ELE-K-07 | PENDENTE |
| ELE-G-K22 | 1,9 | 10 | 50 (5) | 5,0 | padrão | 80 | 20,0 · 7,81 | 85,00 | 4,250 · 0,425 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K23 | 2,3 | 10 | 50 (5) | **ausente** | padrão | n/a | sem dose | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (campo obrigatório; resposta 5) | ELE-K-06, ELE-GER-01 | PENDENTE |
| ELE-G-K24 | 2,3 | 10 | 50 (5) | −1 | padrão | n/a | sem dose | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` | ELE-K-06, ELE-GER-01 | PENDENTE |
| ELE-G-K25 | 2,5 | 5 | 100 (20) | 0 | 500 mL · KCl 10% (1,34) | n/a | sem dose | n/a | não exibida (bruto 4 · 0,8) | `blocked` `ELE_K_ACIMA_TETO` | ELE-K-01, ELE-K-03, ELE-K-06, ELE-K-07 | PENDENTE |
| ELE-G-K26 | 2,0 | 5 | 20 (4) | 0 | 1000 mL · KCl 10% (1,34) | 60 | 60,0 · 44,78 | 60,00 | 1,200 · 0,240 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K27 | 3,0 | 10 | 50 (5) | 0 | 100 mL · KCl 19,1% (2,56) | 28 | 2,8 · 1,09 | 28,00 | 1,400 · 0,140 | ok | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K28 | 1,99 | 10 | 50 (5) | 0 | padrão | 80 | 20,0 · 7,81 | 80,00 | 4,000 · 0,400 | ok (logo abaixo de 2,0: mostra 80 mEq/L com o aviso) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K29 | 1,9 | 5 | 20 (4) | 0 | 1000 mL · KCl 10% (1,34) | 80 | 80,0 · 59,70 | 80,00 | 1,600 · 0,320 | ok (aviso também com outro frasco e KCl 10%) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K30 | 2,3 | 10 | 50 (5) | 4,0 | padrão | 60 | 15,0 · 5,86 | 64,00 | 3,200 · 0,320 | ok, com o aviso de concentração (K total 64 mEq/L; MUDOU com a resposta 10) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K31 | 2,8 | 10 | 50 (5) | 20 | padrão | 40 | 10,0 · 3,91 | 60,00 | 3,000 · 0,300 | ok, sem o aviso (60 exato não passa de 60) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02 | PENDENTE |
| ELE-G-K32 | 2,8 | 10 | 50 (5) | 20,02 | padrão | 40 | 10,0 · 3,91 | 60,02 | 3,001 · 0,300 | ok, com o aviso (logo acima de 60) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K33 | 2,3 | 10 | 50 (5) | 0,2 | padrão | 60 | 15,0 · 5,86 | 60,20 | 3,010 · 0,301 | ok, com o aviso | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |
| ELE-G-K34 | 4,0 | 10 | 50 (5) | 45 | padrão | 20 | 5,0 · 1,95 | 65,00 | 3,250 · 0,325 | ok, com o aviso (última faixa) | ELE-K-01, ELE-K-02, ELE-K-03, ELE-K-05, ELE-K-06, ELE-GER-02, ELE-K-08 | PENDENTE |

## Bicarbonato

Resposta 6 do dono: o campo recebe o **base excess com sinal**, como sai na gasometria ("−" ou "-"); BE negativo → déficit de base = |BE|; **zero (inclusive "−0") ou positivo bloqueia** (`ELE_HC_BE_NAO_NEGATIVO`, sem número). NaHCO₃ (mEq) = 0,3 × peso (kg) × déficit de base (mEq/L). Exibidos com 1 casa: os extremos 25% e 50% ("de X a Y mEq") e, separado deles, o **total da fórmula (100%), identificado como total e não como dose**: "Total calculado pela fórmula (100%), não é dose: X mEq" (resposta 7). **Nenhum mL** de NaHCO₃ 8,4% (`HOMOL-001.2`). Avisos "um quarto a metade", administrar lentamente, repetir a gasometria em 30 minutos. "Bruto" é o ponto flutuante do motor; os exibidos coincidem com o cálculo exato.

| ID | BE digitado (mEq/L) | Peso (kg) | Déficit = \|BE\| | Total (100%, não é dose): bruto · exibido | 25%: bruto · exibido | 50%: bruto · exibido | Resultado | Regras | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-B01 | −10 | 10 | 10 | 30 · 30 | 7,5 · 7,5 | 15 · 15 | ok, "de 7,5 a 15 mEq"; total 30 mEq | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-GER-02 | PENDENTE |
| ELE-G-B02 | −7 | 4,2 | 7 | 8,82 · 8,8 | 2,205 · 2,2 | 4,41 · 4,4 | ok, "de 2,2 a 4,4 mEq"; total 8,8 mEq | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-GER-02 | PENDENTE |
| ELE-G-B03 | −18 | 25 | 18 | 135 · 135 | 33,75 · 33,8 | 67,5 · 67,5 | ok, "de 33,8 a 67,5 mEq"; total 135 mEq | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-GER-02 | PENDENTE |
| ELE-G-B04 | −0,1 | 10 | 0,1 | 0,30000000000000004 · 0,3 | 0,07500000000000001 · 0,1 | 0,15000000000000002 · 0,2 | ok, "de 0,1 a 0,2 mEq"; total 0,3 mEq (mostra o arredondamento a 1 casa) | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-GER-02 | PENDENTE |
| ELE-G-B05 | −7,5 | 3,3 | 7,5 | 7,424999999999999 · 7,4 | 1,8562499999999997 · 1,9 | 3,7124999999999995 · 3,7 | ok, "de 1,9 a 3,7 mEq"; total 7,4 mEq (exato 7,425 / 1,85625 / 3,7125; exibidos iguais) | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-GER-02 | PENDENTE |
| ELE-G-B06 | **0** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_BE_NAO_NEGATIVO` (zero bloqueia) | ELE-HC-04 | PENDENTE |
| ELE-G-B07 | **10** (positivo) | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_BE_NAO_NEGATIVO` (positivo bloqueia); **MUDOU**: na rodada anterior o campo era o déficit e −10 bloqueava | ELE-HC-04 | PENDENTE |
| ELE-G-B08 | **ausente** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (obrigatório) | ELE-HC-04, ELE-GER-01 | PENDENTE |
| ELE-G-B09 | **−0** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_BE_NAO_NEGATIVO` (zero com sinal continua zero); **novo** | ELE-HC-04 | PENDENTE |
| ELE-G-B10 | −12,5 | 7,3 | 12,5 | 27,375 · 27,4 | 6,84375 · 6,8 | 13,6875 · 13,7 | ok, "de 6,8 a 13,7 mEq"; total 27,4 mEq; **novo** (BE e peso fracionados) | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-GER-02 | PENDENTE |

## Cálcio

Dose IV **inicial** por espécie e apresentação (fonte informada pelo dono: BSAVA, p. 60); limite comparado na dose digitada (mL/kg), sem arredondar, em decimal exato; **fora da faixa bloqueia nos dois sentidos** (resposta 2); cálcio ionizado obrigatório, **em mmol/L** (resposta 1), exibido como digitado com a unidade, sem corte; **volume = dose × peso, exibido com 2 casas decimais fixas, TRUNCADO (nunca para cima)** (resposta 3), calculado em **decimal exato** a partir da dose e do peso digitados; espécie ou apresentação **sem escolha** → `ELE_ENTRADA_INVALIDA` (resposta 11); cálcio elementar não exibido (`HOMOL-001.2`). Em todo `ok` aparecem os avisos do item 3 da revisão. Colunas: "Volume exato" = dose × peso sobre os decimais digitados; "Bruto do motor" = ponto flutuante devolvido pelo motor (não decide o exibido); "Arredondado" só mostra ao dono onde truncar e arredondar diferem. Nenhum volume exibido passa do produto exato, logo nenhum volume exibido corresponde a dose acima do limite.

| ID | Espécie | Apresentação | Ca ionizado (mmol/L) | Peso (kg) | Dose (mL/kg) | Faixa (mL/kg) | Volume exato (mL) | Bruto do motor (mL) | **Volume exibido (truncado)** | Arredondado (comparação) | Resultado | Regras | Assinatura |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ELE-G-C01 | cão | gluconato de cálcio 10% | informado (1) | 10 | 0,5 | 0,5–1,5 | 5 | 5 | **5,00 mL** | 5,00 | ok (mínimo) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C02 | cão | gluconato de cálcio 10% | informado (1) | 10 | 1,5 | 0,5–1,5 | 15 | 15 | **15,00 mL** | 15,00 | ok (limite superior inicial) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C03 | cão | gluconato de cálcio 10% | informado (1) | 10 | 1,6 | 0,5–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` | ELE-CA-03 | PENDENTE |
| ELE-G-C04 | cão | gluconato de cálcio 10% | informado (1) | 10 | 0,4 | 0,5–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` (abaixo do mínimo: **resposta 2**) | ELE-CA-03 | PENDENTE |
| ELE-G-C05 | gato | gluconato de cálcio 10% | informado (1) | 4 | 1 | 1,0–1,5 | 4 | 4 | **4,00 mL** | 4,00 | ok (mínimo) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C06 | gato | gluconato de cálcio 10% | informado (1) | 4 | 1,5 | 1,0–1,5 | 6 | 6 | **6,00 mL** | 6,00 | ok (limite superior inicial) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C07 | gato | gluconato de cálcio 10% | informado (1) | 4 | 0,9 | 1,0–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` (abaixo do mínimo: resposta 2) | ELE-CA-03 | PENDENTE |
| ELE-G-C08 | gato | gluconato de cálcio 10% | informado (1) | 4 | 1,6 | 1,0–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` | ELE-CA-03 | PENDENTE |
| ELE-G-C09 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,05 | 0,05–0,10 | 0,5 | 0,5 | **0,50 mL** | 0,50 | ok (mínimo) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C10 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,1 | 0,05–0,10 | 1 | 1 | **1,00 mL** | 1,00 | ok (limite superior inicial) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C11 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,11 | 0,05–0,10 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` | ELE-CA-03 | PENDENTE |
| ELE-G-C12 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,04 | 0,05–0,10 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` (abaixo do mínimo: resposta 2) | ELE-CA-03 | PENDENTE |
| ELE-G-C13 | gato | cloreto de cálcio 10% | informado (1) | 4 | 0,05 | pendente | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_PRODUTO_PENDENTE` (não calcular) | ELE-CA-04 | PENDENTE |
| ELE-G-C14 | cão | cloreto de cálcio 10% | informado (1) | 2,5 | 0,1 | 0,05–0,10 | 0,25 | 0,25 | **0,25 mL** | 0,25 | ok; **fecha a pergunta antiga 6**: com 1 casa daria 0,3 mL (= 0,12 mL/kg, acima do limite); truncado em 2 casas fica 0,25 | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C15 | cão | gluconato de cálcio 10% | **ausente** | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (ionizado obrigatório) | ELE-CA-01, ELE-GER-01 | PENDENTE |
| ELE-G-C16 | **sem escolha** | gluconato de cálcio 10% | informado (1) | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (espécie obrigatória; resposta 11) | ELE-CA-02, ELE-GER-01 | PENDENTE |
| ELE-G-C17 | cão | **nao_reconhecida** (não reconhecida) | informado (1) | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (valor informado fora da lista) | ELE-CA-02 | PENDENTE |
| ELE-G-C18 | cão | cloreto de cálcio 10% | informado (1) | 4 | 0,064 | 0,05–0,10 | 0,256 | 0,256 | **0,25 mL** | 0,26 | ok; **novo**: exemplo do dono (0,256 → 0,25) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C19 | cão | cloreto de cálcio 10% | informado (1) | 3,5 | 0,07 | 0,05–0,10 | 0,245 | 0,24500000000000002 | **0,24 mL** | 0,25 | ok; **novo**: truncar ≠ arredondar | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C20 | cão | gluconato de cálcio 10% | informado (1) | 3,3 | 0,75 | 0,5–1,5 | 2,475 | 2,4749999999999996 | **2,47 mL** | 2,48 | ok; **novo**: truncar ≠ arredondar (float 2,4749999…) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C21 | gato | gluconato de cálcio 10% | informado (1) | 3,15 | 1,3 | 1,0–1,5 | 4,095 | 4,095 | **4,09 mL** | 4,10 | ok; **novo**: truncar ≠ arredondar (gato) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C22 | cão | cloreto de cálcio 10% | informado (1) | 0,5 | 0,05 | 0,05–0,10 | 0,025 | 0,025 | **0,02 mL** | 0,03 | ok; **novo**: menor peso e menor dose aceitos, cloreto; menor volume possível, nunca 0,00 | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C23 | cão | cloreto de cálcio 10% | informado (1) | 0,7 | 0,1 | 0,05–0,10 | 0,07 | 0,06999999999999999 | **0,07 mL** | 0,07 | ok; **novo**: paciente pequeno com cloreto; float ingênuo daria **0,06** | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C24 | cão | cloreto de cálcio 10% | informado (1) | 1,4 | 0,05 | 0,05–0,10 | 0,07 | 0,06999999999999999 | **0,07 mL** | 0,07 | ok; **novo**: paciente pequeno com cloreto; float ingênuo daria **0,06** | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C25 | cão | gluconato de cálcio 10% | informado (1) | 2 | 1,15 | 0,5–1,5 | 2,3 | 2,3 | **2,30 mL** | 2,30 | ok; **novo**: float ingênuo daria **2,29** | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C26 | gato | gluconato de cálcio 10% | informado (1) | 0,6 | 1,5 | 1,0–1,5 | 0,9 | 0,8999999999999999 | **0,90 mL** | 0,90 | ok; **novo**: float ingênuo daria **0,89** | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C27 | cão | cloreto de cálcio 10% | informado (1) | 0,7 | 0,07 | 0,05–0,10 | 0,049 | 0,049 | **0,04 mL** | 0,05 | ok; **novo**: paciente pequeno com cloreto, truncar ≠ arredondar | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C28 | cão | gluconato de cálcio 10% | **0,95** | 10 | 1 | 0,5–1,5 | 10 | 10 | **10,00 mL** | 10,00 | ok; **novo**: ionizado exibido "0,95 mmol/L", sem julgamento | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-GER-02 | PENDENTE |
| ELE-G-C29 | cão | **sem escolha** | informado (1) | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (apresentação obrigatória; resposta 11). **Novo; muda o código** (antes dava `ELE_CA_PRODUTO_DESCONHECIDO` para ausente) | ELE-CA-02, ELE-GER-01 | PENDENTE |

## Fósforo IV

Resposta A e item 4 da revisão: fósforo sérico < 1,5 mg/dL calcula 0,02 mmol/kg/h × peso por 6 h (taxa por kg e taxa absoluta em campos distintos; exibição 2 casas, proposta); 1,5 ≤ P < 3,0 sem cálculo IV (orientação de via oral do dono); P ≥ 3,0 (inclusive 3,0) mostra só a mensagem exata do dono: "Sem cálculo de reposição intravenosa para este valor.". Em todo `ok` aparecem os 4 avisos fixos da resposta A. Nenhuma entrada produz taxa diferente de 0,02 mmol/kg/h. **Executados pelo motor** (`calcularFosforoIV`, Onda F, 2026-12-03): os 8 casos passam com igualdade exata (bruto, exibido, avisos, regras e `reasonCode`) em `homologacao-eletrolitos.test.ts`, sem nenhum valor da fixture alterado; a propriedade "taxa sempre 0,02 mmol/kg/h" é testada sobre uma grade de entradas.

| ID | P sérico (mg/dL) | Peso (kg) | Taxa absoluta (mmol/h): bruto · exibido | Total em 6 h (mmol): bruto · exibido | Resultado | Regras | Assinatura |
|---|---|---|---|---|---|---|---|
| ELE-G-P01 | 1,4 | 10 | 0,2 · 0,2 | 1,2000000000000002 · 1,2 | ok (logo abaixo do corte) | ELE-P-01, ELE-P-02, ELE-P-05, ELE-GER-02 | PENDENTE |
| ELE-G-P02 | 1,5 | 10 | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV` | ELE-P-03 | PENDENTE |
| ELE-G-P03 | 2,9 | 10 | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV` | ELE-P-03 | PENDENTE |
| ELE-G-P04 | 3,0 | 10 | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV_ACIMA` (mensagem exata do dono) | ELE-P-04 | PENDENTE |
| ELE-G-P05 | 1,0 | 4,2 | 0,084 · 0,08 | 0,504 · 0,5 | ok (peso fracionado; arredondamento) | ELE-P-01, ELE-P-02, ELE-P-05, ELE-GER-02 | PENDENTE |
| ELE-G-P06 | 0,8 | 25 | 0,5 · 0,5 | 3 · 3 | ok | ELE-P-01, ELE-P-02, ELE-P-05, ELE-GER-02 | PENDENTE |
| ELE-G-P07 | **ausente** | 10 | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (fósforo sérico obrigatório) | ELE-P-01, ELE-GER-01 | PENDENTE |
| ELE-G-P08 | 3,5 | 10 | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV_ACIMA` (mesma mensagem exata) | ELE-P-04 | PENDENTE |

## Entradas inválidas e limites

D-T1a entra por padrão; limites diferentes dos preservados dependem do dono (D-T1b; resposta 16, dado PENDENTE DO DONO, `HOMOL-001.2`).

| ID | Entrada | Esperado | Regras | Assinatura |
|---|---|---|---|---|
| ELE-G-I01 | campo obrigatório ausente, zero ou malformado (NaN); no base excess, só ausente ou malformado (zero bloqueia por `ELE_HC_BE_NAO_NEGATIVO`) | blocked ELE_ENTRADA_INVALIDA com o campo em missingOrInvalidFields | ELE-GER-01 | PENDENTE |
| ELE-G-I02 | negativo ou não finito em qualquer campo numérico, **exceto o base excess** (negativo é a entrada normal, resposta 6) | blocked ELE_ENTRADA_INVALIDA | ELE-GER-01 | PENDENTE |
| ELE-G-I03 | espécie ou apresentação de cálcio **informadas** fora da lista (sem escolha é o I06) | ELE_ENTRADA_INVALIDA (espécie) ou ELE_CA_PRODUTO_DESCONHECIDO (apresentação) | ELE-CA-02 | PENDENTE |
| ELE-G-I04 | fora dos limites que o navegador já impõe hoje (K⁺ 0,5–8 mEq/L, peso 0,5–200 kg, fluido 1–500 mL/h) | o leitor recusa com erro no campo (preservação; resposta 16) | ELE-GER-01 | PENDENTE |
| ELE-G-I05 | K⁺ do fluido-base digitado "0", "0,0", "4,5", "", "−1" ou "1e" | "0" e "0,0" aceitos como 0; "4,5" lido 4,5; "" recusado (obrigatório); "−1" e "1e" recusados (resposta 5) | ELE-K-06 | PENDENTE |
| ELE-G-I06 | **novo:** frasco, concentração do KCl, espécie ou apresentação **sem escolha** | primeiro render sem nenhuma opção marcada (nenhum `selected`/`checked`; o frasco e o KCl começam em "Escolha"); envio sem escolha → o leitor recusa com "Escolha uma das opções da lista"; no motor, ausente → `ELE_ENTRADA_INVALIDA` com o campo (resposta 11) | ELE-GER-01 | PENDENTE |
| ELE-G-I07 | **novo:** base excess "−10" (sinal U+2212) e "-10" (hífen) | os dois lidos como −10; "−7,5" lido −7,5; "10" lido +10 e bloqueado `ELE_HC_BE_NAO_NEGATIVO`; "0", "0,0" e "−0" bloqueados pelo mesmo código; "" obrigatório; "1e", "--5", "−" malformados (`ELE_ENTRADA_INVALIDA` no leitor: "Resultado não é válido") | ELE-HC-04, ELE-GER-01 | PENDENTE |

Contagem: **88 golden** (potássio 34, bicarbonato 10, cálcio 29, fósforo 8, entradas 7).
