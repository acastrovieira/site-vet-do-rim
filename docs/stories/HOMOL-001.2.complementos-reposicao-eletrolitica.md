# Story HOMOL-001.2: Complementos da calculadora de Reposição Eletrolítica (fluido-base, fosfato em mL, cálcio elementar, NaHCO₃ em mL e faixas de digitação)

> **ID.** `HOMOL-001.2` é o ID reservado pela `HOMOL-001` (AC37 e "Fora de escopo") para os complementos cortados da Onda D. O nome do arquivo segue o padrão `ITER-002.1.reenvio-laudo-e-refund.md`. A bomba separada de potássio é a `HOMOL-001.1`; a Onda D, se a story-mãe fechar sem ela, é a `HOMOL-001.3`. Nada desta story pertence a essas duas.

## Status

**Draft** (@sm, `*draft`, modo autônomo, 2026-12-03; revisto no mesmo dia com as respostas do dono aos pontos em aberto). Próximo passo: `@po *validate-story-draft`.

- **O dono respondeu aos pontos em aberto** (`material-do-dono-2026-12-03-complementos-e-fontes.md`, seção "Respostas do dono aos pontos em aberto"). Resposta 1 ("sim"): os **itens 1 a 7 do material passam a ser decisões do dono**, com as fontes declaradas conferidas por ele; os itens 8 (canal de incidente e plantão) e 9 (aprovação dos textos e assinatura dos casos e do termo) **seguem pendentes** e são da `HOMOL-001`. Resposta 2: as doses do BSAVA, p. 60, estão confirmadas como estão no motor. A "leitura do agente" dessa seção é interpretação e o dono pode corrigi-la; onde esta story usa uma interpretação, ela está marcada **[interpretação, a confirmar]**.
- **O que continua bloqueado.** (a) O que depende só de **referência incompleta fica oculto**: o fator **27,2 mg/mL do cloreto de cálcio** e o **Plasma-Lyte 148 por marca** (resposta 7: "não coloque se não tiver claro, não suponha e nem invente"). (b) Decisões de comportamento que o dono ainda não tomou (perguntas 3 a 10 do fim). (c) **Tempo de infusão do cálcio:** o dono decidiu o texto do **gluconato 10% para cão e gato** (AC23, liberado); para o **cloreto de cálcio 10% em cão** não há texto decidido e a tela não mostra tempo de infusão (pergunta 1). (d) Aprovação dos textos e assinatura dos golden (item 9 do material): bloqueiam a Onda D, não a implementação.
- **Mecanismo de bloqueio.** Cada AC traz "Bloqueado por" e há a "Matriz de bloqueio". Um AC bloqueado não é iniciado pelo @dev; vale o **padrão conservador** declarado nele (o comportamento da `eletrolitos-1.1.0`).
- **ACs liberados** (depois da validação do @po): AC1, AC2 (cinco soluções, com digitação livre, **decisão confirmada pelo dono**), AC9 (a), AC14, AC15, AC18, AC20, AC21 e AC23 (tempo de infusão do gluconato, cão e gato).
- Perguntas ao dono: lista única no **fim** (10 itens abertos); respostas já dadas e pendências registradas na seção que precede a lista.
- **Nada em produção; página contida** (`ELETROLITOS_ESTADO = 'blocked'`, `ClinicalReviewNotice`, `noindex`).

