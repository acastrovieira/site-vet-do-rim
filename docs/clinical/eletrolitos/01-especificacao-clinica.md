# 01 — Especificação clínica versionada: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 1; `clinical-engine-revalidation-plan.md` §11 item 1; checklist §3 item 1). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)", que prevalece sobre as decisões anteriores.
- **Complementos:** `HOMOL-001.2` (2026-12-04): lista de soluções-base, fosfato VMG em mL e mL/h com diluição, K⁺ do fosfato no teto, cálcio elementar do gluconato, NaHCO₃ 8,4% em mL com diluição por dose, faixas de digitação com confirmação, BE com uma casa, `TXT-P-02` novo, tempo de infusão do cálcio e saída do `TXT-CA-07`. Nada foi criado por agente: cada valor vem do material do dono de 2026-12-03 (`material-do-dono-2026-12-03-complementos-e-fontes.md`) e das respostas e decisões dele registradas na story.
- **Motor:** `eletrolitos` · **Versão:** `eletrolitos-1.2.1` · **Conjunto de fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado:** `blocked` (página contida por `ClinicalReviewNotice` + `noindex`; nada em produção)
- **Redação técnica:** @dev (Dex), 2026-12-03, a partir das decisões do dono registradas na story e do código existente. **Nenhuma regra, valor, limite ou fonte foi criado por agente (Artigo IV).** Nenhum agente teve acesso às obras citadas; o status de cada fonte é o que o dono declarou (`02-registro-de-fontes.md`).
- **Assinatura do dono:** PENDENTE (no termo, `08-termo-de-homologacao.md`).

## 0. Histórico de versões (AC11)

| Versão | Situação | O que mudou |
|---|---|---|
| `eletrolitos-1.0.0` | **rascunho, nunca assinado nem publicado** | primeira redação do motor novo (Ondas B, C e F) |
| `eletrolitos-1.1.0` | **nunca assinada** (substituída pela 1.2.0 antes da assinatura) | veredito do teto em aritmética decimal exata (CLIN-ELE-01) e leitura sem perda (PARSE-ELE-01); respostas finais do dono de 2026-12-03 (Onda E) |
| `eletrolitos-1.2.0` | **nunca assinada** (substituída pela 1.2.1 antes da assinatura; decisão do @po, 2026-12-04; `HOMOL-001.2`) | complementos com o dado do dono: ELE-K-09, ELE-K-10, ELE-HC-06, ELE-HC-07, ELE-CA-07, ELE-CA-08, ELE-P-06, ELE-P-07, ELE-P-08 e ELE-GER-05; `TXT-K-09` e `TXT-P-02` reescritos; `TXT-CA-07` revogado (§7); nenhum valor esperado dos 88 golden mudou (impacto no 04) |
| `eletrolitos-1.2.1` | **versão a assinar** (`HOMOL-001.2`, `*apply-qa-fixes` do @dev, 2026-12-04; achado DIL-ELE-01 do QA) | ELE-P-08 e ELE-HC-07: com o diluente no comando, o motor recebe o diluente e monta o volume final **exato** (volume exato da dose + diluente), em vez do volume final truncado em 2 casas; diluente 0 = sem diluição (resposta do dono "1 sim", 2026-12-04); volume final e diluente da mesma dose juntos = entrada inválida. Nenhum valor esperado dos 88 golden nem dos 63 candidatos da 1.2.0 mudou; 7 candidatos novos (DL06–DL09, HD09–HD11) |

Regra: toda mudança de regra, veredito, fórmula, tabela, coeficiente, limite, faixa, fonte, aviso, texto clínico ou arredondamento gera nova `engineVersion` **antes** da assinatura; o dono assina uma versão específica; mudança depois de assinada exige nova assinatura.

## 1. Escopo

| Entra (motor `eletrolitos-1.2.0`) | Fica de fora |
|---|---|
| **Potássio (K⁺):** KCl pela tabela 5-2 (p. 107) declarada pelo dono, no frasco principal; teto **único** de 0,5 mEq/kg/h sobre o K total (K⁺ do fluido-base + KCl), antes do arredondamento; bloqueio K⁺ ≥ 5,0 mEq/L (P1); aviso fixo de diurese e função renal (P2); lista de soluções-base que preenche o K⁺ do fluido-base (ELE-K-09); pergunta obrigatória sobre fosfato de potássio, com o K⁺ do fosfato VMG somado no teto (ELE-K-10); aviso de que outras infusões simultâneas não estão somadas; aviso de concentração final de K⁺ acima de 60 mEq/L e do risco em acesso periférico sempre que o K total na bolsa (KCl + fluido-base) passa de 60 mEq/L, em qualquer faixa (resposta 10); acima do teto, bloqueio sem números (resposta 4) | **Magnésio:** contido, fora do escopo (P4). Sem regra nem valor neste pacote |
| **Bicarbonato (HCO₃⁻):** o campo recebe o base excess **com sinal**, como sai na gasometria; BE negativo → déficit de base = \|BE\|; zero ou positivo bloqueia (resposta 6); NaHCO₃ = 0,3 × peso × déficit de base; extremos 25% e 50% e o total da fórmula (100%), identificado como total e não como dose (resposta 7); o sistema não escolhe a fração; volume da solução a **8,4%** em mL para a faixa e para o total (ELE-HC-06); diluição opcional de cada dose (ELE-HC-07) | **Fósforo 0,045 mmol/kg/h ("grave"):** pendente de fonte, não oferecido (resposta A) |
| **Cálcio (Ca²⁺):** dose IV **inicial** por espécie e apresentação (gluconato de cálcio 10% cão e gato; cloreto de cálcio 10% cão); fora da faixa bloqueia nos dois sentidos (resposta 2); cálcio ionizado obrigatório, em **mmol/L** (resposta 1), sem corte; volume = dose × peso exibido com **2 casas truncadas** (resposta 3); mg de cálcio elementar só do **gluconato** (ELE-CA-07); texto de tempo de infusão do BSAVA (ELE-CA-08) | **Cloreto de cálcio 10% no gato:** pendente, não calcular |
| **Fósforo IV** só com fósforo sérico < 1,5 mg/dL, a 0,02 mmol/kg/h por 6 h (resposta A); com o produto VMG escolhido, volume e taxa em mL e mL/h, K⁺ fornecido e diluição opcional (ELE-P-06 a ELE-P-08) | **Cálcio elementar do cloreto de cálcio 10%** e **Plasma-Lyte 148:** ocultos até a referência completa (pergunta 1 da `HOMOL-001.2`); **opções de reajuste do potássio:** não exibidas (resposta 4: bloqueia sem números) |
| **Faixas de digitação** do BE, cálcio ionizado, fósforo sérico e K⁺ do fluido-base: fora delas, a tela só calcula com a confirmação marcada (ELE-GER-05) | **Reposição subsequente de cálcio** (inclusive infusão contínua): não calculada |
| | **Qualquer regra de diluição** (quando diluir, qual diluente, proporção): não existe; o veterinário informa a diluição feita |
| | **Bomba separada de potássio:** `HOMOL-001.1` (story seguinte, decisão do dono) |
| | **Fluidoterapia** e **Dieta renal:** contidas e intactas (P5) |

## 2. Regras (`ruleId`)

Cada regra cita a decisão do dono (item da revisão de 2026-12-03, P1, P2, P5, resposta A) ou a fórmula/constante do código **anterior** a esta story (`web/src/lib/reposicao-eletrolitica-calculator.ts` em `4b4dc69`, hoje `web/src/lib/reposicao-eletrolitica-legado.ts`, linhas entre parênteses). Fonte bibliográfica e status de conferência: `02-registro-de-fontes.md`. Código e testes de cada regra: `06-matriz-rastreabilidade.md`.

