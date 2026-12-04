# 03 — Matriz de inputs, unidades canônicas, regras e bloqueios: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 3; plano §3 e §4; checklist §3 item 3). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Complementos:** `HOMOL-001.2` (2026-12-04): campos e seletores novos, faixas de digitação com confirmação, BE com uma casa, fósforo com sinal recusado, diluição em dois campos ligados, códigos e avisos novos (`01` §2, ELE-K-09 a ELE-GER-05).
- **Motor:** `eletrolitos-1.2.2` · **Fontes:** `eletrolitos-fontes-PENDENTE` · **Estado:** `blocked`
- **Contrato:** `ClinicalEngineResult<T>` (plano §4; `web/src/lib/clinical/engine-result.ts`): `ok` traz `value`, `engineVersion`, `sourceSetVersion`, `reviewedRuleIds`; `blocked` traz só `reasonCode`, `userMessage`, `missingOrInvalidFields` (nenhum número de dose, resultado parcial ou valor anterior).
- **Código (Onda B):** `web/src/lib/reposicao-eletrolitica-calculator.ts` (`calcularPotassio` `:198`, `calcularBicarbonato` `:342`, `calcularCalcio` `:492`, `calcularFosforoIV` `:623`; mensagens de bloqueio em `ELETROLITOS_MENSAGENS`, iguais ao inventário do `01` §6); estado em `web/src/lib/clinical/eletrolitos-state.ts`; leitor do formulário em `web/src/lib/forms/eletrolitos-form.ts`. Cada linha abaixo é exercida por `web/tests/unit/homologacao-eletrolitos.test.ts`, `web/tests/unit/homologacao-eletrolitos-1-2.test.ts` e `web/tests/unit/eletrolitos-form.test.ts`. Catálogo de soluções, produtos e faixas: `web/src/lib/clinical/eletrolitos-produtos.ts`.
- Nenhum input, limite ou bloqueio foi criado por agente: cada linha cita a decisão do dono, o padrão conservador registrado na story ou o código existente (`01-especificacao-clinica.md` §2).

## 1. Inputs por módulo

"Limite no leitor" = limite que o navegador já impõe hoje e que o leitor do formulário preserva (`01` §5). O motor não repete esses limites (D-T1b, pendente do dono); o motor só recusa ausente, malformado, negativo, não finito e zero (exceto no K⁺ do fluido-base), por D-T1a. O leitor também recusa como malformado (mensagem existente) número com mais de 15 dígitos significativos ou que não volta sem perda ao decimal digitado (PARSE-ELE-01; `01` §5); não é limite clínico.

**Faixas de digitação com confirmação (ELE-GER-05, só no leitor; o motor não as conhece):** BE −30 a +30 mEq/L; cálcio ionizado 0,25 a 2,50 mmol/L; fósforo sérico 0,2 a 16,1 mg/dL; limites incluídos, comparação em decimal exato. O K⁺ do fluido-base **não tem faixa** desde a `eletrolitos-1.2.2` (revogação 3 da `HOMOL-001.2`, decisão do dono de 2026-12-04; o `TXT-GER-11` foi revogado). Fora da faixa o leitor recusa o campo com o pedido de conferência (`TXT-GER-10`) até a confirmação "Conferi o valor e a unidade" (checkbox, campo `<campo>Confirmado`) estar marcada; mudar o valor desfaz a marcação; o valor confirmado vai ao motor sem mudança.

### Potássio (`calcularPotassio`)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `k` K⁺ sérico | mEq/L | sim | 0,5 a 8 | finito e > 0 |
| `w` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `fluidRate` vazão do fluido | mL/h | sim | 1 a 500 | finito e > 0 |
| `bagSize` frasco | mL | sim (primeira opção vazia, "Escolha"; resposta 11) | 100, 250, 500 ou 1000 (lista); sem escolha → "Escolha uma das opções da lista" | finito e > 0 |
| `kclConc` concentração do KCl | mEq/mL | sim (primeira opção vazia, "Escolha"; resposta 11) | 1,34 ou 2,56 (lista); sem escolha → "Escolha uma das opções da lista" | finito e > 0 |
| `kFluidoBaseMeqL` K⁺ do fluido-base (rótulo "K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)") | mEq/L | sim (resposta 5 do dono); nasce vazio | 0 aceito; negativo e malformado recusados; **sem faixa nem confirmação desde a 1.2.2** (revogação 3) | finito e ≥ 0 (**0 válido**) |
| seletor "Solução-base" (ELE-K-09) | — | não (sem opção marcada) | só as cinco soluções da lista; escolher só **escreve** o K⁺ da solução no campo acima; editar o campo à mão limpa a escolha | **não chega ao motor** (o motor recebe só o número) |
| `fosfatoK` "O paciente recebe fosfato de potássio?" (ELE-K-10) | `nao`, `fosfato_potassio_vmg` ou `outro_produto` | sim (sem resposta marcada) | lista | ausente ou fora da lista → `ELE_ENTRADA_INVALIDA` |
| `fosfatoTaxaMmolH` taxa do fosfato VMG | mmol/h | só com `fosfato_potassio_vmg` | só positivo | finito e > 0 (`[DECISÃO DE DESENHO @po]` 8) |

