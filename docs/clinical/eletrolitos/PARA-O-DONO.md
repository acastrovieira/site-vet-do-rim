# Reposição Eletrolítica: o que conferir e assinar

Documento curto para o médico veterinário responsável. É só uma **vista** dos artefatos desta pasta; nada aqui é novo. Se houver diferença, valem os artefatos: [01 especificação](01-especificacao-clinica.md), [02 fontes](02-registro-de-fontes.md), [04 casos de referência](04-golden-cases.md), [06 conferência](06-matriz-rastreabilidade.md), [08 termo](08-termo-de-homologacao.md), [09 suspensão](09-plano-monitoramento-rollback.md). Refeito em 2026-12-03 com as suas respostas finais (`respostas-do-dono-2026-12-03-rodada-final.md`), versão do motor `eletrolitos-1.1.0`.

**Situação hoje:** a calculadora continua **fora do ar** (página "em revisão clínica"). A tela nova está pronta e testada, mas nenhuma página a monta. Nada vai ao ar sem a sua assinatura. Magnésio, o fósforo de 0,045 mmol/kg/h, Fluidoterapia e Dieta renal continuam fora.

**O que mudou com as suas respostas:** potássio acima do teto bloqueia sem números; aviso de 60 mEq/L sempre que o K total na bolsa passar de 60; seletores começam vazios; bicarbonato pelo base excess com sinal, com o total identificado como total; cálcio ionizado em mmol/L, dose abaixo ou acima da faixa bloqueia, volume com 2 casas truncado; aviso de responsabilidade fixo na tela. Ficaram para depois, sem bloquear a reativação (`HOMOL-001.2`): lista de fluidos-base, mL de NaHCO₃, mg de cálcio elementar, mL de fosfato, tetos dos campos novos e textos antigos.

**Importante:** nenhum agente teve acesso aos livros nem ao artigo. Os números abaixo vêm só das suas decisões e são o que a tela mostra hoje, conferido por teste com igualdade exata.

## 1. Casos de referência

São 88 casos: potássio 34, bicarbonato 10, cálcio 29, fósforo 8, entradas inválidas 7. A tabela completa, com os valores brutos, está no [04](04-golden-cases.md). Abaixo, os que mostram cada regra. Todo resultado e todo bloqueio trazem o aviso de responsabilidade (seção 2).

### Potássio

Salvo indicação: 10 kg, fluido a 50 mL/h, frasco de 250 mL, KCl 19,1% (2,56 mEq/mL), K⁺ do fluido-base 0. A tela mostra 4 linhas: faixa de K⁺ (tabela 5-2), KCl a pôr no frasco (mEq e mL), K total (fluido-base + KCl) e dose (mEq/h e mEq/kg/h), mais a nota "teto de 0,5 mEq/kg/h sobre o K total". Em todo resultado: conferir diurese e função renal; fosfato de potássio e outras infusões não estão somados. Com K total acima de 60 mEq/L, também: "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico."

| Caso | Entrada | A tela mostra |
|---|---|---|
| K01 | K⁺ 1,9 | faixa < 2,0; 20,0 mEq (7,81 mL); K total 80,00 mEq/L; 4,000 mEq/h · 0,400 mEq/kg/h; **com o aviso de 60** |
| K02 a K05 | K⁺ 2,3 / 2,8 / 3,2 / 4,0 | K total 60,00 / 40,00 / 28,00 / 20,00 mEq/L; 0,300 / 0,200 / 0,140 / 0,100 mEq/kg/h |
| K06 | K⁺ **exatamente 2,0** | faixa **"2,1–2,5"** (fronteira ↓, sua decisão): 15,0 mEq (5,86 mL); 0,300 mEq/kg/h. **Confira se o rótulo da faixa está claro para o clínico** |
| K12, K13 | K⁺ 5,0 e 8,0 | "K⁺ sérico igual ou acima de 5,0 mEq/L: a calculadora não calcula suplementação de potássio para este valor." |
| K14 | K⁺ 3,0 a 180 mL/h | "O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose." (sem nenhum número; a conta daria 0,504) |
| K15 | K⁺ 4,0 a 250 mL/h | 5,000 mEq/h · **0,500** mEq/kg/h: igual ao teto não passa, mostra a dose |
| K20 | K⁺ 3,5 a 210 mL/h, fluido-base 4 | bloqueio do teto (só o KCl daria 0,42; com o fluido-base dá 0,504) |
| K23 | K⁺ do fluido-base em branco | "Entrada ausente ou inválida. Confira os campos indicados." (0 é aceito) |
| K30 | K⁺ 2,3, fluido-base 4 | K total 64,00 mEq/L; 0,320 mEq/kg/h; **com o aviso de 60** (mudou com a sua resposta 10) |
| K31 | K⁺ 2,8, fluido-base 20 | K total 60,00 mEq/L: **sem** aviso (60 exato não passa de 60) |
| K32 | K⁺ 2,8, fluido-base 20,02 | K total 60,02 mEq/L: **com** aviso |
| K34 | K⁺ 4,0, fluido-base 45 | K total 65,00 mEq/L; 0,325 mEq/kg/h; **com** aviso (vale em qualquer faixa) |

