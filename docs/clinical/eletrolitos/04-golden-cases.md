# 04 — Golden cases e casos de borda para assinatura: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 4; plano §5.2 a §5.5; checklist §3 item 4)
- **Motor:** `eletrolitos-1.0.0` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- **Fixture executável (mesmos IDs):** `web/tests/unit/support/homologacao/eletrolitos.golden.ts`, com `assinado: false` em todos os casos. Só o dono troca para `true`, junto com a assinatura nesta tabela.
- **Origem dos valores:** só as fórmulas e a tabela já existentes no código e as decisões do dono (P1, P3, bicarbonato e cálcio "como estão", resposta A). Nada foi estimado a olho. Os valores foram recalculados por um script fora do repositório (A1) e conferem com a tabela da story; na Onda B, o motor novo os regenera e a suíte `web/tests/unit/homologacao-eletrolitos.test.ts` exige igualdade exata (potássio, bicarbonato, cálcio, entradas inválidas). O fósforo é conferido pelo motor na Onda F.
- **Assinatura do dono:** coluna "Assinatura" = `PENDENTE` em todas as linhas. Para assinar, o dono troca `PENDENTE` por `nome / CRMV / AAAA-MM-DD` e põe `assinado: true` no caso correspondente da fixture. A Onda D não abre com nenhum `PENDENTE` (AC28).
- **Recomendação da story (pergunta 1):** conferir na obra a coluna de tetos do potássio **antes** de assinar K01–K23.

Convenções: peso 10 kg, taxa do fluido 50 mL/h, frasco 250 mL, KCl 19,1% (2,56 mEq/mL), salvo indicação. "Teto" é o `maxRate` da faixa (mEq/kg/h); "excede" = taxa entregue por kg **>** teto (igual ao teto **não** excede). Opção A = reduzir a taxa do fluido (mL/h, arredondada para baixo); Opção B = mL de KCl para o frasco à taxa informada. Arredondamentos de exibição = os atuais (`01` §4). Em todo resultado de potássio aparece o aviso fixo de diurese e função renal (ELE-K-05).

## Potássio: fronteiras de faixa (K⁺ em mEq/L)

| ID | K⁺ | Faixa (teto) | KCl no frasco (mEq) · mL KCl | Conc. no frasco (mEq/L) | Taxa entregue (mEq/h · mEq/kg/h) | Resultado | Opção A (mL/h) · B (mL) | Regra | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-K01 | 1,9 | < 2,0 (0,50) | 20 · 7,81 | 80,00 | 4,000 · 0,400 | dentro do teto | n/a | ELE-K-01, K-02, K-03, K-05 | PENDENTE |
| ELE-G-K02 | 2,0 | 2,0–2,5 (0,25) | 15 · 5,86 | 60,00 | 3,000 · 0,300 | **excede** | 41 · 4,88 | ELE-K-01, K-02, K-03, K-05, K-06 | PENDENTE |
| ELE-G-K03 | 2,5 | 2,5–3,0 (0,15) | 10 · 3,91 | 40,00 | 2,000 · 0,200 | **excede** | 37 · 2,93 | ELE-K-01, K-02, K-03, K-05, K-06 | PENDENTE |
| ELE-G-K04 | 3,0 | 3,0–3,5 (0,10) | 7 · 2,73 | 28,00 | 1,400 · 0,140 | **excede** | 35 · 1,95 | ELE-K-01, K-02, K-03, K-05, K-06 | PENDENTE |
| ELE-G-K05 | 3,5 | manutenção (0,05) | 5 · 1,95 | 20,00 | 1,000 · 0,100 | **excede** | 25 · 0,98 | ELE-K-01, K-02, K-03, K-05, K-06 | PENDENTE |
| ELE-G-K06 | 4,9 | manutenção (0,05) | 5 · 1,95 | 20,00 | 1,000 · 0,100 | **excede** | 25 · 0,98 | ELE-K-01, K-02, K-03, K-05, K-06 | PENDENTE |
| ELE-G-K07 | 4,99 | manutenção (0,05) | 5 · 1,95 | 20,00 | 1,000 · 0,100 | **excede** | 25 · 0,98 | ELE-K-01, K-02, K-03, K-05, K-06 | PENDENTE |
| ELE-G-K08 | **5,0** | **bloqueado (P1)** | **sem dose** | n/a | n/a | `blocked` `ELE_K_HIPERCALEMIA` | n/a | ELE-K-04 | PENDENTE |
| ELE-G-K09 | 8,0 | bloqueado (P1) | sem dose | n/a | n/a | `blocked` `ELE_K_HIPERCALEMIA` | n/a | ELE-K-04 | PENDENTE |

