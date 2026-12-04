# 04 — Golden cases e casos de borda para assinatura: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 4; plano §5.2 a §5.5; checklist §3 item 4). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Complementos:** `HOMOL-001.2` (2026-12-04): impacto nos 88 golden (AC15 d; nenhum valor esperado mudou, todos passam à versão nova) e os 70 candidatos da seção "Candidatos da `HOMOL-001.2`" (não assinados; 63 da 1.2.0 e 7 da 1.2.1). Na `eletrolitos-1.2.2` (revogação 3, K⁺ do fluido-base sem faixa de conferência) F07 e F08 foram reescritos com os mesmos IDs; nenhum outro caso mudou.
- **Motor:** `eletrolitos-1.2.2` · **Fontes:** `eletrolitos-fontes-PENDENTE` · **Estado:** `blocked`
- **Fixture executável (mesmos IDs):** `web/tests/unit/support/homologacao/eletrolitos.golden.ts`, com `assinado: false` em todos os casos. Só o dono troca para `true`, junto com a assinatura nesta tabela.
- **Origem dos valores:** só as regras da revisão do dono (itens 1 a 4), P1, P2, a resposta A e os padrões conservadores das perguntas abertas, como registrados na story. Nada foi estimado a olho. Os 65 casos da story foram recalculados de forma independente pelo @po e os do aviso de concentração (K28 a K34, decisões do dono de 2026-12-03, respostas "a" e 10) foram calculados pelo @dev pelas mesmas regras; regenerados pelo @dev por um script fora do repositório (A-R2) e são conferidos pelo motor novo com igualdade exata em `web/tests/unit/homologacao-eletrolitos.test.ts` (potássio, bicarbonato, cálcio, entradas inválidas; o fósforo, na Onda F).
- **Assinatura do dono:** coluna "Assinatura" = `PENDENTE` em todas as linhas. Para assinar, o dono troca `PENDENTE` por `nome / CRMV / AAAA-MM-DD` e põe `assinado: true` no caso correspondente da fixture. A Onda D não abre com nenhum `PENDENTE` (AC28).
- **Declaração do dono de 2026-12-04 (registro, não é a marcação formal):** "Aprovado o texto por mim e assinado os casos", dada sobre a versão `eletrolitos-1.2.1` (88 casos da 1.1.0 e 70 candidatos; `HOMOL-001.2`, AC22). A 1.2.1 foi substituída pela 1.2.2 antes de ir ao ar. Por isso nenhuma linha desta tabela troca `PENDENTE` por assinatura e nenhum caso da fixture passa a `assinado: true` antes de o dono confirmar a diferença 1.2.1 → 1.2.2 (topo do `PARA-O-DONO.md`) e se identificar no formato acima (AC22, itens 1 e 2).
- **Nenhum agente teve acesso às obras.**

Convenções: "bruto" = número do motor em ponto flutuante, na ordem das operações do `01` §3; "exibido" = texto com os arredondamentos **propostos** no `01` §4 (a assinar) e vírgula decimal. Um bloqueio (`blocked`) nunca mostra dose nem número parcial.

## Potássio

Tabela 5-2 (p. 107) declarada pelo dono; fronteira ↓ (decisão de implementação do dono); teto **único** de 0,5 mEq/kg/h sobre o K total (K⁺ do fluido-base + KCl), comparado com `>` estrito sobre o valor bruto, antes de qualquer arredondamento (igual ao teto não excede); resposta 4 do dono: excedeu → `blocked` `ELE_K_ACIMA_TETO`, sem dose. Salvo indicação: frasco 250 mL, KCl 19,1% (2,56 mEq/mL), K⁺ do fluido-base 0. Coluna "Fluido": mL/h e, entre parênteses, mL/kg/h. Em todo `ok` aparecem o aviso P2 (diurese e função renal) e o aviso de que fosfato de potássio e outras infusões simultâneas não estão somados. A vazão máxima do fluido da obra não gera alerta em nenhum caso. **Aviso de concentração (decisões do dono de 2026-12-03, respostas "a" e 10, "Sempre que passar de 60"):** a calculadora avisa que a concentração passa de 60 mEq/L e do risco em acesso periférico sempre que o K total na bolsa (KCl da faixa + K⁺ do fluido-base) for maior que 60 mEq/L, em qualquer faixa, com comparação estrita em decimal exato (regra `ELE-K-08`; casos K01, K17, K22, K28, K29, K30, K32, K33, K34); 60 exato não avisa (K31). Não bloqueia e não muda o cálculo nem o teto. **Teto excedido (resposta 4):** o bloqueio mostra só "O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose.", sem dose.

**Desde a 1.2.0 (AC15 d, AC24):** os 34 casos informam "O paciente recebe fosfato de potássio?" = "Não", e o resultado é exatamente o da 1.1.0; os 24 `ok` mantêm o código `ELE_K_AVISO_INFUSOES_NAO_SOMADAS`, agora com o texto novo do `TXT-K-09` ("Outras infusões simultâneas não estão somadas ao K total.", revogação 1).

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

