# 02 — Registro imutável de fontes: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 2; plano de revalidação §6; checklist §3 item 2). Refeito em 2026-12-03 (tarefa A-R1): transcreve o "Registro de fontes vigente" (item 6 da "Revisão clínica do dono após conferência das obras (2026-12-03)"), que substitui o registro anterior.
- **Complementos:** `HOMOL-001.2` (2026-12-04, AC14): fontes do material do dono de 2026-12-03 (`material-do-dono-2026-12-03-complementos-e-fontes.md`, itens 1 a 7, adotados na resposta 1 aos pontos em aberto), transcritas sem completar título, ano, edição ou página que o material não traz. Conferência na forma "DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE". Ficam **fora** (referência incompleta, resposta 7 aos pontos: "não coloque se não tiver claro"): o fator de cálcio elementar do cloreto de cálcio 10% e o Plasma-Lyte 148 por marca. Este registro não fecha nenhuma condição da Onda D.
- **Motor:** `eletrolitos-1.2.2` · **`sourceSetVersion`:** `eletrolitos-fontes-PENDENTE` (só recebe identificador definitivo na Onda D, depois de o dono completar os campos e marcar a conferência).
- **Nenhum agente teve acesso às obras.** O status de cada fonte é o que o dono declarou; os campos não informados pelo dono ficam `[PREENCHER — DONO]`, que só o dono preenche (teste `web/tests/unit/homologacao-eletrolitos-docs.test.ts`).
- **Não são fonte de regra:** as referências da lista "Referências Científicas" do componente antigo (`REFS`) não são copiadas aqui.
- **Como o dono marca a conferência:** trocar a linha `Conferência do dono: …` por `Conferência do dono: CONFERIDA em AAAA-MM-DD (marcação do dono: Nome / CRMV)` e preencher os campos `[PREENCHER — DONO]` (ou registrar no termo a ressalva 6, "fonte impressa, sem link"). A forma `CONFERIDA em 2026-12-03 (…declaração do dono transcrita…)` vale só para o potássio, porque é a transcrição da declaração do dono registrada na story.

## Fontes vigentes (como declaradas pelo dono)

| sourceId | Regras | Fonte | Localização | Status declarado pelo dono | Pendente |
|---|---|---|---|---|---|
| `SRC-ELE-K-DIBARTOLA-2012-CAP5` | `ELE-K-01` a `ELE-K-03` | DiBartola SP, de Morais HA, "Disorders of Potassium: Hypokalemia and Hyperkalemia", cap. 5, in DiBartola SP (ed.), *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, 4ª ed., Elsevier/Saunders, 2012 | Tabela 5-2, p. 107 (inclui a nota de rodapé do teto de 0,5 mEq/kg/h) | Conferida pelo dono (tabela 5-2, p. 107) em 2026-12-03 | URL/data de acesso: obra impressa (ressalva 6) |
| `SRC-ELE-HC-BRYANT-2010` | `ELE-HC-01` a `ELE-HC-03` | Gilkey A, cap. 30, "Anesthesia for Nontrauma Emergency Patients", in Bryant S (org.), *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 (material de 2026-12-04, item 1) | seção Shock do cap. 30; o capítulo ocupa as pp. 301–312 da edição impressa de 2010; referência por capítulo e seção aceita pelo dono (2026-12-04, "2 perfeito"); página exata não exigida | Informada pelo dono; conferência declarada no texto dele; referência por capítulo e seção aceita pelo dono (2026-12-04) | Marcação formal da conferência (identificador do material §7: ISBN 978-0-8138-0586-3). Segunda referência para confrontar com o Bryant: oferecida pelo dono, opcional, não é condição |
| `SRC-ELE-CA-BSAVA-2020` | `ELE-CA-03` a `ELE-CA-04` | Allerton F (ed.), monografia de cálcio, BSAVA *Small Animal Formulary, Part A: Canine and Feline*, 10ª ed., 2020 | p. 60 (monografia de cálcio); material §7: "página impressa 60, correspondente à página 76 do PDF" | Informada pelo dono; conferência não declarada (doses); conferência da p. 60 quanto a espécie e produto declarada no material §7 | Marcação da conferência (identificador do material §7: ISBN 978-1-910443-70-5, "conforme o expediente do exemplar consultado") |
| `SRC-ELE-P-VISSERTHOOFT-2005` | `ELE-P-01` a `ELE-P-02` | Visser 't Hooft K, Drobatz KJ, Ward CR, "Hypophosphatemia", *Compendium*, dezembro de 2005, vol. 27, nº 12, pp. 900–910 | Figura 2, p. 908 | Informada pelo dono; "esta conferência documenta as decisões clínicas acima"; em 2026-12-04, DECLARADA pelo dono: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908" (material de 2026-12-04, item 4) | Marcação formal da conferência no artefato 2 (a marca CONFERIDA só vem com a assinatura) |

### Tabela 5-2 (p. 107), como declarada pelo dono

