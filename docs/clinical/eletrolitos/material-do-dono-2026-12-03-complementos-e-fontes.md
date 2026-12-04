# Material entregue pelo dono — complementos e fontes (2026-12-03)

**Origem:** texto colado pelo dono na sessão de 2026-12-03, depois do QA gate parcial (iteração 2) da HOMOL-001.
**Natureza:** o texto está redigido em terceira pessoa, dirigido ao "Dr. Anderson". Ele próprio declara que traz **propostas para revisão** e que **não autoriza a reativação** (item 9). Fica registrado aqui como material entregue pelo dono, **não** como decisão clínica assinada. A adoção formal de cada item depende de confirmação do dono (ver "Pontos em aberto").
**Uso:** insumo da story `HOMOL-001.2` (complementos) e do registro de fontes (`02-registro-de-fontes.md`) da HOMOL-001. Nenhum valor daqui entra no motor antes da confirmação do dono e de story validada.

## Texto recebido (literal)

```text
Dr. Anderson, conferi as concentrações e localizei os dois trechos bibliográficos. Para esta rodada, manteria o K⁺ do fluido-base digitável, o fosfato em mmol e o bicarbonato em mEq. As conversões em mL e em mg de cálcio elementar já têm fontes para as apresentações abaixo. A liberação na tela depende de vincular cada conversão ao produto correspondente e validar os casos de referência.

1. K⁺ dos fluidos-base

Os valores abaixo correspondem à bolsa original, antes de qualquer adição.

Fluido e apresentação	K⁺ na bolsa original	Fonte
Cloreto de sódio 0,9%, Fresenius Kabi Brasil	0 mEq/L	Bula brasileira. A composição contém NaCl e água para injetáveis.
Glicose 5% em água, Fresenius Kabi Brasil	0 mEq/L	Bula profissional brasileira.
Glicofisiológica, glicose 5% + NaCl 0,9%, Fresenius Kabi Brasil	0 mEq/L	Bula brasileira dessa combinação específica.
Ringer simples, Fresenius Kabi Brasil	4,0 mEq/L	Bula profissional brasileira, composição eletrolítica.
Ringer com lactato, Fresenius Kabi Brasil	4,0 mEq/L	Bula brasileira, composição eletrolítica.
Plasma-Lyte 148, Baxter	5,0 mEq/L	Rótulo do fabricante nos EUA. Conferir a apresentação brasileira antes de cadastrá-la por marca.

Texto proposto para o campo: “K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)”. Deixar o campo vazio até a digitação ou seleção do produto. Zero é um valor válido e deve ser informado explicitamente.

2. Fosfato

A bula profissional do fosfato de potássio VMG, composto pelos sais monobásico e dibásico, informa, por mL, 1,1 mmol de fósforo e 2 mEq de K⁺. Cada um desses sais tem um átomo de fósforo por unidade de fosfato. Assim, para esse produto, o cálculo usa 1,1 mmol de fosfato/mL. A inscrição “2 mEq/mL” da ampola não deve alimentar o campo de mmol/mL.

Caso de referência proposto: 2,2 mmol de fosfato ÷ 1,1 mmol/mL = 2,0 mL. Esse volume acrescenta 2,0 × 2 = 4,0 mEq de K⁺ ao total das infusões. Enquanto o produto estiver indefinido, mostrar apenas os mmol. Se houver fosfato de potássio em uso, sinalizar o total de K⁺ como incompleto até identificar a concentração.

3. Cálcio elementar

Apresentação	Fator conferido	Base documental
Gluconato de cálcio 10%, apresentação de 100 mg do sal/mL consultada	9,3 mg de Ca elementar/mL	O rótulo declara expressamente 9,3 mg, equivalentes a 0,465 mEq de cálcio por mL.
Cloreto de cálcio 10%, apresentação descrita na referência veterinária	27,2 mg de Ca elementar/mL	Valor explícito na tabela de preparações parenterais e na revisão sobre hipoparatireoidismo em cães e gatos.

Decisão proposta: manter o cálcio elementar oculto até identificar o sal e a apresentação em uso. Depois, exibir o resultado com a unidade mg de Ca elementar. Para testar a seleção do sal, 2 mL devem resultar em 18,6 mg com o gluconato citado e 54,4 mg com o cloreto citado.

4. Bicarbonato em mL

Confirmado para NaHCO₃ 8,4%: a bula informa 1.000 mEq/L de HCO₃⁻. Dividindo por 1.000 mL/L, o resultado é 1 mEq/mL. O manual de injetáveis da Secretaria de Saúde do Distrito Federal também registra essa concentração para a ampola de 10 mL e o frasco de 250 mL.

Caso de referência proposto: 5 mEq correspondem a 5 mL da solução original a 8,4%. O rótulo da saída pode ser “Volume a aspirar da solução a 8,4%”. Isso distingue o volume aspirado do volume final após diluição. Até selecionar a concentração, manter a saída em mEq.

5. Mínimos e máximos de digitação

Para os exames, as fontes sustentam faixas de medição de aparelhos identificados. Proponho usá-las para pedir conferência quando o laboratório de origem for desconhecido. Um bloqueio universal poderia rejeitar um resultado válido de outro método.

Campo	Mínimo e máximo documentados	Comportamento proposto
Excesso de base, BE	−30 a +30 mEq/L, no Abbott i-STAT CG8+	Aceitar sinal negativo, positivo e zero. Fora dessa faixa, pedir conferência do método e da unidade.
Cálcio ionizado, iCa	0,25 a 2,50 mmol/L, no i-STAT CG8+	Mostrar a unidade junto ao campo. O aparelho também pode fornecer mg/dL, com valores numéricos diferentes.
Fósforo sérico, P	0,2 a 16,1 mg/dL, no IDEXX Catalyst Dx	Aceitar resultado quantitativo conforme o método. Se o laudo disser “>16,1”, preservar o sinal e impedir que 16,1 seja usado como valor exato.
K⁺ do fluido-base original	0 a 5 mEq/L nas seis apresentações do item 1	Bloquear negativos. Acima de 5, pedir conferência do rótulo e se a bolsa já foi suplementada. O máximo de 5 vale apenas para essa lista.

6. Textos clínicos que podem permanecer

O tempo de infusão do cálcio precisa acompanhar a indicação e a espécie. Para os dois contextos que consegui conferir, proponho estas redações:

Contexto da tela	Texto proposto	Fonte
Gato com hipocalcemia, gluconato de cálcio 10% IV	“Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente.”	BSAVA, 10ª ed., parte A, p. 60, seção de gatos.
Cão ou gato com cardiotoxicidade por hipercalemia, gluconato de cálcio 10% IV	“Administrar ao longo de 10–15 minutos, com monitorização eletrocardiográfica contínua.”	Revisão veterinária Emergency management of hyperkalemia in dogs and cats — Part 2. Essa fonte sustenta expressamente “ECG contínuo” nessa indicação.

Os demais textos antigos continuam pendentes de comparação com a redação integral da tela.

7. Bryant, BSAVA e concentrações de KCl

* Bryant, Susan (org.). Anesthesia for Veterinary Technicians. Wiley-Blackwell, 2010. ISBN 978-0-8138-0586-3. Localizei o trecho na página 553 do arquivo digital consultado. O texto trata de acidose metabólica no choque, observa que restaurar a perfusão pode corrigir a acidose e apresenta a fórmula 0,3 × déficit de base × peso (kg). Nesse contexto, descreve administrar inicialmente ¼ a ½ do valor calculado e repetir a gasometria em 30 minutos. Para a tela, o detalhe decisivo é o sinal: BE −10 corresponde a déficit de base 10. Um BE positivo não deve ser convertido em déficit tomando seu valor absoluto. Não consigo confirmar que a paginação dessa cópia coincida com a edição impressa.
* Allerton, Fergus (ed.). BSAVA Small Animal Formulary, Part A: Canine and Feline. 10ª ed., 2020. ISBN 978-1-910443-70-5, conforme o expediente do exemplar consultado. Conferi a página impressa 60, correspondente à página 76 do PDF. Ela distingue cães e gatos. Para cães, descreve gluconato/borogluconato e uma alternativa com cloreto. Para gatos com hipocalcemia, descreve gluconato 10%, tempo de infusão e conduta diante de alterações no ECG. A seção felina dessa página sustenta especificamente o gluconato.
* KCl 10% = 1,34 mEq de K⁺/mL e KCl 19,1% = 2,56 mEq de K⁺/mL. O primeiro valor consta no manual de injetáveis do HUPE/UERJ e o segundo na bula da Farmarin. A conferência por massa dá o mesmo resultado arredondado: 100 ÷ 74,55 = 1,34 e 191 ÷ 74,55 = 2,56, usando mg de KCl por mL e 74,55 mg/mmol. Cada mmol de KCl fornece 1 mEq de K⁺.

8. Canal de incidente e plantão

Pendente de definição pela equipe. Não consigo confirmar um canal institucional monitorado nem quem está de plantão. Para fechar este item, basta informar o nome do canal e a função responsável por recebê-lo. O contato pessoal fica fora do repositório.

9. Aprovação e assinatura

Pendente até a versão implementada. Os textos acima são propostas para revisão. Os exemplos numéricos são candidatos a casos de referência. A aprovação dos textos e a assinatura dos casos e do termo devem identificar a versão efetivamente revisada pelo responsável clínico. Esta conferência documental não autoriza a reativação.
```