| ruleId | Regra | Origem |
|---|---|---|
| ELE-K-01 | Faixa por K⁺ sérico pela tabela 5-2: primeira faixa com `K⁺ < limite superior exclusivo` (2,0 / 2,5 / 3,0 / 3,5 / 5,0). **Fronteira ↓:** o valor de fronteira vai para a faixa de menor suplementação (2,0 → 60; 2,5 → 40; 3,0 → 28; 3,5 → 20 mEq/L); valores entre faixas impressas (por exemplo 2,05) caem na faixa cujo limite inferior é a fronteira. A fronteira ↓ é **decisão de implementação do dono** | Revisão, item 1 (tabela 5-2, "Fronteira ↓, sem alerta"); critério `k < limite` do código antigo (`:49`) |
| ELE-K-02 | KCl da faixa em mEq/L (80 / 60 / 40 / 28 / 20), escalado ao frasco: `mEq no frasco = kclMeqL × frasco (mL) ÷ 1000`; `mL de KCl = mEq no frasco ÷ concentração do KCl` (19,1% = 2,56 mEq/mL; 10% = 1,34 mEq/mL) | Revisão, item 1 (coluna "mEq de KCl por L"; equivalência com 20 / 15 / 10 / 7 / 5 mEq por 250 mL conferida pelo @po); concentrações do KCl do código (`:28-31`, **sem fonte declarada**, pergunta 7a da lista vigente) |
| ELE-K-03 | Teto **único** de 0,5 mEq/kg/h sobre o K total (K⁺ do fluido-base + KCl), comparado com `>` estrito sobre o valor **bruto**, antes de qualquer arredondamento (ordem em §3) | Revisão, item 1 (nota de rodapé da tabela 5-2; fórmula do dono: dose por kg = concentração × vazão ÷ 1000) |
| ELE-K-04 | K⁺ ≥ 5,0 mEq/L: `blocked` (`ELE_K_HIPERCALEMIA`), sem nenhum número de dose, inclusive com todos os outros campos válidos | Decisão do dono **P1** |
| ELE-K-05 | Toda dose de potássio vem com aviso fixo de conferir a diurese (ausência de oligúria/anúria) e a função renal; **não bloqueia** | Decisão do dono **P2** |
| ELE-K-06 | K⁺ do fluido-base (mEq/L) obrigatório, **0 válido**; negativo, ausente ou não finito → `ELE_ENTRADA_INVALIDA`; sem limite no motor (a faixa de digitação é do ELE-GER-05). Aviso fixo de que **outras infusões simultâneas** não estão somadas (`TXT-K-09`). **Desde a 1.2.0** o fosfato de potássio saiu deste aviso: entra no teto pelo ELE-K-10 (revogação 1 da `HOMOL-001.2`, §7) | Revisão, item 1 (resposta "KCl + fluido-base"); resposta 5 do dono; resposta 5 da `HOMOL-001.2` ("entra na soma") |
| ELE-K-07 | K total acima do teto: `blocked` (`ELE_K_ACIMA_TETO`), **sem nenhum número** de dose, KCl ou K total e sem opções de reajuste; a mensagem informa que o esquema passa de 0,5 mEq/kg/h e pede revisão da vazão ou da dose (`TXT-K-07`); nenhuma menção a infusão separada (`HOMOL-001.1`) | **Decisão do dono, resposta 4** ("Bloqueia sem números", 2026-12-03) |
| ELE-K-08 | Aviso (não bloqueio) de concentração final de K⁺ acima de 60 mEq/L e do risco em acesso periférico **sempre que o K⁺ final na bolsa (KCl da faixa + K⁺ do fluido-base) > 60 mEq/L**, comparação **estrita** (60 exato não avisa), em **aritmética decimal exata** (§3), em **qualquer faixa** de K⁺ sérico; não muda o cálculo nem o teto; bloqueio nunca carrega aviso | **Resposta 10 do dono** ("Sempre que passar de 60", 2026-12-03), que revoga o padrão da pergunta 16 ("só na faixa < 2,0"); origem anterior: resposta "a" à pergunta sobre K⁺ < 2,0; fundamento informado pelo dono: DiBartola e de Morais, p. 107 (marcação do trecho pendente) |
| ELE-K-09 | Lista "Solução-base", sem opção marcada, com o K⁺ da **bolsa original, antes de qualquer adição**: Cloreto de sódio 0,9% (Fresenius Kabi Brasil) 0 mEq/L; Glicose 5% em água (Fresenius Kabi Brasil) 0; Glicofisiológica, glicose 5% + NaCl 0,9% (Fresenius Kabi Brasil) 0; Ringer simples (Fresenius Kabi Brasil) 4,0; Ringer com lactato (Fresenius Kabi Brasil) 4,0. Escolher só **preenche** o campo do ELE-K-06 (o motor recebe só o número); digitar um fluido fora da lista continua possível; editar o campo à mão limpa a escolha. Plasma-Lyte 148 fica fora (referência incompleta) | Material §1; resposta 3 aos pontos e confirmação posterior; resposta 5 da rodada final; `[AUTO-DECISION]` 4 do @sm |
| ELE-K-10 | Pergunta obrigatória, sem resposta marcada: "O paciente recebe fosfato de potássio?" ("Não"; "Sim, fosfato de potássio VMG"; "Sim, outro produto ou concentração não identificada"). Com o **VMG**, a taxa do fosfato em **mmol/h** é obrigatória e positiva; K⁺ do fosfato (mEq/h) = taxa ÷ 1,1 × 2; o teto passa a ser **(KCl + K⁺ base) × vazão ÷ 1000 + K⁺ do fosfato > 0,5 × peso**, estrito, em decimal exato; no `ok`, duas linhas novas (K⁺ do fosfato e K⁺ total com o fosfato). Com **outro produto**, a taxa não é pedida, o teto usa só a bolsa e aparece o aviso de total de K⁺ incompleto (`TXT-K-12`). Com **"Não"**, o resultado é o da 1.1.0. Sem resposta → `ELE_ENTRADA_INVALIDA` (`fosfatoK`) | Resposta 5 da `HOMOL-001.2` ("entra na soma"); decisão "K⁺ do fosfato no teto" (forma a); material §2; `[DECISÃO DE DESENHO @po]` 8, 11 e 12 |
| ELE-HC-01 | NaHCO₃ (mEq) = 0,3 × peso (kg) × déficit de base (mEq/L), com déficit de base = \|BE\| (ELE-HC-04) | Revisão, item 2 ("Déficit de base (Bryant)"); resposta 6 |
| ELE-HC-02 | Mostra os extremos 25% e 50% do resultado ("um quarto a metade", "de X a Y mEq"); o sistema **não escolhe** a fração | Revisão, item 2 |
| ELE-HC-03 | Avisos fixos: "um quarto a metade", administrar lentamente; repetir a gasometria em 30 minutos | Revisão, item 2 |
| ELE-HC-04 | Base excess (mEq/L) **obrigatório e com sinal**, como sai na gasometria (o leitor aceita "−" U+2212 e "-" hífen): BE negativo → déficit de base = \|BE\|; BE **zero (inclusive "−0") ou positivo** → `blocked` (`ELE_HC_BE_NAO_NEGATIVO`), sem número; o sinal é decidido em aritmética decimal exata; ausente ou não finito → `ELE_ENTRADA_INVALIDA` | **Resposta 6 do dono** ("BE com sinal", 2026-12-03); D-T1a |
| ELE-HC-05 | O total da fórmula (100%) é exibido **identificado como total, não como dose** (`TXT-HC-07`), separado dos extremos, com 1 casa (§4) | **Resposta 7 do dono** (2026-12-03) |
| ELE-HC-06 | Solução **sempre 8,4%**, sem seletor, **1 mEq/mL**: mL = mEq ÷ 1. A faixa de 25% a 50% aparece em mL em linha própria ("Volume a aspirar da solução a 8,4%", `TXT-HC-09`) e o total (100%) em mL em **outra** linha, rotulada como total e não como dose (`TXT-UI-53`); 2 casas truncadas, a partir do valor exato (0,3 × peso × déficit × fração) | Material §4; resposta 7 da `HOMOL-001.2` ("bicarbonato sempre 8,4%"); resposta 7 da rodada final; decisão do dono de 2026-12-04 ("aparece o total e as faixas tb descrito separadas") |
| ELE-HC-07 | Diluição **opcional de cada dose indicada** (25% e 50%; o total não tem diluição), em dois campos ligados: volume final total (mL) e volume de diluente adicionado (mL), com volume final = volume exato da dose + diluente; o motor recebe só o volume final. Preenchido: concentração da dose diluída = mEq da dose ÷ volume final (mEq/mL, 3 casas truncadas) e o volume a administrar = volume final. Volume final menor que o volume da dose → `ELE_ENTRADA_INVALIDA` no campo, sem número; igual é aceito. Nenhuma regra de diluição | Decisões do dono de 2026-12-04 ("Diluição do bicarbonato", "correção do dono" e "dois campos ligados", fim do material) |
| ELE-CA-01 | Cálcio ionizado medido **obrigatório**, em **mmol/L** (`CALCIO_IONIZADO_UNIDADE`); o sistema não julga o valor (sem corte), só o exibe como digitado, com a unidade | Revisão, item 3 ("Obrigatório, sem corte"); **resposta 1 do dono** (mmol/L, 2026-12-03) |
| ELE-CA-02 | Espécie (cão, gato) e apresentação (gluconato de cálcio 10%, cloreto de cálcio 10%) obrigatórias; espécie ausente (sem escolha) ou fora da lista → `ELE_ENTRADA_INVALIDA`; apresentação **ausente** (sem escolha) → `ELE_ENTRADA_INVALIDA` com o campo; apresentação **informada** fora da lista → `ELE_CA_PRODUTO_DESCONHECIDO`; a saída identifica sal e concentração | Revisão, item 3 ("passa a exigir espécie"; "a dose identifica o sal e a concentração"); D-T1a; **resposta 11** (seletor sem escolha) |
| ELE-CA-03 | Dose IV inicial dentro da faixa da espécie e apresentação (mL/kg): gluconato 10% cão 0,5–1,5; gluconato 10% gato 1,0–1,5; cloreto 10% cão 0,05–0,10. Comparação na dose digitada, sem arredondar, limites inclusivos, em aritmética decimal exata; fora da faixa (abaixo **ou** acima) → `ELE_CA_DOSE_FORA_DA_FAIXA`. Volume (mL) = dose × peso | Revisão, item 3 (tabela da p. 60 informada pelo dono); **resposta 2 do dono** (bloqueia nos dois sentidos) |
| ELE-CA-04 | Cloreto de cálcio 10% no gato: pendente, não calcular (`ELE_CA_PRODUTO_PENDENTE`) | Revisão, item 3 |
| ELE-CA-05 | Avisos fixos: interpretar o cálcio ionizado com os sinais clínicos; cálcio total baixo isolado deve levar à avaliação do ionizado, especialmente com alteração de proteínas plasmáticas; os limites valem só para a administração inicial (a reposição subsequente não é calculada). O aviso de ECG (`TXT-CA-07`) saiu na 1.2.0 (revogação 2, §7) | Revisão, item 3; decisão do dono de 2026-12-04 ("Deixa o só o texto do bsava") |
| ELE-CA-06 | Volume exibido com **2 casas decimais fixas, TRUNCADO** (nunca para cima), calculado em aritmética decimal exata a partir da dose e do peso digitados (nunca `Math.floor` sobre o ponto flutuante); por isso nenhum volume exibido corresponde a dose acima do limite | **Resposta 3 do dono** (2026-12-03; exemplo do dono: 0,256 → 0,25) |
| ELE-CA-07 | Só com **gluconato de cálcio 10%** (cão ou gato): mg de cálcio elementar = **volume exato** (dose × peso, antes do truncamento) × **9,3 mg/mL**, "mg de Ca elementar", 2 casas truncadas (2 mL → 18,60 mg; 2,645 mL → 24,59 mg). O 0,465 mEq/mL não é saída. Cloreto: sem mg (referência incompleta, pergunta 1) | Material §3; resposta 6 da `HOMOL-001.2` ("usa o volume exato"); resposta 8 da rodada final |
| ELE-CA-08 | No `ok` com gluconato 10% (cão ou gato) ou cloreto 10% (cão), o cartão mostra, literal: "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente." (`TXT-CA-12`, `ELE_CA_AVISO_TEMPO_INFUSAO`); nunca em `blocked` | Material §6; decisões do dono sobre o tempo de infusão; resposta 10; decisão de 2026-12-04 (fonte declarada: BSAVA *Small Animal Formulary*, Part A, 10ª ed., p. 60) |
| ELE-P-01 | Fósforo sérico (mg/dL) obrigatório; cálculo IV só com fósforo **< 1,5** mg/dL | Resposta A |
| ELE-P-02 | Taxa 0,02 mmol/kg/h × peso por 6 h; taxa por kg e taxa absoluta (mmol/h) em campos distintos; total em mmol | Resposta A |
| ELE-P-03 | 1,5 ≤ fósforo < 3,0 mg/dL: sem cálculo IV (`ELE_P_SEM_CALCULO_IV`); orientar considerar a via oral; sem via oral, decisão clínica individual | Resposta A; revisão, item 4 |
| ELE-P-04 | Fósforo ≥ 3,0 mg/dL (inclusive 3,0): `ELE_P_SEM_CALCULO_IV_ACIMA`, mensagem exata do dono, sem orientação clínica | Revisão, item 4 |
| ELE-P-05 | Avisos fixos do fósforo junto de todo resultado: indicação clínica confirmada; faixa publicada 0,01–0,03 mmol/kg/h por 6 h e taxa individual como critério clínico; nova dosagem de fósforo, cálcio, potássio e sódio após as 6 h antes de decidir pela continuidade; contraindicação em paciente oligúrico ou hipercalcêmico **só como aviso** (sem bloqueio e sem checkbox) | Resposta A |
| ELE-P-06 | Produto de fosfato **opcional**, sem opção marcada, uma opção: "Fosfato de potássio VMG (sais monobásico e dibásico)". Escolhido: volume total do produto (mL) = total ÷ **1,1 mmol de fosfato/mL**; taxa (mL/h) = taxa (mmol/h) ÷ 1,1; 2 casas truncadas. A inscrição "2 mEq/mL" nunca alimenta o mmol/mL. Sem produto, só os mmol. Produto fora da lista → `ELE_ENTRADA_INVALIDA` | Material §2; resposta 4 da `HOMOL-001.2` ("não conheço outro produto"); resposta 6; resposta 9 da rodada final; `[AUTO-DECISION]` 5 do @sm |
| ELE-P-07 | Com o produto: K⁺ total fornecido = mL × **2 mEq de K⁺/mL** e K⁺ por hora = mL/h × 2, em mEq e mEq/h, 3 casas truncadas, calculados sobre o volume exato; nota de que a taxa do fosfato vai na aba de potássio (`TXT-P-08`) | Material §2 ("2,0 × 2 = 4,0 mEq de K⁺"); resposta 5; decisão "K⁺ do fosfato no teto" |
| ELE-P-08 | Diluição opcional, só com produto, em dois campos ligados (volume final total e diluente adicionado; volume final = volume exato do produto + diluente; o motor recebe só o volume final): concentração após a diluição = total ÷ volume final (mmol/mL, 3 casas truncadas) e taxa ajustada = taxa ÷ concentração diluída (mL/h, 2 casas truncadas; equivale a volume final ÷ 6 h); o volume do produto continua exibido. Volume final menor que o volume exato do produto → `ELE_ENTRADA_INVALIDA` no campo; igual é aceito. Caso do dono: 5 mL completados para 20 mL → 0,275 mmol/mL e 3,33 mL/h | Resposta 4 da `HOMOL-001.2`; "Diluição — decisão do dono"; decisão "dois campos ligados" (2026-12-04); `[DECISÃO DE DESENHO @po]` 9 e 10 |
| ELE-GER-01 | Entrada ausente (inclusive seletor sem escolha: frasco, concentração do KCl, espécie, apresentação), malformada, negativa (exceto no base excess) ou não finita, zero (exceto no K⁺ do fluido-base e no base excess, que bloqueia pelo código próprio) e resultado não finito: `blocked` (`ELE_ENTRADA_INVALIDA`) com o campo em `missingOrInvalidFields` | D-T1a (plano §4 `:77`); resposta 11 (seletores sem opção pré-marcada) |
| ELE-GER-02 | O motor devolve valores **brutos**; o arredondamento é só da apresentação (§4) | Plano §4 `:78` |
| ELE-GER-03 | Estado do motor diferente de `pilot`/`released`: `blocked` (`ELE_SUSPENSO`) para qualquer entrada, checado a cada chamada | Plano §2 e §9 `:281`; AC27 |
| ELE-GER-04 | Aviso fixo de responsabilidade (`TXT-GER-08`) na calculadora: fora dos painéis das abas (vale para as 4 abas e todo estado do formulário) e dentro de todo cartão de resultado e de bloqueio; não dispensável (sem fechar, sem `hidden`, `aria-hidden`, `sr-only` ou `display:none` nele ou em ancestral, sem depender de resultado); exposto ao leitor de tela (`role="note"`); legível nos dois temas. Regra de **tela**, não saída do motor | **Pedido do dono** (2026-12-03; AC36) |
| ELE-GER-05 | Faixas de digitação documentadas (limites **incluídos**, decimal exato): BE −30 a +30 mEq/L (Abbott i-STAT CG8+); cálcio ionizado 0,25 a 2,50 mmol/L (i-STAT CG8+); fósforo sérico 0,2 a 16,1 mg/dL (IDEXX Catalyst Dx); K⁺ do fluido-base 0 a 5 mEq/L (soluções-base da lista). Fora delas, a tela pede conferência (método e unidade; no fluido-base, rótulo e suplementação prévia) e **só calcula com "Conferi o valor e a unidade" marcado**; a marcação é desfeita quando o valor muda; o valor confirmado não muda o resultado. Regra do **formulário**: o motor não conhece estas faixas. Junto: BE com no máximo **uma casa decimal** (mais casas são recusadas) e fósforo com sinal (">16,1", "<0,2") recusado | Material §5 (adotado na resposta 1 aos pontos); respostas 1, 2 e 3 da `HOMOL-001.2`; resposta 4 aos pontos; resposta 16 da rodada final; `[DECISÃO DE DESENHO @po]` 11 |

