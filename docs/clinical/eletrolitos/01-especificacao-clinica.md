# 01 — Especificação clínica versionada: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 1; `clinical-engine-revalidation-plan.md` §11 item 1; checklist §3 item 1)
- **Motor:** `eletrolitos` · **Versão:** `eletrolitos-1.0.0` · **Conjunto de fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado:** `blocked` (página contida por `ClinicalReviewNotice` + `noindex`; nada em produção)
- **Redação técnica:** @dev (Dex), 2026-12-03, a partir das decisões do dono registradas na story e do código existente. **Nenhuma regra, valor, limite ou fonte foi criado por agente (Artigo IV).** Nenhum agente teve acesso às obras citadas.
- **Assinatura do dono:** PENDENTE (no termo, `08-termo-de-homologacao.md`).

## 1. Escopo

| Entra (motor `eletrolitos-1.0.0`) | Fica de fora |
|---|---|
| Potássio (K⁺): KCl no frasco, taxa entregue, teto graduado por faixa (P3), bloqueio K⁺ ≥ 5,0 mEq/L (P1), aviso fixo de diurese e função renal (P2) | **Magnésio:** contido, fora do escopo (P4 do dono). Sem regra nem valor neste pacote |
| Bicarbonato (HCO₃⁻): déficit, doses 25% e 50%, bloqueio alvo ≤ medido, "como está" | **Fósforo antigo** (0,045 mmol/kg/h, "grave"/"moderada"): **pendente de fonte, não oferecido** (resposta A) |
| Cálcio (Ca²⁺): volume e cálcio elementar por produto (gluconato 10% ou cloreto 10%), "como está" | **Fluidoterapia** e **Dieta renal**: contidas e intactas (P5) |
| Fósforo IV só com fósforo sérico < 1,5 mg/dL, 0,02 mmol/kg/h por 6 h (resposta A). Implementação na Onda F | Medida sérica de cálcio como gatilho (não existe no código; regra nova se o dono exigir) |

## 2. Regras (`ruleId`)

Cada regra cita a decisão do dono ou a fórmula/tabela do código **anterior** a esta story (`web/src/lib/reposicao-eletrolitica-calculator.ts` em `4b4dc69`, linhas entre parênteses). Fonte bibliográfica de cada regra: `02-registro-de-fontes.md` (conferência do dono PENDENTE).