**Executor:** @dev (motor, parser, apresentação, interface, testes e redação técnica dos artefatos), @ux-design-expert consultado para o texto e a semântica do "pedido de conferência" e dos novos seletores, @analyst para o registro de fontes (artefato 2), @qa para a suíte, as mutações e o `*qa-gate`, @po para validação e para o corte entre ACs liberados e bloqueados. O dono (Clínico e Administrador responsável) decide e assina; **nenhum agente escolhe regra clínica**. `git push` e PR só pelo @devops, com confirmação do dono.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results, como na `HOMOL-001`.
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`; `npm run check:migrations` só confirma que nada mudou. **Sem migration.**
**Fonte:** `docs/clinical/eletrolitos/material-do-dono-2026-12-03-complementos-e-fontes.md` (insumo principal: itens 1 a 7, "Pontos em aberto" e "Respostas do dono aos pontos em aberto", "Confirmação posterior do dono" e "Tempo de infusão do cálcio — decisão do dono"); `docs/clinical/eletrolitos/respostas-do-dono-2026-12-03-rodada-final.md` (respostas 5, 7, 8, 9, 11, 12 e 16); `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md` (AC37; QA Results da iteração 2: UX-ELE-03 e INFO-ELE-02; "Perguntas ao dono ainda abertas"); `.claude/CLAUDE.md` (invariantes 5, 6 e 7).

## Story

**Como** médico veterinário responsável (Clínico e Administrador) pela calculadora de Reposição Eletrolítica,
**quero** que os complementos cortados da primeira homologação (K⁺ do fluido-base com lista de soluções, fosfato convertido em mL por produto identificado, cálcio elementar por sal e apresentação, volume de NaHCO₃ 8,4% em mL, faixas de digitação com pedido de conferência e o tempo de infusão do gluconato de cálcio) entrem **somente com o dado, a fonte e o produto que eu confirmei**, cada um vinculado ao produto correspondente e provado por casos de referência que eu assino,
**para que** a tela deixe de depender de conversões feitas de cabeça, sem que nenhum número ou texto clínico apareça fora do que eu aprovei e sem reativar a página antes da homologação por módulo.

## Contexto

### Origem do corte

- A `HOMOL-001` cortou, no **AC37 (a)**, seis complementos que dependem de dado do dono: **lista de fluidos-base com K⁺** (resposta 5), **mL de NaHCO₃ 8,4%** (resposta 7), **mg de cálcio elementar** (resposta 8), **mL de fosfato** (resposta 9), **textos antigos conferidos** (resposta 12) e **tetos de digitação dos campos novos** (resposta 16). No ar, e na `eletrolitos-1.1.0`, vale o padrão conservador do dono: K⁺ do fluido-base digitado, obrigatório, 0 aceito; mL e mg não exibidos; textos antigos fora; campos novos sem teto além de "válido". O **AC37 (b)** diz que cada complemento entra aqui, "quando o dono entregar o dado com fonte", com **nova `engineVersion`, golden novos e assinatura**.
- Em 2026-12-03 o dono entregou o material (texto literal em terceira pessoa, dirigido ao "Dr. Anderson") e depois respondeu aos sete pontos em aberto. O material **declara** que a aprovação dos textos e a assinatura dos casos e do termo estão pendentes e que **a conferência documental não autoriza a reativação** (item 9).
- O QA gate parcial da iteração 2 deixou dois achados que tocam esta story: **UX-ELE-03 (low)**: BE −0,0000001 mostra "de 0 a 0 mEq" e BE −10³⁰ mostra dígitos espúrios (**resolvido pela resposta 4 do dono**, AC9 (a)); **INFO-ELE-02**: o texto `TXT-P-02` diz "1,5 a 3,0", mas 3,0 exato vai para o `TXT-P-03` (AC13).

### Estado de partida (fatos conferidos por leitura em 2026-12-03, branch `claude/epic-babbage-iwn0h6`)

- `ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.1.0'` e `ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'` (`web/src/lib/clinical/eletrolitos-versions.ts:16-17`). Estado `blocked`; página contida.
- O motor novo (`web/src/lib/reposicao-eletrolitica-calculator.ts`) **não tem** constante de conversão de fosfato, de cálcio elementar nem de NaHCO₃ em mL (a `HOMOL-001` E5 e o teste dos documentos provam isso). Exporta `K_AVISO_CONCENTRACAO_MEQ_L` (`:83`), `CALCIO_FAIXAS_INICIAIS_ML_KG` (`:282`), `CALCIO_IONIZADO_UNIDADE = 'mmol/L'` (`:290`) e `calcularFosforoIV` (`:431`). As doses do BSAVA p. 60 que o dono confirmou são as de `CALCIO_FAIXAS_INICIAIS_ML_KG` (sem alteração).
- O rótulo atual do campo é `TXT-UI-11` "K⁺ do fluido-base (mEq/L)" (`web/src/lib/clinical/eletrolitos-apresentacao.ts:61`). O parser tem `readBaseExcessField` (`web/src/lib/forms/eletrolitos-form.ts:103`) e `exibirVolumeCalcio` (`:286`, truncamento do volume, resposta 3 da rodada final).
- `web/src/lib/clinical/decimal-exato.ts` (BigInt) tem `somar`, `multiplicar`, `maiorQue`, `menorQue`, `textoTruncado`, mas **não tem divisão**. A conversão mmol ÷ 1,1 gera decimal que não termina (por exemplo 0,504 ÷ 1,1 = 0,45818181…); o veredito e o arredondamento exibido não podem passar por ponto flutuante (regra D-T2 da `HOMOL-001`).
- Os 88 golden da `HOMOL-001` (`docs/clinical/eletrolitos/04-golden-cases.md`; fixture `web/tests/unit/support/homologacao/eletrolitos.golden.ts`) estão com `assinado: false`.
- `ELETROLITOS_MODULOS_LIBERADOS` (AC37 c) existe **só na story-mãe**; ainda não está no código. Esta story não o cria nem o altera.
- `ruleId`s existentes: `ELE-K-01` a `08`, `ELE-HC-01` a `05`, `ELE-CA-01` a `06`, `ELE-P-01` a `05`, `ELE-GER-01` a `04` (artefato 06).

### Natureza do material (como esta story o usa)

Itens 1 a 7 do material são **decisões do dono** (resposta 1). Esta story: (1) **transcreve** o que o material diz em cada AC, com a origem; (2) onde o dono ainda não decidiu o comportamento ou onde a referência é incompleta, **não decide**: abre pergunta ou oculta, e marca o AC como bloqueado; (3) o **padrão até a resposta** é sempre o comportamento atual (`eletrolitos-1.1.0`); (4) todo texto de tela continua **`proposta — PENDENTE`** até o dono aprová-lo (item 9 do material, pendente). Os "casos de referência propostos" entram como **golden candidatos**, não assinados.

## Matriz de bloqueio

| AC | Assunto | Origem | Bloqueado por | Padrão até a resposta |
|---|---|---|---|---|
| AC1 | Rótulo e estado inicial do campo de K⁺ do fluido-base | material §1; resposta 3 do dono | — (liberado) | Rótulo `TXT-UI-11`; campo vazio, obrigatório, 0 aceito |
| AC2 | Lista de soluções com K⁺ de cada uma (cinco visíveis) e digitação livre | material §1; resposta 3 do dono e confirmação posterior; resposta 5 da rodada final | — (liberado); linha do Plasma-Lyte 148: referência completa (pergunta 2) | Só digitação |
| AC3 | Fosfato em mL por produto identificado | material §2; resposta 9 da rodada final | 4, 6 | Só mmol |
| AC4 | K⁺ do fosfato e total de K⁺ incompleto | material §2 | 4, 5, 6 | Sem K⁺ do fosfato; aviso de infusões não somadas (já existe) |
| AC5 | Cálcio elementar do **gluconato** 10% (9,3 mg/mL) | material §3; resposta 8 da rodada final | 6 | Sem mg |
| AC6 | Cálcio elementar do **cloreto** 10% (27,2 mg/mL) | material §3; resposta 7 do dono | **2 (referência completa)**, 6 | **Oculto** |
| AC7 | Volume de NaHCO₃ 8,4% em mL | material §4; resposta 7 da rodada final | 6, 7 | Só mEq |
| AC8 | Mecanismo comum de "pedido de conferência" | material §5; resposta 4 do dono | 3 | Sem pedido; campos novos aceitam qualquer valor válido |
| AC9 | BE: uma casa decimal (a) e faixa −30 a +30 (b) | material §5; resposta 4 do dono; UX-ELE-03 | (a) liberado; (b) 3 | (a) —; (b) sem pedido |
| AC10 | Faixa do cálcio ionizado | material §5 | 3 | Sem pedido |
| AC11 | Faixa do fósforo sérico e resultado ">16,1" | material §5 | 3, 8 | Sem pedido; campo só aceita número |
| AC12 | Faixa do K⁺ do fluido-base | material §5 | 3 | Negativo já é recusado |
| AC13 | Redação do `TXT-P-02` (INFO-ELE-02) | QA iteração 2 | 9 | Texto atual, divergência registrada |
| AC14 | Registro de fontes (02) e matriz (06) | material, cabeçalho e §7; respostas 1, 2 e 7 do dono | — (referência incompleta não entra) | — |
| AC15 | Contrato, versão do motor, aritmética exata e regressão dos 88 golden | AC11, AC13 e D-T2 da mãe | os ACs que exercita | `eletrolitos-1.1.0` |
| AC16 | Golden candidatos (não assinados) | material §§1 a 5 ("caso de referência proposto") | os ACs que exercita | Sem golden novo |
| AC17 | Interface | AC20, AC21, AC36 da mãe | os ACs que exercita | Interface atual |
| AC18 | Guardrails e testes de ausência | AC19 da mãe | — (liberado) | Testes atuais |
| AC19 | Artefatos 01–09, fixture e `PARA-O-DONO.md` | AC1–AC8 da mãe | os ACs que exercita | Artefatos atuais |
| AC20 | Contenção, privacidade e invariantes | invariantes 5, 6, 7 | — | — |
| AC21 | Gates verdes e fechamento | `.claude/CLAUDE.md` | — | — |
| AC22 | **[Dono]** aprovação de textos e assinatura da versão nova | material, item 9 | item 9 do material (pendente) | Nada vai ao ar |
| AC23 | Tempo de infusão do gluconato de cálcio 10% IV (cão e gato) | material §6; decisão do dono sobre o tempo de infusão; BSAVA p. 60 | — (liberado); cloreto em cão: sem texto (pergunta 1); convivência com o aviso de ECG: pergunta 10 | Texto fora da tela |

## Restrições explícitas

- **Artigo IV (No Invention).** Todo número, texto clínico, fonte e referência desta story vem do material do dono, das respostas dele, do AC37, de um achado do QA ou do código existente. **Nenhum dado bibliográfico foi escrito pelo @sm**; referência incompleta **não entra** no registro e o que depende só dela fica oculto. Textos de tela são `proposta — PENDENTE` até o dono aprovar.
- **Contenção (invariante 5).** A página segue com `ClinicalReviewNotice` e `noindex`; `ELETROLITOS_ESTADO` fica `'blocked'`; **nenhum arquivo de `web/src/app/` muda**. Esta story não abre a Onda D da `HOMOL-001` nem altera `ELETROLITOS_MODULOS_LIBERADOS`.
- **Nada em produção sem runbook e confirmação do dono (invariante 6).** Sem deploy, sem push, sem migration (`supabase/` com diff vazio).
- **Sem PII (invariante 7).** Fixtures e relatórios só com números; nenhuma persistência, `fetch`, `localStorage`, `posthog` ou `sendBeacon` novos. A escolha de solução ou de produto **não** é registrada nem enviada.
- **Magnésio, Fluidoterapia, Dieta renal, bomba separada de potássio (`HOMOL-001.1`) e Onda D** ficam intactos e fora de escopo. Nenhuma menção a "infusão separada", "bomba" ou "seringa" na tela.
- **Aritmética decimal exata** em todo veredito, comparação de faixa e arredondamento exibido novos; **contrato `ClinicalEngineResult`**: `blocked` não carrega número, dose ou valor parcial; **bump de versão do motor** antes de qualquer assinatura; **golden assinados pelo dono**; **atualização dos artefatos 01–09 e do `PARA-O-DONO.md`**.
- **Piso de cobertura não é rebaixado** (`web/tests/coverage-floor.json`); arquivo novo de `src/lib` entra em 95/90/100 com linha em `historico`.
- **L1/L2:** não modificar `.aiox-core/core/` nem `constitution.md`.

## Dependências

- `HOMOL-001` (Ondas A revisada, B, C, E e F feitas; QA parcial da iteração 2 PASS): motor, parser, apresentação, componente, 88 golden e artefatos 01–09 em `eletrolitos-1.1.0`. Esta story **estende** esse pacote.
- **O dono:** perguntas 1 a 10 do fim; referência completa do cloreto de cálcio e do Plasma-Lyte (pergunta 2); itens 8 e 9 do material (da `HOMOL-001`).
- **@po:** validar esta story e decidir se divide em duas partes (ACs liberados × bloqueados) ou mantém uma só (`[AUTO-DECISION]` 2).
- Independente da `HOMOL-001.1`. Se o dono responder à pergunta 5 em favor de somar o K⁺ do fosfato ao teto, essa parte pertence à `HOMOL-001.1`.

## Critérios de aceitação

Cada AC indica a origem. Os marcados **[Dono]** são verificações humanas e não contam para o Done técnico. "Bloqueado por" remete às perguntas numeradas no fim.

### Grupo A. K⁺ do fluido-base

1. **Rótulo e estado inicial do campo.** Dado o campo de K⁺ do fluido-base, então o rótulo passa a "K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)" (texto do material, `proposta — PENDENTE` no inventário 01 §6, substituindo `TXT-UI-11`); o campo **nasce vazio**, sem valor inicial; vazio continua recusado (`ELE_ENTRADA_INVALIDA`); "0" e "0,0" são aceitos como zero explícito; negativo e malformado continuam recusados (golden I05, K23 e K24 inalterados). *Origem:* material §1 (último parágrafo); resposta 3 do dono; AC13 (d) da mãe. *Bloqueado por:* nenhum.
2. **Lista de soluções com o K⁺ de cada uma.** Dado o seletor "Solução-base" (tipo de solução), então: (a) ele nasce **sem opção marcada** e oferece, na redação do material, com o K⁺ da **bolsa original, antes de qualquer adição**: Cloreto de sódio 0,9% (Fresenius Kabi Brasil) 0 mEq/L; Glicose 5% em água (Fresenius Kabi Brasil) 0; Glicofisiológica, glicose 5% + NaCl 0,9% (Fresenius Kabi Brasil) 0; Ringer simples (Fresenius Kabi Brasil) 4,0; Ringer com lactato (Fresenius Kabi Brasil) 4,0; (b) **Plasma-Lyte 148 (Baxter), 5,0 mEq/L, NÃO entra**: a fonte é rótulo dos EUA e o dono mandou ocultar o que depende de referência incompleta (resposta 7); entra quando ele informar a apresentação brasileira com referência completa (pergunta 2); (c) escolher uma solução **apenas preenche o campo** do AC1 com o valor, para agilizar o cálculo (resposta 3); o motor continua recebendo só o número `kFluidoBaseMeqL`, sem identificador de produto no veredito do teto nem no do aviso de 60 mEq/L; (d) **continua possível digitar** o valor para um fluido que não esteja na lista (**decisão do dono**: "Item 3 perfeito mantenha a possibilidade de digitar se um fluido não estiver listado"; coerente com a resposta 5 da rodada final); editar o campo à mão depois de escolher uma solução limpa a escolha (`[AUTO-DECISION]` 4); (e) os valores ficam em constante versionada com `ruleId` (proposto `ELE-K-09`), fonte e data; teste prova que cada valor está em [0; 5] e que **escolher e digitar o mesmo número dão o mesmo resultado** (controles K19 e K22). *Origem:* material §1 (tabela); resposta 3 do dono e confirmação posterior; resposta 5 da rodada final; AC37 (a); resposta 7 do dono. *Bloqueado por:* nenhum para as cinco soluções; pergunta 2 para o Plasma-Lyte.

### Grupo B. Fosfato

3. **Conversão do fosfato para mL por produto identificado.** Dado o resultado `ok` do fósforo IV (P < 1,5 mg/dL) e um seletor de produto de fosfato que nasce **sem opção marcada**, quando o produto é "fosfato de potássio VMG (sais monobásico e dibásico)", então o motor devolve, **além** dos mmol atuais, o volume em mL = mmol de fosfato ÷ **1,1 mmol de fosfato/mL** (constante própria, por produto); a constante de **2 mEq de K⁺/mL** é **outra**, e a inscrição "2 mEq/mL" da ampola **nunca** alimenta a constante de mmol/mL (mutação do @qa, AC21); caso de referência: 2,2 mmol ÷ 1,1 = **2,0 mL**; **sem produto identificado, só os mmol** (comportamento atual e golden P01–P08 inalterados); a divisão é feita em aritmética exata, sem ponto flutuante; **quais saídas viram mL** (total em mmol, taxa em mmol/h, ambas) e **quantas casas** são as perguntas 4 e 6; nenhuma instrução de diluição, de velocidade em mL/h ou de preparo é criada além do que o dono responder. *Origem:* material §2; resposta 1 do dono; resposta 9 da rodada final; AC37 (a). *Bloqueado por:* 4, 6.
4. **K⁺ do fosfato e total de K⁺ incompleto.** Dado o produto do AC3 identificado, então o resultado mostra o K⁺ fornecido = mL × **2 mEq/mL** (no caso de referência, 2,0 mL → **4,0 mEq**); dado produto **não identificado** com fosfato de potássio em uso, então **nenhum número de K⁺ do fosfato** é mostrado e o resultado sinaliza que **o total de K⁺ está incompleto até a concentração ser identificada** (texto `proposta — PENDENTE` com as palavras do material); o K⁺ do fosfato **continua fora do teto de 0,5 mEq/kg/h do módulo de potássio** nesta story (resposta 9 da rodada final) e o aviso fixo `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` permanece; somar esse K⁺ ao teto, ou levar a sinalização ao módulo de potássio, depende das perguntas 4 e 5 e, se o dono quiser a soma entre linhas, pertence à `HOMOL-001.1`. *Origem:* material §2 (último parágrafo); resposta 9 da rodada final. *Bloqueado por:* 4, 5, 6.

### Grupo C. Cálcio elementar

5. **Cálcio elementar do gluconato de cálcio 10%.** Dado o resultado `ok` do cálcio com **gluconato de cálcio 10%** escolhido (o seletor é obrigatório desde a `HOMOL-001`), então o motor devolve, além do volume, os **mg de cálcio elementar** = volume × **9,3 mg de Ca elementar/mL** (apresentação de 100 mg do sal/mL consultada; o rótulo declara 9,3 mg, equivalentes a 0,465 mEq/mL), com a unidade "mg de Ca elementar"; o 0,465 mEq/mL **não** é saída pedida e não entra; sem apresentação identificada nada é exibido; **casas decimais e se o mg parte do volume exato ou do volume exibido (truncado em 2 casas)** são a pergunta 6. *Origem:* material §3; resposta 1 do dono; resposta 8 da rodada final; AC37 (a). *Bloqueado por:* 6.
6. **Cálcio elementar do cloreto de cálcio 10% (27,2 mg/mL): oculto.** Então o fator **27,2 mg/mL** **não entra no motor nem na tela**: as duas bases citadas no material (tabela de preparações parenterais da referência veterinária e revisão sobre hipoparatireoidismo em cães e gatos) **não têm dados bibliográficos** e o dono mandou não colocar o que não estiver claro (resposta 7). Quando o dono informar a referência completa (pergunta 2), este AC passa a exigir: mg = volume × 27,2 para o cloreto de cálcio 10% (cão); **cloreto no gato continua bloqueado** (`ELE_CA_PRODUTO_PENDENTE`) e não mostra mg; teste de seleção do sal com 2 mL → **18,6 mg (gluconato) e 54,4 mg (cloreto)**; o teste de ausência (AC18) prova que "27,2" e o mg do cloreto não aparecem enquanto a referência faltar. *Origem:* material §3; resposta 7 do dono. *Bloqueado por:* 2 (referência completa) e 6.

### Grupo D. Bicarbonato em mL

7. **Volume de NaHCO₃ 8,4% em mL.** Dado o resultado `ok` do bicarbonato e a concentração 8,4% **selecionada**, então o motor converte os extremos de 25% e 50% (resposta 7 da rodada final) em mL com **1 mEq/mL** (bula: 1.000 mEq/L de HCO₃⁻ ÷ 1.000 mL/L; o manual de injetáveis da Secretaria de Saúde do Distrito Federal registra a mesma concentração para a ampola de 10 mL e o frasco de 250 mL); o rótulo da saída é **"Volume a aspirar da solução a 8,4%"**, para distinguir o volume aspirado do volume final após diluição; caso de referência: **5 mEq → 5 mL**; **até a concentração ser selecionada, a saída fica em mEq**; o total da fórmula (100%) segue **identificado como total e não como dose** e **sem conversão em mL** (a resposta 7 converte só 25% e 50%; a pergunta 7 pergunta se o total também converte); nenhuma instrução de diluição é criada. *Origem:* material §4; resposta 1 do dono; resposta 7 da rodada final; AC37 (a). *Bloqueado por:* 6, 7.

### Grupo E. Faixas de digitação com pedido de conferência

8. **Mecanismo comum.** Dado qualquer campo do grupo (BE, cálcio ionizado, fósforo sérico, K⁺ do fluido-base), então: (a) a leitura continua pelo parser (vírgula decimal, sem perda) e a comparação com mínimo e máximo é feita em **aritmética decimal exata**, inclusivas (o valor igual ao limite **não** pede conferência); (b) valor **fora** da faixa documentada **pede conferência** (o dono adotou o material: "em vez de bloquear", porque um bloqueio universal poderia rejeitar um resultado válido de outro método, e as faixas valem para pedir conferência quando o laboratório de origem é desconhecido); (c) **o que "pedir conferência" faz** (aviso junto do resultado e o cálculo segue; confirmação marcada antes de calcular; ou bloqueio) **o dono não decidiu** (pergunta 3); (d) o texto do pedido é `proposta — PENDENTE` e usa só as palavras do material (conferir o método e a unidade; no K⁺ do fluido-base, conferir o rótulo e se a bolsa já foi suplementada); (e) um valor fora da faixa **nunca** muda o resultado do motor por conta própria. Os limites antigos (K⁺ sérico 0,5–8; peso 0,5–200 kg; vazão 1–500 mL/h) continuam como estão. *Origem:* material §5; resposta 4 do dono; resposta 16 da rodada final ("Vou definir tetos"), agora atendida pelo item 5 do material adotado. *Bloqueado por:* 3.
9. **BE: uma casa decimal e faixa.** (a) **Uma casa decimal [liberado]:** o campo de BE aceita **no máximo uma casa decimal**, com sinal positivo, negativo ou zero (resposta 4 do dono); consequência: o **menor BE negativo é −0,1**, o que resolve o **UX-ELE-03** (−0,0000001 e valores de módulo ínfimo deixam de existir, e os dígitos espúrios de −10³⁰ deixam de ser lidos como número válido, pela regra de leitura sem perda já existente); **[interpretação, a confirmar: pergunta 8]** entrada com mais de uma casa é **recusada com erro no campo** (não é arredondada em silêncio), em linha com PARSE-ELE-01; texto do erro `proposta — PENDENTE`; **BE zero ou positivo continua sem cálculo** (`ELE_HC_BE_NAO_NEGATIVO`, decisão anterior); o sinal "−" (U+2212) e "-" (hífen) seguem lidos como negativo; o @dev confere que **nenhum dos 88 golden usa BE com mais de uma casa** e, se algum usar, o @po o reclassifica (AC15 d). (b) **Faixa [bloqueado por 3]:** de **−30 a +30 mEq/L** (Abbott i-STAT CG8+); aceita sinal negativo, positivo e zero; **fora da faixa, pede conferência do método e da unidade**. *Origem:* material §5, linha BE; resposta 4 do dono; QA iteração 2 (UX-ELE-03). *Bloqueado por:* (a) nenhum e pergunta 8 para a recusa da segunda casa; (b) 3.
10. **Cálcio ionizado.** Faixa **0,25 a 2,50 mmol/L** (i-STAT CG8+). A unidade aparece junto ao campo (já é "mmol/L", resposta 1 da rodada final) e a dica do campo avisa que o aparelho também pode fornecer mg/dL, com valores numéricos diferentes; fora da faixa, pede conferência. *Origem:* material §5, linha iCa. *Bloqueado por:* 3.
11. **Fósforo sérico.** Faixa **0,2 a 16,1 mg/dL** (IDEXX Catalyst Dx). Aceita resultado quantitativo conforme o método; se o laudo disser **">16,1"**, o campo **preserva o sinal** e **impede que 16,1 seja usado como valor exato**; o que a tela faz com ">16,1" (e com um "<0,2" análogo) é a pergunta 8 do fim. *Origem:* material §5, linha P. *Bloqueado por:* 3 e a pergunta do ">16,1" (8).
12. **K⁺ do fluido-base.** Faixa **0 a 5 mEq/L** nas apresentações do item 1: **negativo é bloqueado** (já é); **acima de 5 pede conferência do rótulo e se a bolsa já foi suplementada**; o máximo de 5 **vale apenas para essa lista** (não é teto clínico: uma bolsa suplementada é um caso legítimo e entra no teto e no aviso de 60 mEq/L). *Origem:* material §5, linha K⁺. *Bloqueado por:* 3.

### Grupo F. Texto

13. **Redação do `TXT-P-02` (INFO-ELE-02).** Dado que o `TXT-P-02` diz "1,5 a 3,0" e o valor 3,0 exato cai no `TXT-P-03`, então a redação é corrigida para **não contradizer o corte do dono** (1,5 ≤ P < 3,0, item 4 da revisão da `HOMOL-001`); a redação final é a pergunta 9; até lá o texto atual permanece e a divergência fica registrada no 01 §6. *Origem:* QA iteração 2 (INFO-ELE-02). *Bloqueado por:* 9.

### Grupo G. Fontes, contrato, golden e artefatos

14. **Registro de fontes (02) e matriz (06).** Então o 02 e o 06 ganham **uma linha por valor novo** (K⁺ de cada solução da lista; 1,1 mmol/mL e 2 mEq/mL do fosfato VMG; 9,3 mg/mL do gluconato; 1 mEq/mL do NaHCO₃ 8,4%; as faixas de digitação e o aparelho de cada; a regra de uma casa do BE), **transcrevendo literalmente** o material e as respostas do dono; a conferência é registrada na forma **"DECLARADA pelo dono (respostas 1 e 2 aos pontos em aberto, 2026-12-03); marcação formal PENDENTE"**, **sem** `CONFERIDA` escrito por agente (só o dono marca); entram os dados da "leitura do agente" que o dono adotou (ISBN 978-0-8138-0586-3 e p. 553 do arquivo digital do Bryant, sem confirmar a paginação impressa; ISBN 978-1-910443-70-5 e p. 60 impressa, p. 76 do PDF, do BSAVA, com as doses confirmadas; fontes nomeadas das concentrações de KCl, manual de injetáveis do HUPE/UERJ e bula Farmarin, com a conferência por massa), **sem completar** título, ano, edição ou página que o material não traz; **o que não tem referência completa e clara não entra**: o fator 27,2 mg/mL do cloreto e o Plasma-Lyte 148 ficam fora do 02 e do 06 (com uma nota "oculto por referência incompleta, resposta 7"); o registro **não fecha** nenhuma condição da Onda D da `HOMOL-001`. *Origem:* material, cabeçalho e §7; respostas 1, 2 e 7 do dono; AC2 e AC6 da mãe. *Bloqueado por:* nenhum.
15. **Contrato, versão e aritmética exata.** Dado qualquer AC liberado, então: (a) a saída `ok` do motor ganha **só campos novos** (mL de fosfato, K⁺ do fosfato, mg de Ca elementar do gluconato, mL de NaHCO₃), todos **ausentes** quando o produto ou a apresentação não está identificado, e `blocked` **não carrega nenhum** deles (contrato `ClinicalEngineResult`); (b) `ELETROLITOS_ENGINE_VERSION` recebe **nova versão antes de qualquer assinatura** (proposta `eletrolitos-1.2.0`, decisão do @po), e `reviewedRuleIds` inclui os `ruleId`s novos; `eletrolitos-1.1.0` fica registrada no 01 como versão **nunca assinada**; (c) a divisão por constante com decimal que não termina, as comparações de faixa e os arredondamentos exibidos novos são feitos em decimal exato (`decimal-exato.ts` ganha a operação necessária, com teste direto e sem rebaixar o piso); (d) **regressão:** os 88 golden existentes mantêm todos os valores esperados; muda apenas a versão (exceção possível: golden com BE de mais de uma casa, ver AC9 a, que o @po reclassifica); (e) propriedades: nenhuma saída negativa; escolher a solução ou digitar o mesmo número dá o mesmo resultado; a ausência de produto nunca produz mL, mg ou K⁺ do fosfato. *Origem:* AC11, AC13 e D-T2 da mãe; AC37 (b). *Bloqueado por:* os ACs que exercita.
16. **Golden candidatos (não assinados).** Então os casos da seção "Golden candidatos" abaixo entram no 04 e na fixture com `assinado: false`, IDs próprios (`ELE-G-F`, `ELE-G-PM`, `ELE-G-CE`, `ELE-G-BM`, `ELE-G-FX`), **regra que os produz**, valores esperados **recalculados de forma independente** (oráculo racional fora do repositório, como o @po e o @qa fizeram na `HOMOL-001`) e a coluna "assinatura do dono" `PENDENTE`; o @dev regenera pelo motor e compara com igualdade exata; **nenhum caso é "homologado" sem `assinado: true`**. Os valores marcados "S" **não vêm do material** e o @po os confirma ou troca. *Origem:* material §§1 a 5 ("caso de referência proposto"); AC4 da mãe. *Bloqueado por:* os ACs que cada caso exercita.
17. **Interface.** Então: (a) todo campo novo usa `Field` (rótulo com unidade, dica, erro, `aria-describedby`, `aria-invalid`), `type="text"` com `inputMode="decimal"` (o BE segue com `inputMode="text"` por causa do sinal); (b) **seletor novo nasce sem opção marcada** (solução-base, produto de fosfato, concentração do bicarbonato); (c) o pedido de conferência fica em região `aria-live="polite"` montada desde o primeiro render, sem depender só de cor, com foco e resumo de erro conforme `FormErrorSummary` quando o mecanismo (pergunta 3) for bloqueante; (d) mudar campo, módulo, espécie, apresentação ou produto **limpa o resultado anterior**; (e) o **aviso fixo de responsabilidade (`TXT-GER-08`, AC36 da mãe)** aparece em todos os estados novos e dentro de todo cartão novo; (f) axe com 0 violações nos estados novos, nos dois temas, e contraste ≥ 4,5:1 pela cor efetiva; (g) nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo. *Origem:* AC20, AC21, AC23 e AC36 da mãe. *Bloqueado por:* os ACs que cada elemento exercita.
18. **Guardrails e testes de ausência atualizados, sem enfraquecer.** Então: (a) a lista de textos proibidos no HTML do AC19 da mãe (`"9,3"`, `"27,2"`, `"Ca elementar"`, `"NaHCO₃ 8,4%"`, `"1 mEq/mL"`, mL de fosfato, lista de fluidos) é **reescrita por condição**: cada item só pode aparecer **depois** da escolha que o libera (apresentação, concentração, produto) e **nunca** em `blocked`, e o teste registra a atualização; **"27,2" e o mg do cloreto permanecem proibidos** até a referência completa (AC6); (b) o teste dos documentos (`homologacao-eletrolitos-docs.test.ts`), que hoje só aceita os fatores 9,3/27,2 nas linhas CA5 do 06 e na pergunta do `PARA-O-DONO.md` e prova que motor e apresentação **não têm** constante de conversão, passa a aceitar as constantes **somente** com a linha de fonte correspondente no 06 e a versão nova; (c) permanecem proibidos, com teste: "infusão separada", "bomba", "seringa", os textos antigos removidos e **qualquer texto de tempo de infusão do cálcio fora das condições do AC23** (nenhum para cloreto, nenhum em `blocked`, nenhum texto de outra redação); (d) os guardrails de contenção, privacidade e alcance da `HOMOL-001` seguem verdes **sem edição que os enfraqueça**. *Origem:* AC19, AC22 e AC28 da mãe; decisão do dono sobre o tempo de infusão. *Bloqueado por:* nenhum.
19. **Artefatos 01–09 e `PARA-O-DONO.md`.** Então, por AC liberado: **01** (versão nova, `ruleId`s novos, inventário de textos `proposta — PENDENTE`, ordem das operações das conversões, arredondamentos propostos, histórico de versões); **02/06** (AC14); **03** (campos novos, regra de uma casa do BE, códigos e avisos, faixas e o que "pedir conferência" faz); **04** e a fixture (AC16); **05** (evidência da suíte e hash do pacote); **07** (campos novos e seletores: nada persiste nem é transmitido); **08** (escopo e exclusões revistos; assinatura continua PENDENTE); **09** (conferido, sem mudança, ou registrada a mudança); **`PARA-O-DONO.md`** com as perguntas abertas desta story em linguagem do dono e a lista dos casos novos para assinar. O teste dos documentos continua verde. *Origem:* AC1–AC8 da mãe; pedido desta story. *Bloqueado por:* os ACs liberados.
20. **Contenção, privacidade e invariantes.** Então: página com `ClinicalReviewNotice` e `noindex`, fora do sitemap, `ELETROLITOS_ESTADO = 'blocked'`; diff **vazio** em `web/src/app/`, `eletrolitos-state.ts`, `supabase/`, `*.cases.ts`, Fluidoterapia e Dieta; nenhum `NEXT_PUBLIC_*` novo; nenhuma PII em fixture, log ou relatório; a contagem de `style={{` em `web/src` não sobe; nenhuma menção a infusão separada, bomba ou seringa. *Origem:* invariantes 5, 6 e 7; AC33 da mãe. *Bloqueado por:* nenhum.
21. **Gates e fechamento.** Então `npm run lint`, `npm run typecheck`, `npm test` (piso incluído), `npm run build` e `npm run check:predeploy` (ou os mesmos passos com a ressalva do Chromium do ambiente, como na `HOMOL-001`) verdes em `web/`; `npm run check:migrations` sem mudança; **mutações registradas e mortas** (mínimo: usar 2 mEq/mL no lugar de 1,1 mmol/mL; trocar 1,1; trocar 1 mEq/mL; limite da faixa inclusivo → exclusivo; passar o valor do atalho em vez do digitado; mostrar mg ou mL sem produto; aceitar BE com duas casas; mostrar o fator 27,2 sem referência; mostrar o texto de infusão para cloreto ou em `blocked`; omiti-lo para cão com gluconato; remover o aviso de responsabilidade de um cartão novo); `docs/STATUS.md` e `docs/README.md` atualizados; `graphify update .` ao fim. O CI remoto fica verde **depois** do push do @devops, com confirmação do dono. *Origem:* gate de saída de `.claude/CLAUDE.md`. *Bloqueado por:* nenhum.
22. **[Dono] Aprovação e assinatura.** Então o dono (a) responde às perguntas abertas, (b) aprova ou reescreve os textos novos do inventário 01 §6, (c) **assina os golden da versão nova** (04 e fixture), identificando a versão efetivamente revisada, (d) marca `CONFERIDA` nas fontes que conferir (02 e 06). É o item 9 do material, pendente. Bloqueia a **Onda D** de cada módulo, não a implementação.

### Grupo H. Tempo de infusão do cálcio (decisão posterior do dono)

23. **Texto de tempo de infusão do gluconato de cálcio 10% IV, cão e gato.** Dado o resultado `ok` do cálcio (hipocalcemia, dose dentro da faixa) com **gluconato de cálcio 10%** escolhido, **para cão e para gato**, então o cartão mostra, literalmente, o texto do dono: "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente." (fonte declarada pelo dono: BSAVA *Small Animal Formulary*, Part A, 10ª ed., p. 60; mesma redação e mesma fonte para as duas espécies, pela decisão "Sim mantém o mesmo tempo e fonte para ambos os casos"); o texto tem `ruleId` proposto `ELE-CA-08` e entra no inventário 01 §6 como texto do dono (`aprovado (texto do dono, 2026-12-03)`, como o `TXT-P-03`; estado proposto pelo @sm, o @po confirma); o texto **não aparece** para **cloreto de cálcio 10%** (em cão não há texto decidido: a tela não mostra tempo de infusão, pergunta 1; em gato o cloreto continua bloqueado) **nem em `blocked`**; a convivência com o aviso já existente `ELE_CA_AVISO_ECG` ("Monitorização eletrocardiográfica na administração IV") **não é harmonizada aqui**: ambos aparecem como estão até a pergunta 10; 02 e 06 registram a fonte na forma do AC14. *Origem:* material §6 (linha do gato) e decisão do dono sobre o tempo de infusão (2026-12-03); AC37 (a); resposta 12 da rodada final. *Bloqueado por:* nenhum.

## Golden candidatos (não assinados)

"M" = vem do material ou das respostas do dono; "S" = sugestão do @sm (entrada ou fronteira que **não vem do material**), a confirmar pelo @po. Todos nascem `assinado: false`; os exibidos dependem das perguntas 4, 6 e 7 quando indicado.

**Solução-base** (AC1, AC2, AC12)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-F01 | Cloreto de sódio 0,9% (Fresenius Kabi Brasil) | campo = 0 (zero explícito aceito) | M |
| ELE-G-F02 | Glicose 5% em água (Fresenius Kabi Brasil) | campo = 0 | M |
| ELE-G-F03 | Glicofisiológica (Fresenius Kabi Brasil) | campo = 0 | M |
| ELE-G-F04 | Ringer simples (Fresenius Kabi Brasil) | campo = 4,0; resultado igual a digitar 4 (controle K19) | M |
| ELE-G-F05 | Ringer com lactato (Fresenius Kabi Brasil) | campo = 4,0 | M |
| ELE-G-F06 | Plasma-Lyte 148 (Baxter) | **sem entrada na lista** (referência incompleta, resposta 7) | M |
| ELE-G-F07 | digitado 5 | sem pedido de conferência (limite inclusivo); mecanismo: pergunta 3 | M (limite) + S (caso) |
| ELE-G-F08 | digitado 5,1 | pede conferência do rótulo e de suplementação prévia | M (regra) + S (valor) |
| ELE-G-F09 | digitado −0,1 | bloqueado (`ELE_ENTRADA_INVALIDA`) | M (regra) + S (valor) |

**Fosfato em mL** (AC3, AC4)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-PM01 | produto VMG; total 2,2 mmol | **2,0 mL**; K⁺ = 2,0 × 2 = **4,0 mEq** | M |
| ELE-G-PM02 | sem produto | só mmol; sem mL; sem K⁺ do fosfato; total de K⁺ sinalizado como incompleto se houver fosfato de potássio em uso (pergunta 5) | M |
| ELE-G-PM03 | caso P05 da `HOMOL-001` (P 1,0 mg/dL; 4,2 kg; total 0,504 mmol) com produto VMG | mL = 0,504 ÷ 1,1 = 0,45818181… (exato, não termina); K⁺ = 0,91636363… mEq; exibição pendente (pergunta 6); **mostra que a divisão exige aritmética exata** | S (derivado do P05) |
| ELE-G-PM04 | propriedade | o valor "2 mEq/mL" nunca é lido como mmol/mL (mutação) | M (alerta do §2) |

**Cálcio elementar** (AC5, AC6)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-CE01 | gluconato 10%, volume de 2 mL (S: cão, 1,0 mL/kg × 2 kg, dentro de 0,5–1,5) | **18,6 mg** de Ca elementar (2 × 9,3) | M (volume e mg) + S (entradas) |
| ELE-G-CE02 | cloreto 10%, volume de 2 mL (S: cão, 0,10 mL/kg × 20 kg) | 54,4 mg no material; **BLOQUEADO**: sem mg enquanto o fator 27,2 estiver oculto (pergunta 2) | M (valor) + S (entradas) |
| ELE-G-CE03 | cloreto 10%, gato | `blocked` `ELE_CA_PRODUTO_PENDENTE`; nenhum mg | `HOMOL-001` |
| ELE-G-CE04 | caso C14 da `HOMOL-001` (cloreto, cão, 4 kg, 0,064 mL/kg: volume exato 0,256; exibido 0,25 mL), **só após a pergunta 2** | mg = 0,256 × 27,2 = 6,9632 (volume exato) **ou** 0,25 × 27,2 = 6,8 (volume exibido): **diverge**; a base do cálculo é a pergunta 6 | S (derivado do C14) |
| ELE-G-CE05 | gluconato 10%, mesma lógica com volume truncado (exemplo: C25, 2 kg, 1,15 mL/kg, volume exato 2,3 mL) | mg = 2,3 × 9,3 = 21,39 (exato); a exibição depende da pergunta 6 | S (derivado do C25) |

**NaHCO₃ em mL** (AC7)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-BM01 | conversão de 5 mEq, concentração 8,4% selecionada | **5 mL**, rótulo "Volume a aspirar da solução a 8,4%" | M |
| ELE-G-BM02 | caso B01 da `HOMOL-001` (BE −10; 10 kg; extremos 7,5 e 15 mEq) com 8,4% selecionada | 7,5 mL e 15 mL; total de 30 mEq **sem** mL (pergunta 7) | S (derivado do B01) |
| ELE-G-BM03 | B01 **sem** concentração selecionada | só mEq | M |

**Faixas e BE** (AC8 a AC12)

| ID | Campo e entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-FX01 | BE −30 | dentro da faixa, sem pedido | M (limite) |
| ELE-G-FX02 | BE +30 | aceito pelo parser; motor bloqueia `ELE_HC_BE_NAO_NEGATIVO`; sem pedido de conferência | M |
| ELE-G-FX03 | BE −31 | pede conferência do método e da unidade | M (regra) + S (valor) |
| ELE-G-FX04 | BE −0,1 (caso B04) | aceito (menor negativo permitido); calcula | M (resposta 4) |
| ELE-G-FX05 | BE −0,05 | recusado: mais de uma casa decimal **[interpretação, a confirmar: pergunta 8]** | S (valor) |
| ELE-G-FX06 | BE −0,0000001 (exemplo do QA, UX-ELE-03) | recusado (mais de uma casa); não chega ao motor | QA + resposta 4 |
| ELE-G-FX07 | iCa 0,25 e 2,50 | sem pedido | M (limites) |
| ELE-G-FX08 | iCa 0,24 e 2,51 | pede conferência; a dica do campo avisa que o aparelho pode dar mg/dL | M (regra) + S (valores) |
| ELE-G-FX09 | P 0,2 e 16,1 | sem pedido | M (limites) |
| ELE-G-FX10 | P 16,2 | pede conferência | M (regra) + S (valor) |
| ELE-G-FX11 | P ">16,1" | sinal preservado; 16,1 **não** é usado como valor exato; comportamento a definir (pergunta 8) | M |

**Tempo de infusão** (AC23)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-TX01 | cão, gluconato 10%, dose na faixa | `ok` com o texto literal de 10–20 minutos | M |
| ELE-G-TX02 | gato, gluconato 10%, dose na faixa | `ok` com o mesmo texto literal | M |
| ELE-G-TX03 | cão, cloreto 10%, dose na faixa | `ok` **sem** texto de tempo de infusão | M (sem texto decidido) |
| ELE-G-TX04 | gato, cloreto 10% | `blocked`, sem texto | `HOMOL-001` |

Total: **37 golden candidatos** (F 9, PM 4, CE 5, BM 3, FX 11, TX 4, com CE02 e CE04 bloqueados e F06 sem entrada).

## Decisões

| # | Decisão | Quem decide | Registro |
|---|---|---|---|
| `[AUTO-DECISION]` 1 | Nome do arquivo `HOMOL-001.2.complementos-reposicao-eletrolitica.md`, no padrão `ITER-002.1.*` (o padrão `{epic}.{n}.story.md` da task não é o usado em `docs/stories/`) | @sm | Este arquivo |
| `[AUTO-DECISION]` 2 | Uma story só, com bloqueio por AC, em vez de duas (liberados × bloqueados). O @po pode dividir na validação | @sm; @po confirma | Change Log |
| `[AUTO-DECISION]` 3 | `ruleId`s propostos `ELE-K-09` (lista), `ELE-P-06` (fosfato em mL), `ELE-P-07` (K⁺ do fosfato), `ELE-CA-07` (Ca elementar), `ELE-HC-06` (mL de NaHCO₃), `ELE-GER-05` (faixas) e versão `eletrolitos-1.2.0`; numeração sequencial a partir dos existentes, a confirmar pelo @dev no 01 | @sm; @po e @dev confirmam | AC15, AC19 |
| `[AUTO-DECISION]` 4 | Escolher uma solução **só preenche o campo** e editar o campo à mão limpa a escolha (decisão técnica de interface; o motor só recebe o número) | @sm; @ux-design-expert confirma | AC2 |
| `[AUTO-DECISION]` 5 | O seletor de produto de fosfato é **opcional** (sem escolha = só mmol), porque o material diz "enquanto o produto estiver indefinido, mostrar apenas os mmol"; a pergunta 4 confirma | @sm; dono confirma | AC3 |
| `[AUTO-DECISION]` 6 | As entradas de CE01, CE02 e as fronteiras de FX e F são **sugestões** para exercitar os números do material; não vêm do material e não são assinadas | @sm; @po confirma | Golden candidatos |
| `[AUTO-DECISION]` 7 | O texto de infusão do gluconato vale para cão e gato (decisão do dono); para o cloreto em cão **não há texto** e a tela não mostra tempo de infusão (leitura do agente no material, a confirmar: pergunta 1); o estado `aprovado (texto do dono)` do texto no inventário é proposta do @sm | @sm; @po e dono confirmam | AC23 |

## Fora de escopo

- **Tempo de infusão do cloreto de cálcio 10% em cão:** sem texto decidido (pergunta 1); a tela não mostra tempo de infusão nesse caso.
- **Cardiotoxicidade por hipercalemia (cálcio):** **escopo novo, ainda sem story** e sem definição de onde cabe (resposta 5 do dono); fora da `HOMOL-001` e desta story.
- **Cloreto de cálcio 27,2 mg/mL e Plasma-Lyte 148 por marca:** ocultos até haver referência completa (AC6 e AC2 b); são ACs **bloqueados**, não excluídos.
- **Bomba separada de potássio** e soma do K⁺ entre linhas (`HOMOL-001.1`).
- **Onda D** da `HOMOL-001` (reativação, `VetOnlyGate`, sitemap, termo, runbook, canal de incidente e plantão: item 8 do material) e `HOMOL-001.3`.
- **Magnésio, Fluidoterapia, Dieta renal.** Cloreto de cálcio no gato; reposição subsequente e infusão contínua de cálcio.
- **Marca de conferência do aviso de 60 mEq/L, marca do *Compendium*, aprovação dos textos e assinatura dos 88 casos e do termo** (da `HOMOL-001`).
- **Dois formatos de exibição da `HOMOL-001`** (cálcio "5,00 mL" e total do bicarbonato com 1 casa): o QA pediu a confirmação do dono na assinatura do 04; a pergunta 6 só cobre os valores novos.
- Bryant: nenhuma regra nova do bicarbonato; o material só informa ISBN e página para o registro (AC14).
- Dados de paciente, persistência, exportação, integração com o Lab, banco, migrations, Edge Functions, deploy, telemetria.
- Qualquer número, texto clínico, fonte ou referência que o material e as respostas não tragam.

## CodeRabbit Integration

> **CodeRabbit Integration**: habilitado em `core-config.yaml`, **indisponível neste ambiente** (a CLI só roda em WSL). Revisão manual do @qa em QA Results, como na `HOMOL-001`, com foco em: origem de cada número e texto, nada exibido sem produto identificado, aritmética exata, `blocked` sem número, golden candidatos iguais ao motor, testes de ausência (inclusive 27,2 e tempo de infusão), contenção e privacidade, guardrails não enfraquecidos.

**Story Type Analysis**
- **Primary Type**: Clinical governance / motor clínico puro (conversões e faixas) + Frontend.
- **Secondary Type(s)**: Documentation (artefatos 01–09), Accessibility (novos seletores e pedido de conferência), Security/Privacy (nada persiste).
- **Complexity**: Média-alta (M/L); parte liberada, parte bloqueada por decisão ou referência do dono.

**Specialized Agents**
- Primário: @dev (pre-commit), @qa (suíte, mutações, gate).
- Consulta: @ux-design-expert (pedido de conferência, seletores), @analyst (registro de fontes), @po (validação, corte), @architect (aritmética exata, se a divisão exigir mudança de desenho em `decimal-exato.ts`), **dono** (decisões e assinatura). @devops só para push/PR, com confirmação do dono.

**Quality Gates (manuais)**
- [ ] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada AC liberado; golden regenerados pelo motor; diff vazio nas áreas protegidas.
- [ ] Pre-PR (@devops): `build`, `check:predeploy`, mutações do AC21, ausência de PII.
- [ ] Pre-Deployment: não se aplica (sem deploy; invariante 6).

**Self-Healing Configuration**: @dev light, máximo de 2 iterações, filtro CRITICAL; sem CLI disponível, o equivalente é o QA Loop do @qa (máx. 5).

**Focus Areas**: nenhuma regra inventada; produto identificado antes de qualquer mL, mg ou K⁺; aritmética decimal exata; `blocked` sem número; textos `proposta — PENDENTE` até aprovação; página contida.

## Tasks / Subtasks

> Ordem de execução do @dev depois da **validação do @po**. Tarefa bloqueada não começa.

- [ ] **H0. Triagem (@po + @dev).** Confirmar os ACs liberados e registrar no Change Log. Nada de código antes de H0. (AC15 a AC23)
- [ ] **H1. Registro de fontes (AC14).** 02 e 06 com as linhas novas e a forma "DECLARADA pelo dono"; nada de `CONFERIDA`; referência incompleta fora. (@analyst + @dev)
- [ ] **H2. Versão e aritmética (AC15).** Nova `engineVersion`; divisão e arredondamento exatos em `decimal-exato.ts`, com testes diretos e piso mantido.
- [ ] **H3. Solução-base (AC1, AC2).** Rótulo, constante da lista (cinco soluções), seletor sem escolha, "escolher = digitar". *Liberada.*
- [ ] **H4. BE com uma casa (AC9 a).** Regra de leitura, recusa da segunda casa, golden FX04 a FX06, reclassificação de golden se houver. *Liberada (recusa: confirmar pergunta 8).*
- [ ] **H5. Fosfato (AC3, AC4).** Catálogo de produto, mL, K⁺, sinalização de incompleto. *Bloqueada por 4, 5, 6.*
- [ ] **H6a. Tempo de infusão do gluconato (AC23).** Texto literal para cão e gato, só com gluconato e `ok`. *Liberada.*
- [ ] **H6. Cálcio elementar do gluconato (AC5).** *Bloqueada por 6.* O cloreto (AC6) fica **oculto** até a pergunta 2.
- [ ] **H7. Bicarbonato em mL (AC7).** Seletor de concentração; conversão de 25% e 50%; rótulo. *Bloqueada por 6, 7.*
- [ ] **H8. Faixas (AC8, AC9 b, AC10 a AC12).** Mecanismo comum, comparação exata, textos de conferência, ">16,1". *Bloqueada por 3 e 8.*
- [ ] **H9. Redação do `TXT-P-02` (AC13).** *Bloqueada por 9.*
- [ ] **H10. Interface e guardrails (AC17, AC18).** Campos, seletores, região viva, aviso de responsabilidade, axe; testes de ausência por condição; teste dos documentos.
- [ ] **H11. Golden e artefatos (AC16, AC19).** Golden candidatos no 04 e na fixture (`assinado: false`); regenerar pelo motor; atualizar 01 a 09 e o `PARA-O-DONO.md`.
- [ ] **H12. Gates e mutações (AC20, AC21).** `lint`, `typecheck`, `test`, `build`, mutações, `STATUS.md`, `README.md`, `graphify update .`.
- [ ] **H13. @qa `*qa-gate`.** Revisão manual e veredito.
- [ ] **H14. [Dono] (AC22).** Respostas, aprovação de textos, assinatura da versão nova.

## Dev Notes

- **Mapa do que mexe** (verificado em 2026-12-03): motor `web/src/lib/reposicao-eletrolitica-calculator.ts` (`K_AVISO_CONCENTRACAO_MEQ_L` `:83`, `CALCIO_FAIXAS_INICIAIS_ML_KG` `:282`, `calcularFosforoIV` `:431`); parser `web/src/lib/forms/eletrolitos-form.ts` (`readBaseExcessField` `:103`, `exibirVolumeCalcio` `:286`, `exibirBicarbonato` `:267`, `exibirFosforo` `:276`); apresentação `web/src/lib/clinical/eletrolitos-apresentacao.ts` (`TXT-UI-11` `:61`); versões `web/src/lib/clinical/eletrolitos-versions.ts:16`; aritmética `web/src/lib/clinical/decimal-exato.ts`; componente `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`. [Source: `docs/stories/HOMOL-001…md`, Dev Agent Record e File List]
- **Reaproveite, não recrie:** `decimal-exato.ts` (estender), `ui/Field.tsx`, `FormErrorSummary` e `useFormErrorFeedback`, `eletrolitos-apresentacao.ts` para todo texto, a fixture `eletrolitos.golden.ts` e o teste dos documentos.
- **Onde pôr o catálogo de soluções e de produtos:** sugestão (decisão do @dev/@architect) um arquivo puro `web/src/lib/clinical/eletrolitos-produtos.ts`, que **entra no pacote de hashes do AC25 da mãe** e no piso 95/90/100; não importar nada de `web/src/app/`.
- **Arredondamento só na apresentação (plano §4):** o motor devolve brutos; a apresentação aplica o que o dono aprovar na pergunta 6. Hoje: potássio mL 2 casas; bicarbonato 1 casa; fósforo 2 casas; volume do cálcio 2 casas **truncadas** (resposta 3 da rodada final). Nenhuma casa nova é escolhida aqui.
- **Armadilha de unidade (material §2):** "2 mEq/mL" é K⁺, não fosfato. Duas constantes separadas, nomeadas com a unidade, e mutação para provar.
- **Armadilha de sinal (material §7, Bryant):** BE −10 corresponde a déficit 10; BE positivo **não** vira déficit pelo valor absoluto. Já implementado (`ELE_HC_BE_NAO_NEGATIVO`); o AC9 não pode regredir isso.
- **BE com uma casa e leitura sem perda:** reaproveitar a regra de PARSE-ELE-01 (entrada com perda é recusada) em vez de arredondar; conferir os 88 golden (B01 a B10 e I07) quanto a casas do BE.
- **Graphify** não enxerga o harness por caminho em string: usar grep pelo nome-base além de `graphify affected "calcularFosforoIV()"` e `graphify affected "calcularCalcio()"`.

## Testing

- **Unidade (`node:test`):** `homologacao-eletrolitos.test.ts` (golden novos com igualdade exata dos brutos e do texto exibido; os 88 antigos inalterados; propriedades do AC15 e); `eletrolitos-form.test.ts` (faixas inclusivas, ">16,1", BE com uma casa e recusa da segunda, K⁺ do fluido-base 0/5/5,1/−0,1); `eletrolitos-decimal-exato.test.ts` (divisão e arredondamento exatos, inclusive 0,504 ÷ 1,1); `eletrolitos-apresentacao.test.ts` (cada texto novo); `reposicao-eletrolitica-interface.test.ts` (HTML de todos os estados novos: aviso de responsabilidade, seletores sem escolha, ausência por condição); `homologacao-eletrolitos-docs.test.ts` (constantes só com linha de fonte no 06).
- **Mutações (@qa, mínimo do AC21)**, registradas uma a uma e revertidas.
- **E2E:** `reposicao-eletrolitica-axe-html.spec.ts` com os estados novos nos dois temas (0 violações); `reposicao-eletrolitica-autenticado.spec.ts` (grupo `authenticated-local`, **dormente** neste ambiente) com os casos novos; E2E `public` inalterado (página contida).
- **Limites declarados:** estados com resultado só se provam por máquina no HTML do servidor e nos testes puros; a conferência **clínica** das fontes e a assinatura são do dono; nada sobe a produção.

## Riscos

- **Produto errado associado ao fator.** Maior risco clínico (1,1 mmol/mL × 2 mEq/mL; 9,3 × 27,2; Plasma-Lyte dos EUA). Mitigação: constante por produto, produto sem opção inicial, nenhum número sem produto identificado, 27,2 e Plasma-Lyte ocultos, mutações do AC21 e golden CE/PM.
- **"Pedir conferência" ser lido como validação.** Uma faixa de aparelho aplicada a laboratório desconhecido pode dar falsa segurança dentro da faixa. Mitigação: o texto diz que a faixa vale para pedir conferência e não é critério clínico (AC8); mecanismo decidido pelo dono (pergunta 3).
- **Divisão por 1,1 em ponto flutuante.** Veredito ou exibição errados na última casa. Mitigação: aritmética exata (AC15 c) e PM03.
- **Referências incompletas.** O que depende só delas fica oculto (AC6, AC2 b); o registro não completa dado bibliográfico (AC14).
- **Regressão por BE de uma casa.** Algum golden ou teste pode usar BE com mais de uma casa. Mitigação: conferência explícita e reclassificação pelo @po (AC9 a, AC15 d).
- **Texto de tempo de infusão fora de lugar.** Pode aparecer para cloreto ou em bloqueio, onde não há decisão. Mitigação: AC23, golden TX01 a TX04 e teste de ausência (AC18 c).
- **Prova de interface limitada** (grupos autenticados dormentes). Mitigação: igual à `HOMOL-001`.

## Complexidade

**M/L**, por 23 ACs em 8 grupos, mas com poucas linhas de regra nova; o esforço está em documentos, golden e testes. A fatia liberada sem nova resposta do dono é: lista de cinco soluções com digitação livre (AC1, AC2), regra de uma casa do BE (AC9 a), tempo de infusão do gluconato (AC23), registro de fontes (AC14), guardrails (AC18), contenção e gates (AC20, AC21).

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-03 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas** (para o @po)

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo, valor, origem no AC37 e relação com `HOMOL-001`, `.1` e `.3` explícitos; respostas do dono incorporadas |
| 2. Guia técnico | PASS | Arquivos e linhas verificados; arquivo novo sugerido marcado como sugestão |
| 3. Referências | PASS | Material por item e seção; respostas do dono por número; achados do QA por ID |
| 4. Autocontenção | PASS com ressalva | O corpo traz regras e valores do material; as perguntas 2 e 3 pedem o material completo para decidir |
| 5. Testes | PASS | Golden candidatos por AC, mutações, propriedades e limites declarados |
| 6. CodeRabbit | PASS (indisponível) | Seção presente com o aviso; revisão manual do @qa |
| Artigo IV | PASS | Cada AC aponta a origem; nada inventado; casos "S" e interpretações marcados; referência incompleta fora; tempo de infusão e hipercalemia fora |

**Ressalvas para o @po:** (0) o estado do texto do AC23 no inventário (`aprovado (texto do dono)`) é proposta do @sm; (1) AC3, AC4, AC5 e AC7 dependem da pergunta 6 (casas e base de cálculo), e AC3, AC4 e AC7 também das perguntas 4, 5 e 7; (2) AC6 e a linha do Plasma-Lyte ficam ocultos até a pergunta 2; (3) a recusa da segunda casa do BE é **interpretação a confirmar** (pergunta 8); (4) a "soma" do K⁺ do fosfato pode ser da `HOMOL-001.1`; (5) versão `eletrolitos-1.2.0` e `ruleId`s são propostas do @sm; (6) o item 9 do material (aprovação e assinatura) continua pendente.

## File List

_(prevista; o @dev atualiza ao implementar.)_

- **Criado agora (@sm):** `docs/stories/HOMOL-001.2.complementos-reposicao-eletrolitica.md`.
- **A modificar (código, conforme os ACs liberados):** `web/src/lib/reposicao-eletrolitica-calculator.ts`, `web/src/lib/clinical/decimal-exato.ts`, `web/src/lib/clinical/eletrolitos-versions.ts`, `web/src/lib/clinical/eletrolitos-apresentacao.ts`, `web/src/lib/forms/eletrolitos-form.ts`, `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`; `web/tests/coverage-floor.json` (só entrada nova, com `historico`, sem rebaixar valor).
- **A criar (sugestão):** `web/src/lib/clinical/eletrolitos-produtos.ts` (catálogo de soluções e produtos) e seu teste.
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
| 2026-12-03 | 0.1 | Story criada em Draft (`*draft`, modo autônomo) a partir do material do dono, do AC37 e dos achados UX-ELE-03 e INFO-ELE-02 do QA da `HOMOL-001`. Contexto de hipercalemia só como pergunta. Nenhum código alterado. | @sm |
| 2026-12-03 | 0.2 | Respostas do dono aos pontos em aberto incorporadas: itens 1 a 7 do material adotados; doses do BSAVA p. 60 confirmadas; lista de soluções com K⁺ (digitação fora da lista como interpretação a confirmar); BE com no máximo uma casa decimal e menor negativo −0,1 (UX-ELE-03 resolvido; faixa −30 a +30 pede conferência); hipercalemia fora (escopo novo sem story); tempo de infusão do cálcio (inclusive o de gato) removido e registrado como pendência do dono, sem AC; fator 27,2 do cloreto e Plasma-Lyte 148 ocultos e bloqueados por referência completa. 22 ACs, 33 golden candidatos, 9 perguntas abertas. | @sm |
| 2026-12-03 | 0.3 | Duas decisões do dono incorporadas: (a) item 3 confirmado, lista de soluções **e** digitação livre para fluido fora da lista (deixa de ser interpretação); (b) tempo de infusão do gluconato de cálcio 10% IV (10–20 minutos, BSAVA 10ª ed., parte A, p. 60) vale para **cão e gato**: vira **AC23**, com golden TX01 a TX04; cloreto em cão sem texto, pergunta 1. 23 ACs, 37 golden candidatos, 10 perguntas abertas. | @sm |

## Respondido pelo dono em 2026-12-03 e pendências sem AC

**Respostas aos pontos em aberto** (texto literal e leitura em `material-do-dono-2026-12-03-complementos-e-fontes.md`, seções "Respostas do dono aos pontos em aberto", "Confirmação posterior do dono" e "Tempo de infusão do cálcio — decisão do dono"):

| Ponto do material | Resposta do dono | Efeito nesta story |
|---|---|---|
| 1 Adoção dos itens 1 a 7 | "sim" | Itens 1 a 7 são decisões do dono; textos seguem `proposta — PENDENTE` até a aprovação (item 9) |
| (BSAVA p. 60) | "sim" | Doses confirmadas como no motor; sem AC novo (registro no AC14) |
| 2 K⁺ do fluido-base | "quero que vc liste o tipo de solução e a concentração de potássio de cada uma delas pra agilizar o cálculo"; depois: "Item 3 perfeito mantenha a possibilidade de digitar se um fluido não estiver listado" | AC2: lista **e** digitação livre (decisão) |
| 3 Faixas e BE próximo de zero | "o BE vem com uma casa decimal apenas podendo ser positivo negativo ou 0" | AC9 (a): menor negativo −0,1; UX-ELE-03 resolvido; fora de −30 a +30 pede conferência (AC9 b, mecanismo: pergunta 3) |
| 4 Hipercalemia | "tem que criar um escopo novo não sei se cabe aqui na calculadora de reposição" | **Fora** desta story e da `HOMOL-001` (Fora de escopo) |
| 5 Tempo de infusão em cão | "vou procurar a fonte e definir o tempo de infusão proposto com segurança para cães e gatos"; depois: "Sim mantém o mesmo tempo e fonte para ambos os casos" | **AC23**: texto do gluconato 10% para cão e gato; cloreto em cão sem texto (pergunta 1) |
| 6 Referências completas | "ok não coloque se não tiver claro, não suponha e nem invente" | O que depende só de referência incompleta fica oculto: AC6 (27,2) e Plasma-Lyte (AC2 b) |

**Pendências do dono sem AC nesta story:** (1) tempo de infusão do cloreto de cálcio 10% em cão (pergunta 1); (2) item 8 do material (canal de incidente e plantão) e item 9 (aprovação dos textos e assinatura dos casos e do termo), ambos da `HOMOL-001`; (3) definição de onde cabe o contexto de hipercalemia (escopo novo).

## Perguntas abertas ao dono

Lista única, **renumerada** depois das respostas de 2026-12-03 (as respondidas estão na tabela acima e saíram da lista). Cada pergunta diz o que vale **enquanto não houver resposta** e quais ACs destrava. Nenhuma foi respondida pelo @sm.

1. **Tempo de infusão do cloreto de cálcio 10% em cão.** O texto decidido vale para o gluconato. Para o cloreto em cão o material não traz redação: o senhor quer definir texto e fonte, ou a tela continua sem tempo de infusão para o cloreto? (Até lá: sem tempo de infusão para o cloreto.) *Destrava:* um AC novo para o cloreto em cão, se houver texto e fonte.
2. **Referências completas do que está oculto.** (a) **Cloreto de cálcio 10%, 27,2 mg/mL:** a referência veterinária da tabela de preparações parenterais (obra, edição, ano, página) e a revisão sobre hipoparatireoidismo em cães e gatos (título, autores, ano). (b) **Plasma-Lyte 148:** a apresentação brasileira (fabricante e rótulo ou bula, com versão), para cadastrá-lo por marca com K⁺ 5,0 mEq/L. (Até lá: fator 27,2, mg do cloreto e Plasma-Lyte ficam ocultos; nenhum dado bibliográfico é completado por agente.) *Destrava:* AC6, AC2 (b), CE02, CE04, F06.
3. **O que "pedir conferência" faz.** Quando o valor sai da faixa (BE −30 a +30; cálcio ionizado 0,25 a 2,50 mmol/L; fósforo 0,2 a 16,1 mg/dL; K⁺ do fluido-base 0 a 5 mEq/L), a tela deve: (a) mostrar um aviso junto do resultado e **calcular mesmo assim**; (b) exigir que o veterinário **confirme** (marcar) antes de calcular; ou (c) **bloquear** até corrigir? A mensagem cita o aparelho de referência (por exemplo "faixa do i-STAT CG8+") ou só diz "confira o método e a unidade"? (Até lá: nenhum pedido de conferência.) *Destrava:* AC8, AC9 (b), AC10, AC11, AC12 e AC17 (c).
4. **Fosfato em mL: o que converter e que produtos oferecer.** (a) O mL vale para o **total em mmol**, para a **taxa em mmol/h** (vira mL/h, isto é, uma velocidade de infusão), ou para os dois? (b) O produto é **opcional** (sem escolha = só mmol, como o material diz) ou obrigatório? (c) Além do fosfato de potássio VMG, a lista oferece outro produto (por exemplo fosfato de sódio) ou uma opção "outro/desconhecido"? Para qualquer outro, preciso do mmol/mL e do mEq/mL de K⁺ com referência completa. (Até lá: só mmol.) *Destrava:* AC3, AC4.
5. **K⁺ do fosfato e "total incompleto".** O K⁺ fornecido pelo fosfato (4,0 mEq no caso de referência) deve: (a) só aparecer no resultado do fósforo; (b) entrar no teto de 0,5 mEq/kg/h do potássio (a resposta 9 da rodada final disse que não entra "nesta versão"); ou (c) ser tratado na `HOMOL-001.1`, junto da soma entre linhas? E "total de K⁺ incompleto" aparece só no cartão do fósforo ou também no módulo de potássio (com uma pergunta "há fosfato de potássio em uso?")? (Até lá: K⁺ do fosfato fora do teto; aviso de infusões não somadas mantido.) *Destrava:* AC4.
6. **Casas decimais e base de cálculo dos valores novos.** Para **mL de fosfato**, **mg de cálcio elementar** (gluconato) e **mL de NaHCO₃ 8,4%**: quantas casas, e arredonda ou trunca (o volume do cálcio já é truncado em 2 casas por decisão sua)? O mg de cálcio elementar parte do **volume exato** (dose × peso) ou do **volume exibido** (truncado)? Exemplo: gluconato, volume exato 2,3 mL → 21,39 mg; se o volume exibido fosse 2,30 mL o resultado é o mesmo, mas para 0,256 mL (exibido 0,25 mL) com fator 9,3: 2,3808 mg × 0,25 → 2,325 mg; o mesmo vale para o cloreto quando liberado. (Até lá: nenhum valor novo exibido.) *Destrava:* AC3, AC4, AC5, AC7.
7. **Bicarbonato em mL: seletor e total.** (a) O mL aparece só depois de o veterinário **selecionar a concentração** (seletor cuja única opção documentada é 8,4%, como o material sugere com "até selecionar a concentração") ou **sempre**, rotulado 8,4%? (b) O **total da fórmula (100%)** também é convertido em mL, ou só os extremos de 25% e 50% (resposta 7 da rodada final)? (Até lá: só mEq.) *Destrava:* AC7.
8. **BE e fósforo: dois comportamentos de entrada.** (a) **BE com mais de uma casa** (por exemplo −0,05): a tela **recusa** com erro no campo (o que esta story assume, em linha com a leitura sem perda) ou **arredonda** para uma casa? (b) **Fósforo ">16,1"** (e "<0,2"): o material manda preservar o sinal e não usar 16,1 como valor exato, mas não diz o que a tela faz: **bloquear** com pedido de valor quantitativo, tratar como **maior ou igual a 3,0** (sem cálculo, mensagem do dono) ou outro comportamento? (Até lá: (a) recusa; (b) o campo só aceita número.) *Destrava:* AC9 (a, confirmação) e AC11.
9. **Redação do `TXT-P-02` (INFO-ELE-02).** O texto atual diz "de 1,5 a 3,0 mg/dL", mas 3,0 exato recebe a mensagem "Sem cálculo de reposição intravenosa para este valor." O senhor aprova trocar para "de 1,5 a menos de 3,0 mg/dL" ou prefere outra redação? (Até lá: texto atual, divergência registrada.) *Destrava:* AC13.

10. **Aviso de ECG repetido.** O texto de infusão do gluconato diz "Monitorar o ECG, se possível" e o aviso já decidido na revisão da `HOMOL-001` diz "Monitorização eletrocardiográfica na administração IV". Os dois aparecem juntos, ou um substitui o outro? (Até lá: os dois aparecem, cada um como está.) *Destrava:* ajuste de redação do AC23, se houver.

**Rastreio com a lista da `HOMOL-001`:** a pergunta 1 daquela lista (fluidos) está atendida pelo AC2 (e pela pergunta 2 daqui, para o Plasma-Lyte); a 2 (fosfato) corresponde às 4, 5 e 6; a 3 (cálcio elementar) às 2 e 6; a 4 (bicarbonato em mL) às 6 e 7; a 5 (limites) às 3 e 8, com BE respondido; a 6 (textos antigos) está atendida pelo AC23 para o gluconato e pela pergunta 1 para o cloreto em cão; a 7 (fontes) às 2 e ao AC14. As perguntas 8 (canal de incidente e plantão) e 9 (aprovações e assinaturas) continuam sendo da `HOMOL-001`.