Saída `ok` (valores brutos; unidade no nome do campo): faixa da tabela 5-2 (rótulo), `kclMeqL`, `kclMeqNoFrasco`, `kclMlAdicionar`, `kFluidoBaseMeqL`, `concTotalMeqL`, `doseMeqH`, `doseMeqKgH` (dose absoluta e por kg em campos distintos), `tetoMeqKgH` (0,5) e os códigos de aviso. Nenhuma opção de reajuste, nenhuma vazão máxima do fluido. Com o VMG, também `fosfato` (`taxaMmolH`, `kMeqH`, `kTotalMeqKgH`, `pesoKg`, `vazaoMlH`), e o teto inclui o K⁺ do fosfato (`01` §3).

### Bicarbonato (`calcularBicarbonato`)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `baseExcessMeqL` base excess, **com sinal** (como sai na gasometria) | mEq/L | sim | aceita "−" (U+2212) ou "-" (hífen) colado ao número; zero e positivo são lidos; **no máximo uma casa decimal** (mais casas recusadas, `TXT-GER-12`); faixa −30 a +30 com confirmação | finito; < 0 calcula com déficit = \|BE\|; zero (inclusive −0) ou positivo → `ELE_HC_BE_NAO_NEGATIVO` (resposta 6) |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `volumeFinalDose25Ml`, `volumeFinalDose50Ml` volume final total da dose diluída (ELE-HC-07) | mL | não (vazio = sem diluição) | ligado ao campo "volume de diluente adicionado" da mesma dose (volume final = volume exato da dose + diluente); **desde a 1.2.1 (DIL-ELE-01) vai ao motor só o lado que a pessoa editou por último** (a tela informa qual); só positivo | finito e > 0; menor que o volume exato da dose → `ELE_ENTRADA_INVALIDA` no campo (`TXT-GER-15`); igual aceito; junto com o diluente da mesma dose → `ELE_ENTRADA_INVALIDA` |
| `diluenteDose25Ml`, `diluenteDose50Ml` diluente adicionado à dose (ELE-HC-07, desde a 1.2.1) | mL | não (vazio = sem diluição) | só quando o diluente manda; leitor sem sinal (≥ 0); malformado recusado | finito e ≥ 0; **0 = sem diluição** (resposta do dono "1 sim", 2026-12-04), resultado idêntico ao sem diluição; > 0: o motor monta o volume final exato (volume exato da dose + diluente); negativo ou não finito → `ELE_ENTRADA_INVALIDA` |

Saída `ok`: `resultadoFormulaMeq` (bruto; exibido como **total, não dose**, `TXT-HC-07`, resposta 7), `dose25Meq`, `dose50Meq`, `volume8_4Ml` (total, 25% e 50% em mL da solução a 8,4%, ELE-HC-06), `deficitBaseMeqL`, `pesoKg` e, só com volume final informado, `diluicao25`/`diluicao50` (`volumeFinalMl`, `concentracaoMeqMl`); e os códigos de aviso. O total (100%) não tem diluição.

### Cálcio (`calcularCalcio`)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `especie` espécie | `cao` ou `gato` | sim (sem opção pré-marcada; resposta 11) | lista | ausente ou fora da lista → `ELE_ENTRADA_INVALIDA` |
| `apresentacao` apresentação | `gluconato_10` (gluconato de cálcio 10%) ou `cloreto_10` (cloreto de cálcio 10%) | sim (sem opção pré-marcada; resposta 11) | lista | ausente (sem escolha) → `ELE_ENTRADA_INVALIDA`; informada fora da lista → `ELE_CA_PRODUTO_DESCONHECIDO` |
| `caIonizado` cálcio ionizado medido | **mmol/L** (resposta 1) | sim | só positivo; faixa 0,25 a 2,50 com confirmação | finito e > 0; **sem corte** |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |
| `doseMlKg` dose da solução a 10% | mL/kg | sim | só positivo | finito e > 0; faixa por espécie e apresentação (`ELE-CA-03`), em decimal exato, bloqueia abaixo e acima (resposta 2) |