| K sérico (mEq/L) | mEq de KCl por L | Vazão máxima do fluido (mL/kg/h) |
|---|---|---|
| < 2,0 | 80 | 6 |
| 2,1–2,5 | 60 | 8 |
| 2,6–3,0 | 40 | 12 |
| 3,1–3,5 | 28 | 18 |
| 3,6–5,0 | 20 | 25 |

Nota de rodapé declarada pelo dono: teto geral de 0,5 mEq/kg/h para suplementação IV de rotina. A última coluna é **vazão máxima do fluido (mL/kg/h)**, não teto de potássio; **dado da fonte não usado pelo sistema** (decisão do dono: não entra como alerta). A tabela inclui 5,0 na faixa 3,6–5,0; a P1 do dono bloqueia 5,0 (ressalva 7 do termo).

### Fontes da `HOMOL-001.2` (material do dono de 2026-12-03, itens 1 a 4 e 7)

Transcrição literal do material; o que ele não traz fica `[PREENCHER — DONO]`. Conferência: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE.

| sourceId | Regras | Fonte (literal do material) | Valor | Pendente |
|---|---|---|---|---|
| `SRC-ELE-K-BULA-NACL-0-9-FK` | `ELE-K-09`, `ELE-GER-05` | Cloreto de sódio 0,9%, Fresenius Kabi Brasil: "Bula brasileira. A composição contém NaCl e água para injetáveis." | 0 mEq/L de K⁺ na bolsa original | título, data e versão da bula [PREENCHER — DONO] |
| `SRC-ELE-K-BULA-G5-FK` | `ELE-K-09`, `ELE-GER-05` | Glicose 5% em água, Fresenius Kabi Brasil: "Bula profissional brasileira." | 0 mEq/L | idem |
| `SRC-ELE-K-BULA-GLICOFISIOLOGICA-FK` | `ELE-K-09`, `ELE-GER-05` | Glicofisiológica, glicose 5% + NaCl 0,9%, Fresenius Kabi Brasil: "Bula brasileira dessa combinação específica." | 0 mEq/L | idem |
| `SRC-ELE-K-BULA-RINGER-FK` | `ELE-K-09`, `ELE-GER-05` | Ringer simples, Fresenius Kabi Brasil: "Bula profissional brasileira, composição eletrolítica." | 4,0 mEq/L | idem |
| `SRC-ELE-K-BULA-RINGER-LACTATO-FK` | `ELE-K-09`, `ELE-GER-05` | Ringer com lactato, Fresenius Kabi Brasil: "Bula brasileira, composição eletrolítica." | 4,0 mEq/L | idem |
| `SRC-ELE-P-BULA-VMG` | `ELE-P-06`, `ELE-P-07`, `ELE-K-10` | "A bula profissional do fosfato de potássio VMG, composto pelos sais monobásico e dibásico, informa, por mL, 1,1 mmol de fósforo e 2 mEq de K⁺." | 1,1 mmol de fosfato/mL; 2 mEq de K⁺/mL | idem |
| `SRC-ELE-CA-ROTULO-GLUCONATO-10` | `ELE-CA-07` | Gluconato de cálcio 10%, "apresentação de 100 mg do sal/mL consultada": "O rótulo declara expressamente 9,3 mg, equivalentes a 0,465 mEq de cálcio por mL." | 9,3 mg de Ca elementar/mL | fabricante e apresentação do rótulo [PREENCHER — DONO] |
| `SRC-ELE-HC-BULA-NAHCO3-8-4` | `ELE-HC-06` | "a bula informa 1.000 mEq/L de HCO₃⁻. Dividindo por 1.000 mL/L, o resultado é 1 mEq/mL. O manual de injetáveis da Secretaria de Saúde do Distrito Federal também registra essa concentração para a ampola de 10 mL e o frasco de 250 mL." | 1 mEq/mL (NaHCO₃ 8,4%) | fabricante da bula; título, data e página do manual [PREENCHER — DONO] |
| `SRC-ELE-K-KCL-HUPE-FARMARIN` | `ELE-K-02` (mL de KCl) | "KCl 10% = 1,34 mEq de K⁺/mL e KCl 19,1% = 2,56 mEq de K⁺/mL. O primeiro valor consta no manual de injetáveis do HUPE/UERJ e o segundo na bula da Farmarin. A conferência por massa dá o mesmo resultado arredondado: 100 ÷ 74,55 = 1,34 e 191 ÷ 74,55 = 2,56" | 1,34 e 2,56 mEq/mL | 1,34: Manual para Preparo e Administração de Medicamentos Intravenosos, Serviço de Farmácia do HUPE/UERJ, 1ª edição, 2023, entrada 4.48, p. 69; 2,56: "bula Farmarin reproduzida pelo Consulta Remédios", seção Composição (versão vigente em canal oficial não confirmada) (material de 2026-12-04, itens 2 e 3); data de acesso [PREENCHER — DONO] |
| `SRC-ELE-GER-FAIXAS-APARELHOS` | `ELE-GER-05` | "as fontes sustentam faixas de medição de aparelhos identificados": BE "−30 a +30 mEq/L, no Abbott i-STAT CG8+"; iCa "0,25 a 2,50 mmol/L, no i-STAT CG8+"; P "0,2 a 16,1 mg/dL, no IDEXX Catalyst Dx"; K⁺ do fluido-base "0 a 5 mEq/L nas seis apresentações do item 1" (na 1.2.0, as cinco da lista: o Plasma-Lyte ficou fora e o maior valor da lista é 4,0); **a parte do K⁺ do fluido-base está revogada desde a `eletrolitos-1.2.2`** (revogação 3 da `HOMOL-001.2`, decisão do dono de 2026-12-04: "Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela"; histórico mantido, não vigente) | faixas de digitação com confirmação (BE, cálcio ionizado e fósforo sérico) | documento de cada aparelho (título, versão, página) [PREENCHER — DONO] |
| `SRC-ELE-CA-BSAVA-2020` | `ELE-CA-08` (texto de infusão) | "BSAVA, 10ª ed., parte A, p. 60, seção de gatos"; decisão do dono: "Sim mantém o mesmo tempo e fonte para ambos os casos" e (cloreto em cão) "mesmo texto é mesma referência" | texto `TXT-CA-12` | marcação da conferência |

