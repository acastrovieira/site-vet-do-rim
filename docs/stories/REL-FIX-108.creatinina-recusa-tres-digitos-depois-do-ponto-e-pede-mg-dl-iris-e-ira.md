# REL-FIX-108 — Creatinina: valor com três dígitos depois do ponto ("1.200") é recusado e a tela pede o valor em mg/dL (IRIS e IRA)

**Status:** Done (2026-12-15; PR #182, `b7cb5b8`)
**Tipo:** correção clínica pequena, com texto novo (SDC) · **Data:** 2026-12-15
**Origem:** item **B-30** de `docs/plano-conclusao-2026-12.md:90` (linha que começa com `| B-30 |`): CLIN-010 (low, clínico) do gate da `ITER-005`. Decisão do dono (médico veterinário), escrita por ele em 2026-12-15: "B-30: recusar creatinina com três dígitos depois do ponto e pedir o valor em mg/dL." É a **única** decisão clínica desta story; o que ela não cobre vira pergunta ao dono (seção "Perguntas ao dono").
**Executor:** `@dev` · **Texto:** `@ux-design-expert` (nenhum texto novo sem ele) · **Gate:** `@qa` · **Estimativa:** **0,5 d** (a da linha; palpite, não medido).
**Dependência:** nenhuma. A B-134 (conversão µmol/L → mg/dL, D11 da `ITER-001`) **não é pré-requisito** e esta story não a implementa: aqui o valor é só recusado, nunca convertido.
**Numeração:** `REL-FIX-108` indicada pelo orquestrador. Linha nova do plano **B-163** usada (texto em "Texto proposto para o plano"); B-165 não usada.
**Sem banco, sem migration, sem `supabase/`, sem `.github/`, sem `.aiox-core/`, sem componente `.tsx`** (a mensagem sai pelo `error` que os campos já mostram).
**Árvore do levantamento:** `main` em `ae9b8ed`, worktree `wt-b30`, branch `local/b30`, Node v22.23.5.
**Como foi conferido:** leitura (arquivo:linha) e **execução de sondas** que importam os módulos puros da árvore com `node --experimental-strip-types` (script em `.../scratchpad/sm-b30/`, fora da árvore, nada escrito nela). Os quatro arquivos de teste que tocam o leitor (30 testes) rodaram verdes na base.

## Problema

### Em linguagem simples (para o dono)

Quando o laudo vem em µmol/L, a creatinina aparece com ponto de milhar: "1.200" é 1200 µmol/L, uma creatinina muito alta. A calculadora de IRIS e a de IRA, hoje, **leem esse "1.200" como 1,2 mg/dL**, que dá um estágio leve (Estágio 1 ou 2) em vez do estágio 4, e não avisam nada. O resultado sai bonito e errado.

Sua decisão: quando a creatinina vier com **três dígitos depois do ponto**, a calculadora **recusa** e **pede o valor em mg/dL**. É isso que a story faz, nos campos de creatinina das duas calculadoras. Os outros campos (peso, UPC, SDMA, pressão, horas, eletrólitos) **não mudam**: neles "1.500" continua sendo 1,5, porque ali três casas depois do ponto são um número decimal comum (o peso do paciente aceita até três casas, por exemplo "4,125").

Efeito colateral inevitável da sua decisão, que está nas perguntas abaixo: um valor legítimo em mg/dL como "0.950" também tem três dígitos depois do ponto e será recusado.

### No código (conferido em `ae9b8ed`)

O leitor `web/src/lib/forms/decimal-input.ts` (`readDecimalInput`, `:19-25`) aceita "só dígitos com no máximo UM separador" (`DECIMAL`, `:17`) e o comentário do cabeçalho diz de propósito que **não há separador de milhar** (`:9-10`: "'1.500' é 1,5"). O teste `web/tests/unit/decimal-input.test.ts:13` fixa isso (`['1,500', 1.5], ['1.500', 1.5]`).

Campos de **creatinina** que usam o leitor (todos por leitura; o `grep` de `readDecimalInput|readPositiveDecimal|parseIrisForm|parseIraForm` em `web/src` e `web/tests` não achou outro):

| Campo | Onde é lido | Tela |
|---|---|---|
| IRIS, "Creatinina sérica (mg/dL)" (`name="creatinina"`) | `web/src/lib/iris-staging.ts:79-83` (`readDecimalInput`, depois `> 0` e `<= 30`) | `IRISStagingModel.tsx:325-329` e `:231`; rota `/ferramentas/estadiamento-iris` |
| IRA, "Creatinina sérica atual (mg/dL)" (`name="creat"`) | `web/src/lib/forms/ira-form.ts:43-45` | `IRACalculator.tsx:274` e `:230-233`; rota `/ferramentas/injuria-renal-aguda` |
| IRA, "Creatinina anterior (mg/dL)" (`name="prevCreat"`) | `ira-form.ts:50` por `readOptional` (`:33-38`), **o mesmo ajudante que lê "Intervalo entre dosagens (horas)"** (`:51`) | `IRACalculator.tsx:335` |

Fora do leitor, também há creatinina, e **já recusa** "1.200" (não é o que esta story muda; ver D5 e a B-163):

| Campo | Leitor | "1.200" hoje |
|---|---|---|
| Lançamento manual do lab (`ManualExamForm.tsx:42`, `key: 'creatinina'`, unidade padrão mg/dL) | `parseManualNumber` (`manual-entry-input.ts:42-53`) | recusado como ambíguo (decisão D3 da `ITER-001`; P0-2 do STATUS: "`12.500` agora é recusado com mensagem") |
| Planilha gratuita (`FreeExamForm.tsx`, nome do exame digitado; regra por nome de parâmetro em `lab-free/categories.ts:87`) | `parseLabNumber` (`reference-status.ts:15-21`) | `null` (ambíguo), e `findAmbiguousLabInput` (`:38-52`) mostra a mensagem do lançamento manual |

Não há `Field` de creatinina em `ControlePesoTool` nem em Reposição (`eletrolitos-form.ts` não tem campo de creatinina: `grep` de `reatinin` em `src/lib/forms` só acha comentário e a mensagem do `ira-form.ts`).

### O "hoje", medido (sonda sobre `ae9b8ed`)

Cada linha: texto digitado no campo de creatinina; "IRIS" é `parseIrisForm(...).input.creatininaMgDl` (ou o erro); "IRA" é `parseIraForm(...).values.creat` e `.prevCreat`; "lançamento manual" e "planilha" são só para comparar.

| Digitado | Leitor (`readDecimalInput`) | IRIS | IRA (`creat` / `prevCreat`) | Planilha (`parseLabNumber`) | Lançamento manual |
|---|---|---|---|---|---|
| `1.200` | valor 1,2 | **1,2** | **1,2 / 1,2** | `null` | recusa "ambíguo" |
| `1.20` | valor 1,2 | 1,2 | 1,2 / 1,2 | 1,2 | 1,2 |
| `1,200` | valor 1,2 | **1,2** | **1,2 / 1,2** | 1,2 | 1,2 |
| `0.950` | valor 0,95 | 0,95 | 0,95 / 0,95 | 0,95 | 0,95 |
| `12.345` | valor 12,345 | **12,345** | **12,345 / 12,345** | `null` | recusa "ambíguo" |
| `10.000` | valor 10 | 10 | 10 / 10 | `null` | recusa "ambíguo" |
| `1.2000` | valor 1,2 | 1,2 | 1,2 / 1,2 | 1,2 | 1,2 |

Outras medidas da mesma sonda:

- IRIS com `30.500`: devolve `Creatinina inválida (0–30 mg/dL)` (fora do teto, mensagem de faixa, não de unidade). IRIS com `1200` (sem ponto): o mesmo erro de faixa.
- IRA com `1200` (sem ponto, sem separador): **aceito** como 1200 mg/dL (`ira-form.ts:43-45` não tem teto); fora do que a decisão cobre (pergunta Q3).
- Peso: `readPositiveDecimal('1.500', 200)` = 1,5; `readPesoPaciente('4.125')` = valor 4,125; eletrólitos: `readPositiveField('1.200')` = valor 1,2; IRA `hours: '1.200'` = 1,2 e IRIS `sdma: '1.200'` = 1,2.
- A mensagem do lançamento manual para `1.200` é "Valor ambíguo para Creatinina: "1.200". Escreva 1200 (sem ponto de milhar) ou 1,2 (com vírgula decimal)." (`manual-entry-input.ts:61-69`, medida). Para creatinina em mg/dL, sugerir "1200" ou "1,2" pode induzir o erro que a decisão quer evitar; fora desta story (B-163).

### Testes que hoje fixam o comportamento (a mudar ou a manter)

| Teste | O que fixa | Depois da story |
|---|---|---|
| `web/tests/unit/decimal-input.test.ts:13` | `readDecimalInput('1,500')` e `('1.500')` = 1,5 (o leitor compartilhado) | **intacto**, sem edição (prova de que peso, UPC, SDMA, pressão, horas e eletrólitos não mudam) |
| `decimal-input.test.ts:25-32` | lista de entradas malformadas | intacto |
| `web/tests/unit/clin009-virgula-peso-ira.test.ts:7-20` | `readPositiveDecimal` (peso) | intacto |
| `clin009-virgula-peso-ira.test.ts:22-60` | IRA: vírgula/ponto, erros `Informe a creatinina sérica atual` e `Resultado não é válido`, em branco e seção fechada | intacto (nenhuma amostra tem três dígitos depois do ponto: conferido por `grep`) |
| `web/tests/unit/iter005-iris-unificada.test.ts:295-337` (tabela literal), `:260-275` | limites da creatinina do IRIS e mensagem `Creatinina inválida (0–30 mg/dL)` | intacto (amostras `0`, `-2`, `30.1`, `30`, `1e`, `--5`, `1,5,2`, `1.234,5`, vazio) |
| `web/tests/unit/guardrails/iris-e-funil.test.ts:105-107` | `iris-staging.ts` importa só `./tfg-calculator.ts` e `./forms/decimal-input.ts`; `decimal-input.ts` não importa nada | **vale por desenho** (D1): a regra nova mora no próprio `decimal-input.ts`, sem import novo |
| `web/tests/unit/guardrails/field-e-graficos.test.ts:107`, `:158` | `parseIraForm(` no componente; sem `parseFloat/parseInt` nos arquivos listados | intacto |
| `web/tests/e2e/iris-unificada.spec.ts`, `tools-functional.spec.ts`, `a11y-scenarios.ts` | nenhuma amostra com três dígitos depois do ponto (`grep`) | intactos |

Medido na base: `decimal-input.test.ts`, `iter005-iris-unificada.test.ts`, `clin009-virgula-peso-ira.test.ts` e `guardrails/iris-e-funil.test.ts`, juntos, **30/30**. O `npm test` da raiz, `lint` e `typecheck` **não foram rodados** pelo `@sm`; a base de 2680 vem do orquestrador (`regras-comuns`, `d7eba56`), a reconferir pelo `@dev` no `ae9b8ed`.

## Valor

Evita a leitura silenciosa de um valor 1000 vezes menor, que muda o estágio clínico (de 4 para 1 ou 2) sem nenhum sinal na tela. A recusa é fechada: a pessoa precisa conferir o laudo e digitar o valor em mg/dL.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**Regra (a única que a decisão do dono pede):** no campo de **creatinina**, texto digitado (depois de tirar espaços das pontas) que seja **só dígitos, um ponto e exatamente três dígitos** é **recusado**, com mensagem que pede o valor em mg/dL. **Regex fixada pelo `@po` (D3): `/^\d*\.\d{3}$/`** (o rascunho do `@sm` tinha `\d+`, que deixava `.200` passar como 0,2; `.200` também tem três dígitos depois do ponto). Nada mais muda: `1,200` (vírgula), `1.20`, `1.2000`, `,500`, `1.5` e tudo o que o leitor já aceitava ou recusava seguem como estão. Lista completa do que recusa e do que passa: seção "O que a regra recusa e o que deixa passar".

**Onde mora (D1):** uma função nova **no mesmo arquivo** `web/src/lib/forms/decimal-input.ts`, ao lado do leitor, sem alterar `readDecimalInput` nem `readPositiveDecimal`:

```ts
export type CreatinineInput = DecimalInput | { kind: 'thousands' }
export function readCreatinineInput(raw: string | null | undefined): CreatinineInput
// 'thousands' quando /^\d*\.\d{3}$/ casa com (raw ?? '').trim(); senão devolve readDecimalInput(raw)
export const CREATININE_UNIT_MESSAGE: string // texto do @ux-design-expert (D4 do @po: mora aqui)
```

Fixado pelo `@po` (D1, D4): a constante da mensagem mora em `decimal-input.ts`, ao lado da função, e é a única fonte do texto para os três campos. `iris-staging.ts` e `ira-form.ts` a importam **na mesma declaração `import` que já existe** (`import { CREATININE_UNIT_MESSAGE, readCreatinineInput, readDecimalInput } from ...`): duas declarações do mesmo módulo em `iris-staging.ts` quebram a lista fechada de `iris-e-funil.test.ts:103-106`. `decimal-input.ts` continua sem nenhum `import` (`:107`). O `trim` da regra é o mesmo de `readDecimalInput` (`String.prototype.trim`), para que `1.200` com espaço ou U+00A0 nas pontas seja recusado e não lido como 1,2.

Os três pontos de leitura de creatinina passam a chamá-la: `iris-staging.ts:79`, `ira-form.ts:43` e `ira-form.ts:50` (este último **sem** mexer em `readOptional`, que continua lendo as horas: o ramo da creatinina anterior ganha o seu próprio ajudante).

| Alternativa | Prós | Contras |
|---|---|---|
| **A. Função nova no mesmo arquivo (recomendada)** | `readDecimalInput` e os usos de peso, UPC, SDMA, pressão, horas e eletrólitos ficam byte a byte iguais; a lista de imports do `iris-e-funil.test.ts:105-107` segue verdadeira (sem arquivo novo); o tipo novo não entra na união `DecimalInput`, então nenhum chamador existente precisa tratar um caso a mais | o arquivo de leitor ganha uma função de creatinina (nome clínico num arquivo genérico) |
| B. Parâmetro opcional em `readDecimalInput(raw, { recusarMilhar: true })` | uma função só | muda a assinatura e o retorno do leitor compartilhado por peso, IRA, Reposição e IRIS; a nova variante de retorno obriga todos os chamadores (`iris-staging.ts:63`, `ira-form.ts:34`, `paciente-form.ts:26`, `eletrolitos-form.ts:98,191`) a tratá-la |
| C. Validar só no campo (`iris-staging.ts` e `ira-form.ts` testam o texto cru) | não toca o leitor | a regra fica copiada em dois arquivos; um terceiro campo de creatinina futuro não a herda |
| D. Arquivo novo `creatinine-input.ts` | isolamento | exige **editar** a lista fechada de imports de `iris-e-funil.test.ts:105-107` (decisão do `@po`: editar, não afrouxar) |

**Mensagem e ordem das checagens:**

- **IRIS** (`parseIrisForm`): se a leitura da creatinina é `thousands`, `errors.creatinina` recebe a mensagem nova (constante nova; **não** entra em `IRIS_ERROR_MESSAGES`, que tem `satisfies Record<'species' | 'creatinina', string>` em `iris-staging.ts:29-32`). A checagem de milhar vem **antes** da de faixa (`:81`): `30.500` deve dar a mensagem de unidade, não a de faixa. As mensagens de hoje (`Creatinina inválida (0–30 mg/dL)`, `Selecione a espécie`) não mudam.
- **IRA** (`parseIraForm`): `creat` com `thousands` vira `errors.creat` = mensagem nova (a de hoje, `Informe a creatinina sérica atual`, fica para vazio/zero/malformado); `prevCreat` com `thousands` vira `errors.prevCreat` = a mesma mensagem nova (a de hoje, `Resultado não é válido`, fica para o malformado). `hours` continua lendo `1.200` como 1,2.
- Nenhuma mudança de componente: `IRISStagingModel.tsx` e `IRACalculator.tsx` já mostram `errors.*` pelo `Field` e já levam os erros para o resumo (`reportErrors`, `IRACalculator.tsx:236`).

### Texto novo (RASCUNHO do `@sm`; passa pelo `@ux-design-expert` antes da implementação)

> Nenhum texto desta seção vale até o `@ux-design-expert` aprovar. A decisão do dono é "pedir o valor em mg/dL"; o resto é redação.

| Variante | Texto (uma mensagem para os três campos) | Comentário |
|---|---|---|
| M1 (curta) | `Informe a creatinina em mg/dL.` | só pede; não diz por que recusou |
| **M2 (proposta)** | `Esse valor pode estar em µmol/L. Informe a creatinina em mg/dL.` | diz o motivo provável e o que fazer; não cita conversão, fator nem faixa |
| M3 (com formato) | `Esse valor pode estar em µmol/L. Informe a creatinina em mg/dL, com vírgula decimal.` | acrescenta o formato; mais longa |

Pontos para o `@ux-design-expert`: tamanho dentro do que o `Field` suporta (leitor de tela lê o erro; o resumo de erros do IRA junta as mensagens); mesma mensagem nos três campos ou rótulo por campo; se o texto nomeia o exemplo digitado (não: evita eco do valor). **Nenhum fator de conversão, valor de referência ou exemplo clínico entra no texto.**

## Texto (`@ux-design-expert`)

**Aprovado (2026-12-15), substitui M1 a M3. Um texto só, idêntico nos três campos** (IRIS "Creatinina sérica (mg/dL)", IRA "Creatinina sérica atual (mg/dL)" e IRA "Creatinina anterior (mg/dL)"):

`Esse valor pode estar em µmol/L. Confira a unidade no laudo e informe o valor em mg/dL.`

- Caracteres: "µ" é U+00B5 (MICRO SIGN), o mesmo que o código já exibe (`web/src/lib/lab/canonical-observation.ts:105`); espaços só U+0020; sem eco do valor digitado; termina com ponto. Atende o AC6: contém "mg/dL"; sem dígito, "converter", "fator", "×" ou "÷".
- O `@dev` copia o texto acima byte a byte para a constante (AC6). Nenhuma outra string muda.

**Por que este texto**

1. **Diz o motivo sem afirmar o que o sistema não sabe.** "pode estar" (não "está"): "0.950" pode ser mg/dL legítimo.
2. **Diz o que fazer, na ordem certa:** conferir a unidade no laudo e informar em mg/dL (as palavras da decisão do dono: "pedir o valor em mg/dL").
3. **Sem dica de formato (M3 recusado), de propósito.** O leitor aceita `1,200` como 1,2 (story, tabela do "hoje"; regra só com ponto, Q2) e aceita `1.20` como 1,2. Qualquer dica de reescrita ("com vírgula decimal", "use até duas casas") ensinaria a quem tem 1200 µmol/L a passar pela recusa digitando `1,200` ou `1.20`, que é exatamente a leitura 1000 vezes menor que a decisão quer barrar. O preço: quem tem um "0.950" legítimo em mg/dL não recebe instrução de formato e precisa reescrever por conta própria (os placeholders já mostram vírgula: `IRISStagingModel.tsx:347` "Ex: 2,4", `IRACalculator.tsx:279` "Ex: 3,8", `IRACalculator.tsx:337` "Ex: 1,2"). Se o dono responder a Q1 com (b), a maior parte desse caso some; se responder a Q2 recusando também a vírgula, uma dica de formato volta a ser discutível (linha B-163).
4. **Sem exemplo numérico:** nenhum número que pareça valor clínico (restrição do pedido e AC6).
5. **Mesma mensagem nos três campos (D4 = uma):** o rótulo de cada `Field` já diz qual creatinina é, e o erro é lido depois do rótulo, pelo foco (`aria-describedby`, `web/src/lib/forms/field-a11y.ts:85-90`); repetir o nome do campo só alongaria. Por isso o texto diz "o valor", não "a creatinina".
6. **Tamanho:** 87 caracteres, duas frases curtas; maior que as vizinhas (`iris-staging.ts:31` "Creatinina inválida (0–30 mg/dL)", `ira-form.ts:16` "Informe a creatinina sérica atual", `ira-form.ts:18` e `iris-staging.ts:38` "Resultado não é válido"), mas menor que a do lançamento manual para o mesmo caso (`manual-entry-input.ts:61-69`) e que a mensagem de classificação da IRA (`IRACalculator.tsx:253`). Em celular quebra em duas ou três linhas sob o campo; o `FieldError` já trata texto longo (ícone `shrink-0` ao lado de `<span>`, `web/src/components/ui/Field.tsx:89-98`).
7. **Pontuação:** as vizinhas são uma frase só, sem ponto final; esta tem duas frases, então leva ponto nas duas (como a do lançamento manual, `manual-entry-input.ts:61-69`).

**Como é exibida (sem mudança de componente, conferido por leitura)**

- No campo: `FieldError` (`web/src/components/ui/Field.tsx:88-98`) com prefixo `sr-only` "Erro: ", ligado ao input por `aria-describedby` e `aria-invalid` (`web/src/lib/forms/field-a11y.ts:82-90`). Não é região viva; é lida no foco.
- No resumo do topo: `FormErrorSummary` (`Field.tsx:201-214`, `role="status"`, `aria-live="polite"`) lista **só os rótulos** dos campos com erro (`errorSummaryText`, `field-a11y.ts:101-106`; `orderedErrorLabels`, `:109-114`), não a mensagem. Logo o tamanho do texto não pesa no resumo do IRA nem do IRIS (`IRACalculator.tsx:239`, `IRISStagingModel.tsx:240`). O `role="alert"` de `IRACalculator.tsx:355-358` é a mensagem de classificação, não erro de campo, e não é tocado.

**Rótulo e ajuda do campo:** não mudam nesta story. Os rótulos já trazem "(mg/dL)" (`IRISStagingModel.tsx:42`, `IRACalculator.tsx:274`, `:335`) e os placeholders já mostram vírgula. Uma dica fixa como "Use o valor em mg/dL, como no laudo" seria texto novo fora da decisão do dono e do escopo; fica só como ideia, sem linha nova proposta (o rótulo já diz a unidade).

`[AUTO-DECISION]` M2 ou M3? → nenhum dos dois literal: M2 com o passo "Confira a unidade no laudo" e sem a dica de vírgula de M3 (motivo: a dica de formato abre a brecha `1,200`/`1.20` para valor em µmol/L).
`[AUTO-DECISION]` Uma mensagem ou uma por campo? → uma (motivo: o rótulo, lido antes do erro, já identifica o campo).

## Critérios de Aceitação

(Tudo verificável por teste; "antes" = em `ae9b8ed`, onde o teste novo falha; "depois" = com a story, onde passa. Os testes novos vão em **arquivo novo** `web/tests/unit/rel-fix-108-creatinina-milhar.test.ts`; nenhum teste existente é editado.)

1. **AC1 (leitor, antes falha / depois passa).** `readCreatinineInput` devolve `{ kind: 'thousands' }` para `1.200`, `0.950`, `12.345`, `10.000`, `30.500`, `01.200`, `.200`, `0.000`, ` 1.200 ` (espaços das pontas) e `'1.200\u00a0'` (U+00A0 no fim, escrito como escape no fonte); antes a função não existe e `readDecimalInput('1.200')` devolve `{ kind: 'value', value: 1.2 }`.
2. **AC2 (leitor: o que não muda).** Para `1,200`, `1.20`, `1.2000`, `1.5`, `1,5`, `,500`, `1`, `12`, `1200`, `+1.200`, `-1.200`, `1.200,5`, `1.200.`, `1 200`, vazio, `null`, `undefined` e toda a lista de malformados de `decimal-input.test.ts:26-29`, `readCreatinineInput(x)` é **igual** a `readDecimalInput(x)` (`deepEqual`). `readDecimalInput('1.500')` e `readDecimalInput('1.200')` continuam `{ kind: 'value', ... }` com 1,5 e 1,2. (`.500` saiu desta lista pela D3 do `@po`: agora é recusado, AC1.)
3. **AC3 (IRIS).** `parseIrisForm({ species: 'cao', creatinina: '1.200', ... })` devolve `input: null` e `errors: { creatinina: <mensagem nova> }`; o mesmo para `0.950` e `12.345` e para `30.500` (a de unidade, não a de faixa); em gato também. Antes: `input.creatininaMgDl` = 1,2 / 0,95 / 12,345 e `30.500` dá a mensagem de faixa. `1,5`, `1.5`, `30`, `30.1` (erro de faixa de hoje, texto idêntico) e `1,200` seguem como hoje.
4. **AC4 (IRA).** `parseIraForm` com `creat: '1.200'` devolve `values: null` e `errors: { creat: <mensagem nova> }`; com `showPrev: true` e `prevCreat: '1.200'`, `errors: { prevCreat: <mensagem nova> }`; com `showPrev: false`, `prevCreat: '1.200'` é ignorado como hoje (`values.prevCreat === null`). Antes: 1,2 nos dois campos.
5. **AC5 (campos não afetados, sem mudança).** Teste que prova, com `1.200` e `1.500` como amostra: `readPositiveDecimal('1.500', 200)` = 1,5 (peso); `parseIraForm({ creat: '2', showPrev: true, prevCreat: '1', hours: '1.200' }).values.hours` = 1,2; `parseIrisForm` com `sdma: '1.200'`, `upc: '1.200'` e `pressao: '1.200'` lê 1,2 em cada (medido em `ae9b8ed` com `creatinina: '2'`: `sdmaMcgDl`, `upcRatio` e `pressaoSistolicaMmhg` = 1,2, sem erro); `readPesoPaciente('4.125')` = valor 4,125; `readPositiveField('1.200')` (Reposição) = valor 1,2. Todos medidos iguais em `ae9b8ed` e devem continuar iguais.
6. **AC6 (mensagem).** A mensagem nova é **uma constante exportada** (`CREATININE_UNIT_MESSAGE`, em `decimal-input.ts`) e os AC3 e AC4 comparam os erros com ela. Um teste compara a constante com o literal aprovado pelo `@ux-design-expert` escrito com o micro como escape: `'Esse valor pode estar em \u00b5mol/L. Confira a unidade no laudo e informe o valor em mg/dL.'` (pega a troca por U+03BC, letra grega mu, que é visualmente igual). Termo exigido: contém "mg/dL". Termos proibidos (teste): "converter", "fator", dígitos, "×", "÷" (nenhum número nem conversão no texto).
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 ae9b8ed` (a base do branch) nos testes existentes: **0 linhas** (só arquivo de teste novo); nenhum `skip`, `todo` ou `only`; `decimal-input.test.ts:13` intacto; `iris-e-funil.test.ts:103-107` verde sem edição.
8. **AC8 (escopo).** `git diff --stat` fora dos testes e da story: só `web/src/lib/forms/decimal-input.ts`, `web/src/lib/iris-staging.ts` e `web/src/lib/forms/ira-form.ts`. Nenhum `.tsx`, nenhuma rota, nada em `web/src/lib/lab/` nem em `web/src/lib/lab-free/`.
9. **AC9 (mutantes).** Cada mutante abaixo, aplicado sozinho em cópia `git archive` fora da árvore, derruba o teste indicado: (M-a) regex da regra trocada por `\d{3,}` depois do ponto (recusaria `1.2000`): AC2; (M-b) incluir a vírgula (`[.,]`): AC2 (`1,200`); (M-c) `readDecimalInput` passa a recusar `1.500`: AC5 e `decimal-input.test.ts:13`; (M-d) `readOptional` do IRA troca para o leitor de creatinina (as horas passariam a recusar): AC5; (M-e) checagem de milhar depois da de faixa no IRIS: AC3 (`30.500`); (M-f) `prevCreat` sem a recusa: AC4; (M-g) regra só no IRIS: AC4. Acrescentados pelo `@po` (medidos no protótipo, ver "Validação do `@po`"): (M-h) `\d+` no lugar de `\d*` antes do ponto (deixa `.200` passar): AC1; (M-i) regra sem `trim` (deixa ` 1.200 ` passar): AC1; (M-j) regra da Q1 (b), `[1-9]\d*` antes do ponto (aceita `0.950`): AC1 e AC3; (M-k) regra só na IRA (IRIS volta a `readDecimalInput`): AC3; (M-l) `readOptional` do IRIS (SDMA, UPC, pressão) troca para o leitor de creatinina: AC5; (M-m) micro da constante trocado por U+03BC: AC6.
10. **AC10 (sem caractere invisível, sem PII).** Nenhum Cf, Zs fora de U+0020 nem CR nos arquivos tocados; amostras sintéticas.
11. **AC11 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (base do `main` no momento + testes novos, "Piso de cobertura: OK.") e `npm run check:migrations` verdes; `git status --porcelain` limpo.

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md` e esta story, inclusive "Decisões do `@po`" e as respostas do dono às perguntas.
- [x] **Pré-condição:** texto da mensagem aprovado pelo `@ux-design-expert` e gravado nesta story (AC6; feito em `f2e1358`). Q1 sem resposta: segue a leitura literal (D3 do `@po`); antes de começar, conferir se o dono respondeu a Q1 e aplicar a "Regra de parada da Q1". Q2 e Q3 não bloqueiam (B-163).
- [x] Base: rodar `npm test` na cabeça (anotar o total) e os quatro arquivos citados (30/30).
- [x] Vermelho: escrever `rel-fix-108-creatinina-milhar.test.ts` (AC1 a AC6) e ver cair o que deve cair antes de mexer em `web/src`.
- [x] `readCreatinineInput` e o tipo em `decimal-input.ts` (sem import novo); constante da mensagem; ligar em `iris-staging.ts:79` (milhar antes da faixa) e em `ira-form.ts:43` e `:50` (horas continuam em `readOptional`).
- [x] Verde; conferir AC7 e AC8 por `git diff`.
- [x] Mutantes (AC9), cada um sozinho em cópia fora da árvore; registrar falhou/total.
- [x] Gate local (AC11); marcar caixas, File List real, Dev Agent Record.

## Riscos

1. **Falso positivo clínico:** `0.950`, `1.050`, `1.450` etc. são creatininas em mg/dL **plausíveis** com três casas e passam a ser recusados (a decisão do dono é literal: três dígitos depois do ponto). Um laudo que traga três casas em mg/dL é incomum, mas não impossível. Pergunta Q1. Custo para o usuário: reescrever com vírgula e duas casas ou conferir o laudo.
2. **Brecha da vírgula:** `1,200` segue lido como 1,2 (a decisão fala de "ponto"). Quem copia de um laudo em formato inglês ou de uma planilha em inglês pode ter "1,200" para 1200 µmol/L. Pergunta Q2.
3. **Brecha do número sem separador:** `1200` é recusado no IRIS pela faixa (`0–30`) mas **aceito no IRA** (sem teto, `ira-form.ts:43-45`). Pergunta Q3 e linha B-163.
4. **Regressão no leitor compartilhado:** mitigada pelo desenho A (função nova, leitor intacto) e pelos AC2/AC5/AC9.
5. **Texto novo sem revisão de UX:** bloqueia o `@dev` (pré-condição); o `@sm` só propõe.
6. **Regra por nome de campo:** só vale onde o campo é de creatinina por construção (IRIS e IRA). Planilha e lançamento manual identificam exame por nome ou chave e já recusam "1.200" por outra regra; não são tocados (D5).

## Fora de escopo

- Converter µmol/L em mg/dL (B-134; fatores só do dono). A story só recusa.
- Peso, UPC, SDMA, pressão, horas, eletrólitos e qualquer campo que não seja creatinina (sem mudança, com teste).
- Lançamento manual do lab e planilha gratuita (já recusam "1.200" com a mensagem genérica; a mensagem sugere "1200" para creatinina: B-163).
- Extração por IA e revisão de laudo (`LaudoUploader.tsx:957`, `reviewedUnit`): outro caminho de leitura, não conferido.
- Teto de creatinina na IRA (Q3) e o formato `1,200` (Q2): só depois da resposta do dono.
- E2E novo (o erro sai pelo `Field` já coberto); mudança de componente, rota ou migration.

## Não conferido (registro do `@sm`)

- **`npm test`, `lint` e `typecheck` da raiz:** não rodei; só os quatro arquivos citados (30/30) e as sondas.
- **Motor (`tfg-calculator.ts`):** li só a leitura do formulário (`iris-staging.ts:85-90`); o AC5 mede `parseIrisForm`, não o estágio calculado.
- **Navegador e E2E:** não rodei; o efeito na tela (foco no erro, resumo de erros do IRA) foi julgado por leitura (`IRACalculator.tsx:230-240`, `IRISStagingModel.tsx:229-232`).
- **Laudo por IA e `LaudoUploader`:** o fluxo `reviewedUnit` e o campo "Creatinina" revisado (`LaudoUploader.tsx:957`) não foram lidos além da linha; a decisão do dono não os cita.
- **Planilha gratuita com nome de exame livre:** a regra por nome (`categories.ts:87`) foi vista; não medi "Creatinina" digitada na planilha com unidade µmol/L.
- **`@ux-design-expert`:** nenhum texto foi revisado; M1 a M3 são rascunho.
- **Estimativa 0,5 d:** a da linha, não medida.
- CI, Node além de v22.23.5, CodeRabbit (CLI só no WSL do dono).

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) migrations append-only: nenhuma tocada; (2) tenancy: sem dado clínico, rota ou banco; (3) service role: não usada; (4) cron: não tocado; (5) calculadoras não homologadas: não reativa nenhuma (IRIS e IRA seguem como estão quanto a `ClinicalReviewNotice` e `noindex`); (6) produção: sem runbook nem produção; (7) sem PII: amostras sintéticas, a mensagem não ecoa o valor digitado. Art. III (story antes do código), Art. IV (cada número é de leitura ou sonda; o resto em "Não conferido"; nenhum valor clínico, fator ou faixa novos), Art. V.

