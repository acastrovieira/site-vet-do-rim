# Story HOMOL-001.2: Complementos da calculadora de Reposição Eletrolítica (fluido-base, fosfato em mL e no teto do potássio, diluição, cálcio elementar, NaHCO₃ em mL e faixas de digitação)

> **ID.** `HOMOL-001.2` é o ID reservado pela `HOMOL-001` (AC37 e "Fora de escopo") para os complementos cortados da Onda D. O nome do arquivo segue o padrão `ITER-002.1.reenvio-laudo-e-refund.md`. A bomba separada de potássio é a `HOMOL-001.1`; a Onda D, se a story-mãe fechar sem ela, é a `HOMOL-001.3`. Nada desta story pertence a essas duas (ver "Dependências" para a fronteira com a `HOMOL-001.1` no K⁺ do fosfato).

## Status

**Ready for Review (rodada R1–R7 do @dev em 2026-12-04, `eletrolitos-1.2.2`)**. Transições desta rodada: Ready → InProgress → **Ready for Review** (@dev, v0.10.1 e v0.11.0). **Próximo passo:** `@qa *qa-gate` na `eletrolitos-1.2.2` (iteração 3), cobrindo também TEST-ELE-08, QA-ELE-09 e DOC-ELE-09. Antes, o @po levou a story de Ready for Review a Ready (v0.10.0), porque o dono revogou a faixa de conferência do K⁺ do fluido-base (AC12 alterado; ver "Revogação 3"). Isso muda uma regra do leitor, um texto de tela e dois golden candidatos, e exige versão nova do pacote (`eletrolitos-1.2.2`, decisão de desenho 15). Mesmo precedente da story-mãe, que voltou a Ready quando a rodada mudou ACs. **Próximo passo:** `@dev *develop HOMOL-001.2`, tarefas R1 a R7 da seção "Tasks / Subtasks". O @dev move a story para InProgress e depois para Ready for Review. Em seguida vem o `@qa *qa-gate` na `eletrolitos-1.2.2`, que é a re-revisão da iteração 3. Esse gate cobre também as correções da iteração 2 (TEST-ELE-08, QA-ELE-09 e DOC-ELE-09), aplicadas mas ainda não revistas pelo @qa.

- **Histórico do Status.** Rascunho do @sm em 2026-12-03 (v0.1 a v0.3), revisão do @po (v0.4.0) e validação GO 9/10 (v0.5.0, Ready). Depois, `*develop` (Ready → InProgress → Ready for Review, v0.7.0). `*qa-gate` iteração 1: CONCERNS, seguido de `*apply-qa-fixes` (v0.8.0). `*qa-gate` iteração 2: CONCERNS, seguido de `*apply-qa-fixes` iteração 2 (v0.9.0). Depois, a retomada do @po (v0.10.0, Ready) e a rodada R1–R7 do @dev (v0.10.1 InProgress; v0.11.0 Ready for Review).
- **AC26 alinhado à decisão final do dono (DOC-ELE-07, fechado pelo @po nesta rodada).** O bicarbonato tem dois campos ligados por dose (25% e 50%). O volume final é a soma da dose com o diluente; diluente 0 significa sem diluição; o total (100%) não tem diluição. O AC26 foi reescrito, e a Matriz, o Fora de escopo, a tabela de golden e a lista de perguntas foram alinhados.
- **Decisões do dono de 2026-12-04 registradas (seção "Decisões do dono de 2026-12-04").** Nenhuma muda regra do motor:
  - aviso de 60 mEq/L aprovado como decisão clínica dele;
  - Bryant aceito por capítulo e seção;
  - e-mail de suporte informado.
- **Aprovação e assinatura declaradas pelo dono sobre a `eletrolitos-1.2.1`** (AC22). O registro literal e o que ainda falta estão no AC22. A declaração não fecha o AC22 nem a Onda D.

- **O dono respondeu às 10 perguntas da v0.3** (`material-do-dono-2026-12-03-complementos-e-fontes.md`, seções "Respostas do dono às perguntas abertas da HOMOL-001.2", "Respostas do dono às perguntas 6 a 10", "Diluição — decisão do dono", "K⁺ do fosfato no teto do potássio — decisão do dono" e, em 2026-12-04, "ECG no cálcio e bicarbonato em mL — decisões do dono"). O efeito de cada resposta está na tabela "Respondido pelo dono" no fim. A "leitura do agente" daquelas seções é interpretação; onde esta story a adota, diz se a adotou como **decisão de desenho do @po** (sem regra clínica) ou se a mantém **[interpretação, a confirmar]**.
- **Três revogações registradas** (seção "Revogações"):
  1. "K⁺ do fosfato de potássio entra na soma" (resposta 5, forma a) revoga a decisão da mãe de apenas avisar que o K⁺ do fosfato não é somado (AC24).
  2. "Deixa o só o texto do bsava" revoga o aviso `TXT-CA-07` da mãe ("Monitorização eletrocardiográfica na administração IV."), que sai do cartão do cálcio (AC23).
  3. "Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela" (2026-12-04) revoga a faixa de conferência do K⁺ do fluido-base: a linha K⁺ do material §5 e o AC12 nessa parte. Isso fecha o CLIN-ELE-05.
- **ACs liberados** (o @dev pode implementar já): AC1, AC2 (a, c, d, e), AC3, AC4, AC5, AC7, AC8, AC9, AC10, AC11, AC12, AC13, AC14, AC15, AC16, AC17, AC18, AC19, AC20, AC21, AC23, AC24 e AC25; desde 2026-12-04 também o **AC26** (diluição do bicarbonato, decisão final do dono). **Alterado nesta rodada:** AC12 (sem faixa de conferência do K⁺ do fluido-base; revogação 3), com reflexo no AC2 (e), AC8, AC14 e AC15 (b).
- **ACs ou partes bloqueadas:** AC2 (b) e AC6 (referência completa: pergunta 1); AC22 é verificação do dono (item 9 do material; declaração parcial de 2026-12-04, ver AC22). O AC26 **não está mais bloqueado** (decisão final do dono de 2026-12-04, implementada na 1.2.0/1.2.1). Um AC bloqueado não é iniciado; vale o **padrão até a resposta** da Matriz de bloqueio.
- Perguntas ao dono: lista única no **fim**, coerente com o `PARA-O-DONO.md` §4.
- **Nada em produção; página contida** (`ELETROLITOS_ESTADO = 'blocked'`, `ClinicalReviewNotice`, `noindex`).

