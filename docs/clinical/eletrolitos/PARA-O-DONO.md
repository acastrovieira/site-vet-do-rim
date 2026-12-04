# Reposição Eletrolítica: o que conferir e assinar

> **Versão nova para o senhor confirmar: `eletrolitos-1.2.2` (substitui a 1.2.1, que não vai ao ar).**
>
> Em 2026-12-04 o senhor escreveu "Aprovado o texto por mim e assinado os casos" sobre a versão 1.2.1. Na mesma mensagem decidiu: "Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela". Isso mudou a tela, e o termo diz que a assinatura vale só para a versão revisada. O que muda da 1.2.1 para a 1.2.2:
>
> 1. **K⁺ do fluido-base sem faixa de conferência.** Valores acima de 5 mEq/L calculam sem pedido, e a aba de potássio não tem mais a caixa "Conferi o valor e a unidade". Continuam a lista de soluções com o K⁺ de cada uma, a digitação livre, o 0 aceito e o valor negativo recusado.
> 2. **Sai da tela o texto** "Fora da faixa documentada (0 a 5 mEq/L, nas soluções-base da lista): confira o rótulo e se a bolsa já foi suplementada…".
> 3. **Caso F08 (5,1 mEq/L):** antes pedia conferência; agora calcula sem pedido, com o mesmo resultado marcando ou não. **Caso F07 (5 mEq/L):** mesmo resultado, só muda a regra de origem.
> 4. **Só registro, nada muda na tela:** o aviso de 60 mEq/L fica como decisão clínica sua, com o texto atual ("1 a"); o Bryant fica referenciado por capítulo e seção; o e-mail de suporte que o senhor informou está anotado no 08 e no 09.
>
> **Não muda:** os 88 casos, os outros 68 casos novos, os demais textos e os arredondamentos.
>
> **O que preciso do senhor:** responder **"confirmo a 1.2.2"** (pergunta 4). Sem isso, a sua aprovação vale só para a 1.2.1, que não vai ao ar.

Documento curto para o médico veterinário responsável. É só uma **vista** dos artefatos desta pasta; nada aqui é novo. Se houver diferença, valem os artefatos: [01 especificação](01-especificacao-clinica.md), [02 fontes](02-registro-de-fontes.md), [04 casos de referência](04-golden-cases.md), [06 conferência](06-matriz-rastreabilidade.md), [08 termo](08-termo-de-homologacao.md), [09 suspensão](09-plano-monitoramento-rollback.md). Refeito em 2026-12-03 com as suas respostas finais (`respostas-do-dono-2026-12-03-rodada-final.md`) e atualizado em 2026-12-04 com o seu material de complementos e as suas respostas seguintes (`HOMOL-001.2`), versão do motor `eletrolitos-1.2.2` (a 1.1.0 e a 1.2.0 nunca foram assinadas; a 1.2.1 corrigiu a diluição com o diluente no comando, achado DIL-ELE-01 do QA, e aplicou a sua resposta "1 sim": diluente 0 = sem diluição; a 1.2.2 só tira a faixa do K⁺ do fluido-base, como o senhor decidiu, ver o quadro acima).

**Situação hoje:** a calculadora continua **fora do ar** (página "em revisão clínica"). A tela nova está pronta e testada, mas nenhuma página a monta. Nada vai ao ar sem a sua assinatura. Magnésio, o fósforo de 0,045 mmol/kg/h, Fluidoterapia e Dieta renal continuam fora.

**O que mudou com as suas respostas:** potássio acima do teto bloqueia sem números; aviso de 60 mEq/L sempre que o K total na bolsa passar de 60 (sem fonte bibliográfica; decisão clínica sua, com o texto atual, resposta "1 a" de 2026-12-04); seletores começam vazios; bicarbonato pelo base excess com sinal, com o total identificado como total; cálcio ionizado em mmol/L, dose abaixo ou acima da faixa bloqueia, volume com 2 casas truncado; aviso de responsabilidade fixo na tela.

**O que entrou com o seu material e as respostas de 2026-12-03 e 2026-12-04 (`HOMOL-001.2`):** lista de soluções-base (cinco da Fresenius Kabi Brasil) que só preenche o K⁺ do fluido-base, que continua digitável; pergunta "O paciente recebe fosfato de potássio?" na aba de potássio, com o K⁺ do fosfato VMG somado no teto; fosfato VMG em mL e mL/h, com o K⁺ fornecido; bicarbonato sempre 8,4%, em mL, com a faixa e o total em linhas separadas; mg de cálcio elementar só do gluconato 10%; o texto de tempo de infusão do BSAVA no lugar do aviso antigo de ECG; diluição opcional do fosfato e de cada dose do bicarbonato (25% e 50%) em dois campos ligados, volume final total e volume de diluente (diluente 0, ou os dois em branco, = sem diluição, como o senhor respondeu em 2026-12-04); faixas de digitação que pedem "Conferi o valor e a unidade" (BE, cálcio ionizado e fósforo; desde a 1.2.2, não o K⁺ do fluido-base); BE com uma casa; fósforo com sinal recusado; texto novo do fósforo de 1,5 a menos de 3,0. Ficam de fora até a referência completa: o cálcio elementar do cloreto e o Plasma-Lyte 148 (pergunta 1).

