# 03 — Matriz de inputs, unidades canônicas, regras e bloqueios: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 3; plano §3 e §4; checklist §3 item 3)
- **Motor:** `eletrolitos-1.0.0` · **Fontes:** `eletrolitos-fontes-PENDENTE` · **Estado:** `blocked`
- **Contrato:** `ClinicalEngineResult<T>` (plano §4): `ok` traz `value`, `engineVersion`, `sourceSetVersion`, `reviewedRuleIds`; `blocked` traz só `reasonCode`, `userMessage`, `missingOrInvalidFields` (nenhum número de dose, resultado parcial ou valor anterior).
- Nenhum input, limite ou bloqueio foi criado por agente: cada linha cita a decisão do dono ou o código existente (`01-especificacao-clinica.md` §2).

## 1. Inputs por motor

"Limite de entrada" = limite que o navegador já impõe hoje e que o leitor do formulário preserva (`01` §5). O motor não repete esses limites (D-T1b, pendente do dono); o motor só recusa ausente, zero, negativo e não finito (D-T1a).

### Potássio (`calcularPotassio`)

| Input | Unidade canônica | Obrigatório | Limite de entrada (leitor) | No motor |
|---|---|---|---|---|
| `k` K⁺ sérico | mEq/L | sim | 0,5 a 8 | finito e > 0 |
| `w` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `fluidRate` taxa do fluido | mL/h | sim | 1 a 500 | finito e > 0 |
| `bagSize` frasco | mL | sim | 100, 250, 500 ou 1000 (lista) | finito e > 0 |
| `kclConc` concentração do KCl | mEq/mL | sim | 1,34 ou 2,56 (lista) | finito e > 0 |

Saída `ok` (valores brutos; unidade no nome ou no comentário do tipo): faixa (`row`), teto da faixa `tetoMeqKgH` (mEq/kg/h), `kclMeqPerBag` (mEq), `kclMlToAdd` (mL), `kclConcInBag` (mEq/mL), `deliveryRateMeqH` (mEq/h), `deliveryRatePerKg` (mEq/kg/h), `exceedsLimit`, `safeFluidRate` (Opção A, mL/h), `safeKclMlToAdd` (Opção B, mL), `avisos` (`ELE_K_AVISO_DIURESE_FUNCAO_RENAL`). Taxa por kg e taxa absoluta em campos distintos.

### Bicarbonato (`calcularBicarbonato`)

| Input | Unidade canônica | Obrigatório | Limite de entrada (leitor) | No motor |
|---|---|---|---|---|
| `hco3m` HCO₃⁻ medido | mEq/L | sim | 1 a 40 | finito e > 0 |
| `w` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `target` alvo | mEq/L | não (vazio = 14) | 8 a 24 | vazio (`null`) = 14; senão finito e > 0 |

Saída `ok`: `alvoMeqL`, `deficitMeq`, `dose25Meq`, `dose50Meq`, `volumeNaHCO3_84Ml` (brutos).

### Cálcio (`calcularCalcio`)

| Input | Unidade canônica | Obrigatório | Limite de entrada (leitor) | No motor |
|---|---|---|---|---|
| `product` produto | `gluconato` (10%) ou `cloreto` (10%) | sim | lista de 2 opções | outro valor bloqueia (`ELE_CA_PRODUTO_DESCONHECIDO`) |
| `w` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `dose` dose | mL/kg da solução a 10% | sim | 0,1 a 3 (os dois produtos) | finito e > 0 |

Saída `ok`: `produto`, `volumeMl`, `calcioElementarMg` (brutos), `tempoInfusao` (texto atual).

### Fósforo IV (`calcularFosforoIV`, Onda F)

| Input | Unidade canônica | Obrigatório | Limite de entrada (leitor) | No motor |
|---|---|---|---|---|
| `fosforoSericoMgDl` fósforo sérico | mg/dL | sim (resposta A) | só positivo (nenhum limite atual) | finito e > 0 |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |

Saída `ok` (Onda F): taxa por kg (0,02 mmol/kg/h) e taxa absoluta (mmol/h) em campos distintos, duração 6 h, total em mmol; nenhum produto, diluição nem mL (pergunta 8).

### Magnésio

Contido, fora do escopo (P4). Nenhum input, regra ou valor neste pacote.

## 2. Condições de `blocked`

| reasonCode | Condição | Regra | Origem | `userMessage` (estado no inventário do `01` §6) |
|---|---|---|---|---|
| `ELE_SUSPENSO` | estado do motor diferente de `pilot`/`released` (hoje `blocked`), para qualquer entrada, checado a cada chamada | ELE-GER-03 | plano §2 e §9; AC27 | TXT-GER-05 (proposta — PENDENTE) |
| `ELE_ENTRADA_INVALIDA` | input obrigatório ausente, zero, malformado (NaN), negativo ou não finito; alvo do bicarbonato digitado 0, negativo ou não finito; resultado não finito ou negativo (overflow); fósforo sérico ausente (Onda F) | ELE-GER-01 | D-T1a; plano §4 `:77` | TXT-GER-04 (proposta — PENDENTE) |
| `ELE_K_HIPERCALEMIA` | K⁺ ≥ 5,0 mEq/L, com todos os outros campos válidos | ELE-K-04 | P1 | TXT-K-08 (proposta — PENDENTE) |
| `ELE_HC_SEM_DEFICIT` | alvo ≤ HCO₃⁻ medido | ELE-HC-04 | decisão "como está"; código `:79` | TXT-HC-01 (mantido) |
| `ELE_CA_PRODUTO_DESCONHECIDO` | produto ausente ou diferente de `gluconato` e `cloreto` | ELE-CA-03 | D-T1a; plano §3 Cálcio | TXT-CA-05 (proposta — PENDENTE) |
| `ELE_P_SEM_CALCULO_IV` | 1,5 ≤ fósforo sérico < 3,0 mg/dL (Onda F) | ELE-P-03 | resposta A | TXT-P-02, orientação de via oral do dono (proposta — PENDENTE) |
| `ELE_P_SEM_REGRA` | fósforo sérico ≥ 3,0 mg/dL (Onda F) | ELE-P-04 | padrão até a pergunta 4 do dono | TXT-P-03, neutra, sem texto clínico (proposta — PENDENTE) |

Ordem de avaliação no motor: (1) estado (`ELE_SUSPENSO`); (2) entradas (`ELE_ENTRADA_INVALIDA`, lista todos os campos inválidos); (3) regras clínicas do módulo (`ELE_K_HIPERCALEMIA`, `ELE_HC_SEM_DEFICIT`, `ELE_CA_PRODUTO_DESCONHECIDO`, fósforo); (4) cálculo; (5) resultado não finito ou negativo vira `ELE_ENTRADA_INVALIDA`. Todos os caminhos de bloqueio são `blocked` sem número; a ordem só decide qual mensagem aparece.

## 3. Avisos (`warning`, não bloqueiam)

| Código | Quando | Regra | Origem | Texto |
|---|---|---|---|---|
| `ELE_K_AVISO_DIURESE_FUNCAO_RENAL` | junto de **toda** dose de potássio | ELE-K-05 | P2 ("só avisar") | TXT-K-09 (proposta — PENDENTE) |
| Avisos fixos do fósforo (4) | junto de todo resultado `ok` do fósforo (Onda F) | ELE-P-05 | resposta A (contraindicação "Só avisar", sem checkbox) | TXT-P-04 (proposta — PENDENTE) |

## 4. Divergências com o plano de revalidação (não corrigidas aqui; viram ressalvas no termo)

1. Potássio: o plano (§3 `:40`) bloqueia com função renal/diurese não avaliadas; o dono decidiu **só avisar** (P2).
2. Bicarbonato: o plano (§3 `:41`) exige gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio e causa provável; o dono decidiu **reativar como está**.
3. Cálcio: o plano (§3 `:42`) exige indicação, monitoramento e limite específico do produto; o dono decidiu **reativar como está**.
4. Potássio: o plano (§3 `:40`, K-06) exige bomba/monitoramento; não há esses inputs.
5. Fósforo: o plano (§3 `:43`) bloqueia sem função renal, cálcio, magnésio, unidade e plano de monitoramento; o dono exige só o fósforo medido e **só avisa** sobre oligúria/hipercalcemia.
6. Fontes: o plano (§6 `:184`) exige URL primária direta e checksum; as fontes informadas são livro e revista impressos, sem URL informada.