Saída `ok`: espécie, apresentação (sal e concentração), `caIonizado` como recebido e a unidade `mmol/L`, `doseMlKg`, `pesoKg`, a faixa aplicada, `volumeMl` (bruto em ponto flutuante; a tela mostra dose × peso em decimal exato com 2 casas truncadas, ELE-CA-06, resposta 3) e os códigos de aviso; só com gluconato 10%, `caElementarMg` (volume × 9,3 mg/mL, bruto; a tela parte do volume exato, ELE-CA-07). O cloreto não tem mg (pergunta 1 da `HOMOL-001.2`).

### Fósforo IV (`calcularFosforoIV`, implementado na Onda F)

| Input | Unidade canônica | Obrigatório | Limite no leitor | No motor |
|---|---|---|---|---|
| `fosforoSericoMgDl` fósforo sérico | mg/dL | sim (resposta A) | só positivo; valor com sinal (">16,1", "<0,2") recusado (`TXT-GER-13`); faixa 0,2 a 16,1 com confirmação | finito e > 0 |
| `produto` produto de fosfato (ELE-P-06) | `fosfato_potassio_vmg` | não (sem opção marcada) | lista | ausente, `null` ou vazio = sem produto; informado fora da lista → `ELE_ENTRADA_INVALIDA` |
| `volumeFinalMl` volume final total após diluição (ELE-P-08) | mL | não; só com produto | ligado ao campo "volume de diluente adicionado" (volume final = volume exato do produto + diluente); **desde a 1.2.1 (DIL-ELE-01) vai ao motor só o lado que a pessoa editou por último**; só positivo | finito e > 0; sem produto → `ELE_ENTRADA_INVALIDA`; menor que o volume exato do produto → `ELE_ENTRADA_INVALIDA` no campo; igual aceito; junto com `diluenteMl` → `ELE_ENTRADA_INVALIDA` |
| `diluenteMl` diluente adicionado (ELE-P-08, desde a 1.2.1) | mL | não; só com produto | só quando o diluente manda; leitor sem sinal (≥ 0); malformado recusado | finito e ≥ 0; sem produto → `ELE_ENTRADA_INVALIDA`; **0 = sem diluição** (resposta do dono "1 sim", 2026-12-04), resultado idêntico ao sem diluição; > 0: o motor monta o volume final exato (total ÷ 1,1 + diluente) |
| `pesoKg` peso | kg | sim | 0,5 a 200 | finito e > 0 |

Saída `ok`: taxa por kg (0,02 mmol/kg/h) e taxa absoluta (mmol/h) em campos distintos, duração 6 h, total em mmol, a faixa publicada 0,01 a 0,03 mmol/kg/h (só como referência do aviso) e os 4 códigos de aviso. Só com produto, também `produto` (`volumeMl`, `taxaMlH`, `kMeq`, `kMeqH` e, com volume final, `diluicao`: `volumeFinalMl`, `concentracaoMmolMl`, `taxaMlH`); sem produto, só os mmol. A taxa é sempre 0,02 mmol/kg/h (constante `FOSFORO_TAXA_MMOL_KG_H`); nenhuma entrada a altera.

### Magnésio

Contido, fora do escopo (P4). Nenhum input, regra ou valor neste pacote.

## 2. Condições de `blocked`

