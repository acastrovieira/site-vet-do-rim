# HOMOL-001.1 — Requisitos brutos do dono: bomba separada de potássio

> **Estado:** insumo para a story `HOMOL-001.1` (a redigir pelo @sm). **Não é regra vigente** e nada daqui está implementado.
> Texto fornecido pelo dono (médico veterinário responsável) em 2026-12-03, transcrito sem alteração. Nenhum agente teve acesso às obras citadas; as referências estão como o dono as informou, **incompletas onde indicado** (ver "Pendências").

## Texto do dono (2026-12-03, segunda mensagem)

Eu adotaria 60 mEq/L de K⁺ final na bolsa principal como gatilho para a calculadora propor reposição separada. Usaria esse gatilho tanto em acesso periférico quanto central para que a equipe possa ajustar a fluidoterapia e a reposição de K⁺ de forma independente. No acesso central, 60 mEq/L seria uma decisão operacional do protocolo. A AAHA não estabelece um máximo por tipo de acesso.

### Tabela proposta para a story da bomba separada

| Administração | Regra proposta para a calculadora | Fundamentação |
|---|---|---|
| Bolsa principal, acesso periférico | Até 60 mEq/L de K⁺ final, permitir cálculo na bolsa. Acima de 60, propor bomba dedicada. | DiBartola e de Morais, 4ª ed., p. 107, orientam que a concentração geralmente fique em até 60 mEq/L pelo risco de dor e lesão venosa periférica. Na mesma página, os 80 mEq/L da tabela 5-2 correspondem à quantidade de KCl a adicionar no cenário mais grave. |
| Bolsa principal, acesso central | Usar o mesmo gatilho de 60 mEq/L para propor bomba dedicada. Registrar como escolha institucional. | Os 200 mEq/L da tabela 11 da AAHA são um exemplo de K adicionado para um cão de 10 kg a 25 mL/h. A tabela não especifica o acesso vascular. |
| Bomba dedicada, acesso periférico | Propor até 200 mEq/L de K⁺ final, em preparo padronizado para essa via. | Cook e Heinz descrevem 1 parte de KCl 2 mEq/mL + 9 partes de diluente. Com diluente sem K⁺, 2 mEq ÷ 10 mL = 0,2 mEq/mL = 200 mEq/L. |
| Bomba dedicada, acesso central | Propor até 400 mEq/L de K⁺ final, em preparo padronizado para essa via. | Os autores descrevem 1 parte de KCl 2 mEq/mL + 4 partes de diluente. Com diluente sem K⁺, 2 mEq ÷ 5 mL = 0,4 mEq/mL = 400 mEq/L. |

Os 200 e 400 mEq/L são concentrações derivadas das diluições publicadas. Adotá-las como máximos da calculadora é uma decisão de protocolo. O sistema deve usar o volume final do preparo e contar também o K⁺ presente no diluente. Para preparos com água estéril ou com os limites de osmolaridade de 600–650 e 1.250 mOsm/L, não consigo confirmar nessas referências uma regra geral aplicável a todas as misturas. Eu deixaria disponíveis apenas os preparos cuja composição final tenha sido validada para o acesso selecionado.

### Comportamento da calculadora

1. O veterinário confirma a taxa-alvo, a duração e o momento da reavaliação. A calculadora estima a concentração necessária na bolsa. Se ultrapassar o gatilho, oferece reposição separada e mostra a concentração final, a vazão da bomba e a nova vazão do soro principal.
2. Todo mL administrado entra na meta hídrica. Durante a sobreposição, vazão principal = meta total − vazão da bomba de K⁺ − demais vazões contabilizadas. Se o resultado for negativo, o plano exige revisão. Ao iniciar, alterar ou encerrar uma infusão, a calculadora recalcula as vazões e o K⁺ entregue.
3. Todo K⁺ administrado entra no teto de rotina de 0,5 mEq/kg/h. A conferência usa as vazões finais de todas as linhas, inclusive o K⁺ do fluido-base e do fosfato de potássio. Acima do teto, o sistema solicita revisão da dose ou duração. A linha dedicada deve estar identificada, com orientação de não administrar bolus nem fazer flush pela linha de KCl.
4. Infusão com K⁺ desconhecido: contabilizar a vazão integralmente, exibir a dose conhecida de K⁺ e marcar o total como incompleto. O veterinário pode informar a composição ou confirmar pelo rótulo que a solução contém zero K⁺. Enquanto faltar esse dado, a interface não deve indicar "dentro do teto".

### Teste de aceitação (paciente de 10 kg)

Meta hídrica de 50 mL/h, taxa de K⁺ de 0,4 mEq/kg/h confirmada pelo veterinário, fluido-base sem K⁺ e nenhuma outra infusão. A necessidade é 10 × 0,4 = 4 mEq/h. Pela bolsa principal seriam necessários 4 ÷ 0,050 = 80 mEq/L, acionando o gatilho proposto de 60. Com uma solução dedicada validada de 200 mEq/L, a bomba entrega 4 ÷ 0,2 = 20 mL/h. A tela deve mostrar soro principal 30 mL/h + reposição de K⁺ 20 mL/h = 50 mL/h, com K⁺ total de 0,4 mEq/kg/h.

## Texto do dono (2026-12-03, primeira mensagem)

Transcrito em "Fora de escopo" da story `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md` (regras 1 a 3 e o exemplo 42 mL/h + 8 mL/h = 50 mL/h).

## Texto do dono (2026-12-03, terceira mensagem: conferência das fontes)

> O dono declarou: "conferi os dois PDFs originais". Status das duas fontes abaixo: **conferidas pelo dono em 2026-12-03** (nenhum agente teve acesso a elas).