## Leitura do agente (interpretação, não decisão)

O que o material cobre em relação às pendências da HOMOL-001 e da HOMOL-001.2:

| Pendência | Situação após este material |
|---|---|
| Fonte do KCl 1,34 e 2,56 mEq/mL (potássio) | Fontes nomeadas (manual de injetáveis do HUPE/UERJ; bula Farmarin) e conferência por massa. **Falta a referência completa** de cada documento (título, edição/ano, página ou seção). |
| Bryant: página e ISBN (bicarbonato) | ISBN 978-0-8138-0586-3; trecho na p. 553 **do arquivo digital**; o próprio texto diz que não confirma a paginação impressa. |
| BSAVA p. 60 e ISBN (cálcio) | ISBN 978-1-910443-70-5; p. 60 impressa (p. 76 do PDF) conferida quanto a espécie e produto. O texto **não repete os números de dose** em vigor (gluconato cão 0,5–1,5 mL/kg, gato 1,0–1,5; cloreto cão 0,05–0,10). |
| Marca de conferência do aviso de 60 mEq/L (potássio) | **Não tratada.** |
| Marca formal de conferência do Compendium (fósforo) | **Não tratada.** |
| Canal de incidente e plantão | **Pendente** (item 8). |
| Aprovação dos textos e assinatura dos 88 casos e do termo | **Pendente** (item 9). |
| Dois formatos de exibição (cálcio "5,00 mL"; bicarbonato total com 1 casa) | **Não tratados.** |
| Redação do texto do fósforo na faixa 1,5 a < 3,0 | **Não tratada.** |
| Complementos (HOMOL-001.2): K⁺ do fluido-base, fosfato em mL, cálcio elementar, bicarbonato em mL, faixas de digitação, textos antigos | Propostas e fontes entregues nos itens 1 a 6. |

