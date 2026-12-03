# 02 — Registro imutável de fontes: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 2; plano de revalidação §6; checklist §3 item 2)
- **Motor:** `eletrolitos-1.0.0` · **`sourceSetVersion`:** `eletrolitos-fontes-PENDENTE` (só recebe identificador definitivo na Onda D, depois da conferência do dono)
- **Status de todas as fontes:** informada pelo dono; conferência pessoal nas obras PENDENTE. Resposta do dono (2026-12-03) à pergunta se já conferiu: **"Ainda vou conferir"**.
- **Nenhum agente teve acesso às obras.** Os campos informados pelo dono foram transcritos literalmente da resposta B registrada na story; os demais ficam com `[PREENCHER — DONO]`, que só o dono preenche. Nenhum campo com esse marcador pode ser preenchido por agente (teste `web/tests/unit/homologacao-eletrolitos-docs.test.ts`).
- **Não são fonte de regra:** as referências da lista "Referências Científicas" do componente atual (`ReposicaoEletroliticaCalculator.tsx:409-415`) não são copiadas aqui e continuam sem valor de fonte homologada.
- **Como o dono marca a conferência:** trocar `Conferência do dono: PENDENTE` por `Conferência do dono: CONFERIDA em AAAA-MM-DD` e preencher os campos `[PREENCHER — DONO]` (ou registrar no termo a ressalva "fonte impressa, sem link"; pergunta 2).

## Fontes informadas pelo dono (resposta B, 2026-12-03)

| sourceId | Autoria | Título | Obra | Organizador | Edição | Editora | Ano | Páginas |
|---|---|---|---|---|---|---|---|---|
| `SRC-ELE-K-DIBARTOLA-2012-CAP5` | S. P. DiBartola e H. A. de Morais | cap. 5 "Disorders of Potassium: Hypokalemia and Hyperkalemia" | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice* | Stephen P. DiBartola | 4ª ed. | Elsevier/Saunders | 2012 | pp. 92–119 |
| `SRC-ELE-HC-DIBARTOLA-2012-CAP10` | S. P. DiBartola | cap. 10 "Metabolic Acid-Base Disorders" | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice* | Stephen P. DiBartola | 4ª ed. | Elsevier/Saunders | 2012 | pp. 253–286 |
| `SRC-ELE-CA-SCHENCK-2012-CAP6` | P. A. Schenck, D. J. Chew, L. A. Nagode e T. J. Rosol | cap. 6 "Disorders of Calcium: Hypercalcemia and Hypocalcemia" | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice* | Stephen P. DiBartola | 4ª ed. | Elsevier/Saunders | 2012 | pp. 120–194 |
| `SRC-ELE-P-VISSERTHOOFT-2005` | K. Visser 't Hooft, K. J. Drobatz e C. R. Ward | "Hypophosphatemia" | *Compendium* (periódico) | não se aplica (artigo) | dezembro de 2005 | não informada | 2005 | p. 908 |

- Fósforo: Fonte direta, segundo o dono, de "< 1,5 mg/dL → 0,01–0,03 mmol/kg/h IV por 6 h". **Contexto informado pelo dono, não fonte de regra:** o livro de DiBartola descreve um intervalo IV mais amplo (0,01 a 0,06 mmol/kg/h), sem associar 0,045 a um corte sérico.
- Potássio: Citada também pelo dono, **citada, incompleta**: reprodução da escala na tabela 5 das diretrizes australianas de 2024 sobre paralisia por carrapato (sem título nem autores). Observação do dono: ela **distingue a concentração de K adicionada ao fluido da velocidade máxima de infusão do fluido**, o que importa ao comparar as unidades do código (ver `06-matriz-rastreabilidade.md`).

## Uma entrada por regra

### ELE-K-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-01` |
| Regra no sistema (o que conferir) | Faixa por K⁺ sérico (`K⁺ < limite`, limite superior exclusivo): 2,0 / 2,5 / 3,0 / 3,5 |
| Origem da regra | fonte informada pelo dono para este eletrólito |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola e H. A. de Morais |
| Título (informado pelo dono) | cap. 5 "Disorders of Potassium: Hypokalemia and Hyperkalemia" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 92–119; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-K-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-02` |
| Regra no sistema (o que conferir) | KCl da faixa por 250 mL (20 / 15 / 10 / 7 / 5 mEq) escalado ao frasco; KCl 19,1% = 2,56 e 10% = 1,34 mEq/mL |
| Origem da regra | fonte informada pelo dono para este eletrólito |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola e H. A. de Morais |
| Título (informado pelo dono) | cap. 5 "Disorders of Potassium: Hypokalemia and Hyperkalemia" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 92–119; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-K-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-03` |
| Regra no sistema (o que conferir) | Teto de taxa de K⁺ por faixa: 0,50 / 0,25 / 0,15 / 0,10 / 0,05 mEq/kg/h |
| Origem da regra | decisão do dono P3 (2026-12-03): tetos graduados já presentes na `K_TABLE` |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola e H. A. de Morais |
| Título (informado pelo dono) | cap. 5 "Disorders of Potassium: Hypokalemia and Hyperkalemia" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 92–119; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-K-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-04` |
| Regra no sistema (o que conferir) | Bloqueio sem dose a partir de K⁺ ≥ 5,0 mEq/L |
| Origem da regra | decisão do dono P1 (2026-12-03); nenhuma fonte bibliográfica informada para este corte |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-K-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-05` |
| Regra no sistema (o que conferir) | Aviso fixo de conferir diurese (ausência de oligúria/anúria) e função renal; não bloqueia |
| Origem da regra | decisão do dono P2 (2026-12-03) |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-K-06