**Importante:** nenhum agente teve acesso aos livros nem ao artigo. Os números abaixo vêm só das suas decisões e são o que a tela mostra hoje, conferido por teste com igualdade exata.

## 1. Casos de referência

São 88 casos: potássio 34, bicarbonato 10, cálcio 29, fósforo 8, entradas inválidas 7. A tabela completa, com os valores brutos, está no [04](04-golden-cases.md). Nenhum valor desses 88 mudou com a `HOMOL-001.2`; mudaram só a versão e o que a tela acrescenta (mL, mg, texto de infusão). Há ainda **70 casos novos para assinar** (seção "Casos novos" abaixo). Abaixo, os que mostram cada regra. Todo resultado e todo bloqueio trazem o aviso de responsabilidade (seção 2).

### Potássio

Salvo indicação: 10 kg, fluido a 50 mL/h, frasco de 250 mL, KCl 19,1% (2,56 mEq/mL), K⁺ do fluido-base 0. A tela mostra 4 linhas: faixa de K⁺ (tabela 5-2), KCl a pôr no frasco (mEq e mL), K total (fluido-base + KCl) e dose (mEq/h e mEq/kg/h), mais a nota "teto de 0,5 mEq/kg/h sobre o K total". Em todo resultado: conferir diurese e função renal; "Outras infusões simultâneas não estão somadas ao K total." (o fosfato de potássio saiu desta frase: agora entra no teto pela pergunta da aba). Nestes casos a resposta à pergunta do fosfato é "Não". Com K total acima de 60 mEq/L, também: "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico."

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

Digita-se o base excess como sai na gasometria, com sinal ("−10" ou "-10"). Déficit = valor sem o sinal; NaHCO₃ (mEq) = 0,3 × peso × déficit. A tela mostra "NaHCO₃: de X a Y mEq" (25% a 50%) e, separado, "Total calculado pela fórmula (100%), não é dose: Z mEq". Avisos: um quarto a metade, administrar lentamente; repetir a gasometria em 30 minutos. Desde a 1.2.0 a tela mostra também "Volume a aspirar da solução a 8,4%: de X a Y mL (faixa de 25% a 50%)" e, em outra linha, o total em mL, que não é dose (mL com 2 casas truncadas; os mEq seguem com 1 casa).

| Caso | Entrada | A tela mostra |
|---|---|---|
| B01 | BE −10, 10 kg | de 7,5 a 15 mEq; total 30 mEq; de 7,50 a 15,00 mL; total 30,00 mL |
| B02 | BE −7, 4,2 kg | de 2,2 a 4,4 mEq; total 8,8 mEq; de 2,20 a 4,41 mL; total 8,82 mL |
| B04 | BE −0,1, 10 kg | de 0,1 a 0,2 mEq; total 0,3 mEq (efeito do arredondamento a 1 casa); de 0,07 a 0,15 mL; total 0,30 mL (pergunta 6) |
| B10 | BE −12,5, 7,3 kg | de 6,8 a 13,7 mEq; total 27,4 mEq |
| B06, B07, B09 | BE 0, +10 e "−0" | "Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor." |
| B08 | BE em branco | "Entrada ausente ou inválida. Confira os campos indicados." |

### Cálcio

Dose IV inicial. Espécie e apresentação começam sem escolha. A tela mostra: espécie e apresentação; cálcio ionizado como digitado, em mmol/L, sem julgamento; volume = dose × peso com **2 casas, truncado** (nunca para cima). Avisos: interpretar o ionizado com os sinais clínicos; cálcio total baixo isolado → avaliar o ionizado; limites só da administração inicial; e o seu texto do BSAVA: "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente." (o aviso antigo de ECG saiu, decisão de 2026-12-04). Com gluconato 10%, também o mg de cálcio elementar (volume exato × 9,3 mg/mL, 2 casas truncadas). Fora da faixa bloqueia nos dois sentidos: "Dose fora da faixa de administração inicial para esta espécie e apresentação: a calculadora não calcula o volume."

