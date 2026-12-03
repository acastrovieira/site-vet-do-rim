# Reposição Eletrolítica: o que conferir e assinar

Documento curto para o médico veterinário responsável. É só uma **vista** dos artefatos desta pasta; nada aqui é novo. Se houver diferença, valem os artefatos: [01 especificação](01-especificacao-clinica.md), [02 fontes](02-registro-de-fontes.md), [04 casos de referência](04-golden-cases.md), [06 conferência](06-matriz-rastreabilidade.md), [08 termo](08-termo-de-homologacao.md). Refeito em 2026-12-03 com a sua revisão depois de conferir as obras.

**Situação hoje:** a calculadora continua **fora do ar** (página "em revisão clínica", fora do Google). Magnésio, o fósforo de 0,045 mmol/kg/h, Fluidoterapia e Dieta renal continuam contidos. Nada vai ao ar sem a sua assinatura.

**Andamento técnico (2026-12-03, ainda sem nada no ar):**

- O fósforo IV já está no motor: os casos P01 a P08 abaixo são o que o motor calcula, sem nenhum valor alterado. A taxa é sempre 0,02 mmol/kg/h; 0,045 não existe no código novo.
- A tela nova (potássio, bicarbonato, cálcio e fósforo IV; magnésio só como nota) foi construída e testada, mas **nenhuma página a monta**: a página continua "em revisão clínica" até a sua assinatura (Onda D). O cálcio segue sem fechar (perguntas 5 e 6): a tela mostra o volume como `PENDENTE`, sem número.
- Teto do potássio, "igual ao teto não passa", sem mudar nenhum caso: a primeira correção (a mesma fórmula, concentração × vazão ÷ (peso × 1000), escrita em outra ordem) resolveu o caso de 6 kg, 50 mL/h e 60 mEq/L, mas **não todos**: a revisão técnica (@qa) achou 44 de 6.012 combinações com dose exatamente 0,5 que o computador ainda bloqueava por arredondamento interno (por exemplo 64,6 kg, 380 mL/h, K⁺ 1,9 e fluido-base 5: 85 × 380 ÷ 64.600 = 0,5). **Estado atual:** a decisão "passa ou não passa do teto" agora é feita com conta exata sobre os números digitados, sem o arredondamento do computador e sem tolerância. Um teste compara a calculadora com uma conta exata independente em mais de 130 mil combinações: nenhum caso igual a 0,5 é bloqueado e nenhum caso acima de 0,5 é liberado (antes da correção havia também liberações acima de 0,5 por diferenças na 15ª casa decimal, com vazões digitadas com 12 casas). 0,504 continua bloqueado.
- Números digitados com mais de 15 algarismos (por exemplo 1,9999999999999999) agora são recusados como entrada inválida, em vez de arredondados pelo computador para a fronteira (2,0). Nenhum limite clínico novo: os limites dos campos sem teto continuam na pergunta 10.
- Textos novos para aprovar (pergunta 9): os 4 avisos do fósforo com as suas palavras (TXT-P-04 a TXT-P-07) e os rótulos da tela (abas, campos, botão, títulos, TXT-UI-01 a TXT-UI-40), todos em 01 §6 como `proposta — PENDENTE`.

**Importante:** nenhum agente teve acesso aos livros e ao artigo. Os números abaixo vêm só das suas decisões de 2026-12-03 e, onde você ainda não respondeu, do padrão mais conservador (não calcular). O status de cada fonte é o que você declarou.

## 1. Casos de referência: o que a calculadora mostra

### Potássio

Paciente de 10 kg, fluido a 50 mL/h (5 mL/kg/h), frasco de 250 mL, KCl 19,1% (2,56 mEq/mL) e K⁺ do fluido-base 0, salvo indicação. Em todo resultado aparecem dois avisos: conferir a diurese (ausência de oligúria/anúria) e a função renal; e que fosfato de potássio e outras infusões simultâneas não estão somados. Na faixa K⁺ < 2,0 (sua resposta "a" de 2026-12-03) aparece também o aviso de que a concentração passa de 60 mEq/L, com risco de dor e lesão venosa em acesso periférico; a dose continua sendo mostrada.