**Desde a 1.2.0 (AC7, ELE-HC-06):** os 6 `ok` mostram também o volume da solução a 8,4% (1 mEq/mL), 2 casas truncadas a partir do valor exato: faixa de 25% a 50% em mL ("Volume a aspirar da solução a 8,4%") e o total (100%) em mL em outra linha, identificado como total. Os mEq continuam com 1 casa (divergência de exibição no B04: "0,1 mEq" e "0,07 mL", golden BM03, para o dono confirmar no AC22).

| ID | BE digitado (mEq/L) | Peso (kg) | Déficit = \|BE\| | Total (100%, não é dose): bruto · exibido | 25%: bruto · exibido | 50%: bruto · exibido | Resultado | Regras | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-B01 | −10 | 10 | 10 | 30 · 30 | 7,5 · 7,5 | 15 · 15 | ok, "de 7,5 a 15 mEq"; total 30 mEq; NaHCO₃ 8,4% (ELE-HC-06): faixa **7,50 a 15,00 mL**, total **30,00 mL** | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-HC-06, ELE-GER-02 | PENDENTE |
| ELE-G-B02 | −7 | 4,2 | 7 | 8,82 · 8,8 | 2,205 · 2,2 | 4,41 · 4,4 | ok, "de 2,2 a 4,4 mEq"; total 8,8 mEq; NaHCO₃ 8,4% (ELE-HC-06): faixa **2,20 a 4,41 mL**, total **8,82 mL** | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-HC-06, ELE-GER-02 | PENDENTE |
| ELE-G-B03 | −18 | 25 | 18 | 135 · 135 | 33,75 · 33,8 | 67,5 · 67,5 | ok, "de 33,8 a 67,5 mEq"; total 135 mEq; NaHCO₃ 8,4% (ELE-HC-06): faixa **33,75 a 67,50 mL**, total **135,00 mL** | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-HC-06, ELE-GER-02 | PENDENTE |
| ELE-G-B04 | −0,1 | 10 | 0,1 | 0,30000000000000004 · 0,3 | 0,07500000000000001 · 0,1 | 0,15000000000000002 · 0,2 | ok, "de 0,1 a 0,2 mEq"; total 0,3 mEq (mostra o arredondamento a 1 casa); NaHCO₃ 8,4% (ELE-HC-06): faixa **0,07 a 0,15 mL**, total **0,30 mL** | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-HC-06, ELE-GER-02 | PENDENTE |
| ELE-G-B05 | −7,5 | 3,3 | 7,5 | 7,424999999999999 · 7,4 | 1,8562499999999997 · 1,9 | 3,7124999999999995 · 3,7 | ok, "de 1,9 a 3,7 mEq"; total 7,4 mEq (exato 7,425 / 1,85625 / 3,7125; exibidos iguais); NaHCO₃ 8,4% (ELE-HC-06): faixa **1,85 a 3,71 mL**, total **7,42 mL** | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-HC-06, ELE-GER-02 | PENDENTE |
| ELE-G-B06 | **0** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_BE_NAO_NEGATIVO` (zero bloqueia) | ELE-HC-04 | PENDENTE |
| ELE-G-B07 | **10** (positivo) | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_BE_NAO_NEGATIVO` (positivo bloqueia); **MUDOU**: na rodada anterior o campo era o déficit e −10 bloqueava | ELE-HC-04 | PENDENTE |
| ELE-G-B08 | **ausente** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (obrigatório) | ELE-HC-04, ELE-GER-01 | PENDENTE |
| ELE-G-B09 | **−0** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_BE_NAO_NEGATIVO` (zero com sinal continua zero); **novo** | ELE-HC-04 | PENDENTE |
| ELE-G-B10 | −12,5 | 7,3 | 12,5 | 27,375 · 27,4 | 6,84375 · 6,8 | 13,6875 · 13,7 | ok, "de 6,8 a 13,7 mEq"; total 27,4 mEq; **novo** (BE e peso fracionados); NaHCO₃ 8,4% (ELE-HC-06): faixa **6,84 a 13,68 mL**, total **27,37 mL** | ELE-HC-01, ELE-HC-02, ELE-HC-03, ELE-HC-04, ELE-HC-05, ELE-HC-06, ELE-GER-02 | PENDENTE |

## Cálcio

Dose IV **inicial** por espécie e apresentação (fonte informada pelo dono: BSAVA, p. 60); limite comparado na dose digitada (mL/kg), sem arredondar, em decimal exato; **fora da faixa bloqueia nos dois sentidos** (resposta 2); cálcio ionizado obrigatório, **em mmol/L** (resposta 1), exibido como digitado com a unidade, sem corte; **volume = dose × peso, exibido com 2 casas decimais fixas, TRUNCADO (nunca para cima)** (resposta 3), calculado em **decimal exato** a partir da dose e do peso digitados; espécie ou apresentação **sem escolha** → `ELE_ENTRADA_INVALIDA` (resposta 11); cálcio elementar não exibido (`HOMOL-001.2`). Em todo `ok` aparecem os avisos do item 3 da revisão. Colunas: "Volume exato" = dose × peso sobre os decimais digitados; "Bruto do motor" = ponto flutuante devolvido pelo motor (não decide o exibido); "Arredondado" só mostra ao dono onde truncar e arredondar diferem. Nenhum volume exibido passa do produto exato, logo nenhum volume exibido corresponde a dose acima do limite.

**Desde a 1.2.0 (AC5, AC23, revogação 2):** os 18 `ok` perdem o aviso de ECG (`TXT-CA-07`, `ELE_CA_AVISO_ECG`) e ganham o texto de infusão do BSAVA (`TXT-CA-12`, ELE-CA-08); os 9 `ok` com gluconato mostram o mg de Ca elementar = volume exato × 9,3 mg/mL, 2 casas truncadas (ELE-CA-07); o cloreto não mostra mg (pergunta 1).

| ID | Espécie | Apresentação | Ca ionizado (mmol/L) | Peso (kg) | Dose (mL/kg) | Faixa (mL/kg) | Volume exato (mL) | Bruto do motor (mL) | **Volume exibido (truncado)** | Arredondado (comparação) | Resultado | Regras | Assinatura |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ELE-G-C01 | cão | gluconato de cálcio 10% | informado (1) | 10 | 0,5 | 0,5–1,5 | 5 | 5 | **5,00 mL** | 5,00 | ok (mínimo); **46,50 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C02 | cão | gluconato de cálcio 10% | informado (1) | 10 | 1,5 | 0,5–1,5 | 15 | 15 | **15,00 mL** | 15,00 | ok (limite superior inicial); **139,50 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C03 | cão | gluconato de cálcio 10% | informado (1) | 10 | 1,6 | 0,5–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` | ELE-CA-03 | PENDENTE |
| ELE-G-C04 | cão | gluconato de cálcio 10% | informado (1) | 10 | 0,4 | 0,5–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` (abaixo do mínimo: **resposta 2**) | ELE-CA-03 | PENDENTE |
| ELE-G-C05 | gato | gluconato de cálcio 10% | informado (1) | 4 | 1 | 1,0–1,5 | 4 | 4 | **4,00 mL** | 4,00 | ok (mínimo); **37,20 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C06 | gato | gluconato de cálcio 10% | informado (1) | 4 | 1,5 | 1,0–1,5 | 6 | 6 | **6,00 mL** | 6,00 | ok (limite superior inicial); **55,80 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C07 | gato | gluconato de cálcio 10% | informado (1) | 4 | 0,9 | 1,0–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` (abaixo do mínimo: resposta 2) | ELE-CA-03 | PENDENTE |
| ELE-G-C08 | gato | gluconato de cálcio 10% | informado (1) | 4 | 1,6 | 1,0–1,5 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` | ELE-CA-03 | PENDENTE |
| ELE-G-C09 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,05 | 0,05–0,10 | 0,5 | 0,5 | **0,50 mL** | 0,50 | ok (mínimo); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C10 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,1 | 0,05–0,10 | 1 | 1 | **1,00 mL** | 1,00 | ok (limite superior inicial); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C11 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,11 | 0,05–0,10 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` | ELE-CA-03 | PENDENTE |
| ELE-G-C12 | cão | cloreto de cálcio 10% | informado (1) | 10 | 0,04 | 0,05–0,10 | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_DOSE_FORA_DA_FAIXA` (abaixo do mínimo: resposta 2) | ELE-CA-03 | PENDENTE |
| ELE-G-C13 | gato | cloreto de cálcio 10% | informado (1) | 4 | 0,05 | pendente | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_PRODUTO_PENDENTE` (não calcular) | ELE-CA-04 | PENDENTE |
| ELE-G-C14 | cão | cloreto de cálcio 10% | informado (1) | 2,5 | 0,1 | 0,05–0,10 | 0,25 | 0,25 | **0,25 mL** | 0,25 | ok; **fecha a pergunta antiga 6**: com 1 casa daria 0,3 mL (= 0,12 mL/kg, acima do limite); truncado em 2 casas fica 0,25; texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C15 | cão | gluconato de cálcio 10% | **ausente** | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (ionizado obrigatório) | ELE-CA-01, ELE-GER-01 | PENDENTE |
| ELE-G-C16 | **sem escolha** | gluconato de cálcio 10% | informado (1) | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (espécie obrigatória; resposta 11) | ELE-CA-02, ELE-GER-01 | PENDENTE |
| ELE-G-C17 | cão | **nao_reconhecida** (não reconhecida) | informado (1) | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (valor informado fora da lista) | ELE-CA-02 | PENDENTE |
| ELE-G-C18 | cão | cloreto de cálcio 10% | informado (1) | 4 | 0,064 | 0,05–0,10 | 0,256 | 0,256 | **0,25 mL** | 0,26 | ok; **novo**: exemplo do dono (0,256 → 0,25); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C19 | cão | cloreto de cálcio 10% | informado (1) | 3,5 | 0,07 | 0,05–0,10 | 0,245 | 0,24500000000000002 | **0,24 mL** | 0,25 | ok; **novo**: truncar ≠ arredondar; texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C20 | cão | gluconato de cálcio 10% | informado (1) | 3,3 | 0,75 | 0,5–1,5 | 2,475 | 2,4749999999999996 | **2,47 mL** | 2,48 | ok; **novo**: truncar ≠ arredondar (float 2,4749999…); **23,01 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C21 | gato | gluconato de cálcio 10% | informado (1) | 3,15 | 1,3 | 1,0–1,5 | 4,095 | 4,095 | **4,09 mL** | 4,10 | ok; **novo**: truncar ≠ arredondar (gato); **38,08 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C22 | cão | cloreto de cálcio 10% | informado (1) | 0,5 | 0,05 | 0,05–0,10 | 0,025 | 0,025 | **0,02 mL** | 0,03 | ok; **novo**: menor peso e menor dose aceitos, cloreto; menor volume possível, nunca 0,00; texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C23 | cão | cloreto de cálcio 10% | informado (1) | 0,7 | 0,1 | 0,05–0,10 | 0,07 | 0,06999999999999999 | **0,07 mL** | 0,07 | ok; **novo**: paciente pequeno com cloreto; float ingênuo daria **0,06**; texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C24 | cão | cloreto de cálcio 10% | informado (1) | 1,4 | 0,05 | 0,05–0,10 | 0,07 | 0,06999999999999999 | **0,07 mL** | 0,07 | ok; **novo**: paciente pequeno com cloreto; float ingênuo daria **0,06**; texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C25 | cão | gluconato de cálcio 10% | informado (1) | 2 | 1,15 | 0,5–1,5 | 2,3 | 2,3 | **2,30 mL** | 2,30 | ok; **novo**: float ingênuo daria **2,29**; **21,39 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C26 | gato | gluconato de cálcio 10% | informado (1) | 0,6 | 1,5 | 1,0–1,5 | 0,9 | 0,8999999999999999 | **0,90 mL** | 0,90 | ok; **novo**: float ingênuo daria **0,89**; **8,37 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C27 | cão | cloreto de cálcio 10% | informado (1) | 0,7 | 0,07 | 0,05–0,10 | 0,049 | 0,049 | **0,04 mL** | 0,05 | ok; **novo**: paciente pequeno com cloreto, truncar ≠ arredondar; texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C28 | cão | gluconato de cálcio 10% | **0,95** | 10 | 1 | 0,5–1,5 | 10 | 10 | **10,00 mL** | 10,00 | ok; **novo**: ionizado exibido "0,95 mmol/L", sem julgamento; **93,00 mg** de Ca elementar (ELE-CA-07); texto de infusão `TXT-CA-12` (ELE-CA-08) | ELE-CA-01, ELE-CA-02, ELE-CA-03, ELE-CA-05, ELE-CA-06, ELE-CA-07, ELE-CA-08, ELE-GER-02 | PENDENTE |
| ELE-G-C29 | cão | **sem escolha** | informado (1) | 10 | 1 | n/a | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (apresentação obrigatória; resposta 11). **Novo; muda o código** (antes dava `ELE_CA_PRODUTO_DESCONHECIDO` para ausente) | ELE-CA-02, ELE-GER-01 | PENDENTE |