| ruleId | Regra | Origem |
|---|---|---|
| ELE-K-01 | Faixa por K⁺ sérico: primeira linha da `K_TABLE` com `K⁺ < limite` (limite superior **exclusivo**: 2,0 cai em 2,0–2,5; 3,5 cai em manutenção). Limites 2,0 / 2,5 / 3,0 / 3,5 / 99 | Código `:19-25`, `:49` |
| ELE-K-02 | KCl da faixa por 250 mL (20 / 15 / 10 / 7 / 5 mEq) escalado ao frasco: `mEq = kcl250 × frasco / 250`; mL de KCl = mEq ÷ concentração do KCl (19,1% = 2,56; 10% = 1,34 mEq/mL) | Código `:28-31`, `:50-52` |
| ELE-K-03 | Teto de taxa de K⁺ **da faixa encontrada** (`maxRate` 0,50 / 0,25 / 0,15 / 0,10 / 0,05 mEq/kg/h), no lugar do teto único 0,5; "excede" = taxa entregue por kg **>** teto | Decisão do dono **P3**; coluna `maxRate` do código `:19-25` (antes não lida, `:55`) |
| ELE-K-04 | K⁺ ≥ 5,0 mEq/L: `blocked` (`ELE_K_HIPERCALEMIA`), sem nenhum número de dose | Decisão do dono **P1** |
| ELE-K-05 | Toda dose de potássio vem com aviso fixo de conferir diurese (ausência de oligúria/anúria) e função renal; **não bloqueia** | Decisão do dono **P2** |
| ELE-K-06 | Quando excede: Opção A (reduzir a taxa do fluido) = `teto × peso ÷ concentração no frasco`; Opção B (mL de KCl à taxa informada) = `teto × peso × (frasco ÷ taxa do fluido) ÷ concentração do KCl`, com o teto da faixa | Código `:56-58` com o teto de **P3** |
| ELE-HC-01 | Déficit = (alvo − HCO₃⁻ medido) × 0,3 × peso (mEq); volume de NaHCO₃ 8,4% = déficit (1 mEq/mL) | Decisão "bicarbonato como está"; código `:84`, `:90` |
| ELE-HC-02 | Alvo padrão 14 mEq/L quando o campo do alvo vem vazio | Decisão "como está"; código `:76` |
| ELE-HC-03 | Doses de 25% e 50% do déficit | Decisão "como está"; código `:88-89` |
| ELE-HC-04 | Alvo ≤ medido: `blocked` (`ELE_HC_SEM_DEFICIT`) com a mensagem atual | Decisão "como está"; código `:79-82` |
| ELE-CA-01 | Volume (mL) = dose (mL/kg) × peso | Decisão "cálcio como está"; código `:103` |
| ELE-CA-02 | Cálcio elementar (mg) = volume × 9,3 (gluconato 10%) ou × 27,2 (cloreto 10%) mg/mL; tempo de infusão por produto (texto atual) | Decisão "como está"; código `:104`, `:108-109` |
| ELE-CA-03 | Produto diferente de `gluconato` e `cloreto` (inclusive ausente): `blocked` (`ELE_CA_PRODUTO_DESCONHECIDO`); hoje usaria o fator do cloreto | D-T1a (técnica, plano §3 Cálcio e §4) |
| ELE-P-01 | Fósforo sérico (mg/dL) obrigatório; cálculo IV só com fósforo **< 1,5** mg/dL | Resposta A do dono |
| ELE-P-02 | Taxa 0,02 mmol/kg/h × peso por 6 h; total = 0,12 mmol/kg × peso; taxa por kg e taxa absoluta em campos distintos | Resposta A do dono |
| ELE-P-03 | 1,5 ≤ fósforo < 3,0 mg/dL: sem cálculo IV (`ELE_P_SEM_CALCULO_IV`); orientar considerar via oral; sem via oral, decisão clínica individual | Resposta A do dono |
| ELE-P-04 | Fósforo ≥ 3,0 mg/dL: sem cálculo (`ELE_P_SEM_REGRA`), mensagem neutra sem texto clínico | Padrão conservador até a pergunta 4 do dono |
| ELE-P-05 | Avisos fixos do fósforo junto de todo resultado: indicação clínica confirmada; faixa publicada 0,01–0,03 mmol/kg/h por 6 h e taxa individual como critério clínico; nova dosagem de P, Ca, K e Na após 6 h antes de continuar; contraindicação em oligúria/hipercalcemia **só como aviso** | Resposta A do dono |
| ELE-GER-01 | Entrada ausente, zero, malformada, negativa ou não finita, e resultado não finito: `blocked` (`ELE_ENTRADA_INVALIDA`) com o campo em `missingOrInvalidFields` | D-T1a (plano §4 `:77`) |
| ELE-GER-02 | O motor devolve valores **brutos**; o arredondamento é só da apresentação (seção 4) | Plano §4 `:78` |
| ELE-GER-03 | Estado do motor ≠ `pilot`/`released`: `blocked` (`ELE_SUSPENSO`) para qualquer entrada, checado a cada chamada | Plano §2 e §9 `:281`; AC27 |

Não existe regra para: magnésio; fósforo 0,045 / "grave" / "moderada"; produto, diluição ou mL do fosfato (pergunta 8); limite de dose de cálcio por produto (pergunta 3).

## 3. Ordem das operações e comparação com o teto (D-T2)

Potássio, nesta ordem e sobre os valores brutos (é a ordem do código atual, `:49-58`, trocando só o `0.5` pelo teto da faixa):

1. faixa = primeira linha da `K_TABLE` com `K⁺ < limite`;
2. `mEq no frasco = kcl250 × (frasco ÷ 250)`;
3. `mL de KCl = mEq no frasco ÷ concentração do KCl`;
4. `concentração no frasco (mEq/mL) = mEq no frasco ÷ frasco`;
5. `taxa entregue (mEq/h) = concentração no frasco × taxa do fluido`;
6. `taxa entregue por kg (mEq/kg/h) = taxa entregue ÷ peso`;
7. **excede = taxa entregue por kg > teto da faixa** (comparação **estrita**, sem tolerância; igual ao teto **não** excede);
8. Opção A = `(teto × peso) ÷ concentração no frasco` (mL/h);
9. Opção B = `(teto × peso × (frasco ÷ taxa do fluido)) ÷ concentração do KCl` (mL).

