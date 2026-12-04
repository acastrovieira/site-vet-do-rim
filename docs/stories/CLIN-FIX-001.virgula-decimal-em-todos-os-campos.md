# CLIN-FIX-001 — Vírgula decimal em todos os campos numéricos

## Status

Draft (2026-12-04). Aguardando `@po *validate-story-draft` e as decisões do dono (seção "Decisões do dono"). Nada em produção; sem migration.

**Tipo:** correção de defeito clínico, pré-existente (SDC) · **Executor:** @dev (+ @ux-design-expert só se o dono aprovar texto novo, D2) · **Quality gate:** @qa `*qa-gate`, diferente do executor · **Fonte:** follow-up CLIN-009 do gate da ITER-005 (`docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:562-586`, severidade high) e achados TEST-LF-01, TEST-LF-02, TEST-LF-03 e REQ-LF-04 do gate da LAB-FIX-001 (`docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml`, achados `:115-160`).

**ID.** Padrão observado em `docs/stories/`: `ITER-NNN`, `LAB-FIX-001`, `HOMOL-001`, `SITE-001`. O prefixo `CLIN-NNN` já é de achados de QA (a `HOMOL-001` registra a colisão em `HOMOL-001...md:3`), por isso `CLIN-FIX-001` (prefixo `X-FIX-NNN` da `LAB-FIX-001`, e não `CLIN-009`, que é achado e não story).

## Story

**Como** veterinário que digita peso, creatinina, idade e outros valores clínicos com a convenção decimal do Brasil (vírgula),
**quero** que todo campo numérico digitado aceite "4,5" e "4.5" como o mesmo valor e recuse o que não consegue ler, com mensagem no campo,
**para que** nenhum valor clínico seja calculado, classificado ou gravado a partir de um número lido errado em silêncio.

## Contexto e problema

Fatos conferidos no código em 2026-12-04, sobre `main` em `dd392a3` (a branch `claude/cool-ride-psp3t5` é igual ao `main`). **Nada foi executado** (sem `node_modules`; nenhum navegador): tudo vem de leitura de código, dos gates e dos testes existentes. O que não pôde ser conferido está marcado "não verificado".

### O defeito

Com `<input type="number">`, o Chrome descartava a vírgula digitada: "1,5" virava 15 e "0,5" virava 5 (medido no Chrome do ambiente do @qa, en-US e pt-BR, gate da ITER-005 `:366-370`, `:508-512`). Com `type="text"` + `inputMode="decimal"`, a leitura passa a ser feita por `web/src/lib/forms/decimal-input.ts` (`readDecimalInput`, `:19-25`): só dígitos com no máximo um separador (vírgula ou ponto); sinal, expoente, letras e espaço no meio são recusados; "1.500" é 1,5 (sem milhar) e "1.234,5" é recusado.

### Risco clínico (exemplos do gate; não reproduzidos por mim)

- Peso 10 vezes maior, dentro da faixa e sem aviso: "4,5" kg vira 45 kg (gate ITER-005, no controle de peso; **hoje corrigido**, ver abaixo).
- Creatinina de IRA lida como 15 em vez de 1,5, com grau de IRA errado sem aviso (gate; **hoje corrigido**).
- Idade: "3,5" anos no cadastro de paciente vira 35 anos, que passa no `max=40` (**por leitura do código e por analogia com o gate; não verificado no navegador**, ver D2).
- Nas calculadoras contidas, o mesmo padrão (`type="number"` + `parseFloat`): peso "4,5" lido como 45 kg está dentro da faixa 0,1 a 200 de Dieta e Fluidoterapia (**não verificado no navegador**).

### As afirmações do STATUS, conferidas pelo código

O `docs/STATUS.md` (linha do Sprint 5) e o gate da ITER-005 descrevem o CLIN-009 como aberto em IRA, controle de peso, `PacienteForm` e "as 3 contidas". O código atual diz outra coisa:

