# 02 — Registro imutável de fontes: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 2; plano de revalidação §6; checklist §3 item 2). Refeito em 2026-12-03 (tarefa A-R1): transcreve o "Registro de fontes vigente" (item 6 da "Revisão clínica do dono após conferência das obras (2026-12-03)"), que substitui o registro anterior.
- **Motor:** `eletrolitos-1.1.0` · **`sourceSetVersion`:** `eletrolitos-fontes-PENDENTE` (só recebe identificador definitivo na Onda D, depois de o dono completar os campos e marcar a conferência).
- **Nenhum agente teve acesso às obras.** O status de cada fonte é o que o dono declarou; os campos não informados pelo dono ficam `[PREENCHER — DONO]`, que só o dono preenche (teste `web/tests/unit/homologacao-eletrolitos-docs.test.ts`).
- **Não são fonte de regra:** as referências da lista "Referências Científicas" do componente antigo (`REFS`) não são copiadas aqui.
- **Como o dono marca a conferência:** trocar a linha `Conferência do dono: …` por `Conferência do dono: CONFERIDA em AAAA-MM-DD (marcação do dono: Nome / CRMV)` e preencher os campos `[PREENCHER — DONO]` (ou registrar no termo a ressalva 6, "fonte impressa, sem link"). A forma `CONFERIDA em 2026-12-03 (…declaração do dono transcrita…)` vale só para o potássio, porque é a transcrição da declaração do dono registrada na story.

## Fontes vigentes (como declaradas pelo dono)

| sourceId | Regras | Fonte | Localização | Status declarado pelo dono | Pendente |
|---|---|---|---|---|---|
| `SRC-ELE-K-DIBARTOLA-2012-CAP5` | `ELE-K-01` a `ELE-K-03`; `ELE-K-08` (fundamento da p. 107, conferência não declarada) | DiBartola SP, de Morais HA, "Disorders of Potassium: Hypokalemia and Hyperkalemia", cap. 5, in DiBartola SP (ed.), *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, 4ª ed., Elsevier/Saunders, 2012 | Tabela 5-2, p. 107 (inclui a nota de rodapé do teto de 0,5 mEq/kg/h) | Conferida pelo dono (tabela 5-2, p. 107) em 2026-12-03 | URL/data de acesso: obra impressa (ressalva 6) |
| `SRC-ELE-HC-BRYANT-2010` | `ELE-HC-01` a `ELE-HC-03` | Bryant S (org.), trecho sobre acidose metabólica no paciente em choque, *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 | trecho sobre acidose metabólica no paciente em choque; página [PREENCHER — DONO] | Informada pelo dono; conferência declarada no texto dele; página pendente | Página; identificador (ISBN) |
| `SRC-ELE-CA-BSAVA-2020` | `ELE-CA-03` a `ELE-CA-04` | Allerton F (ed.), monografia de cálcio, BSAVA *Small Animal Formulary, Part A: Canine and Feline*, 10ª ed., 2020 | p. 60 (monografia de cálcio) | Informada pelo dono; conferência não declarada | Marcação da conferência; identificador (ISBN) |
| `SRC-ELE-P-VISSERTHOOFT-2005` | `ELE-P-01` a `ELE-P-02` | Visser 't Hooft K, Drobatz KJ, Ward CR, "Hypophosphatemia", *Compendium*, dezembro de 2005, vol. 27, nº 12, pp. 900–910 | Figura 2, p. 908 | Informada pelo dono; "esta conferência documenta as decisões clínicas acima" | Marcação formal da conferência no artefato 2 |

### Tabela 5-2 (p. 107), como declarada pelo dono

| K sérico (mEq/L) | mEq de KCl por L | Vazão máxima do fluido (mL/kg/h) |
|---|---|---|
| < 2,0 | 80 | 6 |
| 2,1–2,5 | 60 | 8 |
| 2,6–3,0 | 40 | 12 |
| 3,1–3,5 | 28 | 18 |
| 3,6–5,0 | 20 | 25 |