Nota técnica: a comparação em ponto flutuante é sensível (por exemplo `0,06 × 41,666… ÷ 10` dá `0,24999999999999994`). Os casos K15, K17, K19, K20 e K21 dão igualdade **exata** com esta ordem. Um erro de arredondamento para cima conta como "excede" (lado conservador). Uma tolerância (por exemplo 1e-9) **relaxaria** o teto e só entra com decisão do dono.

## 4. Arredondamento de apresentação (**proposta — PENDENTE** de assinatura)

São os arredondamentos **atuais** da tela/motor, movidos para a apresentação sem mudar o número exibido. Separador decimal na exibição: vírgula.

| Módulo | Valor | Regra atual | Origem |
|---|---|---|---|
| K⁺ | mL de KCl a adicionar | 2 casas (`toFixed(2)`) | componente `:160` |
| K⁺ | mEq de KCl no frasco | 1 casa (`toFixed(1)`) | componente `:161` |
| K⁺ | Concentração no frasco (mEq/L) | `× 1000`, 2 casas | componente `:162` |
| K⁺ | Taxa entregue (mEq/h) e por kg (mEq/kg/h) | 3 casas | componente `:129,150,163` |
| K⁺ | Opção A (mL/h) | arredonda **para baixo** (`Math.floor`) | componente `:136` |
| K⁺ | Opção B (mL) | 2 casas | componente `:141` |
| K⁺ | "Retirar X mL do frasco" | 1 casa | componente `:167` |
| HCO₃⁻ | Déficit, dose 25%, dose 50%, volume NaHCO₃ | 1 casa (`Math.round(x × 10) ÷ 10`), cada um a partir do déficit **bruto**; zeros à direita não aparecem | motor `:87-90` |
| Ca²⁺ | Volume (mL) | 1 casa | motor `:107` |
| Ca²⁺ | Cálcio elementar (mg) | inteiro, a partir do volume **bruto** | motor `:108` |
| P IV | Taxa (mmol/h) e total (mmol) | 2 casas (`Math.round(x × 100) ÷ 100`) | motor `:123` (Onda F) |

## 5. Limites de entrada preservados (leitor do formulário)

Hoje os campos são `type="number"` com `min`/`max` **sem** `noValidate` (componente `:89,92,95,208,211,214,274,277`), então o navegador já recusa o envio fora destes limites. O leitor novo (`web/src/lib/forms/eletrolitos-form.ts`) aplica **os mesmos** limites, inclusivos, com erro no campo (preservação; correção 1 do @po). Nenhum limite novo; mudar valores ou levá-los ao motor é decisão do dono (D-T1b, pergunta 6).

| Campo | Limite | Origem |
|---|---|---|
| K⁺ sérico (mEq/L) | 0,5 a 8 | `:89` |
| Peso (kg) | 0,5 a 200 | `:92,211,274` |
| Taxa do fluido (mL/h) | 1 a 500 | `:95` |
| HCO₃⁻ medido (mEq/L) | 1 a 40 | `:208` |
| HCO₃⁻ alvo (mEq/L) | 8 a 24 (vazio = 14) | `:214` |
| Dose de cálcio (mL/kg) | 0,1 a 3 (os dois produtos) | `:277` |
| Frasco (mL) e concentração do KCl | só as opções da lista (100/250/500/1000 mL; 1,34 ou 2,56 mEq/mL) | `<select>` `:98-110` |
| Fósforo sérico (mg/dL) | só valor positivo (não existe limite atual; nenhum inventado) | Onda F |

Para ciência do dono: o `step` dos campos (0,1 e 1) era granularidade de digitação, não regra clínica, e deixa de existir com a vírgula decimal. Com o alvo limitado a 8–24, o caso antigo "alvo digitado 0 vira 14" deixa de ser alcançável pela tela; no motor, alvo 0 passa a ser entrada inválida (D-T1a).

## 6. Inventário dos textos clínicos exibidos

Estados: `mantido` (a story manda manter), `removido`, `proposta — PENDENTE` (só vai ao ar com aprovação do dono; o guardrail AC28 impede a reativação com qualquer `proposta — PENDENTE`). Linhas do componente `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` em `4b4dc69`.