## Pontos em aberto para o dono

1. **Adoção.** O dono adota os itens 1 a 7 como decisões suas, com as fontes conferidas por ele?
2. **K⁺ do fluido-base.** Na rodada final a resposta foi "Lista de fluidos"; este material propõe manter o campo digitável nesta rodada. Qual vale para a HOMOL-001.2: só digitável, ou digitável com a lista do item 1 como atalho?
3. **Faixas de digitação (item 5).** Na rodada final a resposta foi "Vou definir tetos"; este material propõe pedir conferência em vez de bloquear. Falta definir o que fazer com BE negativo muito próximo de zero (achado UX-ELE-03 do QA: BE −0,0000001 gera "de 0 a 0 mEq").
4. **Texto de hipercalemia (item 6).** A calculadora homologada não tem indicação de hipercalemia; o módulo de cálcio trata hipocalcemia. Incluir esse contexto é escopo novo. Entra ou fica fora?
5. **Tempo de infusão em cão com hipocalcemia.** O item 6 só traz redação para gato. Sem fonte conferida, a tela não mostra tempo de infusão para cão.
6. **Plasma-Lyte 148.** A fonte é rótulo dos EUA; o próprio texto pede conferir a apresentação brasileira antes de cadastrar por marca.
7. **Referências completas** das bulas, rótulos e manuais citados (itens 1 a 4 e 7) e das duas revisões citadas sem dados bibliográficos (hipoparatireoidismo; "Emergency management of hyperkalemia in dogs and cats — Part 2").

## Respostas do dono aos pontos em aberto (2026-12-03, literal)

Perguntas feitas na sessão, na ordem: (1) adoção dos itens 1 a 7 como decisões suas, com as fontes conferidas por você; (2) a p. 60 do BSAVA traz exatamente gluconato 10% cão 0,5–1,5 mL/kg, gato 1,0–1,5 mL/kg e cloreto 10% cão 0,05–0,10 mL/kg; (3) K⁺ do fluido-base: só digitável ou com lista; (4) faixas de digitação e menor BE negativo aceito; (5) texto de hipercalemia entra ou fica fora; (6) tempo de infusão em cão com hipocalcemia; (7) referências completas.