Não existe regra para: magnésio; fósforo 0,045 / "grave" / "moderada"; quando diluir, diluente ou proporção; cálcio elementar do cloreto e Plasma-Lyte 148 (referência incompleta, pergunta 1 da `HOMOL-001.2`); reposição subsequente de cálcio; vazão máxima do fluido da tabela 5-2 como alerta (decisão do dono: não entra; só consta nos artefatos 2 e 6).

## 3. Ordem das operações e comparação com o teto (D-T2)

Potássio, nesta ordem e sobre os valores brutos (fórmula do dono):

1. entradas válidas (§5 e ELE-GER-01); depois K⁺ ≥ 5,0 → `ELE_K_HIPERCALEMIA`;
2. `kclMeqL` = KCl da primeira faixa com `K⁺ < limite superior exclusivo` (fronteira ↓);
3. `concTotalMeqL = kclMeqL + kFluidoBaseMeqL`;
4. `doseMeqKgH = (concTotalMeqL × fluidoMlH) ÷ (pesoKg × 1000)` (mesma fórmula do dono, concentração × vazão por kg ÷ 1000, com a multiplicação antes da divisão);
5. **excede = `doseMeqKgH > 0,5`** (comparação **estrita**, sem tolerância; igual ao teto **não** excede) → `ELE_K_ACIMA_TETO`, sem dose. A comparação é feita em **aritmética decimal exata** sobre os valores digitados, na forma equivalente sem divisão `concTotalMeqL × fluidoMlH > 0,5 × pesoKg × 1000` (peso > 0), antes de qualquer arredondamento;
6. sem excesso: `doseMeqH = (concTotalMeqL × fluidoMlH) ÷ 1000`; `mEq no frasco = (kclMeqL × frascoMl) ÷ 1000`; `mL de KCl = mEq no frasco ÷ concentração do KCl`.
7. aviso de concentração (ELE-K-08, resposta 10): `concTotalMeqL > 60`, estrito, decidido na **mesma aritmética decimal exata** do veredito do teto (`clinical/decimal-exato.ts`, sem ponto flutuante: por exemplo, 40 + 20,000000000000004 dá 60 exato em ponto flutuante, mas o decimal passa de 60), em qualquer faixa; 60 exato não avisa (K02, K06, K26, K31).

Nota técnica: a ordem é parte da especificação. Com ela, K15 e K17 dão exatamente 0,5 (não excedem) e K14, K18 e K20 dão 0,504 (excedem; o dono notou que 28 × 18 ÷ 1000 = 0,504). Uma tolerância **relaxaria** o teto e só entra com decisão do dono. **Reordenação de 2026-12-03 (Onda F/C, ordem do orquestrador):** a versão anterior desta etapa dividia primeiro a vazão pelo peso (`(concTotalMeqL × (fluidoMlH ÷ pesoKg)) ÷ 1000`); com 6 kg, 50 mL/h e 60 mEq/L isso dava 0,5000000000000001 em ponto flutuante e bloqueava uma dose matematicamente igual ao teto, contra a decisão do dono "igual ao teto não excede" (K15/K17). Multiplicar antes de dividir torna a comparação exata quando os fatores são representáveis; nenhum golden mudou (68 casos regenerados pelo motor com igualdade exata) e nenhuma tolerância foi acrescentada. **Comparação exata de 2026-12-03 (CLIN-ELE-01 do QA gate parcial):** a reordenação não bastava: o @qa achou 44 de 6.012 combinações com dose exatamente 0,5 ainda bloqueadas pelo ponto flutuante (por exemplo 64,6 kg, 380 mL/h, K⁺ 1,9 e fluido-base 5: 85 × 380 ÷ 64.600 = 0,5). Desde então o **veredito** do teto é decidido em aritmética decimal exata (inteiros escalados, `web/src/lib/clinical/decimal-exato.ts`), sem ponto flutuante, sem tolerância e sem arredondar; cada número é lido pelo decimal que o representa, que é exatamente o texto digitado porque o leitor só aceita números sem perda (§5). Os valores devolvidos e exibidos continuam como antes (ponto flutuante formatado pelo §4). Prova: teste de propriedade com oráculo racional (`web/tests/unit/eletrolitos-teto-exato.test.ts`), 0 divergência nos dois sentidos; nenhum golden mudou.