| Afirmação do STATUS / CLIN-009 | Resultado no código de hoje |
|---|---|
| Controle de peso: "4,5" kg vira 45 e é registrado sem aviso | **NÃO confirmada.** Já corrigido: `ControlePesoTool.tsx:394-401` é `type="text"` + `inputMode="decimal"`, lido por `readPositiveDecimal(form.pesoKg, 200)` (`:223`, `:240`). Commit `a0b6b1f` (2026-12-03, `fix(ferramentas): vírgula decimal no controle de peso e na calculadora de IRA`), ancestral do `HEAD`. Teste: `web/tests/unit/clin009-virgula-peso-ira.test.ts`. O STATUS não foi atualizado depois desse commit (não verificado se há outra linha do STATUS que o registre). |
| IRA: "1,5" de creatinina vira 15 | **NÃO confirmada.** Já corrigida: `IRACalculator.tsx:278` (creat), `:337` (prevCreat), `:343` (hours) são `type="text"`; lidos por `web/src/lib/forms/ira-form.ts:34,43`. Mesmo commit `a0b6b1f`. |
| `PacienteForm`: o peso foi corrigido pela LAB-FIX-001; conferir se sobram outros campos | **Confirmada, e sobram 2.** `idade_anos` (`PacienteForm.tsx:271-280`) e `idade_meses` (`:287-296`) seguem `type="number"`, lidos por `Number(...)` (`:100-101`). O peso (`:303-315`) lê por `readPesoPaciente` (`paciente-form.ts:25-38`). |
| "As 3 contidas" (CLIN-009: DietaRenal 1, Fluidoterapia 3, ReposicaoEletrolitica 10) | **Confirmada nos números**: Dieta 1, Fluido 3 e Reposição **legada** 10 campos `type="number"` com `parseFloat`/`parseInt`. **Com duas ressalvas**: (1) a Reposição tem hoje dois componentes; o novo (`ReposicaoEletroliticaCalculator.tsx`) já usa texto + `readDecimalInput` via `eletrolitos-form.ts:98,191` (HOMOL-001 AC20 absorveu o CLIN-009 para ele) e o legado (`ReposicaoEletroliticaLegado.tsx`) é o que ficou com `type="number"`; (2) **nenhum dos três componentes é importado por página**: `dieta-renal/page.tsx`, `fluidoterapia/page.tsx` e `reposicao-eletrolitica/page.tsx` só mostram `ClinicalReviewNotice` + `robots: { index: false }`. Busca por importadores em `web/src` (excluindo testes) só achou as definições. |
| Resultado esperado do CLIN-009 | Existe um guardrail parcial: `web/tests/unit/guardrails/field-e-graficos.test.ts:146-161` proíbe `type="number"`, `parseFloat(` e `parseInt(` só em IRIS, controle de peso, IRA e Reposição nova, e declara as contidas "fora (intocáveis; não estão publicadas)". |

### Inventário (campos numéricos digitados em `web/src`)

Levantado com Grep (`type="number"`, `parseFloat(`, `parseInt(`, `Number(`, `valueAsNumber`, `inputMode`, `step=`, `parseLocalNumber`, `readDecimalInput`) e leitura de cada arquivo. Coluna "Hoje com 4,5": o que acontece com "4,5" digitado.

#### (a) Ferramentas públicas ativas (montadas por página)

| arquivo:linha | rota | campo | leitura hoje | "4,5" hoje |
|---|---|---|---|---|
| `IRISStagingModel.tsx:328,351,376,397` | `/ferramentas/estadiamento-iris` | creatinina, SDMA, UPC, PA sistólica | texto + `inputMode="decimal"`; `parseIrisForm` (`iris-staging.ts:63,79`) por `readDecimalInput` | 4,5 (pelo gate da ITER-005, iteração 3, provado no Chrome) |
| `IRACalculator.tsx:278,337,343` | `/ferramentas/injuria-renal-aguda` (atrás de `VetOnlyGate`) | creatinina atual, creatinina anterior, intervalo (h) | texto; `parseIraForm` (`ira-form.ts:34,43`) por `readDecimalInput` | 4,5 (teste `clin009-virgula-peso-ira.test.ts`; tela não verificada no navegador) |
| `ControlePesoTool.tsx:394-401` | `/ferramentas/controle-de-peso` | peso (kg) | texto; `readPositiveDecimal(.., 200)` (`:223,:240`) | 4,5 |
| `lab-free/FreeExamForm.tsx:319,341,353` (linhas dos `value=`; mapeamento campo a campo não verificado) | `/ferramentas/planilha-laboratorial` | valor, ref. mín., ref. máx. de cada parâmetro | texto; `parseLabNumber` (`lib/lab-free/reference-status.ts:19`) por `parseLocalNumber(.., {decimalComma:true})` | 4,5 (regra própria, ITER-001 D3) |
| `marketing/ProductDemo.tsx:328` | home | **não é entrada do usuário**: `parseFloat` de constantes `'3.2'`… do demo | n/a | n/a |

**Pendentes no grupo (a): 0.**

#### (b) Área `/lab`

| arquivo:linha | rota | campo | leitura hoje | "4,5" hoje |
|---|---|---|---|---|
| `app/lab/pacientes/novo/PacienteForm.tsx:303-315` (leitura `:81`, payload `:102`) | `/lab/pacientes/novo` | peso (kg) | texto; `readPesoPaciente` (`paciente-form.ts:25`) | 4,5 (LAB-FIX-001) |
| `PacienteForm.tsx:271-280` (leitura `:93,:100`) | `/lab/pacientes/novo` | **idade (anos)** | `type="number" min=0 max=40 step=1`; `Number(raw)`; `form.reportValidity()` (`:72`) | "3,5" provável 35, passa no `max=40` e grava 35 anos; **não verificado no navegador** |
| `PacienteForm.tsx:287-296` (leitura `:94,:101`) | `/lab/pacientes/novo` | **idade (meses)** | `type="number" min=0 max=11 step=1`; `Number(raw)` | "0,5" provável 5 (passa); "1,5" provável 15 (barrado pelo `max=11`); **não verificado** |
| `components/lab/ManualExamForm.tsx:359,367,376` | `/lab/pacientes/[petId]` e `/lab/pacientes/[petId]/laudos` | valor, ref. mín., ref. máx. | texto + `inputMode="decimal"`; `parseManualNumber` (`lib/lab/manual-entry-input.ts:41-52`) por `parseLocalNumber(.., {decimalComma:true})` | 4,5; "12.500" recusado (ITER-001 D3) |
| `components/lab/ReviewFields.tsx:68,106,126` | revisão de laudo (IA e extração local) | valor, ref. mín., ref. máx. | `inputMode="decimal"`; `parseEditableNumber` (`lib/lab/local-extraction/editable-number.ts:9-16`) por `parseLocalNumber(..)` **sem** `decimalComma` | 4,5; "6,123" fica ambíguo (sem valor) neste modo, e vale 6,123 no lançamento manual; se a diferença é intencional: não verificado |