## Fósforo IV

Resposta A e item 4 da revisão: fósforo sérico < 1,5 mg/dL calcula 0,02 mmol/kg/h × peso por 6 h (taxa por kg e taxa absoluta em campos distintos; exibição 2 casas, proposta); 1,5 ≤ P < 3,0 sem cálculo IV (orientação de via oral do dono); P ≥ 3,0 (inclusive 3,0) mostra só a mensagem exata do dono: "Sem cálculo de reposição intravenosa para este valor.". Em todo `ok` aparecem os 4 avisos fixos da resposta A. Nenhuma entrada produz taxa diferente de 0,02 mmol/kg/h. **Executados pelo motor** (`calcularFosforoIV`, Onda F, 2026-12-03): os 8 casos passam com igualdade exata (bruto, exibido, avisos, regras e `reasonCode`) em `homologacao-eletrolitos.test.ts`, sem nenhum valor da fixture alterado; a propriedade "taxa sempre 0,02 mmol/kg/h" é testada sobre uma grade de entradas.

**Desde a 1.2.0 (AC13):** P02 e P03 conferem o `TXT-P-02` novo. Sem produto de fosfato escolhido, os 8 casos mostram só os mmol (ELE-P-06; candidatos PM02 e seguintes).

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

## Candidatos da `HOMOL-001.2` (não assinados)