Potássio com fosfato VMG (ELE-K-10): depois do passo 4, **excede = (concTotalMeqL × fluidoMlH × 1,1) + (taxaFosfatoMmolH × 2 × 1000) > 0,5 × pesoKg × 1000 × 1,1** (os dois lados da forma do dono multiplicados por 1000 × 1,1, sem divisão), estrito, em decimal exato. K01 (K⁺ 1,9; 10 kg; 50 mL/h) + 0,55 mmol/h dá exatamente o teto (não excede); 0,56 mmol/h excede. Exibição: K⁺ do fosfato = taxa ÷ 1,1 × 2 e K⁺ total = ((KCl + K⁺ base) × vazão × 1,1 + taxa × 2 × 1000) ÷ (peso × 1000 × 1,1), ambos truncados em 3 casas a partir dos valores exatos.

Conversões da 1.2.0 (sempre a partir dos valores **exatos**, nunca dos exibidos; divisão exata truncada, `dividirTruncado` de `clinical/decimal-exato.ts`): fosfato mL = total ÷ 1,1; mL/h = taxa ÷ 1,1; K⁺ = mmol × 2 ÷ 1,1; concentração diluída = total ÷ volume final; taxa diluída = (total × volume final) ÷ (6 × total); Ca elementar = (dose × peso) × 9,3; NaHCO₃ mL = mEq ÷ 1; dose diluída do bicarbonato = (0,3 × peso × déficit × fração) ÷ volume final. Volume final < volume da dose: comparação exata (`volume final × 1,1 < total` no fosfato; `volume final < 0,3 × peso × déficit × fração` no bicarbonato). Campos ligados da diluição: diluente = volume final − volume exato da dose; volume final = volume exato da dose + diluente. **Desde a 1.2.1 (DIL-ELE-01):** vai ao motor só o lado que a pessoa editou por último; com o diluente no comando, o volume final exato é a fração (total + diluente × 1,1) ÷ 1,1 no fosfato e (dose + diluente × 1) ÷ 1 no bicarbonato, nunca o texto truncado do campo recalculado; diluente ≥ 0 (nunca há volume final menor que a dose por esse caminho); diluente 0 = sem diluição (resposta do dono "1 sim", 2026-12-04), com resultado idêntico ao sem diluição. O texto do campo recalculado continua truncado em 2 casas (nunca arredondado para cima).

Bicarbonato: BE < 0 decidido em decimal exato (zero e "−0" bloqueiam); `deficitBaseMeqL = |BE|`; `resultado = 0,3 × pesoKg × deficitBaseMeqL`; `dose25 = resultado × 0,25`; `dose50 = resultado × 0,5`. Cálcio: espécie e apresentação sem escolha → `ELE_ENTRADA_INVALIDA`; a faixa é comparada com a dose digitada antes de qualquer cálculo, em decimal exato; `volumeMl = doseMlKg × pesoKg` (bruto, ponto flutuante); o volume **exibido** é `doseMlKg × pesoKg` em decimal exato, truncado em 2 casas (ELE-CA-06). Fósforo (Onda F): `taxaMmolH = 0,02 × pesoKg`; `totalMmol = taxaMmolH × 6`.

## 4. Arredondamento de apresentação (**proposta — PENDENTE** de assinatura)

Separador decimal na exibição: vírgula. O motor nunca arredonda (ELE-GER-02).

| Módulo | Valor | Regra proposta | Origem |
|---|---|---|---|
| K⁺ | mL de KCl a adicionar | 2 casas fixas | como o código atual (componente `:160`) |
| K⁺ | mEq de KCl no frasco | 1 casa fixa | como o código atual (componente `:161`) |
| K⁺ | K total (mEq/L) | 2 casas fixas | como o código atual (componente `:162`) |
| K⁺ | Dose (mEq/h) e dose por kg (mEq/kg/h) | 3 casas fixas | como o código atual (componente `:129,150,163`) |
| HCO₃⁻ | Extremos 25% e 50% e total da fórmula (100%) (mEq) | 1 casa (`Math.round(x × 10) ÷ 10`), sem zeros à direita | como o código atual (`:87-90`); total: resposta 7; sem mudança na 1.2.0 (o dono pediu nova explicação na aprovação final) |
| Ca²⁺ | Volume (mL) | **2 casas fixas, truncado** (nunca para cima), em decimal exato (`textoTruncado` de `clinical/decimal-exato.ts`): 0,256 → 0,25; 0,245 → 0,24; 0,07 → 0,07 | **decisão do dono, resposta 3** (não é proposta) |
| P IV | Taxa absoluta (mmol/h) e total (mmol) | 2 casas (`Math.round(x × 100) ÷ 100`), sem zeros à direita | como o código atual (`:123`) |
| HCO₃⁻ | mL da solução a 8,4% (faixa e total) e volume a administrar das doses diluídas | **2 casas fixas, truncado**, exato | resposta 6 da `HOMOL-001.2`; `[DECISÃO DE DESENHO @po]` 9 |
| HCO₃⁻ | Concentração da dose diluída (mEq/mL) | **3 casas fixas, truncado**, exato | idem |
| Ca²⁺ | mg de Ca elementar (gluconato) | **2 casas fixas, truncado**, a partir do volume exato | idem; resposta 6 ("usa o volume exato") |
| P IV | Volume do produto (mL), taxa (mL/h), taxa diluída (mL/h) | **2 casas fixas, truncado**, exato | idem |
| P IV | K⁺ do fosfato (mEq, mEq/h) e concentração diluída (mmol/mL) | **3 casas fixas, truncado**, exato | idem |
| K⁺ | K⁺ do fosfato (mEq/h) e K⁺ total com o fosfato (mEq/kg/h) | **3 casas fixas, truncado**, exato | idem |
| Diluição (P IV e HCO₃⁻) | Campo recalculado (diluente ou volume final) | **2 casas fixas, truncado**, a partir do volume exato da dose; vazio quando o volume final é menor que a dose | `[AUTO-DECISION]` técnica do @dev (`HOMOL-001.2`), como os mL novos |

Todo número é exibido em notação decimal comum, nunca em notação científica, em qualquer magnitude que o leitor aceite (UX-ELE-02 do QA gate; técnica, sem regra clínica). O cálcio ionizado é mostrado como digitado, sem arredondar.

## 5. Limites de entrada (leitor do formulário, AC16)

Hoje os campos são `type="number"` com `min`/`max` sem `noValidate` (componente antigo `:89,92,95`), então o navegador já recusa o envio fora destes limites. O leitor (`web/src/lib/forms/eletrolitos-form.ts`) preserva **só** estes, inclusivos, com erro no campo. Nenhum limite novo; mudar valores é decisão do dono (D-T1b; resposta 16 "Vou definir tetos", dado PENDENTE DO DONO, `HOMOL-001.2`).

| Campo | Limite | Origem |
|---|---|---|
| K⁺ sérico (mEq/L) | 0,5 a 8 | preservado (`:89`) |
| Peso (kg) | 0,5 a 200 | preservado (`:92,211,274`) |
| Vazão do fluido (mL/h) | 1 a 500 | preservado (`:95`) |
| Frasco (mL) e concentração do KCl | só as opções da lista (100/250/500/1000 mL; 1,34 ou 2,56 mEq/mL); a primeira opção é vazia ("Escolha"), sem valor pré-marcado; sem escolha → "Escolha uma das opções da lista" | `<select>` (`:98-110`); resposta 11 |
| K⁺ do fluido-base (mEq/L) | obrigatório; 0 aceito; nasce vazio (a lista "Solução-base" só preenche); faixa de digitação 0 a 5 com confirmação (ELE-GER-05) | resposta 5 do dono; material §1 e §5 (`HOMOL-001.2`) |
| Base excess (mEq/L) | obrigatório, **com sinal** ("−" ou "-" colado ao número; um só sinal); **no máximo uma casa decimal** (mais casas são recusadas, `TXT-GER-12`); zero e positivo são lidos e o motor bloqueia (`ELE_HC_BE_NAO_NEGATIVO`); faixa −30 a +30 com confirmação (ELE-GER-05) | resposta 6; respostas 2 e 4 aos pontos da `HOMOL-001.2` |
| Cálcio ionizado (mmol/L) | só valor positivo; faixa 0,25 a 2,50 com confirmação (ELE-GER-05); sem corte clínico | resposta 1 (unidade); revisão, item 3 (sem corte); material §5 |
| Dose de cálcio (mL/kg) | só valor positivo no leitor; a faixa é regra do motor (ELE-CA-03) | revisão, item 3 |
| Espécie e apresentação | só as opções da lista; sem opção pré-marcada; sem escolha → "Escolha uma das opções da lista" | revisão, item 3; resposta 11 |
| Fósforo sérico (mg/dL) | só valor positivo; valor com sinal (">16,1", "<0,2") recusado (`TXT-GER-13`); faixa 0,2 a 16,1 com confirmação (ELE-GER-05) | resposta A; resposta 3 da `HOMOL-001.2`; material §5 |
| Solução-base, produto de fosfato | opcionais; só as opções da lista; sem opção pré-marcada | ELE-K-09; ELE-P-06 |
| "O paciente recebe fosfato de potássio?" | obrigatória, sem resposta pré-marcada; com o VMG, taxa (mmol/h) obrigatória e positiva | ELE-K-10 |
| Volume final total e diluente (fosfato; cada dose do bicarbonato) | opcionais e ligados; os dois vazios = sem diluição; volume final só positivo; diluente só número não negativo; diluente sem volume final pede o volume final | ELE-P-08; ELE-HC-07 |

Para ciência do dono: o `step` dos campos antigos (0,1 e 1) era granularidade de digitação, não regra clínica, e deixa de existir com a vírgula decimal.