| reasonCode | Condição | Regra | Origem | `userMessage` (inventário do `01` §6) |
|---|---|---|---|---|
| `ELE_SUSPENSO` | estado do motor diferente de `pilot`/`released` (hoje `blocked`), para qualquer entrada, checado a cada chamada | ELE-GER-03 | plano §2 e §9; AC27 | TXT-GER-05 (proposta — PENDENTE) |
| `ELE_ENTRADA_INVALIDA` | input obrigatório ausente, malformado (NaN), negativo ou não finito; zero, exceto no K⁺ do fluido-base e no base excess; base excess ausente ou não finito (negativo é a entrada normal); seletor sem escolha (frasco, KCl, espécie, apresentação, pergunta do fosfato de potássio; resposta 11); espécie fora da lista; taxa do fosfato VMG ausente ou não positiva; produto de fosfato informado fora da lista; volume final não positivo, sem produto ou menor que o volume exato da dose; resultado não finito | ELE-GER-01, ELE-K-06, ELE-K-10, ELE-HC-04, ELE-HC-07, ELE-CA-01, ELE-CA-02, ELE-P-01, ELE-P-06, ELE-P-08 | D-T1a; plano §4 `:77`; resposta 5; resposta 6 | TXT-GER-04 (proposta — PENDENTE) |
| `ELE_K_HIPERCALEMIA` | K⁺ ≥ 5,0 mEq/L, com todos os outros campos válidos | ELE-K-04 | P1 | TXT-K-06 (proposta — PENDENTE) |
| `ELE_K_ACIMA_TETO` | K total (fluido-base + KCl, mais o K⁺ do fosfato VMG quando informado, ELE-K-10) > 0,5 mEq/kg/h, `>` estrito, em aritmética decimal exata sobre os valores digitados, antes de arredondar (igual a 0,5 não excede; `01` §3) | ELE-K-03, ELE-K-07, ELE-K-10 | revisão, item 1; resposta 4 do dono; resposta 5 da `HOMOL-001.2` | TXT-K-07 (proposta — PENDENTE) |
| `ELE_HC_BE_NAO_NEGATIVO` | base excess igual a zero (inclusive "−0") ou positivo, sinal decidido em decimal exato | ELE-HC-04 | resposta 6 do dono (código técnico novo) | TXT-HC-08 (proposta — PENDENTE) |
| `ELE_CA_DOSE_FORA_DA_FAIXA` | dose digitada abaixo do mínimo ou acima do máximo da faixa da espécie e apresentação | ELE-CA-03 | revisão, item 3; resposta 2 (abaixo e acima) | TXT-CA-09 (proposta — PENDENTE) |
| `ELE_CA_PRODUTO_PENDENTE` | cloreto de cálcio 10% no gato | ELE-CA-04 | revisão, item 3 | TXT-CA-10 (proposta — PENDENTE) |
| `ELE_CA_PRODUTO_DESCONHECIDO` | apresentação **informada** fora da lista (ausente é `ELE_ENTRADA_INVALIDA`) | ELE-CA-02 | D-T1a; revisão, item 3 | TXT-CA-11 (proposta — PENDENTE) |
| `ELE_P_SEM_CALCULO_IV` | 1,5 ≤ fósforo sérico < 3,0 mg/dL | ELE-P-03 | resposta A; resposta 9 da `HOMOL-001.2` (texto "de 1,5 a menos de 3,0 mg/dL") | TXT-P-02, orientação de via oral do dono (proposta — PENDENTE) |
| `ELE_P_SEM_CALCULO_IV_ACIMA` | fósforo sérico ≥ 3,0 mg/dL, inclusive 3,0 | ELE-P-04 | revisão, item 4 | TXT-P-03, mensagem exata do dono (aprovado (texto do dono, 2026-12-03)) |

Ordem de avaliação no motor: (1) estado (`ELE_SUSPENSO`); (2) entradas (`ELE_ENTRADA_INVALIDA`, lista todos os campos inválidos); (3) regras clínicas do módulo, nesta ordem: potássio `ELE_K_HIPERCALEMIA` e depois `ELE_K_ACIMA_TETO`; cálcio `ELE_CA_PRODUTO_DESCONHECIDO`, `ELE_CA_PRODUTO_PENDENTE` e depois `ELE_CA_DOSE_FORA_DA_FAIXA`; fósforo `ELE_P_SEM_CALCULO_IV_ACIMA` e `ELE_P_SEM_CALCULO_IV`; (4) cálculo; (5) resultado não finito vira `ELE_ENTRADA_INVALIDA`. Todos os bloqueios são `blocked` sem número; a ordem só decide qual mensagem aparece.

## 3. Avisos (`warning`, não bloqueiam)