| Caso | Entrada | A tela mostra |
|---|---|---|
| C01, C02 | cão, gluconato 10%, 10 kg, 0,5 e 1,5 mL/kg | 5,00 mL (46,50 mg de Ca elementar) e 15,00 mL (139,50 mg) |
| C03, C04 | cão, gluconato 10%, 1,6 e 0,4 mL/kg | bloqueio (fora de 0,5–1,5) |
| C05, C06 | gato, gluconato 10%, 4 kg, 1,0 e 1,5 mL/kg | 4,00 mL (37,20 mg) e 6,00 mL (55,80 mg) |
| C09, C10 | cão, cloreto 10%, 10 kg, 0,05 e 0,10 mL/kg | 0,50 mL e 1,00 mL (sem mg: pergunta 1) |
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
| P02, P03 | 1,5 e 2,9 mg/dL | texto novo (resposta 9): "Fósforo sérico de 1,5 a menos de 3,0 mg/dL: sem cálculo intravenoso automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual." |
| P04, P08 | 3,0 e 3,5 mg/dL | só a sua frase: "Sem cálculo de reposição intravenosa para este valor." |
| P07 | fósforo em branco | "Entrada ausente ou inválida. Confira os campos indicados." |

### Casos novos da `HOMOL-001.2` (70, para assinar)

Todos com `assinado: false` na fixture e `PENDENTE` no [04](04-golden-cases.md) (seção "Candidatos da `HOMOL-001.2`"), onde está a origem de cada um ("M" = do seu material ou das suas respostas; "S" = entrada escolhida por agente para exercitar os seus números). F06 e CE02 só provam a **ausência** do Plasma-Lyte e do mg do cloreto até a pergunta 1.

**Solução-base** (9): F01: Cloreto de sódio 0,9% (Fresenius Kabi Brasil) → campo 0, igual a digitar 0; F02: Glicose 5% em água (Fresenius Kabi Brasil) → campo 0, igual a digitar 0; F03: Glicofisiológica (Fresenius Kabi Brasil) → campo 0, igual a digitar 0; F04: Ringer simples (Fresenius Kabi Brasil) → campo 4,0, igual a digitar 4; F05: Ringer com lactato (Fresenius Kabi Brasil) → campo 4,0, igual a digitar 4; F06: Plasma-Lyte 148 (Baxter) → sem entrada na lista; F07: K⁺ do fluido-base digitado 5 → calcula sem confirmação (**1.2.2:** mesmo resultado; regra ELE-K-06, não mais a da faixa); F08: K⁺ do fluido-base digitado 5,1, sem marcar e marcando → calcula sem confirmação, calcula sem confirmação, marcado e desmarcado dão o mesmo resultado, sem pedido de conferência e sem "suplementada" (**1.2.2:** antes pedia conferência e só calculava com a marcação); F09: K⁺ do fluido-base −0,1 → recusado no campo, `ELE_ENTRADA_INVALIDA`.

**Fosfato em mL e K⁺** (6): PM01: conversão de 2,2 mmol, VMG → 2,00 mL, 4,000 mEq; PM02: P01 (P 1,4; 10 kg) sem produto → 0,2 mmol/h, 1,2 mmol, sem mL, sem K⁺; PM03: P01 com VMG (total 1,2 mmol; 0,2 mmol/h) → 1,09 mL, 0,18 mL/h, 2,181 mEq, 0,363 mEq/h; PM04: P05 (P 1,0; 4,2 kg; total 0,504 mmol; 0,084 mmol/h) com VMG → 0,45 mL, 0,07 mL/h, 0,916 mEq, 0,152 mEq/h; PM05: P06 (P 0,8; 25 kg; total 3 mmol; 0,5 mmol/h) com VMG → 2,72 mL, 0,45 mL/h, 5,454 mEq, 0,909 mEq/h; PM06: propriedade: as duas constantes do VMG → 1,1 mmol de fosfato/mL, 2 mEq de K⁺/mL, "2 mEq/mL" nunca usado como mmol/mL.

**Diluição do fosfato** (9): DL01: volume do produto 5 mL (5,5 mmol), volume final 20 mL, 6 h → 0,275 mmol/mL, 3,33 mL/h; DL02: PM04 com volume final 20 mL → 0,45 mL, 0,025 mmol/mL, 3,33 mL/h; DL03: PM04 com volume final 0,4 mL (menor que 0,4581… mL) → `ELE_ENTRADA_INVALIDA`, volumeFinalMl, sem número; DL04: PM04 com volume final 0,46 mL → 1,095 mmol/mL, 0,07 mL/h; DL05: PM04 com volume final vazio → igual ao PM04, sem diluição; DL06: P01 com VMG (volume exato 1,0909… mL), diluente 0 → igual ao PM03, sem diluição (antes a tela recusava); DL07: P01 com VMG, diluente 10 mL → 0,108 mmol/mL, 1,84 mL/h (volume final exato 11,0909… mL); DL08: PM04 com diluente 10 mL → 0,048 mmol/mL, 1,74 mL/h; DL09: P 1,0, 11 kg, VMG (1,2 mL), volume final 1,2 mL (igual ao volume do produto) → 1,100 mmol/mL, 0,20 mL/h.