## File List (prevista pelo `@sm`; a real está no "Registro do `@dev`")

| Arquivo | Mudança |
|---|---|
| `web/src/lib/forms/decimal-input.ts` | `readCreatinineInput`, `CreatinineInput` e `CREATININE_UNIT_MESSAGE`; `readDecimalInput` e `readPositiveDecimal` intactos; sem import |
| `web/src/lib/iris-staging.ts` | `:79-83` usa `readCreatinineInput`, milhar antes da faixa; mensagem pela constante (fora de `IRIS_ERROR_MESSAGES`); mesma declaração `import` |
| `web/src/lib/forms/ira-form.ts` | `:43` e `:50` usam `readCreatinineInput` (`:50` por ajudante próprio); `readOptional` (horas) intacto; mensagem pela constante |
| `web/tests/unit/rel-fix-108-creatinina-milhar.test.ts` | novo: AC1 a AC6 |
| `docs/stories/REL-FIX-108.creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.md` | esta story |

Nenhum `.tsx`, `supabase/`, `.github/` nem `.aiox-core/`.

## Registro do `@dev` (Dex)

**Árvore:** worktree `wt-b30`, branch `local/b30`, a partir de `1c87951` (base do branch `ae9b8ed`), Node v22.23.5. Testes e mutantes rodados em cópias `git archive` fora da árvore (`.../scratchpad/dev-b30/`), `web/node_modules` por link só nas cópias.