| Caso | Entrada | A calculadora mostra |
|---|---|---|
| K01 | K⁺ 1,9 | 80 mEq/L: pôr 20,0 mEq de KCl no frasco = 7,81 mL; dose 4,000 mEq/h = 0,400 mEq/kg/h; **com o aviso de concentração acima de 60 mEq/L** |
| K02 | K⁺ 2,3 | 60 mEq/L: 15,0 mEq = 5,86 mL; 0,300 mEq/kg/h |
| K03 | K⁺ 2,8 | 40 mEq/L: 10,0 mEq = 3,91 mL; 0,200 mEq/kg/h |
| K04 | K⁺ 3,2 | 28 mEq/L: 7,0 mEq = 2,73 mL; 0,140 mEq/kg/h |
| K05 | K⁺ 4,0 | 20 mEq/L: 5,0 mEq = 1,95 mL; 0,100 mEq/kg/h |
| K06 a K09 | K⁺ exatamente 2,0 / 2,5 / 3,0 / 3,5 | vão para a faixa de **menor** suplementação (sua decisão "fronteira ↓"): 60 / 40 / 28 / 20 mEq/L |
| K10, K11 | K⁺ 4,9 e 4,99 | 20 mEq/L; 0,100 mEq/kg/h |
| K12, K13 | K⁺ 5,0 e 8,0 | **Bloqueado, sem nenhuma dose** (sua decisão P1) |
| K14 | K⁺ 3,0 a 18 mL/kg/h | 28 × 18 ÷ 1000 = 0,504 mEq/kg/h: passa de 0,5 → **bloqueado, sem dose** (padrão da pergunta 1) |
| K15, K17 | K⁺ 4,0 a 25 mL/kg/h; K⁺ 1,9 a 6,25 mL/kg/h | exatamente 0,500 mEq/kg/h: **igual ao teto não passa**, mostra a dose |
| K16, K18 | K⁺ 4,0 a 25,1 mL/kg/h; K⁺ 1,9 a 6,3 mL/kg/h | 0,502 e 0,504: **bloqueado** |
| K19 | K⁺ 3,5 a 20 mL/kg/h, fluido-base com 4 mEq/L | K total 24 mEq/L; 0,480 mEq/kg/h: mostra a dose |
| K20, K21 | K⁺ 3,5 a 21 mL/kg/h e K⁺ 4,0 a 25 mL/kg/h, fluido-base com 4 mEq/L | 0,504 e 0,600 com o K do fluido-base somado: **bloqueado** (só o KCl daria 0,42 e 0,5) |
| K22 | K⁺ 1,9, fluido-base com 5 mEq/L | K total 85 mEq/L; 0,425 mEq/kg/h |
| K23, K24 | K⁺ do fluido-base em branco ou −1 | **Bloqueado**: o campo é obrigatório e aceita 0 (padrão da pergunta 2) |
| K25 | 5 kg, K⁺ 2,5, 100 mL/h, frasco 500 mL, KCl 10% | 0,800 mEq/kg/h: **bloqueado** |
| K26 | 5 kg, K⁺ 2,0, 20 mL/h, frasco 1000 mL, KCl 10% | 60,0 mEq = 44,78 mL; 0,240 mEq/kg/h |
| K27 | K⁺ 3,0, frasco 100 mL | 2,8 mEq = 1,09 mL; 0,140 mEq/kg/h |
| K28 | K⁺ 1,99 | 80 mEq/L, mesma dose de K01, **com o aviso de concentração** |
| K29 | 5 kg, K⁺ 1,9, 20 mL/h, frasco 1000 mL, KCl 10% | 80,0 mEq = 59,70 mL; 0,320 mEq/kg/h, **com o aviso de concentração** |
| K30 | K⁺ 2,3, fluido-base com 4 mEq/L | K total 64 mEq/L; 0,320 mEq/kg/h; **sem** o aviso de concentração, porque o aviso ficou só na faixa < 2,0 (pergunta 16) |