**Pendentes no grupo (b): 2** (`idade_anos`, `idade_meses`).

#### (c) Calculadoras contidas (`ClinicalReviewNotice` + `noindex`; nenhuma montada por página)

| arquivo:linha | calculadora | campo (limites do HTML) | leitura hoje | "4,5" hoje |
|---|---|---|---|---|
| `DietaRenalCalculator.tsx:296-306` | Dieta renal | peso kg (`step 0.05`, min 0,1, max 200) | `type="number"`; `parseFloat` (`:221,:236,:260,:263,:322,:406`); `<form noValidate>` (`:269`); validação `isNaN \|\| <=0 \|\| >200` (`:222`) | por leitura, vírgula descartada (45); passa; **não verificado** |
| `FluidoterapiaCalculator.tsx:354` | Fluidoterapia | peso kg (`step 0.1`, min 0,1, max 200) | `parseFloat` (`:321`); `noValidate` (`:339`); `prepararFluidoterapia` recusa `!weight \|\| <=0 \|\| >200` (`lib/fluidoterapia-calculator.ts:162`) | idem; **não verificado** |
| `FluidoterapiaCalculator.tsx:410` | Fluidoterapia | horas de correção (`step 1`, min 1, max 48) | `parseInt` (`:322`); `NaN` cai em `RECOMMENDED_HOURS` (`fluidoterapia-calculator.ts:166`, `\|\|`) | entrada ilegível vira o valor recomendado em silêncio |
| `FluidoterapiaCalculator.tsx:420` | Fluidoterapia | perdas adicionais mL/h (`step 0.1`, min 0, max 500) | `parseFloat` (`:323`); `NaN` vira 0 (`fluidoterapia-calculator.ts:167`, `\|\| 0`) | entrada ilegível vira 0 em silêncio |
| `ReposicaoEletroliticaLegado.tsx:89,92,95` | Reposição (legado congelado), K⁺ | K⁺ sérico (0,5–8, step 0,1), peso (0,5–200), vazão mL/h (1–500, step 1) | `parseFloat` (`:74-76,78`); **sem `noValidate`**: o navegador aplica min/max/step | "0,8" lido como 8 passa no 0,5–8 (por leitura; **não verificado**) |
| `ReposicaoEletroliticaLegado.tsx:208,211,214` | idem, bicarbonato | HCO₃⁻ medido (1–40, step 0,1), peso (0,5–200), alvo (8–24, step 1) | `parseFloat` (`:189-191`) | **não verificado** |
| `ReposicaoEletroliticaLegado.tsx:274,277` | idem, cálcio | peso (0,5–200), dose (0,1–3, step 0,1) | `parseFloat` (`:256,:258`) | **não verificado** |
| `ReposicaoEletroliticaLegado.tsx:323,381` | idem, fósforo e outro módulo (nomes dos módulos: não verificado) | peso (0,5–200) | `parseFloat` (`:312,:364`) | **não verificado** |
| `ReposicaoEletroliticaCalculator.tsx:194,196` (`CampoDecimal`) | Reposição **nova** (HOMOL-001), não montada | todos os campos numéricos | texto; `eletrolitos-form.ts:98,191` por `readDecimalInput` | 4,5 (fora do escopo; já feito) |

**Pendentes no grupo (c): 14** (Dieta 1, Fluidoterapia 3, Reposição legada 10).

**Totais.** Pendentes: **16 campos** (0 em (a), 2 em (b), 14 em (c)). Já lidos por `readDecimalInput`: 8 em (a) (IRIS 4, IRA 3, peso 1), 1 em (b) (peso do paciente) e a Reposição nova em (c). Com regra própria e **sem mudança** (ITER-001 D3): planilha gratuita (3), lançamento manual (3) e revisão de laudo (3).

### Como convive com a regra própria do lab (ITER-001, D3)