Leitura sem perda (PARSE-ELE-01 e CLIN-ELE-01 do QA gate; técnica, sem limite clínico): um número com mais de 15 dígitos significativos (por exemplo `1,9999999999999999`), ou que o computador não guarda sem perda (muito perto de zero ou grande demais), é **recusado** com a mensagem de entrada inválida já existente, em vez de arredondado para a fronteira. Zeros à esquerda e à direita não contam. Limites superiores dos campos sem teto dependem do dono (resposta 16, dado PENDENTE DO DONO, `HOMOL-001.2`).

## 6. Inventário dos textos clínicos exibidos

Estados: `removido`; `revogado (decisão do dono, AAAA-MM-DD)` (texto que já esteve vigente e o dono tirou); `aprovado (texto do dono, AAAA-MM-DD)`; `proposta — PENDENTE`. Textos da `HOMOL-001.2` (2026-12-04): `TXT-K-12`, `TXT-HC-09`, `TXT-CA-12`, `TXT-P-08`, `TXT-GER-09` a `TXT-GER-15`, `TXT-UI-42` a `TXT-UI-71`, `TXT-OPC-04` e `TXT-OPC-05`; reescritos: `TXT-K-09`, `TXT-P-02` e `TXT-UI-11`; revogado: `TXT-CA-07`. Os textos `TXT-UI-*` (rótulos, opções, títulos e linhas do resultado da interface, Ondas C e F) e os textos exatos `TXT-P-04` a `TXT-P-07` (antes um resumo único em `TXT-P-04`) foram acrescentados em 2026-12-03 pelo @dev como proposta, com as palavras da story e do dono; todos aguardam aprovação. Código: `web/src/lib/clinical/eletrolitos-apresentacao.ts` (mesmos IDs, conferido por teste) (só vai ao ar com aprovação do dono; o guardrail AC28 impede a reativação com qualquer `proposta — PENDENTE`). Todos os textos do componente antigo nascem `removido` (resposta 12 do dono, "Manter os que eu conferir": sem fonte conferida, retirar); todo texto novo nasce `proposta — PENDENTE`, exceto a mensagem do fósforo ≥ 3,0, que é texto literal do dono. Linhas do componente antigo (`ReposicaoEletroliticaCalculator.tsx` em `4b4dc69`, hoje `ReposicaoEletroliticaLegado.tsx`).