Fonte: story `HOMOL-001.2`, seção "Golden candidatos (não assinados)" (55 casos), mais os 8 da diluição do bicarbonato (HD01 a HD08), escritos depois das decisões do dono de 2026-12-04 ("Diluição do bicarbonato — correção do dono" e "Diluição — dois campos ligados", fim do material). "M" = vem do material ou das respostas do dono; "S" = entrada ou fronteira derivada por agente, que **não vem do material**. A fixture (`GOLDEN_CANDIDATOS_1_2`) traz os mesmos IDs, na mesma ordem, com `assinado: false`; cada caso é conferido pelo motor, pelo leitor ou pela apresentação em `web/tests/unit/homologacao-eletrolitos-1-2.test.ts` (igualdade exata). "Bloqueado por" = depende de pergunta aberta do dono: o caso prova a **ausência** até a resposta.

### F: Solução-base (AC1, AC2, AC12)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-F01 | Cloreto de sódio 0,9% (Fresenius Kabi Brasil) | campo 0; igual a digitar 0 | ELE-K-09 | M | — | PENDENTE |
| ELE-G-F02 | Glicose 5% em água (Fresenius Kabi Brasil) | campo 0; igual a digitar 0 | ELE-K-09 | M | — | PENDENTE |
| ELE-G-F03 | Glicofisiológica (Fresenius Kabi Brasil) | campo 0; igual a digitar 0 | ELE-K-09 | M | — | PENDENTE |
| ELE-G-F04 | Ringer simples (Fresenius Kabi Brasil) | campo 4,0; igual a digitar 4 | ELE-K-09 | M | — | PENDENTE |
| ELE-G-F05 | Ringer com lactato (Fresenius Kabi Brasil) | campo 4,0; igual a digitar 4 | ELE-K-09 | M | — | PENDENTE |
| ELE-G-F06 | Plasma-Lyte 148 (Baxter) | sem entrada na lista | ELE-K-09 | M | pergunta 1 | PENDENTE |
| ELE-G-F07 | K⁺ do fluido-base digitado 5 | calcula sem confirmação | ELE-K-06 | S (valor) + revogação 3 | — | PENDENTE |
| ELE-G-F08 | K⁺ do fluido-base digitado 5,1, sem marcar e marcando | calcula sem confirmação; calcula sem confirmação; marcado e desmarcado dão o mesmo resultado; sem pedido de conferência e sem "suplementada" | ELE-K-06 | M (revogação 3, 2026-12-04) + S (valor) | — | PENDENTE |
| ELE-G-F09 | K⁺ do fluido-base −0,1 | recusado no campo; `ELE_ENTRADA_INVALIDA` | ELE-K-06, ELE-GER-01 | M (regra) + S (valor) | — | PENDENTE |