**Q1:** o pedido do orquestrador (2026-12-15) traz do dono só a decisão da B-30; a Q1 não foi respondida. Vale a leitura literal (D3) e a "Regra de parada da Q1" segue de pé até o merge.

**Feito (desenho A, D1 a D5):**

- `decimal-input.ts`: `CREATININE_UNIT_MESSAGE` (texto da seção "Texto", U+00B5), `CreatinineInput` e `readCreatinineInput` (`/^\d*\.\d{3}$/` sobre `(raw ?? '').trim()`; senão `readDecimalInput(raw)`). `readDecimalInput` e `readPositiveDecimal` sem mudança; o arquivo continua sem `import`.
- `iris-staging.ts`: a creatinina passa por `readCreatinineInput`; `thousands` dá a mensagem nova **antes** da checagem de faixa (D5); `IRIS_ERROR_MESSAGES` intacto; a constante entra na declaração `import` que já existia (uma só).
- `ira-form.ts`: creatinina atual por `readCreatinineInput` (`thousands` antes do erro de vazio/zero); creatinina anterior por ajudante próprio `readPrevCreat` (`thousands` → mensagem nova; o resto igual a `readOptional`); `readOptional` intacto e as horas continuam nele.
- `web/tests/unit/rel-fix-108-creatinina-milhar.test.ts` (novo, 6 testes, AC1 a AC6; U+00A0 e o micro escritos como escape).

