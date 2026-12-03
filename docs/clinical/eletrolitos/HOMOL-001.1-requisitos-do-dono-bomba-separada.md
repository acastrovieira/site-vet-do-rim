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

## Pendências para a HOMOL-001.1 (perguntas ao dono)

1. Referência completa de **Cook e Heinz** (título, periódico ou livro, ano, página) e da **AAHA** (título, ano; a tabela 11 foi citada).
2. Conferência pessoal dessas fontes pelo dono (status atual: informadas, não conferidas por agente).
3. Quais **preparos validados** ficam disponíveis por tipo de acesso (KCl, diluente, proporção), já que o dono restringe a oferta a composições validadas.
4. Como o veterinário informa **duração** e **momento da reavaliação**, e o que a tela faz com eles.
5. Como informar o K⁺ do **fosfato de potássio** e das demais infusões.
6. Interação com a `HOMOL-001`: a tabela 5-2 indica 80 mEq/L na faixa de K⁺ sérico < 2,0, acima do gatilho de 60 mEq/L. Enquanto a bomba separada não existir, o que a calculadora mostra nessa faixa (pergunta levada ao dono na `HOMOL-001`).