F07 e F08 na `eletrolitos-1.2.2` (revogação 3; `[DECISÃO DE DESENHO @po]` 15, mesmos IDs). **Até a 1.2.1:** F07 = "calcula sem confirmação", regra ELE-GER-05, origem "M (limite) + S"; F08 = "pede confirmação; confira o rótulo e se a bolsa já foi suplementada; calcula com confirmação", regra ELE-GER-05. **Agora:** o K⁺ do fluido-base não tem faixa; 5 e 5,1 calculam sem pedido, e uma marcação enviada não muda o resultado.

### PM: Fosfato em mL e K⁺ (AC3, AC4)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-PM01 | conversão de 2,2 mmol, VMG | 2,00 mL; 4,000 mEq | ELE-P-06, ELE-P-07 | M | — | PENDENTE |
| ELE-G-PM02 | P01 (P 1,4; 10 kg) sem produto | 0,2 mmol/h; 1,2 mmol; sem mL; sem K⁺ | ELE-P-06 | M | — | PENDENTE |
| ELE-G-PM03 | P01 com VMG (total 1,2 mmol; 0,2 mmol/h) | 1,09 mL; 0,18 mL/h; 2,181 mEq; 0,363 mEq/h | ELE-P-06, ELE-P-07 | S (derivado do P01) | — | PENDENTE |
| ELE-G-PM04 | P05 (P 1,0; 4,2 kg; total 0,504 mmol; 0,084 mmol/h) com VMG | 0,45 mL; 0,07 mL/h; 0,916 mEq; 0,152 mEq/h | ELE-P-06, ELE-P-07 | S (derivado do P05) | — | PENDENTE |
| ELE-G-PM05 | P06 (P 0,8; 25 kg; total 3 mmol; 0,5 mmol/h) com VMG | 2,72 mL; 0,45 mL/h; 5,454 mEq; 0,909 mEq/h | ELE-P-06, ELE-P-07 | S (derivado do P06) | — | PENDENTE |
| ELE-G-PM06 | propriedade: as duas constantes do VMG | 1,1 mmol de fosfato/mL; 2 mEq de K⁺/mL; "2 mEq/mL" nunca usado como mmol/mL | ELE-P-06, ELE-P-07 | M (alerta do §2) | — | PENDENTE |