```text
1 sim
2 sim
3 quero que vc liste o tipo de solução e a concentração de potássio de cada uma delas pra agilizar o cálculo
4 o BE vem com uma casa decimal apenas podendo ser positivo negativo ou 0
5 tem que criar um escopo novo não sei se cabe qui na calculadora de reposição.
6 vou procurar a fonte e definir o tempo de infusão proposto com segurança para cães e gatos.
7 ok não coloque se não tiver claro, não suponha e nem invente
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. Itens 1 a 7 do material passam a ser decisões do dono, com fontes declaradas conferidas por ele. Os itens 8 e 9 seguem pendentes.
2. Doses do BSAVA 10ª ed., p. 60, confirmadas pelo dono como estão no motor.
3. O campo de K⁺ do fluido-base ganha uma lista com o tipo de solução e o K⁺ de cada uma (as seis do item 1). Interpretação: escolher na lista preenche o valor; continua possível digitar o valor para um fluido fora da lista.
4. O BE aceita no máximo uma casa decimal, com sinal positivo, negativo ou zero. Consequência: o menor BE negativo é −0,1 (resolve o achado UX-ELE-03). BE zero ou positivo continua sem cálculo (decisão anterior). Fora de −30 a +30, pede conferência (item 5 do material, adotado na resposta 1).
5. Cálcio na cardiotoxicidade por hipercalemia fica **fora** da HOMOL-001 e da HOMOL-001.2. É escopo novo, ainda sem story e sem definição de onde cabe.
6. Tempo de infusão do cálcio: pendente do dono para cães e gatos. Interpretação: até ele entregar a fonte e a redação, a tela não mostra tempo de infusão para nenhuma espécie (inclusive o texto de gato do item 6).
7. Referência que não estiver completa e clara não entra no registro de fontes. Consequência: o que depender só de fonte incompleta continua oculto. É o caso do fator 27,2 mg/mL do cloreto de cálcio (as duas bases citadas não têm dados bibliográficos) e do Plasma-Lyte 148 por marca (rótulo dos EUA).

### Confirmação posterior do dono (2026-12-03, literal)

```text
Item 3 perfeito mantenha a possibilidade de digitar se um fluido não estiver listado
```

O item 3 deixa de ser interpretação: lista de soluções com o K⁺ de cada uma **e** digitação livre para fluido fora da lista. O item 6 (tempo de infusão) segue pendente.

### Tempo de infusão do cálcio — decisão do dono (2026-12-03, literal)

Pergunta feita: se o cão usa o mesmo tempo de infusão do gato (10–20 minutos, redação do item 6, BSAVA 10ª ed., parte A, p. 60), onde isso está escrito e se a redação vale para as duas espécies.

```text
Sim mantém o mesmo tempo e fonte para ambos os casos
```

Decisão: o texto do item 6 para gluconato de cálcio 10% IV na hipocalcemia vale para **cão e gato**, com a mesma fonte (BSAVA Small Animal Formulary, 10ª ed., parte A, p. 60), declarada pelo dono:

> "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente."

Leitura do agente (a confirmar): a redação foi dada para o **gluconato**. Para o cloreto de cálcio 10% em cão não há texto de tempo de infusão decidido; a tela não mostra tempo de infusão nesse caso.

## Respostas do dono às perguntas abertas da HOMOL-001.2 (2026-12-03, literal)

Perguntas feitas na sessão: (1) o que "pedir conferência" faz fora da faixa — a) avisa e calcula, b) exige marcar "conferi o valor e a unidade" antes de calcular, c) bloqueia; (2) BE digitado com duas casas: recusa e pede uma casa, ou arredonda; (3) fósforo com sinal no laudo (">16,1" ou "<0,2"); (4) fosfato em mL: total das 6 horas, taxa por hora ou os dois, e se há outro produto além do fosfato de potássio VMG; (5) K⁺ que vem do fosfato: só informação no cartão do fósforo ou entra na conta do teto de 0,5 mEq/kg/h. As perguntas 6 a 10 (arredondamento dos novos volumes, bicarbonato em mL, dois avisos de ECG, redação do texto do fósforo, cloreto de cálcio em cão) não foram respondidas nesta mensagem.

```text
1 b
2 recusa e Ped uma casa
3 recusa e não caulcula pede pra corrigir
4 os dois volume total , diluição se houver necessidade e cálculo em
Ml / hora ajustando o cálculo pela concentração após diluição, não conheço outro produto
5 entra na soma
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. Fora da faixa documentada, a tela exige uma confirmação marcada ("conferi o valor e a unidade") antes de calcular.
2. BE com mais de uma casa decimal é recusado, com pedido de uma casa.
3. Fósforo com sinal (">16,1", "<0,2") é recusado, sem cálculo, com pedido de correção.
4. Fosfato: a tela mostra o volume total e a taxa em mL/h. Há diluição "se houver necessidade", e a taxa em mL/h usa a concentração após a diluição. Único produto: fosfato de potássio VMG. **Faltam dados do dono** para a diluição: quando ela é necessária, com qual diluente e para qual concentração ou volume final. Sem isso, nenhuma regra de diluição entra.
5. O K⁺ do fosfato de potássio entra na soma do teto de 0,5 mEq/kg/h. Isso **revoga** a decisão anterior (aviso fixo de que o K⁺ do fosfato não é somado). Falta definir como a aba de potássio recebe esse valor.

## Respostas do dono às perguntas 6 a 10 da HOMOL-001.2 (2026-12-03, literal)

Perguntas feitas: (6) arredondamento dos novos volumes (mL de fosfato, mL de bicarbonato, mg de cálcio elementar): trunca para baixo como no cálcio ou arredonda, e o mg de cálcio elementar parte do volume exato ou do exibido; (7) bicarbonato em mL: sempre 8,4% ou com seletor, e se o total de 100% também aparece em mL; (8) dois avisos de ECG no cálcio: ficam os dois ou o novo substitui o antigo; (9) trocar o texto do fósforo para "de 1,5 a menos de 3,0 mg/dL"; (10) cloreto de cálcio 10% em cão: mesmo texto de 10–20 minutos, outro, ou sem tempo de infusão.

```text
6 Arredonda para Baixo e usa o volume exato
7 bicarbonato sempre 8,4% , indicar se precisa diluir e ajusta o cálculo pela
Diluição qdo necessário
8 quais são os avisos?
9 pode trocar sim
10 mesmo texto é mesma referência
```

### Leitura do agente (interpretação; o dono pode corrigir)

6. Os novos valores exibidos são arredondados para baixo (truncados); o mg de cálcio elementar parte do volume exato, não do exibido.
7. Bicarbonato sempre a 8,4%, sem seletor. O dono quer indicação de diluição e ajuste do cálculo pela diluição. **Faltam dados do dono**: quando diluir, diluente, proporção e fonte. Sem isso, nenhuma regra de diluição entra. Não foi respondido se o total de 100% aparece em mL.
8. Sem decisão; o dono pediu para ver os dois avisos.
9. Texto do fósforo passa a "de 1,5 a menos de 3,0 mg/dL".
10. O texto de tempo de infusão (10–20 minutos, BSAVA 10ª ed., parte A, p. 60) vale também para o cloreto de cálcio 10% em cão, com a mesma referência declarada pelo dono.

## Diluição — decisão do dono (2026-12-03, literal)

Pergunta feita: quando diluir fosfato e bicarbonato, com qual diluente, em que proporção e com qual fonte; ou, como alternativa, o veterinário digita o volume final e a tela só recalcula.

```text
Diluição coloca uma casa pra prencher caso faça diluição, por exemplo o volume total deu 5 ml eu dilui numa seringa de 20 ml completando com soro fisiológico a calculadora calcula a concentração da nova diluição e ajusta a taxa de infusão. Sem uma regra de
Diluição fixa mas se for
Diluir o usuário informa e a calculadora corrige
```

