# Reposição eletrolítica — respostas do dono às perguntas abertas (2026-12-03, rodada de perguntas e respostas)

> Registro textual das respostas do dono (médico veterinário responsável) dadas por múltipla escolha nesta sessão. É insumo para a revisão da story `HOMOL-001` pelo @po e para a implementação pelo @dev. Onde a resposta depende de dado que o dono ainda vai informar, o item está marcado **PENDENTE DO DONO** e vale o padrão conservador (não exibir / não calcular) até lá.

| # | Pergunta | Resposta do dono (texto da opção escolhida) | Efeito |
|---|---|---|---|
| 1 | Cálcio ionizado: unidade do campo | "mmol/L" | Campo só em mmol/L, com a unidade no rótulo. Sem corte, sem julgamento do valor |
| 2 | Cálcio: dose abaixo do mínimo da faixa | "Bloqueia" | Fora da faixa não calcula, nem abaixo nem acima |
| 3 | Cálcio: exibição do volume (dose × peso) | "2 casas, para baixo" | 2 casas decimais, truncando (nunca arredonda para cima): 0,256 mL aparece como 0,25 mL |
| 4 | Potássio acima do teto de 0,5 mEq/kg/h | Primeira resposta: "Ajustar o resultado e colocar em infusão separada da fluido". Depois de esclarecido que a bomba separada (HOMOL-001.1) não reduz o K⁺ por hora, resposta final: "Bloqueia sem números" | Nesta versão: bloqueio, informando que o esquema passa de 0,5 mEq/kg/h e pedindo revisão da vazão ou da dose, sem números. O ajuste com infusão separada é da `HOMOL-001.1` |
| 5 | Campo "K⁺ do fluido-base (mEq/L)" | "Lista de fluidos" | Seletor de fluido com o K⁺ de cada um, mais a opção de digitar outro valor. **PENDENTE DO DONO:** quais fluidos e o K⁺ de cada um, com fonte ou rótulo. Até lá o campo continua de digitação obrigatória (0 aceito) |
| 6 | Bicarbonato: o que se digita | "BE com sinal" | O campo recebe o base excess como sai na gasometria (ex.: −10). Negativo: usa o valor absoluto como déficit de base. Zero ou positivo: bloqueia |
| 7 | Bicarbonato: saída além de 25% a 50% | "Total calculado, Volume em mL (8,4%)" | Mostra também o total da fórmula (100%), identificado como total e não como dose, e converte 25% e 50% para mL de NaHCO₃ 8,4%. **PENDENTE DO DONO:** fonte ou rótulo de "NaHCO₃ 8,4% = 1 mEq/mL". Até lá o mL não é exibido |
| 8 | Cálcio elementar em mg | "Exibir" | **PENDENTE DO DONO:** conferir os fatores 9,3 mg/mL (gluconato 10%) e 27,2 mg/mL (cloreto 10%) e indicar a fonte. Até lá não é exibido |
| 9 | Fósforo: converter para mL de produto | "Converter para mL" | **PENDENTE DO DONO:** produto e concentração do rótulo (mmol/mL de fosfato; mEq/mL de K⁺, se fosfato de potássio). Até lá só mmol. O K⁺ do fosfato não entra no teto nesta versão (aviso fixo já existente) |
| 10 | Aviso de concentração final > 60 mEq/L | "Sempre que passar de 60" | Aviso sempre que K⁺ final na bolsa (KCl + fluido-base) > 60 mEq/L, comparação estrita, e não só na faixa de K⁺ sérico < 2,0. Revoga o padrão da pergunta 16 |
| 11 | Tela: repetir frasco/KCl no resultado; seletores vazios | Marcou só "Seletores vazios" | Frasco, concentração de KCl, espécie e produto começam sem opção marcada e exigem escolha. O resultado do potássio NÃO repete frasco e KCl |
| 12 | Textos antigos sem fonte conferida | "Manter os que eu conferir" | **PENDENTE DO DONO:** lista dos textos que ficam, com a fonte de cada. Até lá todos fora da tela |
| 13 | Acesso | "Só veterinário logado" | `VetOnlyGate`, como a IRA |
| 14 | Google | "Indexar já" | Ao reativar: sai o `noindex` e a página entra no sitemap |
| 15 | Suspensão de emergência | "Por novo deploy" | Constante versionada. **PENDENTE DO DONO:** canal de incidente e responsável de plantão (contato pessoal fica fora do repositório) |
| 16 | Limites de digitação dos campos novos | "Vou definir tetos" | **PENDENTE DO DONO:** mínimo e máximo de déficit de base/BE, cálcio ionizado, fósforo sérico e K⁺ do fluido-base. Os três limites antigos (K⁺ 0,5–8; peso 0,5–200 kg; vazão 1–500 mL/h) continuam. Até lá os campos novos aceitam qualquer valor válido |
| 17 | Ressalvas ao plano de revalidação | "Aceito todas" | Potássio só avisa sobre diurese e função renal; bicarbonato sem exigir pH, perfusão, ventilação e sódio; fósforo com a contraindicação só como aviso; K⁺ 5,0 exato bloqueado embora a obra o inclua na faixa 3,6–5,0. Vão por escrito no termo; assinatura do termo continua PENDENTE |

## O que continua pendente do dono (dados em texto livre)

1. Lista de fluidos-base e o K⁺ de cada um (mEq/L), com fonte ou rótulo.
2. Produto de fosfato e concentração do rótulo.
3. Conferência dos fatores de cálcio elementar (9,3 e 27,2 mg/mL) e fonte.
4. Fonte ou rótulo de NaHCO₃ 8,4% = 1 mEq/mL.
5. Tetos de digitação dos campos novos.
6. Textos antigos que ficam, com fonte.
7. Fontes: página do trecho em Bryant 2010; conferência do BSAVA 10ª ed. p. 60; ISBN de ambos; fonte das concentrações de KCl (1,34 e 2,56 mEq/mL).
8. Canal de incidente e plantão.
9. Aprovação dos textos da tela e assinatura dos casos de referência e do termo.
