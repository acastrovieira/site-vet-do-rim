# Story HOMOL-001.2: Complementos da calculadora de Reposição Eletrolítica (fluido-base, fosfato em mL, cálcio elementar, NaHCO₃ em mL, faixas de digitação e textos com fonte)

> **ID.** `HOMOL-001.2` é o ID reservado pela `HOMOL-001` (AC37 e "Fora de escopo") para os complementos cortados da Onda D. O nome do arquivo segue o padrão `ITER-002.1.reenvio-laudo-e-refund.md`. A bomba separada de potássio é a `HOMOL-001.1`; a Onda D, se a story-mãe fechar sem ela, é a `HOMOL-001.3`. Nada desta story pertence a essas duas.

## Status

**Draft** (@sm, `*draft`, modo autônomo, 2026-12-03). Próximo passo: `@po *validate-story-draft`.

- **Esta story não é implementável de ponta a ponta hoje.** O insumo é o `material-do-dono-2026-12-03-complementos-e-fontes.md`, que o próprio dono declara como **propostas para revisão** e que **não autoriza a reativação** (item 9 do material). Pelo cabeçalho do material, "nenhum valor daqui entra no motor antes da confirmação do dono e de story validada".
- **Mecanismo de bloqueio.** Cada AC tem a coluna **Bloqueio** na tabela "Matriz de bloqueio" e uma linha "Bloqueado por" no próprio AC. A pergunta 1 (adoção) bloqueia **todo AC que traga número, texto clínico ou fonte do material**; os demais bloqueios se somam. Um AC bloqueado não é iniciado pelo @dev; vale o **padrão conservador** declarado no AC (o comportamento da `eletrolitos-1.1.0`).
- **ACs não bloqueados por pergunta** (liberados depois da validação do @po): AC14 (textos antigos continuam fora), AC16 (registro documental, sem marcar conferência), AC20 (guardrails sem enfraquecer), AC22 (contenção e invariantes), AC23 (gates).
- Perguntas ao dono: lista única no **fim** desta story (14 itens; 1 a 7 vêm do material, 8 a 14 foram acrescentadas pelo @sm).
- **Nada em produção; página contida** (`ELETROLITOS_ESTADO = 'blocked'`, `ClinicalReviewNotice`, `noindex`).