| Código | Quando | Regra | Origem | Texto |
|---|---|---|---|---|
| `ELE_K_AVISO_DIURESE_FUNCAO_RENAL` | junto de **toda** dose de potássio | ELE-K-05 | P2 ("só avisar") | TXT-K-08 (proposta — PENDENTE) |
| `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` | junto de **toda** dose de potássio | ELE-K-06 | revisão, item 1; texto revisto na 1.2.0 (revogação 1 da `HOMOL-001.2`: só "outras infusões") | TXT-K-09 (proposta — PENDENTE) |
| `ELE_K_AVISO_TOTAL_INCOMPLETO_FOSFATO` | junto da dose de potássio com a resposta "Sim, outro produto ou concentração não identificada" | ELE-K-10 | material §2; `[DECISÃO DE DESENHO @po]` 12 | TXT-K-12 (proposta — PENDENTE) |
| `ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L` | junto da dose de potássio, em qualquer faixa, sempre que o K total na bolsa (KCl da faixa + K⁺ do fluido-base) > 60 mEq/L, comparação estrita em decimal exato (resposta 10) | ELE-K-08 | decisão do dono de 2026-12-03 (resposta 10, "Sempre que passar de 60"); decisão clínica do dono (2026-12-04, resposta "1 a"), sem fonte bibliográfica, com o texto atual | TXT-K-11 (texto aprovado pelo dono como decisão clínica dele em 2026-12-04; estado formal no 01 §6 segue o AC22 da `HOMOL-001.2`) |
| `ELE_HC_AVISO_FRACAO_LENTAMENTE` | junto de todo resultado do bicarbonato | ELE-HC-03 | revisão, item 2 ("um quarto a metade", administrar lentamente) | TXT-HC-05 (proposta — PENDENTE) |
| `ELE_HC_AVISO_GASOMETRIA_30_MIN` | junto de todo resultado do bicarbonato | ELE-HC-03 | revisão, item 2 | TXT-HC-06 (proposta — PENDENTE) |
| `ELE_CA_AVISO_INTERPRETAR_IONIZADO` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-05 (proposta — PENDENTE) |
| `ELE_CA_AVISO_CALCIO_TOTAL` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-06 (proposta — PENDENTE) |
| `ELE_CA_AVISO_TEMPO_INFUSAO` | junto de todo resultado `ok` do cálcio (gluconato cão e gato; cloreto cão); nunca em `blocked` | ELE-CA-08 | material §6; decisões do dono; resposta 10 | TXT-CA-12 (aprovado (texto do dono, 2026-12-03)) |
| `ELE_CA_AVISO_SO_ADMINISTRACAO_INICIAL` | junto de todo resultado do cálcio | ELE-CA-05 | revisão, item 3 | TXT-CA-08 (proposta — PENDENTE) |
| `ELE_P_AVISO_INDICACAO_CLINICA` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A | TXT-P-04 (proposta — PENDENTE) |
| `ELE_P_AVISO_FAIXA_PUBLICADA` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A | TXT-P-05 (proposta — PENDENTE) |
| `ELE_P_AVISO_NOVA_DOSAGEM_6H` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A | TXT-P-06 (proposta — PENDENTE) |
| `ELE_P_AVISO_CONTRAINDICACAO` | junto de todo resultado `ok` do fósforo | ELE-P-05 | resposta A (contraindicação "Só avisar", sem checkbox) | TXT-P-07 (proposta — PENDENTE) |
| (nota de tela, sem código do motor) | junto de todo resultado `ok` do fósforo com produto | ELE-P-07 | decisão "K⁺ do fosfato no teto" | TXT-P-08 (proposta — PENDENTE) |
| (aviso de tela, sem código do motor) | **sempre**: fixo fora dos painéis das abas (4 abas, todo estado do formulário) e dentro de todo cartão de resultado e de bloqueio; não dispensável | ELE-GER-04 | pedido do dono (2026-12-03; AC36) | TXT-GER-08 (proposta — PENDENTE) |

## 4. Divergências com o plano de revalidação (não corrigidas aqui; viram ressalvas no termo)

1. Potássio: o plano (§3 `:40`) bloqueia com função renal/diurese não avaliadas; P2 **só avisa**.
2. Bicarbonato: o plano (§3 `:41`) exige gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio e causa provável; a decisão usa o déficit de base da gasometria, sem data da amostra, perfusão, ventilação, sódio nem causa.
3. Cálcio: o plano (§3 `:42`) exige indicação, monitoramento e limite do produto; a decisão exige o cálcio ionizado **sem corte** (não julga a indicação), traz limites por espécie e produto e só **avisa** a monitorização eletrocardiográfica.
4. Potássio: o plano (§3 `:40`, K-06) exige bomba/monitoramento; não exigidos.
5. Fósforo: o plano (§3 `:43`) exige função renal, unidade, plano de monitoramento, cálcio e magnésio; a decisão exige só o fósforo medido e só avisa a contraindicação.
6. Fontes: o plano (§6 `:184`) exige URL primária e checksum; as fontes são impressas.
7. Potássio: a tabela 5-2 inclui 5,0 na faixa 3,6–5,0; P1 bloqueia 5,0.

O aviso `ELE_CA_AVISO_ECG` (`TXT-CA-07`) foi revogado na 1.2.0 (revogação 2 da `HOMOL-001.2`, `01` §7); o motor não o devolve mais.