| Campo | Valor |
|---|---|
| ruleId | `ELE-K-06` |
| Regra no sistema (o que conferir) | Opções A (reduzir a taxa do fluido) e B (reduzir o KCl no frasco) calculadas com o teto da faixa |
| Origem da regra | fórmulas do código (`:56-58`) com o teto da decisão P3 |
| sourceId | `SRC-ELE-K-DIBARTOLA-2012-CAP5` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola e H. A. de Morais |
| Título (informado pelo dono) | cap. 5 "Disorders of Potassium: Hypokalemia and Hyperkalemia" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 92–119; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-HC-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-01` |
| Regra no sistema (o que conferir) | Déficit = (alvo − HCO₃⁻ medido) × 0,3 × peso; NaHCO₃ 8,4% = 1 mEq/mL |
| Origem da regra | decisão do dono: bicarbonato "como está" |
| sourceId | `SRC-ELE-HC-DIBARTOLA-2012-CAP10` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola |
| Título (informado pelo dono) | cap. 10 "Metabolic Acid-Base Disorders" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 253–286; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-HC-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-02` |
| Regra no sistema (o que conferir) | Alvo padrão 14 mEq/L quando o campo vem vazio |
| Origem da regra | decisão do dono: bicarbonato "como está" |
| sourceId | `SRC-ELE-HC-DIBARTOLA-2012-CAP10` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola |
| Título (informado pelo dono) | cap. 10 "Metabolic Acid-Base Disorders" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 253–286; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-HC-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-03` |
| Regra no sistema (o que conferir) | Doses de 25% e 50% do déficit |
| Origem da regra | decisão do dono: bicarbonato "como está" |
| sourceId | `SRC-ELE-HC-DIBARTOLA-2012-CAP10` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola |
| Título (informado pelo dono) | cap. 10 "Metabolic Acid-Base Disorders" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 253–286; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-HC-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-HC-04` |
| Regra no sistema (o que conferir) | Bloqueio quando alvo ≤ medido |
| Origem da regra | decisão do dono: bicarbonato "como está" (bloqueio já existente no código, `:79`) |
| sourceId | `SRC-ELE-HC-DIBARTOLA-2012-CAP10` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | S. P. DiBartola |
| Título (informado pelo dono) | cap. 10 "Metabolic Acid-Base Disorders" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 253–286; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-CA-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-01` |
| Regra no sistema (o que conferir) | Volume (mL) = dose (mL/kg) × peso, solução a 10% |
| Origem da regra | decisão do dono: cálcio "como está" |
| sourceId | `SRC-ELE-CA-SCHENCK-2012-CAP6` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | P. A. Schenck, D. J. Chew, L. A. Nagode e T. J. Rosol |
| Título (informado pelo dono) | cap. 6 "Disorders of Calcium: Hypercalcemia and Hypocalcemia" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 120–194; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-CA-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-02` |
| Regra no sistema (o que conferir) | Cálcio elementar: gluconato 10% = 9,3 mg/mL; cloreto 10% = 27,2 mg/mL; tempos de infusão por produto |
| Origem da regra | decisão do dono: cálcio "como está" |
| sourceId | `SRC-ELE-CA-SCHENCK-2012-CAP6` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | P. A. Schenck, D. J. Chew, L. A. Nagode e T. J. Rosol |
| Título (informado pelo dono) | cap. 6 "Disorders of Calcium: Hypercalcemia and Hypocalcemia" |
| Obra ou periódico (informado pelo dono) | *Fluid, Electrolyte, and Acid-Base Disorders in Small Animal Practice*; org. Stephen P. DiBartola; 4ª ed.; Elsevier/Saunders; 2012 |
| Páginas ou local informados pelo dono | pp. 120–194; não informada (capítulo inteiro) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-CA-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-CA-03` |
| Regra no sistema (o que conferir) | Produto de cálcio não reconhecido bloqueia |
| Origem da regra | regra técnica do contrato (D-T1a; plano de revalidação §3 Cálcio e §4); sem fonte clínica |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-P-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-01` |
| Regra no sistema (o que conferir) | Fósforo sérico obrigatório; cálculo IV só com fósforo < 1,5 mg/dL, após confirmação da indicação clínica |
| Origem da regra | resposta A do dono (2026-12-03) |
| sourceId | `SRC-ELE-P-VISSERTHOOFT-2005` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | K. Visser 't Hooft, K. J. Drobatz e C. R. Ward |
| Título (informado pelo dono) | "Hypophosphatemia" |
| Obra ou periódico (informado pelo dono) | *Compendium* (periódico); org. não se aplica (artigo); dezembro de 2005; não informada; 2005 |
| Páginas ou local informados pelo dono | p. 908; figura 2, p. 908, e seção de recomendações (informado pelo dono) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-P-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-02` |
| Regra no sistema (o que conferir) | Taxa 0,02 mmol/kg/h por 6 h (total 0,12 mmol/kg), escolha de protocolo dentro da faixa publicada 0,01–0,03 mmol/kg/h por 6 h |
| Origem da regra | resposta A do dono (2026-12-03) |
| sourceId | `SRC-ELE-P-VISSERTHOOFT-2005` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | K. Visser 't Hooft, K. J. Drobatz e C. R. Ward |
| Título (informado pelo dono) | "Hypophosphatemia" |
| Obra ou periódico (informado pelo dono) | *Compendium* (periódico); org. não se aplica (artigo); dezembro de 2005; não informada; 2005 |
| Páginas ou local informados pelo dono | p. 908; figura 2, p. 908, e seção de recomendações (informado pelo dono) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-P-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-03` |
| Regra no sistema (o que conferir) | 1,5 a 3,0 mg/dL: sem cálculo IV automático; considerar via oral; sem via oral, decisão clínica individual |
| Origem da regra | decisão do dono (resposta A, 2026-12-03) |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-P-04

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-04` |
| Regra no sistema (o que conferir) | Fósforo ≥ 3,0 mg/dL: sem cálculo, mensagem neutra |
| Origem da regra | padrão conservador desta story; **pendente do dono** (pergunta 4) |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-P-05

| Campo | Valor |
|---|---|
| ruleId | `ELE-P-05` |
| Regra no sistema (o que conferir) | Avisos fixos: indicação clínica; faixa 0,01–0,03 e critério individual; nova dosagem de P, Ca, K e Na após 6 h; contraindicação em oligúria/hipercalcemia só como aviso |
| Origem da regra | decisão do dono (resposta A, 2026-12-03; contraindicação "Só avisar") |
| sourceId | `SRC-ELE-P-VISSERTHOOFT-2005` |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| Autoria (informada pelo dono) | K. Visser 't Hooft, K. J. Drobatz e C. R. Ward |
| Título (informado pelo dono) | "Hypophosphatemia" |
| Obra ou periódico (informado pelo dono) | *Compendium* (periódico); org. não se aplica (artigo); dezembro de 2005; não informada; 2005 |
| Páginas ou local informados pelo dono | p. 908; figura 2, p. 908, e seção de recomendações (informado pelo dono) |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-GER-01

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-01` |
| Regra no sistema (o que conferir) | Entrada ausente, zero, malformada, negativa ou não finita bloqueia |
| Origem da regra | regra técnica do contrato (D-T1a; plano §4); sem fonte clínica |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-GER-02

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-02` |
| Regra no sistema (o que conferir) | Motor devolve valores brutos; arredondamento só na apresentação |
| Origem da regra | regra técnica do contrato (plano §4); o arredondamento em si é proposta a assinar (artefato 1 §4) |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

### ELE-GER-03

| Campo | Valor |
|---|---|
| ruleId | `ELE-GER-03` |
| Regra no sistema (o que conferir) | Estado do motor diferente de piloto/liberado bloqueia tudo |
| Origem da regra | regra técnica (plano §2 e §9); sem fonte clínica |
| sourceId | nenhuma fonte bibliográfica informada |
| sourceSetVersion | `eletrolitos-fontes-PENDENTE` |
| URL primária ou identificador (ISBN, volume/número) | [PREENCHER — DONO] |
| Data de acesso (ISO 8601) | [PREENCHER — DONO] |
| Página, seção ou tabela exata da regra | [PREENCHER — DONO] |
| Regra ou dado extraído da obra | [PREENCHER — DONO] |
| Unidade exatamente como publicada | [PREENCHER — DONO] |
| Método de conversão, se houver | [PREENCHER — DONO] |
| País, espécie, produto e apresentação | [PREENCHER — DONO] |
| Identificador do artefato verificado ou checksum | [PREENCHER — DONO] |
| Aprovador (Clínico e Administrador) e data | [PREENCHER — DONO] |
| Próxima revisão | [PREENCHER — DONO] |
| Estado da fonte | pendente |
| Status | informada pelo dono; conferência pessoal nas obras PENDENTE |
| Nota | nenhum agente teve acesso às obras |

Conferência do dono: PENDENTE