**Executor:** @dev (motor, parser, apresentação, interface, testes e redação técnica dos artefatos), @ux-design-expert consultado para o texto e a semântica do "pedido de conferência" e dos novos seletores, @analyst para o registro de fontes (artefato 2) quando o dono informar as referências, @qa para a suíte, as mutações e o `*qa-gate`, @po para validação e para o corte entre ACs liberados e bloqueados. O dono (Clínico e Administrador responsável) decide e assina; **nenhum agente escolhe regra clínica**. `git push` e PR só pelo @devops, com confirmação do dono.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results, como na `HOMOL-001`.
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`; `npm run check:migrations` só confirma que nada mudou. **Sem migration.**
**Fonte:** `docs/clinical/eletrolitos/material-do-dono-2026-12-03-complementos-e-fontes.md` (insumo principal; itens 1 a 7 e "Pontos em aberto"); `docs/clinical/eletrolitos/respostas-do-dono-2026-12-03-rodada-final.md` (respostas 5, 7, 8, 9, 11, 12 e 16); `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md` (AC37, QA Results da iteração 2: UX-ELE-03 e INFO-ELE-02, e "Perguntas ao dono ainda abertas"); `.claude/CLAUDE.md` (invariantes 5, 6 e 7).

## Story

**Como** médico veterinário responsável (Clínico e Administrador) pela calculadora de Reposição Eletrolítica,
**quero** que os complementos que ficaram de fora da primeira homologação (K⁺ do fluido-base com lista de produtos, fosfato convertido em mL por produto identificado, cálcio elementar por sal e apresentação, volume de NaHCO₃ 8,4% em mL, faixas de digitação com pedido de conferência e o texto de tempo de infusão do cálcio em gato) entrem **somente com o dado, a fonte e o produto que eu confirmar**, cada um vinculado ao produto correspondente e provado por casos de referência que eu assino,
**para que** a tela deixe de depender de conversões feitas de cabeça, sem que nenhum número ou texto clínico apareça fora do que eu aprovei e sem reativar a página antes da homologação por módulo.

## Contexto

### Origem do corte

- A `HOMOL-001` cortou, no **AC37 (a)**, seis complementos que dependem de dado do dono: **lista de fluidos-base com K⁺** (resposta 5), **mL de NaHCO₃ 8,4%** (resposta 7), **mg de cálcio elementar** (resposta 8), **mL de fosfato** (resposta 9), **textos antigos conferidos** (resposta 12) e **tetos de digitação dos campos novos** (resposta 16). No ar, e na `eletrolitos-1.1.0`, vale o padrão conservador do dono: K⁺ do fluido-base digitado, obrigatório, 0 aceito; mL e mg não exibidos; textos antigos fora; campos novos sem teto além de "válido". O **AC37 (b)** diz que cada complemento entra aqui, "quando o dono entregar o dado com fonte", com **nova `engineVersion`, golden novos e assinatura**.
- Em 2026-12-03 o dono entregou o material (texto literal em terceira pessoa, dirigido ao "Dr. Anderson", com a "leitura do agente" e sete "Pontos em aberto"). Ele **propõe** valores, fontes e comportamentos; **declara** que a aprovação dos textos e a assinatura dos casos e do termo estão pendentes e que **a conferência documental não autoriza a reativação** (item 9).
- O QA gate parcial da iteração 2 deixou dois achados que tocam esta story: **UX-ELE-03 (low)**: sem tetos, BE −0,0000001 mostra "de 0 a 0 mEq" e BE −10³⁰ mostra dígitos espúrios (depende do dono); **INFO-ELE-02**: o texto `TXT-P-02` diz "1,5 a 3,0", mas 3,0 exato vai para o `TXT-P-03`.

### Estado de partida (fatos conferidos por leitura em 2026-12-03, branch `claude/epic-babbage-iwn0h6`, HEAD `1a1bf33`)

- `ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.1.0'` e `ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'` (`web/src/lib/clinical/eletrolitos-versions.ts:16-17`). Estado `blocked`; página contida.
- O motor novo (`web/src/lib/reposicao-eletrolitica-calculator.ts`) **não tem** constante de conversão de fosfato, de cálcio elementar nem de NaHCO₃ em mL (a `HOMOL-001` E5 e o teste dos documentos provam isso). Exporta `K_AVISO_CONCENTRACAO_MEQ_L` (`:83`), `CALCIO_FAIXAS_INICIAIS_ML_KG` (`:282`), `CALCIO_IONIZADO_UNIDADE = 'mmol/L'` (`:290`) e `calcularFosforoIV` (`:431`).
- O rótulo atual do campo é `TXT-UI-11` "K⁺ do fluido-base (mEq/L)" (`web/src/lib/clinical/eletrolitos-apresentacao.ts:61`). O parser tem `readBaseExcessField` (`web/src/lib/forms/eletrolitos-form.ts:103`) e `exibirVolumeCalcio` (`:286`, truncamento do volume, decidido pelo dono na resposta 3).
- `web/src/lib/clinical/decimal-exato.ts` (BigInt) tem `somar`, `multiplicar`, `maiorQue`, `menorQue`, `textoTruncado`, mas **não tem divisão**. A conversão mmol ÷ 1,1 produz decimal que não termina (por exemplo 0,504 ÷ 1,1 = 0,45818181…); o veredito e o arredondamento exibido não podem passar por ponto flutuante (regra D-T2 da `HOMOL-001`).
- Os 88 golden da `HOMOL-001` (`docs/clinical/eletrolitos/04-golden-cases.md`; fixture `web/tests/unit/support/homologacao/eletrolitos.golden.ts`) estão com `assinado: false`.
- `ELETROLITOS_MODULOS_LIBERADOS` (AC37 c) existe **só na story-mãe**; ainda não está no código. Esta story não o cria nem o altera.
- `ruleId`s existentes: `ELE-K-01` a `08`, `ELE-HC-01` a `05`, `ELE-CA-01` a `06`, `ELE-P-01` a `05`, `ELE-GER-01` a `04` (artefato 06).

### Natureza do material (como esta story o usa)

O material **não é decisão clínica assinada** (`material-do-dono…md`, linha 4). Esta story o trata assim: (1) **transcreve** o que o material diz em cada AC, com a origem; (2) onde o material é proposta não confirmada ou está incompleto, **não decide**: abre uma pergunta e marca o AC como bloqueado; (3) o **padrão até a resposta** é sempre o comportamento atual (`eletrolitos-1.1.0`). Os "casos de referência propostos" do material entram como **golden candidatos**, não assinados.

## Matriz de bloqueio

| AC | Assunto | Origem | Bloqueado por (perguntas ao dono) | Padrão até a resposta |
|---|---|---|---|---|
| AC1 | Rótulo e estado inicial do campo de K⁺ do fluido-base | material §1; resposta 5 | 1 (item 1) | Rótulo `TXT-UI-11`; campo vazio, obrigatório, 0 aceito (já é assim) |
| AC2 | Lista de fluidos como atalho | material §1; resposta 5; AC37 (a) | 1 (item 1), 2, 6 (só Plasma-Lyte), 7 | Só digitação |
| AC3 | Fosfato em mL por produto identificado | material §2; resposta 9; AC37 (a) | 1 (item 2), 7, 9, 11 | Só mmol |
| AC4 | K⁺ do fosfato e total de K⁺ incompleto | material §2 | 1 (item 2), 7, 9, 10, 11 | Sem K⁺ do fosfato; aviso de infusões não somadas (já existente) |
| AC5 | Cálcio elementar em mg por sal e apresentação | material §3; resposta 8 | 1 (item 3), 7, 11 | Sem mg |
| AC6 | Volume de NaHCO₃ 8,4% em mL | material §4; resposta 7 | 1 (item 4), 7, 11, 12 | Só mEq |
| AC7 | Mecanismo comum de "pedido de conferência" nas faixas | material §5; resposta 16 | 1 (item 5), 3, 7, 8 | Campos novos aceitam qualquer valor válido |
| AC8 | Faixa do BE | material §5 | AC7 + 3 | Idem |
| AC9 | Faixa do cálcio ionizado | material §5 | AC7 | Idem |
| AC10 | Faixa do fósforo sérico e resultado ">16,1" | material §5 | AC7 + 13 | Idem |
| AC11 | Faixa do K⁺ do fluido-base (negativo bloqueia; acima de 5 pede conferência) | material §5 | AC7 + 2 | Negativo já é recusado |
| AC12 | BE negativo próximo de zero (UX-ELE-03) | QA iteração 2; material, ponto em aberto 3 | 3 | Comportamento atual ("de 0 a 0 mEq") |
| AC13 | Texto de tempo de infusão do gluconato em gato | material §6; resposta 12; AC37 (a) | 1 (item 6), 5, 7 | Texto fora da tela |
| AC14 | Demais textos antigos e texto de hipercalemia continuam fora | material §6 (última frase); resposta 12 | Nenhum (conservador); se a pergunta 4 for "entra", vira outra story | Fora da tela |
| AC15 | Redação do `TXT-P-02` na faixa de 1,5 a < 3,0 (INFO-ELE-02) | QA iteração 2; material, tabela de leitura | 14 | Texto atual, divergência registrada |
| AC16 | Registro de fontes (02) e rastreabilidade (06) | material, cabeçalho e §7; AC2/AC6 da mãe | Nenhum para registrar; completude depende de 7 | Campos `[PREENCHER — DONO]` |
| AC17 | Contrato, versão do motor, aritmética exata e regressão dos 88 golden | AC11, AC13 e D-T2 da mãe | 1 (qualquer item adotado) | `eletrolitos-1.1.0` |
| AC18 | Golden candidatos (não assinados) | material §§1 a 6 ("casos de referência propostos") | Os dos ACs que exercitam | Sem golden novo |
| AC19 | Interface: campos, seletores, região viva, aviso de responsabilidade | AC20, AC21, AC36 da mãe | Os dos ACs que exercitam | Interface atual |
| AC20 | Guardrails e testes de ausência atualizados sem enfraquecer | AC19 da mãe | Nenhum (acompanha cada AC liberado) | Testes atuais |
| AC21 | Artefatos 01–09, fixture e `PARA-O-DONO.md` | AC1–AC8 da mãe; pedido da tarefa | Os dos ACs que exercitam | Artefatos atuais |
| AC22 | Contenção, privacidade e invariantes | invariantes 5, 6, 7 | Nenhum | — |
| AC23 | Gates verdes e fechamento | `.claude/CLAUDE.md` | Nenhum | — |
| AC24 | **[Dono]** aprovação de textos e assinatura da versão nova | material §9; AC28 da mãe | 1 | Nada vai ao ar |

## Restrições explícitas

- **Artigo IV (No Invention).** Todo número, texto clínico, fonte e referência desta story vem do material do dono, do AC37, de um achado do QA ou do código existente. **Nenhuma referência bibliográfica nova** foi escrita pelo @sm; onde o material não dá título, ano, edição ou página, a lacuna é pergunta (pergunta 7). Textos de tela são `proposta — PENDENTE` até o dono aprovar.
- **Contenção (invariante 5).** A página segue com `ClinicalReviewNotice` e `noindex`; `ELETROLITOS_ESTADO` fica `'blocked'`; **nenhum arquivo de `web/src/app/` muda**. Esta story não abre a Onda D da `HOMOL-001` nem altera `ELETROLITOS_MODULOS_LIBERADOS`. Complemento de módulo não liberado também não vai ao ar.
- **Nada em produção sem runbook e confirmação do dono (invariante 6).** Sem deploy, sem push, sem migration (`supabase/` com diff vazio).
- **Sem PII (invariante 7).** Fixtures e relatórios só com números; nenhuma persistência, `fetch`, `localStorage`, `posthog` ou `sendBeacon` novos (guardrail do AC22 da mãe). A escolha de produto ou de fluido **não** é registrada nem enviada.
- **Magnésio, Fluidoterapia, Dieta renal, bomba separada de potássio (`HOMOL-001.1`) e Onda D** ficam intactos e fora de escopo. Nenhuma menção a "infusão separada", "bomba" ou "seringa" na tela.
- **Aritmética decimal exata** em todo veredito, comparação de faixa e arredondamento exibido novos; **contrato `ClinicalEngineResult`**: `blocked` não carrega número, dose ou valor parcial; **bump de versão do motor** antes de qualquer assinatura; **golden assinados pelo dono**; **atualização dos artefatos 01–09 e do `PARA-O-DONO.md`**.
- **Piso de cobertura não é rebaixado** (`web/tests/coverage-floor.json`); arquivo novo de `src/lib` entra em 95/90/100 com linha em `historico`.
- **Next.js 16:** só ler o guia de `web/node_modules/next/dist/docs/` se algum arquivo de `web/src/app/` precisar mudar (não deve).
- **L1/L2:** não modificar `.aiox-core/core/` nem `constitution.md`.

## Dependências

- `HOMOL-001` (Ondas A revisada, B, C, E e F feitas; QA parcial da iteração 2 PASS): motor, parser, apresentação, componente, 88 golden e artefatos 01–09 em `eletrolitos-1.1.0`. Esta story **estende** esse pacote; não o reescreve.
- **O dono**: pergunta 1 (adoção item a item) é pré-condição de qualquer AC com valor, texto ou fonte; perguntas 2 a 14 destravam ACs específicos.
- **@po**: validar esta story e decidir se divide em duas partes (ACs liberados × bloqueados) ou se mantém uma só (ver `[AUTO-DECISION]` 2).
- Independente da `HOMOL-001.1`. Se o dono responder à pergunta 10 em favor de somar o K⁺ do fosfato ao teto, essa parte pertence à `HOMOL-001.1`.

## Critérios de aceitação

Cada AC indica a origem (trecho do material, AC37 ou achado do QA). Os marcados **[Dono]** são verificações humanas e não contam para o Done técnico. "Bloqueado por" remete à pergunta numerada no fim da story.

### Grupo A. K⁺ do fluido-base

1. **Rótulo e estado inicial do campo.** Dado o campo de K⁺ do fluido-base, então o rótulo passa a "K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)" (texto proposto pelo dono, `proposta — PENDENTE` no inventário 01 §6, substituindo `TXT-UI-11`); o campo **nasce vazio**, sem valor inicial; vazio continua recusado (`ELE_ENTRADA_INVALIDA`); "0" e "0,0" são aceitos como zero explícito; negativo e malformado continuam recusados (golden I05, K23 e K24 inalterados). *Origem:* material §1 (último parágrafo); resposta 5; AC13 (d) da mãe. *Bloqueado por:* 1 (item 1).
2. **Lista de fluidos como atalho.** Dado o seletor "Fluido-base", então: (a) ele nasce **sem opção marcada** e oferece as apresentações do material, na redação do material, com o K⁺ da **bolsa original, antes de qualquer adição**: Cloreto de sódio 0,9% (Fresenius Kabi Brasil) 0 mEq/L; Glicose 5% em água (Fresenius Kabi Brasil) 0; Glicofisiológica, glicose 5% + NaCl 0,9% (Fresenius Kabi Brasil) 0; Ringer simples (Fresenius Kabi Brasil) 4,0; Ringer com lactato (Fresenius Kabi Brasil) 4,0; **Plasma-Lyte 148 (Baxter) 5,0 só entra se o dono responder à pergunta 6 em favor** (a fonte é rótulo dos EUA); (b) escolher um item **apenas preenche o campo** do AC1 com o valor; o motor continua recebendo só o número `kFluidoBaseMeqL` (nenhum identificador de produto entra no veredito do teto nem no do aviso de 60 mEq/L); o campo segue editável ("digitar outro valor", resposta 5); (c) os valores ficam numa constante versionada com `ruleId` (proposto `ELE-K-09`), fonte e data, e um teste prova que cada valor está em [0; 5] e que **escolher e digitar o mesmo número dão o mesmo resultado** (controles K19 e K22); (d) o rótulo do campo mostra a unidade e a lista não substitui o campo. *Origem:* material §1 (tabela e "Deixar o campo vazio até a digitação ou seleção do produto"); resposta 5; AC37 (a). *Bloqueado por:* 1 (item 1), 2, 6 (Plasma-Lyte), 7 (bulas e rótulo sem referência completa).

### Grupo B. Fosfato

3. **Conversão do fosfato para mL por produto identificado.** Dado o resultado `ok` do fósforo IV (P < 1,5 mg/dL) e um seletor de produto de fosfato que nasce **sem opção marcada**, quando o produto é "fosfato de potássio VMG (sais monobásico e dibásico)", então o motor devolve, **além** dos mmol atuais, o volume em mL = mmol de fosfato ÷ **1,1 mmol de fosfato/mL** (constante própria, por produto); a constante de **2 mEq de K⁺/mL** é **outra**, e a inscrição "2 mEq/mL" da ampola **nunca** alimenta a constante de mmol/mL (mutação do @qa, AC23); caso de referência: 2,2 mmol ÷ 1,1 = **2,0 mL**; **sem produto identificado, só os mmol** (comportamento atual e golden P01–P08 inalterados); a divisão é feita em aritmética exata (a divisão por 1,1 não termina em decimal), sem ponto flutuante; **quais saídas viram mL** (total em mmol, taxa em mmol/h, ambas) e **quantas casas** são perguntas 9 e 11; nenhuma instrução de diluição, de velocidade em mL/h ou de preparo é criada além do que o dono responder. *Origem:* material §2; resposta 9; AC37 (a). *Bloqueado por:* 1 (item 2), 7 (referência da bula do produto), 9, 11.
4. **K⁺ do fosfato e total de K⁺ incompleto.** Dado o produto do AC3 identificado, então o resultado mostra o K⁺ fornecido = mL × **2 mEq/mL** (no caso de referência, 2,0 mL → **4,0 mEq**); dado produto **não identificado** com fosfato de potássio em uso, então **nenhum número de K⁺ do fosfato** é mostrado e o resultado sinaliza que **o total de K⁺ está incompleto até a concentração ser identificada** (texto `proposta — PENDENTE` com as palavras do material); o K⁺ do fosfato **continua fora do teto de 0,5 mEq/kg/h do módulo de potássio** nesta story (resposta 9 da rodada final), e o aviso fixo `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` permanece; somar esse K⁺ ao teto, ou levar a sinalização ao módulo de potássio, depende das perguntas 9 e 10 e, se o dono quiser a soma entre linhas, pertence à `HOMOL-001.1`. *Origem:* material §2 (último parágrafo); resposta 9. *Bloqueado por:* 1 (item 2), 7, 9, 10, 11.

### Grupo C. Cálcio elementar

5. **Cálcio elementar em mg por sal e apresentação.** Dado o resultado `ok` do cálcio com apresentação já escolhida (o seletor é obrigatório desde a `HOMOL-001`), então o motor devolve, além do volume, os **mg de cálcio elementar** = volume × fator da apresentação: **gluconato de cálcio 10%** (apresentação de 100 mg do sal/mL consultada) **9,3 mg de Ca elementar/mL**; **cloreto de cálcio 10%** (apresentação descrita na referência veterinária) **27,2 mg de Ca elementar/mL**; o resultado traz a unidade "mg de Ca elementar"; sem apresentação identificada nada é exibido; **cloreto no gato continua bloqueado** (`ELE_CA_PRODUTO_PENDENTE`) e não mostra mg; teste de seleção do sal: **2 mL → 18,6 mg (gluconato) e 54,4 mg (cloreto)**; o equivalente 0,465 mEq/mL do rótulo do gluconato **não** é saída pedida e não entra; **casas decimais e se o mg parte do volume exato ou do volume exibido (truncado em 2 casas)** são a pergunta 11. *Origem:* material §3; resposta 8; AC37 (a). *Bloqueado por:* 1 (item 3), 7 (rótulo do gluconato, tabela de preparações parenterais e revisão sobre hipoparatireoidismo sem referência completa), 11.

### Grupo D. Bicarbonato em mL

6. **Volume de NaHCO₃ 8,4% em mL.** Dado o resultado `ok` do bicarbonato e a concentração 8,4% **selecionada**, então o motor converte os extremos de 25% e 50% (resposta 7) em mL com **1 mEq/mL** (bula: 1.000 mEq/L de HCO₃⁻ ÷ 1.000 mL/L); o rótulo da saída é **"Volume a aspirar da solução a 8,4%"**, para distinguir o volume aspirado do volume final após diluição; caso de referência: **5 mEq → 5 mL**; **até a concentração ser selecionada, a saída fica em mEq**; o total da fórmula (100%) segue **identificado como total e não como dose** e **sem conversão em mL** (a resposta 7 converte só 25% e 50%; pergunta 12 pergunta se o total também converte); nenhuma instrução de diluição é criada. *Origem:* material §4; resposta 7; AC37 (a). *Bloqueado por:* 1 (item 4), 7 (bula do NaHCO₃ 8,4% e manual da Secretaria de Saúde do Distrito Federal sem referência completa), 11, 12.

### Grupo E. Faixas de digitação com pedido de conferência

7. **Mecanismo comum.** Dado qualquer campo do grupo (BE, cálcio ionizado, fósforo sérico, K⁺ do fluido-base), então: (a) a leitura continua pelo parser (vírgula decimal, sem perda, AC16 da mãe) e a comparação com mínimo e máximo é feita em **aritmética decimal exata**, inclusivas (o valor igual ao limite **não** pede conferência); (b) valor **fora** da faixa documentada **pede conferência** (conforme o material, "em vez de bloquear", porque um bloqueio universal poderia rejeitar um resultado válido de outro método); (c) **o que "pedir conferência" faz** (aviso que acompanha o resultado e o cálculo segue; confirmação marcada antes de calcular; ou bloqueio) é a pergunta 8 e **não é decidido aqui**; (d) o texto do pedido é `proposta — PENDENTE`, escrito só com as palavras do material (conferir o método e a unidade; no K⁺ do fluido-base, conferir o rótulo e se a bolsa já foi suplementada); (e) as faixas valem **para pedir conferência quando o laboratório de origem for desconhecido**, não como critério clínico; (f) um valor fora da faixa **nunca** muda o resultado do motor por conta própria. Os limites antigos (K⁺ sérico 0,5–8; peso 0,5–200 kg; vazão 1–500 mL/h) continuam como estão. *Origem:* material §5; resposta 16 ("Vou definir tetos"); AC16 da mãe. *Bloqueado por:* 1 (item 5), 3, 7 (documentos dos aparelhos), 8.
8. **BE.** Faixa **−30 a +30 mEq/L** (Abbott i-STAT CG8+). Aceita sinal negativo, positivo e zero (zero e positivo continuam chegando ao motor, que bloqueia com `ELE_HC_BE_NAO_NEGATIVO`); fora da faixa, pede conferência do método e da unidade. *Origem:* material §5, linha BE. *Bloqueado por:* AC7 e 3.
9. **Cálcio ionizado.** Faixa **0,25 a 2,50 mmol/L** (i-STAT CG8+). A unidade aparece junto ao campo (já é "mmol/L", resposta 1) e o texto do campo avisa que o aparelho também pode fornecer mg/dL, com valores numéricos diferentes; fora da faixa, pede conferência. *Origem:* material §5, linha iCa; resposta 1. *Bloqueado por:* AC7.
10. **Fósforo sérico.** Faixa **0,2 a 16,1 mg/dL** (IDEXX Catalyst Dx). Aceita resultado quantitativo conforme o método; se o laudo disser **">16,1"**, o campo **preserva o sinal** e **impede que 16,1 seja usado como valor exato**; o que a tela faz com ">16,1" (e com um "<0,2" análogo) é a pergunta 13. *Origem:* material §5, linha P. *Bloqueado por:* AC7 e 13.
11. **K⁺ do fluido-base.** Faixa **0 a 5 mEq/L** nas seis apresentações do item 1: **negativo é bloqueado** (já é); **acima de 5 pede conferência do rótulo e se a bolsa já foi suplementada**; o máximo de 5 **vale apenas para essa lista** (não é teto clínico: uma bolsa suplementada é um caso legítimo e entra no teto e no aviso de 60 mEq/L). *Origem:* material §5, linha K⁺. *Bloqueado por:* AC7 e 2.
12. **BE negativo próximo de zero (UX-ELE-03).** Dado BE negativo de módulo muito pequeno (exemplo do QA: −0,0000001, que hoje exibe "de 0 a 0 mEq") ou de módulo absurdo (−10³⁰, que hoje exibe dígitos espúrios), então a tela e o motor passam a se comportar **como o dono decidir** (pergunta 3); **o @dev não escolhe o limiar nem o comportamento**; o golden do caso e a mutação correspondente entram quando houver resposta. *Origem:* QA iteração 2 (UX-ELE-03); material, ponto em aberto 3. *Bloqueado por:* 3.

### Grupo F. Textos clínicos

13. **Tempo de infusão do gluconato de cálcio em gato.** Dado espécie **gato**, apresentação **gluconato de cálcio 10% IV**, hipocalcemia e resultado `ok`, então o cartão mostra, literalmente, o texto proposto pelo dono: "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente." (`proposta — PENDENTE` no 01 §6, `ruleId` proposto `ELE-CA-08`, fonte: BSAVA *Small Animal Formulary*, Part A, 10ª ed., p. 60 impressa (p. 76 do PDF), seção de gatos); o texto **não aparece** para cão, para cloreto, nem em bloqueio; a convivência com o aviso já existente `ELE_CA_AVISO_ECG` ("Monitorização eletrocardiográfica na administração IV") é a pergunta 5. *Origem:* material §6 (linha do gato) e §7 (BSAVA); resposta 12; AC37 (a). *Bloqueado por:* 1 (item 6), 5, 7.
14. **Demais textos antigos e hipercalemia continuam fora.** Então os textos antigos restantes (por exemplo "Indicação: pH < 7,1 ou HCO₃⁻ < 12", "apenas IV central", "ECG contínuo e ionograma a cada 4–6 h") **continuam `removido`** (o material diz que "os demais textos antigos continuam pendentes de comparação com a redação integral da tela"); **não existe texto de tempo de infusão para cão** (o material só traz redação para gato); o contexto **"cardiotoxicidade por hipercalemia, gluconato de cálcio 10% IV" (item 6 do material, "10–15 minutos… ECG contínuo") é escopo novo, não decidido, e não vira AC**: o teste de ausência (AC20) prova que esse texto e esse contexto **não aparecem** na tela; a decisão de incluir é a pergunta 4. *Origem:* material §6 e ponto em aberto 4; resposta 12. *Bloqueado por:* nenhum (padrão conservador).
15. **Redação do `TXT-P-02` (INFO-ELE-02).** Dado que o `TXT-P-02` diz "1,5 a 3,0" e o valor 3,0 exato cai no `TXT-P-03`, então a redação é corrigida para **não contradizer o corte do dono** (1,5 ≤ P < 3,0: item 4 da revisão da `HOMOL-001`); a redação final é a pergunta 14 (a leitura do agente no material registra que o texto "não foi tratado"); até lá o texto atual permanece e a divergência fica registrada no 01 §6. *Origem:* QA iteração 2 (INFO-ELE-02). *Bloqueado por:* 14.

### Grupo G. Fontes, contrato, golden e artefatos

16. **Registro de fontes (02) e matriz (06).** Então o 02 e o 06 ganham **uma linha por valor novo** (lista de fluidos e K⁺ de cada; 1,1 mmol/mL e 2 mEq/mL do fosfato VMG; 9,3 e 27,2 mg/mL; 1 mEq/mL do NaHCO₃ 8,4%; as seis faixas de digitação e o aparelho de cada; o texto do gato), **transcrevendo literalmente** o que o material diz e o que a "leitura do agente" registra (ISBN 978-0-8138-0586-3 e p. 553 do arquivo digital do Bryant, sem confirmar a paginação impressa; ISBN 978-1-910443-70-5 e p. 60/76 do BSAVA; fontes nomeadas das concentrações de KCl, manual de injetáveis do HUPE/UERJ e bula Farmarin, com a conferência por massa); campos que o material não informa ficam `[PREENCHER — DONO]`; **nenhum agente escreve `CONFERIDA`** (só o dono marca, no formato do 02); o registro **não fecha** nenhuma condição da Onda D da `HOMOL-001` (a marcação é do dono). *Origem:* material, cabeçalho ("insumo… do registro de fontes") e §7; AC2 e AC6 da mãe. *Bloqueado por:* nenhum para registrar; a completude depende da pergunta 7.
17. **Contrato, versão e aritmética exata.** Dado qualquer AC liberado, então: (a) a saída `ok` do motor ganha **só campos novos** (mL de fosfato, K⁺ do fosfato, mg de Ca elementar, mL de NaHCO₃), todos **ausentes** quando o produto ou a apresentação não está identificado, e `blocked` **não carrega nenhum** deles (contrato `ClinicalEngineResult`); (b) `ELETROLITOS_ENGINE_VERSION` recebe **nova versão antes de qualquer assinatura** (proposta `eletrolitos-1.2.0`, decisão do @po na validação), e `reviewedRuleIds` inclui os `ruleId`s novos; `eletrolitos-1.1.0` fica registrada no 01 como versão **nunca assinada**; (c) a divisão por constante com decimal que não termina, as comparações de faixa e os arredondamentos exibidos novos são feitos em decimal exato (`decimal-exato.ts` ganha a operação necessária, com teste direto e sem rebaixar o piso); (d) **regressão:** os 88 golden existentes mantêm todos os valores esperados; muda apenas a versão (nenhum valor de potássio, bicarbonato, cálcio, fósforo ou entrada inválida muda); (e) propriedades: nenhuma saída negativa; escolher o fluido ou digitar o mesmo número dá o mesmo resultado; a ausência de produto nunca produz mL, mg ou K⁺ do fosfato. *Origem:* AC11, AC13 e D-T2 da mãe; AC37 (b). *Bloqueado por:* 1.
18. **Golden candidatos (não assinados).** Então os casos da seção "Golden candidatos" abaixo entram no 04 e na fixture com `assinado: false`, IDs próprios (`ELE-G-F`, `ELE-G-PM`, `ELE-G-CE`, `ELE-G-BM`, `ELE-G-FX`, `ELE-G-TX`), **regra que os produz**, valores esperados **recalculados de forma independente** (oráculo racional fora do repositório, como o @po e o @qa fizeram na `HOMOL-001`) e a coluna "assinatura do dono" `PENDENTE`; o @dev regenera pelo motor e compara com igualdade exata; **nenhum caso é "homologado" sem `assinado: true`**. Os valores marcados "sugestão do @sm" abaixo **não vêm do material** e o @po os confirma ou troca. *Origem:* material §§1 a 6 ("caso de referência proposto"); AC4 da mãe. *Bloqueado por:* os ACs que cada caso exercita.
19. **Interface.** Então: (a) todo campo novo usa `Field` (rótulo com unidade, dica, erro, `aria-describedby`, `aria-invalid`), `type="text"` com `inputMode="decimal"`; (b) **seletor novo nasce sem opção marcada** (fluido-base, produto de fosfato, concentração do bicarbonato); (c) o pedido de conferência fica em região `aria-live="polite"` montada desde o primeiro render, sem depender só de cor, com foco e resumo de erro conforme `FormErrorSummary` quando o mecanismo (pergunta 8) for bloqueante; (d) mudar campo, módulo, espécie, apresentação ou produto **limpa o resultado anterior**; (e) o **aviso fixo de responsabilidade (`TXT-GER-08`, AC36 da mãe)** aparece em todos os estados novos e dentro de todo cartão novo, sem exceção; (f) axe com 0 violações nos estados novos, nos dois temas, e contraste ≥ 4,5:1 pela cor efetiva; (g) nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo. *Origem:* AC20, AC21, AC23 e AC36 da mãe. *Bloqueado por:* os ACs que cada elemento exercita.
20. **Guardrails e testes de ausência atualizados, sem enfraquecer.** Então: (a) a lista de textos proibidos no HTML do AC19 da mãe (`"9,3"`, `"27,2"`, `"Ca elementar"`, `"NaHCO₃ 8,4%"`, `"1 mEq/mL"`, mL de fosfato, lista de fluidos) é **reescrita por condição**: cada item só pode aparecer **depois** da escolha que o libera (apresentação, concentração, produto) e **nunca** em `blocked`, e o teste registra a atualização; (b) o teste dos documentos (`homologacao-eletrolitos-docs.test.ts`), que hoje só aceita os fatores 9,3/27,2 nas linhas CA5 do 06 e na pergunta do `PARA-O-DONO.md` e prova que motor e apresentação **não têm** constante de conversão, passa a aceitar as constantes **somente** com a linha de fonte correspondente no 06 e a versão nova; (c) permanecem proibidos, com teste: "infusão separada", "bomba", "seringa", os textos antigos removidos, o contexto de hipercalemia e qualquer texto de tempo de infusão para cão; (d) os guardrails de contenção, privacidade e alcance da `HOMOL-001` seguem verdes **sem edição que os enfraqueça**. *Origem:* AC19, AC22 e AC28 da mãe. *Bloqueado por:* nenhum; acompanha cada AC liberado.
21. **Artefatos 01–09 e `PARA-O-DONO.md`.** Então, por AC liberado: **01** (versão nova, `ruleId`s novos, inventário de textos `proposta — PENDENTE`, ordem das operações das conversões, arredondamentos propostos, histórico de versões); **02/06** (AC16); **03** (campos novos, códigos e avisos, faixas e o que "pedir conferência" faz); **04** e a fixture (AC18); **05** (evidência da suíte e hash do pacote); **07** (campos novos e seletores: nada persiste nem é transmitido); **08** (escopo e exclusões revistos: o que passa a estar dentro, o que continua de fora; assinatura continua PENDENTE); **09** (conferido, sem mudança, ou registrada a mudança); **`PARA-O-DONO.md`** com as perguntas abertas desta story em linguagem do dono e a lista dos casos novos para assinar. O teste dos documentos continua verde. *Origem:* AC1–AC8 da mãe; pedido desta story. *Bloqueado por:* os ACs liberados.
22. **Contenção, privacidade e invariantes.** Então: página com `ClinicalReviewNotice` e `noindex`, fora do sitemap, `ELETROLITOS_ESTADO = 'blocked'`; diff **vazio** em `web/src/app/`, `eletrolitos-state.ts`, `supabase/`, `*.cases.ts`, Fluidoterapia e Dieta; nenhum `NEXT_PUBLIC_*` novo; nenhuma PII em fixture, log ou relatório; contagem de `style={{` em `web/src` não sobe; nenhuma menção a infusão separada, bomba ou seringa. *Origem:* invariantes 5, 6 e 7; AC33 da mãe. *Bloqueado por:* nenhum.
23. **Gates e fechamento.** Então `npm run lint`, `npm run typecheck`, `npm test` (piso incluído), `npm run build` e `npm run check:predeploy` (ou os mesmos passos com a ressalva do Chromium do ambiente, como na `HOMOL-001`) verdes em `web/`; `npm run check:migrations` sem mudança; **mutações registradas e mortas** (mínimo: usar 2 mEq/mL no lugar de 1,1 mmol/mL; trocar 1,1; trocar 9,3 e 27,2 entre si; trocar 1 mEq/mL; limite da faixa inclusivo → exclusivo; passar o valor do atalho em vez do digitado; mostrar mg ou mL sem produto; mostrar o texto do gato para cão ou para cloreto; remover o aviso de responsabilidade de um cartão novo); `docs/STATUS.md` e `docs/README.md` atualizados; `graphify update .` ao fim. O CI remoto fica verde **depois** do push do @devops, com confirmação do dono. *Origem:* gate de saída de `.claude/CLAUDE.md`. *Bloqueado por:* nenhum.
24. **[Dono] Aprovação e assinatura.** Então o dono (a) responde às perguntas abertas, (b) aprova ou reescreve os textos novos do inventário 01 §6, (c) **assina os golden da versão nova** (04 e fixture) identificando a versão efetivamente revisada, (d) marca `CONFERIDA` nas fontes que conferir (02 e 06). Isso bloqueia a **Onda D** de cada módulo, não a implementação. *Origem:* material §9; AC28 da mãe. *Bloqueado por:* 1.

## Golden candidatos (não assinados)

Valores do material em **negrito de origem "M"**; "S" = sugestão do @sm (entrada ou fronteira que **não vem do material**), a confirmar pelo @po. Todos nascem `assinado: false`; os exibidos dependem das respostas 9, 11 e 12 quando indicado.

**Fluido-base** (AC1, AC2, AC11)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-F01 | Cloreto de sódio 0,9% (Fresenius Kabi Brasil) | campo = 0 (zero explícito aceito) | M |
| ELE-G-F02 | Glicose 5% em água (Fresenius Kabi Brasil) | campo = 0 | M |
| ELE-G-F03 | Glicofisiológica (Fresenius Kabi Brasil) | campo = 0 | M |
| ELE-G-F04 | Ringer simples (Fresenius Kabi Brasil) | campo = 4,0; resultado igual a digitar 4 (controle K19) | M |
| ELE-G-F05 | Ringer com lactato (Fresenius Kabi Brasil) | campo = 4,0 | M |
| ELE-G-F06 | Plasma-Lyte 148 (Baxter) | campo = 5,0 **só se a pergunta 6 liberar**; sem entrada na lista caso contrário | M (condicionado) |
| ELE-G-F07 | digitado 5 | sem pedido de conferência (limite inclusivo) | M (limite) + S (caso) |
| ELE-G-F08 | digitado 5,1 | pede conferência do rótulo e de suplementação prévia | M (regra) + S (valor) |
| ELE-G-F09 | digitado −0,1 | bloqueado (`ELE_ENTRADA_INVALIDA`) | M (regra) + S (valor) |

**Fosfato em mL** (AC3, AC4)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-PM01 | produto VMG; total 2,2 mmol | **2,0 mL**; K⁺ = 2,0 × 2 = **4,0 mEq** | M |
| ELE-G-PM02 | sem produto | só mmol; sem mL; sem K⁺ do fosfato; total de K⁺ sinalizado como incompleto (se houver fosfato de potássio em uso; pergunta 10) | M |
| ELE-G-PM03 | caso P05 da `HOMOL-001` (P 1,0 mg/dL; 4,2 kg; total 0,504 mmol) com produto VMG | mL = 0,504 ÷ 1,1 = 0,45818181… (exato, não termina); K⁺ = 0,91636363… mEq; exibição pendente da pergunta 11; **mostra que a divisão exige aritmética exata** | S (derivado do P05) |
| ELE-G-PM04 | propriedade | o valor "2 mEq/mL" nunca é lido como mmol/mL (mutação) | M (alerta do §2) |

**Cálcio elementar** (AC5)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-CE01 | gluconato 10%, volume de 2 mL (S: cão, 1,0 mL/kg × 2 kg, dentro de 0,5–1,5) | **18,6 mg** de Ca elementar (2 × 9,3) | M (volume e mg) + S (entradas) |
| ELE-G-CE02 | cloreto 10%, volume de 2 mL (S: cão, 0,10 mL/kg × 20 kg, dentro de 0,05–0,10) | **54,4 mg** de Ca elementar (2 × 27,2) | M (volume e mg) + S (entradas) |
| ELE-G-CE03 | cloreto 10%, gato | `blocked` `ELE_CA_PRODUTO_PENDENTE`; nenhum mg | AC37 / `HOMOL-001` |
| ELE-G-CE04 | caso C14 da `HOMOL-001` (cloreto, cão, 4 kg, 0,064 mL/kg: volume exato 0,256; exibido 0,25 mL) | mg = 0,256 × 27,2 = 6,9632 (volume exato) **ou** 0,25 × 27,2 = 6,8 (volume exibido): **diverge**; a base do cálculo é a pergunta 11 | S (derivado do C14) |

**NaHCO₃ em mL** (AC6)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-BM01 | conversão de 5 mEq, concentração 8,4% selecionada | **5 mL**, rótulo "Volume a aspirar da solução a 8,4%" | M |
| ELE-G-BM02 | caso B01 da `HOMOL-001` (BE −10; 10 kg; extremos 7,5 e 15 mEq) com 8,4% selecionada | 7,5 mL e 15 mL; total de 30 mEq **sem** mL (pergunta 12) | S (derivado do B01) |
| ELE-G-BM03 | B01 **sem** concentração selecionada | só mEq | M |

**Faixas** (AC7 a AC12; todos dependem da pergunta 8 para o comportamento)

| ID | Campo e entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-FX01 | BE −30 | dentro da faixa, sem pedido | M (limite) |
| ELE-G-FX02 | BE +30 | aceito pelo parser; motor bloqueia `ELE_HC_BE_NAO_NEGATIVO`; sem pedido de conferência | M |
| ELE-G-FX03 | BE −31 | pede conferência do método e da unidade | M (regra) + S (valor) |
| ELE-G-FX04 | BE −0,0000001 | comportamento a definir (pergunta 3); hoje "de 0 a 0 mEq" | QA UX-ELE-03 |
| ELE-G-FX05 | iCa 0,25 e 2,50 | sem pedido | M (limites) |
| ELE-G-FX06 | iCa 0,24 e 2,51 | pede conferência; texto do campo avisa que o aparelho pode dar mg/dL | M (regra) + S (valores) |
| ELE-G-FX07 | P 0,2 e 16,1 | sem pedido | M (limites) |
| ELE-G-FX08 | P 16,2 | pede conferência | M (regra) + S (valor) |
| ELE-G-FX09 | P ">16,1" | sinal preservado; 16,1 **não** é usado como valor exato; comportamento a definir (pergunta 13) | M |

**Textos** (AC13, AC14)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-TX01 | gato, gluconato 10%, dose na faixa | `ok` com o texto literal de 10–20 minutos | M |
| ELE-G-TX02 | cão, gluconato 10%, dose na faixa | `ok` **sem** texto de tempo de infusão | M (só há texto para gato) |
| ELE-G-TX03 | cão, cloreto 10%, dose na faixa | `ok` sem texto de tempo de infusão | M |
| ELE-G-TX04 | gato, cloreto 10% | `blocked`, sem texto | AC37 / `HOMOL-001` |
| ELE-G-TX05 | qualquer estado | nenhum texto de "10–15 minutos" nem de hipercalemia | M (ponto em aberto 4) |

## Decisões

| # | Decisão | Quem decide | Registro |
|---|---|---|---|
| `[AUTO-DECISION]` 1 | Nome do arquivo `HOMOL-001.2.complementos-reposicao-eletrolitica.md`, no padrão `ITER-002.1.*` (o padrão `{epic}.{n}.story.md` da task não é o usado em `docs/stories/`) | @sm | Este arquivo |
| `[AUTO-DECISION]` 2 | Uma story só, com bloqueio por AC, em vez de duas (liberados × bloqueados). Motivo: quase todos os ACs dependem da pergunta 1 e a divisão não reduziria o bloqueio. O @po pode dividir na validação | @sm; @po confirma | Change Log |
| `[AUTO-DECISION]` 3 | `ruleId`s propostos `ELE-K-09`, `ELE-P-06` (fosfato em mL), `ELE-P-07` (K⁺ do fosfato), `ELE-CA-07` (Ca elementar), `ELE-CA-08` (texto do gato), `ELE-HC-06` (mL), `ELE-GER-05` (faixas); versão proposta `eletrolitos-1.2.0`. Numeração sequencial a partir dos existentes; o @dev confirma no 01 | @sm; @po e @dev confirmam | AC17, AC21 |
| `[AUTO-DECISION]` 4 | Escolher um fluido **só preenche o campo** e editar o campo à mão limpa a escolha. É decisão técnica de interface (o motor só recebe o número), não regra clínica | @sm; @ux-design-expert confirma | AC2 |
| `[AUTO-DECISION]` 5 | O seletor de produto de fosfato é **opcional** (sem escolha = só mmol), porque o material diz "enquanto o produto estiver indefinido, mostrar apenas os mmol". Isso difere dos seletores obrigatórios da resposta 11; a pergunta 9 confirma | @sm; dono confirma | AC3 |
| `[AUTO-DECISION]` 6 | As entradas de CE01, CE02 e as fronteiras de FX e F são **sugestões** para exercitar os números do material; não vêm do material e não são assinadas | @sm; @po confirma | Golden candidatos |

## Fora de escopo

- **Bomba separada de potássio** e soma do K⁺ entre linhas (`HOMOL-001.1`), inclusive "total de K⁺ das infusões" como cálculo entre bombas.
- **Onda D** da `HOMOL-001` (reativação, `VetOnlyGate`, sitemap, termo, runbook, canal de incidente e plantão: item 8 do material) e `HOMOL-001.3`.
- **Contexto de hipercalemia** (item 6 do material, linha "cardiotoxicidade por hipercalemia"): escopo novo, **só pergunta 4**; nenhum AC, nenhum texto, nenhum caso.
- **Tempo de infusão para cão** (sem texto no material; pergunta 5); cloreto de cálcio no gato; reposição subsequente e infusão contínua de cálcio.
- **Magnésio, Fluidoterapia, Dieta renal.**
- **Marca de conferência do aviso de 60 mEq/L, marca do *Compendium*, canal de incidente, aprovação dos textos e assinatura dos 88 casos e do termo** (o material os lista como "não tratados" ou pendentes; são da `HOMOL-001`).
- **Dois formatos de exibição da `HOMOL-001`** (cálcio "5,00 mL" e total do bicarbonato com 1 casa): o QA pediu a confirmação do dono na assinatura do 04; **não** são resolvidos aqui (a pergunta 11 só cobre os valores novos).
- Bryant: **não** se implementa nenhuma regra nova do bicarbonato; o material só informa ISBN e página para o registro (AC16).
- Dados de paciente, persistência, exportação, integração com o Lab, banco, migrations, Edge Functions, deploy, telemetria.
- Qualquer número, texto clínico, fonte ou referência que o material não traga.

## CodeRabbit Integration

> **CodeRabbit Integration**: habilitado em `core-config.yaml`, **indisponível neste ambiente** (a CLI só roda em WSL). Revisão manual do @qa em QA Results, como na `HOMOL-001`, com foco em: origem de cada número e texto (material, AC37 ou achado), nenhum valor sem produto identificado, aritmética exata, `blocked` sem número, golden candidatos iguais ao motor, testes de ausência, contenção e privacidade, guardrails não enfraquecidos.

**Story Type Analysis**
- **Primary Type**: Clinical governance / motor clínico puro (conversões e faixas) + Frontend.
- **Secondary Type(s)**: Documentation (artefatos 01–09), Accessibility (novos seletores e pedido de conferência), Security/Privacy (nada persiste).
- **Complexity**: Média-alta (M/L), com maior parte bloqueada por resposta do dono.

**Specialized Agents**
- Primário: @dev (pre-commit), @qa (suíte, mutações, gate).
- Consulta: @ux-design-expert (pedido de conferência, seletores), @analyst (registro de fontes), @po (validação, corte), @architect (aritmética exata, se a divisão exigir mudança de desenho em `decimal-exato.ts`), **dono** (decisões e assinatura). @devops só para push/PR, com confirmação do dono.

**Quality Gates (manuais)**
- [ ] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada AC liberado; golden regenerados pelo motor; diff vazio nas áreas protegidas.
- [ ] Pre-PR (@devops): `build`, `check:predeploy`, mutações do AC23, ausência de PII.
- [ ] Pre-Deployment: não se aplica (sem deploy; invariante 6).

**Self-Healing Configuration**: @dev light, máximo de 2 iterações, filtro CRITICAL; sem CLI disponível, o equivalente é o QA Loop do @qa (máx. 5).

**Focus Areas**: nenhuma regra inventada; produto identificado antes de qualquer mL, mg ou K⁺; aritmética decimal exata; `blocked` sem número; textos `proposta — PENDENTE` até aprovação; página contida.

## Tasks / Subtasks

> Ordem de execução do @dev depois de **validação do @po** e das respostas. Tarefa bloqueada não começa. Cada tarefa traz os ACs.

- [ ] **H0. Triagem (@po + @dev).** Confirmar quais ACs estão liberados pelas respostas já dadas; registrar no Change Log. Nada de código antes de H0. (AC17 a AC24)
- [ ] **H1. Registro de fontes (AC16).** Acrescentar ao 02 e ao 06 as linhas novas com a transcrição literal do material; nenhum `CONFERIDA`; lacunas `[PREENCHER — DONO]`. (@analyst + @dev)
- [ ] **H2. Versão e aritmética (AC17).** Nova `engineVersion`; operação exata necessária em `decimal-exato.ts` (divisão e arredondamento), com testes diretos e cobertura sem rebaixar o piso.
- [ ] **H3. K⁺ do fluido-base (AC1, AC2, AC11).** Rótulo, constante da lista, seletor sem escolha, "escolher = digitar". *Bloqueada por 1, 2, 6, 7.*
- [ ] **H4. Fosfato (AC3, AC4).** Catálogo de produto, mL, K⁺, sinalização de incompleto. *Bloqueada por 1, 7, 9, 10, 11.*
- [ ] **H5. Cálcio elementar e texto do gato (AC5, AC13).** Fatores por apresentação; texto literal só para gato + gluconato. *Bloqueada por 1, 5, 7, 11.*
- [ ] **H6. Bicarbonato em mL (AC6).** Seletor de concentração; conversão de 25% e 50%; rótulo. *Bloqueada por 1, 7, 11, 12.*
- [ ] **H7. Faixas (AC7 a AC10, AC12).** Mecanismo comum, comparação exata, textos de conferência, ">16,1"; BE próximo de zero. *Bloqueada por 1, 3, 7, 8, 13.*
- [ ] **H8. Redação do `TXT-P-02` (AC15).** *Bloqueada por 14.*
- [ ] **H9. Interface e guardrails (AC19, AC20).** Campos, seletores, região viva, aviso de responsabilidade, axe; testes de ausência por condição; teste dos documentos.
- [ ] **H10. Golden e artefatos (AC18, AC21).** Golden candidatos no 04 e na fixture (`assinado: false`); regenerar pelo motor; atualizar 01 a 09 e o `PARA-O-DONO.md`.
- [ ] **H11. Gates e mutações (AC22, AC23).** `lint`, `typecheck`, `test`, `build`, mutações, `STATUS.md`, `README.md`, `graphify update .`.
- [ ] **H12. @qa `*qa-gate`.** Revisão manual e veredito.
- [ ] **H13. [Dono] (AC24).** Respostas, aprovação de textos, assinatura da versão nova.

## Dev Notes

- **Mapa do que mexe** (verificado em 2026-12-03): motor `web/src/lib/reposicao-eletrolitica-calculator.ts` (constantes `K_AVISO_CONCENTRACAO_MEQ_L` `:83`, `CALCIO_FAIXAS_INICIAIS_ML_KG` `:282`, `calcularFosforoIV` `:431`); parser `web/src/lib/forms/eletrolitos-form.ts` (`readBaseExcessField` `:103`, `exibirVolumeCalcio` `:286`, `exibirBicarbonato` `:267`, `exibirFosforo` `:276`); apresentação `web/src/lib/clinical/eletrolitos-apresentacao.ts` (`TXT-UI-11` `:61`); versões `web/src/lib/clinical/eletrolitos-versions.ts:16`; aritmética `web/src/lib/clinical/decimal-exato.ts`; componente `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`. [Source: `docs/stories/HOMOL-001…md`, Dev Agent Record e File List]
- **Reaproveite, não recrie:** `decimal-exato.ts` (estender), `ui/Field.tsx`, `FormErrorSummary` e `useFormErrorFeedback`, `eletrolitos-apresentacao.ts` para todo texto, a fixture `eletrolitos.golden.ts` e o teste dos documentos.
- **Onde pôr o catálogo de fluidos e de produtos:** sugestão (decisão do @dev/@architect) um arquivo puro `web/src/lib/clinical/eletrolitos-produtos.ts`, que **entra no pacote de hashes do AC25 da mãe** e no piso 95/90/100; não importar nada de `web/src/app/`.
- **Arredondamento só na apresentação (plano §4):** o motor devolve brutos; a apresentação aplica o que o dono aprovar na pergunta 11. Hoje: potássio mL 2 casas; bicarbonato 1 casa; fósforo 2 casas; volume do cálcio 2 casas **truncadas** (decisão do dono, resposta 3). Nenhuma casa nova é escolhida aqui.
- **Armadilha de unidade (material §2):** "2 mEq/mL" é K⁺, não fosfato. Duas constantes separadas, nomeadas com a unidade, e mutação para provar.
- **Armadilha de sinal (material §7, Bryant):** BE −10 corresponde a déficit 10; BE positivo **não** vira déficit pelo valor absoluto. Já implementado (`ELE_HC_BE_NAO_NEGATIVO`); o AC8 não pode regredir isso.
- **Texto do gato e aviso de ECG:** o texto do dono diz "Monitorar o ECG, se possível"; o aviso existente `TXT-CA-07` diz "Monitorização eletrocardiográfica na administração IV" (decisão da revisão do dono, item 3). Não harmonizar sem a pergunta 5.
- **Graphify** não enxerga o harness por caminho em string: usar grep pelo nome-base além de `graphify affected "calcularFosforoIV()"` e `graphify affected "calcularCalcio()"`.
- **Handoff/run-log:** esta story não gera handoff; se a `HOMOL-001` chegar a 5 handoffs, consolidar conforme `.claude/rules/handoff-consolidation.md`.

## Testing

- **Unidade (`node:test`):** `homologacao-eletrolitos.test.ts` (golden novos com igualdade exata dos brutos e do texto exibido; os 88 antigos inalterados; propriedades do AC17 e); `eletrolitos-form.test.ts` (faixas inclusivas, ">16,1", BE com sinal, K⁺ do fluido-base 0/5/5,1/−0,1); `eletrolitos-decimal-exato.test.ts` (divisão e arredondamento exatos, inclusive 0,504 ÷ 1,1); `eletrolitos-apresentacao.test.ts` (cada texto novo); `reposicao-eletrolitica-interface.test.ts` (HTML de todos os estados novos: aviso de responsabilidade, seletores sem escolha, ausência por condição); `homologacao-eletrolitos-docs.test.ts` (constantes só com linha de fonte no 06).
- **Mutações (@qa, mínimo do AC23)**, registradas uma a uma e revertidas.
- **E2E:** `reposicao-eletrolitica-axe-html.spec.ts` com os estados novos nos dois temas (0 violações); `reposicao-eletrolitica-autenticado.spec.ts` (grupo `authenticated-local`, **dormente** neste ambiente) com os casos novos de AC2, AC3, AC5, AC6 e AC8 a AC11; E2E `public` inalterado (página contida).
- **Limites declarados:** estados com resultado só se provam por máquina no HTML do servidor e nos testes puros; a conferência **clínica** das fontes e a assinatura são do dono e não são provadas por máquina; nada sobe a produção.

## Riscos

- **Adoção parcial ou mudança de valor.** Se o dono mudar um valor ou texto ao confirmar, o AC correspondente muda e a versão do motor sobe de novo (regra da `HOMOL-001`, AC11). Mitigação: nenhuma implementação antes da resposta à pergunta 1.
- **Produto errado associado ao fator.** O maior risco clínico da story (1,1 mmol/mL × 2 mEq/mL; 9,3 × 27,2; Plasma-Lyte dos EUA). Mitigação: constante por produto, produto sem opção inicial, nenhum número sem produto identificado, mutações do AC23 e golden CE/PM.
- **"Pedir conferência" ser lido como validação.** Uma faixa de aparelho aplicada a laboratório desconhecido pode dar falsa segurança dentro da faixa. Mitigação: o texto diz que a faixa vale para pedir conferência e não é critério clínico (AC7 e); mecanismo decidido pelo dono (pergunta 8).
- **Divisão por 1,1 em ponto flutuante.** Veredito ou exibição errados na última casa. Mitigação: aritmética exata (AC17 c) e PM03.
- **Referências incompletas.** Bulas, rótulos e duas revisões citadas sem dado bibliográfico. Mitigação: AC16 registra o que há; a pergunta 7 lista o que falta; módulo sem fonte completa não vai ao ar (AC37 da mãe).
- **Texto do gato sem cão.** Usuário pode supor que cão não precisa de tempo de infusão. Mitigação: AC13 e TX02; a pergunta 5 pede a fonte do cão.
- **Escopo novo entrando por texto** (hipercalemia). Mitigação: AC14 e TX05 impedem; só a pergunta 4.
- **Prova de interface limitada** (grupos autenticados dormentes). Mitigação: igual à `HOMOL-001` (HTML do servidor e testes puros; spec autenticado antes da Onda D).

## Complexidade

**M/L**, por 24 ACs em 7 grupos, mas com poucas linhas de regra nova; o esforço está em documentos, golden e testes. A fatia **liberável sem nova resposta do dono é pequena** (AC14, AC16, AC20, AC22, AC23); o restante espera a pergunta 1.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-03 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas** (para o @po)

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo, valor, origem no AC37 e relação com `HOMOL-001`, `.1` e `.3` explícitos |
| 2. Guia técnico | PASS | Arquivos e linhas verificados; arquivo novo sugerido marcado como sugestão |
| 3. Referências | PASS | Material por item e seção; resposta do dono por número; achados do QA por ID |
| 4. Autocontenção | PASS com ressalva | O corpo traz as regras e os valores do material; a leitura do material completo continua útil para as perguntas 7 e 8 |
| 5. Testes | PASS | Golden candidatos por AC, mutações, propriedades e limites declarados |
| 6. CodeRabbit | PASS (indisponível) | Seção presente com o aviso; revisão manual do @qa |
| Artigo IV | PASS | Cada AC aponta o trecho de origem; nada inventado; casos "S" marcados; lacunas viraram perguntas |

**Ressalvas para o @po:** (1) **quase todo AC está bloqueado pela pergunta 1**; não promover a Ready sem a resposta, ou promover só os ACs liberados (decisão do @po, `[AUTO-DECISION]` 2); (2) o material **contradiz em parte** a resposta 16 ("Vou definir tetos") ao propor "pedir conferência em vez de bloquear": só o dono resolve; (3) a "soma" do K⁺ do fosfato pode ser da `HOMOL-001.1`; (4) versão `eletrolitos-1.2.0` e `ruleId`s são propostas do @sm.

## File List

_(prevista; o @dev atualiza ao implementar.)_

- **Criado agora (@sm):** `docs/stories/HOMOL-001.2.complementos-reposicao-eletrolitica.md`.
- **A modificar (código, conforme os ACs liberados):** `web/src/lib/reposicao-eletrolitica-calculator.ts`, `web/src/lib/clinical/decimal-exato.ts`, `web/src/lib/clinical/eletrolitos-versions.ts`, `web/src/lib/clinical/eletrolitos-apresentacao.ts`, `web/src/lib/forms/eletrolitos-form.ts`, `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`; `web/tests/coverage-floor.json` (só entrada nova, com `historico`, sem rebaixar valor).
- **A criar (sugestão):** `web/src/lib/clinical/eletrolitos-produtos.ts` (catálogo de fluidos e produtos) e seu teste.
- **A modificar (testes e fixture):** `web/tests/unit/support/homologacao/eletrolitos.golden.ts`, `web/tests/unit/homologacao-eletrolitos.test.ts`, `web/tests/unit/homologacao-eletrolitos-docs.test.ts`, `web/tests/unit/eletrolitos-form.test.ts`, `web/tests/unit/eletrolitos-apresentacao.test.ts`, `web/tests/unit/eletrolitos-decimal-exato.test.ts`, `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts`, `web/tests/e2e/reposicao-eletrolitica-axe-html.spec.ts`, `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts`.
- **A modificar (documentos):** `docs/clinical/eletrolitos/01-especificacao-clinica.md` a `09-plano-monitoramento-rollback.md`, `docs/clinical/eletrolitos/PARA-O-DONO.md`, `docs/STATUS.md`, `docs/README.md`, esta story.
- **Diff deve permanecer vazio:** `web/src/app/` (inclusive a página da Reposição), `eletrolitos-state.ts`, `*.cases.ts`, Fluidoterapia e Dieta, `supabase/`, `.aiox-core/core/`.

## Dev Agent Record

_(vazio; preenchido pelo @dev.)_

## QA Results

_(vazio; preenchido pelo @qa.)_

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-03 | 0.1 | Story criada em Draft (`*draft`, modo autônomo) a partir do material do dono de 2026-12-03, do AC37 e dos achados UX-ELE-03 e INFO-ELE-02 do QA da `HOMOL-001`. 24 ACs em 7 grupos, matriz de bloqueio, 39 golden candidatos não assinados, 6 `[AUTO-DECISION]` e 14 perguntas abertas ao dono (1 a 7 do material; 8 a 14 acrescentadas). Contexto de hipercalemia deixado só como pergunta. Nenhum código alterado. | @sm |

## Perguntas abertas ao dono

Lista única. As **1 a 7** têm a numeração e o tema dos "Pontos em aberto" do material; as **8 a 14** foram acrescentadas pelo @sm ao ler o material contra o AC37 e o QA. Cada uma diz o que vale **enquanto não houver resposta** e quais ACs ela destrava. Nenhuma foi respondida pelo @sm.

1. **Adoção.** O senhor adota como decisões suas os itens 1 a 7 do material (K⁺ dos fluidos-base; fosfato; cálcio elementar; bicarbonato em mL; faixas de digitação; textos clínicos; Bryant, BSAVA e concentrações de KCl), com as fontes conferidas pelo senhor? Pode responder **item a item**. (Até lá: nenhum valor ou texto entra no motor; valem os padrões da `eletrolitos-1.1.0`.) *Destrava:* todos os ACs com valor, texto ou fonte (bloqueio global).
2. **K⁺ do fluido-base: só digitável ou digitável com lista?** Na rodada final o senhor respondeu "Lista de fluidos"; o material propõe manter o campo digitável nesta rodada. Qual vale para a `HOMOL-001.2`: só digitável, ou digitável com a lista do item 1 como atalho? (Até lá: só digitação.) *Destrava:* AC1 (parcial), AC2, AC11.
3. **Faixas de digitação e BE negativo próximo de zero.** O senhor respondeu "Vou definir tetos" e o material propõe pedir conferência em vez de bloquear: vale o material? E o que fazer com BE negativo muito próximo de zero (BE −0,0000001 hoje mostra "de 0 a 0 mEq") e com BE absurdo (−10³⁰, dígitos espúrios)? Opções para o senhor escolher: (a) manter como está; (b) tratar como zero e bloquear abaixo de um módulo mínimo que o senhor informe; (c) calcular e mostrar com mais casas ou como "menor que" um valor que o senhor informe. (Até lá: comportamento atual.) *Destrava:* AC7 a AC12.
4. **Texto de hipercalemia (item 6 do material).** A calculadora homologada não tem indicação de hipercalemia; o módulo de cálcio trata hipocalcemia. Incluir esse contexto é escopo novo. Entra (em outra story) ou fica fora? (Até lá: fora, com teste de ausência.) *Destrava:* nada nesta story; decide se nasce outra story.
5. **Tempo de infusão do cálcio: cão e convivência com o aviso de ECG.** (a) O material só traz redação para gato. Sem fonte conferida para cão, a tela não mostra tempo de infusão para cão: confirma? Se quiser, qual texto e qual fonte? (b) O texto do gato diz "Monitorar o ECG, se possível" e o aviso já aprovado na revisão diz "Monitorização eletrocardiográfica na administração IV". Os dois convivem, ou um substitui o outro? (Até lá: nenhum tempo de infusão na tela.) *Destrava:* AC13.
6. **Plasma-Lyte 148.** A fonte é rótulo dos EUA e o próprio material pede conferir a apresentação brasileira antes de cadastrar por marca. A lista inclui o Plasma-Lyte 148 (5,0 mEq/L) agora, só depois de o senhor conferir a apresentação brasileira, ou entra com outro nome genérico? (Até lá: fora da lista.) *Destrava:* AC2 (a linha do Plasma-Lyte) e ELE-G-F06.
7. **Referências completas.** O material dá a fonte pelo nome, sem referência completa, para: (i) as bulas dos cinco fluidos da Fresenius Kabi Brasil (versão e data) e o rótulo do Plasma-Lyte; (ii) a bula do fosfato de potássio VMG; (iii) o rótulo do gluconato que declara 9,3 mg (fabricante e produto), a tabela de preparações parenterais e a revisão sobre hipoparatireoidismo em cães e gatos (título, autores, ano); (iv) a bula do NaHCO₃ 8,4% (fabricante) e o manual de injetáveis da Secretaria de Saúde do Distrito Federal (título, ano); (v) a revisão "Emergency management of hyperkalemia in dogs and cats, Part 2" (só se a pergunta 4 for "entra"); (vi) os documentos dos aparelhos i-STAT CG8+ e IDEXX Catalyst Dx que sustentam as faixas (título e versão); (vii) o manual de injetáveis do HUPE/UERJ e a bula da Farmarin (KCl 1,34 e 2,56 mEq/mL; título, ano, página ou seção); (viii) a paginação impressa do Bryant (o material só confirma a p. 553 do arquivo digital). (Até lá: campos `[PREENCHER — DONO]` no 02 e no 06; módulo sem fonte completa não vai ao ar.) *Destrava:* AC2, AC3, AC4, AC5, AC6, AC7, AC13 e a completude do AC16.
8. **O que "pedir conferência" faz.** Quando o valor sai da faixa (BE, cálcio ionizado, fósforo, K⁺ do fluido-base), a tela deve: (a) mostrar um aviso junto do resultado e **calcular mesmo assim**; (b) exigir que o veterinário **confirme** (marcar) antes de calcular; ou (c) **bloquear** até corrigir? E a mensagem cita o aparelho de referência (por exemplo "faixa do i-STAT CG8+") ou só diz "confira o método e a unidade"? (Até lá: nenhuma faixa nos campos novos.) *Destrava:* AC7 a AC11 e AC19 (c).
9. **Fosfato em mL: o que converter e que produtos oferecer.** (a) O mL vale para o **total em mmol**, para a **taxa em mmol/h** (vira mL/h, isto é, uma velocidade de infusão), ou para os dois? (b) O produto é **opcional** (sem escolha = só mmol, como o material diz) ou obrigatório? (c) Além do fosfato de potássio VMG, a lista oferece outro produto (por exemplo fosfato de sódio) ou uma opção "outro/desconhecido"? Para qualquer outro, preciso do mmol/mL e do mEq/mL de K⁺ com fonte. (Até lá: só mmol.) *Destrava:* AC3, AC4.
10. **K⁺ do fosfato e "total incompleto".** O K⁺ fornecido pelo fosfato (4,0 mEq no caso de referência) deve: (a) só aparecer no resultado do fósforo; (b) entrar no teto de 0,5 mEq/kg/h do potássio (a resposta 9 da rodada final disse que não entra "nesta versão"); ou (c) ser tratado na `HOMOL-001.1`, junto da soma entre linhas? E "total de K⁺ incompleto" aparece só no cartão do fósforo ou também no módulo de potássio (com uma pergunta "há fosfato de potássio em uso?")? (Até lá: K⁺ do fosfato fora do teto; aviso de infusões não somadas mantido.) *Destrava:* AC4.
11. **Casas decimais e base de cálculo dos valores novos.** Para **mL de fosfato**, **mg de cálcio elementar** e **mL de NaHCO₃ 8,4%**: quantas casas, e arredonda ou trunca (o volume do cálcio já é truncado em 2 casas por decisão sua)? O mg de cálcio elementar parte do **volume exato** (dose × peso) ou do **volume exibido** (truncado)? Exemplo: cloreto, cão, 4 kg, 0,064 mL/kg: volume exato 0,256 mL → 6,9632 mg; volume exibido 0,25 mL → 6,8 mg. (Até lá: nenhum valor novo exibido.) *Destrava:* AC3, AC4, AC5, AC6.
12. **Bicarbonato em mL: seletor e total.** (a) O mL aparece só depois de o veterinário **selecionar a concentração** (seletor cuja única opção documentada é 8,4%, como o material sugere com "até selecionar a concentração") ou **sempre**, rotulado 8,4%? (b) O **total da fórmula (100%)** também é convertido em mL, ou só os extremos de 25% e 50% (resposta 7)? (Até lá: só mEq.) *Destrava:* AC6.
13. **Fósforo ">16,1" e "<0,2".** O material manda preservar o sinal e não usar 16,1 como valor exato, mas não diz o que a tela faz. Ao receber ">16,1": (a) **bloquear** com pedido de valor quantitativo; (b) tratar como **maior ou igual a 3,0** (sem cálculo, mensagem do dono); ou (c) outro comportamento? E para um resultado "<0,2"? (Até lá: o campo só aceita número.) *Destrava:* AC10.
14. **Redação do `TXT-P-02` (INFO-ELE-02).** O texto atual diz "de 1,5 a 3,0 mg/dL", mas 3,0 exato recebe a mensagem "Sem cálculo de reposição intravenosa para este valor." O senhor aprova trocar para "de 1,5 a menos de 3,0 mg/dL" ou prefere outra redação? (Até lá: texto atual, divergência registrada.) *Destrava:* AC15.

**Rastreio com a lista da `HOMOL-001`:** a pergunta 1 daquela lista (fluidos) corresponde às 2, 6 e 7; a 2 (fosfato) às 9, 10 e 11; a 3 (cálcio elementar) às 7 e 11; a 4 (bicarbonato em mL) às 7, 11 e 12; a 5 (limites) às 3, 8 e 13; a 6 (textos antigos) às 4, 5 e 14; a 7 (fontes) à 7. As perguntas 8 (canal de incidente e plantão) e 9 (aprovações e assinaturas) continuam sendo da `HOMOL-001`.