### Leitura do agente (interpretação; o dono pode corrigir)

- Não há regra clínica de diluição: a tela **não** indica quando diluir, nem diluente, nem proporção.
- Há um campo **opcional** de volume final após a diluição (mL). Vazio = sem diluição.
- Preenchido, a tela calcula a concentração da solução diluída (quantidade ÷ volume final) e ajusta a taxa em mL/h.
- Exemplo do dono, como caso de referência candidato: volume calculado 5 mL, volume final 20 mL.
- Volume final menor que o volume calculado é entrada inválida (leitura do agente: não existe diluição que reduza o volume).
- Vale para o fosfato e para o bicarbonato (resposta 7). No bicarbonato não há taxa de infusão decidida; a tela mostra só a concentração após a diluição.

## K⁺ do fosfato no teto do potássio — decisão do dono (2026-12-03, literal)

Pergunta feita: como o K⁺ do fosfato de potássio chega à conta do teto de 0,5 mEq/kg/h — a) a aba de potássio pergunta se o paciente recebe fosfato de potássio, pede a taxa e soma sozinha (sugestão); b) o veterinário copia o K⁺ por hora do cartão do fósforo.

```text
a aba de potássio pergunta se o paciente recebe fosfato de potássio, pede a taxa e soma sozinha (sugestão)
```

### Leitura do agente (interpretação; o dono pode corrigir)

- A aba de potássio ganha a pergunta "paciente recebe fosfato de potássio?" (sem resposta pré-marcada). Se sim, pede a taxa do fosfato e soma o K⁺ correspondente (2 mEq de K⁺ por mL do produto VMG, item 2 do material) ao KCl e ao K⁺ do fluido-base no teste do teto.
- O aviso fixo de que o K⁺ do fosfato não é somado é revogado. O K⁺ de **outras** infusões continua fora da soma, com aviso.
- Em qual unidade a taxa do fosfato é pedida (mmol/kg/h, como a aba de fósforo calcula, ou mL/h do produto) fica para a validação da story.

## ECG no cálcio e bicarbonato em mL — decisões do dono (2026-12-04, literal)

Perguntas feitas: (1) avisos de ECG no cálcio — a) ficam os dois, b) o texto novo substitui o antigo, c) fica o antigo e sai a frase do novo; (2) bicarbonato: o total calculado (100%) também aparece em mL, ou só a faixa de 25% a 50%.