Nota de rodapé declarada pelo dono: teto geral de 0,5 mEq/kg/h para suplementação IV de rotina. A última coluna é **vazão máxima do fluido (mL/kg/h)**, não teto de potássio; **dado da fonte não usado pelo sistema** (decisão do dono: não entra como alerta). A tabela inclui 5,0 na faixa 3,6–5,0; a P1 do dono bloqueia 5,0 (ressalva 7 do termo).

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
| Regra ou dado (o que conferir) | K⁺ do fluido-base somado ao KCl; aviso de infusões não somadas |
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
| Regra ou dado (o que conferir) | Na faixa K⁺ < 2,0 a calculadora mostra os 80 mEq/L da tabela, com aviso de que a concentração passa de 60 mEq/L e do risco em acesso periférico (decisão do dono, resposta "a"; não bloqueia) |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | DiBartola SP, de Morais HA |
| Título | "Disorders of Potassium: Hypokalemia and Hyperkalemia", cap. 5 |
| Obra ou periódico | in DiBartola SP (ed.), *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*, 4ª ed., Elsevier/Saunders, 2012 |
| Data/versão da publicação | 4ª ed., 2012 |
| URL primária ou identificador (ISBN, volume/número) | ISBN 978-1-4377-0654-3 (obra impressa; URL não informada, ressalva 6) |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | p. 107 (fundamento informado pelo dono: "orientam que a concentração geralmente fique em até 60 mEq/L pelo risco de dor e lesão venosa periférica") |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | não se aplica |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Fundamento informado pelo dono em 2026-12-03 (resposta "a" sobre K⁺ < 2,0); conferência deste trecho não declarada |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-HC-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-01` |
| Regra ou dado (o que conferir) | NaHCO₃ (mEq) = 0,3 × peso (kg) × déficit de base (mEq/L) |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-HC-BRYANT-2010` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Bryant S (org.) |
| Título | trecho sobre acidose metabólica no paciente em choque |
| Obra ou periódico | *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 |
| Data/versão da publicação | 1ª ed., 2010 |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência declarada no texto dele; página pendente |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono; página PENDENTE

### ELE-HC-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-02` |
| Regra ou dado (o que conferir) | Um quarto a metade do resultado (extremos 25% e 50%) |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-HC-BRYANT-2010` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Bryant S (org.) |
| Título | trecho sobre acidose metabólica no paciente em choque |
| Obra ou periódico | *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 |
| Data/versão da publicação | 1ª ed., 2010 |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência declarada no texto dele; página pendente |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono; página PENDENTE

### ELE-HC-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-03` |
| Regra ou dado (o que conferir) | Administrar lentamente; repetir a gasometria em 30 minutos |
| Origem da regra | fonte declarada pelo dono (item 6 da revisão) |
| sourceId | `SRC-ELE-HC-BRYANT-2010` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Instituição/autoria | Bryant S (org.) |
| Título | trecho sobre acidose metabólica no paciente em choque |
| Obra ou periódico | *Anesthesia for Veterinary Technicians*, 1ª ed., Wiley-Blackwell, 2010 |
| Data/versão da publicação | 1ª ed., 2010 |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente (vigência só com o `sourceSetVersion` definitivo, Onda D) |
| Status declarado pelo dono | Informada pelo dono; conferência declarada no texto dele; página pendente |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono; página PENDENTE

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
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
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
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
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
| Regra ou dado (o que conferir) | Avisos do cálcio (sinais clínicos; cálcio total → ionizado; ECG; só administração inicial) |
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
| Status declarado pelo dono | Informada pelo dono; "esta conferência documenta as decisões clínicas acima" |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono ("esta conferência documenta as decisões clínicas acima"); marcação formal PENDENTE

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
| Status declarado pelo dono | Informada pelo dono; "esta conferência documenta as decisões clínicas acima" |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: DECLARADA pelo dono ("esta conferência documenta as decisões clínicas acima"); marcação formal PENDENTE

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