### DL: Diluição do fosfato (AC25; dois campos ligados)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-DL01 | volume do produto 5 mL (5,5 mmol), volume final 20 mL, 6 h | 0,275 mmol/mL; 3,33 mL/h | ELE-P-08 | M (5 e 20 mL) + S (6 h e 5,5 mmol) | — | PENDENTE |
| ELE-G-DL02 | PM04 com volume final 20 mL | 0,45 mL; 0,025 mmol/mL; 3,33 mL/h | ELE-P-08 | S | — | PENDENTE |
| ELE-G-DL03 | PM04 com volume final 0,4 mL (menor que 0,4581… mL) | `ELE_ENTRADA_INVALIDA`; volumeFinalMl; sem número | ELE-P-08 | S (regra: AC25 c) | — | PENDENTE |
| ELE-G-DL04 | PM04 com volume final 0,46 mL | 1,095 mmol/mL; 0,07 mL/h | ELE-P-08 | S (borda logo acima do volume exato) | — | PENDENTE |
| ELE-G-DL05 | PM04 com volume final vazio | igual ao PM04; sem diluição | ELE-P-06, ELE-P-08 | S | — | PENDENTE |
| ELE-G-DL06 | P01 com VMG (volume exato 1,0909… mL), diluente 0 no comando (o volume final recalculado mostra 1,09) | igual ao PM03; sem diluição | ELE-P-06, ELE-P-08 | M (diluente 0 = sem diluição, resposta do dono "1 sim") + S (derivado do P01) | — | PENDENTE |
| ELE-G-DL07 | P01 com VMG, diluente 10 mL no comando (volume final exato 11,0909… mL) | 0,108 mmol/mL; 1,84 mL/h | ELE-P-08 | S (derivado do P01) | — | PENDENTE |
| ELE-G-DL08 | PM04 com diluente 10 mL no comando (volume final exato 10,4581… mL) | 0,048 mmol/mL; 1,74 mL/h | ELE-P-08 | S (derivado do PM04) | — | PENDENTE |
| ELE-G-DL09 | P 1,0; 11 kg; VMG (total 1,32 mmol; volume 1,2 mL) com volume final 1,2 mL (igual ao volume do produto) | 1,100 mmol/mL; 0,20 mL/h | ELE-P-08 | S (borda: igual é aceito) | — | PENDENTE |

### KF: K⁺ do fosfato no teto (AC24; entradas da mãe: K⁺ sérico do caso, 10 kg, 50 mL/h, frasco 250 mL, KCl 2,56 mEq/mL, fluido-base 0)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-KF01 | K02 (K⁺ 2,3) + "Não" | igual ao K02; 0,300 mEq/kg/h; Outras infusões simultâneas não estão somadas ao K total. | ELE-K-06, ELE-K-10 | S (derivado do K02) | — | PENDENTE |
| ELE-G-KF02 | K02 + VMG 0,2 mmol/h | 0,363 mEq/h; 0,336 mEq/kg/h | ELE-K-03, ELE-K-10 | S | — | PENDENTE |
| ELE-G-KF03 | K01 (K⁺ 1,9; bolsa 0,4 mEq/kg/h) + VMG 0,55 mmol/h | 1,000 mEq/h; 0,500 mEq/kg/h | ELE-K-03, ELE-K-10 | S (borda) | — | PENDENTE |
| ELE-G-KF04 | K01 + VMG 0,56 mmol/h (total 0,5018… mEq/kg/h) | `ELE_K_ACIMA_TETO`; sem número | ELE-K-03, ELE-K-07, ELE-K-10 | S (borda) | — | PENDENTE |
| ELE-G-KF05 | K02 + "Sim, outro produto ou concentração não identificada" | 0,300 mEq/kg/h; Total de K⁺ incompleto até identificar a concentração do fosfato.; sem K⁺ do fosfato | ELE-K-10 | M (material §2) + S (entradas) | — | PENDENTE |
| ELE-G-KF06 | K02 sem resposta | `ELE_ENTRADA_INVALIDA`; fosfatoK | ELE-K-10, ELE-GER-01 | M (resposta 11 da rodada final) | — | PENDENTE |
| ELE-G-KF07 | K02 + VMG sem taxa e com taxa 0 | `ELE_ENTRADA_INVALIDA`; fosfatoTaxaMmolH | ELE-K-10, ELE-GER-01 | S | — | PENDENTE |