**Decisões do dono sem fonte bibliográfica (`HOMOL-001.2`):** a pergunta do fosfato de potássio na aba de potássio (`ELE-K-10`; resposta 5, "entra na soma"; decisão "K⁺ do fosfato no teto"); a diluição do fosfato e de cada dose do bicarbonato, informada pelo usuário em dois campos ligados (`ELE-P-08`, `ELE-HC-07`; "Diluição — decisão do dono", "correção do dono" e "dois campos ligados"): não há regra de quando diluir, diluente nem proporção; a regra de uma casa do BE (resposta 2 da `HOMOL-001.2` e resposta 4 aos pontos; `ELE-GER-05`).

**Decisão clínica do dono (2026-12-04, resposta "1 a"), sem fonte bibliográfica:** o aviso de concentração acima de 60 mEq/L (`ELE-K-08`, `TXT-K-11`), com o texto atual ("Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico."). À pergunta "(1) aviso de 60 mEq/L, sem fonte: a) aprova como decisão clínica sua, b) aprova com outro texto, c) retira", o dono respondeu "1 a" (material, "Aviso de 60 mEq/L, Bryant e suporte — decisões do dono", 2026-12-04). O material de 2026-12-04 ("Fontes pendentes e canal de suporte", item 5) registra que a tabela do Merck Veterinary Manual (Guideline for Potassium Supplementation in Dogs and Cats) trata de mEq de KCl a adicionar a 1 L de fluido de manutenção e "não estabelece um teto universal de concentração final por acesso periférico". Não há trecho de obra a marcar para este aviso.

**Oculto por referência incompleta (pergunta 1 da `HOMOL-001.2`):** o fator de cálcio elementar do cloreto de cálcio 10% (o material cita "a tabela de preparações parenterais e [...] a revisão sobre hipoparatireoidismo em cães e gatos", sem dados bibliográficos) e o Plasma-Lyte 148 por marca (o material cita o "Rótulo do fabricante nos EUA" e pede "Conferir a apresentação brasileira antes de cadastrá-la por marca"). Nenhum dos dois entra no motor, na tela ou neste registro como valor.

## Notas, não fontes de regra

- DiBartola, cap. 10, p. 270: descreve a variação do volume de distribuição do bicarbonato e usa 0,5 num exemplo para atingir pH 7,2; é outro método, **não implementado** (o dono retirou a atribuição da regra do bicarbonato a esta obra).
- AAHA 2024, tabela 11 (doses sugeridas de K em mEq/kg/h por faixa): mencionada pelo dono só para dizer que também não sustenta a regra antiga do potássio; não é fonte de regra.
- Intervalo IV de fósforo de 0,01 a 0,06 mmol/kg/h no livro de DiBartola: contexto informado pelo dono, não fonte de regra (sem associação de 0,045 a um corte sérico).
- Schenck PA, Chew DJ, Nagode LA, Rosol TJ, cap. 6 da mesma obra de DiBartola: informado antes para o cálcio; não sustenta nenhuma regra vigente (pergunta 7e da lista vigente).

## Uma entrada por regra

### ELE-K-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-01` |
| Regra ou dado (o que conferir) | Faixa por K⁺ sérico (< 2,0 / 2,1–2,5 / 2,6–3,0 / 3,1–3,5 / 3,6–5,0 mEq/L, como impressa); a fronteira ↓ é decisão de implementação do dono, sem fonte bibliográfica |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | DiBartola SP, de Morais HA |
| Título | "Disorders of Potassium: Hypokalemia and Hyperkalemia", cap. 5 |
| Obra ou periódico | in DiBartola SP (ed.), *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, 4ª ed., Elsevier/Saunders, 2012 |
| Data/versão da publicação | 4ª ed., 2012 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-4377-0654-3 (obra impressa; URL não informada, ressalva 6) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | Tabela 5-2, p. 107 (inclui a nota de rodapé do teto de 0,5 mEq/kg/h) |
| Unidade exatamente como publicada | K sérico em mEq/L; KCl em mEq por L; vazão máxima do fluido em mL/kg/h; teto em mEq/kg/h (como declarado pelo dono) |
| Método de conversão, se houver | 20 / 15 / 10 / 7 / 5 mEq por 250 mL (código antigo) = 80 / 60 / 40 / 28 / 20 mEq/L (equivalência aritmética conferida pelo @po) |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Conferida pelo dono (tabela 5-2, p. 107) em 2026-12-03 |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: CONFERIDA em 2026-12-03 (tabela 5-2, p. 107; declaração do dono transcrita em HOMOL-001, "Revisão clínica…", item 1)