| ID | Texto (resumo fiel) | Onde | Estado |
|---|---|---|---|
| TXT-K-01 | Título de excesso "LIMITE ULTRAPASSADO — PROTOCOLO REAJUSTADO" | antigo `:125` | removido |
| TXT-K-02 | "…ultrapassando o limite máximo absoluto de 0,5 mEq/kg/h. Duas opções seguras:" e as opções "reduzir taxa de infusão" / "reduzir KCl no frasco" | antigo `:130-141` | removido |
| TXT-K-03 | "Protocolo seguro — x mEq/kg/h (limite: 0,5 mEq/kg/h)" | antigo `:150` | removido |
| TXT-K-04 | "Limite absoluto: 0,5 mEq/kg/h — nunca ultrapassar. ECG contínuo e ionograma a cada 4–6h. Nunca administrar KCl puro IV direto (parada cardíaca)." | antigo `:172-173` | removido |
| TXT-K-05 | "Retirar x mL do frasco antes de adicionar o KCl…" e dicas dos campos ("KCl 19,1% = padrão das ampolas hospitalares brasileiras"; "Taxa total prescrita na fluidoterapia") | antigo `:94,105,166-168` | removido |
| TXT-K-06 | **Novo (P1):** "K⁺ sérico igual ou acima de 5,0 mEq/L: a calculadora não calcula suplementação de potássio para este valor." (`ELE_K_HIPERCALEMIA`) | motor | proposta — PENDENTE |
| TXT-K-07 | **Novo (resposta 4 do dono, "Bloqueia sem números"; reescrito em 2026-12-03 com as palavras da decisão):** "O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose." (`ELE_K_ACIMA_TETO`); substitui a proposta anterior, que não chegou a ser aprovada | motor | proposta — PENDENTE |
| TXT-K-08 | **Novo (P2), palavras do dono:** "Antes de administrar potássio, confira a diurese (ausência de oligúria/anúria) e a função renal do paciente." (`ELE_K_AVISO_DIURESE_FUNCAO_RENAL`) | interface (Onda C) | proposta — PENDENTE |
| TXT-K-09 | **Novo (item 1); reescrito na 1.2.0 (revogação 1 da `HOMOL-001.2`: o fosfato de potássio entra no teto pelo ELE-K-10):** "Outras infusões simultâneas não estão somadas ao K total." (`ELE_K_AVISO_INFUSOES_NAO_SOMADAS`, mesmo código, `[DECISÃO DE DESENHO @po]` 13). Texto anterior: "Fosfato de potássio e outras infusões simultâneas não estão somados ao K total." | interface (Onda C) | proposta — PENDENTE |
| TXT-K-10 | **Novo (item 1):** rótulo "teto de 0,5 mEq/kg/h sobre o K total" | interface (Onda C) | proposta — PENDENTE |
| TXT-K-11 | **Novo (decisão do dono, resposta "a"), só palavras do dono:** "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico." (`ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L`, sempre que o K total na bolsa > 60 mEq/L, resposta 10) | interface (Onda C) | proposta — PENDENTE |
| TXT-K-12 | **Novo (`HOMOL-001.2`, ELE-K-10, palavras do material §2):** "Total de K⁺ incompleto até identificar a concentração do fosfato." (`ELE_K_AVISO_TOTAL_INCOMPLETO_FOSFATO`, com a resposta "Sim, outro produto ou concentração não identificada") | interface | proposta — PENDENTE |
| TXT-HC-01 | Mensagem do bloqueio antigo "sem déficit a repor" | antigo motor `:81` | removido |
| TXT-HC-02 | "Indicação: pH < 7,1 ou HCO₃⁻ < 12 mEq/L. Administrar 25–50% da dose em 2–4h… NaHCO₃ 8,4% = 1 mEq/mL. Diluir em SG 5% ou NaCl 0,45%…" | antigo `:238-239` | removido |
| TXT-HC-03 | Dica do campo de alvo e rótulos "Dose 25% (2h)" / "Dose 50% (4h)" | antigo `:213,234-235` | removido |
| TXT-HC-04 | **Novo (item 2):** "de X a Y mEq" (25% e 50%) | interface (Onda C) | proposta — PENDENTE |
| TXT-HC-05 | **Novo (item 2):** "Um quarto a metade do resultado; administrar lentamente." (`ELE_HC_AVISO_FRACAO_LENTAMENTE`) | interface (Onda C) | proposta — PENDENTE |
| TXT-HC-06 | **Novo (item 2):** "Repetir a gasometria em 30 minutos." (`ELE_HC_AVISO_GASOMETRIA_30_MIN`) | interface (Onda C) | proposta — PENDENTE |
| TXT-HC-07 | **Novo (resposta 7):** "Total calculado pela fórmula (100%), não é dose: X mEq" (X com 1 casa; abaixo da linha dos extremos) | interface (Onda E) | proposta — PENDENTE |
| TXT-HC-08 | **Novo (resposta 6):** "Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor." (`ELE_HC_BE_NAO_NEGATIVO`) | motor | proposta — PENDENTE |
| TXT-HC-09 | **Novo (`HOMOL-001.2`, ELE-HC-06):** "de X a Y mL (faixa de 25% a 50%)" (X e Y em mL da solução a 8,4%, 2 casas truncadas; na linha "Volume a aspirar da solução a 8,4%") | interface | proposta — PENDENTE |
| TXT-CA-01 | Tempos de infusão por produto e "apenas IV central" | antigo motor `:109` | removido |
| TXT-CA-02 | Dica de dose "Gluconato: 0,5–1,5 mL/kg \| CaCl₂: 0,1–0,2 mL/kg" | antigo `:276` | removido |
| TXT-CA-03 | "Monitorização de ECG obrigatória durante infusão… CaCl₂ é mais potente (~3×) e causa necrose tecidual grave se extravasar — apenas IV central." | antigo `:294-295` | removido |
| TXT-CA-04 | Opções de produto com o teor de cálcio elementar | antigo `:269-270` | removido |
| TXT-CA-05 | **Novo (item 3):** "Interprete o cálcio ionizado junto com os sinais clínicos." (`ELE_CA_AVISO_INTERPRETAR_IONIZADO`) | interface (Onda C) | proposta — PENDENTE |
| TXT-CA-06 | **Novo (item 3):** "Cálcio total baixo isolado deve levar à avaliação do cálcio ionizado, especialmente com alteração de proteínas plasmáticas." (`ELE_CA_AVISO_CALCIO_TOTAL`) | interface (Onda C) | proposta — PENDENTE |
| TXT-CA-07 | **Revogado (decisão do dono, 2026-12-04: "Deixa o só o texto do bsava"; revogação 2 da `HOMOL-001.2`):** "Monitorização eletrocardiográfica na administração IV." (`ELE_CA_AVISO_ECG`, que o motor deixou de devolver; substituído pelo `TXT-CA-12`) | interface (Onda C) | revogado (decisão do dono, 2026-12-04) |
| TXT-CA-08 | **Novo (item 3):** "Os limites valem só para a administração inicial; a reposição subsequente não é calculada." (`ELE_CA_AVISO_SO_ADMINISTRACAO_INICIAL`) | interface (Onda C) | proposta — PENDENTE |
| TXT-CA-09 | **Novo (resposta 2 do dono):** "Dose fora da faixa de administração inicial para esta espécie e apresentação: a calculadora não calcula o volume." (`ELE_CA_DOSE_FORA_DA_FAIXA`) | motor | proposta — PENDENTE |
| TXT-CA-10 | **Novo (item 3):** "Cloreto de cálcio 10% no gato: pendente, a calculadora não calcula." (`ELE_CA_PRODUTO_PENDENTE`) | motor | proposta — PENDENTE |
| TXT-CA-11 | **Novo:** "Apresentação de cálcio não reconhecida. Escolha gluconato de cálcio 10% ou cloreto de cálcio 10%." (`ELE_CA_PRODUTO_DESCONHECIDO`) | motor | proposta — PENDENTE |
| TXT-CA-12 | **Texto do dono (`HOMOL-001.2`, ELE-CA-08; material §6; BSAVA *Small Animal Formulary*, Part A, 10ª ed., p. 60):** "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente." (`ELE_CA_AVISO_TEMPO_INFUSAO`; só no `ok` com gluconato 10% em cão ou gato e cloreto 10% em cão) | interface | aprovado (texto do dono, 2026-12-03) |
| TXT-P-01 | Opções antigas de gravidade com faixas de taxa e o aviso de diluição do fosfato de potássio | antigo `:327-328,346-347` | removido |
| TXT-P-02 | **Novo (resposta A); faixa reescrita na 1.2.0 (resposta 9 da `HOMOL-001.2`, "pode trocar sim": o trecho "de 1,5 a menos de 3,0 mg/dL" é aprovado pelo dono, 2026-12-03; o restante segue proposta):** "Fósforo sérico de 1,5 a menos de 3,0 mg/dL: sem cálculo intravenoso automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual." (`ELE_P_SEM_CALCULO_IV`) | motor | proposta — PENDENTE |
| TXT-P-03 | **Texto do dono (item 4):** "Sem cálculo de reposição intravenosa para este valor." (`ELE_P_SEM_CALCULO_IV_ACIMA`) | motor | aprovado (texto do dono, 2026-12-03) |
| TXT-P-04 | **Novo (resposta A), aviso 1 de 4, palavras do dono:** "Cálculo intravenoso só após confirmação da indicação clínica." (`ELE_P_AVISO_INDICACAO_CLINICA`) | interface (Onda F) | proposta — PENDENTE |
| TXT-P-05 | **Novo (resposta A), aviso 2 de 4, palavras do dono:** "Taxa inicial do projeto: 0,02 mmol/kg/h por 6 horas, escolha de protocolo dentro da faixa publicada de 0,01 a 0,03 mmol/kg/h por 6 h. A taxa individual é critério clínico." (`ELE_P_AVISO_FAIXA_PUBLICADA`) | interface (Onda F) | proposta — PENDENTE |
| TXT-P-06 | **Novo (resposta A), aviso 3 de 4, palavras do dono:** "Após as 6 h: nova dosagem de fósforo, cálcio, potássio e sódio antes de decidir pela continuidade." (`ELE_P_AVISO_NOVA_DOSAGEM_6H`) | interface (Onda F) | proposta — PENDENTE |
| TXT-P-07 | **Novo (resposta A), aviso 4 de 4, palavras do dono (só aviso, sem bloqueio e sem checkbox):** "Contraindicação de fosfato IV em paciente oligúrico ou hipercalcêmico." (`ELE_P_AVISO_CONTRAINDICACAO`) | interface (Onda F) | proposta — PENDENTE |
| TXT-P-08 | **Novo (`HOMOL-001.2`, ELE-P-07):** "Para o teto de 0,5 mEq/kg/h, informe a taxa do fosfato (mmol/h) na aba de potássio." (nota do cartão do fósforo, só com o produto escolhido) | interface | proposta — PENDENTE |
| TXT-MG-01 | Opções de dose do magnésio e o aviso do sulfato de magnésio | antigo `:376-377,398-399` | removido |
| TXT-MG-02 | **Novo:** "Magnésio não está disponível nesta versão: permanece em revisão clínica." | interface (Onda C) | proposta — PENDENTE |
| TXT-GER-01 | Disclaimer "Ferramenta de suporte clínico. Reavalie sempre os eletrólitos séricos…" | antigo `:459-465` | removido |
| TXT-GER-02 | CTA para o prontuário digital (`/lab`) | antigo `:468-475` | removido |
| TXT-GER-03 | Lista "Referências Científicas" (`REFS`); não é fonte de regra | antigo `:409-415,480-497` | removido |
| TXT-GER-04 | **Novo:** "Entrada ausente ou inválida. Confira os campos indicados." (`ELE_ENTRADA_INVALIDA`) | motor | proposta — PENDENTE |
| TXT-GER-05 | **Novo:** "Calculadora indisponível: em revisão clínica." (`ELE_SUSPENSO`) | motor | proposta — PENDENTE |
| TXT-GER-06 | **Novo:** "Resultado não é válido" (campo malformado; mesmas palavras da decisão do dono para a IRIS, `ira-form.ts`), "Campo obrigatório", "Valor fora do limite aceito (a a b)", "Escolha uma das opções da lista" | leitor do formulário | proposta — PENDENTE |
| TXT-GER-07 | **Novo:** "Versão do motor: {engineVersion} · Conjunto de fontes: {sourceSetVersion}" (em todo resultado) | interface (Onda C) | proposta — PENDENTE |
| TXT-GER-08 | **Novo (pedido do dono, 2026-12-03; AC36):** "As doses e os cálculos desta ferramenta são uma recomendação, não uma prescrição. Exigem supervisão e podem ser ajustados pelo clínico. A responsabilidade final é do médico veterinário responsável pela prescrição e pelo uso da ferramenta." (aviso fixo de responsabilidade, ELE-GER-04: fora dos painéis das abas e em todo cartão de resultado e de bloqueio; texto proposto pelo orquestrador só com as palavras do dono; se o dono reescrever, troca-se o texto e a versão) | interface (Onda E) | proposta — PENDENTE |
| TXT-GER-09 | **Novo (`HOMOL-001.2`, ELE-GER-05; palavras da resposta 1):** "Conferi o valor e a unidade" (rótulo da confirmação, `checkbox`) | interface | proposta — PENDENTE |
| TXT-GER-10 | **Novo (`HOMOL-001.2`, ELE-GER-05; palavras do material §5):** "Fora da faixa documentada ({faixa e aparelho}): confira o método e a unidade. Se o valor estiver correto, marque "Conferi o valor e a unidade"." (BE, cálcio ionizado e fósforo; {faixa e aparelho} = "−30 a +30 mEq/L, no Abbott i-STAT CG8+", "0,25 a 2,50 mmol/L, no i-STAT CG8+" ou "0,2 a 16,1 mg/dL, no IDEXX Catalyst Dx") | leitor do formulário | proposta — PENDENTE |
| TXT-GER-11 | **Novo (`HOMOL-001.2`, ELE-GER-05; palavras do material §5):** "Fora da faixa documentada (0 a 5 mEq/L, nas soluções-base da lista): confira o rótulo e se a bolsa já foi suplementada. Se o valor estiver correto, marque "Conferi o valor e a unidade"." (K⁺ do fluido-base) | leitor do formulário | proposta — PENDENTE |
| TXT-GER-12 | **Novo (`HOMOL-001.2`, AC9; resposta 2, "recusa e Ped uma casa"):** "Use no máximo uma casa decimal (ex.: −7,5)." (base excess) | leitor do formulário | proposta — PENDENTE |
| TXT-GER-13 | **Novo (`HOMOL-001.2`, AC11; resposta 3, "recusa e não calcula pede pra corrigir"):** "Resultado com sinal (> ou <) não é aceito: corrija para um valor numérico." (fósforo sérico) | leitor do formulário | proposta — PENDENTE |
| TXT-GER-14 | **Novo (`HOMOL-001.2`, ELE-P-08; `[DECISÃO DE DESENHO @po]` 10):** "Volume final menor que o volume total do produto: corrija o volume final." | interface | proposta — PENDENTE |
| TXT-GER-15 | **Novo (`HOMOL-001.2`, ELE-HC-07; correção do dono de 2026-12-04):** "Volume final menor que o volume da dose na solução a 8,4%: corrija o volume final." | interface | proposta — PENDENTE |
| TXT-UI-01 | **Novo (interface; proposta do @dev, Onda C/F):** "Módulo da calculadora" (rótulo do grupo de abas) | interface | proposta — PENDENTE |
| TXT-UI-02 | **Novo (interface; proposta do @dev, Onda C/F):** "Potássio (K⁺)" (aba) | interface | proposta — PENDENTE |
| TXT-UI-03 | **Novo (interface; proposta do @dev, Onda C/F):** "Bicarbonato (HCO₃⁻)" (aba) | interface | proposta — PENDENTE |
| TXT-UI-04 | **Novo (interface; proposta do @dev, Onda C/F):** "Cálcio (Ca²⁺)" (aba) | interface | proposta — PENDENTE |
| TXT-UI-05 | **Novo (interface; proposta do @dev, Onda C/F):** "Fósforo IV" (aba) | interface | proposta — PENDENTE |
| TXT-UI-06 | **Novo (interface; proposta do @dev, Onda C/F):** "K⁺ sérico (mEq/L)" (rótulo de campo (AC3)) | interface | proposta — PENDENTE |
| TXT-UI-07 | **Novo (interface; proposta do @dev, Onda C/F):** "Peso (kg)" (rótulo de campo (AC3)) | interface | proposta — PENDENTE |
| TXT-UI-08 | **Novo (interface; proposta do @dev, Onda C/F):** "Vazão do fluido (mL/h)" (rótulo de campo (AC3)) | interface | proposta — PENDENTE |
| TXT-UI-09 | **Novo (interface; proposta do @dev, Onda C/F):** "Frasco (mL)" (rótulo de campo (AC3); opções "100 mL" a "1000 mL") | interface | proposta — PENDENTE |
| TXT-UI-10 | **Novo (interface; proposta do @dev, Onda C/F):** "Concentração do KCl" (rótulo de campo (AC3); opções com os rótulos do motor (`KCL_CONCENTRATIONS`)) | interface | proposta — PENDENTE |
| TXT-UI-11 | **Novo (interface); reescrito na 1.2.0 com o texto do material §1 (AC1 da `HOMOL-001.2`):** "K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)" (rótulo de campo; antes "K⁺ do fluido-base (mEq/L)") | interface | proposta — PENDENTE |
| TXT-UI-12 | **Novo (interface; proposta do @dev, Onda C/F):** "0 é aceito." (dica do campo K⁺ do fluido-base (resposta 5 do dono)) | interface | proposta — PENDENTE |
| TXT-UI-13 | **Novo (interface; proposta do @dev, Onda E):** "Base excess (mEq/L)" (rótulo de campo (resposta 6); substitui "Déficit de base (mEq/L)") | interface | proposta — PENDENTE |
| TXT-UI-14 | **Novo (interface; proposta do @dev, Onda E):** "Com sinal, como sai na gasometria (ex.: −10)." (dica do campo base excess (resposta 6); substitui "Valor positivo.") | interface | proposta — PENDENTE |
| TXT-UI-15 | **Novo (interface; proposta do @dev, Onda C/F):** "Espécie" (legenda do grupo de opção (revisão, item 3)) | interface | proposta — PENDENTE |
| TXT-UI-16 | **Novo (interface; proposta do @dev, Onda C/F):** "Cão" (opção) | interface | proposta — PENDENTE |
| TXT-UI-17 | **Novo (interface; proposta do @dev, Onda C/F):** "Gato" (opção) | interface | proposta — PENDENTE |
| TXT-UI-18 | **Novo (interface; proposta do @dev, Onda C/F):** "Apresentação" (legenda do grupo de opção (revisão, item 3)) | interface | proposta — PENDENTE |
| TXT-UI-19 | **Novo (interface; proposta do @dev, Onda C/F):** "Gluconato de cálcio 10%" (opção (revisão, item 3)) | interface | proposta — PENDENTE |
| TXT-UI-20 | **Novo (interface; proposta do @dev, Onda C/F):** "Cloreto de cálcio 10%" (opção (revisão, item 3)) | interface | proposta — PENDENTE |
| TXT-UI-21 | **Novo (interface; proposta do @dev, Onda E):** "Cálcio ionizado ({unidade})" (rótulo de campo; `{unidade}` = `CALCIO_IONIZADO_UNIDADE` = `mmol/L` (resposta 1), na tela "Cálcio ionizado (mmol/L)", como na story) | interface | proposta — PENDENTE |
| TXT-UI-22 | **Novo (interface; proposta do @dev, Onda C/F):** "Dose IV inicial (mL/kg)" (rótulo de campo (revisão, item 3)) | interface | proposta — PENDENTE |
| TXT-UI-23 | **Novo (interface; proposta do @dev, Onda C/F):** "Fósforo sérico (mg/dL)" (rótulo de campo (AC32 c)) | interface | proposta — PENDENTE |
| TXT-UI-24 | **Novo (interface; proposta do @dev, Onda C/F):** "Calcular" (botão de envio) | interface | proposta — PENDENTE |
| TXT-UI-25 | **Novo (interface; proposta do @dev, Onda C/F):** "Resultado" (título do resultado) | interface | proposta — PENDENTE |
| TXT-UI-26 | **Novo (interface; proposta do @dev, Onda C/F):** "Sem resultado" (título do bloqueio (o estado é dito em texto, não só por cor)) | interface | proposta — PENDENTE |
| TXT-UI-27 | **Novo (interface; proposta do @dev, Onda C/F):** "Avisos" (título da lista de avisos) | interface | proposta — PENDENTE |
| TXT-UI-28 | **Novo (interface; proposta do @dev, Onda C/F):** "Faixa de K⁺ sérico (tabela 5-2)" (linha do resultado do potássio (faixa impressa da tabela 5-2)) | interface | proposta — PENDENTE |
| TXT-UI-29 | **Novo (interface; proposta do @dev, Onda C/F):** "KCl a adicionar ao frasco" (linha do resultado do potássio (mEq e mL)) | interface | proposta — PENDENTE |
| TXT-UI-30 | **Novo (interface; proposta do @dev, Onda C/F):** "K total (fluido-base + KCl)" (linha do resultado do potássio) | interface | proposta — PENDENTE |
| TXT-UI-31 | **Novo (interface; proposta do @dev, Onda C/F):** "Dose de K" (linha do resultado do potássio (mEq/h e mEq/kg/h)) | interface | proposta — PENDENTE |
| TXT-UI-32 | **Novo (interface; proposta do @dev, Onda C/F):** "NaHCO₃" (linha do resultado do bicarbonato (com TXT-HC-04)) | interface | proposta — PENDENTE |
| TXT-UI-33 | **Novo (interface; proposta do @dev, Onda C/F):** "Espécie e apresentação" (linha do resultado do cálcio) | interface | proposta — PENDENTE |
| TXT-UI-34 | **Novo (interface; proposta do @dev, Onda C/F):** "Cálcio ionizado" (linha do resultado do cálcio (valor como digitado, sem corte, com a unidade)) | interface | proposta — PENDENTE |
| TXT-UI-35 | **Novo (interface; proposta do @dev, Onda C/F):** "Volume (mL)" (linha do resultado do cálcio) | interface | proposta — PENDENTE |
| TXT-UI-36 | Valor "PENDENTE (regra de exibição do volume não definida)" da linha do volume, enquanto a regra era pergunta aberta; sai com a resposta 3 do dono (volume truncado em 2 casas) | interface (Onda C/F) | removido |
| TXT-UI-37 | **Novo (interface; proposta do @dev, Onda C/F):** "Taxa por kg" (linha do resultado do fósforo (taxa por kg)) | interface | proposta — PENDENTE |
| TXT-UI-38 | **Novo (interface; proposta do @dev, Onda C/F):** "Taxa absoluta" (linha do resultado do fósforo (mmol/h)) | interface | proposta — PENDENTE |
| TXT-UI-39 | **Novo (interface; proposta do @dev, Onda C/F):** "Duração" (linha do resultado do fósforo (horas)) | interface | proposta — PENDENTE |
| TXT-UI-40 | **Novo (interface; proposta do @dev, Onda C/F):** "Total" (linha do resultado do fósforo (mmol)) | interface | proposta — PENDENTE |
| TXT-UI-41 | **Novo (resposta 11 do dono, seletores vazios):** "Escolha" (opção vazia, inicial, dos seletores de frasco e de concentração do KCl; não é valor: enviar sem trocar dá "Escolha uma das opções da lista" ou "Campo obrigatório") | interface | proposta — PENDENTE |
| TXT-UI-42 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Solução-base" (rótulo do seletor (ELE-K-09)) | interface | proposta — PENDENTE |
| TXT-UI-43 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Escolher uma solução preenche o K⁺ do fluido-base; o valor pode ser digitado se o fluido não estiver na lista." (dica do seletor de solução-base (ELE-K-09; AC2 c, d)) | interface | proposta — PENDENTE |
| TXT-UI-44 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "O paciente recebe fosfato de potássio?" (legenda da pergunta (ELE-K-10)) | interface | proposta — PENDENTE |
| TXT-UI-45 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Não" (opção (ELE-K-10)) | interface | proposta — PENDENTE |
| TXT-UI-46 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Sim, fosfato de potássio VMG" (opção (ELE-K-10)) | interface | proposta — PENDENTE |
| TXT-UI-47 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Sim, outro produto ou concentração não identificada" (opção (ELE-K-10; material §2)) | interface | proposta — PENDENTE |
| TXT-UI-48 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Taxa do fosfato de potássio (mmol/h)" (rótulo de campo, só com o VMG (ELE-K-10; `[DECISÃO DE DESENHO @po]` 8)) | interface | proposta — PENDENTE |
| TXT-UI-49 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Mesma unidade da taxa absoluta (mmol/h) do cartão do fósforo." (dica do campo da taxa do fosfato) | interface | proposta — PENDENTE |
| TXT-UI-50 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "K⁺ do fosfato" (linha do resultado do potássio (mEq/h)) | interface | proposta — PENDENTE |
| TXT-UI-51 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "K⁺ total com o fosfato" (linha do resultado do potássio (mEq/kg/h)) | interface | proposta — PENDENTE |
| TXT-UI-52 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Volume a aspirar da solução a 8,4%" (linha do resultado do bicarbonato (ELE-HC-06, rótulo do AC7 b)) | interface | proposta — PENDENTE |
| TXT-UI-53 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Total da fórmula (100%) em volume, não é dose" (linha do total em mL (ELE-HC-06; AC7 c)) | interface | proposta — PENDENTE |
| TXT-UI-54 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "O aparelho também pode fornecer mg/dL, com valores numéricos diferentes." (dica do campo cálcio ionizado (AC10; palavras do material §5)) | interface | proposta — PENDENTE |
| TXT-UI-55 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Cálcio elementar" (linha do resultado do cálcio (ELE-CA-07)) | interface | proposta — PENDENTE |
| TXT-UI-56 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Produto de fosfato" (rótulo do seletor (ELE-P-06)) | interface | proposta — PENDENTE |
| TXT-UI-57 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Sem produto escolhido, o resultado mostra só os mmol." (dica do seletor de produto (material §2: "mostrar apenas os mmol")) | interface | proposta — PENDENTE |
| TXT-UI-58 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Volume final total após diluição (mL)" (rótulo de campo, só com produto (ELE-P-08)) | interface | proposta — PENDENTE |
| TXT-UI-59 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Opcional. Volume final = volume da dose + diluente; preencher um calcula o outro. Vazio: sem diluição." (dica dos campos de volume final (ELE-P-08, ELE-HC-07; dois campos ligados)) | interface | proposta — PENDENTE |
| TXT-UI-60 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Volume total do produto" (linha do resultado do fósforo (mL)) | interface | proposta — PENDENTE |
| TXT-UI-61 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Taxa do produto" (linha do resultado do fósforo (mL/h)) | interface | proposta — PENDENTE |
| TXT-UI-62 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "K⁺ fornecido pelo fosfato" (linha do resultado do fósforo (mEq e mEq/h)) | interface | proposta — PENDENTE |
| TXT-UI-63 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Concentração após a diluição" (linha do resultado do fósforo (mmol/mL)) | interface | proposta — PENDENTE |
| TXT-UI-64 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Taxa após a diluição" (linha do resultado do fósforo (mL/h após diluição)) | interface | proposta — PENDENTE |
| TXT-UI-65 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Volume de diluente adicionado (mL)" (rótulo de campo do fosfato, ligado ao volume final; não cita diluente (decisão de 2026-12-04)) | interface | proposta — PENDENTE |
| TXT-UI-66 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Dose de 25%: volume final total após diluição (mL)" (rótulo de campo do bicarbonato (ELE-HC-07)) | interface | proposta — PENDENTE |
| TXT-UI-67 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Dose de 25%: volume de diluente adicionado (mL)" (rótulo de campo do bicarbonato, ligado ao volume final da dose de 25%) | interface | proposta — PENDENTE |
| TXT-UI-68 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Dose de 50%: volume final total após diluição (mL)" (rótulo de campo do bicarbonato (ELE-HC-07)) | interface | proposta — PENDENTE |
| TXT-UI-69 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Dose de 50%: volume de diluente adicionado (mL)" (rótulo de campo do bicarbonato, ligado ao volume final da dose de 50%) | interface | proposta — PENDENTE |
| TXT-UI-70 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Dose de 25% diluída: volume a administrar" (linha do resultado do bicarbonato: "X mL a Y mEq/mL") | interface | proposta — PENDENTE |
| TXT-UI-71 | **Novo (interface; `HOMOL-001.2`, proposta do @dev):** "Dose de 50% diluída: volume a administrar" (linha do resultado do bicarbonato: "X mL a Y mEq/mL") | interface | proposta — PENDENTE |
| TXT-OPC-01 | **Novo (rótulos de opção, AC1):** frascos "100 mL", "250 mL", "500 mL", "1000 mL" (`BAG_SIZES_ML` + " mL"); nenhum pré-marcado (resposta 11) | interface | proposta — PENDENTE |
| TXT-OPC-02 | **Novo (rótulos de opção, AC1):** "KCl 10% (1,34 mEq/mL)" e "KCl 19,1% (2,56 mEq/mL)" (`KCL_CONCENTRATIONS`; concentrações sem fonte declarada, pergunta 7a do fim da story); nenhum pré-marcado (resposta 11) | interface | proposta — PENDENTE |
| TXT-OPC-03 | **Novo (rótulos de faixa exibidos, AC1):** "< 2,0", "2,1–2,5", "2,6–3,0", "3,1–3,5", "3,6–5,0" mEq/L (`K_TABELA_5_2[].rotulo`, como impressos na tabela 5-2). **Atenção do dono:** pela fronteira ↓, K⁺ 2,0 exato mostra "2,1–2,5", 2,5 mostra "2,6–3,0", 3,0 mostra "3,1–3,5" e 3,5 mostra "3,6–5,0" | interface | proposta — PENDENTE |
| TXT-OPC-04 | **Novo (`HOMOL-001.2`, rótulos de opção da solução-base, ELE-K-09):** "{nome do material}: {K⁺} mEq/L", por exemplo "Ringer com lactato (Fresenius Kabi Brasil): 4,0 mEq/L" (nomes e valores do material §1, `SOLUCOES_BASE`); nenhuma pré-marcada | interface | proposta — PENDENTE |
| TXT-OPC-05 | **Novo (`HOMOL-001.2`, rótulo de opção do produto, ELE-P-06):** "Fosfato de potássio VMG (sais monobásico e dibásico)" (`FOSFATO_PRODUTOS`); não pré-marcada | interface | proposta — PENDENTE |