```text
1 Deixa o só o texto do bsava
2 aparece o total e as faixas tb descrito separadas
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. No cartão do cálcio fica só o texto de tempo de infusão atribuído ao BSAVA (que já contém "Monitorar o ECG, se possível"). O aviso antigo TXT-CA-07 ("Monitorização eletrocardiográfica na administração IV.") sai.
2. O bicarbonato mostra em mL o total (100%) e a faixa de 25% a 50%, em linhas separadas e identificadas. O total continua rotulado como total, não como dose (decisão anterior).

## Diluição do bicarbonato — decisão do dono (2026-12-04, literal)

Pergunta feita: no bicarbonato a tela mostra três volumes (25%, 50% e total) e não sabe qual foi aspirado — a) o usuário digita o volume aspirado e o volume final, e a tela calcula a concentração (sugestão); b) digita só o volume final e a tela mostra a concentração para cada um dos três volumes. Também foi apontado que os mEq seguem arredondados e os mL novos são truncados (exemplo "0,1 mEq" e "0,07 mL").

```text
você digita o volume aspirado e o volume final, e a tela calcula a concentração (sugestão: é o que reflete o que foi feito de fato);
A diluição deve ser informada para cada uma das faixas de dose do bicarbonato 25% 50% indicados
A questão dos valores truncados eu não entendi direito mas a questão da diluição serve justamente para esses caso de pacientes pequenos
```

### Leitura do agente (interpretação; o dono pode corrigir)

- Dois campos opcionais no bicarbonato: volume aspirado da solução a 8,4% (mL) e volume final após a diluição (mL). Vazios = sem diluição.
- Preenchidos, a tela calcula a concentração da solução diluída: volume aspirado × 1 mEq/mL ÷ volume final (mEq/mL).
- Com essa concentração, a tela mostra o volume **da solução diluída** correspondente a cada dose indicada: 25% e 50% (mEq da dose ÷ concentração diluída). Leitura do agente: o total (100%) também aparece em volume diluído, em linha separada e rotulado como total, por coerência com a decisão de 2026-12-04 sobre o total em mL.
- Sem regra clínica de diluição: a tela não indica quando diluir, diluente nem proporção.
- Volume final menor que o volume aspirado é entrada inválida.
- Arredondamento do mEq do bicarbonato: sem decisão nova; segue a regra da story-mãe. O dono declarou não ter entendido a pergunta; fica para explicar de novo na aprovação final (AC22).

## Diluição do bicarbonato — correção do dono (2026-12-04, literal)

Contexto: depois de ler a leitura do agente da seção anterior (dois campos: volume aspirado e volume final), o dono corrigiu.

```text
O volume aspirado será calculado pela ferramenta mostrando o volume a ser administrado e se eu diluir coloco o volume total  ou o volume de soro misturado pra diluir
```

### Leitura do agente (interpretação; o dono pode corrigir) — SUBSTITUI a leitura da seção anterior

- O usuário **não digita** o volume aspirado: a ferramenta já o calcula (mL da solução a 8,4% para cada dose).
- Para cada dose indicada (25% e 50%; decisão anterior "a diluição deve ser informada para cada uma das faixas") há **um** campo opcional de diluição. Vazio = sem diluição.
- Preenchido, a tela calcula a concentração da solução diluída daquela dose (mEq da dose ÷ volume final) e mostra o volume a administrar.
- O dono citou duas formas de informar a diluição: "o volume total" ou "o volume de soro misturado". **Pendente de escolha do dono.** Até ele escolher, o campo pede o **volume final total** (mesma forma do exemplo que ele deu para o fosfato: 5 mL completados para 20 mL).
- A linha do total (100%) não recebe campo de diluição (leitura do agente: o total não é dose).
- Volume final menor que o volume calculado da dose é entrada inválida.

## Diluição — dois campos ligados, decisão do dono (2026-12-04, literal)

Pergunta feita: informar a diluição por (a) volume final total ou (b) volume de soro adicionado.

```text
Acho que pode ter as duas formas ou o volume total da diluição ou o volume de soro aspirado . Se mexe em um mexe no outro tb ... por exemplo dose deu 5 ml eu coloquei o volume total de 20 ele já sabe que foi 15 de soro, se eu quiser mudar o volume de soro pra 10 ele já ajusta o volume total para 15 ml , se eu quiser mudar o volume total para 12 ml ele Já mostra que vou usar 7 ml de soro entendeu
```

### Leitura do agente (interpretação; o dono pode corrigir)

- A diluição tem **dois campos ligados**: volume final total (mL) e volume de diluente adicionado (mL). Vale sempre: volume final = volume calculado da dose + volume de diluente.
- Editar um campo recalcula o outro na hora. Os dois vazios = sem diluição.
- Casos de referência do dono (volume da dose 5 mL): total 20 → diluente 15; diluente 10 → total 15; total 12 → diluente 7.
- A concentração após a diluição e a taxa (no fosfato) usam o volume final.
- Leitura do agente: vale para o fosfato e para cada dose do bicarbonato (25% e 50%), por ser o mesmo mecanismo. O rótulo do campo de diluente não cita um diluente específico (não há regra de diluente).
- Volume final menor que o volume da dose, ou diluente negativo, é entrada inválida.

## Diluente zero, fonte do aviso de 60 mEq/L e canal de incidente — respostas do dono (2026-12-04, literal)

Perguntas feitas: (1) diluente 0 deve significar simplesmente "sem diluição"; (2) fontes que travam a reativação: fonte do aviso de 60 mEq/L, marca de conferência do Compendium (fósforo), página impressa do Bryant, referência completa do manual do HUPE/UERJ e da bula Farmarin (KCl); (3) canal de incidente: nome do canal e função de quem recebe.

```text
1 sim
2 a fonte foi extrapolada da regra de 80mEq/L  a qual devida a alta osmolalidade não deve ser administrada em veia periférica., confirme as outras fontes
3 canal de suporte deve receber a queixa que pode ser enviada por e-mail para o suporte técnico.
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. Diluente 0 (ou os dois campos vazios) significa sem diluição; não é erro.
2. O aviso de 60 mEq/L **não tem fonte bibliográfica direta**: é extrapolação clínica do dono a partir da regra de 80 mEq/L (alta osmolalidade; não administrar em veia periférica). No registro de fontes entra como "decisão clínica do dono, por extrapolação", sem citação de obra. A obra que traz a regra de 80 mEq/L não foi indicada nesta resposta. As demais fontes (Compendium, página impressa do Bryant, manual do HUPE/UERJ, bula Farmarin) seguem sem conferência registrada: o agente não tem acesso às obras e não pode conferi-las no lugar do dono.
3. Canal de incidente: a queixa vai por e-mail ao suporte técnico. Faltam o endereço (ou onde ele está publicado) e a função de quem responde; contato pessoal fica fora do repositório.

### Busca pública feita pelo agente em 2026-12-04 (não substitui a conferência do dono)

O dono pediu "confirme as outras fontes". O agente não tem acesso às obras; fez apenas busca na web. Resultado:

| Fonte | O que a busca mostrou | Situação |
|---|---|---|
| Bryant, *Anesthesia for Veterinary Technicians*, Wiley-Blackwell, 2010, ISBN 978-0-8138-0586-3 | O catálogo da editora confirma título, organizadora, ano e ISBN, e informa **416 páginas** (https://www.wiley-vch.de/de/fachgebiete/medizin-und-gesundheit/anesthesia-for-veterinary-technicians-978-0-8138-0586-3). | "p. 553 do arquivo digital" **não pode ser a página impressa**. Página impressa segue pendente. O conteúdo do trecho não foi visto pelo agente. |
| Manual de injetáveis do HUPE/UERJ (KCl 10% = 1,34 mEq/mL) | Existe o "Manual para Preparo e Administração de Medicamentos Injetáveis", 3ª edição, 2025, Serviço de Farmácia HUPE/UERJ, no site hupe.uerj.br. | A entrada do cloreto de potássio **não foi vista**; valor e página seguem sem conferência. Não se sabe se é a edição que o dono consultou. |
| Bula Farmarin (KCl 19,1% = 2,56 mEq/mL) | Um site de bulas (https://bula.com.br/cloreto-de-potassio-19-1-farmarin) traz 2,56 mEq/mL para o produto. | Não é a bula oficial do fabricante nem da Anvisa; **não vale como conferência**. |
| Visser 't Hooft, Drobatz, Ward, "Hypophosphatemia", Compendium, 2005 | A busca **não localizou** o artigo. | Sem conferência. |

## Fontes pendentes e canal de suporte — material entregue pelo dono (2026-12-04, literal)

Perguntas feitas: (1) página impressa do Bryant; (2) edição e página do manual do HUPE/UERJ; (3) se o 2,56 mEq/mL veio da bula oficial da Farmarin; (4) conferência do Compendium e da figura 2 da p. 908; (5) obra de onde vem a regra de 80 mEq/L; (6) endereço do suporte técnico e quem responde.

Observação de registro: o item 6 chegou **cortado** no fim da frase e citava um segundo endereço de e-mail, de destino interno. Esse endereço foi **omitido deste registro** (contato fica fora do repositório); o trecho omitido está marcado entre colchetes.

```text
1. Bryant — página impressa pendente. A fórmula está na seção Shock do capítulo 30, Anesthesia for Nontrauma Emergency Patients, escrito por Ami Gilkey, no livro organizado por Susan Bryant. Na edição impressa de 2010, o capítulo ocupa as pp. 301–312. O número 553 pertence à cópia digital repaginada. Não consigo confirmar o número no cabeçalho ou rodapé da edição impressa na folha da fórmula. Para a referência, registraria o capítulo e a seção, deixando a página exata em aberto.
2. HUPE/UERJ — 1ª edição, 2023, p. 69. O Manual para Preparo e Administração de Medicamentos Intravenosos, do Serviço de Farmácia do Hospital Universitário Pedro Ernesto, identifica a entrada 4.48 — Cloreto de potássio 10% na página 69 do sumário. A própria entrada informa 1,34 mEq/mL.
3. Farmarin — o valor consta na bula identificada com o nome do fabricante. A seção Composição da bula do paciente declara expressamente 2,56 mEq de potássio/mL para o KCl 19,1%. A cópia que consultei está hospedada no Consulta Remédios. A Anvisa confirma a apresentação Farmarin de 191 mg/mL. Não consigo confirmar a versão vigente da bula em um canal oficial do fabricante. Para auditoria, registraria “bula Farmarin reproduzida pelo Consulta Remédios”.
4. Compendium — conferi o artigo Hypophosphatemia e a Figura 2 da p. 908.
5. 80 mEq/L — a fonte é o Merck Veterinary Manual, tabela Guideline for Potassium Supplementation in Dogs and Cats. O cabeçalho especifica a unidade: mEq de KCl a adicionar a 1 L de fluido de manutenção. A tabela indica 80 mEq para K⁺ sérico < 2,0 mEq/L e 60 mEq para 2,1–2,5 mEq/L. Ela não estabelece um teto universal de concentração final por acesso periférico. Portanto, o aviso de 60 mEq/L fica registrado como decisão de projeto proposta por mim, pendente de aprovação clínica.
6. Suporte — o endereço configurado no rodapé do Vet do Rim é contato@vetdorim.com.br, no ícone “Enviar e-mail”. Consegui confirmar o endereço no código do site. O e-mail de suporte deve ir para [endereço interno omitido do repositório] com informações sobre [texto cortado na mensagem]
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. Bryant: referência por capítulo e seção (cap. 30, "Anesthesia for Nontrauma Emergency Patients", Ami Gilkey, seção "Shock", pp. 301–312 da edição impressa de 2010). Página exata da fórmula **em aberto**, por declaração do próprio material.
2. KCl 10% = 1,34 mEq/mL: Manual para Preparo e Administração de Medicamentos Intravenosos, Serviço de Farmácia do HUPE/UERJ, 1ª edição, 2023, entrada 4.48, p. 69.
3. KCl 19,1% = 2,56 mEq/mL: "bula Farmarin reproduzida pelo Consulta Remédios", seção Composição. Versão vigente em canal oficial do fabricante não confirmada.
4. Fósforo: artigo e figura 2 da p. 908 declarados conferidos.
5. Aviso de 60 mEq/L: **sem fonte bibliográfica**. A tabela do Merck Veterinary Manual trata de mEq de KCl a adicionar por litro, não de teto por acesso periférico. O aviso (e a sua frase sobre dor e lesão venosa em acesso periférico) só permanece se o dono o aprovar expressamente como decisão clínica dele. O material o descreve como "pendente de aprovação clínica".
6. Canal público de suporte: contato@vetdorim.com.br (rodapé do site). Destino interno e conteúdo esperado da mensagem: incompletos (frase cortada). Função de quem responde: não informada.
7. Como nos materiais anteriores, o texto está em primeira pessoa de quem redigiu a conferência. As fontes entram no registro como "DECLARADA pelo dono"; a marca "CONFERIDA" depende da assinatura dele no termo.

## Aviso de 60 mEq/L, Bryant e suporte — decisões do dono (2026-12-04, literal)

Perguntas feitas: (1) aviso de 60 mEq/L, sem fonte: a) aprova como decisão clínica sua, b) aprova com outro texto, c) retira; (2) aceita o Bryant referenciado só por capítulo e seção (pp. 301–312); (3) fim da frase cortada sobre o suporte e confirmação do canal público; (4) limite do K⁺ do fluido-base em 5 ou 4 mEq/L (não respondida).

```text
1 a
2 perfeito se precisar vou procurar mais uma referência para vc confrontar com o bryant ele é referência pra qual cálculo?
3 preciso ajustar isso o e-mail o e-mail do suport e anderflowlabs@gmail.com lembra de colocar uma assinatura da anderflow labs em todas as páginas e ferramentas do projeto
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. O aviso "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico." fica, com esse texto, como **decisão clínica do dono**, sem fonte bibliográfica. Deixa de estar "pendente de aprovação clínica".
2. Bryant referenciado por capítulo e seção (cap. 30, Ami Gilkey, seção Shock, pp. 301–312), aceito pelo dono. Página exata deixa de ser pendência. O dono pode trazer uma segunda referência para o bicarbonato; não é condição.
3. E-mail de suporte informado pelo dono: `anderflowlabs@gmail.com`. O dono afirmou que "precisa ajustar isso": o rodapé do site hoje usa `contato@vetdorim.com.br`. Qual dos dois aparece ao usuário e qual recebe o incidente ainda precisa ser confirmado. Função de quem responde: não informada.
4. Pedido novo, **fora da HOMOL-001/001.2**: assinatura da Anderflow Labs em todas as páginas e ferramentas do projeto. Exige story própria; texto, link e posição não foram definidos.

## Assinatura Anderflow Labs, limite do K⁺ do fluido-base, aprovação e assinatura — dono (2026-12-04, literal)

Perguntas feitas: assinatura da Anderflow Labs — (1) texto, sugestão "Desenvolvido por Anderflow Labs"; (2) link; (3) onde, sugestão rodapé, e se a área logada entra. Em aberto: limite do K⁺ do fluido-base (5 ou 4 mEq/L); aprovação dos textos e assinatura dos casos em `PARA-O-DONO.md` (versão `eletrolitos-1.2.1`, 88 casos da 1.1.0 e 70 candidatos). O arranjo do e-mail de suporte (a/b/c) não foi respondido nesta mensagem.

```text
1 perfeito
2 anderflow.com
3 no rodapé e área logada

Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela

Aprovado o texto por mim e assinado os casos
```

### Leitura do agente (interpretação; o dono pode corrigir)

1. Assinatura do projeto (fora da HOMOL-001/001.2, story própria): texto "Desenvolvido por Anderflow Labs", com link para anderflow.com, no rodapé público e na área logada.
2. K⁺ do fluido-base: **sem faixa de conferência**. Revoga a regra do item 5 do material ("acima de 5, pedir conferência") e o AC12 da HOMOL-001.2 nessa parte. Ficam a lista de soluções com o K⁺ de cada uma e a digitação livre (confirmada pelo dono em 2026-12-03); valor negativo continua sendo entrada inválida (leitura do agente: impossibilidade física). Resolve o achado CLIN-ELE-05.
3. **Aprovação e assinatura.** O dono declara aprovados os textos e assinados os casos. A declaração foi dada sobre a versão `eletrolitos-1.2.1`. A mesma mensagem ordena uma mudança de regra (item 2), que gera versão nova do motor e altera os casos de faixa do K⁺ do fluido-base. Pela regra do termo (a assinatura identifica a versão efetivamente revisada), a assinatura vale para a 1.2.1; a versão seguinte precisa só da confirmação do dono sobre a diferença. Os dados formais do termo (identificação do responsável clínico) seguem o que `08-termo-de-homologacao.md` exigir.

## Identificação do responsável clínico para o termo — dono (2026-12-04, literal)

Pergunta feita: nome e CRMV para a linha de assinatura do termo de homologação (`08-termo-de-homologacao.md`, §4), com o aviso de que ficariam gravados no repositório.

```text
Anderson de Castro Vieira
CRMV 0839 ES
```

Uso: somente na linha de assinatura do termo, preenchida na Onda D junto com a data, o commit e a versão efetivamente assinada. Não entra em fixture, log, evento nem relatório.

## Confirmação da versão `eletrolitos-1.2.2` — dono (2026-12-04, literal)

Contexto: foi apresentado ao dono o resumo da diferença entre a 1.2.1 (sobre a qual ele declarou "Aprovado o texto por mim e assinado os casos") e a 1.2.2 — K⁺ do fluido-base sem faixa de conferência; saída do texto "Fora da faixa documentada (0 a 5 mEq/L…)"; casos F08 (5,1 mEq/L, agora calcula sem pedido) e F07 (5 mEq/L, mesmo resultado); e registros sem efeito na tela (aviso de 60 mEq/L como decisão clínica dele, Bryant por capítulo, e-mail de suporte). Pedido feito: responder "confirmo a 1.2.2".

```text
Confirmo a 1.2.2
```

Leitura do agente: a aprovação dos textos e a assinatura dos casos, declaradas em 2026-12-04 sobre a 1.2.1, passam a valer para a `eletrolitos-1.2.2`. A marcação formal (termo com data, commit e versão; `assinado: true`; estado de aprovação dos textos) é feita na Onda D, depois do gate final do @qa nessa versão, e não cobre os itens que o AC22 lista como confirmações explícitas ainda pendentes.