**K⁺ do fosfato no teto do potássio** (7): KF01: K02 (K⁺ 2,3) + "Não" → igual ao K02, 0,300 mEq/kg/h, Outras infusões simultâneas não estão somadas ao K total.; KF02: K02 + VMG 0,2 mmol/h → 0,363 mEq/h, 0,336 mEq/kg/h; KF03: K01 (K⁺ 1,9; bolsa 0,4 mEq/kg/h) + VMG 0,55 mmol/h → 1,000 mEq/h, 0,500 mEq/kg/h; KF04: K01 + VMG 0,56 mmol/h (total 0,5018… mEq/kg/h) → `ELE_K_ACIMA_TETO`, sem número; KF05: K02 + "Sim, outro produto ou concentração não identificada" → 0,300 mEq/kg/h, Total de K⁺ incompleto até identificar a concentração do fosfato., sem K⁺ do fosfato; KF06: K02 sem resposta → `ELE_ENTRADA_INVALIDA`, fosfatoK; KF07: K02 + VMG sem taxa e com taxa 0 → `ELE_ENTRADA_INVALIDA`, fosfatoTaxaMmolH.

**Cálcio elementar** (5): CE01: gluconato 10%, cão, 2 kg × 1,0 mL/kg = 2 mL → 2,00 mL, 18,60 mg de Ca elementar; CE02: cloreto 10%, cão, 20 kg × 0,10 mL/kg = 2 mL → 2,00 mL, sem mg; CE03: cloreto 10%, gato, 4 kg × 0,05 mL/kg → `ELE_CA_PRODUTO_PENDENTE`, sem mg; CE04: gluconato 10%, cão, 2,3 kg × 1,15 mL/kg = 2,645 mL → 2,64 mL, 24,59 mg de Ca elementar; CE05: C01 (gluconato, cão, 10 kg, 0,5 mL/kg = 5 mL) → 5,00 mL, 46,50 mg de Ca elementar.

**Bicarbonato em mL** (4): BM01: conversão de 5 mEq → 5,00 mL, Volume a aspirar da solução a 8,4%; BM02: B01 (BE −10; 10 kg) → de 7,50 a 15,00 mL (faixa de 25% a 50%), 30,00 mL, Total da fórmula (100%) em volume, não é dose; BM03: B04 (BE −0,1; 10 kg) → de 0,07 a 0,15 mL (faixa de 25% a 50%), 0,30 mL, de 0,1 a 0,2 mEq; BM04: B07 (BE +10) e B06 (BE 0) → `ELE_HC_BE_NAO_NEGATIVO`, sem mL.

**Faixas de digitação, BE e fósforo** (13): FX01: BE −30 → calcula sem confirmação; FX02: BE +30 → calcula sem confirmação, `ELE_HC_BE_NAO_NEGATIVO`; FX03: BE −31 (10 kg), sem marcar e marcando → pede confirmação, confira o método e a unidade, calcula com confirmação, 93 mEq; FX04: BE −0,1 (caso B04) → calcula sem confirmação; FX05: BE −0,05 → recusado: uma casa; FX06: BE −0,0000001 (UX-ELE-03) → recusado: uma casa; FX07: iCa 0,25 e 2,50 → calcula sem confirmação; FX08: iCa 0,24 e 2,51 → pede confirmação, O aparelho também pode fornecer mg/dL, com valores numéricos diferentes.; FX09: P 0,2 e 16,1 → calcula sem confirmação; FX10: P 16,2 → pede confirmação; FX11: P ">16,1" → recusado: com sinal, 16,1 nunca usado; FX12: P "<0,2" → recusado: com sinal; FX13: BE −31 marcado, depois mudado para −32 → marcação desfeita, pede confirmação.

**Tempo de infusão do cálcio** (6): TX01: cão, gluconato 10%, 10 kg × 1,0 mL/kg → texto de infusão do BSAVA, sem TXT-CA-07; TX02: gato, gluconato 10%, 4 kg × 1,0 mL/kg → texto de infusão do BSAVA, sem TXT-CA-07; TX03: cão, cloreto 10%, 10 kg × 0,10 mL/kg → texto de infusão do BSAVA, sem TXT-CA-07; TX04: gato, cloreto 10% → `ELE_CA_PRODUTO_PENDENTE`, sem texto de infusão; TX05: cão, gluconato 10%, 10 kg × 1,6 mL/kg (fora da faixa) → `ELE_CA_DOSE_FORA_DA_FAIXA`, sem texto de infusão; TX06: propriedade: todos os golden do cálcio → sem TXT-CA-07, ELE_CA_AVISO_ECG nunca devolvido.