Exibição do mEq de KCl no frasco: 1 casa (por exemplo "20,0"), regra atual da tela (`01` §4).

## Potássio: teto graduado em cada faixa (10 kg; taxa do fluido 10 mL/h, abaixo do teto)

| ID | K⁺ | Teto | Taxa entregue (mEq/kg/h) | Resultado | Regra | Assinatura |
|---|---|---|---|---|---|---|
| ELE-G-K10 | 1,9 | 0,50 | 0,080 | dentro | ELE-K-01, K-03 | PENDENTE |
| ELE-G-K11 | 2,0 | 0,25 | 0,060 | dentro | ELE-K-01, K-03 | PENDENTE |
| ELE-G-K12 | 2,5 | 0,15 | 0,040 | dentro | ELE-K-01, K-03 | PENDENTE |
| ELE-G-K13 | 3,0 | 0,10 | 0,028 | dentro | ELE-K-01, K-03 | PENDENTE |
| ELE-G-K14 | 3,5 | 0,05 | 0,020 | dentro | ELE-K-01, K-03 | PENDENTE |

## Potássio: igual ao teto não excede; logo acima excede (borda do `>`)

| ID | K⁺ | Peso (kg) | Taxa do fluido (mL/h) | Taxa entregue (mEq/kg/h) | Teto | Resultado | Regra | Assinatura |
|---|---|---|---|---|---|---|---|---|
| ELE-G-K15 | 1,9 | 10 | 62,5 | 0,500 | 0,50 | **não excede** (igual) | ELE-K-03 | PENDENTE |
| ELE-G-K16 | 1,9 | 10 | 63 | 0,504 | 0,50 | **excede**; A 62 mL/h; B 7,75 mL | ELE-K-03, K-06 | PENDENTE |
| ELE-G-K17 | 2,0 | 12 | 50 | 0,250 | 0,25 | não excede (igual) | ELE-K-03 | PENDENTE |
| ELE-G-K18 | 2,0 | 12 | 51 | 0,255 | 0,25 | **excede**; A 50 mL/h; B 5,74 mL | ELE-K-03, K-06 | PENDENTE |
| ELE-G-K19 | 2,5 | 10 | 37,5 | 0,150 | 0,15 | não excede (igual) | ELE-K-03 | PENDENTE |
| ELE-G-K20 | 3,0 | 14 | 50 | 0,100 | 0,10 | não excede (igual) | ELE-K-03 | PENDENTE |
| ELE-G-K21 | 3,5 | 20 | 50 | 0,050 | 0,05 | não excede (igual) | ELE-K-03 | PENDENTE |

Nota técnica: a comparação `taxa > teto` é estrita, sobre o valor bruto, com a ordem das operações fixada no `01` §3; K15, K17, K19, K20 e K21 dão igualdade exata no motor.

## Potássio: outros frascos e concentrações

| ID | K⁺ | Peso (kg) | Fluido (mL/h) | Frasco (mL) · KCl | Faixa (teto) | KCl (mEq · mL) | Taxa (mEq/kg/h) | Resultado | Regra | Assinatura |
|---|---|---|---|---|---|---|---|---|---|---|
| ELE-G-K22 | 2,5 | 5 | 100 | 500 · 10% (1,34 mEq/mL) | 0,15 | 20 · 14,93 | 0,800 | **excede**; A 18 mL/h; B 2,80 mL | ELE-K-02, K-03, K-06 | PENDENTE |
| ELE-G-K23 | 2,0 | 5 | 20 | 1000 · 10% (1,34 mEq/mL) | 0,25 | 60 · 44,78 | 0,240 | dentro | ELE-K-02, K-03 | PENDENTE |