Conferi os dois PDFs originais. A bibliografia e as proporções por acesso estão documentadas. A pendência clínica é definir qual apresentação de KCl e qual diluente a equipe aprova para cada preparo disponível na calculadora.

### 1. Referências e páginas conferidas

- Cook A, Heinz J. Evaluation and Management of the Hypokalemic Patient. *Today's Veterinary Practice*, julho/agosto de 2022, pp. 108–114. A p. 110 traz o KCl a 2 mEq/mL, as diluições por acesso e o uso de cateter dedicado com bomba de seringa. A p. 112, figura 2, traz os intervalos de reavaliação por cenário. A p. 113 apresenta um preparo em seringa com Ringer lactato.
- Pardo M, Spencer E, Odunayo A, Ramirez ML, Rudloff E, Shafford H, Weil A, Wolff E. 2024 AAHA Fluid Therapy Guidelines for Dogs and Cats. *Journal of the American Animal Hospital Association*, 2024, vol. 60, nº 4, pp. 131–163. DOI 10.5326/JAAHA-MS-7444. A tabela 11 fica na p. 149. Os 200 mEq/L aparecem como quantidade de K⁺ adicionada no exemplo de um cão de 10 kg recebendo 25 mL/h. A tabela não especifica o acesso vascular.

### 2. O que a conferência permite atribuir às fontes

Cook e Heinz sustentam as proporções por acesso e a administração em bomba dedicada. A AAHA sustenta o cálculo da taxa de K⁺ entregue ao paciente e o teto de rotina de 0,5 mEq/kg/h. O gatilho de 60 mEq/L na bolsa principal para ambos os acessos continua sendo uma escolha proposta para o projeto. DiBartola dá respaldo ao cuidado com concentrações acima de 60 mEq/L em veias periféricas.

### 3. Preparos por acesso

| Acesso | Preparo documentado com KCl 2 mEq/mL | K⁺ final se o diluente tiver zero K⁺ |
|---|---|---|
| Periférico | 1 parte de concentrado + 9 partes de diluente | 2 mEq ÷ 10 mL = 200 mEq/L |
| Central | 1 parte de concentrado + 4 partes de diluente | 2 mEq ÷ 5 mL = 400 mEq/L |

Na p. 110, os autores especificam as proporções sem nomear o diluente. Na p. 113, usam Ringer lactato em uma seringa com outra proporção. Portanto, não consigo confirmar um preparo institucional já validado para cada acesso. Para disponibilizar cada opção, falta registrar o produto, a concentração do rótulo, o diluente aprovado e o volume final. Se o diluente contiver K⁺, a calculadora deve incluí-lo na concentração final.

### 4. Como informar duração e reavaliação

Proponho três campos na prescrição: início da infusão, duração prescrita em horas e minutos e reavaliar K⁺ em quantas horas após o início. Antes da confirmação, a tela mostra os dois horários resultantes, término previsto e próxima dosagem de K⁺. Isso permite prescrever uma infusão de três horas e programar a coleta para quatro horas após o início, por exemplo. Cook e Heinz apresentam justamente um preparo para três horas e reavaliação em quatro a seis horas no caso da p. 113. O veterinário confirma os tempos para o paciente.

### 5. Como informar o K⁺ do fosfato e das demais infusões

Para fosfato de potássio, o cadastro da apresentação deve ter dois campos de rótulo independentes: fosfato em mmol/mL e K⁺ em mEq/mL. A equipe informa o volume do produto usado no preparo, o volume final e a vazão da bomba. Assim, a mesma infusão contribui para o cálculo de fósforo, para o total de K⁺ e para o volume horário. Seu volume entra uma única vez no balanço.

Para cada outra infusão simultânea, o veterinário informa a vazão em mL/h e seleciona K⁺ conhecido, zero confirmado pelo rótulo ou K⁺ desconhecido. Quando conhecido, o sistema calcula K⁺ em mEq/h = concentração final em mEq/L × vazão em mL/h ÷ 1.000. Soma as contribuições e divide pelo peso para conferir o teto. Quando desconhecido, a vazão continua sendo descontada do soro principal, e a tela mostra "K⁺ total incompleto — conferir composição desta infusão". Isso permite fechar o cálculo de volume sem declarar que o teto de potássio foi verificado.

## Decisão do dono para a HOMOL-001 ligada a este tema (2026-12-03)

Pergunta: enquanto a bomba separada não existir, o que a calculadora mostra para K⁺ sérico < 2,0 (tabela 5-2: 80 mEq/L, acima de 60)? Resposta do dono: **"Resposta letra a)"** = mostrar os 80 mEq/L da tabela, com aviso de que passa de 60 mEq/L e do risco em acesso periférico.

## Pendências para a HOMOL-001.1 (perguntas ao dono; atualizado após a terceira mensagem)

1. **Preparos aprovados pela equipe**, por acesso: apresentação de KCl (produto e concentração do rótulo; no Brasil o motor atual lista KCl 10% a 1,34 mEq/mL e 19,1% a 2,56 mEq/mL, enquanto a fonte usa 2 mEq/mL), diluente aprovado e volume final. Sem isso nenhuma opção de preparo é oferecida.
2. Se as proporções 1+9 e 1+4 valem para apresentações de concentração diferente de 2 mEq/mL, ou se o que vale é a concentração final máxima (200 e 400 mEq/L).
3. Apresentação de **fosfato de potássio** a cadastrar (fosfato em mmol/mL e K⁺ em mEq/mL do rótulo).
4. Gatilho de 60 mEq/L na bolsa principal para os dois acessos: o dono o descreve como "escolha proposta para o projeto"; confirmar formalmente como decisão de protocolo no termo.
5. O "início da infusão" é horário de relógio: a calculadora pública não guarda dados; decidir se a tela só calcula os dois horários no momento ou se isso pertence à área `/lab`.