**Diluição das doses do bicarbonato** (11): HD01: B01 (BE −10; 10 kg), dose de 25% (7,5 mEq; 7,50 mL) com volume final 20 mL → Dose de 25% diluída: volume a administrar, 20,00 mL a 0,375 mEq/mL; HD02: B01, dose de 50% (15 mEq; 15,00 mL) com volume final 30 mL → Dose de 50% diluída: volume a administrar, 30,00 mL a 0,500 mEq/mL; HD03: B01, dose de 25% com volume final 7,5 mL (igual ao volume da dose) → 7,50 mL a 1,000 mEq/mL; HD04: B01, dose de 25% com volume final 7,4 mL (menor que 7,50 mL) → `ELE_ENTRADA_INVALIDA`, volumeFinalDose25Ml, sem número; HD05: B04 (BE −0,1; 10 kg), dose de 25% (0,075 mEq) com volume final 1 mL → 1,00 mL a 0,075 mEq/mL; HD06: B04, dose de 50% (0,15 mEq) com volume final 0,14 mL → `ELE_ENTRADA_INVALIDA`, volumeFinalDose50Ml, sem número; HD07: B01 com os dois volumes finais vazios → igual ao B01, sem linha de diluição; HD08: B05 (BE −7,5; 3,3 kg), dose de 25% (1,85625 mEq) com volume final 3 mL → 3,00 mL a 0,618 mEq/mL; HD09: B05, dose de 25% (1,85625 mL), diluente 0 → igual ao B05, sem linha de diluição (antes a tela recusava); HD10: B05, dose de 25% com diluente 0,1 mL → 1,95 mL a 0,948 mEq/mL (a concentração sai do volume exato 1,95625 mL, não do 1,95 exibido); HD11: B05, dose de 25% com volume final 1,85625 mL (igual à dose) → 1,85 mL a 1,000 mEq/mL.

### Entradas inválidas

Campo em branco, zero (exceto o K⁺ do fluido-base), negativo (exceto o base excess) ou digitado errado ("1,2,3", "1e", "--5") é recusado com o campo indicado. "4,5" e "4.5" valem o mesmo. Continuam os limites antigos: K⁺ 0,5–8 mEq/L, peso 0,5–200 kg, fluido 1–500 mL/h. Desde a 1.2.0, fora das faixas do seu material (BE −30 a +30; cálcio ionizado 0,25 a 2,50; fósforo 0,2 a 16,1; limites incluídos) a tela só calcula depois de marcar "Conferi o valor e a unidade"; o K⁺ do fluido-base não tem faixa desde a 1.2.2 (decisão sua de 2026-12-04): qualquer valor de 0 para cima é aceito; BE com mais de uma casa e fósforo com sinal (">16,1") são recusados. Seletor sem escolha → "Escolha uma das opções da lista".

## 2. Textos da tela para aprovar

Todos estão no [01 §6](01-especificacao-clinica.md) como `proposta — PENDENTE`; texto não aprovado não vai ao ar. Já aprovados: a sua frase do fósforo ≥ 3,0 e o seu texto de tempo de infusão do cálcio (BSAVA). Revogados por decisão sua: o aviso antigo "Monitorização eletrocardiográfica na administração IV." e, na 1.2.2, o pedido de conferência do K⁺ do fluido-base ("…confira o rótulo e se a bolsa já foi suplementada…").

**Sua aprovação de 2026-12-04:** o senhor escreveu "Aprovado o texto por mim e assinado os casos" sobre a versão 1.2.1 (estes textos, inclusive o aviso de responsabilidade). Está registrada. O estado no 01 §6 só passa a "aprovado" depois da sua confirmação da 1.2.2 (pergunta 4) e da sua identificação no formato da seção 5 (pergunta 7).

> **Aviso de responsabilidade (fixo em todas as abas e dentro de todo resultado e bloqueio; não pode ser fechado):**
>
> "As doses e os cálculos desta ferramenta são uma recomendação, não uma prescrição. Exigem supervisão e podem ser ajustados pelo clínico. A responsabilidade final é do médico veterinário responsável pela prescrição e pelo uso da ferramenta."