### ELE-K-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-02` |
| Regra ou dado (o que conferir) | KCl por faixa: 80 / 60 / 40 / 28 / 20 mEq de KCl por L (coluna "mEq de KCl por L") |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | DiBartola SP, de Morais HA |
| Título | "Disorders of Potassium: Hypokalemia and Hyperkalemia", cap. 5 |
| Obra ou periódico | in DiBartola SP (ed.), *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, 4ª ed., Elsevier/Saunders, 2012 |
| Data/versão da publicação | 4ª ed., 2012 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-4377-0654-3 (obra impressa; URL não informada, ressalva 6) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | Tabela 5-2, p. 107 (inclui a nota de rodapé do teto de 0,5 mEq/kg/h) |
| Unidade exatamente como publicada | K sérico em mEq/L; KCl em mEq por L; vazão máxima do fluido em mL/kg/h; teto em mEq/kg/h (como declarado pelo dono) |
| Método de conversão, se houver | 20 / 15 / 10 / 7 / 5 mEq por 250 mL (código antigo) = 80 / 60 / 40 / 28 / 20 mEq/L (equivalência aritmética conferida pelo @po) |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Conferida pelo dono (tabela 5-2, p. 107) em 2026-12-03 |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: CONFERIDA em 2026-12-03 (tabela 5-2, p. 107; declaração do dono transcrita em HOMOL-001, "Revisão clínica…", item 1)

### ELE-K-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-03` |
| Regra ou dado (o que conferir) | Teto geral de 0,5 mEq/kg/h para suplementação IV de rotina (nota de rodapé), aplicado pelo sistema ao K total |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | DiBartola SP, de Morais HA |
| Título | "Disorders of Potassium: Hypokalemia and Hyperkalemia", cap. 5 |
| Obra ou periódico | in DiBartola SP (ed.), *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, 4ª ed., Elsevier/Saunders, 2012 |
| Data/versão da publicação | 4ª ed., 2012 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-4377-0654-3 (obra impressa; URL não informada, ressalva 6) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | Tabela 5-2, p. 107 (inclui a nota de rodapé do teto de 0,5 mEq/kg/h) |
| Unidade exatamente como publicada | K sérico em mEq/L; KCl em mEq por L; vazão máxima do fluido em mL/kg/h; teto em mEq/kg/h (como declarado pelo dono) |
| Método de conversão, se houver | 20 / 15 / 10 / 7 / 5 mEq por 250 mL (código antigo) = 80 / 60 / 40 / 28 / 20 mEq/L (equivalência aritmética conferida pelo @po) |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Conferida pelo dono (tabela 5-2, p. 107) em 2026-12-03 |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: CONFERIDA em 2026-12-03 (tabela 5-2, p. 107; declaração do dono transcrita em HOMOL-001, "Revisão clínica…", item 1)

### ELE-K-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-04` |
| Regra ou dado (o que conferir) | Bloqueio K⁺ ≥ 5,0 mEq/L (P1) |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-K-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-05` |
| Regra ou dado (o que conferir) | Aviso fixo de diurese e função renal (P2) |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-K-06

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-06` |
| Regra ou dado (o que conferir) | K⁺ do fluido-base somado ao KCl; aviso de que outras infusões simultâneas não estão somadas (desde a 1.2.0, o fosfato de potássio entra no teto pelo `ELE-K-10`) |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-K-07

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-07` |
| Regra ou dado (o que conferir) | Excedeu o teto → bloqueio sem números (resposta 4 do dono) |
| Origem da regra | padrão conservador da story enquanto o dono não responde, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (padrão conservador da story enquanto o dono não responde, sem fonte bibliográfica)

### ELE-K-08

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-08` |
| Regra ou dado (o que conferir) | Aviso de que a concentração final de K⁺ passa de 60 mEq/L e do risco em acesso periférico, sempre que o K total na bolsa > 60 mEq/L (respostas "a" e 10 do dono; não bloqueia) |
| Origem da regra | **decisão clínica do dono (2026-12-04, resposta "1 a"), sem fonte bibliográfica**, com o texto atual (material de 2026-12-04, "Aviso de 60 mEq/L, Bryant e suporte — decisões do dono"; o item 5 de "Fontes pendentes e canal de suporte" registra que a tabela do Merck Veterinary Manual "não estabelece um teto universal de concentração final por acesso periférico"). |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão clínica do dono, 2026-12-04, resposta "1 a"; sem fonte bibliográfica)