`parseLocalNumber` e o lançamento manual têm regra própria, **decidida e preservada**: vírgula é decimal; ponto único com 3 dígitos ("12.500") é recusado como ambíguo; "6,123" vale 6,123 no lançamento manual. `readDecimalInput` tem outra regra, mais estreita e sem milhar: "1.500" vale 1,5. As duas regras **não são unificadas aqui**. Cada campo continua na regra do seu domínio: laudo e planilha (valor lido de exame) em `parseLocalNumber`; ferramentas e cadastro (valor clínico digitado de uma calculadora) em `readDecimalInput`. Esta story não troca nenhum campo de uma regra para a outra.

## Critérios de aceite

Os ACs de campo valem para os 2 campos pendentes do grupo (b) e, **se o dono decidir (D1)**, para os campos do grupo (c). Os AC de A a D valem para tudo que entrar no escopo.

### Leitura e recusa (todos os campos em escopo)

- [ ] **AC1. Vírgula e ponto equivalentes.** Dado um campo em escopo, quando o usuário digita "4,5" e depois "4.5", então os dois dão o mesmo valor numérico (4,5) e o mesmo resultado.
- [ ] **AC2. Entrada malformada recusada, nunca lida pela metade.** Dado um campo em escopo, quando o texto é "4,5kg", "1,5,2", "1.234,5", "-4,5", "1e2", "4 5" ou "abc", então o campo mostra erro (texto, `aria-invalid`, descrição associada, foco no primeiro inválido) e nenhum valor é gravado ou calculado. Vale a mesma lista para o texto vazio quando o campo é obrigatório. O campo opcional em branco continua sendo "não informado", e o opcional preenchido com texto ilegível é **erro**, nunca "em branco".
- [ ] **AC3. Nenhum valor clínico a partir de número mal lido.** Dado qualquer campo em escopo com entrada recusada pelo AC2, quando o formulário é enviado, então não há chamada à API (`/api/pets`) nem execução do motor da calculadora. Em particular, onde hoje a entrada ilegível cai num padrão (Fluidoterapia: `correctionHours` ilegível vira `RECOMMENDED_HOURS`; `additionalLosses` ilegível vira 0), a entrada ilegível passa a ser erro, e só o campo **vazio** usa o padrão atual.
- [ ] **AC4. Mensagem no campo.** Dado um erro de leitura, então a mensagem aparece junto do campo (não só em toast), sem incluir o valor digitado em log, evento ou relatório (invariante 7). Textos reaproveitam os já existentes (`"Resultado não é válido"`, `PESO_PACIENTE_MENSAGENS`, `"Peso inválido (0,1–200 kg)"`); texto novo só com aprovação do dono (D2).

### Limites e faixas atuais preservados

Nenhum limite é criado, ampliado ou reduzido. Os valores abaixo vêm do código atual.

- [ ] **AC5. `PacienteForm`.** Idade (anos): inteiro de 0 a 40; idade (meses): inteiro de 0 a 11 (HTML `min/max/step` em `PacienteForm.tsx:275-277,291-293`; a rota recusa não inteiro e fora dessa faixa, `api/pets/route.ts:70-71`); campo em branco continua `null`. Peso: o que a LAB-FIX-001 já faz (0,01 a 250 kg inclusive, até 3 casas; `paciente-form.ts:12`) **não muda**.
- [ ] **AC6. Dieta e Fluidoterapia (só se D1 incluir).** Peso: maior que 0 e até 200 kg inclusive (o que as validações aceitam hoje; ver D5 sobre o piso 0,1 da mensagem). Horas de correção: 1 a 48 (HTML). Perdas adicionais: 0 a 500 mL/h (HTML). Os limites do HTML eram ignorados em ambas (`noValidate`); preservar significa **não passar a aplicá-los como erro novo** sem decisão (D5).
- [ ] **AC7. Reposição legada (só se D1 incluir).** Limites do HTML hoje aplicados pelo navegador (não há `noValidate`): K⁺ 0,5–8, peso 0,5–200, vazão 1–500, HCO₃⁻ medido 1–40, alvo 8–24, dose de cálcio 0,1–3, todos inclusivos. Preservar, sem criar limite novo.
- [ ] **AC8. Campos já corrigidos não regridem.** IRIS (4), IRA (3), controle de peso (1) e Reposição nova mantêm leitura e limites (`clin009-virgula-peso-ira.test.ts`, `iter005-iris-unificada.test.ts`, `eletrolitos-decimal-exato.test.ts` seguem verdes sem alteração de asserção). Planilha, lançamento manual e revisão de laudo continuam em `parseLocalNumber` com a regra da ITER-001 D3 ("12.500" recusado).

### Idade como inteiro (decisão D2)

- [ ] **AC9 [D2].** Dado `idade_anos` ou `idade_meses`, quando o texto tem separador decimal ("1,5", "1.5"), então o campo recusa com mensagem (idade é inteira) em vez de ler 15 ou arredondar. Dígitos puros ("3", "03") continuam aceitos. Mantém `inputMode="numeric"` ou equivalente para o teclado do celular (detalhe do @dev).

### Servidor (REQ-LF-04)