### Bicarbonato

NaHCO₃ (mEq) = 0,3 × peso × déficit de base. A tela mostra só "de 25% a 50%" do resultado, com os avisos "um quarto a metade, administrar lentamente" e "repetir a gasometria em 30 minutos". O sistema não escolhe a fração e não mostra o total nem o volume (padrão da pergunta 4).

| Caso | Entrada | A calculadora mostra |
|---|---|---|
| B01 | déficit 10, 10 kg | de 7,5 a 15 mEq |
| B02 | déficit 7, 4,2 kg | de 2,2 a 4,4 mEq |
| B03 | déficit 18, 25 kg | de 33,8 a 67,5 mEq |
| B04 | déficit 0,1, 10 kg | de 0,1 a 0,2 mEq (efeito do arredondamento a 1 casa) |
| B05 | déficit 7,5, 3,3 kg | de 1,9 a 3,7 mEq |
| B06 a B08 | déficit 0, −10 ou em branco | **Bloqueado**: o campo recebe o déficit como número positivo (padrão da pergunta 3) |

### Cálcio

Dose IV **inicial**; o cálcio ionizado é obrigatório e só é exibido (sem julgamento), com a unidade ainda pendente (pergunta 5). Volume = dose × peso; **como exibir o volume ainda depende da pergunta 6**: até lá a tela mostra a espécie, a apresentação e o cálcio ionizado, e no lugar do volume escreve `PENDENTE`, sem número. Os volumes abaixo são o que o motor calcula, não o que a tela mostra. Em todo resultado: interpretar o ionizado com os sinais clínicos; cálcio total baixo isolado → avaliar o ionizado; monitorização eletrocardiográfica; limites só da administração inicial.

| Caso | Entrada | A calculadora mostra |
|---|---|---|
| C01, C02 | cão, gluconato 10%, 10 kg, 0,5 e 1,5 mL/kg | volume `PENDENTE` na tela (o motor calcula 5 e 15 mL; o número só aparece depois da pergunta 6) |
| C03, C04 | cão, gluconato 10%, 1,6 e 0,4 mL/kg | **Bloqueado** (fora de 0,5–1,5; abaixo do mínimo também bloqueia, padrão da pergunta 6) |
| C05, C06 | gato, gluconato 10%, 4 kg, 1,0 e 1,5 mL/kg | volume `PENDENTE` na tela (o motor calcula 4 e 6 mL) |
| C07, C08 | gato, gluconato 10%, 0,9 e 1,6 mL/kg | **Bloqueado** (fora de 1,0–1,5) |
| C09, C10 | cão, cloreto 10%, 10 kg, 0,05 e 0,10 mL/kg | volume `PENDENTE` na tela (o motor calcula 0,5 e 1 mL) |
| C11, C12 | cão, cloreto 10%, 0,11 e 0,04 mL/kg | **Bloqueado** (fora de 0,05–0,10) |
| C13 | gato, cloreto 10% | **Bloqueado**: pendente, não calcular |
| C14 | cão, cloreto 10%, 2,5 kg, 0,10 mL/kg | volume `PENDENTE` na tela (o motor calcula 0,25 mL; com 1 casa apareceria 0,3 mL = 0,12 mL/kg, acima do limite): **por isso a pergunta 6** |
| C15, C16, C17 | sem cálcio ionizado; sem espécie; apresentação desconhecida | **Bloqueado** |

### Fósforo IV

| Caso | Entrada | A calculadora mostra |
|---|---|---|
| P01 | 1,4 mg/dL, 10 kg | 0,02 mmol/kg/h = 0,2 mmol/h por 6 h; total 1,2 mmol; com os 4 avisos da sua resposta A |
| P05, P06 | 1,0 mg/dL, 4,2 kg; 0,8 mg/dL, 25 kg | 0,08 mmol/h, total 0,5 mmol; 0,5 mmol/h, total 3 mmol |
| P02, P03 | 1,5 e 2,9 mg/dL | sem cálculo IV: considerar a via oral; sem via oral, decisão clínica individual |
| P04, P08 | 3,0 e 3,5 mg/dL | só a sua frase: "Sem cálculo de reposição intravenosa para este valor." |
| P07 | fósforo em branco | **Bloqueado** (fósforo sérico obrigatório) |