| ID | Texto (resumo fiel) | Onde | Estado |
|---|---|---|---|
| TXT-K-01 | "⛔ LIMITE ULTRAPASSADO — PROTOCOLO REAJUSTADO" | `:125` | removido (AC21) |
| TXT-K-02 | "…ultrapassando o limite máximo absoluto de 0,5 mEq/kg/h. Duas opções seguras:" | `:130-131` | removido (AC21) |
| TXT-K-03 | "✅ Protocolo seguro — x mEq/kg/h (limite: 0,5 mEq/kg/h)" | `:150` | removido (AC21) |
| TXT-K-04 | "Limite absoluto: 0,5 mEq/kg/h — nunca ultrapassar. ECG contínuo e ionograma a cada 4–6h. Nunca administrar KCl puro IV direto (parada cardíaca)." | `:172-173` | proposta — PENDENTE (o "0,5 absoluto" sai por P3; o restante só com aprovação; pergunta 5) |
| TXT-K-05 | "Opção A — reduzir taxa de infusão" / "Opção B — reduzir KCl no frasco" | `:135,140` | proposta — PENDENTE |
| TXT-K-06 | "Retirar x mL do frasco antes de adicionar o KCl para manter o volume total… O volume de KCl adicionado deve ser descontado do volume total de fluido prescrito." | `:166-168` | proposta — PENDENTE |
| TXT-K-07 | Dica "KCl 19,1% = padrão das ampolas hospitalares brasileiras"; dica "Taxa total prescrita na fluidoterapia" | `:94,105` | proposta — PENDENTE |
| TXT-K-08 | **Novo (P1):** "K⁺ sérico igual ou acima de 5,0 mEq/L: a calculadora não calcula suplementação de potássio para este valor." (`userMessage` de `ELE_K_HIPERCALEMIA`) | motor | proposta — PENDENTE |
| TXT-K-09 | **Novo (P2), palavras do dono:** "Antes de administrar potássio, confira a diurese (ausência de oligúria/anúria) e a função renal do paciente." | interface (Onda C) | proposta — PENDENTE |
| TXT-K-10 | **Novo (P3):** "Dentro do teto da faixa (x mEq/kg/h)" e "Acima do teto da faixa (x mEq/kg/h): ajuste uma das opções" | interface (Onda C) | proposta — PENDENTE |
| TXT-HC-01 | "HCO₃⁻ medido (x mEq/L) já está no alvo ou acima dele (y mEq/L). Não há déficit a repor — reavalie a indicação com o veterinário responsável." | motor `:81` | mantido (AC15) |
| TXT-HC-02 | "Indicação: pH < 7,1 ou HCO₃⁻ < 12 mEq/L. Administrar 25–50% da dose em 2–4h, depois reavalie. NaHCO₃ 8,4% = 1 mEq/mL. Diluir em SG 5% ou NaCl 0,45%. Risco de alcalose rebote e hipocalemia — monitorizar ionograma." | `:238-239` | proposta — PENDENTE (pergunta 5; o cálculo não depende dele) |
| TXT-HC-03 | Dica do alvo "Padrão: 14 mEq/L (não normalizar totalmente)"; rótulos "Dose 25% (2h)" e "Dose 50% (4h)" | `:213,234-235` | proposta — PENDENTE |
| TXT-CA-01 | Tempo de infusão "10–20 min (hipocalcemia) / 5–15 min (hipercalemia)" e "10–20 min (apenas IV central)" | motor `:109` | mantido (AC15) |
| TXT-CA-02 | Dica de dose "Gluconato: 0,5–1,5 mL/kg \| CaCl₂: 0,1–0,2 mL/kg" | `:276` | proposta — PENDENTE (pergunta 3) |
| TXT-CA-03 | "Monitorização de ECG obrigatória durante infusão. Bradicardia ou alteração no traçado: interromper imediatamente. CaCl₂ é mais potente (~3×) e causa necrose tecidual grave se extravasar — apenas IV central." | `:294-295` | proposta — PENDENTE |
| TXT-CA-04 | Opções do produto "Gluconato de Ca 10% (9,3 mg Ca/mL)" e "Cloreto de Ca 10% (27,2 mg Ca/mL) — IV central" | `:269-270` | proposta — PENDENTE |
| TXT-CA-05 | **Novo:** "Produto de cálcio não reconhecido. Escolha gluconato de cálcio 10% ou cloreto de cálcio 10%." (`ELE_CA_PRODUTO_DESCONHECIDO`) | motor | proposta — PENDENTE |
| TXT-P-01 | Opções "Moderada (1,0–2,0 mg/dL) — 0,01–0,03 mmol/kg/h" e "Grave (< 1,0 mg/dL) — 0,03–0,06 mmol/kg/h"; aviso "Diluir KH₂PO₄…" | `:327-328,346-347` | removido (resposta A; vão para o arquivo contido, não montado) |
| TXT-P-02 | **Novo (resposta A):** mensagem de `ELE_P_SEM_CALCULO_IV`: "Fósforo sérico de 1,5 a 3,0 mg/dL: sem cálculo IV automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual." | motor (Onda F) | proposta — PENDENTE |
| TXT-P-03 | **Novo (padrão, pergunta 4):** mensagem neutra de `ELE_P_SEM_REGRA`: "Sem cálculo para este valor." | motor (Onda F) | proposta — PENDENTE |
| TXT-P-04 | **Novo (resposta A), 4 avisos fixos:** indicação clínica confirmada; faixa publicada 0,01 a 0,03 mmol/kg/h por 6 h e taxa individual como critério clínico; nova dosagem de fósforo, cálcio, potássio e sódio após as 6 h antes de decidir pela continuidade; contraindicação em paciente oligúrico ou hipercalcêmico | interface (Onda F) | proposta — PENDENTE |
| TXT-MG-01 | Opções "Cão — 0,75–1,0 mEq/kg/dia", "Gato — 0,15–0,3 mEq/kg/dia" e o aviso do MgSO₄ | `:376-377,398-399` | removido (P4: magnésio contido) |
| TXT-MG-02 | **Novo:** "Magnésio não está disponível nesta versão: permanece em revisão clínica." | interface (Onda C) | proposta — PENDENTE (sem aprovação, sai) |
| TXT-GER-01 | Disclaimer "Ferramenta de suporte clínico. Reavalie sempre os eletrólitos séricos antes, durante e após a reposição. A prescrição final é responsabilidade do médico veterinário assistente." | `:459-465` | proposta — PENDENTE |
| TXT-GER-02 | CTA "Registre no prontuário digital — Lab Evolution… Acessar Lab" | `:468-475` | proposta — PENDENTE (nenhuma integração é criada) |
| TXT-GER-03 | Lista "Referências Científicas" (`REFS`: DiBartola 2012, Kogika e de Morais 2017, Dhupa 1995, Schermerhorn 2014, Hopper e Epstein 2012) | `:409-415,480-497` | proposta — PENDENTE (não é fonte de regra; proposta: substituir pelas fontes conferidas do artefato 2) |
| TXT-GER-04 | **Novo:** "Entrada ausente ou inválida. Confira os campos indicados." (`ELE_ENTRADA_INVALIDA`) | motor | proposta — PENDENTE |
| TXT-GER-05 | **Novo:** "Calculadora indisponível: em revisão clínica." (`ELE_SUSPENSO`) | motor | proposta — PENDENTE |
| TXT-GER-06 | **Novo:** "Resultado não é válido" (erro de campo malformado; mesmas palavras da decisão do dono para a IRIS, `ira-form.ts:53-54`) e as mensagens de limite do leitor | leitor do formulário | proposta — PENDENTE |

## 7. Delta em relação ao comportamento antigo (AC14)

Preenchido na Onda B a partir de `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts`, que roda os 39 + 15 + 13 casos antigos de potássio, bicarbonato e cálcio (linha de base congelada `web/tests/unit/support/characterization/eletrolitos.cases.ts`, não editada) contra o motor novo. Todo caso que muda tem de estar numa classe (P1, P3 ou D-T1a); caso sem classe reprova o teste.

_(Onda B: ver a tabela abaixo quando preenchida.)_

## 8. Assinatura

O dono assina esta especificação no termo (`08-termo-de-homologacao.md`). Toda mudança de fórmula, tabela, coeficiente, limite, fonte ou arredondamento exige nova `engineVersion` (plano §6).