Fato medido no gate: a rota e as RPCs concordam na faixa 0,01 a 250 kg, mas **não limitam as casas** do peso; 4.1255 enviado direto à API é gravado como 4.126 com `numeric(6,3)` (4.13 com `numeric(5,2)`, que é o que a produção tem até a LAB-FIX-001 AC8) (gate `:149-160`). Pelo formulário isso não ocorre.

- [ ] **AC10 [D3 = a ou b].** Se o dono escolher recusar na rota: dado o corpo de `POST /api/pets` ou `PATCH /api/pets/[id]` com `peso_atual` de mais de 3 casas decimais (ex.: 4.1255), então a rota responde erro de validação (mesmo formato dos demais erros de `optionalNumber`, `lib/api-validation.ts:206-224`) e nada é gravado; 4.125 e 4.12 continuam aceitos; faixa 0,01–250 inalterada. **Decidível por código, sem migration.** Teste de rota (`web/tests/unit/api-handlers-*.test.ts`, padrão já usado) com 4.1255 recusado e 4.125 aceito.
- [ ] **AC11 [D3 = b, decisão do dono + @data-engineer].** Limitar as casas também nas RPCs `create_pet` e `update_pet` exigiria migration nova (append-only, manifesto atualizado). **Esta story não desenha essa migration.** Pergunta para o @data-engineer: ver "Perguntas para outros agentes". Sem a resposta, AC11 fica fora.
- [ ] **AC12. Idade na API.** Nenhum AC: `optionalNumber(.., {integer:true})` já recusa não inteiro (`api/pets/route.ts:70-71`); só confirmar com um teste de rota se não houver (não verificado se existe).

### Testes pedidos pelo QA da LAB-FIX-001

- [ ] **AC13. TEST-LF-01.** A montagem do payload do `PacienteForm` (bloquear o inválido, montar o payload pelo leitor, mensagem por campo) sai de `PacienteForm.tsx:81-104` para uma função pura em `web/src/lib/forms/paciente-form.ts` (nome sugerido pelo gate: `buildPacientePayload(fd)`), com retorno `{ ok: true, payload } | { ok: false, campo, mensagem }`, testada sem React. O componente só chama a função. As mutações M12 (payload sem o leitor), M13 (guarda de inválido desligada), M16 (`maxLength` 8 → 4 truncando "4,250") e M17 (erro sumindo do campo) do gate passam a falhar na suíte. Cobrir também idade (AC5, AC9) no mesmo payload.
- [ ] **AC14. TEST-LF-02.** Teste de `readPesoPaciente` com a quarta casa **com ponto**: "4.1255" e "250.0001" recusados com `PESO_PACIENTE_MENSAGENS.casas`; "4.125" aceito. A mutação M09 (`split(',')` em vez de `split(/[.,]/)`, `paciente-form.ts:30`) passa a falhar.
- [ ] **AC15. TEST-LF-03.** (a) Guardrail textual: nenhum `{pet.peso_atual} kg` nem `${pet.peso_atual} kg` em `web/src/app` (o peso sempre passa por `formatPesoKg`; páginas `lab/pacientes/[petId]/page.tsx:237,427` e `lab/tutores/[id]/page.tsx:203`); mutações M18 e M19 passam a falhar. (b) O `input#peso_atual` tem `aria-invalid` e `aria-describedby` que inclui o id do erro; mutações M14 e M15 passam a falhar. Pode ser por teste de fonte ou de componente com `render.ts`, a critério do @dev (o gate aceita as duas).
- [ ] **AC16. Guardrail do CLIN-009 estendido.** O teste `field-e-graficos.test.ts:146-161` passa a cobrir `PacienteForm.tsx` e, **se D1 incluir**, os componentes contidos incluídos; ou, em vez de lista fixa, varre `web/src/components` e `web/src/app` por `type="number"`/`parseFloat(`/`parseInt(` com uma lista de exceções explícita e justificada (ex.: `ProductDemo.tsx:328`, constantes). O comentário "intocáveis" é atualizado conforme D1.
- [ ] **AC17. DOC-007.** O exemplo do JSDoc em `web/src/components/ui/Field.tsx:107` deixa de mostrar `type="number" step="0.1"` e mostra `type="text" inputMode="decimal"` + `readDecimalInput` (só comentário).

### Contenção (invariante 5)

- [ ] **AC18 [D1].** Se as calculadoras contidas entrarem no escopo: a mudança é **só a leitura do número** (e a entrada ilegível ser erro, AC3). Não muda o motor (`web/src/lib/dieta-renal-calculator.ts`, `fluidoterapia-calculator.ts`, `reposicao-eletrolitica-*.ts`), nenhum resultado clínico para entrada válida (os testes de caracterização, como `caracterizacao-fluidoterapia.test.ts`, seguem verdes **sem alteração**), nem a contenção: as três páginas seguem com `ClinicalReviewNotice`, `robots: { index: false }`, fora do sitemap, e **nenhuma página passa a montar o componente**. Qualquer teste que afirme a contenção continua verde.

## Escopo

### IN