### Bicarbonato

Digita-se o base excess como sai na gasometria, com sinal ("−10" ou "-10"). Déficit = valor sem o sinal; NaHCO₃ (mEq) = 0,3 × peso × déficit. A tela mostra "NaHCO₃: de X a Y mEq" (25% a 50%) e, separado, "Total calculado pela fórmula (100%), não é dose: Z mEq". Avisos: um quarto a metade, administrar lentamente; repetir a gasometria em 30 minutos. **Sem mL.**

| Caso | Entrada | A tela mostra |
|---|---|---|
| B01 | BE −10, 10 kg | de 7,5 a 15 mEq; total 30 mEq |
| B02 | BE −7, 4,2 kg | de 2,2 a 4,4 mEq; total 8,8 mEq |
| B04 | BE −0,1, 10 kg | de 0,1 a 0,2 mEq; total 0,3 mEq (efeito do arredondamento a 1 casa) |
| B10 | BE −12,5, 7,3 kg | de 6,8 a 13,7 mEq; total 27,4 mEq |
| B06, B07, B09 | BE 0, +10 e "−0" | "Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor." |
| B08 | BE em branco | "Entrada ausente ou inválida. Confira os campos indicados." |

### Cálcio

Dose IV inicial. Espécie e apresentação começam sem escolha. A tela mostra: espécie e apresentação; cálcio ionizado como digitado, em mmol/L, sem julgamento; volume = dose × peso com **2 casas, truncado** (nunca para cima). Avisos: interpretar o ionizado com os sinais clínicos; cálcio total baixo isolado → avaliar o ionizado; monitorização eletrocardiográfica; limites só da administração inicial. Fora da faixa bloqueia nos dois sentidos: "Dose fora da faixa de administração inicial para esta espécie e apresentação: a calculadora não calcula o volume."

| Caso | Entrada | A tela mostra |
|---|---|---|
| C01, C02 | cão, gluconato 10%, 10 kg, 0,5 e 1,5 mL/kg | 5,00 mL e 15,00 mL |
| C03, C04 | cão, gluconato 10%, 1,6 e 0,4 mL/kg | bloqueio (fora de 0,5–1,5) |
| C05, C06 | gato, gluconato 10%, 4 kg, 1,0 e 1,5 mL/kg | 4,00 mL e 6,00 mL |
| C09, C10 | cão, cloreto 10%, 10 kg, 0,05 e 0,10 mL/kg | 0,50 mL e 1,00 mL |
| C13 | gato, cloreto 10% | "Cloreto de cálcio 10% no gato: pendente, a calculadora não calcula." |
| C14 | cão, cloreto 10%, 2,5 kg, 0,10 mL/kg | 0,25 mL (com 1 casa seria 0,3 mL, acima do limite) |
| C18 | cão, cloreto 10%, 4 kg, 0,064 mL/kg | **0,25 mL** (conta 0,256; o seu exemplo) |
| C19, C20, C21 | 0,245 / 2,475 / 4,095 mL pela conta | 0,24 / 2,47 / 4,09 mL (arredondar daria 0,25 / 2,48 / 4,10) |
| C22 | cão, cloreto 10%, 0,5 kg, 0,05 mL/kg | 0,02 mL (conta 0,025; o menor volume possível, nunca 0,00) |
| C23 | cão, cloreto 10%, 0,7 kg, 0,10 mL/kg | 0,07 mL (uma conta ingênua no computador daria 0,06; a calculadora faz a conta exata) |
| C28 | ionizado 0,95 | "Cálcio ionizado: 0,95 mmol/L"; 10,00 mL |
| C15, C16, C29 | sem ionizado; sem espécie; sem apresentação | "Entrada ausente ou inválida. Confira os campos indicados." |

### Fósforo IV