### Entradas inválidas (I01 a I05)

Campo em branco, zero (exceto o K⁺ do fluido-base), negativo ou digitado errado ("1,2,3") → bloqueio com o campo indicado. Continuam os limites que o navegador já impunha: K⁺ 0,5–8 mEq/L, peso 0,5–200 kg, fluido 1–500 mL/h. "4,5" e "4.5" valem o mesmo (a vírgula não vira 45).

## 2. Valor no sistema × o que conferir na obra

| Valor no sistema | Obra (como você informou) | Status que você declarou |
|---|---|---|
| Faixas de K⁺ e 80 / 60 / 40 / 28 / 20 mEq/L de KCl; fronteira ↓ (sua decisão de implementação) | DiBartola e de Morais, cap. 5, tabela 5-2, p. 107 | **conferida** em 2026-12-03 |
| Teto de 0,5 mEq/kg/h sobre o K total | mesma tabela, nota de rodapé | **conferida** em 2026-12-03 |
| Concentrações do KCl: 19,1% = 2,56 mEq/mL; 10% = 1,34 mEq/mL (definem os mL) | **nenhuma fonte declarada** | a conferir (pergunta 8e) |
| 0,3 × peso × déficit de base; 25% a 50%; gasometria em 30 min | Bryant (org.), *Anesthesia for Veterinary Technicians*, 2010 | declarada; **falta a página** |
| Gluconato 10%: cão 0,5–1,5, gato 1,0–1,5 mL/kg; cloreto 10%: cão 0,05–0,10 mL/kg; gato pendente | BSAVA *Small Animal Formulary*, 10ª ed., p. 60 | informada; **conferência não declarada** |
| Fósforo < 1,5 mg/dL; faixa 0,01–0,03 mmol/kg/h por 6 h | Visser 't Hooft, Drobatz e Ward, *Compendium* 2005, figura 2, p. 908 | declarada; **falta a marcação formal** |
| Aviso de concentração acima de 60 mEq/L na faixa K⁺ < 2,0 | sua decisão; fundamento que você citou: DiBartola e de Morais, p. 107 | decisão sua; conferência do trecho não marcada |
| Escolha de 0,02 mmol/kg/h; corte de 3,0 mg/dL; bloqueio do K⁺ 5,0 | suas decisões (sem fonte bibliográfica) | decisão sua |

A coluna de vazão máxima do fluido da tabela 5-2 **não é usada** pelo sistema (sua decisão); ela só consta no registro de fontes e na matriz (02 e 06).

## 3. Perguntas em aberto

Entre parênteses, o que vale enquanto você não responde.