| Texto | Onde aparece |
|---|---|
| "O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose." | bloqueio do teto do potássio |
| "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico." | aviso do potássio (sem fonte bibliográfica; decisão clínica sua com este texto, resposta "1 a" de 2026-12-04) |
| "Outras infusões simultâneas não estão somadas ao K total." | aviso do potássio (texto revisto: o fosfato saiu) |
| "O paciente recebe fosfato de potássio?" com "Não"; "Sim, fosfato de potássio VMG"; "Sim, outro produto ou concentração não identificada" | aba de potássio |
| "Taxa do fosfato de potássio (mmol/h)" e "Total de K⁺ incompleto até identificar a concentração do fosfato." | aba de potássio |
| "K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)" e o seletor "Solução-base" | aba de potássio |
| "Total calculado pela fórmula (100%), não é dose: X mEq" | bicarbonato |
| "Volume a aspirar da solução a 8,4%" e "Total da fórmula (100%) em volume, não é dose" | bicarbonato |
| "Dose de 25%: volume final total após diluição (mL)", "Dose de 25%: volume de diluente adicionado (mL)" (e os de 50%); "Dose de 25% diluída: volume a administrar" | bicarbonato (diluição opcional) |
| "Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor." | bloqueio do bicarbonato |
| "Base excess (mEq/L)" e a dica "Com sinal, como sai na gasometria (ex.: −10)." | campo do bicarbonato |
| "Cálcio ionizado (mmol/L)" e "Cálcio elementar" (mg) | cálcio |
| "Produto de fosfato", "Volume total do produto", "Taxa do produto", "K⁺ fornecido pelo fosfato", "Concentração após a diluição", "Taxa após a diluição" | fósforo IV |
| "Volume final total após diluição (mL)" e "Volume de diluente adicionado (mL)" | fósforo IV (diluição opcional) |
| "Conferi o valor e a unidade" e os pedidos de conferência de cada faixa | faixas de digitação (BE, cálcio ionizado, fósforo; o K⁺ do fluido-base saiu na 1.2.2) |
| Rótulos das faixas de K⁺: "< 2,0", "2,1–2,5", "2,6–3,0", "3,1–3,5", "3,6–5,0" (K⁺ 2,0 mostra "2,1–2,5") | resultado do potássio |
| Opções dos seletores: frascos, concentrações do KCl, "Escolha", espécies, apresentações, soluções-base, produto de fosfato | formulário |
| Arredondamentos: KCl em mL 2 casas, mEq 1 casa, mEq/L 2 casas, mEq/h e mEq/kg/h 3 casas; bicarbonato 1 casa; fósforo 2 casas (o volume do cálcio já é decisão sua). Novos (sempre para baixo, como o senhor decidiu): mL e mL/h 2 casas; mg 2 casas; K⁺ e concentrações 3 casas | resultados (pergunta 5) |
| Demais avisos e rótulos (`TXT-K-*`, `TXT-HC-*`, `TXT-CA-*`, `TXT-P-04` a `TXT-P-08`, `TXT-GER-*`, `TXT-UI-*`, `TXT-OPC-*`) | ver 01 §6 |

## 3. Fontes: o que está conferido e o que falta

Valor no sistema × o que conferir na obra. O status é o que o senhor declarou; nenhum agente mudou status de fonte.

| Módulo | Conferido | Falta (bloqueia a reativação do módulo) |
|---|---|---|
| Potássio | DiBartola e de Morais, cap. 5, tabela 5-2, p. 107: faixas, KCl 80/60/40/28/20 mEq/L e teto de 0,5 mEq/kg/h (conferida em 2026-12-03). KCl 10% = 1,34 mEq/mL (Manual para Preparo e Administração de Medicamentos Intravenosos, Serviço de Farmácia do HUPE/UERJ, 1ª edição, 2023, entrada 4.48, p. 69) e 19,1% = 2,56 mEq/mL ("bula Farmarin reproduzida pelo Consulta Remédios", seção Composição), com a conferência por massa (declarados no seu material). Soluções-base: bulas da Fresenius Kabi Brasil (declaradas) | referência completa das cinco bulas; versão vigente da bula Farmarin em canal oficial (não confirmada, como o senhor registrou). O aviso de 60 mEq/L não precisa de fonte: é decisão clínica sua ("1 a", 2026-12-04) |
| Bicarbonato | Bryant (org.), *Anesthesia for Veterinary Technicians*, 2010, ISBN 978-0-8138-0586-3, cap. 30, "Anesthesia for Nontrauma Emergency Patients", Ami Gilkey, seção Shock, pp. 301–312 da edição impressa: 0,3 × peso × déficit, 25% a 50%, gasometria em 30 min (declarada; referência por capítulo e seção aceita pelo senhor em 2026-12-04, sem página exata). NaHCO₃ 8,4% = 1 mEq/mL: bula e manual de injetáveis da SES-DF (declarados) | a marca CONFERIDA, que só vem com a sua assinatura; referência completa da bula e do manual |
| Cálcio | BSAVA *Small Animal Formulary*, 10ª ed., ISBN 978-1-910443-70-5, p. 60 (p. 76 do PDF): faixas por espécie e apresentação e o texto de tempo de infusão (informada). Gluconato 10% = 9,3 mg de Ca elementar/mL: rótulo (declarado) | marcação da conferência das doses; fabricante e apresentação do rótulo do gluconato |
| Fósforo IV | Visser 't Hooft, Drobatz e Ward, *Compendium* 2005, figura 2, p. 908 (declarada; em 2026-12-04: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908"). Fosfato de potássio VMG: 1,1 mmol de fosfato/mL e 2 mEq de K⁺/mL, bula profissional (declarada) | a marca CONFERIDA, que só vem com a sua assinatura; referência completa da bula do VMG |
| Faixas de digitação | i-STAT CG8+ (BE e cálcio ionizado) e IDEXX Catalyst Dx (fósforo), como no seu material | documento de cada aparelho (título, versão, página) |
| Decisões suas, sem fonte bibliográfica | fronteira ↓; bloqueio do K⁺ 5,0; 0,02 mmol/kg/h; corte de 3,0 mg/dL; volume do cálcio truncado; K⁺ do fosfato no teto; diluição informada pelo usuário; BE com uma casa; fósforo com sinal recusado | registrar no termo (ressalvas aceitas na resposta 17) |
| Decisão clínica sua, sem fonte (2026-12-04, "1 a") | aviso de 60 mEq/L, com o texto atual: "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico." | nada; fica registrado no 01, no 02, no 03, no 06 e no termo |