### CE: Cálcio elementar (AC5, AC6)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-CE01 | gluconato 10%, cão, 2 kg × 1,0 mL/kg = 2 mL | 2,00 mL; 18,60 mg de Ca elementar | ELE-CA-07 | M (volume e mg) + S (entradas) | — | PENDENTE |
| ELE-G-CE02 | cloreto 10%, cão, 20 kg × 0,10 mL/kg = 2 mL | 2,00 mL; sem mg | ELE-CA-07 | M (valor) + S (entradas) | pergunta 1 | PENDENTE |
| ELE-G-CE03 | cloreto 10%, gato, 4 kg × 0,05 mL/kg | `ELE_CA_PRODUTO_PENDENTE`; sem mg | ELE-CA-04 | HOMOL-001 | — | PENDENTE |
| ELE-G-CE04 | gluconato 10%, cão, 2,3 kg × 1,15 mL/kg = 2,645 mL | 2,64 mL; 24,59 mg de Ca elementar | ELE-CA-07 | S (resposta 6) | — | PENDENTE |
| ELE-G-CE05 | C01 (gluconato, cão, 10 kg, 0,5 mL/kg = 5 mL) | 5,00 mL; 46,50 mg de Ca elementar | ELE-CA-07 | S (derivado do C01) | — | PENDENTE |

### BM: NaHCO₃ em mL (AC7)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-BM01 | conversão de 5 mEq | 5,00 mL; Volume a aspirar da solução a 8,4% | ELE-HC-06 | M | — | PENDENTE |
| ELE-G-BM02 | B01 (BE −10; 10 kg) | de 7,50 a 15,00 mL (faixa de 25% a 50%); 30,00 mL; Total da fórmula (100%) em volume, não é dose | ELE-HC-06 | M (regra de 2026-12-04) + S (derivado do B01) | — | PENDENTE |
| ELE-G-BM03 | B04 (BE −0,1; 10 kg) | de 0,07 a 0,15 mL (faixa de 25% a 50%); 0,30 mL; de 0,1 a 0,2 mEq | ELE-HC-06 | S (derivado do B04) | — | PENDENTE |
| ELE-G-BM04 | B07 (BE +10) e B06 (BE 0) | `ELE_HC_BE_NAO_NEGATIVO`; sem mL | ELE-HC-04 | HOMOL-001 | — | PENDENTE |

### FX: Faixas, BE e fósforo (AC8 a AC12)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-FX01 | BE −30 | calcula sem confirmação | ELE-GER-05 | M (limite) | — | PENDENTE |
| ELE-G-FX02 | BE +30 | calcula sem confirmação; `ELE_HC_BE_NAO_NEGATIVO` | ELE-GER-05, ELE-HC-04 | M | — | PENDENTE |
| ELE-G-FX03 | BE −31 (10 kg), sem marcar e marcando | pede confirmação; confira o método e a unidade; calcula com confirmação; 93 mEq | ELE-GER-05 | M (regra) + S (valor) | — | PENDENTE |
| ELE-G-FX04 | BE −0,1 (caso B04) | calcula sem confirmação | ELE-HC-04 | M (resposta 4 aos pontos) | — | PENDENTE |
| ELE-G-FX05 | BE −0,05 | recusado: uma casa | ELE-HC-04 | M (resposta 2) + S (valor) | — | PENDENTE |
| ELE-G-FX06 | BE −0,0000001 (UX-ELE-03) | recusado: uma casa | ELE-HC-04 | QA + resposta 2 | — | PENDENTE |
| ELE-G-FX07 | iCa 0,25 e 2,50 | calcula sem confirmação | ELE-GER-05 | M (limites) | — | PENDENTE |
| ELE-G-FX08 | iCa 0,24 e 2,51 | pede confirmação; O aparelho também pode fornecer mg/dL, com valores numéricos diferentes. | ELE-GER-05 | M (regra) + S (valores) | — | PENDENTE |
| ELE-G-FX09 | P 0,2 e 16,1 | calcula sem confirmação | ELE-GER-05 | M (limites) | — | PENDENTE |
| ELE-G-FX10 | P 16,2 | pede confirmação | ELE-GER-05 | M (regra) + S (valor) | — | PENDENTE |
| ELE-G-FX11 | P ">16,1" | recusado: com sinal; 16,1 nunca usado | ELE-P-01 | M (resposta 3) | — | PENDENTE |
| ELE-G-FX12 | P "<0,2" | recusado: com sinal | ELE-P-01 | M (resposta 3) | — | PENDENTE |
| ELE-G-FX13 | BE −31 marcado, depois mudado para −32 | marcação desfeita; pede confirmação | ELE-GER-05 | S (AC8 d) | — | PENDENTE |

### TX: Tempo de infusão (AC23)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-TX01 | cão, gluconato 10%, 10 kg × 1,0 mL/kg | texto de infusão do BSAVA; sem TXT-CA-07 | ELE-CA-08 | M | — | PENDENTE |
| ELE-G-TX02 | gato, gluconato 10%, 4 kg × 1,0 mL/kg | texto de infusão do BSAVA; sem TXT-CA-07 | ELE-CA-08 | M | — | PENDENTE |
| ELE-G-TX03 | cão, cloreto 10%, 10 kg × 0,10 mL/kg | texto de infusão do BSAVA; sem TXT-CA-07 | ELE-CA-08 | M (resposta 10; decisão de 2026-12-04) | — | PENDENTE |
| ELE-G-TX04 | gato, cloreto 10% | `ELE_CA_PRODUTO_PENDENTE`; sem texto de infusão | ELE-CA-04 | HOMOL-001 | — | PENDENTE |
| ELE-G-TX05 | cão, gluconato 10%, 10 kg × 1,6 mL/kg (fora da faixa) | `ELE_CA_DOSE_FORA_DA_FAIXA`; sem texto de infusão | ELE-CA-03 | HOMOL-001 | — | PENDENTE |
| ELE-G-TX06 | propriedade: todos os golden do cálcio | sem TXT-CA-07; ELE_CA_AVISO_ECG nunca devolvido | ELE-CA-05, ELE-CA-08 | M (decisão de 2026-12-04) | — | PENDENTE |