- `PacienteForm`: `idade_anos` e `idade_meses` (AC5, AC9); extração da função pura do payload (AC13).
- Testes TEST-LF-01, TEST-LF-02, TEST-LF-03 (AC13 a AC15) e o guardrail (AC16).
- DOC-007 (AC17).
- Rota `/api/pets` e `/api/pets/[id]`: limite de 3 casas no peso **se D3 = a ou b** (AC10).
- Calculadoras contidas **somente se D1 incluir** (AC6, AC7, AC18), só a leitura do número.

### OUT

- Qualquer alteração de motor clínico, faixa, valor de referência, limite ou texto clínico das calculadoras.
- Reativar, montar ou indexar qualquer calculadora contida; a homologação delas (story própria, resposta do dono a D1 da ITER-006, `docs/STATUS.md` linha da Sprint 6).
- Trocar a regra de `parseLocalNumber`/lançamento manual/planilha (ITER-001 D3) por `readDecimalInput`, ou o contrário; unificar as duas regras.
- Migration, RPC e banco (AC11 só como pergunta). Aplicação da migration do peso em produção (AC8 da LAB-FIX-001, REL-LF-05): é do dono e do `@devops`.
- A11Y-LF-06 e a migração do `PacienteForm` para o componente `Field`: escopo da `ITER-005.1`.
- CLIN-010 (milhar na creatinina em µmol/L) salvo D4; CLIN-005/006, REL-005, TEST-005.
- Exibição de números com vírgula em telas de resultado das calculadoras (ex.: `DietaRenalCalculator.tsx:406` mostra `toFixed(2)` com ponto): não é entrada digitada; fora.
- Atualizar `docs/STATUS.md` e o gate da ITER-005 (o STATUS está defasado no CLIN-009; ver "Observações"): é do `@po`/`@qa`/coordenador, não desta story de implementação.

## Decisões do dono (pendentes)

Cada uma como pergunta fechada. Sem resposta, o @dev implementa só o que não depende dela (idade em AC5 sem AC9, testes AC13 a AC17).

| # | Pergunta | Opções | Efeito |
|---|---|---|---|
| **D1** | As 3 calculadoras contidas (Dieta 1 campo, Fluidoterapia 3, Reposição legada 10) entram nesta story, só com a leitura do número? Não há decisão registrada: o guardrail as chama "intocáveis; não estão publicadas", o gate da ITER-005 diz "contidas junto da homologação", e o STATUS diz que a story de homologação delas ainda será redigida. | (a) Não: ficam para a story de homologação. (b) Dieta e Fluidoterapia entram; a Reposição legada, não (está congelada e a nova a substitui). (c) As três entram. | (a): AC6, AC7, AC18 saem. (b): AC6, AC18. (c): AC6, AC7, AC18. **Recomendação do @sm (não é decisão): (a).** São 14 campos de componentes que nenhuma página monta; o risco hoje é nulo para o usuário e a homologação trocará esses componentes de qualquer forma (como a Reposição nova já trocou). |
| **D2** | Idade em anos e em meses é sempre inteira. Quando o veterinário digita "1,5" ou "1.5", o campo recusa com mensagem? E aprova-se o texto: **"Idade: use só números inteiros."**? | (a) Sim, recusa com esse texto. (b) Sim, recusa com outro texto (informar). (c) Não: aceitar e arredondar (descartada pelo @sm: arredondar é ler pela metade). | AC9. Texto novo precisa de aprovação; sem ela, o @dev reaproveita `"Resultado não é válido"`. |
| **D3** | A API passa a recusar peso com mais de 3 casas? Hoje ela aceita e o banco arredonda. | (a) Sim, só na rota (sem migration). (b) Sim, na rota e nas RPCs (migration, via @data-engineer). (c) Não, fica como está. | AC10 (a e b), AC11 (b). |
| **D4** | O CLIN-010 (creatinina em µmol/L com ponto de milhar, "1.200", lida como 1,2 mg/dL) entra nesta story? | (a) Não. (b) Sim, com a regra e o texto que o dono definir. | Sem texto novo sem o @ux (gate ITER-005 `:599`). |
| **D5** | O piso do peso no controle de peso, na Dieta e na Fluidoterapia é "maior que 0" (o que o código aceita hoje; 0,05 passa) ou 0,1 kg (o que a mensagem "Peso inválido (0,1–200 kg)" diz)? | (a) Manter como está (maior que 0) e corrigir só a mensagem em outra story. (b) Passar a recusar abaixo de 0,1 kg. (c) Mudar a mensagem para "maior que 0". | Hoje o limite do HTML (`min=0.1`) nunca era aplicado (`noValidate`); a divergência é anterior. Sem resposta, **(a)**: preservar o comportamento (AC5 a AC7). |

## Perguntas para outros agentes

- **@data-engineer (só se D3 = b):** `private.tenant_payload_number` e as RPCs `create_pet`/`update_pet` (`supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql:149-180,587,726`, linhas do gate) podem recusar mais de 3 casas em `peso_atual` sem alterar linhas existentes? Qual o desenho e o teste pgTAP? Não desenhei migration.
- **@ux-design-expert (só se D2 ou D4 trouxerem texto novo):** aprovar a redação.