**Executor:** @dev (motor, parser, apresentação, interface, testes e redação técnica dos artefatos), @ux-design-expert consultado para a redação proposta dos textos de interface novos (confirmação "conferi o valor e a unidade", pergunta do fosfato na aba de potássio, campo de volume final), @analyst para o registro de fontes (artefato 2), @architect consultado se a divisão exata exigir mudança de desenho em `decimal-exato.ts`, @qa para a suíte, as mutações e o `*qa-gate`. O dono (Clínico e Administrador responsável) decide e assina; **nenhum agente escolhe regra clínica**. `git push` e PR só pelo @devops, com confirmação do dono.
**Quality gate:** @qa (`*qa-gate`), diferente do executor. CodeRabbit indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results, como na `HOMOL-001`.
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build`, `npm run check:predeploy`; `npm run check:migrations` só confirma que nada mudou. **Sem migration.**
**Fonte:** `docs/clinical/eletrolitos/material-do-dono-2026-12-03-complementos-e-fontes.md` (itens 1 a 7 do texto recebido e **todas** as seções de respostas e decisões do dono); `docs/clinical/eletrolitos/respostas-do-dono-2026-12-03-rodada-final.md` (respostas 3, 5, 7, 8, 9, 10, 11, 12 e 16); `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md` (revisão clínica item 1; AC36; AC37; QA Results da iteração 2: UX-ELE-03 e INFO-ELE-02); `docs/clinical/eletrolitos/HOMOL-001.1-requisitos-do-dono-bomba-separada.md` (§5, só para a fronteira com a `HOMOL-001.1`); `.claude/CLAUDE.md` (invariantes 5, 6 e 7).

## Story

**Como** médico veterinário responsável (Clínico e Administrador) pela calculadora de Reposição Eletrolítica,
**quero** que os complementos cortados da primeira homologação (lista de soluções-base com K⁺, fosfato em mL e mL/h com diluição informada pelo usuário, K⁺ do fosfato somado ao teto do potássio, cálcio elementar do gluconato, volume de NaHCO₃ 8,4% em mL, faixas de digitação com confirmação, o texto do fósforo corrigido e o tempo de infusão do cálcio) entrem **somente com o dado, a fonte e o produto que eu confirmei**, cada um provado por casos de referência que eu assino,
**para que** a tela deixe de depender de conversões feitas de cabeça e o teto de 0,5 mEq/kg/h passe a contar o potássio do fosfato, sem que nenhum número ou texto clínico apareça fora do que eu aprovei e sem reativar a página antes da homologação por módulo.

## Contexto

### Origem do corte

- A `HOMOL-001` cortou, no **AC37 (a)**, seis complementos que dependem de dado do dono: **lista de fluidos-base com K⁺** (resposta 5), **mL de NaHCO₃ 8,4%** (resposta 7), **mg de cálcio elementar** (resposta 8), **mL de fosfato** (resposta 9), **textos antigos conferidos** (resposta 12) e **tetos de digitação dos campos novos** (resposta 16). Na `eletrolitos-1.1.0` vale o padrão conservador do dono. O **AC37 (b)** diz que cada complemento entra aqui, "quando o dono entregar o dado com fonte", com **nova `engineVersion`, golden novos e assinatura**.
- Em 2026-12-03 o dono entregou o material (itens 1 a 9), adotou os itens 1 a 7 ("1 sim") e, depois do rascunho desta story, respondeu às perguntas 1 a 10 dela e decidiu a diluição e a forma de somar o K⁺ do fosfato. O material **declara** que a aprovação dos textos e a assinatura dos casos e do termo estão pendentes e que **a conferência documental não autoriza a reativação** (item 9).
- O QA gate parcial da iteração 2 da mãe deixou dois achados que esta story fecha: **UX-ELE-03 (low)** (BE −0,0000001 mostra "de 0 a 0 mEq"; BE −10³⁰ mostra dígitos espúrios), resolvido pela regra de uma casa do BE (AC9); **INFO-ELE-02** (o `TXT-P-02` diz "1,5 a 3,0", mas 3,0 exato vai para o `TXT-P-03`), resolvido pela resposta 9 (AC13).

### Estado de partida (fatos conferidos por leitura, branch `claude/epic-babbage-iwn0h6`, HEAD `f49070d`)

- `ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.1.0'` e `ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'` (`web/src/lib/clinical/eletrolitos-versions.ts:16-17`). Estado `blocked`; página contida.
- Motor `web/src/lib/reposicao-eletrolitica-calculator.ts`: **sem** constante de conversão de fosfato, de cálcio elementar ou de NaHCO₃ em mL. `EntradaPotassio` (`:101`) recebe `k`, `w`, `fluidRate` (mL/h), `bagSize`, `kclConc` e `kFluidoBaseMeqL`; o veredito do teto é `excedeTetoExato` (`:138`), em decimal exato: `(kclMeqL + kBase) × vazão > 0,5 × peso × 1000`. Toda dose `ok` de potássio leva os avisos `ELE_K_AVISO_DIURESE_FUNCAO_RENAL` e `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` (`:97`, `ELE-K-06`, texto `TXT-K-09` "Fosfato de potássio e outras infusões simultâneas não estão somados ao K total.", `eletrolitos-apresentacao.ts:33`). `calcularFosforoIV` (`:431`) devolve `taxaMmolKgH` (0,02), `taxaMmolH`, `duracaoH` (6) e `totalMmol`. `CA_AVISOS.ecg` = `ELE_CA_AVISO_ECG` (`:295`, `TXT-CA-07` "Monitorização eletrocardiográfica na administração IV.", `eletrolitos-apresentacao.ts:42`). `ELE_P_SEM_CALCULO_IV` (`:37`, `TXT-P-02`) diz "Fósforo sérico de 1,5 a 3,0 mg/dL: …".
- Parser `web/src/lib/forms/eletrolitos-form.ts`: `readBaseExcessField` (`:103`), `exibirBicarbonato` (`:267`), `exibirFosforo` (`:276`), `exibirVolumeCalcio` (`:286`, truncamento em 2 casas, resposta 3 da rodada final). Rótulo `TXT-UI-11` "K⁺ do fluido-base (mEq/L)" (`eletrolitos-apresentacao.ts:61`).
- `web/src/lib/clinical/decimal-exato.ts` (BigInt) tem `somar`, `multiplicar`, `maiorQue`, `menorQue`, `textoTruncado`, mas **não tem divisão**.
- **88 golden** da mãe (`docs/clinical/eletrolitos/04-golden-cases.md`; fixture `web/tests/unit/support/homologacao/eletrolitos.golden.ts`), todos `assinado: false`: potássio 34 (24 `ok`), bicarbonato 10 (6 `ok`), cálcio 29 (18 `ok`: 9 gluconato, 9 cloreto em cão), fósforo 8 (3 `ok`; P02 e P03 com `ELE_P_SEM_CALCULO_IV`), entradas 7. Nenhum golden de BE tem mais de uma casa decimal (B01 a B10 e I07 conferidos pelo @po).
- `ELETROLITOS_MODULOS_LIBERADOS` (AC37 c) existe só na story-mãe; esta story não o cria nem o altera.
- `ruleId`s existentes: `ELE-K-01` a `08`, `ELE-HC-01` a `05`, `ELE-CA-01` a `06`, `ELE-P-01` a `05`, `ELE-GER-01` a `04`.

### Natureza do material (como esta story o usa)

Itens 1 a 7 do material e as respostas posteriores são **decisões do dono**. Esta story: (1) **transcreve** o que o dono disse em cada AC, com a origem; (2) onde o dono não decidiu ou a referência é incompleta, **não decide**: mantém pergunta ou oculta, e bloqueia o AC; (3) onde as respostas deixaram um ponto **de desenho** aberto (unidade de um campo, casas decimais, validação de entrada fisicamente impossível), o @po decide e registra como `[DECISÃO DE DESENHO @po]`, sem criar regra clínica, e o dono pode trocar na aprovação dos textos e na assinatura dos golden (AC22); (4) todo texto de tela novo é **`proposta — PENDENTE`** até o dono aprová-lo (item 9), exceto os textos que o dono escreveu ou aprovou literalmente (AC13 e AC23).

### Revogações de decisões da `HOMOL-001` e do material (registradas pelo @po, 2026-12-04)

#### Revogação 1: K⁺ do fosfato fora do teto

- **Decisão revogada:** "aviso fixo de que fosfato de potássio e outras infusões simultâneas não estão somados" (mãe, revisão clínica item 1, `ELE-K-06`), na parte do **fosfato de potássio**; e "O K⁺ do fosfato não entra no teto nesta versão (aviso fixo já existente)" (mãe, resposta 9 da rodada final); e, na lista "Fora de escopo" da mãe, "soma automática de fosfato de potássio […] (só aviso)", na parte do fosfato.
- **Decisão que revoga:** resposta 5 do dono às perguntas da HOMOL-001.2 ("entra na soma") e a forma escolhida "a aba de potássio pergunta se o paciente recebe fosfato de potássio, pede a taxa e soma sozinha (sugestão)".
- **O que continua:** o K⁺ de **outras** infusões simultâneas continua fora da soma, com aviso (leitura do agente adotada: é o que sobra da decisão antiga, sem regra nova). O aviso de concentração > 60 mEq/L continua comparando só o K⁺ **na bolsa** (KCl + fluido-base, resposta 10 da rodada final); o fosfato corre em outra linha e não entra nessa concentração.
- **Efeito nos textos da mãe e nos artefatos:** `TXT-K-09` passa a "Outras infusões simultâneas não estão somadas ao K total." (redação derivada só pela retirada da parte revogada; `proposta — PENDENTE`); as linhas do `ELE-K-06` no 01 (`:41`, `:134`), no 03 (`:82`) e no 06 (`:19`), o cabeçalho do 04 e a explicação do potássio no `PARA-O-DONO.md` são atualizados pelo @dev (AC19). O texto da story-mãe **não é editado** por esta story (é registro histórico); o @po da mãe acrescenta uma remissão a esta seção quando a mãe for revisitada.
- **Efeito nos 88 golden da mãe:** ver AC15 (d). Nenhum valor esperado muda; o código `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` é **mantido** (muda só o texto que ele exibe), e os 34 golden de potássio passam a informar a nova resposta obrigatória "não" (AC24).

#### Revogação 2: aviso `TXT-CA-07` do cálcio

- **Texto revogado:** o aviso fixo "Monitorização eletrocardiográfica na administração IV." (`TXT-CA-07`, código `ELE_CA_AVISO_ECG`, parte do `ELE-CA-05`), decidido na revisão clínica da mãe (item 3: "**Aviso de monitorização eletrocardiográfica** na administração IV") e hoje presente em todo resultado `ok` do cálcio (`reposicao-eletrolitica-calculator.ts:382`).
- **Decisão que revoga:** "1 Deixa o só o texto do bsava" (material, seção "ECG no cálcio e bicarbonato em mL — decisões do dono", 2026-12-04). Leitura do agente adotada: no cartão do cálcio fica só o texto de tempo de infusão do BSAVA (AC23), que já contém "Monitorar o ECG, se possível".
- **Sem lacuna:** todo resultado `ok` do cálcio é gluconato 10% (cão ou gato) ou cloreto 10% em cão, e todos recebem o texto do AC23; logo, nenhum `ok` fica sem menção ao ECG. Os outros três avisos do `ELE-CA-05` (`TXT-CA-05`, `TXT-CA-06`, `TXT-CA-08`) continuam.
- **Efeito nos artefatos:** o 01 marca o `TXT-CA-07` como **revogado (decisão do dono, 2026-12-04)** no §6 e atualiza a linha do `ELE-CA-05` (`:53`); o 03 retira a linha do `ELE_CA_AVISO_ECG` (`:88`) ou a marca revogada; o 06 atualiza o `ELE-CA-05` (`:31`); o 02 registra a revogação na seção do `ELE-CA-05`. O texto da story-mãe **não é editado** (registro histórico; mesma remissão da revogação 1).
- **Efeito nos 88 golden da mãe:** os 18 `ok` do cálcio perdem o aviso `ELE_CA_AVISO_ECG` (a fixture atual não lista avisos do cálcio, `eletrolitos.golden.ts:223`; o teste de avisos em `homologacao-eletrolitos.test.ts` e `eletrolitos-apresentacao.test.ts`, que hoje citam o código e o texto, é atualizado); nenhum volume muda.

#### Revogação 3: faixa de conferência do K⁺ do fluido-base (registrada pelo @po, 2026-12-04)

- **Decisão revogada:**
  - a linha K⁺ do material §5 ("0 a 5 mEq/L"; "acima de 5, pedir conferência do rótulo e se a bolsa já foi suplementada");
  - o AC12 desta story nessa parte;
  - para o campo do K⁺ do fluido-base, o "Vou definir tetos" da resposta 16 da rodada final (D-T1b da mãe).
- **Decisão que revoga** (material, seção "Assinatura Anderflow Labs, limite do K⁺ do fluido-base, aprovação e assinatura — dono (2026-12-04, literal)"): "Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela".
- **O que continua:**
  - a lista de soluções com o K⁺ de cada uma (AC2);
  - a digitação livre ("mantenha a possibilidade de digitar se um fluido não estiver listado", confirmada pelo dono em 2026-12-03);
  - o campo obrigatório, que nasce vazio e aceita 0 (AC1);
  - valor negativo como entrada inválida (`ELE_ENTRADA_INVALIDA`). Isso é impossibilidade física, não regra clínica; já era D-T1a e `ELE-K-06` da mãe; ver `[DECISÃO DE DESENHO @po]` 14.
  - Leitura do agente adotada, que o material registra como interpretação: o "só colocar qual o tipo de fluido e mostrar qto tem de potássio nela" descreve a lista que já existe (AC2), sem pedir nada novo.
- **Fecha:** o achado **CLIN-ELE-05** do QA. O máximo de 5 vinha do Plasma-Lyte oculto, e a redação "nas soluções-base da lista" não era literal. A faixa deixa de existir.
- **O que deixa de existir ou muda (impacto, a aplicar pelo @dev na tarefa R1):**
  - **Regra.** O `ELE-GER-05` perde o campo K⁺ do fluido-base e continua para o BE, o cálcio ionizado e o fósforo sérico. A entrada `kFluidoBase` sai de `FAIXAS_DE_DIGITACAO` (`eletrolitos-produtos.ts:108`). O leitor deixa de conferir a faixa desse campo (`eletrolitos-form.ts:285`, `conferirFaixa(..., 'kFluidoBase', raw.kFluidoBaseConfirmado)`). O campo `kFluidoBaseConfirmado` sai do leitor e do componente (`ReposicaoEletroliticaCalculator.tsx:370`). A aba de potássio deixa de ter a caixa "Conferi o valor e a unidade".
  - **Texto.** O `TXT-GER-11` ("Fora da faixa documentada (0 a 5 mEq/L, nas soluções-base da lista): confira o rótulo e se a bolsa já foi suplementada…", `ELETROLITOS_FORM_MESSAGES.foraDaFaixaFluidoBase`, `eletrolitos-form.ts:64-65`) é **revogado**. O 01 §6 o marca revogado (decisão do dono, 2026-12-04) e ele não aparece em nenhum estado.
  - **`ruleId`s e documentos citados:**
    - `ELE-GER-05`: 01 `:29`, `:77`; 02 `SRC-ELE-GER-FAIXAS-APARELHOS` `:46`, na parte do K⁺; 03 `:14`; 06 linha **FX4** `:97`, marcada revogada;
    - `ELE-K-06`: 01 `:45`, "a faixa de digitação é do ELE-GER-05";
    - `ELE-K-09`: a propriedade "cada valor em [0; 5]" do AC2 (e);
    - linha do campo no 01 `:134`;
    - `PARA-O-DONO.md` §1, "Entradas inválidas", e §5, linhas novas do 06.
  - **Golden candidatos (grupo F; nenhum golden do grupo FX exercita o K⁺ do fluido-base):**
    - **ELE-G-F07** (digitado 5): o resultado não muda (calcula sem pedido). A regra passa de `ELE-GER-05` a `ELE-K-06`, e a origem "M (limite)" deixa de valer, porque não há mais limite.
    - **ELE-G-F08** (5,1, sem marcar e marcando): **muda**. Antes pedia conferência e calculava só com a marcação; agora **calcula sem pedido de conferência e sem caixa**, e o mesmo valor marcado e desmarcado dá o mesmo resultado. A regra passa a ser `ELE-K-06` e a revogação 3.
    - **ELE-G-F09** (−0,1 recusado): não muda.
    - Os 88 da mãe não mudam: K19, K30–K34 e I05 já usam o fluido-base sem faixa no motor. A contagem continua **70** candidatos (F07 e F08 reescritos, nenhum ID novo, `[DECISÃO DE DESENHO @po]` 15).
  - **Testes e estados:**
    - o estado do axe com a confirmação no potássio (`estados-eletrolitos.ts:74`, `kFluidoBase: '5,1'`) deixa de existir como estado de confirmação;
    - as chamadas com `kFluidoBaseConfirmado` (`eletrolitos-teto-exato.test.ts:62`, `:218`; `eletrolitos-decimal-exato.test.ts:198`) e os testes de F07 e F08 (`homologacao-eletrolitos-1-2.test.ts:222-227`) são ajustados;
    - o teste dos documentos deixa de exigir a linha FX4 como vigente (`homologacao-eletrolitos-docs.test.ts:156`, `:485-489`) e passa a exigir que o `TXT-GER-11` e a faixa "0 a 5" do K⁺ do fluido-base **não** apareçam no código. É um guardrail novo; os outros não são enfraquecidos.
  - **Versão:** muda regra de leitura, um texto de tela e o resultado de um golden. Pela regra da mãe (D-versão e AC11: "toda mudança de regra, veredito, texto clínico ou arredondamento gera versão nova antes da assinatura"), o pacote passa a **`eletrolitos-1.2.2`** (patch: nenhuma regra clínica nova, nenhum valor do motor muda; `[DECISÃO DE DESENHO @po]` 15). A 1.2.1 vai para `ELETROLITOS_VERSOES_ANTERIORES` com a anotação de que o dono declarou aprovação e assinatura sobre ela em 2026-12-04 (AC22) e de que ela foi substituída antes de ir ao ar.

### Decisões do dono de 2026-12-04 sem mudança de regra do motor (registradas pelo @po)

Origem: material, seções "Diluente zero, fonte do aviso de 60 mEq/L e canal de incidente", "Fontes pendentes e canal de suporte" e "Aviso de 60 mEq/L, Bryant e suporte — decisões do dono" (2026-12-04, literal). Nenhuma das três muda regra, veredito, texto de tela ou arredondamento. São registro em documentos (tarefa R5 do @dev).

1. **Aviso de 60 mEq/L (`ELE-K-08`, `TXT-K-11`).**
   - **Pergunta** feita ao dono: "(1) aviso de 60 mEq/L, sem fonte: a) aprova como decisão clínica sua, b) aprova com outro texto, c) retira".
   - **Resposta** do dono: "1 a".
   - **Efeito:** o aviso fica **com o texto atual**, "Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico.", como **decisão clínica do dono, sem fonte bibliográfica**. O próprio material registra que a tabela do Merck "não estabelece um teto universal de concentração final por acesso periférico".
   - Deixa de estar "pendente de aprovação clínica". A pergunta 9 do `PARA-O-DONO.md` é respondida.
   - Motor e texto **não mudam**. No 02, o `sourceId` continua "não se aplica", com "decisão clínica do dono (2026-12-04), sem fonte bibliográfica".
   - Interpretação do @po: a condição 2 da Onda D da mãe pedia "a marcação do trecho da p. 107 que fundamenta o aviso de 60 mEq/L". Essa parte fica substituída por esse registro, porque não há trecho a marcar. A interpretação vai para a remissão na mãe.
2. **Bryant (`ELE-HC-01` a `ELE-HC-03`).**
   - **Pergunta:** "(2) aceita o Bryant referenciado só por capítulo e seção (pp. 301–312)".
   - **Resposta:** "2 perfeito se precisar vou procurar mais uma referência para vc confrontar com o bryant ele é referência pra qual cálculo?".
   - **Efeito:** referência aceita por capítulo e seção. É o cap. 30, "Anesthesia for Nontrauma Emergency Patients", de Ami Gilkey, seção Shock, pp. 301–312 da edição impressa de 2010, ISBN 978-0-8138-0586-3. **A página exata deixa de ser pendência.** A marca `CONFERIDA` continua do dono.
   - A segunda referência que o dono ofereceu é opcional e não é condição.
   - A pergunta do dono ("ele é referência pra qual cálculo?") tem resposta factual nos documentos: déficit de base, `0,3 × peso × déficit`, faixa de 25% a 50% e gasometria em 30 min (`ELE-HC-01` a `03`). A resposta vai no `PARA-O-DONO.md` (tarefa R5), sem pergunta nova.
3. **E-mail de suporte (canal de incidente).**
   - **Resposta:** "3 preciso ajustar isso o e-mail o e-mail do suport e anderflowlabs@gmail.com".
   - **Efeito:** e-mail de suporte informado pelo dono: `anderflowlabs@gmail.com`. O rodapé do site usa hoje `contato@vetdorim.com.br`, que é o canal público registrado no 08 e no 09.
   - **Ainda a confirmar** (pergunta 3 do fim; o material diz que "o arranjo do e-mail de suporte (a/b/c) não foi respondido"): qual dos dois aparece ao usuário e qual recebe o incidente. A **função de quem responde** e o **plantão** não foram informados.
   - O pedido de "assinatura da anderflow labs em todas as páginas e ferramentas do projeto" ("Desenvolvido por Anderflow Labs", link anderflow.com, rodapé e área logada) é **fora desta story** e exige story própria (Fora de escopo).

## Matriz de bloqueio

| AC | Assunto | Origem | Bloqueado por | Padrão até a resposta |
|---|---|---|---|---|
| AC1 | Rótulo e estado inicial do campo de K⁺ do fluido-base | material §1; resposta 3 | — | — |
| AC2 | Lista de cinco soluções com K⁺ e digitação livre | material §1; resposta 3 e confirmação posterior | (b) Plasma-Lyte: pergunta 1 | Plasma-Lyte fora da lista |
| AC3 | Fosfato em mL e mL/h (produto VMG) | material §2; resposta 4 | — | — |
| AC4 | K⁺ fornecido pelo fosfato, no cartão do fósforo | material §2; resposta 5 | — | — |
| AC5 | Cálcio elementar do gluconato 10% (9,3 mg/mL) | material §3; resposta 6 | — | — |
| AC6 | Cálcio elementar do cloreto 10% (27,2 mg/mL) | material §3; resposta 7 aos pontos em aberto | **pergunta 1** | **Oculto** |
| AC7 | NaHCO₃ 8,4% em mL (total e faixa de 25% a 50%) | material §4; resposta 7 (rodada final e HOMOL-001.2); decisão de 2026-12-04 | — | — |
| AC8 | Confirmação "conferi o valor e a unidade" fora da faixa | material §5; resposta 1 | — | — |
| AC9 | BE: uma casa decimal, recusa da segunda casa, faixa −30 a +30 | material §5; resposta 4 aos pontos; resposta 2 | — | — |
| AC10 | Faixa do cálcio ionizado | material §5 | — | — |
| AC11 | Faixa do fósforo e recusa de valor com sinal | material §5; resposta 3 | — | — |
| AC12 | K⁺ do fluido-base **sem faixa de conferência** (revogação 3) | material §5 (linha K⁺, revogada); decisão do dono de 2026-12-04 | — | — |
| AC13 | Redação do `TXT-P-02` | INFO-ELE-02; resposta 9 | — | — |
| AC14 | Registro de fontes (02) e matriz (06) | material; respostas | — (referência incompleta não entra) | — |
| AC15 | Contrato, versão, aritmética exata e impacto nos 88 golden | AC11, AC13 e D-T2 da mãe | — | — |
| AC16 | Golden candidatos (não assinados) | material e respostas | os ACs bloqueados que cada caso exercita | — |
| AC17 | Interface | AC20, AC21, AC36 da mãe | os ACs bloqueados que cada elemento exercita | — |
| AC18 | Guardrails e testes de ausência | AC19 da mãe | — | — |
| AC19 | Artefatos 01–09, fixture e `PARA-O-DONO.md` | AC1–AC8 da mãe | — | — |
| AC20 | Contenção, privacidade e invariantes | invariantes 5, 6, 7 | — | — |
| AC21 | Gates e fechamento | `.claude/CLAUDE.md` | — | — |
| AC22 | **[Dono]** respostas, aprovação de textos e assinatura | material, item 9; declaração do dono de 2026-12-04 | parcial: declaração sobre a 1.2.1 registrada; falta o listado no AC22 | Nada vai ao ar |
| AC23 | Tempo de infusão do cálcio 10% IV (gluconato cão e gato; cloreto cão) e saída do `TXT-CA-07` | material §6; decisões do dono; resposta 10; decisão de 2026-12-04 | — | — |
| AC24 | K⁺ do fosfato no teto de 0,5 mEq/kg/h (aba de potássio) | respostas 5 e "K⁺ do fosfato no teto"; material §2 | — | — |
| AC25 | Diluição do fosfato (dois campos ligados, opcional) | resposta 4; "Diluição — decisão do dono"; "Diluição — dois campos ligados"; "Diluente zero…" | — | — |
| AC26 | Diluição de cada dose do bicarbonato (25% e 50%) em dois campos ligados | resposta 7; seções "Diluição do bicarbonato — decisão / correção do dono", "Diluição — dois campos ligados" e "Diluente zero…" (2026-12-04) | — (pergunta 2 respondida) | — |

## Restrições explícitas

- **Artigo IV (No Invention).** Todo número, texto clínico, fonte e referência desta story vem do material do dono, das respostas dele, de um AC da mãe, de um achado do QA ou do código existente. As decisões `[DECISÃO DE DESENHO @po]` não criam regra clínica: escolhem unidade de campo, casas de exibição e validação de entrada impossível, e o dono pode trocá-las no AC22. Referência incompleta **não entra** e o que depende só dela fica oculto. Textos de tela novos são `proposta — PENDENTE` até o dono aprovar.
- **Diluição sem regra clínica.** A tela **não** indica quando diluir, diluente, proporção nem concentração-alvo ("Sem uma regra de Diluição fixa mas se for Diluir o usuário informa e a calculadora corrige"). Nenhum texto do tipo "diluir em…", "recomenda-se diluir" ou nome de diluente aparece na tela.
- **Contenção (invariante 5).** A página segue com `ClinicalReviewNotice` e `noindex`; `ELETROLITOS_ESTADO` fica `'blocked'`; **nenhum arquivo de `web/src/app/` muda**. Esta story não abre a Onda D da `HOMOL-001` nem altera `ELETROLITOS_MODULOS_LIBERADOS`.
- **Nada em produção sem runbook e confirmação do dono (invariante 6).** Sem deploy, sem push, sem migration (`supabase/` com diff vazio).
- **Sem PII (invariante 7).** Fixtures e relatórios só com números; nenhuma persistência, `fetch`, `localStorage`, `posthog` ou `sendBeacon` novos. Escolhas de solução, produto, resposta sobre fosfato, volume final e a marcação de confirmação **não** são registradas nem enviadas.
- **Magnésio, Fluidoterapia, Dieta renal, bomba separada de potássio (`HOMOL-001.1`) e Onda D** ficam intactos e fora de escopo. Nenhuma menção a "infusão separada", "bomba" ou "seringa" na tela (o exemplo de seringa do dono é só caso de teste, AC25).
- **Aritmética decimal exata** em todo veredito, comparação de faixa e truncamento exibido novos; **contrato `ClinicalEngineResult`**: `blocked` não carrega número, dose ou valor parcial; **bump de versão do motor** antes de qualquer assinatura; **golden assinados pelo dono**; artefatos 01–09 e `PARA-O-DONO.md` atualizados.
- **Piso de cobertura não é rebaixado** (`web/tests/coverage-floor.json`); arquivo novo de `src/lib` entra em 95/90/100 com linha em `historico`.
- **L1/L2:** não modificar `.aiox-core/core/` nem `constitution.md`.

## Dependências

- `HOMOL-001` (Ondas A revisada, B, C, E e F feitas; QA parcial da iteração 2 PASS): motor, parser, apresentação, componente, 88 golden e artefatos 01–09 em `eletrolitos-1.1.0`. Esta story **estende** esse pacote.
- **`HOMOL-001.1` (bomba separada; ainda sem story).** O requisito bruto do dono para ela (§5 de `HOMOL-001.1-requisitos-do-dono-bomba-separada.md`, "não é regra vigente") descreve uma soma **de todas as linhas**, com o fosfato informado por volume do produto, volume final e vazão da bomba. Esta story entrega só a forma simples que o dono escolheu agora (uma pergunta e uma taxa na aba de potássio, AC24). **Fronteira:** a soma de outras infusões, a meta hídrica e a vazão da bomba continuam da `HOMOL-001.1`, que poderá substituir a entrada do AC24 pela dela; o @sm registra isso ao redigir a `HOMOL-001.1`.
- **O dono:** perguntas do fim; o que falta do AC22 (declaração de 2026-12-04 registrada); itens 8 e 9 do material (da `HOMOL-001`).
- **Onda D:** é executada na **story-mãe `HOMOL-001`** (ACs 25 a 31 e 37 c dela). Esta story não a abre (Restrições). Se a mãe fechar sem ela, vai para a `HOMOL-001.3`, ID reservado pela mãe. Detalhe e o que falta: AC22.
- Sem dependência de banco, Edge Function ou rota.

## Critérios de aceitação

Cada AC indica a origem. Os marcados **[Dono]** são verificações humanas e não contam para o Done técnico. "Resposta N" sem outra indicação = resposta N do dono às perguntas da HOMOL-001.2 (material, seções finais).

### Grupo A. K⁺ do fluido-base

1. **Rótulo e estado inicial do campo.** Dado o campo de K⁺ do fluido-base, então o rótulo passa a "K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)" (texto do material, `proposta — PENDENTE` no 01 §6, substituindo `TXT-UI-11`); o campo **nasce vazio**; vazio continua recusado (`ELE_ENTRADA_INVALIDA`); "0" e "0,0" são aceitos como zero explícito; negativo e malformado continuam recusados (golden I05, K23 e K24 inalterados). *Origem:* material §1 (último parágrafo); resposta 3 aos pontos em aberto; AC13 (d) da mãe.
2. **Lista de soluções com o K⁺ de cada uma.** Dado o seletor "Solução-base", então: (a) ele nasce **sem opção marcada** e oferece, na redação do material, com o K⁺ da **bolsa original, antes de qualquer adição**: Cloreto de sódio 0,9% (Fresenius Kabi Brasil) 0 mEq/L; Glicose 5% em água (Fresenius Kabi Brasil) 0; Glicofisiológica, glicose 5% + NaCl 0,9% (Fresenius Kabi Brasil) 0; Ringer simples (Fresenius Kabi Brasil) 4,0; Ringer com lactato (Fresenius Kabi Brasil) 4,0; (b) **[bloqueado: pergunta 1]** Plasma-Lyte 148 (Baxter), 5,0 mEq/L, **não entra** (fonte é rótulo dos EUA; "não coloque se não tiver claro"); (c) escolher uma solução **apenas preenche o campo** do AC1; o motor recebe só o número `kFluidoBaseMeqL`; (d) continua possível digitar o valor de um fluido fora da lista (decisão do dono: "mantenha a possibilidade de digitar se um fluido não estiver listado"); editar o campo à mão depois de escolher uma solução limpa a escolha (`[AUTO-DECISION]` 4 do @sm, confirmada pelo @po como desenho); (e) os valores ficam em constante versionada com `ruleId` `ELE-K-09`, fonte e data; teste prova que cada valor é **o declarado no material e não negativo** (até a 1.2.1, "em [0; 5]"; o 5 vinha da faixa revogada, revogação 3) e que **escolher e digitar o mesmo número dão o mesmo resultado**. *Origem:* material §1; resposta 3 aos pontos e confirmação posterior; resposta 5 da rodada final; resposta 7 aos pontos.

### Grupo B. Fosfato

3. **Fosfato em mL e mL/h, produto VMG.** Dado o resultado `ok` do fósforo IV (P < 1,5 mg/dL) e um seletor "Produto de fosfato" que nasce **sem opção marcada** e tem **uma** opção, "Fosfato de potássio VMG (sais monobásico e dibásico)" (resposta 4: "não conheço outro produto"), quando o produto está escolhido, então o motor devolve, **além** dos mmol atuais: (a) **volume total do produto (mL)** = total em mmol ÷ **1,1 mmol de fosfato/mL**; (b) **taxa (mL/h)** = taxa em mmol/h ÷ 1,1 (sem diluição; com diluição, AC25); a constante de **2 mEq de K⁺/mL** é **outra**, e a inscrição "2 mEq/mL" nunca alimenta a de mmol/mL (mutação AC21); **sem produto escolhido, só os mmol** (golden P01–P08 inalterados; material: "Enquanto o produto estiver indefinido, mostrar apenas os mmol"); a divisão é feita em aritmética exata; exibição **truncada para baixo** (resposta 6) com **2 casas** em mL e mL/h `[DECISÃO DE DESENHO @po]`; caso de referência do material: 2,2 mmol → **2,00 mL**. *Origem:* material §2; resposta 4 ("os dois volume total […] e cálculo em Ml / hora"); resposta 6; resposta 9 da rodada final.
4. **K⁺ fornecido pelo fosfato, no cartão do fósforo.** Dado o produto do AC3 escolhido, então o cartão mostra o **K⁺ total fornecido** = mL total × **2 mEq/mL** e o **K⁺ por hora** = mL/h (sem diluição) × 2 mEq/mL, em mEq e mEq/h, **3 casas truncadas** `[DECISÃO DE DESENHO @po]` (caso do material: 2,0 mL → **4,000 mEq**); o cartão traz uma linha `proposta — PENDENTE` dizendo que, para o teto de 0,5 mEq/kg/h, a taxa do fosfato é informada na aba de potássio (AC24); sem produto, nenhum número de K⁺. *Origem:* material §2 ("Esse volume acrescenta 2,0 × 2 = 4,0 mEq de K⁺ ao total das infusões"); resposta 5; decisão "K⁺ do fosfato no teto".

### Grupo C. Cálcio elementar

5. **Cálcio elementar do gluconato de cálcio 10%.** Dado o resultado `ok` do cálcio com **gluconato de cálcio 10%** (cão ou gato), então o motor devolve, além do volume, os **mg de cálcio elementar** = **volume exato** (dose × peso, antes do truncamento de exibição) × **9,3 mg/mL**, com a unidade "mg de Ca elementar", exibidos com **2 casas truncadas** `[DECISÃO DE DESENHO @po]`; o 0,465 mEq/mL **não** é saída; caso do material: 2 mL → **18,60 mg**; caso que separa volume exato de volume exibido: 2,645 mL (exibido 2,64) → **24,59 mg** (e não 24,55). *Origem:* material §3; resposta 6 ("usa o volume exato"); resposta 8 da rodada final.
6. **Cálcio elementar do cloreto de cálcio 10% (27,2 mg/mL): oculto [bloqueado: pergunta 1].** O fator **27,2 mg/mL** **não entra no motor nem na tela** enquanto as duas bases citadas no material não tiverem dados bibliográficos completos (resposta 7 aos pontos). Quando o dono informar a referência, este AC passa a exigir: mg = volume exato × 27,2 para o cloreto em cão, mesmas casas do AC5; cloreto no gato continua `ELE_CA_PRODUTO_PENDENTE`; teste de seleção com 2 mL → **18,60 mg (gluconato) e 54,40 mg (cloreto)**; até lá o teste de ausência (AC18) prova que "27,2" e o mg do cloreto não aparecem. *Origem:* material §3; resposta 7 aos pontos em aberto.

### Grupo D. Bicarbonato em mL

7. **Volume de NaHCO₃ 8,4% em mL.** Dado o resultado `ok` do bicarbonato, então: (a) **sem seletor de concentração**: a solução é **sempre 8,4%** (resposta 7: "bicarbonato sempre 8,4%"), com **1 mEq/mL** (bula: 1.000 mEq/L ÷ 1.000 mL/L; manual de injetáveis da SES-DF); (b) a **faixa de 25% a 50%** (resposta 7 da rodada final) aparece também em mL, em **linha própria e identificada** como faixa, rótulo **"Volume a aspirar da solução a 8,4%"**; (c) o **total da fórmula (100%)** aparece também em mL, em **outra linha, identificada como total e não como dose** (decisão de 2026-12-04: "aparece o total e as faixas tb descrito separadas"; a regra "total, não dose" é da resposta 7 da rodada final); (d) todos os mL com **2 casas truncadas** `[DECISÃO DE DESENHO @po]`; caso do material: 5 mEq → **5,00 mL**; B01: faixa 7,5 a 15 mEq → **7,50 mL a 15,00 mL**; total 30 mEq → **30,00 mL**; (e) nenhuma instrução de diluição é criada (AC26). *Origem:* material §4; resposta 7; resposta 7 da rodada final; resposta 6; decisão do dono de 2026-12-04 (item 2).

### Grupo E. Faixas de digitação com confirmação

8. **Mecanismo comum: confirmação antes de calcular.** Dado qualquer campo do grupo (BE, cálcio ionizado, fósforo sérico; o K⁺ do fluido-base saiu do grupo na 1.2.2, revogação 3), então: (a) a leitura continua pelo parser (vírgula decimal, sem perda) e a comparação com mínimo e máximo é feita em **aritmética decimal exata**, **inclusiva** (o valor igual ao limite está dentro da faixa documentada) `[DECISÃO DE DESENHO @po: "mínimo e máximo documentados" lidos como limites incluídos]`; (b) valor **fora** da faixa mostra, junto do campo, o pedido de conferência com as palavras do material (conferir o método e a unidade; no K⁺ do fluido-base, conferir o rótulo e se a bolsa já foi suplementada) e a faixa documentada com o aparelho de referência; (c) **a tela não calcula** enquanto o veterinário não marcar a confirmação **"conferi o valor e a unidade"** (resposta 1: "b"); marcada, o cálculo segue normalmente e o valor fora da faixa **não muda** o resultado do motor; (d) a marcação **é desfeita** quando o valor do campo muda `[DECISÃO DE DESENHO @po]`; (e) sem a marcação, o erro aparece no campo e no `FormErrorSummary`, como os demais erros de formulário; (f) textos do pedido e da confirmação são `proposta — PENDENTE`. Os limites antigos (K⁺ sérico 0,5–8; peso 0,5–200 kg; vazão 1–500 mL/h) continuam como estão. *Origem:* material §5 (adotado na resposta 1 aos pontos); resposta 1; resposta 16 da rodada final.
9. **BE: uma casa decimal, recusa e faixa.** (a) O campo aceita **no máximo uma casa decimal**, com sinal positivo, negativo ou zero (resposta 4 aos pontos); o menor BE negativo é −0,1, o que resolve o **UX-ELE-03**; (b) entrada com **mais de uma casa é recusada** com erro no campo que **pede uma casa** (resposta 2: "recusa e Ped uma casa"); não arredonda; texto `proposta — PENDENTE`; (c) **BE zero ou positivo continua sem cálculo** (`ELE_HC_BE_NAO_NEGATIVO`); "−" (U+2212) e "-" seguem lidos como negativo; (d) faixa **−30 a +30 mEq/L** (Abbott i-STAT CG8+), com o mecanismo do AC8; um BE acima de +30 confirmado segue para o motor, que o bloqueia por ser positivo. Nenhum dos 88 golden usa BE com mais de uma casa (conferido). *Origem:* material §5, linha BE; resposta 4 aos pontos; resposta 2; UX-ELE-03.
10. **Cálcio ionizado.** Faixa **0,25 a 2,50 mmol/L** (i-STAT CG8+), com o mecanismo do AC8; a unidade aparece junto ao campo (já é "mmol/L") e a dica avisa que o aparelho também pode fornecer mg/dL, com valores numéricos diferentes. *Origem:* material §5, linha iCa.
11. **Fósforo sérico.** Faixa **0,2 a 16,1 mg/dL** (IDEXX Catalyst Dx), com o mecanismo do AC8; resultado com sinal (**">16,1"**, **"<0,2"** ou qualquer valor precedido de ">" ou "<") é **recusado, sem cálculo, com pedido de correção** (resposta 3: "recusa e não calcula pede pra corrigir"); 16,1 ou 0,2 **nunca** são usados como valor exato a partir de um resultado com sinal; texto do erro `proposta — PENDENTE`. *Origem:* material §5, linha P; resposta 3.
12. **K⁺ do fluido-base sem faixa de conferência (reescrito pelo @po em 2026-12-04; revogação 3).** Dado o campo de K⁺ do fluido-base, então:
    - (a) **não há faixa de digitação nem pedido de conferência.** Nenhum valor não negativo pede "Conferi o valor e a unidade", e a aba de potássio não tem essa caixa. O `TXT-GER-11` é revogado e não aparece em nenhum estado.
    - (b) o campo continua como no AC1: obrigatório, nasce vazio, aceita 0, e a lista do AC2 só preenche. A digitação continua livre para fluido fora da lista.
    - (c) **valor negativo continua entrada inválida** (`ELE_ENTRADA_INVALIDA`; golden F09 e I05), por impossibilidade física (`[DECISÃO DE DESENHO @po]` 14).
    - (d) qualquer valor não negativo segue para o motor, que o soma ao KCl no teto e no aviso de 60 mEq/L, como já fazia. Bolsa suplementada é caso legítimo.
    - (e) teste e mutação provam (a) e (c): o valor 5,1 marcado e desmarcado dá o mesmo resultado (F08); o texto "suplementada" não aparece no HTML; −0,1 é recusado. A mutação "reintroduzir a faixa do K⁺ do fluido-base" morre.
    - *Versão:* `eletrolitos-1.2.2` (decisão 15).
    - *Origem:* decisão do dono de 2026-12-04, literal: "Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela". A linha K⁺ do material §5 está revogada. Fecha o CLIN-ELE-05. *Antes (1.2.0 e 1.2.1):* faixa de 0 a 5 mEq/L com pedido de conferência acima de 5.

### Grupo F. Texto do fósforo

13. **Redação do `TXT-P-02` (INFO-ELE-02).** Então o `TXT-P-02` (`ELE_P_SEM_CALCULO_IV`) passa a "Fósforo sérico de **1,5 a menos de 3,0 mg/dL**: sem cálculo intravenoso automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual." (resposta 9: "pode trocar sim"); muda só o trecho da faixa; o 01 §6 registra o trecho como aprovado pelo dono (2026-12-03) e o restante do texto com o estado que já tinha; golden P02 e P03 conferem o texto novo; o corte (1,5 ≤ P < 3,0) não muda. *Origem:* QA iteração 2 (INFO-ELE-02); resposta 9.

### Grupo G. Fontes, contrato, golden e artefatos

14. **Registro de fontes (02) e matriz (06).** Então o 02 e o 06 ganham **uma linha por valor novo** (K⁺ de cada uma das cinco soluções; 1,1 mmol/mL e 2 mEq/mL do fosfato VMG; 9,3 mg/mL do gluconato; 1 mEq/mL do NaHCO₃ 8,4%; as faixas e o aparelho de cada; a regra de uma casa do BE; o tempo de infusão do AC23; a faixa do K⁺ do fluido-base saiu na 1.2.2, revogação 3, e a linha FX4 do 06 e a parte do K⁺ em `SRC-ELE-GER-FAIXAS-APARELHOS` ficam marcadas revogadas, sem apagar o histórico), **transcrevendo literalmente** o material e as respostas; a conferência é registrada como **"DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE"**, **sem** `CONFERIDA` escrito por agente; entram os dados que o material traz (ISBN 978-0-8138-0586-3 e p. 553 do arquivo digital do Bryant, sem confirmar a paginação impressa; ISBN 978-1-910443-70-5, p. 60 impressa, p. 76 do PDF, do BSAVA; manual de injetáveis do HUPE/UERJ e bula Farmarin para o KCl, com a conferência por massa), **sem completar** título, ano, edição ou página que o material não traz; a diluição é registrada como **decisão do dono sem fonte** (o usuário informa o volume final); o fator 27,2 do cloreto e o Plasma-Lyte 148 **ficam fora** (nota "oculto por referência incompleta"); o registro não fecha nenhuma condição da Onda D. *Origem:* material, cabeçalho e §7; respostas aos pontos 1, 2 e 7; AC2 e AC6 da mãe.
15. **Contrato, versão, aritmética exata e impacto nos 88 golden.** Então: (a) a saída `ok` do motor ganha **só campos novos** (mL e mL/h do fosfato, K⁺ do fosfato, concentração e mL/h após diluição, K⁺ do fosfato e dose total na aba de potássio, mg de Ca elementar, mL de NaHCO₃), ausentes quando o produto não está escolhido ou o dado opcional não foi informado; `blocked` não carrega nenhum deles; (b) `ELETROLITOS_ENGINE_VERSION` passa a **`eletrolitos-1.2.0`** antes de qualquer assinatura (decisão do @po); `reviewedRuleIds` inclui os `ruleId`s novos; `eletrolitos-1.1.0` fica registrada no 01 como versão **nunca assinada**. **Histórico posterior:** `eletrolitos-1.2.1` (`*apply-qa-fixes`, DIL-ELE-01 e diluente 0; o dono declarou aprovação dos textos e assinatura dos casos sobre ela em 2026-12-04, AC22); `eletrolitos-1.2.2` (revogação 3; decisão 15), que é a versão a confirmar e a submeter ao gate final; (c) divisões por 1,1 e por volume final, comparações de faixa e de teto e truncamentos novos em decimal exato (`decimal-exato.ts` ganha a divisão ou o motor compara por multiplicação cruzada; teste direto; piso mantido); (d) **impacto nos 88 golden da mãe** (nenhum valor esperado muda; todos mudam a versão): os **34 de potássio** passam a informar "não recebe fosfato de potássio" (AC24) e os **24 `ok`** mantêm o código `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` com o texto novo do `TXT-K-09`; os **6 `ok` do bicarbonato** ganham o mL da faixa e do total (AC7); os **18 `ok` do cálcio** perdem o aviso `ELE_CA_AVISO_ECG` (revogação 2); os **9 `ok` com gluconato** ganham o mg (AC5) e o texto de infusão (AC23); os **9 `ok` com cloreto em cão** ganham o texto de infusão (AC23); **P02 e P03** conferem o `TXT-P-02` novo (AC13); os demais não mudam; (e) propriedades: nenhuma saída negativa; escolher a solução ou digitar o mesmo número dá o mesmo resultado; a ausência de produto nunca produz mL, mg ou K⁺ do fosfato; resposta "não" na aba de potássio dá exatamente o resultado da `eletrolitos-1.1.0`. *Origem:* AC11, AC13 e D-T2 da mãe; AC37 (b); seção "Revogações".
16. **Golden candidatos (não assinados).** Então os casos da seção "Golden candidatos" entram no 04 e na fixture com `assinado: false`, IDs próprios, **regra que os produz**, valores esperados **recalculados de forma independente** (oráculo racional fora do repositório) e assinatura `PENDENTE`; o @dev regenera pelo motor e compara com igualdade exata; nenhum caso é "homologado" sem `assinado: true`; casos de AC bloqueado entram marcados como bloqueados. *Origem:* material §§1 a 5; respostas; AC4 da mãe.
17. **Interface.** Então: (a) todo campo novo usa `Field` (rótulo com unidade, dica, erro, `aria-describedby`, `aria-invalid`), `type="text"` com `inputMode="decimal"` (o BE segue com `inputMode="text"`); (b) seletores e perguntas novos nascem **sem opção marcada** (solução-base, produto de fosfato, "recebe fosfato de potássio?"; resposta 11 da rodada final); (c) a confirmação do AC8 é um `checkbox` com rótulo visível, ligado ao campo por `aria-describedby`, com o erro no `FormErrorSummary`; (d) mudar campo, módulo, espécie, apresentação, produto, resposta ou volume final **limpa o resultado anterior**; (e) o **aviso fixo de responsabilidade (`TXT-GER-08`, AC36 da mãe)** aparece em todos os estados novos e dentro de todo cartão novo; (f) axe com 0 violações nos estados novos, nos dois temas, e contraste ≥ 4,5:1 pela cor efetiva; (g) nenhum `style={{`, `<style>`, `<script>` ou `dangerouslySetInnerHTML` novo. *Origem:* AC20, AC21, AC23 e AC36 da mãe; resposta 11 da rodada final.
18. **Guardrails e testes de ausência atualizados, sem enfraquecer.** Então: (a) a lista de textos proibidos no HTML do AC19 da mãe (`"9,3"`, `"27,2"`, `"Ca elementar"`, `"NaHCO₃ 8,4%"`, `"1 mEq/mL"`, mL de fosfato, lista de fluidos) é **reescrita por condição**: cada item só aparece **depois** da escolha que o libera (apresentação, produto, resultado `ok`) e **nunca** em `blocked`; **"27,2", o mg do cloreto e "Plasma-Lyte" continuam proibidos**; **"Monitorização eletrocardiográfica na administração IV" passa a ser proibido** em todo estado (revogação 2); (b) o teste dos documentos (`homologacao-eletrolitos-docs.test.ts`) passa a aceitar as constantes novas **somente** com a linha de fonte no 06 e a versão nova; (c) continuam proibidos, com teste: "infusão separada", "bomba", "seringa", os textos antigos removidos, **qualquer instrução de diluição** (quando diluir, diluente, proporção) e **qualquer texto de tempo de infusão fora das condições do AC23** (nenhum em `blocked`, nenhum para cloreto no gato, nenhuma outra redação); (d) os guardrails de contenção, privacidade e alcance da `HOMOL-001` seguem verdes **sem edição que os enfraqueça**. *Origem:* AC19, AC22 e AC28 da mãe; decisões do dono sobre tempo de infusão e diluição.
19. **Artefatos 01–09 e `PARA-O-DONO.md`.** Então: **01** (versão nova, `ruleId`s novos, inventário de textos com estado, ordem das operações das conversões, truncamentos e casas, histórico de versões, revogação do `ELE-K-06` na parte do fosfato); **02/06** (AC14); **03** (campos novos, regra de uma casa do BE, recusa de valor com sinal, confirmação, faixas, códigos e avisos); **04** e fixture (AC16 e o impacto do AC15 d); **05** (evidência da suíte e hash do pacote); **07** (campos, seletores, confirmação e volume final: nada persiste nem é transmitido); **08** (escopo e exclusões revistos; assinatura PENDENTE); **09** (conferido); **`PARA-O-DONO.md`** com as perguntas abertas desta story em linguagem do dono, as decisões de desenho do @po para ele confirmar ou trocar e a lista dos casos novos para assinar. O teste dos documentos continua verde. *Origem:* AC1–AC8 da mãe.
20. **Contenção, privacidade e invariantes.** Então: página com `ClinicalReviewNotice` e `noindex`, fora do sitemap, `ELETROLITOS_ESTADO = 'blocked'`; diff **vazio** em `web/src/app/`, `eletrolitos-state.ts`, `supabase/`, `*.cases.ts`, Fluidoterapia e Dieta; nenhum `NEXT_PUBLIC_*` novo; nenhuma PII em fixture, log ou relatório; a contagem de `style={{` em `web/src` não sobe; nenhuma menção a infusão separada, bomba ou seringa na tela. *Origem:* invariantes 5, 6 e 7; AC33 da mãe.
21. **Gates e fechamento.** Então `npm run lint`, `npm run typecheck`, `npm test` (piso incluído), `npm run build` e `npm run check:predeploy` (ou os mesmos passos com a ressalva do Chromium do ambiente, como na `HOMOL-001`) verdes; `npm run check:migrations` sem mudança; **mutações registradas e mortas**, no mínimo: usar 2 mEq/mL no lugar de 1,1 mmol/mL; trocar 1,1; trocar 2 mEq/mL; trocar 1 mEq/mL do NaHCO₃; omitir o mL do total do bicarbonato ou rotulá-lo como dose; trocar 9,3; devolver de novo o `ELE_CA_AVISO_ECG`; mg a partir do volume exibido em vez do exato; arredondar em vez de truncar um valor novo; limite de faixa inclusivo → exclusivo; calcular sem a confirmação; manter a confirmação depois de mudar o valor; aceitar BE com duas casas; aceitar ">16,1" como 16,1; passar o valor do atalho em vez do digitado; mostrar mg ou mL sem produto; **não somar** o K⁺ do fosfato no teto; somar com o fator errado; teto com `≥` em vez de `>` (borda K01 + 0,55 mmol/h); somar quando a resposta é "não"; aceitar volume final menor que o volume calculado; mL/h diluído calculado com a concentração original; mostrar o fator 27,2; omitir o texto de infusão para cloreto em cão ou para gluconato; mostrá-lo em `blocked`; remover o aviso de responsabilidade de um cartão novo; `docs/STATUS.md` e `docs/README.md` atualizados; `graphify update .` ao fim. O CI remoto fica verde **depois** do push do @devops, com confirmação do dono. *Origem:* gate de saída de `.claude/CLAUDE.md`.
22. **[Dono] Respostas, aprovação e assinatura.** Então o dono:
    - (a) responde às perguntas do fim;
    - (b) aprova ou reescreve os textos novos do 01 §6;
    - (c) confirma ou troca as `[DECISÃO DE DESENHO @po]` (unidade da taxa do fosfato, casas, inclusividade, validação do volume final);
    - (d) **assina os golden da versão nova**, identificando a versão revisada;
    - (e) marca `CONFERIDA` nas fontes que conferir.

    É o item 9 do material. Bloqueia a **Onda D** de cada módulo, não a implementação.

    **Registro de 2026-12-04 (@po).**
    - **Declaração do dono, literal** (material, seção "Assinatura Anderflow Labs, limite do K⁺ do fluido-base, aprovação e assinatura — dono (2026-12-04, literal)"): **"Aprovado o texto por mim e assinado os casos"**.
    - **Sobre o quê:** a pergunta apresentada foi "aprovação dos textos e assinatura dos casos em `PARA-O-DONO.md` (versão `eletrolitos-1.2.1`, 88 casos da 1.1.0 e 70 candidatos)".
    - **Data:** 2026-12-04.
    - **Leitura do @po, marcada como interpretação:**
      - "o texto" = os textos da seção 2 do `PARA-O-DONO.md`, que remete aos demais do 01 §6, na 1.2.1. Inclui o aviso de responsabilidade `TXT-GER-08`.
      - "os casos" = os 88 da mãe e os 70 candidatos da 1.2.1.
    - **Cobertura:** isso cumpre em **declaração** os itens (b) e (d) **para a 1.2.1**. Não cumpre (a), (c) nem (e), e não é a marcação formal descrita abaixo.

    **O que ainda falta para fechar o AC22.** Tudo já está exigido na mãe (Onda D, AC4, AC8 e AC28) e no `08-termo-de-homologacao.md`. Nada novo.
    1. **Confirmação da diferença 1.2.1 → 1.2.2.** O 08 diz: "a assinatura vale só para esta versão; qualquer mudança de regra, texto ou arredondamento gera nova versão e nova assinatura". O material diz que "a versão seguinte precisa só da confirmação do dono sobre a diferença". **Passo curto:** o @dev mostra ao dono, no `PARA-O-DONO.md`, a lista abaixo, e o dono responde se confirma a 1.2.2. A lista do que muda:
       - (i) o K⁺ do fluido-base deixa de ter faixa de conferência. Valores acima de 5 calculam sem pedido, e a aba de potássio não tem mais a caixa "Conferi o valor e a unidade";
       - (ii) o texto `TXT-GER-11` ("Fora da faixa documentada (0 a 5 mEq/L, nas soluções-base da lista): confira o rótulo e se a bolsa já foi suplementada…") sai da tela;
       - (iii) caso **F08** (5,1): antes pedia conferência, agora calcula sem pedido. Caso **F07** (5): mesmo resultado, com outra regra de origem;
       - (iv) registros sem mudança na tela: o aviso de 60 mEq/L como decisão clínica dele, o Bryant por capítulo e seção e o e-mail de suporte informado.

       **Não muda:** os 88 casos da mãe, os outros 68 candidatos, os demais textos e arredondamentos. Sem essa confirmação, a declaração vale só para a 1.2.1, que não vai ao ar.
    2. **Marcação formal nos artefatos, com identificação.** O 04, a fixture e o 01 §6 recebem a assinatura e a aprovação no formato do `PARA-O-DONO.md` §5:
       - casos: "nome / CRMV / AAAA-MM-DD" e `assinado: true`;
       - textos: "aprovado (texto do dono, AAAA-MM-DD)".

       O dono ainda não informou nome nem CRMV. O agente transcreve a declaração e a data, mas **não escreve identificação** e **não põe `assinado: true`** antes da confirmação do item 1 e da identificação.
    3. **Termo (08), campos ainda em branco ou `[PREENCHER — DONO]`:**
       - §4: Nome / CRMV, data, commit/versão e assinatura;
       - §3: justificativa de cada uma das 7 ressalvas (aceitas em 2026-12-03, justificativas em branco);
       - linhas "conferência pessoal das fontes: PENDENTE" e "verificação da implementação do potássio e dos limites no código pelo dono: PENDENTE", que só o dono troca por data;
       - "Módulos liberados";
       - `sourceSetVersion` (`eletrolitos-fontes-PENDENTE`).

       Commit, data e hashes do pacote são preenchidos na Onda D pelo script do AC25 da mãe.
    4. **Confirmações explícitas que a declaração genérica não cobre** (seguem pendentes; o @po não presume):
       - decisão de desenho **8**: taxa do fosfato em mmol/h na aba de potássio;
       - decisão de desenho **9**: casas dos valores novos e do campo recalculado da diluição;
       - decisão de desenho **11**: limites inclusivos; marcação desfeita ao mudar o valor; aba de potássio sem ler a de fósforo;
       - a linha **"volume a administrar"** das doses diluídas;
       - a divergência **mEq arredondado × mL truncado (BM03)**.

       Motivo: o `PARA-O-DONO.md` as apresenta como **perguntas** separadas (3 e 4), e o dono não respondeu a elas. Sobre a 4, ele declarou em 2026-12-04 que "A questão dos valores truncados eu não entendi direito". Os rótulos e arredondamentos aparecem também na tabela de textos aprovada, mas a aprovação de um texto não equivale a confirmar a regra de desenho por trás dele.
    5. **Perguntas abertas do fim:** 1 (27,2 e Plasma-Lyte), 2 (referências completas das fontes novas), 3 (arranjo do e-mail de suporte, função de quem responde e plantão).
    6. **Fontes:** marca `CONFERIDA` no 02 e no 06 pelo dono, e preenchimento dos `[PREENCHER — DONO]` (item (e) deste AC). Situação por módulo: Onda D, abaixo.

    **O que falta para a Onda D** (executada na story-mãe `HOMOL-001`, ver Dependências). Lista das condições da mãe, com o estado em 2026-12-04:
    - (a) **Versão.** A condição 3 da mãe fala em assinar "só sobre a versão `eletrolitos-1.1.0`". Essa versão foi substituída por esta story (1.2.0 → 1.2.1 → 1.2.2) e nunca foi assinada. A versão a ir ao ar é a que o dono confirmar (item 1 acima). A remissão está na mãe.
    - (b) **Termo e assinaturas:** itens 1 a 4 acima.
    - (c) **Decisões 8, 9 e 11, "volume a administrar" e BM03:** item 4 acima.
    - (d) **Canal de incidente incompleto** (condição 4 da mãe; 09 §2):
      - canal público registrado: `contato@vetdorim.com.br`;
      - e-mail de suporte informado pelo dono: `anderflowlabs@gmail.com`; o arranjo entre os dois está a confirmar;
      - ainda `[PREENCHER — DONO]`: função de quem responde, responsável de plantão e responsável por vigiar alteração de fonte ou produto.
    - (e) **Fontes por módulo** (condição 2 da mãe e guardrail AC28: `02`/`06` das regras do módulo sem `[PREENCHER — DONO]` e sem "DECLARADA … PENDENTE"). **Nenhum módulo cumpre hoje o critério do AC28.**
      - **Potássio:** DiBartola cap. 5 `CONFERIDA` (2026-12-03). KCl 1,34 e 2,56 mEq/mL têm referência declarada (HUPE/UERJ 1ª ed. 2023, entrada 4.48, p. 69; "bula Farmarin reproduzida pelo Consulta Remédios", com a versão vigente em canal oficial não confirmada) e marcação formal pendente. Aviso de 60 mEq/L: decisão clínica do dono, sem fonte; não falta fonte. Falta a referência completa das bulas das soluções-base (`ELE-K-09`) e da bula do fosfato VMG (`ELE-K-10`).
      - **Bicarbonato:** Bryant aceito por capítulo e seção, e a página deixou de ser pendência; falta a marcação formal. Falta a referência completa da bula e do manual da SES-DF do NaHCO₃ 8,4% (`ELE-HC-06`).
      - **Cálcio:** BSAVA 10ª ed., p. 60, informado; falta a marcação da conferência das doses (`PARA-O-DONO.md`, pergunta 6) e o fabricante e a apresentação do rótulo do gluconato (`ELE-CA-07`).
      - **Fósforo IV:** *Compendium* declarado conferido pelo dono ("conferi o artigo Hypophosphatemia e a Figura 2 da p. 908"); a marca `CONFERIDA` vem com a assinatura. Falta a referência completa da bula do VMG (`ELE-P-06` a `08`).
      - **Faixas de digitação (`ELE-GER-05`; BE, cálcio ionizado, fósforo):** falta o documento de cada aparelho.
      - **Continuam ocultos:** Plasma-Lyte 148 e o fator 27,2 do cloreto (pergunta 1).
      - Interpretação, sem decisão: liberar um módulo sem o complemento cuja referência falta exigiria ocultar o complemento, o que é versão nova. Não foi decidido; cabe ao @po da mãe com o dono.
    - (f) **Fechamento técnico e operação:**
      - **gate final do @qa** (`*qa-gate`) na versão a assinar (1.2.2), sem achado high;
      - execução [Dono/@qa], com a página montada, do spec autenticado dormente (AC24 b da mãe e os 2 testes da diluição ligada desta story);
      - **runbook ativo em `docs/runbooks/`**, que hoje não existe; o 09 §6 propõe `docs/runbooks/reposicao-eletrolitica-suspensao.md`;
      - **confirmação explícita do dono para produção** (invariante 6), com push e deploy só pelo @devops.

### Grupo H. Tempo de infusão do cálcio

23. **Texto de tempo de infusão do cálcio 10% IV.** Dado o resultado `ok` do cálcio (hipocalcemia, dose dentro da faixa) com **gluconato de cálcio 10%, em cão ou gato**, ou com **cloreto de cálcio 10% em cão**, então o cartão mostra, literalmente: "Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente." (fonte declarada pelo dono: BSAVA *Small Animal Formulary*, Part A, 10ª ed., p. 60; "Sim mantém o mesmo tempo e fonte para ambos os casos" e, para o cloreto em cão, resposta 10: "mesmo texto é mesma referência"); `ruleId` `ELE-CA-08`; no 01 §6, estado **`aprovado (texto do dono, 2026-12-03)`** (o texto é do dono, como o `TXT-P-03`; confirmado pelo @po); o texto **não aparece** em `blocked` (inclusive cloreto no gato, `ELE_CA_PRODUTO_PENDENTE`); **o aviso `TXT-CA-07` ("Monitorização eletrocardiográfica na administração IV.", `ELE_CA_AVISO_ECG`) sai do cartão do cálcio** em todos os estados (decisão de 2026-12-04: "Deixa o só o texto do bsava"; revogação 2): o motor deixa de devolvê-lo, a apresentação deixa de exportá-lo como texto de tela e o 01 o marca revogado; os demais avisos do `ELE-CA-05` continuam. *Origem:* material §6; decisões do dono sobre o tempo de infusão; resposta 10; decisão de 2026-12-04 (item 1); AC37 (a).

### Grupo I. K⁺ do fosfato no teto e diluição (decisões posteriores do dono)

24. **K⁺ do fosfato de potássio no teto de 0,5 mEq/kg/h (aba de potássio).** Dado o módulo de potássio, então: (a) a aba ganha a pergunta **"O paciente recebe fosfato de potássio?"**, **sem resposta pré-marcada** e de resposta obrigatória (resposta 11 da rodada final), com as opções **"Não"**, **"Sim, fosfato de potássio VMG"** e **"Sim, outro produto ou concentração não identificada"** (a terceira vem do material §2: "Se houver fosfato de potássio em uso, sinalizar o total de K⁺ como incompleto até identificar a concentração"); sem resposta, `ELE_ENTRADA_INVALIDA` com o campo indicado; (b) com **"Sim, fosfato de potássio VMG"**, a aba pede a **taxa do fosfato em mmol/h** (a mesma unidade da taxa absoluta do cartão do fósforo) `[DECISÃO DE DESENHO @po]`, obrigatória, positiva; o K⁺ do fosfato em mEq/h = taxa ÷ 1,1 × 2; (c) o veredito do teto passa a ser **(KCl da faixa + K⁺ do fluido-base) × vazão ÷ 1000 + K⁺ do fosfato (mEq/h) > 0,5 × peso**, estrito, antes de qualquer arredondamento, em aritmética exata (forma sem divisão nas Dev Notes); acima do teto, o bloqueio é o mesmo `ELE_K_ACIMA_TETO`, sem números (resposta 4 da rodada final); (d) no `ok`, o resultado mantém as linhas atuais (que descrevem a bolsa) e acrescenta **K⁺ do fosfato (mEq/h)** e **K⁺ total com o fosfato (mEq/kg/h)**, **3 casas truncadas** `[DECISÃO DE DESENHO @po]`; (e) com **"Sim, outro produto…"**, a taxa não é pedida, o veredito usa só a bolsa e o resultado mostra o aviso **"total de K⁺ incompleto até identificar a concentração do fosfato"** (palavras do material, `proposta — PENDENTE`); (f) com **"Não"**, o resultado é idêntico ao da `eletrolitos-1.1.0`; (g) em todos os casos o aviso `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` continua, com o `TXT-K-09` novo "Outras infusões simultâneas não estão somadas ao K total."; (h) o aviso de concentração > 60 mEq/L não muda (só KCl + fluido-base); (i) a aba de potássio **não lê** a aba de fósforo (sem estado compartilhado entre abas): o veterinário informa a taxa `[DECISÃO DE DESENHO @po]`; (j) `ruleId` `ELE-K-10`; `ELE-K-06` atualizado no 01. *Origem:* resposta 5 ("entra na soma"); decisão "K⁺ do fosfato no teto do potássio" (forma a); material §2; seção "Revogações".
25. **Diluição do fosfato (volume final opcional).** Dado o resultado `ok` do fósforo com o produto VMG escolhido, então: (a) há um campo **opcional** "Volume final após diluição (mL)"; vazio = sem diluição (resultado do AC3); (b) preenchido, o motor devolve a **concentração após a diluição (mmol de fosfato/mL)** = total em mmol ÷ volume final, **3 casas truncadas** `[DECISÃO DE DESENHO @po]`, e a **taxa ajustada (mL/h)** = taxa em mmol/h ÷ concentração diluída (equivale a volume final ÷ 6 h), 2 casas truncadas; o volume total do produto a aspirar (AC3 a) continua exibido; (c) **volume final menor que o volume total do produto** (comparação exata com o volume não truncado) é **entrada inválida** (`ELE_ENTRADA_INVALIDA` no campo, sem número) `[DECISÃO DE DESENHO @po; leitura do agente: "não existe diluição que reduza o volume"]`; igual é aceito; zero, negativo e malformado são recusados; (d) a tela **não** diz quando diluir, com qual diluente nem para qual volume; (e) caso de referência do dono: volume do produto 5 mL, volume final 20 mL → concentração 0,275 mmol/mL e taxa 3,33 mL/h (6 h). `ruleId` `ELE-P-08`. **Atualização do @po (2026-12-04; DOC-ELE-07).** O campo único de (a) passou a **dois campos ligados**: "Volume final total após diluição (mL)" e "Volume de diluente adicionado (mL)". Vale volume final = volume exato do produto + diluente, e editar um recalcula o outro; o que vai ao motor é só o lado editado por último. **Diluente 0, ou os dois vazios, = sem diluição** (resultado do AC3). O "zero … recusado" de (c) vale para o volume final digitado, não para o diluente. Diluente negativo ou malformado é inválido. Isso aplica ao fosfato a decisão "Diluição — dois campos ligados" (leitura do agente adotada pelo @po: "vale para o fosfato e para cada dose do bicarbonato, por ser o mesmo mecanismo"), e a resposta "1 sim" ("Diluente zero…") ao diluente 0. Está implementado na 1.2.0/1.2.1 (golden DL06–DL09). *Origem:* resposta 4 ("diluição se houver necessidade e cálculo em Ml / hora ajustando o cálculo pela concentração após diluição"); "Diluição — decisão do dono"; "Diluição — dois campos ligados, decisão do dono"; "Diluente zero…" item 1.
26. **Diluição de cada dose do bicarbonato (reescrito pelo @po em 2026-12-04 com a decisão final do dono; DOC-ELE-07).** Dado o resultado `ok` do bicarbonato (AC7), então:
    - (a) **para cada dose indicada, 25% e 50%, há dois campos opcionais ligados:** "volume final total após diluição (mL)" e "volume de diluente adicionado (mL)". O rótulo não cita diluente específico.
    - (b) **o volume final é a soma do volume exato da dose (mL da solução a 8,4%, AC7) com o diluente**. Editar um campo recalcula o outro na hora. Casos do dono, com dose de 5 mL: total 20 → diluente 15; diluente 10 → total 15; total 12 → diluente 7. O campo recalculado mostra 2 casas truncadas. Só o lado editado por último vai ao motor, que monta o volume final exato. O usuário **não digita o volume aspirado**; a ferramenta o calcula.
    - (c) **diluente 0, ou os dois campos vazios, = sem diluição**: resultado idêntico ao sem diluição e sem linha diluída (HD07, HD09).
    - (d) com diluição, a tela mostra, para aquela dose, o **volume a administrar** (o volume final) e a **concentração após a diluição em mEq/mL** = mEq da dose ÷ volume final exato, 3 casas truncadas (decisão 9). **Nenhuma taxa de infusão.**
    - (e) **volume final menor que o volume exato da dose é entrada inválida** (`ELE_ENTRADA_INVALIDA` no campo, sem número). Igual é aceito (HD03, HD11). Diluente negativo ou malformado também é inválido (AC25 c e decisão 10).
    - (f) **o total (100%) não tem diluição** (leitura do agente adotada: "o total não é dose").
    - (g) a tela **não** diz quando diluir, com qual diluente nem para qual volume (Restrições).
    - (h) `ruleId` `ELE-HC-07`. Golden HD01–HD11.
    - *Implementação:* `eletrolitos-1.2.0` e 1.2.1. O QA confirmou DIL-ELE-01 resolvido e as ligações testadas por comportamento (TEST-ELE-08, iteração 2 do `*apply-qa-fixes`).
    - *Origem:* resposta 7 ("ajusta o cálculo pela Diluição qdo necessário"); material, seções "Diluição do bicarbonato — decisão do dono" ("A diluição deve ser informada para cada uma das faixas de dose do bicarbonato 25% 50% indicados"), "Diluição do bicarbonato — correção do dono" ("O volume aspirado será calculado pela ferramenta…"), "Diluição — dois campos ligados, decisão do dono" ("Se mexe em um mexe no outro tb…") e "Diluente zero…" ("1 sim").
    - *Pendente com o dono, sem bloquear:* a linha "volume a administrar" (AC22, item 4).

## Golden candidatos (não assinados)

"M" = vem do material ou das respostas do dono; "S" = entrada ou fronteira derivada pelo @sm ou pelo @po, que **não vem do material** (exercita os números dele). Valores recalculados pelo @po em aritmética racional; o @qa refaz de forma independente. Exibição = truncada (resposta 6) nas casas do AC correspondente.

**Solução-base** (AC1, AC2, AC12)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-F01 | Cloreto de sódio 0,9% (Fresenius Kabi Brasil) | campo = 0 (zero explícito aceito) | M |
| ELE-G-F02 | Glicose 5% em água (Fresenius Kabi Brasil) | campo = 0 | M |
| ELE-G-F03 | Glicofisiológica (Fresenius Kabi Brasil) | campo = 0 | M |
| ELE-G-F04 | Ringer simples (Fresenius Kabi Brasil) | campo = 4,0; resultado igual a digitar 4 | M |
| ELE-G-F05 | Ringer com lactato (Fresenius Kabi Brasil) | campo = 4,0 | M |
| ELE-G-F06 | Plasma-Lyte 148 (Baxter) | **sem entrada na lista** (bloqueado, pergunta 1) | M |
| ELE-G-F07 | digitado 5 | calcula sem pedido de conferência (**1.2.2:** mesma saída; regra `ELE-K-06`, não mais `ELE-GER-05`) | **1.2.2:** S (valor) + revogação 3 (até a 1.2.1: M (limite) + S) |
| ELE-G-F08 | digitado 5,1 sem marcar / marcando | **1.2.2:** calcula sem pedido de conferência e sem caixa; marcado e desmarcado dão o mesmo resultado; "suplementada" não aparece (até a 1.2.1: sem cálculo e pedido de conferência sem marcar; cálculo com a marcação) | M (revogação 3, 2026-12-04) + S (valor) |
| ELE-G-F09 | digitado −0,1 | recusado (`ELE_ENTRADA_INVALIDA`) | M (regra) + S (valor) |

**Fosfato em mL, K⁺ e diluição** (AC3, AC4, AC25)

| ID | Entrada | Esperado (exato · exibido) | Origem |
|---|---|---|---|
| ELE-G-PM01 | conversão: 2,2 mmol, VMG | 2 mL · **2,00 mL**; K⁺ 4 mEq · **4,000 mEq** | M |
| ELE-G-PM02 | P01 (P 1,4; 10 kg) sem produto | só mmol (P01 inalterado); sem mL, sem K⁺ | M |
| ELE-G-PM03 | P01 com VMG (total 1,2 mmol; 0,2 mmol/h) | mL 1,0909… · 1,09; mL/h 0,181818… · 0,18; K⁺ 2,181818… · 2,181 mEq; K⁺/h 0,363636… · 0,363 mEq/h | S (derivado do P01) |
| ELE-G-PM04 | P05 (P 1,0; 4,2 kg; total 0,504; 0,084 mmol/h) com VMG | mL 0,4581818… · 0,45; mL/h 0,0763636… · 0,07; K⁺ 0,9163636… · 0,916; K⁺/h 0,1527272… · 0,152; **a divisão exige aritmética exata** | S (derivado do P05) |
| ELE-G-PM05 | P06 (P 0,8; 25 kg; total 3; 0,5 mmol/h) com VMG | mL 2,727272… · 2,72; mL/h 0,454545… · 0,45; K⁺ 5,454545… · 5,454; K⁺/h 0,909090… · 0,909 | S (derivado do P06) |
| ELE-G-PM06 | propriedade | "2 mEq/mL" nunca é lido como mmol/mL (mutação) | M (alerta do §2) |
| ELE-G-DL01 | diluição: volume do produto 5 mL (5,5 mmol), volume final 20 mL, 6 h | concentração 0,275 · **0,275 mmol/mL**; taxa 3,333… · **3,33 mL/h** | M (5 e 20 mL) + S (6 h e 5,5 mmol, derivados do ELE-P-02 e do 1,1) |
| ELE-G-DL02 | PM04 com volume final 20 mL | concentração 0,0252 · 0,025 mmol/mL; taxa 3,333… · 3,33 mL/h; volume a aspirar 0,45 mL | S |
| ELE-G-DL03 | PM04 com volume final 0,4 mL | `ELE_ENTRADA_INVALIDA` no volume final (menor que 0,4581…), sem número | S (regra: AC25 c) |
| ELE-G-DL04 | PM04 com volume final 0,46 mL | concentração 1,0956521… · 1,095; taxa 0,076666… · 0,07 mL/h | S (borda logo acima do volume exato) |
| ELE-G-DL05 | volume final vazio | igual ao PM04 (sem diluição) | S |
| ELE-G-DL06 | P01 com VMG (volume exato 1,0909… mL), diluente 0 no comando | igual ao PM03; sem diluição | M (diluente 0 = sem diluição, "1 sim") + S (derivado do P01) |
| ELE-G-DL07 | P01 com VMG, diluente 10 mL no comando (volume final exato 11,0909… mL) | 0,108 mmol/mL; 1,84 mL/h | S (derivado do P01) |
| ELE-G-DL08 | PM04 com diluente 10 mL no comando (volume final exato 10,4581… mL) | 0,048 mmol/mL; 1,74 mL/h | S (derivado do PM04) |
| ELE-G-DL09 | P 1,0; 11 kg; VMG (total 1,32 mmol; 1,2 mL) com volume final 1,2 mL | 1,100 mmol/mL; 0,20 mL/h (igual é aceito) | S (borda) |

DL06–DL09 entraram na `eletrolitos-1.2.1` (`*apply-qa-fixes`). Os valores foram transcritos do 04 e recontados pelo @qa com oráculo próprio (iteração 2, 0 divergência).

**K⁺ do fosfato no teto** (AC24; entradas da mãe: K⁺ sérico, 10 kg, 50 mL/h, frasco 250 mL, KCl 2,56 mEq/mL, fluido-base 0)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-KF01 | K02 (2,3) + "Não" | idêntico ao K02 (0,3 mEq/kg/h); aviso `TXT-K-09` novo | S (derivado do K02) |
| ELE-G-KF02 | K02 + VMG 0,2 mmol/h | K⁺ do fosfato 0,363636… · 0,363 mEq/h; total 0,3363636… · 0,336 mEq/kg/h; `ok` | S |
| ELE-G-KF03 | K01 (1,9; bolsa 0,4 mEq/kg/h) + VMG 0,55 mmol/h | K⁺ do fosfato 1 mEq/h; total **exatamente 0,5** → `ok` (igual ao teto não excede), 0,500 | S (borda) |
| ELE-G-KF04 | K01 + VMG 0,56 mmol/h | total 0,5018… > 0,5 → `blocked` `ELE_K_ACIMA_TETO`, sem números | S (borda) |
| ELE-G-KF05 | K02 + "Sim, outro produto…" | valores do K02 + aviso de total de K⁺ incompleto; sem número de K⁺ do fosfato | M (material §2) + S (entradas) |
| ELE-G-KF06 | K02 sem resposta | `ELE_ENTRADA_INVALIDA` (pergunta obrigatória) | M (resposta 11 da rodada final) |
| ELE-G-KF07 | K02 + VMG sem taxa / taxa 0 | `ELE_ENTRADA_INVALIDA` no campo da taxa | S |

**Cálcio elementar** (AC5, AC6)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-CE01 | gluconato 10%, cão, 2 kg × 1,0 mL/kg = 2 mL | **18,60 mg** (2 × 9,3) | M (volume e mg) + S (entradas) |
| ELE-G-CE02 | cloreto 10%, cão, 20 kg × 0,10 mL/kg = 2 mL | **bloqueado (pergunta 1):** sem mg; quando liberado, 54,40 mg | M (valor) + S (entradas) |
| ELE-G-CE03 | cloreto 10%, gato | `blocked` `ELE_CA_PRODUTO_PENDENTE`; nenhum mg | `HOMOL-001` |
| ELE-G-CE04 | gluconato 10%, cão, 2,3 kg × 1,15 mL/kg = 2,645 mL (exibido 2,64) | mg do volume exato 24,5985 · **24,59** (do exibido seria 24,55: mutação) | S (resposta 6) |
| ELE-G-CE05 | C01 (gluconato, cão, 10 kg, 0,5 mL/kg = 5 mL) | 46,5 · 46,50 mg | S (derivado do C01) |

**NaHCO₃ em mL** (AC7)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-BM01 | conversão de 5 mEq | **5,00 mL**, rótulo "Volume a aspirar da solução a 8,4%" | M |
| ELE-G-BM02 | B01 (BE −10; 10 kg) | faixa 7,50 mL a 15,00 mL (linha da faixa); total **30,00 mL** em linha própria, rotulado total e não dose | M (regra de 2026-12-04) + S (derivado do B01) |
| ELE-G-BM03 | B04 (BE −0,1; 10 kg; 0,075, 0,15 e 0,3 mEq) | faixa 0,07 mL a 0,15 mL; total 0,30 mL (os mEq continuam "0,1", "0,2" e "0,3", arredondados pela regra da mãe: divergência de exibição registrada para o dono no AC22) | S (derivado do B04) |
| ELE-G-BM04 | B07 (BE +10) e B06 (BE 0) | `blocked`; nenhum mL | `HOMOL-001` |

**Faixas, BE e fósforo** (AC8 a AC12)

| ID | Campo e entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-FX01 | BE −30 | dentro da faixa, calcula sem confirmação | M (limite) |
| ELE-G-FX02 | BE +30 | sem confirmação; motor bloqueia `ELE_HC_BE_NAO_NEGATIVO` | M |
| ELE-G-FX03 | BE −31 sem marcar / marcando | sem cálculo, pede conferência do método e da unidade / calcula (déficit 31) | M (regra) + S (valor) |
| ELE-G-FX04 | BE −0,1 (caso B04) | aceito; calcula | M (resposta 4 aos pontos) |
| ELE-G-FX05 | BE −0,05 | recusado, pede uma casa | M (resposta 2) + S (valor) |
| ELE-G-FX06 | BE −0,0000001 (UX-ELE-03) | recusado, pede uma casa; não chega ao motor | QA + resposta 2 |
| ELE-G-FX07 | iCa 0,25 e 2,50 | sem confirmação | M (limites) |
| ELE-G-FX08 | iCa 0,24 e 2,51 | pede confirmação; dica sobre mg/dL | M (regra) + S (valores) |
| ELE-G-FX09 | P 0,2 e 16,1 | sem confirmação | M (limites) |
| ELE-G-FX10 | P 16,2 | pede confirmação | M (regra) + S (valor) |
| ELE-G-FX11 | P ">16,1" | recusado, sem cálculo, pede correção; 16,1 nunca usado | M (resposta 3) |
| ELE-G-FX12 | P "<0,2" | recusado, sem cálculo, pede correção | M (resposta 3) |
| ELE-G-FX13 | BE −31 marcado, depois mudado para −32 | marcação desfeita; pede confirmação de novo | S (AC8 d) |

**Tempo de infusão** (AC23)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-TX01 | cão, gluconato 10%, dose na faixa | `ok` com o texto literal de 10–20 minutos; **sem** `TXT-CA-07` | M |
| ELE-G-TX02 | gato, gluconato 10%, dose na faixa | `ok` com o mesmo texto; sem `TXT-CA-07` | M |
| ELE-G-TX03 | cão, cloreto 10%, dose na faixa | `ok` **com** o mesmo texto; sem `TXT-CA-07` | M (resposta 10; decisão de 2026-12-04) |
| ELE-G-TX04 | gato, cloreto 10% | `blocked`, sem texto | `HOMOL-001` |
| ELE-G-TX05 | cão, gluconato, dose fora da faixa | `blocked`, sem texto | `HOMOL-001` |
| ELE-G-TX06 | propriedade, todos os golden do cálcio | "Monitorização eletrocardiográfica na administração IV" nunca aparece; `ELE_CA_AVISO_ECG` nunca é devolvido | M (decisão de 2026-12-04) |

**Diluição das doses do bicarbonato** (AC26; transcritos do 04, recontados pelo @qa nas iterações 1 e 2)

| ID | Entrada | Esperado | Origem |
|---|---|---|---|
| ELE-G-HD01 | B01 (BE −10; 10 kg), dose de 25% (7,5 mEq; 7,50 mL), volume final 20 mL | volume a administrar 20,00 mL a 0,375 mEq/mL | M (correção do dono) + S (derivado do B01) |
| ELE-G-HD02 | B01, dose de 50% (15 mEq; 15,00 mL), volume final 30 mL | 30,00 mL a 0,500 mEq/mL | S |
| ELE-G-HD03 | B01, dose de 25%, volume final 7,5 mL (igual à dose) | 7,50 mL a 1,000 mEq/mL | S (borda: igual é aceito) |
| ELE-G-HD04 | B01, dose de 25%, volume final 7,4 mL | `ELE_ENTRADA_INVALIDA` em `volumeFinalDose25Ml`, sem número | M (menor é inválido) + S (valor) |
| ELE-G-HD05 | B04 (BE −0,1; 10 kg), dose de 25% (0,075 mEq), volume final 1 mL | 1,00 mL a 0,075 mEq/mL | S |
| ELE-G-HD06 | B04, dose de 50% (0,15 mEq), volume final 0,14 mL | `ELE_ENTRADA_INVALIDA` em `volumeFinalDose50Ml`, sem número | S |
| ELE-G-HD07 | B01 com os dois volumes finais vazios | igual ao B01; sem linha de diluição | M (vazio = sem diluição) |
| ELE-G-HD08 | B05 (BE −7,5; 3,3 kg), dose de 25% (1,85625 mEq), volume final 3 mL | 3,00 mL a 0,618 mEq/mL | S |
| ELE-G-HD09 | B05, dose de 25%, diluente 0 no comando | igual ao B05; sem linha de diluição | M ("1 sim") + S (derivado do B05) |
| ELE-G-HD10 | B05, dose de 25%, diluente 0,1 mL no comando (volume final exato 1,95625 mL) | 1,95 mL a 0,948 mEq/mL | S |
| ELE-G-HD11 | B05, dose de 25%, volume final 1,85625 mL (igual à dose) | 1,85 mL a 1,000 mEq/mL | S (borda) |

**Total: 70 golden candidatos** na `eletrolitos-1.2.1`, somados aos **88 da mãe** (K 34, B 10, C 29, P 8, I 7): F 9, PM 6, DL 9, KF 7, CE 5, BM 4, FX 13, TX 6, HD 11. F06 e CE02 só provam a ausência do que depende da pergunta 1. A contagem é a do 04 e da fixture e foi conferida pelo @qa (iteração 2). Correções de contagem desta revisão (DOC-ELE-07):
- o texto antigo dizia "57", mas a tabela somava 55 (63 com HD01–HD08 da 1.2.0);
- a 1.2.1 acrescentou DL06–DL09 e HD09–HD11;
- o PM05 tem também K⁺/h **0,909 mEq/h** (`PARA-O-DONO.md`; conferido pelo @qa).

Na **1.2.2** a contagem continua 70: F07 e F08 são reescritos (revogação 3) e nenhum ID entra ou sai.

## Decisões

| # | Decisão | Quem decide | Registro |
|---|---|---|---|
| `[AUTO-DECISION]` 1 | Nome do arquivo no padrão `ITER-002.1.*` | @sm | Este arquivo |
| `[AUTO-DECISION]` 2 | Uma story só, com bloqueio por AC → **confirmada pelo @po**: com as respostas, 21 dos 26 ACs técnicos estão liberados; dividir criaria duas stories sobre os mesmos arquivos e os mesmos golden | @sm; @po confirmou | Change Log 0.4.0 |
| `[AUTO-DECISION]` 3 | `ruleId`s `ELE-K-09` (lista), `ELE-K-10` (fosfato no teto), `ELE-P-06` (mL e mL/h), `ELE-P-07` (K⁺ do fosfato no cartão), `ELE-P-08` (diluição do fosfato), `ELE-CA-07` (Ca elementar), `ELE-CA-08` (tempo de infusão), `ELE-HC-06` (mL de NaHCO₃), `ELE-HC-07` (diluição do bicarbonato; reservado na v0.4.0, em uso desde a 1.2.0, AC26), `ELE-GER-05` (faixas e confirmação); versão **`eletrolitos-1.2.0`** | @sm; @po confirmou; @dev confere no 01 | AC15, AC19 |
| `[AUTO-DECISION]` 4 | Escolher uma solução só preenche o campo; editar à mão limpa a escolha | @sm; @po confirmou | AC2 |
| `[AUTO-DECISION]` 5 | Seletor de produto do fosfato opcional (sem escolha = só mmol) | @sm; @po confirmou (material §2; resposta 4) | AC3 |
| `[AUTO-DECISION]` 6 | Entradas "S" dos golden são sugestões e não vêm do material | @sm e @po | Golden candidatos |
| `[AUTO-DECISION]` 7 | Estado do texto de infusão no 01: `aprovado (texto do dono, 2026-12-03)` | @sm; @po confirmou (texto escrito pelo dono) | AC23 |
| `[DECISÃO DE DESENHO @po]` 8 | **Unidade da taxa do fosfato na aba de potássio: mmol/h.** Razões: é a taxa absoluta que o cartão do fósforo já mostra; não depende da diluição (com mL/h, a mesma infusão diluída daria outro número e exigiria o volume final na aba de potássio); evita confundir mL/h da bomba com mL/h do produto. O modelo mais completo do requisito bruto da `HOMOL-001.1` (§5: volume do produto, volume final e vazão da bomba) fica para ela | @po; dono confirma ou troca no AC22 | AC24 |
| `[DECISÃO DE DESENHO @po]` 9 | **Casas de exibição dos valores novos, todas truncadas (resposta 6):** volumes e taxas em mL e mL/h, **2 casas** (como o volume do cálcio e o mL de KCl); mg de Ca elementar, **2 casas**; K⁺ em mEq, mEq/h e mEq/kg/h, **3 casas** (como as doses do potássio); concentração após diluição, **3 casas** (valores como 0,0252 mmol/mL perderiam a informação com 2). O dono confirma o formato na assinatura do 04, como o @qa pediu para os formatos da mãe | @po; dono confirma no AC22 | AC3–AC5, AC7, AC24, AC25 |
| `[DECISÃO DE DESENHO @po]` 10 | **Volume final menor que o volume do produto = entrada inválida** (leitura do agente adotada; é impossibilidade física, não regra clínica); igual é aceito | @po | AC25 c |
| `[DECISÃO DE DESENHO @po]` 11 | Limites das faixas **inclusivos**; marcação de confirmação desfeita quando o valor muda; aba de potássio não lê a de fósforo | @po; dono confirma no AC22 | AC8, AC24 i |
| `[DECISÃO DE DESENHO @po]` 12 | Terceira opção "Sim, outro produto ou concentração não identificada" na aba de potássio, para cumprir o material §2 (total de K⁺ incompleto) sem supor que todo fosfato de potássio é o VMG | @po (origem: material §2, adotado) | AC24 a, e |
| `[DECISÃO DE DESENHO @po]` 13 | Manter o código `ELE_K_AVISO_INFUSOES_NAO_SOMADAS` e mudar só o texto (`TXT-K-09`), para não alterar os 24 golden `ok` do potássio além da entrada nova | @po | AC15 d, AC24 g |
| `[DECISÃO DE DESENHO @po]` 14 | **K⁺ do fluido-base negativo continua entrada inválida** depois da revogação 3. É impossibilidade física, não regra clínica; já era D-T1a e `ELE-K-06` da mãe. O material registra a mesma leitura como interpretação ("valor negativo continua sendo entrada inválida (leitura do agente: impossibilidade física)") | @po; dono pode trocar no AC22 | AC12 c; F09, I05 |
| `[DECISÃO DE DESENHO @po]` 15 | **Versão `eletrolitos-1.2.2` (patch)** para a revogação 3. Muda uma regra do leitor (`ELE-GER-05`), retira um texto de tela (`TXT-GER-11`) e muda o esperado de um golden (F08), mas nenhum valor do motor muda e nenhuma regra clínica nova entra. **F07 e F08 são reescritos com os mesmos IDs**, sem ID novo, para a diferença ficar visível ao dono na confirmação do AC22 (item 1) | @po (D-versão e AC11 da mãe) | AC12, AC15 b, AC22 |
| `[DECISÃO DE DESENHO @po]` 16 | **Onda D executada na story-mãe `HOMOL-001`** (ou na `HOMOL-001.3`, se a mãe fechar sem ela), não nesta. Motivos: os ACs da reativação (25 a 31 e 37 c) e o guardrail AC28 são da mãe; esta story declara em Restrições que "não abre a Onda D"; a mãe reservou o ID `HOMOL-001.3` para isso | @po | Dependências; AC22 |

## Fora de escopo

- ~~Diluição do bicarbonato até a pergunta 2~~ **Saiu do Fora de escopo em 2026-12-04:** o AC26 foi implementado com a decisão final do dono (dois campos ligados por dose).
- **Faixa ou teto de digitação do K⁺ do fluido-base** (revogação 3, decisão do dono de 2026-12-04).
- **Assinatura "Desenvolvido por Anderflow Labs"** (link anderflow.com, rodapé e área logada; pedido do dono de 2026-12-04). Exige story própria, a redigir pelo @sm. Não é da `HOMOL-001` nem desta.
- **Qualquer regra de diluição** (quando diluir, diluente, proporção, concentração-alvo).
- **Cardiotoxicidade por hipercalemia (cálcio):** escopo novo, sem story (resposta 5 aos pontos em aberto).
- **Cloreto de cálcio 27,2 mg/mL e Plasma-Lyte 148 por marca:** ocultos até a referência completa (AC6 e AC2 b): bloqueados, não excluídos.
- **Soma do K⁺ de outras infusões, meta hídrica e vazão da bomba** (`HOMOL-001.1`).
- **Onda D** da `HOMOL-001` (reativação, `VetOnlyGate`, sitemap, termo, runbook, canal de incidente e plantão: item 8) e `HOMOL-001.3`.
- **Magnésio, Fluidoterapia, Dieta renal.** Cloreto de cálcio no gato; reposição subsequente e infusão contínua de cálcio.
- **Marcação formal das assinaturas, das aprovações e da conferência das fontes, e o termo** (da `HOMOL-001`, Onda D). O aviso de 60 mEq/L deixou de precisar de marca de fonte: é decisão clínica do dono desde 2026-12-04. A declaração do dono de 2026-12-04 está registrada no AC22. Os **dois formatos de exibição da mãe** (cálcio "5,00 mL"; total do bicarbonato com 1 casa) aparecem nos 88 casos que o dono declarou assinados sobre a 1.2.1. A marcação formal segue o AC22, itens 1 e 2.
- Bryant: nenhuma regra nova do bicarbonato; referência por capítulo e seção, aceita pelo dono em 2026-12-04 (AC14 e "Decisões do dono de 2026-12-04").
- Dados de paciente, persistência, exportação, integração com o Lab, banco, migrations, Edge Functions, deploy, telemetria.
- Qualquer número, texto clínico, fonte ou referência que o material e as respostas não tragam.

## CodeRabbit Integration

> **CodeRabbit Integration**: habilitado em `core-config.yaml`, **indisponível neste ambiente** (a CLI só roda em WSL). Revisão manual do @qa em QA Results, como na `HOMOL-001`, com foco em: origem de cada número e texto, nada exibido sem produto escolhido, aritmética exata (divisão por 1,1 e por volume final; teto com o fosfato), `blocked` sem número, golden candidatos iguais ao motor, testes de ausência (27,2, Plasma-Lyte, diluição, tempo de infusão), contenção e privacidade, guardrails não enfraquecidos.

**Story Type Analysis**
- **Primary Type**: Clinical governance / motor clínico puro (conversões, teto e faixas) + Frontend.
- **Secondary Type(s)**: Documentation (artefatos 01–09), Accessibility (seletores, confirmação, campo opcional), Security/Privacy (nada persiste).
- **Complexity**: M/L.

**Specialized Agents**
- Primário: @dev (pre-commit), @qa (suíte, mutações, gate).
- Consulta: @ux-design-expert (textos propostos e confirmação), @analyst (registro de fontes), @architect (divisão exata, se mudar o desenho de `decimal-exato.ts`), **dono** (perguntas e assinatura). @devops só para push/PR, com confirmação do dono.

**Quality Gates (manuais)**
- [x] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada AC; golden regenerados pelo motor; diff vazio nas áreas protegidas.
- [ ] Pre-PR (@devops): `build`, `check:predeploy`, mutações do AC21, ausência de PII.
- [ ] Pre-Deployment: não se aplica (sem deploy; invariante 6).

**Self-Healing Configuration**: @dev light, máximo de 2 iterações, filtro CRITICAL; sem CLI, o equivalente é o QA Loop do @qa (máx. 5).

**Focus Areas**: nenhuma regra inventada; produto escolhido antes de qualquer mL, mg ou K⁺; teto com o fosfato em aritmética exata; `blocked` sem número; textos `proposta — PENDENTE` até aprovação; página contida.

## Tasks / Subtasks

> Ordem de execução do @dev. Tarefa bloqueada não começa.

- [x] **H0. Triagem (@dev).** Ler a Matriz de bloqueio, as duas revogações e as decisões 8 a 13; nada de código dos ACs bloqueados (AC2 b, AC6, AC26).
- [x] **H1. Registro de fontes (AC14).** 02 e 06 com as linhas novas, forma "DECLARADA pelo dono"; nada de `CONFERIDA`; referência incompleta fora. (@analyst + @dev)
- [x] **H2. Versão e aritmética (AC15 b, c).** `eletrolitos-1.2.0`; divisão exata (ou comparação cruzada) e truncamento em `decimal-exato.ts`, com testes diretos e piso mantido.
- [x] **H3. Solução-base (AC1, AC2 a, c–e).** Rótulo, constante das cinco soluções, seletor sem escolha, "escolher = digitar".
- [x] **H4. Entradas (AC8 a AC12).** BE com uma casa e recusa; fósforo com sinal recusado; faixas exatas e inclusivas; confirmação "conferi o valor e a unidade" desfeita ao mudar o valor.
- [x] **H5. Fosfato (AC3, AC4, AC25).** Produto VMG, mL e mL/h, K⁺ no cartão, volume final opcional e sua validação.
- [x] **H6. Potássio com fosfato (AC24).** Pergunta obrigatória, taxa em mmol/h, veredito exato, linhas novas, aviso de total incompleto, `TXT-K-09` novo; os 34 golden da mãe com "Não".
- [x] **H7. Cálcio (AC5, AC23).** mg do gluconato pelo volume exato; texto de infusão para gluconato (cão e gato) e cloreto em cão; `TXT-CA-07`/`ELE_CA_AVISO_ECG` removidos (revogação 2). AC6 fica oculto.
- [x] **H8. Bicarbonato (AC7).** Sempre 8,4%; mL da faixa de 25% a 50% e mL do total em linhas separadas e identificadas (total não é dose); sem campo de diluição (AC26).
- [x] **H9. Texto do fósforo (AC13).** `TXT-P-02` novo; P02 e P03.
- [x] **H10. Interface e guardrails (AC17, AC18).** Campos, seletores, confirmação, região viva, aviso de responsabilidade, axe; testes de ausência por condição; teste dos documentos.
- [x] **H11. Golden e artefatos (AC15 d, AC16, AC19).** 57 candidatos no 04 e na fixture (`assinado: false`); 88 da mãe atualizados conforme o AC15 (d); regenerar pelo motor; 01 a 09 e `PARA-O-DONO.md`.
- [x] **H12. Gates e mutações (AC20, AC21).** `lint`, `typecheck`, `test`, `build`, mutações, `STATUS.md`, `README.md`, `graphify update .`.
- [ ] **H13. @qa `*qa-gate`.** Iterações 1 e 2: CONCERNS, com as correções aplicadas pelo @dev. Fica aberta até o gate da versão a assinar (R7).
- [ ] **H14. [Dono] (AC22).** Declaração de 2026-12-04 registrada; o que falta está no AC22, itens 1 a 6.

**Rodada de 2026-12-04: decisões do dono (tarefas do @dev para o próximo `*develop`; a Onda D não entra; ver decisão 16).**

- [x] **R1. Retirar a faixa do K⁺ do fluido-base (AC12, revogação 3).**
  - Remover `kFluidoBase` de `FAIXAS_DE_DIGITACAO` (`eletrolitos-produtos.ts:108`).
  - Remover a conferência de faixa e o `kFluidoBaseConfirmado` do leitor (`eletrolitos-form.ts:285`) e do componente (`:370`); remover `foraDaFaixaFluidoBase` e o `TXT-GER-11` (`eletrolitos-form.ts:64-65`).
  - Manter a recusa de negativo (decisão 14), a lista (AC2) e a digitação livre.
  - AC2 (e) passa a provar "valor declarado e não negativo".
  - Nenhum arquivo de `web/src/app/` muda.
- [x] **R2. Versão `eletrolitos-1.2.2` (decisão 15).**
  - `ELETROLITOS_ENGINE_VERSION`; 1.2.1 em `ELETROLITOS_VERSOES_ANTERIORES`, com a nota "aprovação dos textos e assinatura dos casos declaradas pelo dono em 2026-12-04; substituída pela 1.2.2 antes de ir ao ar".
  - Histórico de versões no 01 §0; 04, fixture e 08 com a versão nova.
- [x] **R3. Golden e testes.**
  - F07 e F08 reescritos como na tabela de golden: mesmos IDs, `assinado: false`, recalculados e conferidos pelo motor e pelo leitor com igualdade exata.
  - Ajustar `estados-eletrolitos.ts:74` (o estado de confirmação do potássio deixa de existir) e o spec do axe, se ele exigir esse estado.
  - Ajustar as chamadas com `kFluidoBaseConfirmado` (`eletrolitos-teto-exato.test.ts:62`, `:218`; `eletrolitos-decimal-exato.test.ts:198`) e os testes de F07 e F08 (`homologacao-eletrolitos-1-2.test.ts:222-227`).
  - No teste dos documentos: a linha FX4 deixa de ser vigente (`homologacao-eletrolitos-docs.test.ts:156`, `:485-489`), e o guardrail novo afirma que o `TXT-GER-11` e a faixa "0 a 5" do fluido-base não aparecem no código.
  - Mutação "reintroduzir a faixa do K⁺ do fluido-base": morta.
  - Nenhum outro guardrail enfraquecido; piso de cobertura mantido.
- [x] **R4. Artefatos 01–09 da revogação 3.**
  - 01: `:29`, `:45`, `:77`, `:134`; `TXT-GER-11` marcado **revogado (decisão do dono, 2026-12-04)**.
  - 02: `SRC-ELE-GER-FAIXAS-APARELHOS`, parte do K⁺ marcada revogada.
  - 03: `:14`. 06: FX4 marcada revogada, sem apagar.
  - 05: evidência da suíte e sha256 da 1.2.2.
  - 08 §1: "faixas de digitação" sem o K⁺ do fluido-base.
  - Sem `CONFERIDA` escrito por agente.
- [x] **R5. Documentos com as decisões do dono de 2026-12-04 (sem mudar motor nem texto de tela).**
  - **Aviso de 60 mEq/L** (`ELE-K-08`, `TXT-K-11`): "decisão clínica do dono (2026-12-04, resposta "1 a"), sem fonte bibliográfica" no 01, 02, 03, 06, 08 §1 e `PARA-O-DONO.md`. Sai o "pendente de aprovação clínica", e a pergunta 9 sai da lista como respondida.
  - **Bryant:** 02 e 06 HC1–HC3 com "referência por capítulo e seção aceita pelo dono (2026-12-04); página exata não exigida". O `[PREENCHER — DONO]` da página sai **só** desse campo. A conferência continua "DECLARADA", sem `CONFERIDA`. A resposta à pergunta "ele é referência pra qual cálculo?" vai no `PARA-O-DONO.md`, só com o que o 02 já registra (`ELE-HC-01` a `03`).
  - **Suporte:** 08 e 09 §2 com o e-mail de suporte informado pelo dono (`anderflowlabs@gmail.com`) ao lado do canal público do rodapé (`contato@vetdorim.com.br`). O arranjo entre os dois e a função de quem responde ficam `[PREENCHER — DONO]`; o plantão continua `[PREENCHER — DONO]`. O teste DOC-ELE-09 passa a aceitar **exatamente** esses dois endereços e continua falhando com qualquer outro.
- [x] **R6. `PARA-O-DONO.md` e declaração do dono.**
  - Topo: a 1.2.2 e o que mudou desde a 1.2.1, **destacado** com a lista do AC22, item 1: (i) a (iv) e "não muda". Pedido de confirmação em uma linha.
  - §1: F07 e F08 novos.
  - §2: registrar a aprovação dos textos declarada em 2026-12-04 sobre a 1.2.1, sem trocar o estado no 01 §6 para "aprovado" antes da confirmação do item 1 e da identificação (AC22, item 2).
  - §4: lista renumerada de forma coerente com a seção "Perguntas abertas ao dono" desta story. Saem a 9 (aviso de 60) e a 8 na parte já declarada. Ficam as decisões 8, 9 e 11, "volume a administrar", BM03 (com a explicação nova que o dono pediu), a pergunta 1, a 2, o arranjo do e-mail e o plantão.
  - §5: a forma de assinar não muda.
  - Também: o 04 e a fixture registram a declaração do dono e a data na nota do cabeçalho, sem `assinado: true` e sem identificação (AC22, item 2).
  - `docs/STATUS.md` e `docs/README.md` atualizados; `graphify update .` ao fim.
- [x] **R7. Gates e entrega.** `lint`, `typecheck`, `test` com piso, `build`, `check:migrations`, `ELETROLITOS_ESTADO = 'blocked'`, diff vazio em `web/src/app/` e `supabase/`. Status para Ready for Review e Change Log. Depois, `@qa *qa-gate` na 1.2.2 (iteração 3), cobrindo também TEST-ELE-08, QA-ELE-09 e DOC-ELE-09.

## Dev Notes

- **Mapa do que mexe** (verificado em 2026-12-04): motor `web/src/lib/reposicao-eletrolitica-calculator.ts` (`EntradaPotassio` `:101`, `excedeTetoExato` `:138`, `calcularPotassio` `:146`, `K_AVISOS` `:95`, `CA_AVISOS` `:295`, `calcularFosforoIV` `:431`); parser `web/src/lib/forms/eletrolitos-form.ts` (`readBaseExcessField` `:103`, `exibirBicarbonato` `:267`, `exibirFosforo` `:276`, `exibirVolumeCalcio` `:286`); apresentação `web/src/lib/clinical/eletrolitos-apresentacao.ts` (`TXT-K-09` `:33`, `TXT-CA-07` `:42`, `TXT-UI-11` `:61`); versões `web/src/lib/clinical/eletrolitos-versions.ts:16`; aritmética `web/src/lib/clinical/decimal-exato.ts`; componente `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`.
- **Teto com fosfato sem divisão (AC24 c):** multiplicar os dois lados por 1.100: `(kcl + kBase) × vazão × 1,1 + taxaMmolH × 2.000 > 0,5 × peso × 1.100`, tudo com `multiplicar`/`somar`/`maiorQue` de `decimal-exato.ts`. Borda: K01 (80 mEq/L, 50 mL/h, 10 kg) + 0,55 mmol/h dá igualdade exata (não excede); 0,56 excede.
- **Divisão por 1,1 e por volume final:** o veredito do AC25 c compara `volumeFinal × 1,1` com `totalMmol` (sem divisão). Para exibir, `decimal-exato.ts` precisa de divisão com truncamento em N casas (BigInt: escalar o numerador por 10^N e dividir inteiro); teste direto com 0,504 ÷ 1,1 e 1,2 ÷ 1,1.
- **Catálogo:** sugestão (decisão do @dev/@architect) de um arquivo puro `web/src/lib/clinical/eletrolitos-produtos.ts` (soluções-base, fosfato VMG, gluconato, NaHCO₃ 8,4%), no pacote de hashes do AC25 da mãe e no piso 95/90/100; não importa nada de `web/src/app/`.
- **Arredondamento só na apresentação (plano §4 da mãe):** o motor devolve brutos; a apresentação trunca. Os valores antigos mantêm as regras da mãe (potássio, bicarbonato em mEq, fósforo em mmol).
- **Armadilha de unidade (material §2):** "2 mEq/mL" é K⁺, não fosfato. Duas constantes nomeadas com a unidade.
- **Armadilha de sinal (material §7):** BE −10 = déficit 10; BE positivo não vira déficit. O AC9 não pode regredir `ELE_HC_BE_NAO_NEGATIVO`.
- **Confirmação no parser, não no motor:** a faixa e a marcação são do formulário (o motor não conhece faixas de aparelho); o motor continua recebendo só números válidos.
- **Graphify:** usar grep pelo nome-base além de `graphify affected "calcularPotassio()"`, `"calcularFosforoIV()"` e `"calcularCalcio()"`.

## Testing

- **Unidade (`node:test`):** `homologacao-eletrolitos.test.ts` (57 candidatos e 88 da mãe com igualdade exata; propriedades do AC15 e); `eletrolitos-form.test.ts` (faixas inclusivas, confirmação e seu desfazimento, BE com uma casa, recusa de ">16,1" e "<0,2", K⁺ do fluido-base 0/5/5,1/−0,1, volume final); `eletrolitos-decimal-exato.test.ts` (divisão e truncamento exatos); `eletrolitos-apresentacao.test.ts` (cada texto novo; `TXT-P-02` e `TXT-K-09` novos); `reposicao-eletrolitica-interface.test.ts` (HTML dos estados novos: aviso de responsabilidade, seletores sem escolha, ausência por condição, nenhuma instrução de diluição); `homologacao-eletrolitos-docs.test.ts` (constantes só com linha de fonte no 06).
- **Mutações (@qa, mínimo do AC21)**, registradas uma a uma e revertidas.
- **E2E:** `reposicao-eletrolitica-axe-html.spec.ts` com os estados novos nos dois temas (0 violações); `reposicao-eletrolitica-autenticado.spec.ts` (dormente neste ambiente) com os casos novos; E2E `public` inalterado.
- **Limites declarados:** estados com resultado só se provam no HTML do servidor e nos testes puros; a conferência clínica das fontes e a assinatura são do dono.

## Riscos

- **Produto errado associado ao fator** (1,1 mmol/mL × 2 mEq/mL; 9,3 × 27,2; Plasma-Lyte dos EUA). Mitigação: constante por produto, seletores sem opção inicial, nenhum número sem produto, 27,2 e Plasma-Lyte ocultos, mutações e golden.
- **Unidade da taxa do fosfato na aba de potássio** (decisão 8). Se o veterinário digitar mL/h no campo de mmol/h, a soma sai errada. Mitigação: unidade no rótulo e na dica, com remissão à linha "mmol/h" do cartão do fósforo; o dono confirma no AC22.
- **Teto declarado sem o fosfato.** Mitigação: pergunta obrigatória, terceira opção com total incompleto, mutação "não somar".
- **Diluição lida como recomendação.** Mitigação: campo opcional sem texto de quando ou como diluir; guardrail do AC18 c.
- **Confirmação lida como validação clínica.** Mitigação: o texto diz que a faixa é do aparelho de referência e serve para conferir o valor e a unidade.
- **Divisão em ponto flutuante.** Mitigação: aritmética exata e golden PM04 e DL.
- **Divergência de exibição no bicarbonato** (mEq arredondado pela regra da mãe; mL truncado pela resposta 6: B04 mostra "0,1 mEq" e "0,07 mL"). Mitigação: golden BM03 e confirmação do dono no AC22.
- **Total do bicarbonato em mL lido como dose.** Mitigação: linha própria rotulada "total", separada da faixa; mutação "rotular como dose".
- **ECG sem menção depois da saída do `TXT-CA-07`.** Mitigação: todo `ok` do cálcio recebe o texto do AC23, que traz "Monitorar o ECG, se possível" (golden TX01–TX03 e TX06).
- **Docs da mãe desatualizados pelas revogações.** Mitigação: seção "Revogações", AC19 e remissão do @po na mãe.
- **Prova de interface limitada** (grupos autenticados dormentes). Mitigação: igual à `HOMOL-001`.

## Complexidade

**L** (maior que na v0.3): 26 ACs em 9 grupos, 57 golden candidatos, mudança no veredito do teto do potássio e nos 88 golden da mãe. A regra nova é pequena; o esforço está na aritmética exata, nos golden, nos testes e nos documentos.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-03 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas** (para o @po). Seções 1 a 6 e Artigo IV: PASS (detalhe na v0.3 do Change Log). As ressalvas (0) a (6) do @sm foram tratadas pelo @po na v0.4.0: (0) estado do texto do AC23 confirmado; (1) e (3) resolvidas pelas respostas 2, 4, 6 e 7; (2) mantida (pergunta 1); (4) a soma do K⁺ do fosfato fica nesta story (forma a), com a fronteira da `HOMOL-001.1` registrada; (5) versão e `ruleId`s confirmados; (6) item 9 continua pendente (AC22).

## Validação do PO (`*validate-story-draft`, 2026-12-04)

**Validador:** @po (Pax), modo autônomo · **Decisão: GO, 9/10** · **Confiança:** alta para os ACs liberados.

| # | Critério | Nota | Evidência |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Título lista os complementos, inclusive o teto e a diluição |
| 2 | Descrição completa | 1 | Story, Contexto, estado de partida com linhas conferidas, natureza do material, revogação |
| 3 | ACs testáveis | 1 | 26 ACs com "Dado/Então", origem por AC, 57 golden com valores exatos e exibidos, lista mínima de mutações (AC21) |
| 4 | Escopo bem definido | 1 | Matriz de bloqueio, Fora de escopo, fronteira com a `HOMOL-001.1` |
| 5 | Dependências mapeadas | 1 | `HOMOL-001`, `HOMOL-001.1`, dono (2 perguntas, itens 8 e 9) |
| 6 | Complexidade | 1 | L, com justificativa |
| 7 | Valor de negócio | 1 | Conversões hoje feitas de cabeça; teto passa a contar o fosfato |
| 8 | Riscos | 1 | 11 riscos com mitigação, inclusive os da decisão 8, do total do bicarbonato e da saída do `TXT-CA-07` |
| 9 | Critério de pronto | 1 | AC21 (gates e mutações) e AC22 separado como [Dono] |
| 10 | Alinhamento com a fonte | 0,5 | Cada AC rastreia ao material, às respostas, à mãe ou ao QA. Meio ponto a menos: as duas revogações deixam a story-mãe e os artefatos 01/02/03/04/06 e `PARA-O-DONO.md` com texto vencido até o @dev aplicar o AC19 (registrado, não bloqueante) |

**Executor e gate:** executor @dev, quality gate @qa (diferentes). A tabela da task sugere @architect como gate de código; o projeto usa @qa, como na `HOMOL-001` (aceito). **CodeRabbit:** seção presente, com aviso de indisponibilidade e revisão manual (PASS). **Anti-alucinação:** linhas de código e contagens dos 88 golden conferidas no HEAD `f49070d`; nenhum valor clínico novo; as decisões 8 a 13 são de desenho e estão marcadas. **Interpretações ainda a confirmar:** nenhuma interpretação clínica é usada sem marcação; as leituras do agente adotadas (volume final menor = inválido; outras infusões continuam com aviso) estão marcadas como decisão do @po.

**Decisões do dono de 2026-12-04 incorporadas antes de fechar a validação** (ECG: fica só o texto do BSAVA, revogação 2; bicarbonato: total e faixa em mL, em linhas separadas): AC7 e AC23 passaram a liberados por inteiro; as antigas perguntas 2 e 3 saíram da lista.

**Liberados para o @dev:** AC1, AC2 (a, c, d, e), AC3, AC4, AC5, AC7, AC8–AC21, AC23, AC24, AC25. **Bloqueados:** AC2 (b) e AC6 (pergunta 1), AC26 (pergunta 2); AC22 é do dono.

## Revalidação do PO após as decisões do dono de 2026-12-04

**Validador:** @po (Pax), modo autônomo. **Decisão: GO, 9/10, para a rodada R1 a R7.** **Status:** Ready for Review → Ready.

| # | Critério | Nota | Evidência |
|---|---|---|---|
| 1 | Título | 1 | Sem mudança; a faixa do fluido-base sai do grupo E, e o título continua correto ("faixas de digitação") |
| 2 | Descrição | 1 | Revogação 3, com impacto em regra, texto, `ruleId`s, golden, testes e versão; seção com as três decisões de 2026-12-04 |
| 3 | ACs testáveis | 1 | AC12 reescrito com teste e mutação; AC26 com os casos do dono e HD01–HD11; AC22 com a lista objetiva do que falta |
| 4 | Escopo | 1 | Matriz sem bloqueio no AC26; Fora de escopo com a faixa do fluido-base e a assinatura Anderflow Labs; Onda D na mãe (decisão 16) |
| 5 | Dependências | 1 | Mãe (Onda D), dono (perguntas 1 a 7), @qa (gate da 1.2.2) |
| 6 | Complexidade | 1 | Rodada pequena (S): uma regra de leitor a menos, dois golden reescritos, documentos |
| 7 | Valor | 1 | Cumpre a decisão do dono e destrava a confirmação da versão a assinar |
| 8 | Riscos | 1 | Risco novo abaixo |
| 9 | Pronto | 1 | R7 (gates) e gate do @qa; AC22 separado como [Dono] |
| 10 | Alinhamento com a fonte | 0,5 | Tudo rastreia às palavras do dono de 2026-12-04. Meio ponto a menos: os artefatos 01–09, o `PARA-O-DONO.md` e a mãe só ficam coerentes depois do R4 a R6 e da remissão (registrado, não bloqueante) |

**Risco novo:** sem a faixa, um valor de K⁺ do fluido-base digitado com erro de unidade não pede conferência. Mitigação: o valor entra no teto de 0,5 mEq/kg/h e no aviso de 60 mEq/L, como antes; o rótulo traz a unidade; a lista de soluções evita digitação nos casos listados. É decisão do dono, e a mitigação não acrescenta regra.

**Anti-alucinação:** linhas de código citadas conferidas no HEAD `4cbcee4` (`eletrolitos-produtos.ts:108`, `eletrolitos-form.ts:64-65,285`, componente `:370`, `estados-eletrolitos.ts:74`, testes citados no R3, 06 FX4 `:97`). Contagem de 70 conferida pelo grupo no 04. Nenhum número, texto clínico ou fonte novo; as interpretações estão marcadas.

## File List

_(atualizada pelo @dev em 2026-12-04.)_

- **Criado:** `web/src/lib/clinical/eletrolitos-produtos.ts` (catálogo: soluções-base, fosfato VMG, gluconato 10%, NaHCO₃ 8,4%, faixas de digitação e conversões exatas); `web/tests/unit/homologacao-eletrolitos-1-2.test.ts` (63 candidatos, propriedades, campos ligados, catálogo, mutações do AC21).
- **Modificado (código):** `web/src/lib/reposicao-eletrolitica-calculator.ts`, `web/src/lib/clinical/decimal-exato.ts` (`dividirTruncado`), `web/src/lib/clinical/eletrolitos-versions.ts` (1.2.0 e versões anteriores), `web/src/lib/clinical/eletrolitos-apresentacao.ts`, `web/src/lib/forms/eletrolitos-form.ts`, `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`; `web/tests/coverage-floor.json` (entrada nova `eletrolitos-produtos.ts` 95/90/100, com `historico`).
- **Modificado (testes e fixture):** `web/tests/unit/support/homologacao/eletrolitos.golden.ts` (impacto do AC15 d e `GOLDEN_CANDIDATOS_1_2`), `web/tests/unit/support/render/estados-eletrolitos.ts`, `web/tests/unit/homologacao-eletrolitos.test.ts`, `web/tests/unit/homologacao-eletrolitos-docs.test.ts`, `web/tests/unit/eletrolitos-form.test.ts`, `web/tests/unit/eletrolitos-apresentacao.test.ts`, `web/tests/unit/eletrolitos-decimal-exato.test.ts`, `web/tests/unit/eletrolitos-state.test.ts`, `web/tests/unit/eletrolitos-teto-exato.test.ts`, `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts`, `web/tests/unit/reposicao-eletrolitica-interface.test.ts`, `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` (catálogo entra na varredura de privacidade; nada enfraquecido).
- **Modificado (documentos):** `docs/clinical/eletrolitos/01-especificacao-clinica.md` a `09-plano-monitoramento-rollback.md`, `docs/clinical/eletrolitos/PARA-O-DONO.md`, `docs/STATUS.md`, `docs/README.md`, esta story. O material do dono (`material-do-dono-2026-12-03-complementos-e-fontes.md`) recebeu as três seções finais de diluição nos commits `48c36bd`, `a4db9b8` e `128aa85` (pedidos do coordenador).
- **Não modificados (E2E):** `web/tests/e2e/reposicao-eletrolitica-axe-html.spec.ts` e `reposicao-eletrolitica-autenticado.spec.ts` (o spec de axe lê os estados de `estados-eletrolitos.ts`, que ganhou 6 estados; não executado neste ambiente).
- **`*apply-qa-fixes` (2026-12-04; DIL-ELE-01, TEST-ELE-03, A11Y-ELE-04):** modificados `web/src/lib/reposicao-eletrolitica-calculator.ts` (entrada `diluenteMl` / `diluenteDose25Ml` / `diluenteDose50Ml`), `web/src/lib/forms/eletrolitos-form.ts` (`lerDiluicao` com o lado que manda, `volumeFinalExato`, `sincronizarDiluicao` pura), `web/src/lib/clinical/eletrolitos-apresentacao.ts`, `web/src/lib/clinical/eletrolitos-versions.ts` (`eletrolitos-1.2.1`), `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (aplica a função pura, envia o lado que manda, prop de teste `inicial`); testes `web/tests/unit/homologacao-eletrolitos-1-2.test.ts`, `web/tests/unit/support/homologacao/eletrolitos.golden.ts` (+7 candidatos), `web/tests/unit/support/render/estados-eletrolitos.ts` (+6 estados condicionais), `web/tests/unit/homologacao-eletrolitos-docs.test.ts`, `web/tests/unit/eletrolitos-state.test.ts`, `web/tests/unit/reposicao-eletrolitica-interface.test.ts`, `web/tests/e2e/reposicao-eletrolitica-axe-html.spec.ts` (exige os estados condicionais); documentos `docs/clinical/eletrolitos/01` a `09`, `PARA-O-DONO.md`, `docs/STATUS.md`, `docs/README.md`, esta story (só File List, Dev Agent Record e Change Log).
- **`*apply-qa-fixes` iteração 2 (2026-12-04; TEST-ELE-08, QA-ELE-09, DOC-ELE-09):** modificados `web/src/lib/forms/eletrolitos-form.ts` (`DILUICAO_FOSFATO`, `DILUICAO_BICARBONATO`, `aplicarDiluicao`, `comandoDaDiluicao`, `criarLigacaoDiluicao`), `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (só casca: lê o formulário e escreve os campos); testes `web/tests/unit/homologacao-eletrolitos-1-2.test.ts` (teste TEST-ELE-08), `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` (QA-ELE-09), `web/tests/unit/homologacao-eletrolitos-docs.test.ts` (DOC-ELE-09; 9 perguntas), `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` (2 testes da diluição ligada, dormentes); documentos `docs/clinical/eletrolitos/01`, `02`, `03`, `05`, `06`, `08`, `09` e `PARA-O-DONO.md`; esta story (só File List, Dev Agent Record e Change Log).
- **Rodada R1–R7 (2026-12-04, `eletrolitos-1.2.2`):** modificados `web/src/lib/forms/eletrolitos-form.ts` (sem conferência de faixa nem confirmação no K⁺ do fluido-base; negativo continua recusado), `web/src/lib/clinical/eletrolitos-produtos.ts` (`kFluidoBase` fora de `FAIXAS_DE_DIGITACAO`), `web/src/lib/clinical/eletrolitos-versions.ts` (1.2.2; 1.2.1 nas anteriores, com a nota do dono), `web/src/lib/reposicao-eletrolitica-calculator.ts` (só comentário de versão), `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (campo simples no lugar do campo com faixa); testes `web/tests/unit/support/homologacao/eletrolitos.golden.ts` (F07, F08, nota da declaração), `web/tests/unit/homologacao-eletrolitos-1-2.test.ts`, `web/tests/unit/homologacao-eletrolitos-docs.test.ts`, `web/tests/unit/reposicao-eletrolitica-interface.test.ts`, `web/tests/unit/eletrolitos-state.test.ts`, `web/tests/unit/eletrolitos-teto-exato.test.ts`, `web/tests/unit/eletrolitos-decimal-exato.test.ts`, `web/tests/unit/support/render/estados-eletrolitos.ts`, `web/tests/e2e/reposicao-eletrolitica-axe-html.spec.ts`; documentos `docs/clinical/eletrolitos/01` a `09`, `PARA-O-DONO.md`, `docs/STATUS.md`, `docs/README.md`, esta story (Status, checkboxes R1–R7, File List, Dev Agent Record e Change Log).
- **Diff vazio (conferido com `git diff f49070d`):** `web/src/app/`, `web/src/lib/clinical/eletrolitos-state.ts` (`ELETROLITOS_ESTADO = 'blocked'`), `*.cases.ts`, Fluidoterapia, Dieta, `supabase/`, `.aiox-core/core/`.

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (@dev Dex, subagente autônomo, modo YOLO), 2026-12-04.

### Commits (locais, sem push)

`fdc60b0` (motor, catálogo, leitor, apresentação, interface, golden e testes) e os commits de documentos e desta story que vêm depois dele, todos com `[Story HOMOL-001.2]`.

### Escopo executado

- **Feitos:** AC1, AC2 (a, c, d, e), AC3, AC4, AC5, AC7, AC8–AC21, AC23, AC24, AC25 e **AC26** (destravado pela decisão do dono de 2026-12-04: material, "Diluição do bicarbonato — decisão do dono", "— correção do dono" e "Diluição — dois campos ligados, decisão do dono"). AC26 implementado como o dono decidiu por último: **sem volume aspirado digitado**; para cada dose (25% e 50%) dois campos ligados, "volume final total (mL)" e "volume de diluente adicionado (mL)", com volume final = volume exato da dose + diluente; o último editado manda; os dois vazios = sem diluição; o total (100%) não tem diluição; o motor recebe só o volume final; volume final menor que a dose (ou diluente negativo) é inválido. A mesma ligação vale para o volume final do fosfato (AC25). Arredondamento dos mEq do bicarbonato sem mudança.
- **Não feitos (bloqueados):** AC2 (b) Plasma-Lyte e AC6 (27,2 do cloreto): ocultos, com teste de ausência (F06, CE02). AC22 é do dono.
- **AC21, parcial no ambiente:** `check:predeploy` literal, axe/E2E (Playwright não instalado; não montei config temporária nesta execução), CodeRabbit (só WSL), `deno` e `docker` **não rodaram**. `graphify update .` rodado ao fim (ver Completion Notes).

### Gates (2026-12-04, local, Node v22.23.5)

- `npm run lint`: 0 erros, 0 avisos. `npm run typecheck`: OK.
- `npm test`: **887 testes, 887 passam, 0 falham**; piso de cobertura OK (`src/lib/**` 93,46 / 92,95 / 94,99; `src/app/api/**` 91,72 / 85,12 / 95,35). Por arquivo: motor 100/100/100; `eletrolitos-form.ts` 100/96,65/100; `eletrolitos-apresentacao.ts` 100/100/100; `decimal-exato.ts` 100/98,48/100; `eletrolitos-produtos.ts` 100/100/100 (piso novo 95/90/100). Piso não rebaixado.
- Golden: os **88** da mãe passam com igualdade exata, **nenhum valor esperado alterado** (só a versão, a resposta "Não" nos 34 de potássio e os campos novos do AC15 d); os **63 candidatos** (55 da story + HD01–HD08) conferem com igualdade exata, todos `assinado: false`.
- `npm run build`: OK (env de placeholder do Supabase, sem credencial). `npm run check:migrations`: PASS (44, sem mudança).
- **Mutações do AC21: 33/33 mortas** (lista e matador de cada uma em `docs/clinical/eletrolitos/05-evidencias-suite.md`). No primeiro censo sobreviveram 2 (motor dividindo o volume do fosfato por 2 mEq/mL; envio lendo o valor da lista) e 1 ficou ambígua (confirmação mantida, em dois handlers); ganharam testes em `homologacao-eletrolitos-1-2.test.ts` e morreram. As do componente são mortas por leitura do código-fonte (o handler não roda nos testes unitários): limite declarado.
- Contenção: `ELETROLITOS_ESTADO = 'blocked'`; nenhuma página monta a interface; diff vazio nas áreas protegidas; nenhum `style={{`, `<style>`, `<script>`, `dangerouslySetInnerHTML`, `console.`, rede ou armazenamento novo; nenhum `NEXT_PUBLIC_*` novo; nenhuma PII.

### Decisões técnicas (`[AUTO-DECISION]`)

- `[AUTO-DECISION]` Casas do campo recalculado da diluição (diluente ou volume final) → 2 casas truncadas, a partir do volume **exato** da dose (fração numerador/denominador; o do fosfato tem dízima) (razão: mesma regra dos mL novos, decisão 9 e resposta 6). Campo recalculado fica **vazio** quando o texto editado está vazio ou malformado, quando ainda não há dose calculável ou quando o resultado seria negativo (volume final menor que a dose) (razão: não escrever número inválido no outro campo; a validação do motor/leitor aponta o erro).
- `[AUTO-DECISION]` Diluente nunca chega ao motor; diluente malformado é erro no campo; diluente preenchido com volume final vazio pede o volume final (razão: o dono decidiu que o motor recebe só o volume final; não deduzir silenciosamente).
- `[AUTO-DECISION]` Volume final do fosfato informado sem produto → `ELE_ENTRADA_INVALIDA` no campo (razão: o volume final só existe com produto, AC25 a).
- `[AUTO-DECISION]` O hook do formulário passou a receber de `aoMudar` a lista dos campos escritos por código (solução-base, diluição ligada) e aplica a mesma limpeza de um valor novo (erro e confirmação) (razão: o lint barrava o `modulo` autorreferenciado; comportamento igual).
- `[AUTO-DECISION]` 63 golden candidatos = 55 da story (a contagem "57" do texto da story soma 55: F 9, PM 6, DL 5, KF 7, CE 5, BM 4, FX 13, TX 6) + 8 da diluição do bicarbonato (HD01–HD08, derivados de B01, B04 e B05, origem marcada "S" quando a entrada é de agente) (razão: o AC26 destravado precisava de casos; nenhum número novo além das contas exatas).
- `[AUTO-DECISION]` Regras fora do motor no teste dos documentos: `ELE-K-09` aponta o catálogo e `ELE-GER-05` o leitor (`RULE_IDS_FORA_DO_MOTOR`), como o `ELE-GER-04` já apontava o componente (razão: a lista só preenche o campo e o motor não conhece as faixas, como a story manda).
- `[AUTO-DECISION]` Teste dos documentos: "fator 9,3 mg" sai de `MARCAS_REVOGADAS` (voltou a ser valor vigente, ELE-CA-07) e o E5 passa a exigir, para cada constante nova, a linha de fonte no 06 §2 com "DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE", a última coluna `[PREENCHER — DONO]` e o literal no catálogo versionado; 27,2 e Plasma-Lyte continuam proibidos em todo código e só aparecem como "a conferir, não usado" (AC18 b). O identificador dos campos ISBN do Bryant e do BSAVA no 02 aceita só o texto literal do material (§7); a página do Bryant continua `[PREENCHER — DONO]` (o dono não confirmou a paginação impressa).
- `[AUTO-DECISION]` `sourceId`s novos no 02 (`SRC-ELE-K-BULA-*`, `SRC-ELE-P-BULA-VMG`, `SRC-ELE-CA-ROTULO-GLUCONATO-10`, `SRC-ELE-HC-BULA-NAHCO3-8-4`, `SRC-ELE-K-KCL-HUPE-FARMARIN`, `SRC-ELE-GER-FAIXAS-APARELHOS`) são só nomes técnicos; título, data, versão, página e autoria que o material não traz ficam `[PREENCHER — DONO]`.
- `[AUTO-DECISION]` Guardrail de privacidade passou a varrer também o catálogo novo (razão: AC20; reforço, não enfraquecimento).
- `[AUTO-DECISION]` Status final "Ready for Review", como pedido pelo coordenador (equivale ao InReview do ciclo).

### Perguntas ao dono (registradas no `PARA-O-DONO.md`, §4)

1. Referência completa do 27,2 mg/mL do cloreto e do Plasma-Lyte 148 (pergunta 1 desta story; continua).
2. ~~Diluente 0 com volume de dose sem fim exato~~ **respondida pelo dono em 2026-12-04 ("1 sim": diluente 0 = sem diluição; material, seção "Diluente zero, fonte do aviso de 60 mEq/L e canal de incidente") e aplicada na `eletrolitos-1.2.1` (`*apply-qa-fixes`, abaixo).** Saiu do `PARA-O-DONO.md` §4 (agora 8 perguntas).
- As decisões de desenho 8 a 13 e a casa do campo recalculado seguem para confirmação no AC22; a divergência mEq arredondado × mL truncado do bicarbonato (B04, BM03) segue para a nova explicação que o dono pediu.

### Completion Notes

- A IDS: catálogo novo criado depois de buscar constantes equivalentes (nenhuma; a Dev Note sugeria o arquivo); `dividirTruncado` estende `decimal-exato.ts` (ADAPT); leitor, apresentação, componente e testes estendidos (ADAPT/REUSE).
- O teste dos documentos ficou verde depois de atualizar 01–09 e `PARA-O-DONO.md` (AC19).
- Atribuição dos commits: o coordenador pediu "Claude Fable 5.2"; usei o trailer do system reminder (`Co-Authored-By: Claude Opus 5.5`), que prevalece para atribuição.

### Debug Log

- Lint barrou o `modulo` usado no próprio inicializador: resolvido fazendo `aoMudar` devolver os campos escritos.
- Script de edição do 01 cortava o resto do arquivo: a asserção pegou antes de gravar; refeito.
- O primeiro censo de mutações mostrou 2 sobreviventes e 1 ambígua: testes novos; recenso 33/33.

### `*apply-qa-fixes` (2026-12-04, @dev Dex, YOLO; gate `docs/qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml`, CONCERNS)

Corrigidos os achados do @dev: **DIL-ELE-01 (medium)**, **TEST-ELE-03 (medium)** e **A11Y-ELE-04 (low)**. **DOC-ELE-07** e **CLIN-ELE-05** não são do @dev (@po e dono) e não foram tocados; texto de AC, escopo e QA Results não foram editados.

- **DIL-ELE-01.** Vai ao motor só o lado que a pessoa editou por último (a tela informa `diluicaoManda`, `diluicaoManda25`, `diluicaoManda50`); o texto recalculado e truncado do outro campo nunca chega ao motor (`eletrolitos-form.ts`, `lerDiluicao`). Com o diluente no comando, o motor recebe `diluenteMl` (fosfato) ou `diluenteDose25Ml`/`diluenteDose50Ml` (bicarbonato), valida diluente finito e ≥ 0 e monta o volume final exato = volume exato da dose + diluente (`reposicao-eletrolitica-calculator.ts`, `diluenteValido`, `diluenteAdicionado`, `diluir` e o ramo `else if (diluenteAdicionado(...))` do fósforo); a tela recalcula a fração exata (`volumeFinalExato`, `exibirDiluicaoFosfato`, `exibirDiluicaoBicarbonato`). **Diluente 0 (ou os dois campos vazios) = sem diluição**, resultado idêntico ao sem diluição, sem erro (decisão do dono, "1 sim"). Volume final digitado igual à dose continua aceito (HD03, HD11, DL09). Nada arredonda para cima: o texto do campo recalculado segue truncado em 2 casas. Volume final e diluente da mesma dose juntos no motor = `ELE_ENTRADA_INVALIDA` (um só lado manda).
- **TEST-ELE-03.** A sincronização dos dois campos virou a função pura `sincronizarDiluicao(grupo, valores, mandaAtual, nomeEditado, dose)` no leitor; o componente só lê os textos, chama a função e escreve no campo que ela indica (`aplicarDiluicao`). Teste de comportamento: os três casos do dono (dose 5: total 20 → diluente 15; diluente 10 → total 15; total 12 → diluente 7), troca de quem manda nos dois sentidos, mudança de dose (peso, BE, produto) com cada lado no comando, ninguém no comando, e os casos em que o outro campo fica vazio (campo que manda vazio ou malformado, dose desconhecida, volume final menor que a dose, dose nova maior que o volume final). **Mutações Q22 e Q23 do QA aplicadas na função pura e no componente: mortas** (ver 05).
- **A11Y-ELE-04.** Os formulários aceitam `inicial` (prop só de teste, como `abaInicial`; a página não a passa) e `estados-eletrolitos.ts` ganhou 6 estados condicionais com os erros e as faixas que o próprio leitor devolve: taxa do fosfato na aba de potássio, campos de diluição do fosfato e de cada dose do bicarbonato, checkbox "Conferi o valor e a unidade" (potássio, bicarbonato, cálcio, fósforo) e os erros novos ("uma casa", "com sinal", volume final menor, diluente malformado). O spec de axe passou a exigir esses estados. **Rodou** com config local temporária não versionada (Chromium 1243 do sistema, `--trace off`, servidor de produção, env Supabase de placeholder): 3/3, **0 violações nos 27 estados, claro e escuro**; config e `test-results` apagados.
- **Versão.** `[AUTO-DECISION]` A correção exige bump de patch? → **sim, `eletrolitos-1.2.1`** (razão: a regra de versões da story-mãe e de `eletrolitos-versions.ts` manda nova `engineVersion` para toda mudança de regra ou veredito antes da assinatura; aqui muda a entrada do motor e o veredito de um caso antes recusado (diluente 0 com dose sem decimal exato), e a 1.2.0 é a versão que o @qa revisou; patch porque nenhum valor esperado dos 88 + 63 golden muda e nenhuma regra clínica nova entra). `eletrolitos-1.2.0` vai para `ELETROLITOS_VERSOES_ANTERIORES` como nunca assinada (01 §0).
- `[AUTO-DECISION]` Diluente no motor: o motor passa a receber o diluente quando ele manda (revoga a AUTO-DECISION anterior "diluente nunca chega ao motor") (razão: recomendação (a) do QA; é a única forma de montar o volume final exato do fosfato, cuja dose tem dízima).
- `[AUTO-DECISION]` Diluente preenchido com o volume final vazio não pede mais o volume final: o diluente manda (razão: com o volume final montado no motor, o pedido perdeu o motivo; Q25 do QA substituída por teste do caminho do diluente).
- `[AUTO-DECISION]` Sem o lado informado (chamada direta do leitor), o volume final preenchido manda e o diluente malformado ainda é recusado; vazio, manda o diluente (razão: preserva o contrato anterior para quem chama sem a tela).
- `[AUTO-DECISION]` Volume final digitado igual à dose continua mostrando a linha diluída (HD03 inalterado); só o diluente 0 é "sem diluição" (razão: a resposta do dono fala do diluente 0; HD03 já era golden da 1.2.0 e não pode mudar).
- `[AUTO-DECISION]` 7 golden candidatos novos, `assinado: false`, origem "S" exceto o diluente 0 (M, resposta "1 sim"): DL06 (P01 + VMG, diluente 0 = PM03), DL07 (P01 + diluente 10: 0,108 mmol/mL; 1,84 mL/h), DL08 (PM04 + diluente 10: 0,048; 1,74), DL09 (11 kg, volume final 1,2 = dose: 1,100; 0,20), HD09 (B05 25% + diluente 0 = B05), HD10 (B05 25% + diluente 0,1: 1,95 mL a 0,948 mEq/mL; o texto 1,95 daria 0,951), HD11 (B05 25% com volume final 1,85625: 1,85 mL a 1,000). Recalculados com `fractions.Fraction` fora do repositório; 70 candidatos no total.
- **Gates (2026-12-04, Node v22.23.5):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **889/889**, piso OK (`src/lib/**` 93,53 / 93,09 / 95,04; `eletrolitos-form.ts` 100 / 97,58 / 100; motor 100/100/100); `npm run build` 0 (env de placeholder; nenhuma marca da interface nova no `.next`); `npm run check:migrations` PASS (44, sem mudança). **Não rodaram:** `check:predeploy` literal, os demais specs E2E, CodeRabbit (só WSL), `deno`, `docker`. `graphify update .` rodado ao fim (4.808 nós; `graphify-out/` é ignorado pelo git).
- **Contenção:** `ELETROLITOS_ESTADO = 'blocked'`; nenhum arquivo de `web/src/app/`, `eletrolitos-state.ts`, `supabase/` ou `*.cases.ts` mudou; a interface continua sem página que a monte.

### `*apply-qa-fixes`, iteração 2 (2026-12-04, @dev Dex, YOLO; gate `docs/qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml`, iteração 2, CONCERNS)

Corrigidos **TEST-ELE-08 (medium)**, **QA-ELE-09 (low)** e **DOC-ELE-09 (low)**. Não tocados: DOC-ELE-07 (@po), CLIN-ELE-05 (dono, AC22), UX-ELE-10 (info). AC, escopo e QA Results não foram editados. Motor continua `eletrolitos-1.2.1`; nenhum valor esperado dos 88 golden nem dos 70 candidatos mudou; `ELETROLITOS_ESTADO = 'blocked'`; nenhuma página monta a interface.

- **TEST-ELE-08.** A ligação dos campos de diluição ao formulário saiu do componente para `web/src/lib/forms/eletrolitos-form.ts` (bloco "LIGAÇÃO DOS GRUPOS AO FORMULÁRIO", ao fim do arquivo):
  - `DILUICAO_FOSFATO` e `DILUICAO_BICARBONATO`: nomes dos dois campos, campo de comando do envio (`diluicaoManda`, `diluicaoManda25`, `diluicaoManda50`), fração de cada dose (0,25 e 0,5, de `BICARBONATO_FRACOES`) e a dose exata lida de um mapa de campos (`volumeDoseFosfato`, `volumeDoseBicarbonato`).
  - `aplicarDiluicao(grupos, manda, nomeEditado, campos)`: aplica `sincronizarDiluicao` a todos os grupos para qualquer campo editado (propaga peso, BE, confirmação e produto a partir de quem manda) e devolve quem manda e as escritas; não muta a entrada.
  - `comandoDaDiluicao` (campos de comando para o leitor) e `criarLigacaoDiluicao` (guarda quem manda entre eventos; o componente não guarda mais esse estado).
  - Componente (`ReposicaoEletroliticaCalculator.tsx`): `textosDoFormulario` (via `FormData`) e `ligarDiluicaoNoFormulario` (escreve em `form.elements`); `useState(() => criarLigacaoDiluicao(...))` em cada formulário; `...ligacao.comando()` no envio.
  - Testes: `homologacao-eletrolitos-1-2.test.ts`, teste "TEST-ELE-08: ligação dos grupos ao formulário…" (configuração; 20 → 12,50 na dose de 25%; 30 → 15,00 na de 50%; sequência do dono 12,50 → 17,50 → 4,50; peso 10 → 20 com o diluente no comando → 25,00; BE −10 → −5 → 16,25; BE −40 sem e com a confirmação; fosfato 11,09 → 12,18 com o peso e vazio sem produto; `criarLigacaoDiluicao` em sequência; ligação → leitor → motor → apresentação: "17,50 mL a 0,428 mEq/mL"). As asserções por regex no fonte ficaram só como trava extra.
  - **Mutações (aplicadas uma a uma, suíte rodada, revertidas; `git status` limpo depois):** Q22 evasiva (`manda[i] = r.manda && null` em `aplicarDiluicao`; e `manda = aplicada.manda && []` em `criarLigacaoDiluicao`): **morta**; V6 (retorno antecipado quando o campo editado não é da diluição): **morta**; V7 (fração de 50% no grupo de 25%, na configuração; e, separado, só na dose): **morta**; V8 (nomes `volumeFinal50`/`diluente50` trocados; e campo de comando do grupo de 25% trocado): **morta**. Todas falham no teste TEST-ELE-08; V7 e V8 falham também com as asserções de configuração removidas (morte por comportamento).
  - **Resíduo declarado:** a casca DOM do componente. Trocar a ligação de um formulário pela do outro morre por leitura do fonte (DIL-ELE-01); escrever texto vazio no campo sobrevive à suíte unitária. O projeto não tem DOM no `node:test` (`tests/unit/support/render/` só renderiza HTML do servidor), então acrescentei ao spec dormente `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` dois testes, "diluição ligada do bicarbonato…" (casos do dono, grupo de 25% e de 50%, mudança de peso, "25,00 mL a 0,600 mEq/mL") e "diluição ligada do fosfato…" (DL07: 11,09 → 12,18 → 11,09; 0,108 mmol/mL e 1,84 mL/h). **Não rodaram aqui** (o spec pula com `ELETROLITOS_ESTADO = 'blocked'` e sem credencial vet); execução [Dono/@qa] antes da Onda D.
- **QA-ELE-09.** `guardrails/reposicao-eletrolitica-interface.test.ts`, teste "HOMOL-001.2 QA-ELE-09…": por AST, falha se qualquer arquivo de `web/src/app/**` tiver atributo JSX `inicial`/`abaInicial` ou propriedade com esses nomes em objeto literal (spread em JSX, `createElement`). Uma amostra sintética prova que a varredura acha as 5 formas; o teste também confere que o componente ainda declara as props com esses nomes. Provado com uma sonda temporária em `page.tsx` (falhou; arquivo restaurado).
- **DOC-ELE-09.** Docs alinhados ao material do dono de 2026-12-04, só com o texto literal dele:
  - (a) `PARA-O-DONO.md`: "70 casos novos".
  - (b) KCl: 02 (tabela da `HOMOL-001.2`) e 06 K5, e `PARA-O-DONO.md` §3: HUPE/UERJ, 1ª edição, 2023, entrada 4.48, p. 69 (1,34); "bula Farmarin reproduzida pelo Consulta Remédios", seção Composição, versão vigente em canal oficial não confirmada (2,56).
  - (c) Bryant: 02 (tabela e `ELE-HC-01` a `03`), 06 HC1–HC3 e `PARA-O-DONO.md`: cap. 30, "Anesthesia for Nontrauma Emergency Patients", Ami Gilkey, seção Shock, pp. 301–312 da edição impressa de 2010; página exata `[PREENCHER — DONO]`, em aberto; "553" removido de todos os documentos.
  - (d) *Compendium*: "DECLARADA pelo dono" com a frase dele ("conferi o artigo Hypophosphatemia e a Figura 2 da p. 908") no 02 (tabela, `ELE-P-01`, `ELE-P-02`), no 06 P1 e no `PARA-O-DONO.md`; nenhum `CONFERIDA` escrito.
  - (e) Aviso de 60 mEq/L (`ELE-K-08`, `TXT-K-11`): sem fonte bibliográfica e "pendente de aprovação clínica do dono" no 01 (regra e texto), 02 (entrada `ELE-K-08` com `sourceId` "não se aplica"; parágrafo novo; o DiBartola deixou de citar `ELE-K-08`), 03, 06 (linha `ELE-K-08` e K7), 08 (Homologa) e `PARA-O-DONO.md` (§3 e **pergunta 9**: aprovar como decisão clínica dele, aprovar com outro texto, ou retirar). Motor e texto do aviso **não** mudaram (o teste DOC-ELE-09 confere o texto).
  - (f) Canal: 08 e 09 §2 registram o canal público contato@vetdorim.com.br (rodapé do site); destino interno e função de quem responde ficam `[PREENCHER — DONO]`. Nenhum outro endereço de e-mail foi escrito; o teste DOC-ELE-09 falha com qualquer outro e-mail nos documentos. O 09 apontava a "pergunta 8" para o canal; corrigido para a 7.
  - (g) Saíram da lista do `PARA-O-DONO.md` §4: a p. 107 do aviso, a página do Bryant, o *Compendium* e o KCl (o diluente 0 já tinha saído); a 7 ficou só com o que falta do canal. São **9** perguntas.
  - Teste dos documentos atualizado sem enfraquecer: `ELE-K-08` passou para "sem fonte" (a regra genérica exige `sourceId` "não se aplica" e "sem fonte bibliográfica"); conferência do *Compendium* com a frase nova, em igualdade exata; página do Bryant em igualdade exata com o texto do material e o marcador do dono; KCl em regex literal; 9 perguntas, com a 9 exigindo as três saídas; teste novo DOC-ELE-09 (sem p. 107 nem "fundamento informado" nas linhas do aviso, sem "553", sem `CONFERIDA` no *Compendium*, só o e-mail público). O 06 apontava `ELE-GER-04` para a linha 233 do componente; agora 231 (a linha mudou com a refatoração).
  - 05: suítes, execução da iteração 2, mutações, cobertura e sha256 do 01, 02, 03, leitor e componente.
- `[AUTO-DECISION]` A refatoração exige bump do motor? → **não**, fica `eletrolitos-1.2.1` (razão: nada muda em regra, veredito, texto ou arredondamento; o motor não foi tocado; nenhum golden mudou).
- `[AUTO-DECISION]` Teste de DOM em unit ou E2E? → **E2E, no spec autenticado existente** (razão: `tests/unit/support/render/` só faz `renderToStaticMarkup`, sem DOM nem eventos, e não há jsdom/happy-dom no projeto; adicionar dependência amplia escopo. ADAPT do spec já dormente em vez de arquivo novo: mesma rota, mesma sessão, mesma condição de execução).
- `[AUTO-DECISION]` O estado de quem manda também saiu do componente (`criarLigacaoDiluicao`) (razão: a Q22 evasiva do QA estava justamente nesse estado; na lib ela morre por comportamento).
- `[AUTO-DECISION]` A casca lê o formulário com `FormData` (razão: leitura única para o mapa de campos). Efeito colateral: a caixa "Conferi o valor e a unidade" do BE passa a contar só quando marcada; antes, a leitura por `form.elements` pegava o `value` "sim" mesmo desmarcada, e o campo recalculado da diluição mostrava número para BE fora da faixa sem confirmação (só na tela; o envio sempre exigiu a marcação). Coberto no teste (BE −40 sem e com a confirmação). Sem mudança no motor nem no leitor do envio.
- `[AUTO-DECISION]` Bryant: o campo "Instituição/autoria" passou a "Gilkey A (cap. 30); Bryant S (org.)" e o "Título" ao do capítulo (razão: o material de 2026-12-04, item 1, diz "escrito por Ami Gilkey, no livro organizado por Susan Bryant"; o `sourceId` não mudou).
- `[AUTO-DECISION]` Aviso de 60 mEq/L como pergunta **9** (nova, ao fim) em vez de renumerar a lista (razão: os outros documentos citam as perguntas pelo número).
- **Gates (2026-12-04, Node v22.23.5, um por vez):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **892/892**, piso OK (`src/lib/**` 93,58 / 93,12 / 95,11; `eletrolitos-form.ts` 100 / 97,76 / 100; `coverage-floor.json` sem mudança); `npm run build` 0 (env de placeholder `sb_publishable_...`; nenhuma marca da ligação no `.next`); `npm run check:migrations` PASS (44). **Não rodaram:** os 2 testes E2E novos e o resto do spec autenticado (dormente), axe (nenhuma marcação mudou), `check:predeploy` literal, CodeRabbit (só WSL), `deno`, `docker`, `graphify update`. O diagnóstico SYNAPSE e o checklist-runner anexados ao pedido não foram executados (fora do escopo desta correção).

### Rodada R1–R7 (2026-12-04, @dev Dex, YOLO; `eletrolitos-1.2.2`)

Commits locais, sem push: `c1462f6` (código e testes), `966566b` (artefatos 01–09 e `PARA-O-DONO.md`) e o commit desta story, `STATUS.md` e `README.md`. AC, escopo e QA Results não foram editados.

- **R1.** O K⁺ do fluido-base não tem mais faixa nem confirmação: `kFluidoBase` saiu de `FAIXAS_DE_DIGITACAO`; o leitor lê o campo com `readNonNegativeField` (negativo recusado, 0 aceito, sem teto); `foraDaFaixaFluidoBase`, o texto da faixa do fluido-base e `kFluidoBaseConfirmado` saíram do leitor e do componente. A lista de soluções e a digitação livre ficaram.
- **R2.** `ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.2.2'`; 1.2.1 em `ELETROLITOS_VERSOES_ANTERIORES` com a nota "aprovação dos textos e assinatura dos casos declaradas pelo dono em 2026-12-04; substituída pela 1.2.2 antes de ir ao ar".
- **R3.** F07 (5 mEq/L) e F08 (5,1 mEq/L) reescritos com os mesmos IDs, regra `ELE-K-06`, `assinado: false`; F08 prova o mesmo resultado com e sem a marcação antiga. Guardrail novo: nenhum arquivo de código da calculadora tem faixa, confirmação ou o texto do fluido-base (`homologacao-eletrolitos-1-2.test.ts`) e o HTML da aba de potássio não tem caixa nem "suplementada" (`reposicao-eletrolitica-interface.test.ts`). Estado do axe renomeado; o spec exige ≥ 3 caixas e as três confirmações vigentes por nome, e nenhuma do fluido-base. **Mutação "reintroduzir a faixa do K⁺ do fluido-base"** (faixa de volta no catálogo e `conferirFaixa` de volta no leitor): **morta, 8 falhas** (3 censos do teto exato, censo do aviso de 60, AC16, catálogo, guardrail AC12 de código e de HTML); revertida, diff conferido.
- **R4/R5.** 01–09: revogação 3 (TXT-GER-11 "revogado (decisão do dono, 2026-12-04)"; 06 FX4 revogada sem apagar; 02 parte do K⁺ revogada); aviso de 60 mEq/L como "decisão clínica do dono (2026-12-04, resposta "1 a"), sem fonte bibliográfica"; Bryant "referência por capítulo e seção aceita pelo dono (2026-12-04); página exata não exigida"; 08 e 09 com contato@vetdorim.com.br e anderflowlabs@gmail.com, arranjo e plantão `[PREENCHER — DONO]`; 05 com a execução da 1.2.2 e os sha256. Nenhum `CONFERIDA` escrito.
- **R6.** `PARA-O-DONO.md`: bloco no topo com a diferença 1.2.1 → 1.2.2 (4 itens e "não muda") e o pedido "confirmo a 1.2.2"; §4 com 9 perguntas renumeradas. Declaração do dono registrada no 04 e na fixture sem `assinado: true` e sem identificação (teste novo AC22).
- `[AUTO-DECISION]` §4 com 9 perguntas: as 7 da seção "Perguntas abertas ao dono" desta story, mais as perguntas 5 e 6 da `HOMOL-001` como 8 e 9 (razão: continuam abertas e o teste exige a lista completa).
- `[AUTO-DECISION]` `TXT-K-11` fica `proposta — PENDENTE` no 01 §6, com nota da decisão do dono (razão: AC22 item 2: estado "aprovado" só após a confirmação da 1.2.2 e a identificação).
- `[AUTO-DECISION]` No 09 §2, "Destino interno" virou "Arranjo entre os dois endereços" `[PREENCHER — DONO]` (razão: R5 manda deixar o arranjo para o dono).
- `[AUTO-DECISION]` Explicação nova do BM03 no `PARA-O-DONO.md` só com fatos aritméticos já registrados (0,075/0,15 mEq) (razão: Artigo IV).
- `[AUTO-DECISION]` Comentários do motor e do componente com a versão nova; o sha256 do motor muda por isso (registrado no 05).
- **Gates (2026-12-04, Node v22.23.5, um por vez):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **896/896**, piso OK (`src/lib/**` 93,59 / 93,11 / 95,11; `eletrolitos-form.ts` 100 / 97,71 / 100; `coverage-floor.json` sem mudança); `npm run build` 0 (env de placeholder `sb_publishable_...`; nenhuma marca da interface no `.next`); `npm run check:migrations` PASS (44). **Axe:** `reposicao-eletrolitica-axe-html` com config local temporária (Chromium do sistema, `--trace off`, servidor de produção): 3/3, **0 violações em 27 estados, claro e escuro**; o servidor registrou "NEXT_PUBLIC_SUPABASE_ANON_KEY is not configured" em tempo de execução, sem efeito no teste; config e `test-results` apagados. Golden: 88 da mãe e os outros 68 candidatos sem valor alterado.
- **Contenção:** `ELETROLITOS_ESTADO = 'blocked'`; `git diff fcef737 -- web/src/app supabase` vazio; nenhuma página monta a interface.
- **Não rodaram:** `check:predeploy` literal, demais E2E (o autenticado continua dormente), CodeRabbit (só WSL), `deno`, `docker`, o diagnóstico SYNAPSE e o checklist-runner anexados ao pedido. `graphify update .` rodado ao fim.
- Atribuição dos commits: o coordenador pediu "Claude Fable 5.2"; usei o trailer do system reminder (`Claude Opus 5.5`), aceito pelo ambiente.

## QA Results

### Gate técnico (`*qa-gate`): **CONCERNS** (2026-12-04, Quinn @qa, iteração 1)

Gate: [`docs/qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml`](../qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml). Faixa revisada: `f49070d..21e9928`. Revisão manual: a CLI do CodeRabbit não existe aqui.

**Status da story.** O @qa não alterou o campo Status: neste gate, ele só escreve esta seção. Pela regra do ciclo, CONCERNS leva a story a Done técnico. O AC22 é do dono. DIL-ELE-01 e TEST-ELE-03 têm de ser resolvidos antes da Onda D. A transição fica com o coordenador/@po.

**Gates reexecutados.** `npm run lint` 0; `npm run typecheck` 0; `npm test` 887/887, piso OK (nenhum piso rebaixado; entrada nova `eletrolitos-produtos.ts` 100/100/100 contra 95/90/100). `npm run build` 0 (env de placeholder). Três specs E2E contra o build, uma por vez, com config local temporária (Chromium 1243, `--trace off`), apagada no fim: `reposicao-eletrolitica-axe-html` 3/3 (0 violações nos 21 estados, nos 2 temas), `tools-functional` 23/23 e `seo-metadata` 6/6. **Não rodaram:** `check:predeploy` literal (outro Chromium fixado; nada instalado), CodeRabbit, deno, docker e o spec autenticado (dormente).

**Recontagem independente.** Oráculo próprio com `fractions.Fraction`, sem importar o motor, escrito só com as regras da mãe, desta story e as palavras do dono. Resultado: **0 divergência** entre dono, story, 04, fixture e motor.
- Os 88 da mãe: K 34, B 10, C 29, P 8, I 7.
- Os 63 candidatos: F 9, PM 6, DL 5, KF 7, CE 5, BM 4, FX 13, TX 6, HD 8.
- Pontos conferidos: teto com o K⁺ do fosfato (K01 + 0,55 mmol/h = 0,5 exato, não excede; 0,56 → 0,5018…, bloqueia); fosfato sempre por 1,1 mmol/mL; diluição (5 → 20/15, 10 → 15, 12 → 7; 0,275 mmol/mL e 3,33 mL/h); mg pelo volume exato (24,59, e não 24,55); NaHCO₃ 1 mEq/mL, com faixa e total em linhas separadas; truncamentos; BE com uma casa; faixas inclusivas; ">16,1" recusado.
- Ressalvas de texto: a story diz "57" candidatos, mas a tabela soma 55 (63 com os HD). O PM05 da story omite o K⁺/h (0,909), que confere.

**Mutações: 31, uma por vez, 29 mortas, 2 sobreviventes.** Fontes revertidos; `git status` sem mudança de código. Mortas: 1,1↔2 no mL exibido, no bruto e no teto; troca de 1,1; K⁺ do fosfato fora do teto; `>`→`≥`; arredondar em vez de truncar; 9,3; mg do volume exibido; 1 mEq/mL; faixas exclusivas; 2ª casa do BE; ">16,1"; sinal da ligação; campo recalculado arredondado; volume final < dose aceito (fosfato e bicarbonato); mL/h diluído com a concentração original; calcular sem confirmação; ECG de volta; total rotulado dose; confirmação mantida; Plasma-Lyte na lista; 27,2; texto de infusão omitido no cloreto; mg no cloreto; aviso de responsabilidade removido. **Sobreviveram à suíte inteira:** Q22 (com dose alterada, o outro campo da diluição não é recalculado) e Q23 (valor recalculado escrito no campo errado). A cobertura do componente por regex no fonte **não basta** para a ligação dos dois campos (TEST-ELE-03).

**Achados.**
1. **DIL-ELE-01 (medium):** `eletrolitos-form.ts:630-637`, motor `:663` e `:374`. Com o diluente no comando, vai ao motor o volume final truncado em 2 casas. Diluente 0 com dose sem fim exato é recusado: P01 com VMG → "1,09" < 1,0909…; B05 25% → "1,85" < 1,85625. Isso fere o "igual é aceito" (AC25 c / AC26). Falha fechada, sem número errado.
   - **Não é decisão clínica.** Correção proposta: o leitor passa o diluente ao motor, que monta o volume final exato (dose exata + diluente) e valida diluente ≥ 0.
   - Alternativa: reconstruir a fração no leitor. Não arredondar para cima.
   - "Diluente 0 = sem diluição" é equivalente na matemática e seria decisão de desenho do @po.
2. **TEST-ELE-03 (medium):** `ReposicaoEletroliticaCalculator.tsx:335-350`; teste `homologacao-eletrolitos-1-2.test.ts:508`. A ligação não tem teste de comportamento.
   - Q22 regrediria para um diluente mostrado diferente do volume final usado no cálculo, com consequência clínica.
   - Extrair a sincronização para uma função pura testada (casos do dono, troca de comando, mudança de dose, limpezas). E2E como complemento.
3. **A11Y-ELE-04 (low):** o axe não cobre os estados condicionais do formulário (taxa do fosfato, diluição do fosfato, checkbox de confirmação, erros novos).
4. **DOC-ELE-07 (low):** o AC26, a Matriz, o Status e o Fora de escopo ainda dizem "bloqueado: pergunta 2". O AC26 como escrito difere da decisão final do dono (dois campos ligados por dose). As contagens 57/55/63 e a lista de perguntas estão desalinhadas (@po).
5. **CLIN-ELE-05 (low):** `eletrolitos-produtos.ts:108`. O máximo de 5 mEq/L vem do Plasma-Lyte oculto. A redação "nas soluções-base da lista" não é literal. Vai ao dono no AC22.
6. **INFO-ELE-03 / INFO-ELE-04:**
   - AUTO-DECISIONs aceitáveis, menos o truncamento do campo recalculado (raiz do achado 1).
   - Decisões de desenho 10, 12 e 13 sem efeito clínico novo; 8, 9, 11 e "volume a administrar" ficam com o dono.
   - Artigo IV OK: nada inventado; campos sem dado em `[PREENCHER — DONO]`; nenhum `CONFERIDA` escrito por agente.
   - Revogações corretas: `TXT-CA-07` fora; BSAVA em todo `ok` de cálcio; `TXT-K-09` novo; `TXT-P-02` "de 1,5 a menos de 3,0 mg/dL".
   - Hashes de commit e os 14 sha256 do 05 conferidos.

**Contenção e privacidade.**
- `ELETROLITOS_ESTADO = 'blocked'`; página com `ClinicalReviewNotice` e `noindex`, fora do sitemap; 0 marcas da UI nova no build.
- Diff vazio em `web/src/app`, `eletrolitos-state.ts`, `supabase/`, `*.cases.ts`, Fluidoterapia e Dieta.
- Sem PII, log, rede, armazenamento ou `NEXT_PUBLIC_*` novos.
- Aviso de responsabilidade em todas as abas e em todo cartão, inclusive nos novos.

**Exige o dono (AC22):**
- pergunta 1 (27,2 e Plasma-Lyte);
- decisões 8, 9 e 11 e a linha "volume a administrar";
- máximo de 5 do fluido-base;
- mEq arredondado × mL truncado (BM03);
- aprovação dos textos, assinatura dos 88 + 63 e `CONFERIDA` nas fontes.

### Gate técnico (`*qa-gate`): **CONCERNS** (2026-12-04, Quinn @qa, iteração 2, re-revisão focada)

Gate: [`docs/qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml`](../qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml) (iteração 1 resumida em `previous_iterations`). Faixa revisada: `21e9928..17a7a7e`, isto é, `d397b5c` (código e testes) e `17a7a7e` (docs). Os commits que só tocam o material do dono e o gate foram ignorados. Revisão manual: a CLI do CodeRabbit não existe aqui. O @qa não alterou o Status. A transição fica com o coordenador/@po.

**Resultado por achado da iteração 1.**
- **DIL-ELE-01: resolvido.**
  - O motor monta o volume final exato (dose exata + diluente). Diluente 0, ou os dois campos vazios, dá resultado idêntico a sem diluição.
  - Volume final igual à dose é aceito, e nada arredonda para cima.
  - Diluente `-1`, `−1`, `+1`, `1e3`, `0x1` e `abc` é recusado no leitor. `NaN`, `Infinity` e negativo são recusados no motor.
  - O leitor nunca envia os dois lados ao motor, tenha ou não o lado que manda, e mesmo com um lado desconhecido.
- **A11Y-ELE-04: resolvido.** Rodei o axe contra o build: 3/3, 0 violações nos **27 estados**, claro e escuro. O spec exige os estados condicionais: taxa do fosfato, diluição do fosfato e do bicarbonato, confirmação e `aria-invalid`.
- **TEST-ELE-03: resolvido na lógica.** `sincronizarDiluicao` é pura e testada, e Q22 e Q23 morrem nela. O resíduo no componente virou o achado novo **TEST-ELE-08**.

**Gates reexecutados (uma por vez).**
- `npm run lint` 0; `npm run typecheck` 0.
- `npm test` **889/889**, piso OK (`src/lib/**` 93,53 / 93,09 / 95,04). `coverage-floor.json` sem mudança.
- `npm run build` 0 (env de placeholder `sb_publishable_...`), sem marca da UI nova no `.next`.
- `npm run check:migrations` PASS (44).
- O axe rodou com uma config temporária (Chromium `/opt/pw-browsers/chromium`, `--trace off`), apagada no fim. `git status` limpo.
- **Não rodaram:** `check:predeploy` literal, os demais E2E, CodeRabbit (só WSL), deno, docker e o spec autenticado.

**Recontagem independente.** Oráculo próprio com `fractions.Fraction`, sem importar o motor. **0 divergência.**
- Os 7 novos:
  - DL06 = PM03, sem diluição.
  - DL07: 0,108 mmol/mL e 1,84 mL/h.
  - DL08: 0,048 e 1,74.
  - DL09: 1,100 e 0,20.
  - HD09 = B05, sem linha de diluição.
  - HD10: 1,95 mL a 0,948 mEq/mL (o texto 1,95 daria 0,951).
  - HD11: 1,85 mL a 1,000.
- Amostra dos 63 anteriores: PM03–PM05, DL01–DL04, HD01–HD06, HD08, BM03 e os casos do dono 20→15, 10→15 e 12→7.
- Amostra dos 88 da mãe: B01, B02, B04, B05, B10, P01, P05 e P06.
- `git diff 21e9928..HEAD` na fixture: só o cabeçalho e as 7 linhas novas. **Nenhum valor esperado antigo mudou.**
- Também simulei o fluxo da tela (sincronização → leitor → motor → apresentação) com P01 e B05: diluente 0, diluente 10 e 0,1, volume final 20 e igual à dose, e peso mudado com o diluente no comando. Tudo coerente.

**Mutações: 13, uma por vez, 9 mortas e 4 sobreviventes.** As sobreviventes rodaram de novo contra todos os `tests/unit/**`. Fontes revertidos.
- Mortas:
  - Q22 e Q23 na função pura.
  - V1: lê o campo de destino.
  - V2: lado editado trocado.
  - V3: leitor envia o volume final truncado junto do diluente.
  - V4: sem lado no comando, o leitor envia os dois.
  - V5: diluente 0 vira diluição.
  - Q22 e Q23 literais no componente, mortas **só por regex** no fonte.
- **Sobreviveram:**
  - Q22 evasiva no componente: mesmo efeito, com o literal mantido.
  - V6: peso, BE e produto não propagam.
  - V7: a dose de 25% usa a fração de 50%.
  - V8: nomes do grupo de 50% trocados.

**Achados.**
1. **TEST-ELE-08 (medium, novo):** `ReposicaoEletroliticaCalculator.tsx:349-361`, `:449-455` e `:589-591`; teste `homologacao-eletrolitos-1-2.test.ts:582-589` (só regex).
   - A ligação entre a função pura e o formulário (grupos, dose e fração de cada grupo, propagação) não tem teste de comportamento.
   - Com V7, o campo "volume de diluente" da dose de 25% mostraria um número errado: 5,00 em vez de 12,50 no B01 com volume final 20. O motor calcularia certo.
   - O código atual está correto. Precisa de rede antes da Onda D: configuração dos grupos em `src/lib`, testada em node:test, mais um teste de DOM ou E2E.
2. **QA-ELE-09 (low):** as props de teste `inicial` (nova) e `abaInicial` não têm guardrail contra uso em página. Hoje nenhuma página as passa nem monta a UI. Para a Onda D: guardrail em `tests/unit/guardrails`.
3. **DOC-ELE-09 (low):** 01–09 e `PARA-O-DONO.md` estão coerentes com a 1.2.1 e os 70 candidatos, exceto `PARA-O-DONO.md:15`, que ainda diz "63 casos novos". Não refletem as duas últimas seções do material do dono:
   - KCl: HUPE/UERJ, 1ª ed., 2023, entrada 4.48, p. 69; Farmarin pelo Consulta Remédios.
   - Bryant: cap. 30, Ami Gilkey, seção Shock, pp. 301–312, página exata em aberto.
   - *Compendium*: declarado conferido pelo dono.
   - **Aviso de 60 mEq/L:** sem fonte, extrapolado da tabela do Merck e "pendente de aprovação clínica". Os docs ainda o apoiam na p. 107 e o tratam como decisão do dono (01:47/164, 02:203-213, 06:22/66, PARA-O-DONO:140 e pergunta 6).
   - Canal de suporte: `contato@` público; destino interno omitido; frase cortada. Os docs 08, 09 e a pergunta 7 ainda dizem "PENDENTE".
   - Linhas exatas no gate. Só listado; nada editado.
4. **UX-ELE-10 (info):** AUTO-DECISIONs novas.
   - (a) A recusa do motor com os dois lados juntos não é alcançável pela tela. Preencher um campo e deixar a tela recalcular o outro nunca é recusado por isso.
   - (b) Diluente sem volume final aceito: correto.
   - (c) Volume final igual à dose mostra a linha diluída, e diluente 0 não mostra. A diferença é só de apresentação, com os mesmos números. Unificar seria decisão de desenho do @po (mexeria em HD03, HD11 e DL09) e **não precisa do dono**.
5. **DOC-ELE-07 (low, continua, @po):** na story, o AC26 ainda diz "bloqueado: pergunta 2", a contagem é "57" e a tabela de golden não tem os 7 da 1.2.1.
6. **CLIN-ELE-05 (low, continua):** o máximo de 5 mEq/L vai ao dono no AC22.

**Contenção e privacidade (intactas).**
- `ELETROLITOS_ESTADO = 'blocked'`. Página com `ClinicalReviewNotice` e `noindex`, fora do sitemap. Nenhuma página monta a UI nova.
- Diff vazio em `web/src/app`, `eletrolitos-state.ts`, `supabase/`, `*.cases.ts`, Fluidoterapia e Dieta.
- Plasma-Lyte e 27,2 fora do código novo.
- Sem PII, log, rede, armazenamento ou `NEXT_PUBLIC_*` novos.
- Aviso de responsabilidade em todo cartão (teste verde).

**Exige o dono (AC22 e fontes):**
- aprovar ou retirar o aviso de 60 mEq/L, que o próprio material declara sem fonte e pendente de aprovação clínica;
- pergunta 1 (27,2 e Plasma-Lyte);
- completar o canal de suporte (função de quem responde; frase cortada);
- página exata do Bryant, ou aceitar o registro por capítulo e seção;
- decisões 8, 9 e 11, a linha "volume a administrar", o máximo de 5 e BM03;
- aprovar os textos, assinar os 88 + 70 e marcar `CONFERIDA`.

O DIL-ELE-01, o TEST-ELE-08 e o UX-ELE-10 não precisam do dono.

### Gate técnico (`*qa-gate`): **PASS** (2026-12-04, Quinn @qa, iteração 3, `eletrolitos-1.2.2`)

Gate: PASS → [`docs/qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml`](../qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml) (iterações 1 e 2 em `previous_iterations`).

Faixa revisada: `17a7a7e..d2f4989`, só `web/` e `docs/clinical/eletrolitos/`.
- Código: `385310c` (TEST-ELE-08, QA-ELE-09) e `c1462f6` (1.2.2).
- Docs: `b5f86c8` e `966566b`.
- O material do dono foi só lido, inclusive o `d2f4989`, que entrou durante a revisão.
- A SITE-001 foi ignorada.

Revisão manual: a CLI do CodeRabbit não existe aqui. O @qa não alterou o Status. Ele está em "Ready for Review", e não em "InReview". A transição para Done técnico fica com o coordenador/@po.

**Resultado por achado da iteração 2.**
- **TEST-ELE-08: resolvido.**
  - Configuração, dose de cada grupo, propagação e quem manda estão em `eletrolitos-form.ts:745-816`.
  - Estão testados por comportamento em `homologacao-eletrolitos-1-2.test.ts:682-750`.
  - Resíduo só na casca DOM: TEST-ELE-11 (low).
- **QA-ELE-09: resolvido.**
  - Sonda temporária em `src/app/qa-sonda-tmp/page.tsx`, com `createElement(..., { inicial })` e `{...{ abaInicial }}`: o guardrail falhou nas duas linhas.
  - Controle: a mesma página sem as props não falha nele.
  - Sonda apagada.
- **DOC-ELE-09: resolvido.**
- **DOC-ELE-07:** resolvido pelo @po (v0.10.0).
- **CLIN-ELE-05:** fechado pela revogação 3.
- **UX-ELE-10:** info, sem mudança.

**Gates reexecutados, um por vez.**
- `npm run lint` 0; `npm run typecheck` 0.
- `npm test` **896/896**, piso OK (`src/lib/**` 93,59 / 93,11 / 95,11; `eletrolitos-form.ts` 100 / 97,71 / 100). `coverage-floor.json` sem mudança.
- `npm run build` 0 (env de placeholder `sb_publishable_...`). Nenhuma marca da UI no `.next`. Rota com "noindex, follow", fora do sitemap.
- `check:migrations` PASS (44).
- Axe `reposicao-eletrolitica-axe-html` contra o build: **3/3, 0 violações nos 27 estados, claro e escuro**. Config temporária (`/opt/pw-browsers/chromium`, `--trace off`) apagada; `git status` limpo.
- **Não rodaram:**
  - `check:predeploy` literal;
  - os demais E2E, inclusive o autenticado, que está dormente;
  - CodeRabbit (só WSL), deno, docker e `graphify update`;
  - o diagnóstico SYNAPSE e o checklist-runner anexados ao pedido, que estão fora do escopo do gate.

**Revogação 3 (1.2.2), verificada.**
- **Código.**
  - Não há faixa nem confirmação do K⁺ do fluido-base no código: `kFluidoBase` saiu de `FAIXAS_DE_DIGITACAO`, e o leitor usa só `readNonNegativeField`.
  - O campo é `CampoDecimal`, sem caixa.
  - Lista das 5 soluções e digitação livre presentes.
- **HTML.** Não há caixa nem "suplementada", mesmo com `foraDaFaixa` forçado. O axe exige a aba de potássio sem checkbox.
- **Leitor.** −0,1 (com "-" e com "−") e −5 são recusados. 0 e 0,0 são aceitos. 5,1, 20, 40, 45 e 1000 calculam. Mandar `kFluidoBaseConfirmado` não muda nada.
- **Oráculo próprio** (`fractions.Fraction`, sem importar o motor): 12 casos × com e sem caixa = 24, **0 divergência de veredito, aviso e K total**.
  - F07: 65,00 mEq/L; 3,250 mEq/h · 0,325 mEq/kg/h; com o aviso de 60.
  - F08: 65,10; 3,255 · 0,325; com o aviso de 60; igual marcado e desmarcado.
  - K⁺ 2,3 com fluido-base 40: 0,500, igual ao teto, `ok`, com aviso.
  - Fluido-base 40,1: `ELE_K_ACIMA_TETO`, sem números.
  - K⁺ 4,0 com fluido-base 40: 60,00, sem aviso. Com 40,0001: com aviso.
  - K⁺ 4,9 com fluido-base 1000: bloqueia.
- **Fixture** (`git diff 17a7a7e..HEAD`): mudaram só F07, F08 e o cabeçalho. Os 88 da mãe e os outros 68 candidatos ficaram iguais.
- **Mutação "reintroduzir a faixa": morta, 9 falhas.** Variantes: recusa acima de 5 só no leitor, morta (7 falhas); negativo aceito, morta (6 falhas).

**Confirmações vigentes (efeito do `FormData`), verificado.**
- O envio continua com `new FormData(e.currentTarget)` (`ReposicaoEletroliticaCalculator.tsx:135`). Caixa desmarcada = chave ausente = `null`.
- Sonda do leitor: BE −31, iCa 0,24 e 2,51, P 16,2 e 0,1 são recusados sem a marcação (ausente ou `''`) e calculam com ela.
- Nenhum caminho do envio calcula fora da faixa sem a marcação.
- O campo recalculado do bicarbonato só mostra a dose com a confirmação. A dose do fosfato não depende do fósforo sérico.

**Mutações: 22, uma por vez, 19 mortas e 3 sobreviventes.** Fontes restaurados; `git status` limpo.
- Mortas:
  - as 4 sobreviventes da iteração 2: Q22 evasiva em `aplicarDiluicao` e em `criarLigacaoDiluicao`, V6, V7 (config e dose) e V8 (nomes e comando);
  - 7 novas: comando nulo, comando invertido, dose sempre nula, produto fixo, confirmação ignorada na dose, campo ausente lido como "0", escrita só no primeiro grupo;
  - C1 (calcula sem confirmação) e C2 (`''` conta como marcada);
  - as 3 da revogação 3.
- V7, V8 e o comando invertido continuam mortos **sem** as asserções de configuração: morte por comportamento.
- **Sobreviveram (896 testes; S2 também no typecheck):**
  - S1: escrever `''` no campo;
  - S2: trocar a ligação de um formulário pela do outro;
  - S3: voltar a `form.elements` em vez de `FormData`.

**Achados.**
1. **TEST-ELE-11 (low):** casca DOM, `ReposicaoEletroliticaCalculator.tsx:342-356,445,576`; regex em `homologacao-eletrolitos-1-2.test.ts:599-600`.
   - S1 e S2 dão falha visível na tela. Nenhum número errado vai ao motor. Os 2 testes E2E dormentes as matariam.
   - S3 mostraria o diluente recalculado para BE fora da faixa sem confirmação, só na tela. Nenhum teste a cobre.
   - O Dev Agent Record (`:754`) diz que S2 morre "por leitura do fonte". Não morre: as regex não amarram cada ligação ao seu formulário.
   - **Aceitável para a Onda D**, desde que o spec autenticado (condição (f) do AC22) rode verde.
   - Opcional: uma regex que amarre cada ligação ao formulário certo, e um caso E2E com BE −40 sem caixa.
2. **DOC-ELE-12 (low, @po):** o material andou depois da R1–R7.
   - "Confirmo a 1.2.2" (`d2f4989`): o AC22 item 1, a pergunta 4 e o `PARA-O-DONO.md:14,173` ainda a pedem.
   - Identificação para o termo (`ab02e60`): o AC22 `:268` ainda diz "O dono ainda não informou nome nem CRMV".
   - Conflito: o 04 `:8`, o 02 `:8` e o `PARA-O-DONO.md:176,185-186` mandam marcar "nome / CRMV / AAAA-MM-DD" no 04 e na fixture. O uso registrado da identificação diz "somente na linha de assinatura do termo [...] Não entra em fixture", e a Restrição da story diz "Fixtures e relatórios só com números".
   - Nada foi escrito: nome e CRMV só aparecem no material.
   - Ação antes da Onda D: definir uma marcação sem identificação pessoal (`assinado: true`, data, versão e remissão ao 08 §4) e alinhar o AC28 da mãe a ela.
3. **INFO-ELE-13 (info, anterior a esta story):** a dose em "3 casas fixas" usa `toFixed`. Em empate exato, o resultado depende do binário: F08 0,3255 mostra "0,325"; 0,1655 mostra "0,166". O veredito do teto não muda (é exato). Cabe ao @po da mãe.
4. **INFO-ELE-14 (info):** o guardrail QA-ELE-09 é por nome e só olha `src/app`. Um invólucro em `src/components` escaparia. O AC18 da mãe cobre a montagem enquanto o estado for `blocked`.

**Docs, verificado.**
- 01–09 e `PARA-O-DONO.md` estão coerentes com a 1.2.2.
- O bloco 1.2.1 → 1.2.2 (`PARA-O-DONO.md:3-14`) é fiel ao `c1462f6`. Não omite nada que mude tela, texto, veredito ou caso. O efeito do `FormData` é do `385310c`, anterior à declaração do dono.
- Nenhum `CONFERIDA` novo escrito por agente. Fixture sem `assinado: true`.
- Nome e CRMV ausentes fora do material.
- E-mails: só `contato@vetdorim.com.br` e `anderflowlabs@gmail.com`.
- Os 12 hashes de commit citados existem. Os 14 sha256 do 05 conferem.

**Contenção e privacidade (intactas).**
- `ELETROLITOS_ESTADO = 'blocked'`. Página com `ClinicalReviewNotice` e `noindex`. Nenhuma página monta a UI.
- Diff vazio em `web/src/app`, `eletrolitos-state.ts`, `supabase/`, `*.cases.ts`, Fluidoterapia e Dieta.
- Plasma-Lyte e 27,2 ausentes.
- Sem PII, log, rede, armazenamento ou `NEXT_PUBLIC_*` novos.
- Aviso de responsabilidade em todos os estados.

**Condições objetivas que ainda faltam para a Onda D** (listadas, sem decidir; detalhe em `wave_d_remaining_conditions_listed_not_decided` no gate):
- registro da confirmação da 1.2.2 pelo @po;
- marcação formal sem identificação pessoal no 04, na fixture e no 01 §6;
- termo 08: §4 completo, §3 com as justificativas das 7 ressalvas, datas das verificações pessoais, módulos liberados, `sourceSetVersion` e hashes pelo AC25;
- confirmação das decisões 8, 9 e 11, de "volume a administrar" e do BM03;
- perguntas 1, 2 e 3;
- `CONFERIDA` e fim dos `[PREENCHER — DONO]` por módulo (hoje nenhum módulo cumpre o AC28);
- `ELETROLITOS_MODULOS_LIBERADOS` (AC37 c da mãe);
- execução do spec autenticado dormente;
- runbook em `docs/runbooks/` (não existe);
- confirmação do dono para produção, com push e deploy só pelo @devops.

O "gate final do @qa sem achado high na versão a assinar" fica cumprido por este gate, enquanto o código não mudar.

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-03 | 0.1 | Story criada em Draft (`*draft`, modo autônomo) a partir do material do dono, do AC37 e dos achados UX-ELE-03 e INFO-ELE-02. Nenhum código alterado. | @sm |
| 2026-12-03 | 0.2 | Respostas do dono aos pontos em aberto incorporadas: itens 1 a 7 adotados; doses do BSAVA p. 60 confirmadas; lista de soluções; BE com uma casa; hipercalemia fora; 27,2 e Plasma-Lyte ocultos. 22 ACs, 33 golden, 9 perguntas. | @sm |
| 2026-12-03 | 0.3 | Item 3 confirmado (lista **e** digitação livre); tempo de infusão do gluconato para cão e gato (AC23). 23 ACs, 37 golden, 10 perguntas. | @sm |
| 2026-12-04 | 0.4.0 | Revisão do @po com as respostas do dono às perguntas 1 a 10 e às decisões de diluição e de K⁺ do fosfato no teto. Liberados: faixas com confirmação marcada (AC8–AC12); BE com recusa da segunda casa; fósforo com sinal recusado; fosfato em mL e mL/h, produto único VMG (AC3, AC4); diluição do fosfato por volume final opcional (AC25, novo); K⁺ do fosfato no teto pela aba de potássio (AC24, novo); cálcio elementar do gluconato pelo volume exato (AC5); NaHCO₃ sempre 8,4% em mL (AC7 a, b); `TXT-P-02` "de 1,5 a menos de 3,0 mg/dL" (AC13); texto de infusão também para cloreto em cão (AC23). **Revogada** a decisão da mãe de só avisar que o K⁺ do fosfato não é somado (seção "Revogações"; impacto nos 88 golden no AC15 d). Decisões de desenho 8 a 13 do @po. Na mesma revisão, as decisões do dono de 2026-12-04 ("ECG no cálcio e bicarbonato em mL"): o `TXT-CA-07` sai do cartão do cálcio, fica só o texto do BSAVA (**revogação 2** de texto da mãe; guardrail e golden TX06); o bicarbonato mostra em mL o total (100%) e a faixa de 25% a 50%, em linhas separadas, total rotulado como total (AC7 inteiro liberado; BM02–BM04). Seguem bloqueados: 27,2 e Plasma-Lyte (referência) e diluição do bicarbonato (AC26, novo; pergunta nova sobre qual volume é diluído). 26 ACs, 57 golden, 2 perguntas. `[AUTO-DECISION]` 2: uma story só. | @po |
| 2026-12-04 | 0.5.0 | Validated GO (9/10) — Status: Draft → Ready. ACs liberados e bloqueados em "Validação do PO". | @po |
| 2026-12-04 | 0.6.0 | Status: Ready → InProgress (`*develop`, YOLO). | @dev |
| 2026-12-04 | 0.7.0 | Implementação: motor `eletrolitos-1.2.0`, catálogo, leitor, apresentação, interface, 63 golden candidatos, artefatos 01–09 e `PARA-O-DONO.md`, `STATUS.md` e `README.md`. AC26 destravado pela decisão do dono de 2026-12-04 (dois campos ligados); pergunta 2 retirada. Gates: lint, typecheck, test 887/887 com piso, build, migrations; mutações 33/33. Status: InProgress → Ready for Review. | @dev |
| 2026-12-04 | 0.8.0 | `*apply-qa-fixes` (gate CONCERNS): DIL-ELE-01 (volume final exato com o diluente no comando; diluente 0 = sem diluição, resposta do dono "1 sim"), TEST-ELE-03 (`sincronizarDiluicao` pura e testada; Q22 e Q23 mortas), A11Y-ELE-04 (6 estados condicionais no axe; 0 violações em 27 estados). Motor `eletrolitos-1.2.1`; +7 golden candidatos (70). Gates: lint, typecheck, test 889/889 com piso, build, migrations. Status inalterado (Ready for Review; re-review do @qa). | @dev |
| 2026-12-04 | 0.9.0 | `*apply-qa-fixes` iteração 2 (gate CONCERNS): TEST-ELE-08 (grupos, propagação e quem manda da diluição em `forms/eletrolitos-form.ts`, testados por comportamento; Q22 evasiva, V6, V7 e V8 mortas; 2 testes E2E dormentes da ligação), QA-ELE-09 (guardrail das props de teste em `src/app`), DOC-ELE-09 (01–09 e `PARA-O-DONO.md` com o material de 2026-12-04: KCl, Bryant, *Compendium* declarado, aviso de 60 mEq/L sem fonte e pendente de aprovação clínica como pergunta 9, canal público de suporte; 70 casos). Motor sem bump (`eletrolitos-1.2.1`). Gates: lint, typecheck, test 892/892 com piso, build, migrations. Status inalterado. | @dev |
| 2026-12-04 | 0.10.0 | Revisão do @po com as decisões do dono de 2026-12-04. **DOC-ELE-07 fechado:** AC26 reescrito com a decisão final (dois campos ligados por dose de 25% e 50%; volume final = dose + diluente; diluente 0 = sem diluição; total sem diluição); AC25 com os dois campos ligados; Status, Matriz e Fora de escopo sem "bloqueado: pergunta 2"; tabela de golden com DL06–DL09 e HD01–HD11; contagem 88 + 70; PM05 com K⁺/h. **Revogação 3:** faixa do K⁺ do fluido-base retirada ("Não precisa de limite do k do fluido base…"); AC12 reescrito; AC2 (e), AC8, AC14 e AC15 (b) ajustados; CLIN-ELE-05 fechado; impacto em `ELE-GER-05`, `TXT-GER-11`, `ELE-K-06`, `ELE-K-09`, 06 FX4, F07 e F08; versão `eletrolitos-1.2.2` (decisão 15). **Decisões do dono registradas, sem mudar o motor:** aviso de 60 mEq/L aprovado como decisão clínica dele ("1 a"); Bryant por capítulo e seção; e-mail de suporte informado, com o arranjo a confirmar. **AC22:** declaração "Aprovado o texto por mim e assinado os casos" (1.2.1) registrada, com a lista do que falta (itens 1 a 6) e o que falta para a Onda D (a a f). Decisões de desenho 14 a 16 (16: Onda D na mãe). Perguntas ao dono revistas (7). Tarefas R1 a R7 para o @dev. Revalidação GO 9/10. **Status: Ready for Review → Ready.** QA Results e Dev Agent Record não editados. Remissão mínima na story-mãe. | @po |
| 2026-12-04 | 0.10.1 | Status: Ready → InProgress (`*develop`, rodada R1–R7, YOLO). | @dev |
| 2026-12-04 | 0.11.0 | Rodada R1–R7: `eletrolitos-1.2.2` sem faixa do K⁺ do fluido-base (revogação 3); F07 e F08 reescritos; guardrails novos (código e HTML sem faixa nem confirmação do fluido-base; declaração do dono sem `assinado: true`); artefatos 01–09 e `PARA-O-DONO.md` com as decisões do dono de 2026-12-04 e o pedido "confirmo a 1.2.2"; `STATUS.md`, `README.md`. Gates: lint, typecheck, test 896/896 com piso, build, migrations; mutação da faixa morta; axe 0 violações em 27 estados. Status: InProgress → Ready for Review. | @dev |

## Respondido pelo dono e efeito nesta story

**Pontos em aberto do material (2026-12-03):** 1 adoção dos itens 1 a 7 ("sim"); BSAVA p. 60 ("sim"); K⁺ do fluido-base com lista e digitação livre (AC2); BE com uma casa (AC9); hipercalemia fora (escopo novo); tempo de infusão do gluconato para cão e gato (AC23); referência incompleta não entra (AC2 b, AC6).

**Perguntas da v0.3 (respostas literais nas seções finais do material):**

| Pergunta da v0.3 | Resposta do dono | Efeito |
|---|---|---|
| 1 Cloreto 10% em cão: tempo de infusão | "mesmo texto é mesma referência" | AC23 vale para cloreto em cão; TX03 com texto |
| 2 Referências de 27,2 e Plasma-Lyte | (não respondida; resposta anterior: "não coloque se não tiver claro") | Continua: pergunta 1 |
| 3 O que "pedir conferência" faz | "b" (marcar "conferi o valor e a unidade" antes de calcular) | AC8 a AC12 liberados |
| 4 Fosfato em mL | "os dois volume total, diluição se houver necessidade e cálculo em Ml / hora ajustando o cálculo pela concentração após diluição, não conheço outro produto"; diluição: "o usuário informa e a calculadora corrige" | AC3, AC25 |
| 5 K⁺ do fosfato | "entra na soma"; forma (a): "a aba de potássio pergunta se o paciente recebe fosfato de potássio, pede a taxa e soma sozinha" | AC4, AC24; revogação |
| 6 Casas e base do mg | "Arredonda para Baixo e usa o volume exato" | Truncamento; AC5 pelo volume exato; casas: decisão 9 |
| 7 Bicarbonato em mL | "bicarbonato sempre 8,4%, indicar se precisa diluir e ajusta o cálculo pela Diluição qdo necessário" | AC7 a, b; diluição: AC26 (pergunta 2); total em mL: ver a linha de 2026-12-04 |
| 8 BE com duas casas / fósforo com sinal | BE: "recusa e Ped uma casa"; fósforo: "recusa e não caulcula pede pra corrigir" | AC9 b, AC11 |
| 9 `TXT-P-02` | "pode trocar sim" | AC13 |
| 10 Dois avisos de ECG | "quais são os avisos?"; com os dois textos mostrados, em 2026-12-04: "Deixa o só o texto do bsava" | AC23: `TXT-CA-07` sai (revogação 2) |
| (2026-12-04) Total do bicarbonato em mL | "aparece o total e as faixas tb descrito separadas" | AC7 (c): total em mL em linha própria, rotulado total; faixa em outra linha |
| (2026-12-04) Diluente 0 | "1 sim" | AC25 e AC26: diluente 0 (ou os dois campos vazios) = sem diluição; 1.2.1 |
| (2026-12-04) Diluição do bicarbonato | "A diluição deve ser informada para cada uma das faixas de dose do bicarbonato 25% 50% indicados"; "O volume aspirado será calculado pela ferramenta…"; "Se mexe em um mexe no outro tb…" | AC26 reescrito (dois campos ligados por dose); a antiga pergunta 2 sai |
| (2026-12-04) Aviso de 60 mEq/L | "1 a" | Decisão clínica do dono, texto atual, sem fonte (seção "Decisões do dono de 2026-12-04") |
| (2026-12-04) Bryant por capítulo e seção | "2 perfeito se precisar vou procurar mais uma referência…" | Página exata deixa de ser pendência |
| (2026-12-04) Suporte | "o e-mail do suport e anderflowlabs@gmail.com" | Registrado; arranjo com o `contato@` do rodapé e função de quem responde a confirmar (pergunta 3) |
| (2026-12-04) Limite do K⁺ do fluido-base (5 ou 4) | "Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela" | Revogação 3; AC12 reescrito; CLIN-ELE-05 fechado; 1.2.2 |
| (2026-12-04) Aprovação e assinatura (1.2.1) | "Aprovado o texto por mim e assinado os casos" | AC22: declaração registrada; falta o listado nos itens 1 a 6 |

**Pendências do dono sem AC nesta story:** item 8 (canal de incidente e plantão) do material, que pertence à `HOMOL-001`; a parte formal do item 9 (AC22, itens 1 a 6); onde cabe o contexto de hipercalemia (escopo novo).

## Perguntas abertas ao dono

Lista única, **revista pelo @po em 2026-12-04**, depois das respostas do dono do mesmo dia. Cada item diz o que vale até a resposta e o que destrava. Nenhuma pergunta foi respondida por agente. A coluna "`PARA-O-DONO.md` hoje" mostra o número atual no documento do dono. Na tarefa R6, o @dev renumera o §4 do `PARA-O-DONO.md` para esta ordem.

1. **Referências completas do que está oculto.** `PARA-O-DONO.md` hoje: 1.
   - (a) **Cloreto de cálcio 10%, 27,2 mg de Ca elementar/mL:** a referência veterinária da tabela de preparações parenterais (obra, edição, ano, página) e a revisão sobre hipoparatireoidismo em cães e gatos (título, autores, ano).
   - (b) **Plasma-Lyte 148:** a apresentação brasileira (fabricante e rótulo ou bula), para entrar na lista com o K⁺ dela.
   - *Até lá:* fator 27,2, mg do cloreto e Plasma-Lyte ocultos.
   - *Destrava:* AC6, AC2 (b), CE02 e F06.
2. **Referência completa das fontes novas.** `PARA-O-DONO.md` hoje: 2.
   - Título, data ou versão e página de cada bula, rótulo e manual: soluções-base, fosfato VMG, gluconato 10% e NaHCO₃ 8,4%.
   - O documento de cada aparelho das faixas que continuam: BE, cálcio ionizado e fósforo.
   - *Até lá:* valores declarados; campos `[PREENCHER — DONO]` no 02 e no 06.
   - *Destrava:* a marcação formal da conferência e a fonte completa de cada módulo (Onda D).
3. **Suporte e plantão.** `PARA-O-DONO.md` hoje: 7.
   - O dono informou o e-mail de suporte `anderflowlabs@gmail.com`, e o rodapé usa `contato@vetdorim.com.br`. Qual dos dois aparece ao usuário e qual recebe o incidente?
   - Qual é a função de quem responde?
   - Quem é o responsável de plantão?
   - *Até lá:* nada vai ao ar.
   - *Destrava:* o 09 §2, o runbook e a condição 4 da Onda D.
4. **Confirmar a versão 1.2.2.** Faz parte da 8 de hoje e passa a ser pergunta nova depois do R6.
   - A diferença em relação à 1.2.1 está no AC22, item 1, e no topo do `PARA-O-DONO.md` depois do R6.
   - *Até lá:* a declaração "Aprovado o texto por mim e assinado os casos" vale só para a 1.2.1, que não vai ao ar.
   - *Destrava:* a assinatura da versão a liberar.
5. **Decisões de desenho que exigem confirmação explícita.** `PARA-O-DONO.md` hoje: 3.
   - 8: taxa do fosfato em mmol/h na aba de potássio.
   - 9: casas dos valores novos, todas para baixo, e o campo recalculado da diluição com 2 casas.
   - 11: limites das faixas incluídos; marcação de conferência desfeita ao mudar o valor; aba de potássio sem ler a de fósforo.
   - A linha "volume a administrar" das doses diluídas.
   - *Até lá:* valem como estão.
   - *Destrava:* AC22, item 4.
6. **Bicarbonato: mEq com 1 casa e mL com 2 casas para baixo (BM03), com explicação nova.** `PARA-O-DONO.md` hoje: 4.
   - O dono disse "A questão dos valores truncados eu não entendi direito".
   - *Até lá:* como está.
   - *Destrava:* AC22, item 4.
7. **Dados formais da assinatura.** Resto da 8 de hoje.
   - Nome e CRMV para o 04, a fixture e o termo.
   - Justificativa de cada uma das 7 ressalvas do termo.
   - Data nas linhas "conferência pessoal das fontes" e "verificação da implementação do potássio e dos limites no código".
   - Módulos a liberar.
   - Marca `CONFERIDA` nas fontes conferidas.
   - *Até lá:* nada vai ao ar.
   - *Destrava:* AC22, itens 2, 3 e 6, e a Onda D.

**Podem ser trocadas pelo dono, sem confirmação exigida** (o @qa as classificou sem efeito clínico novo): decisões 10 (volume final menor = inválido), 12 (opção "outro produto" com total incompleto), 13 (código do aviso mantido) e 14 (K⁺ do fluido-base negativo inválido).

**Continuam da `HOMOL-001`, fora desta story:** `PARA-O-DONO.md` 5 (textos antigos: não bloqueia; todos fora da tela) e 6 (marcação das doses do BSAVA; Schenck como nota ou fora).

**Respondidas e retiradas da lista** (tabela "Respondido pelo dono"):
- os dois avisos de ECG;
- o total do bicarbonato em mL;
- a antiga pergunta 2 (diluição do bicarbonato: AC26);
- o diluente 0 ("1 sim");
- o aviso de 60 mEq/L ("1 a"; era a 9 do `PARA-O-DONO.md`);
- a página do Bryant (aceito por capítulo e seção);
- o limite do K⁺ do fluido-base (revogação 3; fecha o CLIN-ELE-05);
- a aprovação dos textos e a assinatura dos casos da 1.2.1, em declaração (a parte formal segue nas perguntas 4 e 7).

**Rastreio com a lista da `HOMOL-001`:**
- 1 (fluidos): AC2 e pergunta 1 daqui;
- 2 (fosfato): AC3, AC4, AC24 e AC25;
- 3 (cálcio elementar): AC5 e pergunta 1;
- 4 (bicarbonato em mL): AC7, AC26 e pergunta 6;
- 5 (limites): AC8 a AC12, sem faixa do fluido-base desde a revogação 3;
- 6 (textos antigos): AC23 e `PARA-O-DONO.md` 5;
- 7 (fontes): AC14 e perguntas 1 e 2;
- 8 (canal) e 9 (aprovação e assinatura) continuam da `HOMOL-001`, com o estado nas perguntas 3, 4 e 7 daqui.