## 7. Regras revogadas (não vigentes)

Esta é a **única** seção dos documentos desta pasta onde regras revogadas podem aparecer; todas estão aqui só como histórico, **não vigentes**. O código antigo inteiro ficou congelado como linha de base da caracterização em `web/src/lib/reposicao-eletrolitica-legado.ts` e `web/src/components/ferramentas/ReposicaoEletroliticaLegado.tsx`, inalcançáveis por qualquer página (guardrail).

### 7.1 Regras

| Regra revogada | Revogada em | Por |
|---|---|---|
| P3: tetos graduados por faixa sérica, lidos da coluna `maxRate` da `K_TABLE` antiga (0,50 / 0,25 / 0,15 / 0,10 / 0,05 mEq/kg/h), usados como "teto da faixa" | 2026-12-03 | Revisão do dono, item 1 (a sequência não consta na tabela 5-2; substituída pelo teto único sobre o K total) |
| Opções de reajuste do potássio (reduzir a vazão / reduzir o KCl, com teto fixo) | 2026-12-03 | Revisão, item 1; resposta 4 do dono (bloqueia sem números) |
| Bicarbonato "como está": déficit = (alvo − HCO₃⁻ medido) × 0,3 × peso, alvo 14 por padrão, bloqueio "alvo ≤ medido", volume de NaHCO₃ 8,4% | 2026-12-03 | Revisão, item 2 (déficit de base; respostas 6 e 7 do dono) |
| Cálcio "como está": volume = dose × peso sem espécie nem cálcio ionizado, faixa comum 0,1–3 mL/kg para os dois produtos, cálcio elementar com 9,3 mg/mL (gluconato) e 27,2 mg/mL (cloreto), produto não reconhecido tratado como cloreto | 2026-12-03 | Revisão, item 3 (faixas por espécie e apresentação; resposta 8 do dono condiciona o elementar à fonte) |
| Fonte do potássio citada como reprodução na diretriz australiana de 2024 | 2026-12-03 | Revisão, item 1 (retirada do registro) |
| Atribuição do bicarbonato ao cap. 10 do DiBartola e do cálcio ao cap. 6 (Schenck et al.) | 2026-12-03 | Revisão, itens 2, 3 e 6 (ficam como notas, não fontes) |
| Fósforo ≥ 3,0 com mensagem neutra provisória | 2026-12-03 | Revisão, item 4 (mensagem exata do dono) |
| ELE-K-06, parte do fosfato: só avisar que o K⁺ do fosfato de potássio não é somado ao K total (texto anterior do `TXT-K-09`) | 2026-12-04 | Revogação 1 da `HOMOL-001.2` (resposta 5, "entra na soma"; decisão "K⁺ do fosfato no teto"): o K⁺ do fosfato VMG entra no teto pelo ELE-K-10 |
| Aviso "Monitorização eletrocardiográfica na administração IV." (`TXT-CA-07`, `ELE_CA_AVISO_ECG`) no cartão do cálcio | 2026-12-04 | Revogação 2 da `HOMOL-001.2` (decisão do dono de 2026-12-04, "Deixa o só o texto do bsava"); fica o texto do BSAVA (`TXT-CA-12`, ELE-CA-08) |
| Bicarbonato e fosfato sem volume em mL e sem cálcio elementar (decisão provisória da `HOMOL-001` até a fonte) | 2026-12-04 | `HOMOL-001.2`: o material do dono trouxe 1 mEq/mL (NaHCO₃ 8,4%), 1,1 mmol/mL e 2 mEq/mL (fosfato VMG) e 9,3 mg/mL (gluconato); o fator do cloreto segue fora |