## Dependências

- `web/src/lib/forms/decimal-input.ts` (leitor a reaproveitar, sem alterá-lo), `paciente-form.ts`, `ira-form.ts`, `eletrolitos-form.ts` (padrão de leitor puro + componente fino).
- LAB-FIX-001 (Done, CONCERNS) e ITER-005 (Done, CONCERNS): origem dos achados.
- D1 a D5. Nenhuma dependência de produção: **a migration `20261204120000` (peso com 3 casas) continua pendente em produção** (REL-LF-05) e não bloqueia nada desta story.
- Conflito de arquivo possível com a `ITER-005.1` (migração do `PacienteForm` para `Field`): combinar a ordem com o @po.

## Estimativa e riscos

**Estimativa (T-shirt): S sem as contidas** (2 campos, 1 função pura extraída, testes, guardrail, JSDoc; AC10 se D3). **+S** se D1 = (b); **+M** se D1 = (c) (14 campos em 3 componentes sem testes de componente). Valor: fecha o último item aberto do CLIN-009 (high) e as lacunas de teste do medium TEST-LF-01.

| Risco | Mitigação |
|---|---|
| Trocar `type="number"` por texto muda o papel no leitor de tela (spinbutton → textbox) e tira setas e `min/max` do HTML (visto na ITER-005, gate `:93-99`) | Aceito no gate da ITER-005; rodar `accessibility-axe.spec.ts` e o roteiro do leitor de tela para o campo de idade; texto de ajuda com a faixa |
| `form.reportValidity()` (`PacienteForm.tsx:72`) deixa de validar idade quando ela virar texto | AC5 e AC13: a faixa passa para a função pura, com teste |
| `NaN` caindo em padrão (Fluidoterapia) esconde entrada ilegível | AC3 |
| Mexer em calculadora contida e alterar resultado clínico | AC18: sem tocar no motor; caracterização verde sem alteração; revisão do @qa por mutação |
| Sem navegador neste levantamento: os "4,5 vira 45" da tabela (c) e da idade são por leitura/analogia | O @dev reproduz antes de corrigir, no Chrome (en-US e pt-BR); registrar o resultado no Dev Agent Record |
| Teclado de celular real pode não oferecer a vírgula (não testado nas ITER-005) | `inputMode="decimal"`; teste manual do dono (ver Fora de escopo/AC do dono) |
| `maxLength` no campo de peso (8) truncar valor válido | coberto por M16 (AC13) |

## Tasks / Subtasks (para o @dev; nada marcado)

- [ ] 1. Reproduzir no Chrome (en-US e pt-BR) "3,5" na idade e registrar. Escrever os testes que falham antes (TDD): idade com vírgula, `buildPacientePayload`, "4.1255" (AC1 a AC5, AC9, AC13, AC14).
- [ ] 2. `paciente-form.ts`: leitor de idade (inteiro, faixas de AC5) e `buildPacientePayload`; `PacienteForm.tsx`: idade como texto, erro no campo, foco no primeiro inválido, componente chama a função pura (AC5, AC9, AC13).
- [ ] 3. Testes TEST-LF-02 e TEST-LF-03 (AC14, AC15); rodar as mutações do gate (M09, M12 a M19) e registrar quais morrem.
- [ ] 4. Guardrail (AC16) e JSDoc do `Field` (AC17).
- [ ] 5. Se D3 = a ou b: `optionalNumber` com limite de casas, usado só em `peso_atual` das duas rotas; testes de rota (AC10).
- [ ] 6. Se D1 incluir: leitor puro por calculadora (padrão `ira-form.ts`), componente fino, entrada ilegível = erro (AC3, AC6, AC7, AC18); caracterização verde sem alteração.
- [ ] 7. Gate: `npm run lint`, `npm run typecheck`, `npm test`; `npm run check:predeploy` se o ambiente tiver o que ele exige.

## Dev Notes

- **Padrão a seguir:** `ira-form.ts` (leitor puro sem React, `readOptional`), `paciente-form.ts` (faixa + mensagens) e o teste `paciente-form-peso.test.ts`. REUSE de `readDecimalInput`; não criar parser novo.
- **Idade não é decimal:** `readDecimalInput` aceita "3,5"; para idade, o leitor puro deve recusar separador (AC9), com `/^\d+$/` depois do `trim`, e aplicar 0–40 e 0–11. É ADAPT mínimo, não troca de regra.
- Não usar `valueAsNumber` (não aparece hoje em `web/src`).
- **Fonte dos limites:** os da tabela vêm do HTML e das validações citadas; confirmar linha a linha antes de editar, porque houve mudança de linha entre commits.
- Caminhos que o `create-next-story.md` cita e **não existem** neste projeto (divergência registrada): `aiox-core/core-config.yaml` (o arquivo é `.aiox-core/core-config.yaml`), `{epicNum}.{storyNum}.story.md` (as stories usam `ID.titulo.md`), `docs/architecture/unified-project-structure.md` e os demais docs de arquitetura sharded, ClickUp (Epic/Backlog), `.aiox/` (runtime ausente) e `accumulated-context.md` (não encontrado no repositório). Vale o `.claude/CLAUDE.md`. Coerência entre stories: lida pelas stories e gates acima, não por `accumulated-context.md`.