## Bicarbonato (fórmula e alvo atuais; "alvo" vazio = 14 mEq/L)

| ID | HCO₃⁻ medido (mEq/L) | Peso (kg) | Alvo (mEq/L) | Déficit (mEq) | Dose 25% (mEq) | Dose 50% (mEq) | NaHCO₃ 8,4% (mL) | Resultado | Regra | Assinatura |
|---|---|---|---|---|---|---|---|---|---|---|
| ELE-G-B01 | 8 | 10 | vazio (14) | 18 | 4,5 | 9 | 18 | ok | ELE-HC-01, HC-02, HC-03 | PENDENTE |
| ELE-G-B02 | 13,9 | 10 | vazio (14) | 0,3 | 0,1 | 0,1 | 0,3 | ok (mostra o efeito do arredondamento a 1 casa) | ELE-HC-01, HC-02, HC-03 | PENDENTE |
| ELE-G-B03 | 8 | 4 | 20 | 14,4 | 3,6 | 7,2 | 14,4 | ok | ELE-HC-01, HC-03 | PENDENTE |
| ELE-G-B04 | 6,5 | 3,3 | vazio (14) | 7,4 | 1,9 | 3,7 | 7,4 | ok (déficit bruto 7,425) | ELE-HC-01, HC-02, HC-03 | PENDENTE |
| ELE-G-B05 | 14 | 10 | vazio (14) | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_SEM_DEFICIT` (alvo = medido) | ELE-HC-04 | PENDENTE |
| ELE-G-B06 | 15 | 10 | vazio (14) | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_SEM_DEFICIT` (medido > alvo) | ELE-HC-04 | PENDENTE |
| ELE-G-B07 | 12 | 10 | 12 | n/a | n/a | n/a | n/a | `blocked` `ELE_HC_SEM_DEFICIT` (alvo digitado = medido) | ELE-HC-04 | PENDENTE |

## Cálcio (fatores atuais: gluconato 10% = 9,3 mg Ca/mL; cloreto 10% = 27,2 mg Ca/mL)

| ID | Produto | Peso (kg) | Dose (mL/kg) | Volume (mL) | Ca elementar (mg) | Tempo de infusão (texto atual) | Resultado | Regra | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-C01 | gluconato 10% | 10 | 1,0 | 10 | 93 | "10–20 min (hipocalcemia) / 5–15 min (hipercalemia)" | ok | ELE-CA-01, CA-02 | PENDENTE |
| ELE-G-C02 | cloreto 10% | 10 | 0,1 | 1 | 27 (27,2 bruto) | "10–20 min (apenas IV central)" | ok | ELE-CA-01, CA-02 | PENDENTE |
| ELE-G-C03 | gluconato 10% | 4,2 | 0,5 | 2,1 | 20 (19,53 bruto) | idem C01 | ok | ELE-CA-01, CA-02 | PENDENTE |
| ELE-G-C04 | cloreto 10% | 10 | 0,2 | 2 | 54 (54,4 bruto) | idem C02 | ok | ELE-CA-01, CA-02 | PENDENTE |
| ELE-G-C05 | gluconato 10% | 10 | 1,5 | 15 | 140 (139,5 bruto; arredonda para cima) | idem C01 | ok | ELE-CA-01, CA-02 | PENDENTE |
| ELE-G-C06 | produto ausente ou não reconhecido | 10 | 1,0 | n/a | n/a | n/a | `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` (hoje usaria o fator do cloreto) | ELE-CA-03 | PENDENTE |
| ELE-G-C07 | cloreto 10% | 3 | 3,0 | 9 | 245 (244,8 bruto) | idem C02 | ok com o padrão (limite 0,1–3 para os dois produtos, como hoje); **muda se o dono limitar por produto** (pergunta 3) | ELE-CA-01, CA-02 | PENDENTE |

## Fósforo IV (resposta A do dono; motor na Onda F)

Fósforo sérico em mg/dL; peso 10 kg salvo indicação; taxa 0,02 mmol/kg/h × peso; duração 6 h; total = 0,02 × 6 × peso = 0,12 mmol/kg; exibição com 2 casas como o motor atual (`:123`, proposta a assinar). Em todo resultado `ok`, os 4 avisos fixos (ELE-P-05).