A coluna de vazão máxima do fluido da tabela 5-2 **não é usada** (sua decisão); só consta no 02 e no 06.

**O senhor perguntou: "ele [o Bryant] é referência pra qual cálculo?"** Do bicarbonato, e só dele: o volume de NaHCO₃ em mEq = 0,3 × peso (kg) × déficit de base (o valor do base excess sem o sinal) (ELE-HC-01); a dose indicada de 25% a 50% desse total (ELE-HC-02); e os avisos de administrar a fração indicada lentamente e repetir a gasometria em 30 minutos (ELE-HC-03). Nenhuma outra aba usa o Bryant. A segunda referência que o senhor ofereceu para confrontar é bem-vinda, mas não é condição.

## 4. Perguntas em aberto

São 9. Entre parênteses, o que vale até a resposta e o que ela destrava. As perguntas 2, 3, 4, 7 e 9 seguram a reativação; a 1 segura só o cloreto e o Plasma-Lyte. Renumeradas em 2026-12-04 depois das suas respostas do mesmo dia. Saíram da lista, respondidas: o aviso de 60 mEq/L ("1 a": decisão clínica sua, com o texto atual); a página do Bryant (aceito por capítulo e seção); o limite do K⁺ do fluido-base ("Não precisa de limite…", versão 1.2.2); e, em declaração, a aprovação dos textos e a assinatura dos casos da 1.2.1 (a parte formal ficou nas perguntas 4 e 7). Antes já tinham saído: fluidos-base, fosfato em mL, bicarbonato em mL, gluconato, tetos dos campos novos, tempo de infusão do cálcio, diluente 0, a referência do KCl, a conferência do *Compendium* e o canal público de suporte.
1. **Cálcio elementar do cloreto e Plasma-Lyte 148.** Fator 27,2 mg/mL do cloreto de cálcio 10%: a conferir, não usado (`HOMOL-001.2`); o seu material cita a tabela de preparações parenterais e a revisão sobre hipoparatireoidismo, sem dados bibliográficos. Plasma-Lyte 148: rótulo dos EUA; falta a apresentação brasileira. Qual é a referência completa de cada um? (Até lá: cloreto sem mg; Plasma-Lyte fora da lista, o valor pode ser digitado.) *Destrava:* o mg do cloreto (2 mL → 54,40 mg) e o Plasma-Lyte na lista.
2. **Referência completa das fontes novas.** Título, data ou versão e página de cada bula, rótulo e manual (soluções-base, fosfato VMG, gluconato 10%, NaHCO₃ 8,4%) e do documento de cada aparelho das faixas que continuam (BE, cálcio ionizado e fósforo). O KCl já tem a referência que o senhor deu em 2026-12-04 (a versão vigente da bula Farmarin em canal oficial ficou não confirmada). (Até lá: os valores valem como declarados pelo senhor; os campos ficam `[PREENCHER — DONO]` no 02 e no 06.) *Destrava:* a marcação formal da conferência (Onda D).
3. **Suporte e plantão.** O senhor informou o e-mail de suporte anderflowlabs@gmail.com, e o rodapé do site usa hoje contato@vetdorim.com.br. Qual dos dois aparece ao usuário e qual recebe a queixa de incidente? Qual é a função de quem responde? Quem é o responsável de plantão? (Até lá: nada vai ao ar.) *Destrava:* o 09 §2, o runbook e a reativação.
4. **Confirmar a versão 1.2.2.** A diferença em relação à 1.2.1 está no quadro do topo deste documento. Basta responder "confirmo a 1.2.2" ou dizer o que não confirma. (Até lá: a sua aprovação "Aprovado o texto por mim e assinado os casos" vale só para a 1.2.1, que não vai ao ar.) *Destrava:* a assinatura da versão a liberar.
5. **Decisões de desenho para confirmar ou trocar.** Taxa do fosfato na aba de potássio em mmol/h; casas dos valores novos (mL e mg 2 casas; K⁺ e concentrações 3 casas, todos para baixo) e o campo recalculado da diluição com 2 casas para baixo; limites das faixas incluídos, a marcação de conferência desfeita quando o valor muda e a aba de potássio sem ler a de fósforo; a linha "volume a administrar" das doses diluídas do bicarbonato. A sua aprovação geral dos textos não confirma estas regras. (Até lá: valem como estão.) *Destrava:* a assinatura dos casos novos.
6. **Bicarbonato: mEq com 1 casa e mL com 2 casas para baixo (caso BM03, explicação nova).** O senhor disse que não entendeu direito a questão dos valores truncados. No caso B04 (BE −0,1; 10 kg) a conta exata dá 0,075 mEq na dose de 25% e 0,15 mEq na de 50%. Como a solução a 8,4% tem 1 mEq/mL, isso é 0,075 mL e 0,15 mL. A tela mostra os mEq com 1 casa, arredondando (regra antiga: 0,075 vira 0,1 e 0,15 vira 0,2), e os mL com 2 casas, sempre para baixo (sua resposta 6: 0,075 vira 0,07 e 0,15 fica 0,15). Por isso aparecem "de 0,1 a 0,2 mEq" e "de 0,07 a 0,15 mL" para a mesma dose. O senhor confirma que fica assim ou quer outra forma de mostrar (qual)? (Até lá: como está.) *Destrava:* a assinatura de BM03.
7. **Dados formais da assinatura.** Para o 04, a fixture e o termo: nome e CRMV no formato da seção 5; a justificativa de cada uma das 7 ressalvas do termo; a data nas linhas "conferência pessoal das fontes" e "verificação da implementação do potássio e dos limites no código"; os módulos a liberar; a marca CONFERIDA nas fontes que o senhor conferir. (Até lá: nenhum caso fica `assinado: true` e nada vai ao ar.) *Destrava:* a marcação formal da assinatura e a reativação.
8. **Textos antigos** (da `HOMOL-001`). Quais mantém, com a fonte de cada: "Indicação: pH < 7,1 ou HCO₃⁻ < 12"; "apenas IV central"; "ECG contínuo e ionograma a cada 4–6 h"? (Até lá: todos fora da tela.) *Destrava:* a volta desses textos.
9. **Fontes que faltam da primeira rodada** (da `HOMOL-001`; seção 3): marcação das doses do BSAVA (cálcio); Schenck et al., cap. 6: fica como nota ou sai? (Até lá: módulo sem fonte completa não vai ao ar; Schenck como nota.) *Destrava:* a reativação de cada módulo.