### ELE-K-09

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-09` |
| Regra ou dado (o que conferir) | K⁺ da bolsa original, antes de qualquer adição: Cloreto de sódio 0,9% 0; Glicose 5% em água 0; Glicofisiológica 0; Ringer simples 4,0; Ringer com lactato 4,0 mEq/L (todas Fresenius Kabi Brasil) |
| Origem da regra | fonte declarada pelo dono no material de 2026-12-03 (`HOMOL-001.2`) |
| sourceId | `SRC-ELE-K-BULA-NACL-0-9-FK, SRC-ELE-K-BULA-G5-FK, SRC-ELE-K-BULA-GLICOFISIOLOGICA-FK, SRC-ELE-K-BULA-RINGER-FK, SRC-ELE-K-BULA-RINGER-LACTATO-FK` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Fresenius Kabi Brasil (como no material §1) |
| Título | bulas brasileiras de cada solução (material §1) |
| Obra ou periódico | [PREENCHER — DONO] |
| Data/versão da publicação | [PREENCHER — DONO] |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | mEq/L (material §1) |
| Método de conversão, se houver | não se aplica |
| País, espécie, produto e apresentação | Brasil; soluções para infusão da Fresenius Kabi Brasil (material §1) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE

### ELE-K-10

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-10` |
| Regra ou dado (o que conferir) | Pergunta sobre fosfato de potássio na aba de potássio; K⁺ do fosfato VMG (taxa em mmol/h ÷ 1,1 × 2) somado no teto de 0,5 mEq/kg/h; aviso de total incompleto para outro produto. As constantes 1,1 e 2 vêm do `SRC-ELE-P-BULA-VMG` |
| Origem da regra | decisão do dono (resposta 5 da `HOMOL-001.2`, "entra na soma"; decisão "K⁺ do fosfato no teto", forma a), sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-HC-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-01` |
| Regra ou dado (o que conferir) | NaHCO₃ (mEq) = 0,3 × peso (kg) × déficit de base (mEq/L) |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-HC-BRYANT-2010` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Gilkey A (cap. 30); Bryant S (org.) (material de 2026-12-04, item 1) |
| Título | cap. 30, "Anesthesia for Nontrauma Emergency Patients" (material de 2026-12-04, item 1) |
| Obra ou periódico | *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 |
| Data/versão da publicação | 1ª ed., 2010 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-0-8138-0586-3 (material do dono de 2026-12-03, §7) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | seção Shock do cap. 30, pp. 301–312 da edição impressa de 2010 (material de 2026-12-04, item 1); referência por capítulo e seção aceita pelo dono (2026-12-04); página exata não exigida |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência declarada no texto dele; referência por capítulo e seção aceita pelo dono (2026-12-04) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono; referência por capítulo e seção aceita pelo dono (2026-12-04); marcação formal PENDENTE

### ELE-HC-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-02` |
| Regra ou dado (o que conferir) | Um quarto a metade do resultado (extremos 25% e 50%) |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-HC-BRYANT-2010` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Gilkey A (cap. 30); Bryant S (org.) (material de 2026-12-04, item 1) |
| Título | cap. 30, "Anesthesia for Nontrauma Emergency Patients" (material de 2026-12-04, item 1) |
| Obra ou periódico | *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 |
| Data/versão da publicação | 1ª ed., 2010 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-0-8138-0586-3 (material do dono de 2026-12-03, §7) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | seção Shock do cap. 30, pp. 301–312 da edição impressa de 2010 (material de 2026-12-04, item 1); referência por capítulo e seção aceita pelo dono (2026-12-04); página exata não exigida |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência declarada no texto dele; referência por capítulo e seção aceita pelo dono (2026-12-04) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono; referência por capítulo e seção aceita pelo dono (2026-12-04); marcação formal PENDENTE

### ELE-HC-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-03` |
| Regra ou dado (o que conferir) | Administrar lentamente; repetir a gasometria em 30 minutos |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-HC-BRYANT-2010` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Gilkey A (cap. 30); Bryant S (org.) (material de 2026-12-04, item 1) |
| Título | cap. 30, "Anesthesia for Nontrauma Emergency Patients" (material de 2026-12-04, item 1) |
| Obra ou periódico | *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 |
| Data/versão da publicação | 1ª ed., 2010 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-0-8138-0586-3 (material do dono de 2026-12-03, §7) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | seção Shock do cap. 30, pp. 301–312 da edição impressa de 2010 (material de 2026-12-04, item 1); referência por capítulo e seção aceita pelo dono (2026-12-04); página exata não exigida |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência declarada no texto dele; referência por capítulo e seção aceita pelo dono (2026-12-04) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono; referência por capítulo e seção aceita pelo dono (2026-12-04); marcação formal PENDENTE

### ELE-HC-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-04` |
| Regra ou dado (o que conferir) | Base excess obrigatório e com sinal; BE negativo → déficit de base = \|BE\|; zero ou positivo bloqueia (`ELE_HC_BE_NAO_NEGATIVO`) |
| Origem da regra | decisão do dono (resposta 6, 2026-12-03, "BE com sinal"), sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, resposta 6, sem fonte bibliográfica)