### 7.2 Delta em relação à linha de base antiga (AC14)

Gerado na Onda B por `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` (o teste reprova se um caso ficar sem classe ou se a contagem mudar). Os 85 casos antigos continuam executando, sem valor editado, contra o código legado (`caracterizacao-eletrolitos.test.ts`).

**Potássio (39 casos antigos, motor novo com K⁺ do fluido-base 0).** Comparados na precisão de exibição do §4: KCl no frasco (mEq e mL), concentração do KCl (mEq/L), dose (mEq/h e mEq/kg/h) e o "excede".

| Classe | Casos | O que muda |
|---|---|---|
| igual | 19 | nada nos campos comparados (faixas 1 a 5 com valores dentro do teto, frascos 100/250/500/1000 mL, KCl 1,34 e 2,56 mEq/mL, dose por kg exatamente 0,5 com 8 kg e 50 mL/h e com 6 kg e 50 mL/h) |
| P1 | 6 | K⁺ 5; 5,5; 7,5; 98,99; 99; 120 mEq/L: antes calculava como "manutenção"; agora `ELE_K_HIPERCALEMIA`, sem dose |
| TETO-BLOQUEIO | 3 | casos que excediam (antes com as opções de reajuste): agora `ELE_K_ACIMA_TETO`, sem dose (resposta 4 do dono) |
| D-T1a | 11 | entrada inválida: K⁺ negativo (antes calculava na 1ª faixa), as 8 guardas (zero ou ausente em K⁺, peso, vazão, frasco; antes a tela não fazia nada), KCl ausente (antes mostrava NaN) e peso negativo (antes mostrava dose negativa): agora `ELE_ENTRADA_INVALIDA` |
| ORDEM-D-T2 | 0 | resolvida em 2026-12-03: o caso "2ª faixa, taxa 0,5 por escrito (6 kg, 50 mL/h)" bloqueava na ordem anterior do §3 (60 × (50 ÷ 6) ÷ 1000 = 0,5000000000000001); com a multiplicação antes da divisão dá 0,5 exato e voltou a "igual" (decisão do dono "igual ao teto não excede"; sem tolerância) |

Campos que deixam de existir em todo resultado de potássio: `safeFluidRate`, `safeKclMlToAdd` e `row.maxRate` (com `row.kcl250`). O rótulo da faixa passa a ser o impresso na tabela 5-2 (por exemplo "2,1–2,5" em vez de "2,0 – 2,5").

**Substituídos, não comparáveis (28 casos):** os 15 casos antigos de bicarbonato (entrada HCO₃⁻ medido + alvo; a nova é o base excess com sinal, resposta 6) e os 13 de cálcio (sem espécie nem cálcio ionizado) ficam cobertos pelos golden B01–B10 e C01–C29. Fósforo (9) e magnésio (9) antigos seguem só como linha de base do legado.

## 8. Assinatura

O dono assina esta especificação no termo (`08-termo-de-homologacao.md`). Toda mudança de fórmula, tabela, coeficiente, limite, faixa, fonte ou arredondamento exige nova `engineVersion` (plano §6).