## 5. O que assinar e onde

| O quê | Onde | Como |
|---|---|---|
| Textos e arredondamentos | [01-especificacao-clinica.md](01-especificacao-clinica.md), §4 e §6 | trocar `proposta — PENDENTE` por `aprovado (texto do dono, AAAA-MM-DD)` ou reescrever |
| Casos de referência (88 e 70 novos) | [04-golden-cases.md](04-golden-cases.md) e `web/tests/unit/support/homologacao/eletrolitos.golden.ts` | trocar `PENDENTE` por `nome / CRMV / AAAA-MM-DD` e pôr `assinado: true` no caso |
| Conferência das fontes | [02-registro-de-fontes.md](02-registro-de-fontes.md) | preencher os `[PREENCHER — DONO]` e marcar `CONFERIDA em AAAA-MM-DD (marcação do dono: Nome / CRMV)` |
| Valor no sistema × obra | [06-matriz-rastreabilidade.md](06-matriz-rastreabilidade.md), seção 2 | preencher a última coluna (`DONO (AAAA-MM-DD): …`), inclusive as linhas novas (K8 a K14, HC4 a HC6, CA5 a CA7, P5 a P7, FX1 a FX3; a FX4 foi revogada na 1.2.2) e as linhas CA6 e K13 se responder a pergunta 1 |
| Termo | [08-termo-de-homologacao.md](08-termo-de-homologacao.md) | justificar as 7 ressalvas (já aceitas), trocar as duas linhas `PENDENTE` por data e assinar |
| Suporte e plantão | [09-plano-monitoramento-rollback.md](09-plano-monitoramento-rollback.md) | o canal público (contato@vetdorim.com.br) e o e-mail de suporte que o senhor informou (anderflowlabs@gmail.com) já estão no 09; dizer qual aparece ao usuário e qual recebe o incidente, e preencher a função de quem responde e o plantão (pergunta 3) |