### ELE-HC-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-05` |
| Regra ou dado (o que conferir) | Total da fórmula (100%) exibido e identificado como total, não como dose; mL de NaHCO₃ não exibido até a fonte ou o rótulo de "1 mEq/mL" (`HOMOL-001.2`) |
| Origem da regra | decisão do dono (resposta 7, 2026-12-03), regra de exibição, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, resposta 7, regra de exibição sem fonte bibliográfica)

### ELE-HC-06

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-06` |
| Regra ou dado (o que conferir) | NaHCO₃ 8,4% = 1 mEq/mL (bula: 1.000 mEq/L de HCO₃⁻ ÷ 1.000 mL/L); mL = mEq ÷ 1 |
| Origem da regra | fonte declarada pelo dono no material de 2026-12-03 (`HOMOL-001.2`) |
| sourceId | `SRC-ELE-HC-BULA-NAHCO3-8-4` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | [PREENCHER — DONO] |
| Título | bula do NaHCO₃ 8,4%; manual de injetáveis da Secretaria de Saúde do Distrito Federal (material §4) |
| Obra ou periódico | [PREENCHER — DONO] |
| Data/versão da publicação | [PREENCHER — DONO] |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | 1.000 mEq/L de HCO₃⁻ (bula, como transcrita no material §4) |
| Método de conversão, se houver | 1.000 mEq/L ÷ 1.000 mL/L = 1 mEq/mL (material §4) |
| País, espécie, produto e apresentação | NaHCO₃ 8,4%; ampola de 10 mL e frasco de 250 mL (manual da SES-DF, material §4) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE

### ELE-HC-07

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-07` |
| Regra ou dado (o que conferir) | Diluição opcional de cada dose do bicarbonato (25% e 50%), em dois campos ligados (volume final total e diluente adicionado); concentração = mEq da dose ÷ volume final |
| Origem da regra | decisão do dono (2026-12-04: "Diluição do bicarbonato", "correção do dono" e "dois campos ligados"; "1 sim": diluente 0 = sem diluição), sem fonte bibliográfica; o usuário informa a diluição feita |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-CA-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-01` |
| Regra ou dado (o que conferir) | Cálcio ionizado obrigatório, em mmol/L, sem corte |
| Origem da regra | decisão do dono (revisão, item 3; unidade: resposta 1, 2026-12-03), sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-CA-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-02` |
| Regra ou dado (o que conferir) | Espécie e apresentação obrigatórias |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-CA-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-03` |
| Regra ou dado (o que conferir) | Dose IV inicial (mL/kg): gluconato 10% cão 0,5–1,5; gluconato 10% gato 1,0–1,5, lentamente, titulado ao efeito; cloreto 10% cão 5–10 mg do sal/kg = 0,05–0,10 |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-CA-BSAVA-2020` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Allerton F (ed.) |
| Título | monografia de cálcio |
| Obra ou periódico | BSAVA *Small Animal Formulary, Part A: Canine and Feline*, 10ª ed., 2020 |
| Data/versão da publicação | 10ª ed., 2020 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-910443-70-5 (material do dono de 2026-12-03, §7, "conforme o expediente do exemplar consultado") |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | p. 60 (monografia de cálcio) |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | cão e gato; gluconato de cálcio 10% e cloreto de cálcio 10% (como declarado pelo dono) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência não declarada |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-CA-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-04` |
| Regra ou dado (o que conferir) | Cloreto 10% no gato: a seção felina consultada especifica gluconato; pendente, não calcular |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-CA-BSAVA-2020` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Allerton F (ed.) |
| Título | monografia de cálcio |
| Obra ou periódico | BSAVA *Small Animal Formulary, Part A: Canine and Feline*, 10ª ed., 2020 |
| Data/versão da publicação | 10ª ed., 2020 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-910443-70-5 (material do dono de 2026-12-03, §7, "conforme o expediente do exemplar consultado") |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | p. 60 (monografia de cálcio) |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | cão e gato; gluconato de cálcio 10% e cloreto de cálcio 10% (como declarado pelo dono) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência não declarada |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-CA-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-05` |
| Regra ou dado (o que conferir) | Avisos do cálcio (sinais clínicos; cálcio total → ionizado; só administração inicial); o aviso de ECG saiu na 1.2.0 (revogação 2 da `HOMOL-001.2`) |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-CA-06

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-06` |
| Regra ou dado (o que conferir) | Volume do cálcio exibido com 2 casas decimais, truncado (nunca para cima), em decimal exato |
| Origem da regra | decisão do dono (resposta 3, 2026-12-03), regra de exibição, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, resposta 3, regra de exibição sem fonte bibliográfica)