### HD: Diluição das doses do bicarbonato (AC26; dois campos ligados)

| ID | Entrada | Esperado | Regras | Origem | Bloqueado por | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-HD01 | B01 (BE −10; 10 kg), dose de 25% (7,5 mEq; 7,50 mL) com volume final 20 mL | Dose de 25% diluída: volume a administrar; 20,00 mL a 0,375 mEq/mL | ELE-HC-07 | M (correção do dono) + S (derivado do B01) | — | PENDENTE |
| ELE-G-HD02 | B01, dose de 50% (15 mEq; 15,00 mL) com volume final 30 mL | Dose de 50% diluída: volume a administrar; 30,00 mL a 0,500 mEq/mL | ELE-HC-07 | S (derivado do B01) | — | PENDENTE |
| ELE-G-HD03 | B01, dose de 25% com volume final 7,5 mL (igual ao volume da dose) | 7,50 mL a 1,000 mEq/mL | ELE-HC-07 | S (borda: igual é aceito) | — | PENDENTE |
| ELE-G-HD04 | B01, dose de 25% com volume final 7,4 mL (menor que 7,50 mL) | `ELE_ENTRADA_INVALIDA`; volumeFinalDose25Ml; sem número | ELE-HC-07, ELE-GER-01 | M (correção do dono: menor é inválido) + S (valor) | — | PENDENTE |
| ELE-G-HD05 | B04 (BE −0,1; 10 kg), dose de 25% (0,075 mEq) com volume final 1 mL | 1,00 mL a 0,075 mEq/mL | ELE-HC-07 | S (derivado do B04; paciente pequeno) | — | PENDENTE |
| ELE-G-HD06 | B04, dose de 50% (0,15 mEq) com volume final 0,14 mL | `ELE_ENTRADA_INVALIDA`; volumeFinalDose50Ml; sem número | ELE-HC-07, ELE-GER-01 | S (derivado do B04) | — | PENDENTE |
| ELE-G-HD07 | B01 com os dois volumes finais vazios | igual ao B01; sem linha de diluição | ELE-HC-06 | M (vazio = sem diluição) | — | PENDENTE |
| ELE-G-HD08 | B05 (BE −7,5; 3,3 kg), dose de 25% (1,85625 mEq) com volume final 3 mL | 3,00 mL a 0,618 mEq/mL | ELE-HC-07 | S (derivado do B05: trunca a concentração) | — | PENDENTE |
| ELE-G-HD09 | B05, dose de 25% (1,85625 mL), diluente 0 no comando (o volume final recalculado mostra 1,85) | igual ao B05; sem linha de diluição | ELE-HC-06 | M (diluente 0 = sem diluição, resposta do dono "1 sim") + S (derivado do B05) | — | PENDENTE |
| ELE-G-HD10 | B05, dose de 25% com diluente 0,1 mL no comando (volume final exato 1,95625 mL) | 1,95 mL a 0,948 mEq/mL | ELE-HC-07 | S (derivado do B05: volume final exato, e não o texto truncado) | — | PENDENTE |
| ELE-G-HD11 | B05, dose de 25% com volume final 1,85625 mL (igual ao volume da dose) | 1,85 mL a 1,000 mEq/mL | ELE-HC-07 | S (borda: igual é aceito) | — | PENDENTE |

Contagem: **70 candidatos** (F 9, PM 6, DL 9, KF 7, CE 5, BM 4, FX 13, TX 6, HD 11); F06 e CE02 bloqueados pela pergunta 1. São os 63 da `eletrolitos-1.2.0` (sem mudança de valor) mais 7 da `eletrolitos-1.2.1` (`*apply-qa-fixes`, DIL-ELE-01 do QA, 2026-12-04): DL06–DL09 e HD09–HD11, com o diluente no comando (o motor monta o volume final exato = volume exato da dose + diluente, e não o texto truncado do campo recalculado), diluente 0 = sem diluição (sua resposta "1 sim" de 2026-12-04) e volume final igual ao da dose. Na `eletrolitos-1.2.2`, F07 e F08 reescritos (mesmos IDs; os outros 68 sem mudança). Valores recalculados por oráculo racional (frações exatas) fora do repositório; todos `assinado: false`.