**TDD:** o arquivo novo, rodado sozinho numa cópia de `1c87951`, cai (o módulo não exporta `CREATININE_UNIT_MESSAGE`). Sonda na mesma cópia: `readDecimalInput('1.200')` = 1,2; IRIS `1.200` = `creatininaMgDl` 1,2; IRA `1.200` = 1,2 nos dois campos; os valores do AC5 (1,5; horas 1,2; SDMA/UPC/pressão 1,2; `4.125`; Reposição 1,2) iguais aos de depois. Com a implementação: os seis arquivos (novo + `decimal-input`, `iter005-iris-unificada`, `clin009-virgula-peso-ira`, `guardrails/iris-e-funil`, `guardrails/field-e-graficos`) 44/44.

**Gate local (cópia da implementação, da raiz):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` **2724 = 2718 (base medida em `1c87951`) + 6**, 0 falha, 0 skip, 0 todo, "Piso de cobertura: OK."; `npm run check:migrations` "Migration integrity PASS: 45 active file(s)".

**Mutantes (AC9)**, cada um sozinho em cópia fora da árvore, contra os seis arquivos (44 testes):

| Mutante | Resultado | Testes que caem |
|---|---|---|
| M-a `\d{3,}` | morto (1/44) | AC2 |
| M-b `[.,]` | morto (3/44) | AC2, AC3, AC4 |
| M-c `readDecimalInput` recusa `1.500` | morto (3/44) | AC2, AC5, `decimal-input.test.ts` "vírgula e ponto valem o mesmo" |
| M-d `readOptional` do IRA com o leitor de creatinina | morto (1/44) | AC5 |
| M-e milhar depois da faixa no IRIS | morto (1/44) | AC3 |
| M-f `prevCreat` sem a recusa | morto (1/44) | AC4 |
| M-g regra só no IRIS | morto (1/44) | AC4 |
| M-h `\d+` antes do ponto | morto (1/44) | AC1 |
| M-i sem `trim` | morto (1/44) | AC1 |
| M-j `[1-9]\d*` antes do ponto | morto (3/44) | AC1, AC3, AC4 |
| M-k regra só na IRA | morto (1/44) | AC3 |
| M-l `readOptional` do IRIS com o leitor de creatinina | morto (1/44) | AC5 |
| M-m micro trocado por U+03BC | morto (1/44) | AC6 |

**AC7/AC8:** `git diff --numstat ae9b8ed -- web/tests` só com o arquivo novo; fora dos testes e da story, só os três arquivos do AC8. **AC10:** varredura Python nos cinco arquivos tocados: 0 Cf, 0 Zs fora de U+0020, 0 CR (o U+00B5 da constante é esperado; categoria Ll).

**File List (real):**

| Arquivo | Mudança |
|---|---|
| `web/src/lib/forms/decimal-input.ts` | `CREATININE_UNIT_MESSAGE`, `CreatinineInput`, `readCreatinineInput`; sem `import` |
| `web/src/lib/iris-staging.ts` | creatinina por `readCreatinineInput`, unidade antes da faixa; mesma declaração `import` |
| `web/src/lib/forms/ira-form.ts` | creatinina atual por `readCreatinineInput`; anterior por `readPrevCreat`; `readOptional` (horas) intacto |
| `web/tests/unit/rel-fix-108-creatinina-milhar.test.ts` | novo (AC1 a AC6) |
| `docs/stories/REL-FIX-108.creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.md` | caixas, Status, este registro, Change Log |

**Não conferido pelo `@dev`:** CI; navegador e E2E (a mensagem no `Field` e o resumo de erros, só por leitura); CodeRabbit (CLI só no WSL do dono); o motor `tfg-calculator.ts` além do que `parseIrisForm` entrega; `LaudoUploader` e planilha com creatinina em µmol/L (fora de escopo).

## Perguntas ao dono (linguagem simples)

**Q1. "0.950" (e "1.050", "1.450"...):** a sua regra recusa qualquer creatinina com três dígitos depois do ponto. Isso recusa também um valor que está certo em mg/dL, como "0.950". O que prefere? (a) recusar todos, como escreveu (mais simples e mais seguro); (b) recusar só quando o número antes do ponto não for zero (um valor em µmol/L nunca começa com "0."), aceitando "0.950". **Proposta do `@sm`:** (a), por ser a sua decisão literal.

**Q2. Vírgula:** "1,200" (com vírgula) hoje é lido como 1,2. Em laudo em formato inglês, "1,200" pode ser 1200 µmol/L. Devo recusar também com vírgula, ou só com ponto, como escreveu? **Proposta:** só ponto, até o senhor responder.

**Q3. Número sem separador na IRA:** se digitarem "1200" na IRA (sem ponto), a calculadora aceita e classifica como o grau mais alto de creatinina. No IRIS o campo já recusa (limite de 0 a 30 mg/dL). A IRA deve ter um teto de creatinina? Qual? (a resposta é sua; não proponho valor.)

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| D1 | Onde mora a regra: função nova no `decimal-input.ts` (A), parâmetro (B), validação no campo (C) ou arquivo novo (D)? | **A.** Leitor compartilhado intacto, imports guardados pelo `iris-e-funil.test.ts:105-107` seguem verdadeiros, sem editar teste existente |
| D2 | A story cobre IRIS e IRA (três campos) e deixa fora o lançamento manual e a planilha (que já recusam)? | **Sim.** A decisão do dono é sobre o leitor compartilhado; os dois outros já recusam por outra regra |
| D3 | Q1 (zero antes do ponto), Q2 (vírgula) e Q3 (teto da IRA) antes de o `@dev` começar, ou a story segue com a decisão literal e abre linha para o resto? | **Seguir literal** (ponto, três dígitos exatos, qualquer inteiro) e abrir **B-163** para Q3 e para a mensagem do lançamento manual. Q1 e Q2 mudam só uma regex e uma amostra; se o dono responder antes do `@dev`, entram na story |
| D4 | Uma mensagem para os três campos (M2) ou uma por campo? | **Uma** (M2, a conferir pelo `@ux-design-expert`); menos texto novo para revisar |
| D5 | A ordem da checagem no IRIS (milhar antes da faixa) vale? | **Sim.** `30.500` é um valor em µmol/L; a mensagem de unidade ajuda mais que a de faixa |
| D6 | Corte da B-163 (Q3 e a mensagem do lançamento manual) fora desta story? | **Sim**, porque dependem de resposta do dono (teto) e de texto de UX em outro componente |

`[AUTO-DECISION]` Regra literal da decisão (ponto, exatamente três dígitos, qualquer parte inteira) → motivo: o dono escreveu; Q1 e Q2 ficam como pergunta, não como mudança.
`[AUTO-DECISION]` Função nova no mesmo arquivo em vez de arquivo novo → motivo: não editar a lista de imports fixada por guardrail (`iris-e-funil.test.ts:105-107`).
`[AUTO-DECISION]` Testes novos em arquivo novo → motivo: nenhum teste existente editado (regra 6).

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código; arquivo:linha em `ae9b8ed`) | OK |
| Relação com o plano e dependências (B-30; B-134 relacionada e não bloqueante) | OK |
| Arquivos a mudar identificados; sem variável de ambiente, API, migration | OK |
| Autocontida: "hoje" medido por sonda para sete entradas; testes que fixam o comportamento listados com linha | OK |
| Casos de borda (zero antes do ponto, vírgula, quatro dígitos, `.500`, `30.500`, `1200`, horas e `prevCreat` no mesmo ajudante) | OK |
| ACs testáveis com antes/depois; campos não afetados com teste; mutantes | OK |
| Sem invenção (Art. IV): nenhum valor clínico, fator, faixa ou limite novo; texto novo marcado rascunho | OK |
| Texto novo passa pelo `@ux-design-expert` antes da implementação | Pendente (pré-condição das Tarefas) |
| Decisão do dono registrada | OK (literal no topo); Q1 a Q3 abertas |
| CodeRabbit | N/A (CLI só no WSL do dono) |
| Pendências | texto de UX, respostas Q1 a Q3, `npm test`/`lint`/`typecheck` da raiz não rodados pelo `@sm` |

## O que a regra recusa e o que deixa passar (fixado pelo `@po`, medido no protótipo)

Leitura literal da decisão do dono: no campo de creatinina (IRIS; IRA atual e anterior), **qualquer** texto que seja só dígitos, um ponto e exatamente três dígitos depois do ponto é recusado com a mensagem do `@ux-design-expert`, **seja qual for o número antes do ponto, inclusive zero ou nenhum**. Medido por sonda em cópia `git archive` de `f2e1358` com o protótipo do desenho A (a mesma regex de D3), comparado com a base:

| Digitado | Hoje (`f2e1358`) | Depois | Por quê |
|---|---|---|---|
| `1.200`, `10.000`, `12.345`, `01.200` | lido como 1,2 / 10 / 12,345 / 1,2 | **recusado**, pede mg/dL | ponto e três dígitos (o caso da decisão) |
| `30.500` | IRIS: erro de faixa; IRA: 30,5 | **recusado**, pede mg/dL (no IRIS, a mensagem de unidade, não a de faixa: D5) | idem |
| `0.950` | 0,95 | **recusado**, pede mg/dL | literal: três dígitos depois do ponto (Q1 aberta; regra de parada abaixo) |
| `.200` | 0,2 | **recusado** | literal: três dígitos depois do ponto, sem número antes (D3) |
| `0.000` | IRIS e IRA atual: erro de hoje (zero); IRA anterior: 0 | **recusado**, pede mg/dL | literal (a mensagem de unidade no lugar do erro de zero) |
| ` 1.200 `, `1.200` com U+00A0 no fim | 1,2 | **recusado** | as pontas são limpas antes da regra, como no leitor |
| `1,200` | 1,2 | **1,2, como hoje** | a decisão fala de ponto (Q2, B-163) |
| `1.20`, `1.2000`, `1.5`, `1,5`, `,500` | 1,2 / 1,2 / 1,5 / 1,5 / 0,5 | **iguais** | não são exatamente três dígitos depois de ponto |
| `1200` | IRIS: erro de faixa; IRA: 1200 | **igual** | sem ponto (Q3, B-163) |
| `+1.200`, `-1.200`, `1.200,5`, `1.200.`, `1 200` | malformado (erros de hoje) | **iguais** (erros de hoje) | o leitor já recusa; a regra só casa com dígitos, um ponto e três dígitos |
| peso, UPC, SDMA, pressão, horas da IRA, Reposição com `1.200`/`1.500`/`4.125` | 1,2 / 1,5 / 4,125 | **iguais** | só os três campos de creatinina usam a função nova |

## Regra de parada da Q1 (se o dono responder diferente antes do merge)

O orquestrador já perguntou a Q1 ao dono. Até a resposta, vale a leitura literal acima.

1. **Resposta (a) "recusar todos"**, ou sem resposta até o merge: nada muda; registrar a resposta na story e no plano.
2. **Resposta (b) ou outra regra, antes do merge**: o `@dev` (ou o `@qa`, se já estiver no gate) **para**; nada vai a merge com a leitura literal. A story volta ao `@po` (não conta como iteração do `@dev`) para trocar a regex (a de (b) é a do mutante M-j, a conferir contra o texto do dono), mover `0.950`, `.200` e `0.000` dos AC1/AC3 para o AC2 conforme a resposta e trocar M-j por um mutante da regra antiga. O texto do `@ux-design-expert` segue válido ("pode estar" não afirma que está), salvo se o dono pedir outro.
3. **Resposta depois do merge**: vira o item (4) da B-163; a `REL-FIX-108` não reabre.
4. Respostas de Q2 ou Q3 antes do merge **não** entram nesta story, salvo pedido explícito do dono (aí, mesmo caminho do item 2).

## Regra de parada para o gate do `@qa` (fixada pelo `@po`)

**O `@qa` confere** (em cópia `git archive` da cabeça do `@dev`, `web/node_modules` por link só na cópia): (a) `git diff --name-only ae9b8ed`: só os três arquivos do AC8, o teste novo e a story; `git diff --numstat ae9b8ed -- web/tests` só com o arquivo novo (0 linha em teste existente); `decimal-input.test.ts:13` e `iris-e-funil.test.ts:103-107` sem edição e verdes; (b) sonda própria com a tabela "O que a regra recusa e o que deixa passar", linha a linha, nos três campos, e os campos intocados (peso, `readPesoPaciente`, Reposição, horas da IRA, SDMA, UPC e pressão do IRIS); (c) os mutantes M-a a M-m do AC9, cada um sozinho, derrubando ao menos um teste do arquivo novo ou do arquivo indicado; (d) a constante igual, byte a byte, ao texto da seção "Texto" (U+00B5); (e) suíte da raiz "base + N" com "Piso de cobertura: OK.", `lint`, `typecheck`, `check:migrations`; (f) 0 invisível nos arquivos tocados; `git status` limpo.

**Devolve ao `@dev`** só por: (1) regressão (teste existente que passava e falha, ou campo intocado com leitura diferente); (2) teste existente editado, removido, pulado ou afrouxado; (3) linha da tabela de comportamento falsa por execução; (4) mutante de (c) vivo; (5) mensagem diferente da aprovada ou texto novo fora dela; (6) arquivo fora do AC8, `import` em `decimal-input.ts` ou segunda declaração `import` em `iris-staging.ts`.

**Vira linha nova do plano, sem iteração:** mutante vivo fora da tabela, amostra a mais, estilo, nome de função ou de constante, E2E, observação de UX (inclusive a de quem tem `0.950` em mg/dL e não recebe dica de formato, que é custo da decisão e da Q1, não defeito). O `@qa` escreve o texto da linha no gate.

**Máximo de 2 iterações do `@dev`**; na terceira devolução, o `@qa` escala ao orquestrador. A resposta do dono à Q1 segue a "Regra de parada da Q1" e não conta como iteração.

## Decisões do `@po` (D1 a D6)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Desenho A**: `readCreatinineInput` e `CreatinineInput` em `decimal-input.ts`; `readDecimalInput`/`readPositiveDecimal` intactos | medido no protótipo: `decimal-input.test.ts`, `iter005-iris-unificada.test.ts`, `clin009-virgula-peso-ira.test.ts`, `guardrails/iris-e-funil.test.ts` e `guardrails/field-e-graficos.test.ts` 38/38 sem edição (os mesmos 38/38 na base); B mudaria o retorno do leitor de cinco chamadores; D editaria a lista fechada do guardrail; C copiaria a regra |
| D2 | **IRIS e IRA (três campos)**; lançamento manual e planilha fora | os dois já recusam `1.200` por outra regra (`parseManualNumber`, `parseLabNumber`, lidos pelo `@sm`); nenhum outro campo de creatinina chama o leitor (`grep` de `readDecimalInput`/`readPositiveDecimal` em `web/src`, refeito pelo `@po`) |
| D3 | **Leitura literal**: `/^\d*\.\d{3}$/` sobre o texto sem espaços das pontas; recusa também `0.950`, `.200` e `0.000`; Q1 com regra de parada; Q2 e Q3 para a B-163 | a decisão diz "três dígitos depois do ponto", sem condição sobre o que vem antes; o `\d+` do rascunho deixava `.200` passar e seria uma regra que o dono não escreveu. Coerente com a Q1: se o dono escolher (b), `0.950` e `.950` voltam juntos |
| D4 | **Uma mensagem, uma constante** (`CREATININE_UNIT_MESSAGE` em `decimal-input.ts`), importada na declaração `import` que já existe | uma fonte para os três campos; nenhum arquivo ou `import` novo; o guardrail de `iris-e-funil.test.ts:103-107` segue verdadeiro sem edição (medido) |
| D5 | **Milhar antes da faixa no IRIS**; na IRA, milhar antes do erro de vazio/zero | `30.500` e `0.000` têm três dígitos depois do ponto: a decisão manda pedir mg/dL, não dar o erro de faixa ou de zero (M-e mata a ordem invertida) |
| D6 | **B-163** para Q2, Q3, a mensagem do lançamento manual e a Q1 se a resposta vier depois do merge | dependem do dono (regra, teto) e de texto de UX em outro componente; a B-30 não fica esperando |

`[AUTO-DECISION]` `.200` recusado ou aceito? → recusado (motivo: leitura literal pedida pelo orquestrador e pela decisão; a Q1 já cobre o caso "zero ou nada antes do ponto").
`[AUTO-DECISION]` Onde mora a constante? → `decimal-input.ts` (motivo: os dois arquivos já importam dele; colocá-la em `iris-staging.ts` obrigaria `ira-form.ts` a importar do IRIS).

## Linhas do plano (fixadas pelo `@po`; uma linha física cada, 7 barras; o orquestrador cola, o `@po` não edita o plano)

**B-30** (substitui a linha atual depois do merge; marcadores `{PR}`, `{merge}`, `{CI}`):

```text
| B-30 | **Implementada pela REL-FIX-108** (PR {PR}, merge {merge}, CI {CI}). CLIN-010 (low, clínico, gate da `ITER-005`): creatinina copiada de laudo em µmol/L com ponto de milhar ("1.200") era lida como 1,2 mg/dL (Estágio 1/2 em vez de 4). Decisão do dono (2026-12-15): "recusar creatinina com três dígitos depois do ponto e pedir o valor em mg/dL". Feito no IRIS e na IRA (creatinina atual e anterior) por `readCreatinineInput` em `web/src/lib/forms/decimal-input.ts` (`/^\d*\.\d{3}$/` sobre o texto sem espaços das pontas), com o texto do `@ux-design-expert` "Esse valor pode estar em µmol/L. Confira a unidade no laudo e informe o valor em mg/dL.". Leitura literal: recusa também "0.950", ".200" e "0.000"; passam como antes "1,200" (vírgula), "1.20", "1.2000" e "1200". Leitor compartilhado intacto (peso, UPC, SDMA, pressão, horas e eletrólitos, com teste). Relacionada à D11 da `ITER-001` (B-134, conversão), não feita aqui. Vírgula, teto da IRA, mensagem do lançamento manual e a Q1 se respondida depois do merge: B-163 | dono (decisão), `@ux-design-expert` (texto), `@dev`, `@qa` | — | 0,5 d | Decisão do dono registrada; teste antes/depois nos campos afetados; nenhum texto novo sem `@ux-design-expert` |
```

**B-163** (linha nova; D6):

```text
| B-163 | Sobras da B-30 (`REL-FIX-108`), a decidir pelo dono (perguntas sem resposta em 2026-12-15): (1) Q2: "1,200" com vírgula continua lido como 1,2 no IRIS e na IRA (a regra da B-30 vale só para ponto); em laudo em formato inglês pode ser 1200 µmol/L; o dono diz se recusa também com vírgula; (2) Q3: a IRA aceita creatinina "1200" sem separador (sem teto em `web/src/lib/forms/ira-form.ts:43-45`; o IRIS recusa pela faixa de 0 a 30 mg/dL); o dono diz se há teto e qual (nenhum valor proposto); (3) a mensagem de ambíguo do lançamento manual e da planilha (`ambiguousNumberMessage`, `web/src/lib/lab/manual-entry-input.ts:61-69`) sugere "Escreva 1200 (sem ponto de milhar) ou 1,2" também para creatinina; texto novo passa pelo `@ux-design-expert`; (4) Q1 ("0.950" em mg/dL é recusado pela leitura literal): só se a resposta do dono chegar depois do merge da `REL-FIX-108` e for diferente de "recusar todos". Baixa prioridade | dono (decisão), `@ux-design-expert` (texto), `@sm` `@po` `@dev` `@qa` | B-30 (`REL-FIX-108`) | 0,2 d (palpite, não medido) | resposta do dono registrada; teste antes/depois em cada ponto decidido; nenhum valor clínico inventado; nenhum texto novo sem `@ux-design-expert` |
```

B-165 não foi usada.

## Validação do `@po` (`validate-next-story`, 10 pontos)

Conferido em cópias `git archive` de `f2e1358` fora da árvore (`.../scratchpad/po-b30/base` e `.../po-b30/proto`, `web/node_modules` por link só nas cópias), Node v22.23.5. O protótipo é o desenho A com D3 e D4 (três arquivos de `web/src`) e um arquivo de teste com AC1 a AC6 (6 testes); nada disso entra na árvore.

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Template completo | PASS | Status, Problema (linguagem simples), AC, Tarefas, File List, Change Log |
| 2 | Arquivos e caminhos | PASS | `iris-staging.ts:79`, `ira-form.ts:43` e `:50` lidos; `grep` do leitor em `web/src` não acha outro campo de creatinina |
| 3 | UI | PASS | sem componente; texto do `@ux-design-expert` cumpre o AC6 (87 caracteres, só U+00B5 fora do ASCII, sem dígito, "converter", "fator", "×", "÷"); "pode estar" não promete o que o código não sabe |
| 4 | AC testáveis | PASS depois da correção | AC1/AC2 ganharam `.200`, `0.000`, U+00A0, sinal e separadores duplos; AC6 com escape do micro; AC7 contra `ae9b8ed` |
| 5 | Instruções de teste | PASS | arquivo novo; mutantes M-a a M-m medidos: cada um derruba de 1 a 3 testes de 44 (arquivo novo e os cinco existentes); M-c derruba também `decimal-input.test.ts` |
| 6 | Segurança e LGPD | PASS | amostras sintéticas; sem banco, rota, `.github/`, `supabase/`; mensagem sem eco do valor |
| 7 | Sequência das tarefas | PASS | vermelho, desenho A, verde, mutantes, gate; Q1 com regra de parada |
| 8 | CodeRabbit | PARTIAL | `coderabbit_integration.enabled: true` (`core-config.yaml:208-209`), sem seção na story; CLI só no WSL do dono; não bloqueia |
| 9 | Anti-alucinação | PASS | o "hoje" das sete entradas reproduzido pelo `@po` (igual à tabela do `@sm`); nenhum valor clínico, teto ou fator novo |
| 10 | Prontidão do `@dev` | PASS | regex, lugar da constante, ordem das checagens e `import` fixados |

Medido: base (`f2e1358`) `npm test` 2718 testes, 0 falha, "Piso de cobertura: OK."; protótipo 2724 (base + 6), 0 falha, "Piso de cobertura: OK."; `tsc --noEmit` do protótipo sem erro; `eslint` dos quatro arquivos do protótipo sem saída; os cinco arquivos existentes citados 38/38 na base e no protótipo.

**Veredito: GO (9/10).** Status Draft → Ready. O ponto a menos é a Q1 aberta: a story vai pronta com a leitura literal e a regra de parada.

**Não conferido pelo `@po`:** CI; `lint` e `typecheck` da raiz pelo `npm run` (rodados `eslint` nos quatro arquivos e `tsc --noEmit` no `web/` da cópia); `check:migrations` (nenhum arquivo de `supabase/`); navegador e E2E (a mensagem no `Field` e o resumo de erros, só por leitura do `@ux-design-expert`); `LaudoUploader` e planilha com "Creatinina" em µmol/L; o motor `tfg-calculator.ts`; o total da suíte na ponta do `main` (por isso "base + N"); CodeRabbit.

## QA Results

**Gate do `@qa` (Quinn), 2026-12-15: CONCERNS, não bloqueante, sem iteração** (equivale a APPROVED com ressalva). Arquivo: `docs/qa/gates/REL-FIX-108-creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.yml`. Cabeça `d5c94e1`, base `ae9b8ed`; cópias `git archive` em `.../scratchpad/qa-b30/`, `web/node_modules` por link só nas cópias, Node v22.23.5; ferramentas próprias (`qa-b30/tools/sonda.ts`, `compara.py`, `mut.py`), nenhum script de outro agente.

Regra de parada do `@po`, item a item:

- (a) Escopo: `git diff --numstat ae9b8ed d5c94e1` igual ao declarado (25/0, 16/5, 6/3, teste novo 126/0, story); 0 linha em teste existente; `decimal-input.test.ts` e `iris-e-funil.test.ts` sem diff e verdes; `decimal-input.ts` sem `import`; uma declaração `import` em `iris-staging.ts`.
- (b) Sonda própria, 57 entradas, base × cabeça: os campos que não mudam (peso, `readPesoPaciente`, idade, Reposição, horas da IRA, SDMA, UPC, pressão, espécie) **0 diferença em 1083 células**; nos campos de creatinina mudam só as 23 entradas que a regra casa, sempre com a mensagem nova e sem resultado (`input`/`values` null). A tabela "O que a regra recusa e o que deixa passar" é verdadeira linha a linha.
- (c) M-a a M-m: 13 de 13 mortos, cada um sozinho, com as contagens do `@dev`.
- (d) Constante igual, byte a byte, ao texto aprovado (87 caracteres, U+00B5, 0 U+03BC).
- (e) `npm test` 2718 na base e **2724** na cabeça (+6), 0 falha, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (45).
- (f) 0 invisível nos arquivos tocados; `git status` limpo depois do commit do gate.

Além da regra: nenhum caminho calcula com o número recusado (funções e componentes, por leitura; mutantes Q06 e Q07 morrem). O erro sai no `Field` do próprio campo, uma vez, e some ao editar (leitura). 16 mutantes próprios: 14 mortos, 2 vivos (TEST-RF108-01 e TEST-RF108-02, low). Observação anterior à story: na IRA, um envio com erro não limpa o resultado anterior (OBS-RF108-01, low). Os três vão para a linha nova **B-165** (B-164 não usada). Textos das linhas B-30, B-163 e B-165 em `closure_proposals` do gate. Q1 sem resposta: vale a leitura literal.

**Não conferido pelo `@qa`:** CI; navegador e E2E (sem navegadores do Playwright nesta máquina); `tsc`/`eslint` nos mutantes; `check:predeploy`; motor além do que os leitores entregam; CodeRabbit (CLI só no WSL do dono).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-15 | `@sm` (River) | Rascunho (Draft) do item B-30, com o "hoje" medido por sonda em `ae9b8ed`, desenho A (função nova), texto M1 a M3 para o `@ux-design-expert`, perguntas Q1 a Q3 ao dono e linha B-163. |
| 2026-12-15 | `@ux-design-expert` (Uma) | Seção "Texto (`@ux-design-expert`)": texto único aprovado para os três campos, `Esse valor pode estar em µmol/L. Confira a unidade no laudo e informe o valor em mg/dL.` (M2 com passo de conferência; dica de vírgula de M3 recusada por abrir a brecha `1,200`/`1.20`); rótulo e ajuda sem mudança. |
| 2026-12-15 | `@po` (Pax) | Validação GO (9/10), Draft → Ready. Regex fixada em `/^\d*\.\d{3}$/` (D3: `.200` também recusado, leitura literal); constante da mensagem em `decimal-input.ts` (D4); AC1, AC2, AC6, AC7 e AC9 ajustados (amostras de borda, escape do micro, base `ae9b8ed`, mutantes M-h a M-m); seções "O que a regra recusa e o que deixa passar", "Regra de parada da Q1", "Regra de parada para o gate do `@qa`", "Decisões do `@po`" e linhas B-30 e B-163 (substituem o "Texto proposto para o plano" do `@sm`). |
| 2026-12-15 | `@dev` (Dex) | Implementação do desenho A (D1 a D5) em `decimal-input.ts`, `iris-staging.ts` e `ira-form.ts`; teste novo `rel-fix-108-creatinina-milhar.test.ts` (6 testes, vermelho na base, verde depois); suíte 2724 = 2718 + 6; mutantes M-a a M-m mortos; seção "Registro do `@dev`"; Ready → InReview. |
| 2026-12-15 | `@qa` (Quinn) | Gate CONCERNS, não bloqueante, sem iteração (`docs/qa/gates/REL-FIX-108-creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.yml`); seção "QA Results"; achados low para a linha nova B-165. Status não alterado. |
| 2026-12-15 | Orquestrador | Status: InReview → Done. PR #182 mesclado (`b7cb5b8`); CI do PR run `49577772435` (cabeça `1791c85`), tentativa 1: 11 jobs success e 1 skipped, 2724 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49579761381` (`b7cb5b8`), tentativa 1, 11 jobs success e 1 skipped, 2724 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8572480348` success. Total do CI do PR = base do `main` (2718) + 6. O dono não respondeu à Q1 antes do merge: vale a leitura literal da decisão de 2026-12-15. Sobras nas linhas B-163 e B-165 do plano |