### ELE-CA-07

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-07` |
| Regra ou dado (o que conferir) | Gluconato de cálcio 10%: 9,3 mg de Ca elementar/mL; mg = volume exato × 9,3 |
| Origem da regra | fonte declarada pelo dono no material de 2026-12-03 (`HOMOL-001.2`) |
| sourceId | `SRC-ELE-CA-ROTULO-GLUCONATO-10` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | [PREENCHER — DONO] |
| Título | rótulo do gluconato de cálcio 10% (material §3) |
| Obra ou periódico | [PREENCHER — DONO] |
| Data/versão da publicação | [PREENCHER — DONO] |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | "9,3 mg, equivalentes a 0,465 mEq de cálcio por mL" (rótulo, como transcrito no material §3) |
| Método de conversão, se houver | não se aplica (o mEq/mL não é saída) |
| País, espécie, produto e apresentação | gluconato de cálcio 10%, "apresentação de 100 mg do sal/mL consultada" (material §3) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE

### ELE-CA-08

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-08` |
| Regra ou dado (o que conferir) | Texto de tempo de infusão (`TXT-CA-12`) no `ok` com gluconato 10% (cão e gato) e cloreto 10% (cão) |
| Origem da regra | fonte declarada pelo dono (material §6; decisões de 2026-12-03 e resposta 10 da `HOMOL-001.2`) |
| sourceId | `SRC-ELE-CA-BSAVA-2020` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Allerton F (ed.) |
| Título | monografia de cálcio |
| Obra ou periódico | BSAVA *Small Animal Formulary, Part A: Canine and Feline*, 10ª ed., 2020 |
| Data/versão da publicação | 10ª ed., 2020 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-910443-70-5 (material do dono de 2026-12-03, §7, "conforme o expediente do exemplar consultado") |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | p. 60, seção de gatos (material §6); "página impressa 60, correspondente à página 76 do PDF" (material §7) |
| Unidade exatamente como publicada | não se aplica (texto) |
| Método de conversão, se houver | não se aplica |
| País, espécie, produto e apresentação | gato com hipocalcemia, gluconato de cálcio 10% IV (material §6); estendido pelo dono a cão ("Sim mantém o mesmo tempo e fonte para ambos os casos") e ao cloreto de cálcio 10% em cão (resposta 10, "mesmo texto é mesma referência") |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE

### ELE-P-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-01` |
| Regra ou dado (o que conferir) | Cálculo IV só com fósforo sérico < 1,5 mg/dL, após confirmação da indicação clínica |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-P-VISSERTHOOFT-2005` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Visser 't Hooft K, Drobatz KJ, Ward CR |
| Título | "Hypophosphatemia" |
| Obra ou periódico | *Compendium*, dezembro de 2005, vol. 27, nº 12, pp. 900–910 |
| Data/versão da publicação | dezembro de 2005 |
| URL primária ou identificador (ISBN, volume/número) | vol. 27, nº 12 (periódico impresso; URL não informada, ressalva 6) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | Figura 2, p. 908 |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; "esta conferência documenta as decisões clínicas acima"; em 2026-12-04: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908" (material de 2026-12-04, item 4) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono ("esta conferência documenta as decisões clínicas acima"; 2026-12-04: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908"); marcação formal PENDENTE

### ELE-P-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-02` |
| Regra ou dado (o que conferir) | 0,02 mmol/kg/h por 6 h, escolha de protocolo do dono dentro da faixa publicada de 0,01 a 0,03 mmol/kg/h por 6 h |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-P-VISSERTHOOFT-2005` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Visser 't Hooft K, Drobatz KJ, Ward CR |
| Título | "Hypophosphatemia" |
| Obra ou periódico | *Compendium*, dezembro de 2005, vol. 27, nº 12, pp. 900–910 |
| Data/versão da publicação | dezembro de 2005 |
| URL primária ou identificador (ISBN, volume/número) | vol. 27, nº 12 (periódico impresso; URL não informada, ressalva 6) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | Figura 2, p. 908 |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; "esta conferência documenta as decisões clínicas acima"; em 2026-12-04: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908" (material de 2026-12-04, item 4) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono ("esta conferência documenta as decisões clínicas acima"; 2026-12-04: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908"); marcação formal PENDENTE

### ELE-P-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-03` |
| Regra ou dado (o que conferir) | 1,5 a < 3,0 mg/dL: sem cálculo IV, orientação de via oral |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-P-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-04` |
| Regra ou dado (o que conferir) | ≥ 3,0 mg/dL: mensagem exata do dono |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-P-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-05` |
| Regra ou dado (o que conferir) | Contraindicação só aviso e demais avisos do fósforo |
| Origem da regra | decisão do dono, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-P-06

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-06` |
| Regra ou dado (o que conferir) | Fosfato de potássio VMG: 1,1 mmol de fosfato/mL; mL = mmol ÷ 1,1; mL/h = mmol/h ÷ 1,1 |
| Origem da regra | fonte declarada pelo dono no material de 2026-12-03 (`HOMOL-001.2`) |
| sourceId | `SRC-ELE-P-BULA-VMG` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | [PREENCHER — DONO] |
| Título | bula profissional do fosfato de potássio VMG (material §2) |
| Obra ou periódico | [PREENCHER — DONO] |
| Data/versão da publicação | [PREENCHER — DONO] |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | "por mL, 1,1 mmol de fósforo e 2 mEq de K⁺" (bula, como transcrita no material §2) |
| Método de conversão, se houver | 1,1 mmol de fósforo/mL = 1,1 mmol de fosfato/mL ("Cada um desses sais tem um átomo de fósforo por unidade de fosfato", material §2) |
| País, espécie, produto e apresentação | fosfato de potássio VMG, sais monobásico e dibásico (material §2) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE

### ELE-P-07

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-07` |
| Regra ou dado (o que conferir) | Fosfato de potássio VMG: 2 mEq de K⁺/mL; K⁺ = mL × 2 (a inscrição "2 mEq/mL" nunca alimenta o mmol/mL) |
| Origem da regra | fonte declarada pelo dono no material de 2026-12-03 (`HOMOL-001.2`) |
| sourceId | `SRC-ELE-P-BULA-VMG` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | [PREENCHER — DONO] |
| Título | bula profissional do fosfato de potássio VMG (material §2) |
| Obra ou periódico | [PREENCHER — DONO] |
| Data/versão da publicação | [PREENCHER — DONO] |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | "por mL, 1,1 mmol de fósforo e 2 mEq de K⁺" (bula, como transcrita no material §2) |
| Método de conversão, se houver | K⁺ (mEq) = mL × 2 ("2,0 × 2 = 4,0 mEq de K⁺", material §2) |
| País, espécie, produto e apresentação | fosfato de potássio VMG, sais monobásico e dibásico (material §2) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE

### ELE-P-08

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-08` |
| Regra ou dado (o que conferir) | Diluição opcional do fosfato, em dois campos ligados (volume final total e diluente adicionado); concentração = total ÷ volume final; taxa ajustada pela concentração diluída |
| Origem da regra | decisão do dono ("Diluição — decisão do dono", 2026-12-03; "dois campos ligados", 2026-12-04; "1 sim": diluente 0 = sem diluição, 2026-12-04), sem fonte bibliográfica; o usuário informa a diluição feita |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (decisão do dono, sem fonte bibliográfica)

### ELE-GER-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-01` |
| Regra ou dado (o que conferir) | Entrada inválida bloqueia (D-T1a; plano §4) |
| Origem da regra | regra técnica do contrato, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (regra técnica do contrato, sem fonte bibliográfica)

### ELE-GER-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-02` |
| Regra ou dado (o que conferir) | Arredondamento só na apresentação (plano §4) |
| Origem da regra | regra técnica do contrato, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (regra técnica do contrato, sem fonte bibliográfica)

### ELE-GER-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-03` |
| Regra ou dado (o que conferir) | Estado suspenso bloqueia (plano §2 e §9) |
| Origem da regra | regra técnica do contrato, sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (regra técnica do contrato, sem fonte bibliográfica)

### ELE-GER-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-04` |
| Regra ou dado (o que conferir) | Aviso fixo de responsabilidade em toda a calculadora (`TXT-GER-08`), regra de tela |
| Origem da regra | pedido do dono (2026-12-03; AC36), sem fonte bibliográfica |
| sourceId | não se aplica |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: não se aplica (pedido do dono, regra de tela sem fonte bibliográfica)

### ELE-GER-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-05` |
| Regra ou dado (o que conferir) | Faixas de digitação com confirmação: BE −30 a +30 mEq/L (Abbott i-STAT CG8+); iCa 0,25 a 2,50 mmol/L (i-STAT CG8+); P 0,2 a 16,1 mg/dL (IDEXX Catalyst Dx). Até a 1.2.1 também o K⁺ do fluido-base 0 a 5 mEq/L (soluções-base da lista): **revogado** (revogação 3 da `HOMOL-001.2`, decisão do dono de 2026-12-04; `eletrolitos-1.2.2`). A regra de uma casa do BE e a recusa do fósforo com sinal são decisões do dono, sem fonte (respostas 2 e 3 da `HOMOL-001.2`; resposta 4 aos pontos) |
| Origem da regra | fonte declarada pelo dono no material de 2026-12-03 (`HOMOL-001.2`) |
| sourceId | `SRC-ELE-GER-FAIXAS-APARELHOS` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | aparelhos citados no material §5: Abbott i-STAT CG8+; IDEXX Catalyst Dx |
| Título | [PREENCHER — DONO] |
| Obra ou periódico | [PREENCHER — DONO] |
| Data/versão da publicação | [PREENCHER — DONO] |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | mEq/L (BE); mmol/L (iCa; "O aparelho também pode fornecer mg/dL, com valores numéricos diferentes"); mg/dL (P) (material §5) |
| Método de conversão, se houver | não se aplica |
| País, espécie, produto e apresentação | faixas de medição dos aparelhos identificados (material §5) |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fonte informada no material do dono de 2026-12-03, adotada como decisão dele (resposta 1 aos pontos em aberto) |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE
