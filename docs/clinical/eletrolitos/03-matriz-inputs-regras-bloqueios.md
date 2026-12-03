# 03 — Matriz de inputs, unidades canônicas, regras e bloqueios: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 3; plano §3 e §4; checklist §3 item 3). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Motor:** `eletrolitos-1.1.0` · **Fontes:** `eletrolitos-fontes-PENDENTE` · **Estado:** `blocked`
- **Contrato:** `ClinicalEngineResult<T>` (plano §4; `web/src/lib/clinical/engine-result.ts`): `ok` traz `value`, `engineVersion`, `sourceSetVersion`, `reviewedRuleIds`; `blocked` traz só `reasonCode`, `userMessage`, `missingOrInvalidFields` (nenhum número de dose, resultado parcial ou valor anterior).
- **Código (Onda B):** `web/src/lib/reposicao-eletrolitica-calculator.ts` (`calcularPotassio` `:137`, `calcularBicarbonato` `:225`, `calcularCalcio` `:317`, `calcularFosforoIV` `:395`; mensagens de bloqueio em `ELETROLITOS_MENSAGENS`, iguais ao inventário do `01` §6); estado em `web/src/lib/clinical/eletrolitos-state.ts`; leitor do formulário em `web/src/lib/forms/eletrolitos-form.ts`. Cada linha abaixo é exercida por `web/tests/unit/homologacao-eletrolitos.test.ts` e `web/tests/unit/eletrolitos-form.test.ts`.
- Nenhum input, limite ou bloqueio foi criado por agente: cada linha cita a decisão do dono, o padrão conservador registrado na story ou o código existente (`01-especificacao-clinica.md` §2).

## 1. Inputs por módulo

"Limite no leitor" = limite que o navegador já impõe hoje e que o leitor do formulário preserva (`01` §5). O motor não repete esses limites (D-T1b, pendente do dono); o motor só recusa ausente, malformado, negativo, não finito e zero (exceto no K⁺ do fluido-base), por D-T1a. O leitor também recusa como malformado (mensagem existente) número com mais de 15 dígitos significativos ou que não volta sem perda ao decimal digitado (PARSE-ELE-01; `01` §5); não é limite clínico.

### Potássio (`calcularPotassio`)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `k` K⁺ sérico | mEq/L | sim | 0,5 a 8 | finito e > 0 |
| `w` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `fluidRate` vazão do fluido | mL/h | sim | 1 a 500 | finito e > 0 |
| `bagSize` frasco | mL | sim (primeira opção vazia, "Escolha"; resposta 11) | 100, 250, 500 ou 1000 (lista); sem escolha → "Escolha uma das opções da lista" | finito e > 0 |
| `kclConc` concentração do KCl | mEq/mL | sim (primeira opção vazia, "Escolha"; resposta 11) | 1,34 ou 2,56 (lista); sem escolha → "Escolha uma das opções da lista" | finito e > 0 |
| `kFluidoBaseMeqL` K⁺ do fluido-base | mEq/L | sim (resposta 5 do dono) | 0 aceito; sem limite superior | finito e ≥ 0 (**0 válido**) |

Saída `ok` (valores brutos; unidade no nome do campo): faixa da tabela 5-2 (rótulo), `kclMeqL`, `kclMeqNoFrasco`, `kclMlAdicionar`, `kFluidoBaseMeqL`, `concTotalMeqL`, `doseMeqH`, `doseMeqKgH` (dose absoluta e por kg em campos distintos), `tetoMeqKgH` (0,5) e os códigos de aviso. Nenhuma opção de reajuste, nenhuma vazão máxima do fluido.

### Bicarbonato (`calcularBicarbonato`)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `baseExcessMeqL` base excess, **com sinal** (como sai na gasometria) | mEq/L | sim | aceita "−" (U+2212) ou "-" (hífen) colado ao número; zero e positivo são lidos; sem limite | finito; < 0 calcula com déficit = \|BE\|; zero (inclusive −0) ou positivo → `ELE_HC_BE_NAO_NEGATIVO` (resposta 6) |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |

Saída `ok`: `resultadoFormulaMeq` (bruto; exibido como **total, não dose**, `TXT-HC-07`, resposta 7), `dose25Meq`, `dose50Meq` e os códigos de aviso. **Nenhum mL** de NaHCO₃ (`HOMOL-001.2`).

### Cálcio (`calcularCalcio`)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `especie` espécie | `cao` ou `gato` | sim (sem opção pré-marcada; resposta 11) | lista | ausente ou fora da lista → `ELE_ENTRADA_INVALIDA` |
| `apresentacao` apresentação | `gluconato_10` (gluconato de cálcio 10%) ou `cloreto_10` (cloreto de cálcio 10%) | sim (sem opção pré-marcada; resposta 11) | lista | ausente (sem escolha) → `ELE_ENTRADA_INVALIDA`; informada fora da lista → `ELE_CA_PRODUTO_DESCONHECIDO` |
| `caIonizado` cálcio ionizado medido | **mmol/L** (resposta 1) | sim | só positivo | finito e > 0; **sem corte** |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `doseMlKg` dose da solução a 10% | mL/kg | sim | só positivo | finito e > 0; faixa por espécie e apresentação (`ELE-CA-03`), em decimal exato, bloqueia abaixo e acima (resposta 2) |

Saída `ok`: espécie, apresentação (sal e concentração), `caIonizado` como recebido e a unidade `mmol/L`, `doseMlKg`, `pesoKg`, a faixa aplicada, `volumeMl` (bruto em ponto flutuante; a tela mostra dose × peso em decimal exato com 2 casas truncadas, ELE-CA-06, resposta 3) e os códigos de aviso. Sem cálcio elementar (`HOMOL-001.2`).

### Fósforo IV (`calcularFosforoIV`, implementado na Onda F)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `fosforoSericoMgDl` fósforo sérico | mg/dL | sim (resposta A) | só positivo | finito e > 0 |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |

Saída `ok`: taxa por kg (0,02 mmol/kg/h) e taxa absoluta (mmol/h) em campos distintos, duração 6 h, total em mmol, a faixa publicada 0,01 a 0,03 mmol/kg/h (só como referência do aviso) e os 4 códigos de aviso; nenhum produto, diluição nem mL (resposta 9; dado PENDENTE DO DONO, `HOMOL-001.2`). A taxa é sempre 0,02 mmol/kg/h (constante `FOSFORO_TAXA_MMOL_KG_H`); nenhuma entrada a altera.

### Magnésio

Contido, fora do escopo (P4). Nenhum input, regra ou valor neste pacote.

## 2. Condições de `blocked`

| reasonCode | Condição | Regra | Origem | `userMessage` (inventário do `01` §6) |
|---|---|---|---|---|
| `ELE_SUSPENSO` | estado do motor diferente de `pilot`/`released` (hoje `blocked`), para qualquer entrada, checado a cada chamada | ELE-GER-03 | plano §2 e §9; AC27 | TXT-GER-05 (proposta — PENDENTE) |
| `ELE_ENTRADA_INVALIDA` | input obrigatório ausente, malformado (NaN), negativo ou não finito; zero, exceto no K⁺ do fluido-base e no base excess; base excess ausente ou não finito (negativo é a entrada normal); seletor sem escolha (frasco, KCl, espécie, apresentação; resposta 11); espécie fora da lista; resultado não finito | ELE-GER-01, ELE-K-06, ELE-HC-04, ELE-CA-01, ELE-CA-02, ELE-P-01 | D-T1a; plano §4 `:77`; resposta 5; resposta 6 | TXT-GER-04 (proposta — PENDENTE) |
| `ELE_K_HIPERCALEMIA` | K⁺ ≥ 5,0 mEq/L, com todos os outros campos válidos | ELE-K-04 | P1 | TXT-K-06 (proposta — PENDENTE) |
| `ELE_K_ACIMA_TETO` | K total (fluido-base + KCl) > 0,5 mEq/kg/h, `>` estrito, em aritmética decimal exata sobre os valores digitados, antes de arredondar (igual a 0,5 não excede; `01` §3) | ELE-K-03, ELE-K-07 | revisão, item 1; resposta 4 do dono | TXT-K-07 (proposta — PENDENTE) |
| `ELE_HC_BE_NAO_NEGATIVO` | base excess igual a zero (inclusive "−0") ou positivo, sinal decidido em decimal exato | ELE-HC-04 | resposta 6 do dono (código técnico novo) | TXT-HC-08 (proposta — PENDENTE) |
| `ELE_CA_DOSE_FORA_DA_FAIXA` | dose digitada abaixo do mínimo ou acima do máximo da faixa da espécie e apresentação | ELE-CA-03 | revisão, item 3; resposta 2 (abaixo e acima) | TXT-CA-09 (proposta — PENDENTE) |
| `ELE_CA_PRODUTO_PENDENTE` | cloreto de cálcio 10% no gato | ELE-CA-04 | revisão, item 3 | TXT-CA-10 (proposta — PENDENTE) |
| `ELE_CA_PRODUTO_DESCONHECIDO` | apresentação **informada** fora da lista (ausente é `ELE_ENTRADA_INVALIDA`) | ELE-CA-02 | D-T1a; revisão, item 3 | TXT-CA-11 (proposta — PENDENTE) |
| `ELE_P_SEM_CALCULO_IV` | 1,5 ≤ fósforo sérico < 3,0 mg/dL | ELE-P-03 | resposta A | TXT-P-02, orientação de via oral do dono (proposta — PENDENTE) |
| `ELE_P_SEM_CALCULO_IV_ACIMA` | fósforo sérico ≥ 3,0 mg/dL, inclusive 3,0 | ELE-P-04 | revisão, item 4 | TXT-P-03, mensagem exata do dono (aprovado (texto do dono, 2026-12-03)) |

Ordem de avaliação no motor: (1) estado (`ELE_SUSPENSO`); (2) entradas (`ELE_ENTRADA_INVALIDA`, lista todos os campos inválidos); (3) regras clínicas do módulo, nesta ordem: potássio `ELE_K_HIPERCALEMIA` e depois `ELE_K_ACIMA_TETO`; cálcio `ELE_CA_PRODUTO_DESCONHECIDO`, `ELE_CA_PRODUTO_PENDENTE` e depois `ELE_CA_DOSE_FORA_DA_FAIXA`; fósforo `ELE_P_SEM_CALCULO_IV_ACIMA` e `ELE_P_SEM_CALCULO_IV`; (4) cálculo; (5) resultado não finito vira `ELE_ENTRADA_INVALIDA`. Todos os bloqueios são `blocked` sem número; a ordem só decide qual mensagem aparece.

## 3. Avisos (`warning`, não bloqueiam)

| Código | Quando | Regra | Origem | Texto |
|---|---|---|---|---|
| `ELE_K_AVISO_DIURESE_FUNCAO_RENAL` | junto de **toda** dose de potássio | ELE-K-05 | P2 ("só avisar") | TXT-K-08 (proposta — PENDENTE) |
| `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` | junto de **toda** dose de potássio | ELE-K-06 | revisão, item 1 | TXT-K-09 (proposta — PENDENTE) |
| `ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L` | junto da dose de potássio, em qualquer faixa, sempre que o K total na bolsa (KCl da faixa + K⁺ do fluido-base) > 60 mEq/L, comparação estrita em decimal exato (resposta 10) | ELE-K-08 | decisão do dono de 2026-12-03 (resposta 10, "Sempre que passar de 60") | TXT-K-11 (proposta — PENDENTE) |
| `ELE_HC_AVISO_FRACAO_LENTAMENTE` | junto de todo resultado do bicarbonato | ELE-HC-03 | revisão, item 2 ("um quarto a metade", administrar lentamente) | TXT-HC-05 (proposta — PENDENTE) |
| `ELE_HC_AVISO_GASOMETRIA_30_MIN` | junto de todo resultado do bicarbonato | ELE-HC-03 | revisão, item 2 | TXT-HC-06 (proposta — PENDENTE) |
| `ELE_CA_AVISO_INTERPRETAR_IONIZADO` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-05 (proposta — PENDENTE) |
| `ELE_CA_AVISO_CALCIO_TOTAL` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-06 (proposta — PENDENTE) |
| `ELE_CA_AVISO_ECG` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-07 (proposta — PENDENTE) |
| `ELE_CA_AVISO_SO_ADMINISTRACAO_INICIAL` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-08 (proposta — PENDENTE) |
| `ELE_P_AVISO_INDICACAO_CLINICA` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A | TXT-P-04 (proposta — PENDENTE) |
| `ELE_P_AVISO_FAIXA_PUBLICADA` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A | TXT-P-05 (proposta — PENDENTE) |
| `ELE_P_AVISO_NOVA_DOSAGEM_6H` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A | TXT-P-06 (proposta — PENDENTE) |
| `ELE_P_AVISO_CONTRAINDICACAO` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A (contraindicação "Só avisar", sem checkbox) | TXT-P-07 (proposta — PENDENTE) |
| (aviso de tela, sem código do motor) | **sempre**: fixo fora dos painéis das abas (4 abas, todo estado do formulário) e dentro de todo cartão de resultado e de bloqueio; não dispensável | ELE-GER-04 | pedido do dono (2026-12-03; AC36) | TXT-GER-08 (proposta — PENDENTE) |

## 4. Divergências com o plano de revalidação (não corrigidas aqui; viram ressalvas no termo)

1. Potássio: o plano (§3 `:40`) bloqueia com função renal/diurese não avaliadas; P2 **só avisa**.
2. Bicarbonato: o plano (§3 `:41`) exige gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio e causa provável; a decisão usa o déficit de base da gasometria, sem data da amostra, perfusão, ventilação, sódio nem causa.
3. Cálcio: o plano (§3 `:42`) exige indicação, monitoramento e limite do produto; a decisão exige o cálcio ionizado **sem corte** (não julga a indicação), traz limites por espécie e produto e só **avisa** a monitorização eletrocardiográfica.
4. Potássio: o plano (§3 `:40`, K-06) exige bomba/monitoramento; não exigidos.
5. Fósforo: o plano (§3 `:43`) exige função renal, unidade, plano de monitoramento, cálcio e magnésio; a decisão exige só o fósforo medido e só avisa a contraindicação.
6. Fontes: o plano (§6 `:184`) exige URL primária e checksum; as fontes são impressas.
7. Potássio: a tabela 5-2 inclui 5,0 na faixa 3,6–5,0; P1 bloqueia 5,0.