| Caso | Entrada | A tela mostra |
|---|---|---|
| P01 | 1,4 mg/dL, 10 kg | taxa por kg 0,02 mmol/kg/h; taxa absoluta 0,2 mmol/h; duração 6 h; total 1,2 mmol; com os 4 avisos da sua resposta A |
| P05, P06 | 1,0 mg/dL, 4,2 kg; 0,8 mg/dL, 25 kg | 0,08 mmol/h, total 0,5 mmol; 0,5 mmol/h, total 3 mmol |
| P02, P03 | 1,5 e 2,9 mg/dL | "Fósforo sérico de 1,5 a 3,0 mg/dL: sem cálculo intravenoso automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual." |
| P04, P08 | 3,0 e 3,5 mg/dL | só a sua frase: "Sem cálculo de reposição intravenosa para este valor." |
| P07 | fósforo em branco | "Entrada ausente ou inválida. Confira os campos indicados." |

### Entradas inválidas

Campo em branco, zero (exceto o K⁺ do fluido-base), negativo (exceto o base excess) ou digitado errado ("1,2,3", "1e", "--5") é recusado com o campo indicado. "4,5" e "4.5" valem o mesmo. Continuam os limites antigos: K⁺ 0,5–8 mEq/L, peso 0,5–200 kg, fluido 1–500 mL/h; os campos novos aceitam qualquer número válido até o senhor definir os tetos (pergunta 5). Seletor sem escolha → "Escolha uma das opções da lista".

## 2. Textos da tela para aprovar

Todos estão no [01 §6](01-especificacao-clinica.md) como `proposta — PENDENTE`; texto não aprovado não vai ao ar. O único já aprovado é a sua frase do fósforo ≥ 3,0.

> **Aviso de responsabilidade (fixo em todas as abas e dentro de todo resultado e bloqueio; não pode ser fechado):**
>
> "As doses e os cálculos desta ferramenta são uma recomendação, não uma prescrição. Exigem supervisão e podem ser ajustados pelo clínico. A responsabilidade final é do médico veterinário responsável pela prescrição e pelo uso da ferramenta."

| Texto | Onde aparece |
|---|---|
| "O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose." | bloqueio do teto do potássio |
| "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico." | aviso do potássio |
| "Total calculado pela fórmula (100%), não é dose: X mEq" | bicarbonato |
| "Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor." | bloqueio do bicarbonato |
| "Base excess (mEq/L)" e a dica "Com sinal, como sai na gasometria (ex.: −10)." | campo do bicarbonato |
| "Cálcio ionizado (mmol/L)" | campo do cálcio |
| Rótulos das faixas de K⁺: "< 2,0", "2,1–2,5", "2,6–3,0", "3,1–3,5", "3,6–5,0" (K⁺ 2,0 mostra "2,1–2,5") | resultado do potássio |
| Opções dos seletores: frascos, concentrações do KCl, "Escolha", espécies, apresentações | formulário |
| Arredondamentos: KCl em mL 2 casas, mEq 1 casa, mEq/L 2 casas, mEq/h e mEq/kg/h 3 casas; bicarbonato 1 casa; fósforo 2 casas (o volume do cálcio já é decisão sua) | resultados |
| Demais avisos e rótulos (`TXT-K-*`, `TXT-HC-*`, `TXT-CA-*`, `TXT-P-04` a `TXT-P-07`, `TXT-UI-*`) | ver 01 §6 |

## 3. Fontes: o que está conferido e o que falta

Valor no sistema × o que conferir na obra. O status é o que o senhor declarou; nenhum agente mudou status de fonte.

| Módulo | Conferido | Falta (bloqueia a reativação do módulo) |
|---|---|---|
| Potássio | DiBartola e de Morais, cap. 5, tabela 5-2, p. 107: faixas, KCl 80/60/40/28/20 mEq/L e teto de 0,5 mEq/kg/h (conferida em 2026-12-03) | fonte ou rótulo das concentrações do KCl (19,1% = 2,56 mEq/mL; 10% = 1,34 mEq/mL), que definem os mL; marcação de que a p. 107 sustenta o aviso de 60 mEq/L |
| Bicarbonato | Bryant (org.), *Anesthesia for Veterinary Technicians*, 2010: 0,3 × peso × déficit, 25% a 50%, gasometria em 30 min (declarada) | página do trecho e ISBN |
| Cálcio | BSAVA *Small Animal Formulary*, 10ª ed., p. 60: faixas por espécie e apresentação (informada) | conferência declarada e ISBN |
| Fósforo IV | Visser 't Hooft, Drobatz e Ward, *Compendium* 2005, figura 2, p. 908 (declarada) | marcação formal da conferência |
| Decisões suas, sem fonte bibliográfica | fronteira ↓; bloqueio do K⁺ 5,0; 0,02 mmol/kg/h; corte de 3,0 mg/dL; volume do cálcio truncado | registrar no termo (ressalvas aceitas na resposta 17) |

A coluna de vazão máxima do fluido da tabela 5-2 **não é usada** (sua decisão); só consta no 02 e no 06.

## 4. Perguntas em aberto

São 9. Entre parênteses, o que vale até a resposta e o que ela destrava. Só as perguntas 7, 8 e 9 seguram a reativação.

1. **Fluidos-base.** Quais fluidos oferecer na lista e quanto K⁺ (mEq/L) tem cada um, com fonte ou rótulo? (Até lá: K⁺ do fluido-base digitado, obrigatório, 0 aceito.) *Destrava:* o seletor de fluido (`HOMOL-001.2`).
2. **Fosfato em mL.** Qual produto e qual concentração do rótulo (mmol/mL de fosfato; mEq/mL de K⁺, se fosfato de potássio)? (Até lá: só mmol.) *Destrava:* o volume do fosfato (`HOMOL-001.2`).
3. **Cálcio elementar.** Fatores 9,3 mg/mL (gluconato 10%) e 27,2 mg/mL (cloreto 10%): a conferir, não usado (`HOMOL-001.2`). Estão corretos? Em que obra e página? (Até lá: mg de cálcio elementar não aparece.) *Destrava:* a exibição em mg.
4. **Bicarbonato em mL.** Fonte ou rótulo de "NaHCO₃ 8,4% = 1 mEq/mL": a conferir, não usado (`HOMOL-001.2`). (Até lá: só mEq, sem mL.) *Destrava:* 25% e 50% em mL.
5. **Tetos dos campos novos.** Mínimo e máximo para base excess, cálcio ionizado, fósforo sérico e K⁺ do fluido-base. Exemplo para calibrar: BE −100 em 10 kg dá total de 300 mEq. (Até lá: qualquer número válido, como o senhor decidiu.) *Destrava:* recusa fora da faixa (`HOMOL-001.2`).
6. **Textos antigos.** Quais mantém, com a fonte de cada: "Indicação: pH < 7,1 ou HCO₃⁻ < 12"; tempos de infusão do cálcio; "apenas IV central"; "ECG contínuo e ionograma a cada 4–6 h"? (Até lá: todos fora da tela.) *Destrava:* a volta desses textos (`HOMOL-001.2`).
7. **Fontes que faltam** (seção 3): concentrações do KCl e o trecho da p. 107 (potássio); página e ISBN do Bryant (bicarbonato); conferência e ISBN do BSAVA (cálcio); marcação do *Compendium* (fósforo); Schenck et al., cap. 6: fica como nota ou sai? (Até lá: módulo sem fonte completa não vai ao ar; Schenck como nota.) *Destrava:* a reativação de cada módulo.
8. **Canal de incidente e plantão.** Por onde avisar um problema e quem responde (o contato fica fora do repositório)? A suspensão por novo deploy já está decidida. (Até lá: nada vai ao ar.) *Destrava:* o 09, o runbook e a reativação.
9. **Aprovações e assinaturas.** Aprovar ou reescrever os textos da seção 2 (em especial o aviso de responsabilidade); assinar os 88 casos da versão `eletrolitos-1.1.0` dos módulos a liberar; assinar o termo, com a justificativa das 7 ressalvas e a verificação do potássio e dos limites no código. (Até lá: nada vai ao ar.) *Destrava:* a reativação.

## 5. O que assinar e onde

| O quê | Onde | Como |
|---|---|---|
| Textos e arredondamentos | [01-especificacao-clinica.md](01-especificacao-clinica.md), §4 e §6 | trocar `proposta — PENDENTE` por `aprovado (texto do dono, AAAA-MM-DD)` ou reescrever |
| Casos de referência | [04-golden-cases.md](04-golden-cases.md) e `web/tests/unit/support/homologacao/eletrolitos.golden.ts` | trocar `PENDENTE` por `nome / CRMV / AAAA-MM-DD` e pôr `assinado: true` no caso |
| Conferência das fontes | [02-registro-de-fontes.md](02-registro-de-fontes.md) | preencher os `[PREENCHER — DONO]` e marcar `CONFERIDA em AAAA-MM-DD (marcação do dono: Nome / CRMV)` |
| Valor no sistema × obra | [06-matriz-rastreabilidade.md](06-matriz-rastreabilidade.md), seção 2 | preencher a última coluna (`DONO (AAAA-MM-DD): …`), inclusive as linhas HC4 e CA5 se responder as perguntas 3 e 4 |
| Termo | [08-termo-de-homologacao.md](08-termo-de-homologacao.md) | justificar as 7 ressalvas (já aceitas), trocar as duas linhas `PENDENTE` por data e assinar |
| Canal de incidente e plantão | [09-plano-monitoramento-rollback.md](09-plano-monitoramento-rollback.md) | só a referência; o contato fica fora do repositório |