## 🤖 CodeRabbit Integration

> `coderabbit_integration.enabled: true` em `.aiox-core/core-config.yaml`, mas a CLI só roda em WSL e **não está disponível neste ambiente** (padrão das stories `ITER-000` a `ITER-006`): a revisão é manual do @qa, registrada em QA Results.

- **Tipo:** Frontend (primário) + API (secundário, AC10) · **Complexidade:** Baixa (Média com D1 = c) · **Agentes:** @dev; @qa; @ux-design-expert só para texto novo.
- **Gates:** Pre-Commit (@dev) `coderabbit --prompt-only -t uncommitted` quando houver ambiente; Pre-PR (@devops).
- **Self-healing (@dev, light):** máx. 2 iterações, 15 min, só CRITICAL.
- **Foco:** regressão do valor clínico lido (mutação por separador), acessibilidade do campo de texto, ausência de PII em log (invariante 7), contenção das calculadoras (invariante 5).

## Definition of Done

- [ ] `npm run lint`, `npm run typecheck` e `npm test` (com o piso de cobertura) verdes, executados pelo @dev e reexecutados pelo @qa. `check:predeploy` se o ambiente permitir; senão, "não executado" declarado.
- [ ] TDD: para cada AC de código, o teste correspondente **falhou antes** da mudança (registrar o comando e a saída resumida no Dev Agent Record).
- [ ] As mutações M09, M12, M13, M14, M15, M16, M17, M18 e M19 do gate da LAB-FIX-001 morrem na suíte (AC13 a AC15).
- [ ] Nenhum teste de caracterização, de motor ou de contenção alterado em asserção (AC8, AC18).
- [ ] Sem migration, sem alteração em `supabase/` (exceto D3 = b, só depois do @data-engineer).
- [ ] **Nada em produção:** sem deploy, sem aplicar migration, sem credencial; qualquer publicação exige runbook ativo e confirmação do dono (invariante 6). Sem PII em log, evento ou relatório (invariante 7).
- [ ] File List e checkboxes atualizados; status `InProgress` → `InReview` registrado no Change Log pelo @dev.
- [ ] **Do dono, depois de publicado (não bloqueia o gate):** no celular, em `/lab/pacientes/novo`, "3,5" na idade recusado com mensagem; "4,5" no peso aceito; e no teclado do celular a vírgula está disponível. Nenhum agente verifica isto.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-04 · **Validador:** @sm (River), modo autônomo; **não substitui** a validação do @po · **Resultado: READY com ressalvas (decisões D1 a D5 do dono pendentes)**

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Objetivo, risco clínico, origem (CLIN-009, TEST-LF-01/02/03, REQ-LF-04) e relação com ITER-005/LAB-FIX-001/HOMOL-001 explícitos |
| 2. Guia técnico | PASS | Inventário com arquivo:linha vindo do código; leitores a reaproveitar; ADAPT mínimo para a idade |
| 3. Eficácia das referências | PASS | Gates citados por linha; o essencial está resumido no corpo |
| 4. Autocontenção | PARTIAL | Os "4,5 vira 45" dos grupos (b) e (c) são por leitura, **não verificados no navegador** (declarado); depende de D1 a D5 |
| 5. Testes | PASS | Testes e mutações nomeados; máquina × dono separados |
| 6. CodeRabbit | N/A na prática | Seção presente; CLI indisponível aqui (padrão do projeto) |

## Observações para o @po e o coordenador

1. **O STATUS está defasado no CLIN-009** (controle de peso e IRA já corrigidos pelo commit `a0b6b1f`, 2026-12-03); o gate da ITER-005 também segue com o CLIN-009 "open" para essas telas. Não alterei nenhum dos dois. Sugestão: o @po decide se atualiza o STATUS e o gate, ou se a atualização acontece no fechamento desta story.
2. `ControlePesoTool.tsx:223` diz "0,1–200 kg" mas aceita qualquer valor maior que 0 (D5).
3. Mapeamento campo a campo da planilha (`FreeExamForm`) e os nomes dos módulos de fósforo do legado não foram verificados.

## File List

_(vazia; preenchida pelo @dev)_

## Dev Agent Record

_(vazio)_

## QA Results

_(vazio; @qa)_

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-04 | 0.1 | Draft criado a partir do follow-up CLIN-009 (gate ITER-005) e dos achados TEST-LF-01, TEST-LF-02, TEST-LF-03 e REQ-LF-04 (gate LAB-FIX-001). Inventário de campos levantado no código; STATUS conferido (controle de peso e IRA já corrigidos). Status: Draft | @sm (River) |