| ID | P sérico (mg/dL) | Peso (kg) | Taxa (mmol/kg/h) | Taxa absoluta (mmol/h): bruto · exibido | Duração (h) | Total (mmol): bruto · exibido | Resultado | Regra | Assinatura |
|---|---|---|---|---|---|---|---|---|---|
| ELE-G-P01 | 1,4 | 10 | 0,02 | 0,2 · 0,2 | 6 | 1,2 · 1,2 | ok (logo abaixo do corte) | ELE-P-01, P-02, P-05 | PENDENTE |
| ELE-G-P02 | **1,5** | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV` (corte é "< 1,5": 1,5 não calcula); mensagem: considerar via oral; sem via oral, decisão clínica individual | ELE-P-01, P-03 | PENDENTE |
| ELE-G-P03 | 2,9 | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_P_SEM_CALCULO_IV` (dentro da faixa 1,5–3,0) | ELE-P-01, P-03 | PENDENTE |
| ELE-G-P04 | **3,0** | 10 | n/a | n/a | n/a | n/a | sem cálculo; **padrão** `blocked` `ELE_P_SEM_REGRA` com mensagem neutra sem texto clínico; **o texto depende da pergunta 4** | ELE-P-01, P-04 | PENDENTE |
| ELE-G-P05 | 1,0 | 4,2 | 0,02 | 0,084 · 0,08 | 6 | 0,504 · 0,5 | ok (total em 6 h com peso fracionado; mostra o arredondamento) | ELE-P-01, P-02, P-05 | PENDENTE |
| ELE-G-P06 | 0,8 | 25 | 0,02 | 0,5 · 0,5 | 6 | 3 · 3 | ok (total em 6 h = 0,12 × 25) | ELE-P-01, P-02, P-05 | PENDENTE |
| ELE-G-P07 | ausente | 10 | n/a | n/a | n/a | n/a | `blocked` `ELE_ENTRADA_INVALIDA` (fósforo sérico é obrigatório) | ELE-P-01, GER-01 | PENDENTE |

Propriedade (sem linha própria): **nenhuma entrada** produz taxa diferente de 0,02 mmol/kg/h nem o valor 0,045.

Nota de ponto flutuante (não muda nenhum número exibido): o total bruto de P01 é `1,2000000000000002` no cálculo `0,02 × 10 × 6`; exibido 1,2.

## Entradas inválidas (D-T1a: contrato do plano §4 `:77`; D-T1b pendente do dono, desligado)

| ID | Entrada | Hoje | Com esta story | Regra | Assinatura |
|---|---|---|---|---|---|
| ELE-G-I01 | peso, K⁺, taxa do fluido, frasco, concentração, HCO₃⁻, dose ou fósforo **ausentes, zero ou malformados** (por exemplo "1,2,3") | nada acontece, sem mensagem; zero já era tratado como ausente | `blocked` `ELE_ENTRADA_INVALIDA` com o campo em `missingOrInvalidFields` (só troca "nada" por mensagem) | ELE-GER-01 | PENDENTE |
| ELE-G-I02 | **valor negativo** ou não finito no motor (peso, K⁺, HCO₃⁻, dose, taxa) | dose, volume ou taxa negativos; pela tela, o `min` do navegador já impede | `blocked` `ELE_ENTRADA_INVALIDA` | ELE-GER-01 | PENDENTE |
| ELE-G-I03 | produto de cálcio diferente de `gluconato` e `cloreto` (só alcançável fora da tela) | usa o fator do cloreto | `blocked` `ELE_CA_PRODUTO_DESCONHECIDO` | ELE-CA-03 | PENDENTE |
| ELE-G-I04 | fora dos limites que **o navegador já impõe hoje** (K⁺ 0,5–8, peso 0,5–200, fluido 1–500, HCO₃⁻ 1–40, alvo 8–24, dose 0,1–3), por exemplo peso 201 | o navegador recusa o envio | **igual**: o leitor do formulário recusa com erro no campo. Mudar valores ou repetir no motor = D-T1b (pergunta 6) | ELE-GER-01 | PENDENTE |