1. **Potássio acima do teto** (K total > 0,5 mEq/kg/h): (a) bloquear sem dose; (b) mostrar a dose com alerta; (c) mostrar alternativas (reduzir a vazão ou o KCl). (Padrão: (a).)
2. **K⁺ do fluido-base:** é obrigatório? Tem limite de digitação? (Padrão: obrigatório, aceita 0; vazio, negativo ou digitado errado é recusado; sem limite superior.)
3. **Sinal do bicarbonato:** (a) déficit de base positivo ("10"); (b) base excess com sinal ("−10"), convertido. (Padrão: (a); zero ou negativo bloqueia.)
4. **Bicarbonato:** mostrar também (a) o total (100%) e/ou (b) o volume de NaHCO₃ 8,4%? (Padrão: nenhum dos dois.)
5. **Unidade do cálcio ionizado:** (a) mmol/L ou (b) mg/dL. (Padrão: o cálcio não fecha sem resposta.)
6. **Cálcio:** (a) dose abaixo do mínimo: bloquear ou calcular? (b) quantas casas no volume e se pode arredondar para cima. (Padrão: (a) bloqueia; (b) sem regra, o cálcio não fecha.)
7. **Cálcio elementar:** exibir (com campo próprio e fatores com fonte conferida) ou não? (Padrão: não exibir.)
8. **Fontes:** (a) página do Bryant; (b) declarar a conferência do BSAVA; (c) marcar formalmente o *Compendium*; (d) ISBN do Bryant e do BSAVA; (e) conferir as concentrações de KCl; (f) Schenck et al., cap. 6: nota ou sai; (g) aceitar "fonte impressa, sem link". (Padrão: campos pendentes; Schenck como nota; não reativa.)
9. **Textos da tela:** aprovar ou reescrever os textos novos do inventário (01 §6) e decidir os textos antigos sem fonte (manter como informativos ou retirar). (Padrão: textos antigos retirados; texto novo sem aprovação não vai ao ar.)
10. **Limites de digitação:** (a) manter K⁺ 0,5–8, peso 0,5–200, fluido 1–500 e os campos novos só positivos; (b) mudar. (Padrão: (a).)
11. **Ressalvas ao plano de revalidação** (1 a 7, no termo): (a) aceitar; (b) transformar em bloqueio, item por item. (Padrão: sem assinatura, não reativa.)
12. **Fosfato:** (a) só taxa, duração e total em mmol; (b) informar produto e concentração para mostrar mL. (Padrão: (a).)
13. **Acesso e Google:** (a) só veterinários logados ou (b) aberta; (c) fora do Google no piloto ou (d) indexar. (Padrão: não reativa sem resposta; recomendação (a) e (c).)
14. **Suspensão e incidente:** (a) por alteração no código com novo deploy ou (b) por configuração no servidor; canal de incidente e plantão. (Padrão: (a); não reativa sem canal e plantão.)
15. **Assinar os casos de referência** K01–K30, B01–B08, C01–C17, P01–P08, I01–I05 e registrar no termo a verificação da implementação do potássio e dos limites no código. (Padrão: PENDENTE.)
16. **Aviso de concentração fora da faixa < 2,0:** você decidiu o aviso "passa de 60 mEq/L" para K⁺ < 2,0. Ele deve aparecer também quando o K total na bolsa passa de 60 mEq/L por causa do K⁺ do fluido-base (por exemplo 60 de KCl + 4 do fluido-base = 64, caso K30)? (a) sim; (b) não, só na faixa < 2,0. E confirme a página 107 do DiBartola como fundamento do aviso. (Padrão: (b), só na faixa < 2,0.)

## 4. O que assinar e onde

| O quê | Onde | Como |
|---|---|---|
| Casos de referência | [04-golden-cases.md](04-golden-cases.md) e a fixture `web/tests/unit/support/homologacao/eletrolitos.golden.ts` | trocar `PENDENTE` por `nome / CRMV / AAAA-MM-DD` e pôr `assinado: true` no caso |
| Conferência das fontes | [02-registro-de-fontes.md](02-registro-de-fontes.md) | preencher os `[PREENCHER — DONO]` e trocar a linha "Conferência do dono" por `CONFERIDA em AAAA-MM-DD (marcação do dono: Nome / CRMV)` |
| Valor no sistema × obra | [06-matriz-rastreabilidade.md](06-matriz-rastreabilidade.md), seção 2 | preencher a última coluna (`DONO (AAAA-MM-DD): …`) |
| Textos e arredondamentos | [01-especificacao-clinica.md](01-especificacao-clinica.md), §4 e §6 | trocar `proposta — PENDENTE` por `aprovado (texto do dono, AAAA-MM-DD)` ou `removido` |
| Ressalvas, verificação do potássio e dos limites, termo | [08-termo-de-homologacao.md](08-termo-de-homologacao.md) | preencher as ressalvas, trocar as duas linhas `PENDENTE` por data e assinar |
| Canal de incidente e plantão | [09-plano-monitoramento-rollback.md](09-plano-monitoramento-rollback.md) | só a referência; o contato fica fora do repositório |
