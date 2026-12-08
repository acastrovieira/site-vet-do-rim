# REL-FIX-054 — `/lab` e planilha pública: espécie como "Cão" e "Gato", sem emoji de espécie

**Status:** Done (2026-12-08; mesclada pelo PR #120, merge `aa03d5a`; gate do `@qa` PASS; CI do PR: run `48061562785` (`pull_request`, cabeça `f2e690a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2197 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 213 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** mudança de texto visível por decisão do dono + retirada de emoji + guardrail (SDC) · **Data:** 2026-12-08
**Origem:** item **B-110**, nascido da **decisão do dono** (médico veterinário) em 2026-12-08, resposta à pergunta D1 da `REL-FIX-050` (B-47: "Canino"/"Felino" ou "Cão"/"Gato"). Histórico das falas, na ordem: (1) "Muda para cão e gato e coloca um emoji para identificar a espécie" (cão: U+1F415; gato preto: U+1F408 U+200D U+2B1B); (2) "Sim muda também na planilha pública por favor e ajuste o emoji se necessário ou se não ficar bom / Remove o emoji e deixa só a palavra mesmo"; (3) **decisão final**: "usa o gato simples (emoji do gato, U+1F408) OU ENTÃO REMOVE O EMOJIS ACHEI QUE FICOU LEGAL NÃO DEIXA APENAS O NOME MESMO POR FAVOR"; (4) sobre o avatar da lista da planilha pública: "Manter cor + patinha". Resultado: **só a palavra** ("Cão", "Gato") e **nenhum emoji de espécie** no `/lab` nem na planilha pública (D11); na lista da planilha pública o quadro colorido fica, com uma patinha desenhada igual para todas as espécies (D12).
**Executor:** `@dev` (módulo, telas e testes) e `@qa` (mutações e gate) · **Estimativa:** **0,75 d** (D9 revista; palpite, não medido: 2 rótulos num módulo que já existe, 2 mapas e 2 elementos que saem no `/lab`, um módulo novo de rótulo e 5 pontos de texto na planilha pública, 1 mapa e 1 quadro que saem e 1 ícone no lugar de um emoji, 7 testes que mudam de esperado e 2 que ficam mais estritos, 17 testes novos (dois de render) e 36 mutantes; o protótipo do `@po` fez o código e os testes em cópia, então o risco está nos mutantes e no gate, não no desenho).
**Dependência:** `B-47` (`REL-FIX-050`): o módulo `especie-paciente.ts` e os guardrails dela já estão no `main`. Árvore de referência: `main` **`adfaf79`** (traz a B-50 no Lab Free); todos os arquivo:linha desta story foram **reconferidos em `adfaf79`** (Node 22.23.5) e não mudaram em relação ao levantamento em `0e81668`.
**Numeração:** `REL-FIX-054` e `B-110` indicados pelo orquestrador.
**Sem banco, sem migration, sem rota, sem E2E.** Muda `web/src` (um módulo existente, duas telas do `/lab`, um arquivo novo e 4 arquivos da planilha pública) e `web/tests/unit`. `ProductDemo` fica fora (D5 do `@po`). **O valor gravado em `pets.especie` (`canino`, `felino`), o enum das rotas e do SQL, a exportação (B-105), o resultado do laudo e o valor salvo no `localStorage` da planilha pública (`Canino`, `Felino`) não mudam.**
**Muda texto visível e tira desenhos:** ver "Texto exato proposto" e "Conferência em navegador".

## Problema

### Em linguagem simples (para o dono)

O `/lab` mostra a espécie do paciente como "Canino" e "Felino". O dono, que é o médico veterinário, quer o que ele e os tutores dizem no dia a dia: **"Cão" e "Gato"**. Depois de ver o desenho (emoji) ao lado da espécie, ele decidiu: **sem desenho, só a palavra**.

Hoje há desenhos de bicho em quatro lugares, e todos saem:

- no `/lab`, no cartão de cada pet da ficha do tutor e no quadrinho ao lado do nome, no topo da ficha do paciente;
- na planilha pública (Lab Free, em `/ferramentas`), no quadro ao lado do nome, no topo do painel do paciente, e no quadro colorido de cada paciente da lista.

Na **lista** da planilha pública, o quadro colorido (laranja para cão, roxo para gato, e assim por diante) **fica**, com uma **patinha** desenhada (o mesmo ícone de traço que o site já usa), igual para todos os bichos. Na ficha do paciente do `/lab` o quadrinho some inteiro (ele era sempre da mesma cor, então sem o desenho não diria nada).

A planilha pública também passa a dizer "Cão" e "Gato" onde mostra a espécie: na lista de pacientes, no painel do paciente, na lista de escolha do cadastro e no PDF que ela gera. Os pacientes que alguém já salvou no próprio navegador continuam funcionando, sem nenhuma conversão (por dentro continua "Canino" e "Felino"; só o texto na tela muda).

O que **não** muda para quem usa: o que fica gravado no banco (continua `canino` e `felino`), os arquivos exportados, os laudos já emitidos e a escolha da referência clínica. É só o que aparece na tela.

### No código (reconferido em `adfaf79`)

- Módulo único de rótulos (REL-FIX-050): `web/src/lib/lab/especie-paciente.ts:15-25` (`ESPECIE_PACIENTE_ROTULOS`); hoje `canino: { curto: 'Canino', completo: 'Canino (Cão)' }` (`:16`) e `felino: { curto: 'Felino', completo: 'Felino (Gato)' }` (`:17`). `ESPECIES_PACIENTE` (`:28-30`, o `<select>` do cadastro) usa o `completo`; `especieLabel` (`:38-44`) devolve o `curto`. O módulo não tem emoji e continua sem ter (D11).
- Telas de leitura que desenham o rótulo (todas já por `especieLabel`, **sem edição** nesta story): lista `web/src/app/lab/pacientes/page.tsx:187`; ficha do tutor `web/src/app/lab/tutores/[id]/page.tsx:201`; ficha do paciente `web/src/app/lab/pacientes/[petId]/page.tsx:228` (resumo) e `:390` ("Dados clínicos"); tela de laudos `web/src/app/lab/pacientes/[petId]/laudos/page.tsx:138`; aviso do lançamento manual `web/src/components/lab/ManualExamForm.tsx:230`; `<select>` do cadastro `web/src/app/lab/pacientes/novo/PacienteForm.tsx:188-190`.
- **Emoji de espécie no `/lab` (saem, D11):** dois mapas locais e idênticos `ESPECIE_EMOJI` (`Record<string, string>`, emoji **literais**, reserva literal U+1F43E): `tutores/[id]/page.tsx:30-34`, mostrado em `:190-192` (`<span className="text-2xl" aria-hidden="true">`); `pacientes/[petId]/page.tsx:67-71`, mostrado em `:217-219` (`<div className="h-14 w-14 rounded-2xl bg-brand-50 flex items-center justify-center text-2xl shrink-0" aria-hidden="true">`, fundo `bg-brand-50` **fixo**, igual para todas as espécies).
- **Emoji de espécie no Lab Free:** `FreeDashboard.tsx:84-87` (`SPECIES_EMOJI`, local ao componente) mostrado no quadro `:116-121` (gradiente azul-marinho fixo, sem `aria-hidden`) — **sai** (D11); `FreePatientList.tsx:30-33` (`SPECIES_EMOJI`) usado em `:214` (`const emoji = ...`) e mostrado em `:228-230`, dentro do `<div ... bg-gradient-to-br ${grad} ... aria-hidden>` cuja cor vem de `SPECIES_GRADIENTS` (`:35-41`, por valor salvo) — o **quadro e a cor ficam**, o emoji vira o ícone `PawPrint` do `lucide-react` (já importado em `:11` e usado em `:172`) (D12).
- Texto salvo mostrado cru no Lab Free: `FreePatientList.tsx:234`, `FreeDashboard.tsx:125` e `:263`, `FreePatientForm.tsx:173-175`, `lib/lab-free/pdf-export.ts:40`; `marketing/ProductDemo.tsx:200` diz "Canino".
- Guardrails da REL-FIX-050 que **travam o texto antigo e os avatares de emoji** e vão ter de mudar: ver "Testes existentes que mudam".

## Reprodução por execução

### Do `@sm` (forma com emoji, `0e81668`; histórico)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b110/`. Valem ainda, por serem independentes do emoji: base 2141/2141 em `0e81668`; "só a troca de texto" faz falhar 5 testes (os 4 do módulo e o `AC8: o módulo tem os rótulos`); E2E e testes de rota não dependem do texto (`tests/e2e/lab-crud.spec.ts:62` escolhe por **valor**, `selectOption('canino')`; `iter003-tutores-pets-routes.test.ts` manda `"Canino"` como corpo e a rota faz `toLowerCase`, `api/pets/route.ts:69`); `tools-functional.spec.ts:278` e `frontend-safety.test.ts` usam `species: 'Canino'` do Lab Free como **dado salvo** e ficam válidos sem edição; "Cão" e "Gato" já existem como texto em 7 e 10 arquivos de `web/src` (calculadoras etc.), o que proíbe pô-los na varredura "só no módulo" do `AC8` da REL-FIX-050.

### Do `@po`, forma final (`adfaf79`, Node 22.23.5)

Ver "Revalidação do `@po`" (evidências em `/tmp/claude-0/s/933048846366/scratchpad/po2-b110/`).

## Valor

O `/lab` e a planilha pública passam a falar como o dono fala ("Cão", "Gato"), sem desenho que distraia ou que cada aparelho mostre de um jeito. Saem três mapas de emoji repetidos; a lista da planilha pública mantém a cor por espécie, que já ajuda a reconhecer o paciente, com um ícone neutro. Os guardrails garantem que nenhum emoji de espécie volte, que o texto antigo não volte ao `/lab` e que nada do que é gravado muda.

## Desenho (forma final, D11 e D12)

**Módulo `web/src/lib/lab/especie-paciente.ts` (o da REL-FIX-050, sem import e sem diretiva):** só dois valores mudam; **nenhum** mapa ou função de emoji é criado.

```ts
canino: { curto: 'Cão', completo: 'Cão' },
felino: { curto: 'Gato', completo: 'Gato' },
```

`ESPECIES_PACIENTE` continua derivada do mapa de rótulos: o `<select>` mostra "Cão" e "Gato" (D1). O comentário de cabeçalho do módulo pode citar "Cão"/"Gato", nunca "Canino"/"Felino" (AC3).

**Onde o desenho sai e o que fica no lugar:**

| Tela | Hoje | Depois |
|---|---|---|
| Ficha do tutor, cartão do pet (`tutores/[id]/page.tsx:189-193`) | `<span className="text-2xl" aria-hidden="true">` com emoji do mapa local, antes do nome | o `<span>` e o mapa `ESPECIE_EMOJI` (`:30-34`) **saem**; o `<div className="flex items-start gap-3 mb-4">` fica e passa a começar pelo `<div className="flex-1 min-w-0">` do nome; nada no lugar |
| Ficha do paciente, cabeçalho (`pacientes/[petId]/page.tsx:216-220`) | quadrinho `h-14 w-14 ... bg-brand-50` com emoji | o `<div>` do avatar e o mapa (`:67-71`) **saem**; o `<div className="flex items-start gap-4">` passa a começar pelo `<div className="flex-1 min-w-0">` do nome; **nada** no lugar (D11: motivo na decisão) |
| Lista de pacientes e tela de laudos do `/lab` | só o texto | só o texto ("Cão"/"Gato"), **sem edição** |
| Aviso do lançamento manual e `<select>` do cadastro do `/lab` | texto | texto novo pelo módulo, **sem edição** e sem emoji (D3, D4) |
| Lab Free, painel do paciente (`FreeDashboard.tsx:116-121`) | quadro azul-marinho com o emoji, entre o botão "Voltar" e o nome | o quadro e o `SPECIES_EMOJI` (`:84-87`) **saem**; o botão "Voltar" é seguido do `<div className="min-w-0">` do nome |
| Lab Free, lista (`FreePatientList.tsx:228-230`) | quadro com gradiente por espécie e emoji | o **mesmo** `<div>` (classe e `aria-hidden` byte a byte), com `<PawPrint className="h-6 w-6 text-white" aria-hidden="true" />` no lugar de `{emoji}`; `SPECIES_EMOJI` (`:30-33`) e `const emoji` (`:214`) saem; `SPECIES_GRADIENTS` e `const grad` ficam byte a byte |
| Lab Free, cadastro, PDF | texto salvo | rótulo de exibição (AC10), sem emoji |

Tamanho do ícone: `h-6 w-6` (24 px) é o tamanho que o emoji tinha no quadro (`text-2xl`, 24 px); `text-white` repete a patinha que o mesmo arquivo já desenha no estado vazio (`:172`). Nenhum texto novo.

## Texto exato proposto (muda o que o usuário lê)

| Valor | Rótulo curto (telas de leitura) antes → depois | `completo` (cadastro) antes → depois |
|---|---|---|
| `canino` | Canino → **Cão** | Canino (Cão) → **Cão** |
| `felino` | Felino → **Gato** | Felino (Gato) → **Gato** |
| `equino` | Equino | Equino (Cavalo) |
| `bovino` | Bovino | Bovino (Boi/Vaca) |
| `suino` | Suíno | Suíno (Porco) |
| `ave` | Ave | Ave |
| `roedor` | Roedor | Roedor |
| `reptil` | Réptil | Réptil |
| `outro` | Outro | Outro |

Mudam, portanto: "Canino" vira "Cão" e "Felino" vira "Gato" na lista, nas duas fichas, na tela de laudos e no aviso do lançamento manual ("...planilha evolutiva (Gato), sem upload de arquivo e sem consumo de cota de IA."); o cadastro mostra "Cão" e "Gato" (D1); os desenhos de espécie somem das duas fichas do `/lab` e do painel do Lab Free; a lista do Lab Free troca o desenho pela patinha. **Nenhuma outra frase da tela muda.** O `value` das `<option>` do `/lab` continua `canino`/`felino`.

## Planilha pública (Lab Free) e outros textos fora do `/lab`

**Entra nesta story (segunda decisão do dono): o texto mostrado; e (decisão final) a retirada do emoji.** Levantamento por `grep` em `web/src`, separando **rótulo** (o que a pessoa lê) de **dado salvo** (o que fica no `localStorage`):

| Ponto | O que é | Tratamento |
|---|---|---|
| `lab-free/FreePatientForm.tsx:58` | valor inicial `species: 'Canino'` do formulário | **dado salvo**: fica `'Canino'` |
| `lab-free/FreePatientForm.tsx:173-175` | lista `['Canino', 'Felino', 'Equino', ...]` com `<option key={s}>{s}</option>` (sem `value`: o valor era o texto) | **rótulo e dado juntos hoje**: a lista de valores fica; a opção passa a `<option key={s} value={s}>{freeSpeciesLabel(s)}</option>` (mostra "Cão"/"Gato", grava `Canino`/`Felino`) |
| `lab-free/FreePatientList.tsx:234` | `{p.species}` no cartão do paciente | rótulo: `{freeSpeciesLabel(p.species)}` |
| `lab-free/FreePatientList.tsx:82` | busca por `p.species.toLowerCase().includes(q)` | a busca continua pelo valor salvo **e** passa a achar pelo rótulo (quem digita "cão" acha o paciente) |
| `lab-free/FreeDashboard.tsx:125` e `:263` | `{patient.species}` no cabeçalho e linha "Espécie" do cartão | rótulo: `freeSpeciesLabel(patient.species)` |
| `lib/lab-free/pdf-export.ts:40` | linha do PDF gerado na hora (`${patient.species}`) | rótulo: o PDF mostra "Cão"/"Gato"; **nada é gravado** a partir dele (D5); nunca emoji |
| `lab-free/FreeDashboard.tsx:84-87` e `:116-121` | `SPECIES_EMOJI` e o quadro que o mostra | **saem** (D11) |
| `lab-free/FreePatientList.tsx:30-33`, `:214`, `:229` | `SPECIES_EMOJI`, `const emoji`, `{emoji}` | `SPECIES_EMOJI` e `const emoji` **saem**; `{emoji}` vira `<PawPrint className="h-6 w-6 text-white" aria-hidden="true" />` (D12) |
| `lab-free/FreePatientList.tsx:35-41`, `:215` | `SPECIES_GRADIENTS` e `const grad`, **indexados pelo valor salvo** `Canino`/`Felino` | **dado**: ficam byte a byte (a cor do quadro da lista é a mesma de hoje) |
| `lib/lab/local-extraction/reviewed-result.ts:195` (`especie: patient.species`) | grava o valor salvo no resultado do laudo e `resolveReferenceSpecies` o lê | **dado**: não muda (e `resolveReferenceSpecies('Cão')` já devolve `canino`, `production-safety.test.ts:588`) |

**Por que não precisa migrar dado:** o rótulo novo é só de exibição (`freeSpeciesLabel`, arquivo novo `web/src/lib/lab-free/species-label.ts`, **separado** do módulo do `/lab`: a lista do Lab Free tem Ovino e Caprino e a REL-FIX-050 mandou não unificar as duas). Pacientes salvos como `Canino`/`Felino` aparecem como "Cão"/"Gato" sem tocar no `localStorage`; nenhum valor novo é gravado diferente do de hoje. **Se, na implementação, aparecer qualquer necessidade de gravar `Cão` ou `Gato` no `localStorage` (ou de aceitar os dois valores), parar e trazer ao `@po` como decisão** (regra da decisão do dono).

**Fora desta story, com recomendação:**

| Ponto | Recomendação |
|---|---|
| `web/src/components/marketing/ProductDemo.tsx:200` (`{ label: 'Espécie', value: 'Canino' }`, demonstração da página pública) | fora (D5); perguntar ao dono se a demonstração acompanha; se sim, uma string em item pequeno |
| `web/src/lib/lab/clinical-references/reference-library.json` ("Canino"/"Felino" em referências) | conteúdo clínico homologado; **não mexer** |
| testes com `species: 'Canino'` (`frontend-safety.test.ts`, `lab-free-cache-entre-abas.test.ts`, `tests/e2e/tools-functional.spec.ts:278`) | **dado salvo**, ficam como estão |
| outros emoji do `/lab` e do Lab Free que **não** são de espécie (`app/lab/page.tsx:83`, `LabEvolutionTable.tsx:30-34,240`, `LaudoUploader.tsx:938-964`, `FreeLabApp.tsx:265`, `pdf-export.ts:120`) | fora: a decisão do dono é sobre o desenho da espécie; o guardrail do AC5 não os pega (medido) |

Calculadoras de `/ferramentas` já dizem "Cão" e "Gato" (`DietaRenalCalculator.tsx:283-284`, `FluidoterapiaCalculator.tsx:346-347`, `ControlePesoTool.tsx:398-399`, IRIS etc.): sem mudança.

## Critérios de Aceitação

Todos testáveis no `npm test` (sem E2E). Acento e qualquer emoji citado nos testes **só por escape** (`\u00e3`, `\u{1F415}`, `String.fromCodePoint(...)`); nenhum caractere invisível nem emoji literal (AC9).

1. **Rótulos.** `ESPECIE_PACIENTE_ROTULOS`: `canino` com `curto` `Cão` e `completo` `Cão`; `felino` com `curto` `Gato` e `completo` `Gato`; os outros sete **iguais aos de hoje** (tabela). `ESPECIES_PACIENTE` tem 9 itens, na mesma ordem, com `value` do enum e `label` igual ao `completo`. `especieLabel('canino')` é `Cão`, `especieLabel('felino')` é `Gato`; o comportamento de valor desconhecido, vazio e membro herdado da REL-FIX-050 (AC2 dela) **não muda**, inclusive `especieLabel('cão')` → `Cão`.
2. **Módulo sem emoji (D11).** O módulo exporta **exatamente** `ESPECIE_PACIENTE_ROTULOS`, `ESPECIES_PACIENTE` e `especieLabel` (teste por `Object.keys` do namespace importado: nenhum `ESPECIE_PACIENTE_EMOJI` nem `especieEmoji`); nenhum `curto`, `completo` nem `label` de `ESPECIES_PACIENTE` contém `\p{Extended_Pictographic}`, U+200D ou U+FE0F. O módulo continua sem `import` e sem diretiva (AC1 da REL-FIX-050).
3. **Texto antigo fora do `/lab`.** Nenhum arquivo de `web/src/app/lab/**`, `web/src/components/lab/**` nem o módulo contém "Canino" ou "Felino" como texto (varredura com a decodificação de `\u`, `\u{}`, `\x`, entidades HTML e NFC do `AC8` dela; o valor gravado `canino`/`felino`, em minúscula, não conta). O Lab Free (onde `Canino`/`Felino` seguem como **valor salvo**), o `ProductDemo` e o JSON de referências **não** são varridos por esta regra.
4. **Fichas do `/lab` sem avatar de espécie (D11).** Com o fonte de espaços colapsados, trecho exato e contagem 1:
   - ficha do tutor: `<div className="flex items-start gap-3 mb-4"> <div className="flex-1 min-w-0"> <Link`; o arquivo não tem `className="text-2xl"`, `role="img"` nem `ESPECIE_EMOJI`;
   - ficha do paciente: `<div className="flex items-start gap-4"> <div className="flex-1 min-w-0"> <div className="flex items-center gap-3 flex-wrap"> <h1`; o arquivo não tem `h-14 w-14`, `role="img"` nem `ESPECIE_EMOJI` (nem avatar só com a cor);
   - lista, tela de laudos, `ManualExamForm.tsx` e `PacienteForm.tsx` **sem diff**; os trechos `PONTOS`, as contagens de `especieLabel(` (lista 1, tutor 1, ficha 2, laudos 1, `ManualExamForm` 1) e o import `import { especieLabel } from '@/lib/lab/especie-paciente'` da REL-FIX-050 **não mudam** e seguem verdes sem edição.
5. **Guardrail: nenhum emoji de espécie (D11, pedido do briefing).** Teste de fonte no `npm test` que falha se um emoji de animal aparecer em `web/src/app/lab/**`, `web/src/components/lab/**`, `web/src/components/ferramentas/lab-free/**`, `web/src/lib/lab-free/**` ou no módulo, escrito **de qualquer forma** (literal, `\u{...}`, par de surrogates `\uD83D\uDC36`, entidade `&#x...;` ou `&#...;`), pela decodificação do `AC8` da REL-FIX-050. Classe proibida, escrita por escape: **U+1F400 a U+1F43F** (bloco que contém U+1F408, U+1F415, U+1F429, U+1F431, U+1F436 e U+1F43E), **U+1F98E** e **U+1F9AE**; a sequência U+1F408 U+200D U+2B1B cai por conter U+1F408. O teste tem **autoteste** do detector: casa U+1F415, U+1F408, U+1F436, U+1F431, U+1F408 U+200D U+2B1B, U+1F415 U+200D U+1F9BA, U+1F43E e as formas `'\u{1F415}'`, `'\u{1f408}\u200D\u2B1B'`, `'\uD83D\uDC36'`, `&#x1F431;`, `&#128021;`; e **não** casa "Cão", "Gato" nem os emoji que não são de espécie e existem no escopo (U+1F44B, U+1F9EA, U+26A0 U+FE0F). A varredura confere que alcança as quatro telas, a exceção do Lab Free, `FreeDashboard.tsx`, `FreePatientList.tsx` e `pdf-export.ts` (escopo com mais de 30 arquivos). Além disso, nenhum arquivo de `web/src` declara ou usa `ESPECIE_EMOJI`, `SPECIES_EMOJI`, `ESPECIE_PACIENTE_EMOJI` nem `especieEmoji`.
6. **Guardrail da REL-FIX-050 atualizado sem perder força.** (a) `ROTULOS` do `AC8` perde `Canino (Cão)` e `Felino (Gato)` e **mantém os outros cinco** ("Equino (Cavalo)", "Bovino (Boi/Vaca)", "Suíno (Porco)", "Suíno", "Réptil"); "Cão" e "Gato" **não** entram na varredura "só no módulo" e são fixados no módulo por `ROTULOS_DO_MODULO = [...ROTULOS, 'Cão', 'Gato']` (limite medido: passa também no módulo de antes, porque "Canino (Cão)" contém "Cão"; a trava real é o AC1 e o AC3). (b) A exceção nomeada do Lab Free fica **mais estreita**: `EXCECAO_LAB_FREE` passa a ser só `FreePatientForm.tsx` (o único arquivo do Lab Free onde "Réptil" sobra, como valor salvo, depois que os dois `SPECIES_EMOJI` saem), e a varredura "só no módulo" troca `rel.startsWith(LAB_FREE)` por `EXCECAO_LAB_FREE.includes(rel)` (o `LAB_FREE` some). (c) `PET_ESPECIE_PERMITIDO` perde `'ESPECIE_EMOJI[pet.especie]'` (o título do teste perde "índice do emoji"). (d) Os dois testes `AC9` do emoji da ficha do tutor e do cabeçalho do paciente são substituídos pelos do AC4 (ausência, mesmo arquivo); o `AC9: nenhum aria-label com a espécie` fica. (e) Nenhuma asserção é removida sem uma mais forte ou igual no lugar; o total de testes **não cai** (base 2169 em `adfaf79` com esta story).
7. **O que fica de fora não muda.** `git diff` contra `adfaf79` não toca: `web/src/app/api/**`, `web/src/lib/lab/export-*.ts`, `web/src/lib/lab/reference-values.ts`, `web/src/lib/lab/local-extraction/**`, `web/src/app/lab/pacientes/page.tsx`, `web/src/app/lab/pacientes/[petId]/laudos/page.tsx`, `web/src/app/lab/pacientes/novo/**`, `web/src/components/lab/**`, `web/src/components/ferramentas/**` **exceto** `lab-free/FreePatientForm.tsx`, `FreePatientList.tsx` e `FreeDashboard.tsx` (só os pontos do AC10 e do AC11), `web/src/lib/lab-free/**` exceto `species-label.ts` (novo) e `pdf-export.ts`, `web/src/components/marketing/**`, `web/src/lib/lab/clinical-references/**`, `supabase/**`, `.github/**`, `web/tests/coverage-floor.json`, `web/tests/e2e/**`. O `<select>` do `/lab` envia os mesmos 9 `value`; `species: pet.especie` (`results-local`, `exames-manuais`) e `especie: pet.especie` (exportação) seguem como estão (os testes `AC10` da REL-FIX-050 continuam verdes).
8. **Testes existentes: o que muda e o que não.** Os **7** testes da tabela "Testes existentes que mudam" (linhas 1 a 7) mudam de esperado ou são substituídos, cada um com a justificativa dela, e os **2** das linhas 8 e 9 ficam mais estritos; **nenhum** é apagado sem substituto, `skip`, `only` ou `todo`. **As versões de `adfaf79` dos dois arquivos de teste editados, rodadas sobre o código novo, falham exatamente nesses 7, nenhum outro** (suíte inteira). `status-paciente.test.ts`, `paciente-form-idade-exibicao.test.ts`, `ui-e-textos`, `leitura-local-erros`, `guardrails-sem-import`, `lab-laudo-ilegivel-aviso`, `production-safety`, `frontend-safety`, os de rota (`iter003-tutores-pets-routes`) e os E2E **não** são editados e seguem verdes.
9. **Gate e higiene.** `npm run lint`, `npm run typecheck` e `npm test` verdes, "Piso de cobertura: OK." (`especie-paciente.ts` e `species-label.ts` 100/100/100 com os testes novos); `check:migrations` sem mudança. **Varredura como teste do `npm test`:** o módulo e `species-label.ts` não têm caractere astral literal nem U+200B a U+200F, U+2060, U+2B1B, U+FE00 a U+FE0F ou U+FEFF literais; `FreePatientList.tsx`, `FreeDashboard.tsx` e `FreePatientForm.tsx` não têm U+200B a U+200F, U+2060, U+FE00 a U+FE0F nem U+FEFF literais. **Exceção medida:** `lib/lab-free/pdf-export.ts:120` já tem um U+FE0F literal (o sinal de aviso do rodapé, de antes, linha não tocada); esse arquivo fica fora dessa varredura de arquivo inteiro e entra só na conferência das linhas do diff. Na story e nas linhas novas de todos os arquivos tocados, `rg -nP` (ou script) sem controles C0/C1, espaços especiais nem marcas invisíveis. Dados sintéticos, sem PII, nenhum `console.*` novo.
10. **Planilha pública: rótulo novo, dado salvo igual.** Novo `web/src/lib/lab-free/species-label.ts` com `freeSpeciesLabel(species: string): string`: `Canino` → `Cão`, `Felino` → `Gato`, qualquer outro texto (os sete da lista, `Cão`, `cão`, `Gato`, `canino`, `CANINO`, `constructor`, `__proto__`, `toString`, `hasOwnProperty`, vazio, espaço) volta **igual**, por `Object.hasOwn`, sem lançar; módulo sem `import` e sem diretiva. (h) A lista de quem importa `species-label`/`freeSpeciesLabel` é **fechada e exata**: `FreeDashboard.tsx`, `FreePatientForm.tsx`, `FreePatientList.tsx` e `pdf-export.ts` (nunca `storage.ts`, `types.ts` nem `reviewed-result.ts`). (i) Trecho exato em cada ponto de leitura: `` {freeSpeciesLabel(p.species)}{p.breed ? ` · ${p.breed}` : ''} · Tutor: {p.tutorName} `` (lista), `` {freeSpeciesLabel(patient.species)}{patient.breed ? ` · ${patient.breed}` : ''} `` e `['Espécie', freeSpeciesLabel(patient.species)],` (painel), `${patient.petName} · ${freeSpeciesLabel(patient.species)}${patient.breed` (PDF); nenhum `{p.species}`, `{patient.species}`, `${patient.species}` nem `['Espécie', patient.species]` nesses três arquivos. (j) A `<option>` tem `value={s}` e mostra `freeSpeciesLabel(s)` (trecho exato com a lista de valores `['Canino', 'Felino', 'Equino', 'Bovino', 'Ovino', 'Caprino', 'Ave', 'Réptil', 'Outro']`, travada); o valor inicial `species: 'Canino',` fica; `freeSpeciesLabel(` aparece uma vez no `FreePatientForm.tsx`. (k) A busca da lista acha por valor salvo (`p.species.toLowerCase().includes(q) ||`) **e** por rótulo (`freeSpeciesLabel(p.species).toLowerCase().includes(q) ||`). (l) **Teste de render** (harness `tests/unit/support/render/render.ts`): `FreePatientForm` monta `<option value="Canino" selected="">Cão</option>`, `<option value="Felino">Gato</option>` e `<option value="Ovino">Ovino</option>`, sem emoji de espécie no HTML. (m) O PDF **nunca** recebe emoji (medido na validação anterior: o Helvetica do jsPDF grava emoji como bytes sem sentido). **Nenhum arquivo de `lab-free` nem `storage.ts` passa a gravar `Cão` ou `Gato`.**
11. **Lab Free sem emoji de espécie; lista com cor e patinha (D11, D12).** (a) Painel: com o fonte colapsado, `<ArrowLeft className="h-4 w-4" /> </button> <div className="min-w-0"> <h2 ` aparece uma vez; o arquivo não tem `linear-gradient(135deg, #1A2E5A 0%, #0891b2 100%)` nem `text-3xl` (o quadro saiu inteiro, sem cor no lugar). (b) Lista: `SPECIES_GRADIENTS` byte a byte (cinco entradas de hoje, chaves pelo valor salvo) e `const grad = SPECIES_GRADIENTS[p.species] ?? SPECIES_GRADIENTS.default` uma vez; o avatar é, com o fonte colapsado, exatamente `` <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-2xl shadow-sm`} aria-hidden> <PawPrint className="h-6 w-6 text-white" aria-hidden="true" /> </div> `` (uma vez); `<PawPrint ` aparece 2 vezes no arquivo (estado vazio e avatar); não há `const emoji` nem `{emoji}`. (c) **Render** da lista com pacientes sintéticos salvos como `Canino`, `Felino` e `Ovino`: mostra uma vez cada "Cão · SRD · Tutor: ...", "Gato · SRD · Tutor: ..." e "Ovino · SRD · Tutor: ..." e nenhum `>Canino`/`>Felino`; os três avatares têm, na ordem, `from-amber-400 to-orange-500`, `from-violet-400 to-purple-600` e `from-brand-500 to-teal-600`, `aria-hidden="true"` no `<div>`, e **o mesmo conteúdo** (conjunto de tamanho 1): um `<svg>` com `class="lucide lucide-paw-print h-6 w-6 text-white"` e `aria-hidden="true"`; nenhum emoji de espécie no HTML. **Nota medida:** o `lucide-react` 1.16.0 já põe `aria-hidden="true"` no `<svg>` quando não recebe `aria-*`, `role` nem `title` (`node_modules/lucide-react/dist/esm/Icon.mjs:36`); o atributo explícito é a regra (D12) e protege contra troca de versão; por isso o mutante "PawPrint sem `aria-hidden`" é equivalente em execução hoje e morre pelo trecho exato (b), não pelo render.

## Testes existentes que mudam (medido no protótipo; nenhum afrouxa)

| # | Teste (arquivo:linha em `adfaf79`) | Por que falha com a decisão | Como é reescrito (mesma força ou mais) |
|---|---|---|---|
| 1-4 | `tests/unit/especie-paciente.test.ts:12-13` (`ESPERADO`) e o que depende dela: `:25` (mapa), `:35` (`ESPECIES_PACIENTE`), `:43-47` (`especieLabel` canino e felino, 2 testes) | o esperado era `Canino`/`Canino (Cão)` e `Felino`/`Felino (Gato)` | `:12` vira `['canino', 'C\u00e3o', 'C\u00e3o']`; `:13` vira `['felino', 'Gato', 'Gato']`; mesmas asserções, esperado novo escrito à mão |
| 5 | `tests/unit/guardrails/especie-paciente.test.ts:345-355` (`AC8: o módulo tem os rótulos; a exceção nomeada do Lab Free ainda existe`), com `:316-324` (`ROTULOS`) e `:325-330` (`LAB_FREE`, `EXCECAO_LAB_FREE`) | exigia "Canino (Cão)" e "Felino (Gato)" no módulo e "Réptil" nos três arquivos do Lab Free (em `FreeDashboard.tsx` e `FreePatientList.tsx` ele só existia no `SPECIES_EMOJI`, que sai) | AC6 a e b: `ROTULOS` sem os dois, `ROTULOS_DO_MODULO` na checagem do módulo, `EXCECAO_LAB_FREE` só com `FreePatientForm.tsx` |
| 6 | `:379-387` (`AC9: na ficha do tutor o emoji é decorativo...`) | exigia o `<span>` com `{ESPECIE_EMOJI[pet.especie] ?? ...}` | substituído pelo teste da ficha do tutor do AC4 (trecho de adjacência, sem `text-2xl`, sem `role="img"`, `ESPECIE_EMOJI` 0) |
| 7 | `:389-400` (`AC9: no cabeçalho da ficha do paciente o <div> do emoji tem aria-hidden`) | exigia o `<div>` do avatar com o mapa local | substituído pelo teste da ficha do paciente do AC4 (adjacência, sem `h-14 w-14`, sem `role="img"`, `ESPECIE_EMOJI` 0) |
| 8 | `:219-238` (`PET_ESPECIE_PERMITIDO` e `AC5: no /lab, pet.especie só aparece...`) | **não falha** (verde antes e depois) | fica mais estrito: sai a permissão `'ESPECIE_EMOJI[pet.especie]'` e o título perde "índice do emoji" (AC6 c) |
| 9 | `:357-370` (`AC8: os rótulos de espécie só existem como texto no módulo...`) | **não falha** | fica mais estrito: a exceção "Réptil" vale só para `FreePatientForm.tsx` (AC6 b) |

**Não mudam e não precisam:** `tests/unit/guardrails/status-paciente.test.ts` e `tests/unit/paciente-form-idade-exibicao.test.ts` (na forma com emoji mudavam pelo import das telas; na forma final as telas não mudam de import: medido, verdes sem edição); no guardrail, `AC1`, `AC3`, `AC4` (formulário), `AC5` (`PONTOS`, contagens e imports), `AC6` (`ManualExamForm`), `AC7`, `AC9: nenhum aria-label com a espécie` e `AC10`; `production-safety.test.ts:588`. Nenhum E2E.

**Testes novos (17 no protótipo):** 2 no teste do módulo (AC2); 5 no guardrail (AC3, autoteste do detector, varredura de emoji de espécie, identificadores de mapa de emoji, higiene do AC9); 10 em `tests/unit/lab-free-rotulo-especie.test.ts` (AC10 e AC11, dois deles de render).

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um, um por vez, em cópia fora da árvore (`git archive`), `cmp` igual e `git status --porcelain` limpo depois; todos devem deixar o `npm test` vermelho (ou declarar equivalente com a prova). "Novo" marca os que só os testes desta forma matam (conferidos pelo `@po`, ver Revalidação, item 5).

| # | Mutação | Quem mata |
|---|---|---|
| M1 | `canino.curto` volta a `'Canino'` | AC1, AC3 |
| M2 | `felino.curto` volta a `'Felino'` | AC1, AC3 |
| M3 | `canino.completo` ou `felino.completo` com parêntese (`Canino (Cão)`, `Gato (Felino)`) ou diferente do curto | AC1 |
| M4 | trocar os rótulos de `canino` e `felino` entre si | AC1 |
| M5 | rótulo com emoji (`curto: '\u{1F415} Cão'`, ou emoji no `label` do `<select>`) | AC1, AC2, AC5 |
| M6 | mapa ou função de emoji de volta no módulo (`ESPECIE_PACIENTE_EMOJI`, `especieEmoji`), mesmo sem uso (novo) | AC2 (exports exatos), AC5 (identificadores e varredura) |
| M7 | emoji de volta no cartão da ficha do tutor, em qualquer forma (literal, `'\u{1F415}'`, `&#x1F431;`) (novo) | AC4, AC5 |
| M8 | emoji de volta no cabeçalho da ficha do paciente | AC4, AC5 |
| M9 | avatar só com a cor, sem glifo, na ficha do paciente (`<div className="h-14 w-14 rounded-2xl bg-brand-50 shrink-0" aria-hidden="true" />`) (novo) | AC4 |
| M10 | mapa `ESPECIE_EMOJI` de volta numa ficha (mesmo sem uso) | AC5 (identificadores), AC4 |
| M11 | emoji de espécie posto num ponto novo do `/lab` (lista, laudos, aviso do lançamento manual, `<option>` do cadastro) | AC5; AC4 e o `AC4`/`AC5`/`AC6` da REL-FIX-050 (trechos exatos) |
| M12 | "Canino" ou "Felino" escrito de volta como texto numa tela do `/lab` (inclusive por escape, entidade ou forma decomposta) (novo) | AC3 |
| M13 | `capitalize`/`text-transform` de volta no `/lab` | `AC7` da REL-FIX-050 |
| M14 | `'use client'` ou `import` no módulo | `AC1` da REL-FIX-050, AC2 |
| M15 | `ProductDemo` ou o JSON de referências alterado "para combinar" | `git diff` do gate (AC7) |
| M16 | `freeSpeciesLabel` devolvendo `Canino` de volta, ou `Cão`/`Gato` trocados | AC10 |
| M17 | `<option>` do Lab Free com `value={freeSpeciesLabel(s)}` (grava `Cão` no `localStorage`) (novo) | AC10 j e l |
| M18 | `<option key={s}>{freeSpeciesLabel(s)}</option>` (sem `value`: grava "Cão") | AC10 j e l |
| M19 | valor inicial `species: 'Cão'` ou lista de valores com `Cão`/`Gato` no lugar de `Canino`/`Felino` | AC10 j |
| M20 | `SPECIES_GRADIENTS` reindexado por `Cão`/`Gato` (pacientes salvos perdem a cor) | AC11 b e c |
| M21 | `freeSpeciesLabel` esquecido no PDF, no cartão da lista, no cabeçalho ou na linha "Espécie" do painel ("Canino" sobrevive num ponto) (novo) | AC10 i |
| M22 | busca da lista sem o rótulo (digitar `cão` não acha) ou sem o valor salvo | AC10 k |
| M23 | `Object.hasOwn` trocado por `in` em `freeSpeciesLabel` (`constructor` devolve função) | AC10 |
| M24 | rótulo do Lab Free aplicado em `reviewed-result.ts:195` ou importado em `storage.ts` | AC10 h e `git diff` (AC7) |
| M25 | módulo do `/lab` importado no Lab Free | `AC10` da REL-FIX-050 |
| M26 | emoji de volta no painel do Lab Free, em qualquer forma (inclusive `'\u{1F408}\u200D\u2B1B'` por escape) (novo) | AC5, AC11 a |
| M27 | quadro do painel fica só com o gradiente, sem glifo | AC11 a |
| M28 | `PawPrint` sem `aria-hidden="true"` (equivalente em execução no `lucide-react` 1.16.0; ver AC11) (novo) | AC11 b |
| M29 | `aria-hidden` tirado do `<div>` do avatar da lista (novo) | AC11 b e c |
| M30 | gradiente por espécie trocado por cor fixa no avatar da lista (ou `SPECIES_GRADIENTS` removido) (novo) | AC11 b e c |
| M31 | patinha só para algumas espécies (emoji para o gato, por escape ou par de surrogates, ou outro ícone) (novo) | AC11 c (mesmo conteúdo), AC5 |
| M32 | `PawPrint` com `aria-label` (ou `role="img"`) com a espécie: o `lucide-react` deixa de pôr `aria-hidden` | AC11 b e c |
| M33 | `SPECIES_EMOJI` mantido sem uso num dos arquivos do Lab Free | AC5 (identificadores e varredura) |
| M34 | `IMPORT_ROTULO`, `PONTOS` ou qualquer trecho dos testes reescritos afrouxado | revisão do `@qa` da tabela (AC8) |
| M35 | **guardrail afrouxado**: tirar uma faixa da classe do AC5 (com o autoteste ajustado junto) ou um rótulo de `ROTULOS`, junto de um mutante de código que só ela pegava | **não morre no `npm test`** (limite, como o M42 da validação anterior). Defesa: AC6 e, AC8 (as versões de `adfaf79` falham exatamente nos 7 sobre o código novo), tabela linha a linha e comparação asserção a asserção do `@qa` |
| M36 | rótulo do Lab Free gravado no dado: `freeSpeciesLabel` aplicado antes de salvar no formulário | AC10 h (lista fechada: o formulário só importa para a `<option>`) e j (`freeSpeciesLabel(` uma vez no arquivo) |

## Tarefas (TDD)

- [x] **T1 (vermelho do módulo).** Atualizar `web/tests/unit/especie-paciente.test.ts` (`:12-13`) e acrescentar os testes do AC2 (exports exatos por `import * as`, rótulos sem emoji). Rodar: vermelho pelo motivo certo. Registrar a contagem.
- [x] **T2 (módulo).** Em `web/src/lib/lab/especie-paciente.ts`: `Cão`/`Gato` em `canino` e `felino`; nada mais (sem mapa de emoji). Verde do T1.
- [x] **T3 (vermelho dos guardrails).** Em `web/tests/unit/guardrails/especie-paciente.test.ts`: linhas 5 a 9 da tabela e os testes novos do AC3, AC4 e AC5 e a higiene do AC9 (mantendo o cabeçalho "não executa código" e sem importar `src/`). Rodar sobre o código de antes: vermelho pelo motivo certo.
- [x] **T4 (telas do `/lab`).** `tutores/[id]/page.tsx` (`:30-34` e `:190-192` saem) e `pacientes/[petId]/page.tsx` (`:67-71` e `:217-219` saem). Nenhuma outra linha; lista, laudos, `ManualExamForm.tsx` e `PacienteForm.tsx` **sem edição**.
- [x] **T4b (planilha pública).** Teste novo `web/tests/unit/lab-free-rotulo-especie.test.ts` (AC10 e AC11, com os dois renders; vermelho primeiro); `lib/lab-free/species-label.ts`; os 3 componentes do Lab Free e `pdf-export.ts` (só os pontos das tabelas: rótulo, `SPECIES_EMOJI` e quadro do painel saindo, `PawPrint` no avatar da lista); conferir que `localStorage`, `storage.ts`, `types.ts` e `SPECIES_GRADIENTS` não mudam. Verde.
- [x] **T5 (mutantes).** M1 a M36, um por vez, em cópia (`git archive`); anotar `falhas/testes`. M28 é equivalente em execução e morre pelo trecho; M35 é de teste e se declara como limite. Rodar também as versões de `adfaf79` dos 2 arquivos de teste editados sobre o código novo, com a suíte inteira: falham exatamente os 7.
- [x] **T6 (gate).** Raiz: `npm run lint`, `npm run typecheck`, `npm test` (piso OK), `npm run check:migrations`; varredura de invisíveis (AC9); `git diff -U0 adfaf79 --stat` só nos arquivos da File List; **conferir que o resto de `components/ferramentas/**`, `lib/lab-free/storage.ts`, `api/**` e `supabase/**` têm 0 bytes de diferença**.
- [x] **T7 (registro).** Dev Agent Record e File List; `@qa` faz o gate. **Sem push pelo `@dev`.**

## Riscos

1. **Afrouxar guardrail ao reescrever (AC6).** Mitigação: tabela "Testes existentes que mudam" com justificativa linha a linha, AC8 (as versões de antes falham exatamente nos 7) e M34/M35; o `@qa` compara asserção a asserção, como na REL-FIX-050.
2. **Armadilha do `AC8`.** Pôr "Cão" e "Gato" na lista "só no módulo" nasceria vermelho (7 e 10 arquivos legítimos); AC6 a evita e fixa os dois por teste do módulo.
3. **Exceção do Lab Free do `AC8` mal ajustada.** Ao tirar os `SPECIES_EMOJI`, "Réptil" sai de `FreeDashboard.tsx` e `FreePatientList.tsx`; afrouxar o teste (apagar a checagem da exceção) em vez de estreitá-la seria perda de força. AC6 b manda estreitar (medido no protótipo).
4. **Layout sem o avatar.** Nas fichas do `/lab` e no painel do Lab Free o nome passa a começar onde estava o quadro; os contêineres `flex` ficam com um filho a menos (sem quebra de estrutura). Não conferido em navegador; é a primeira coisa da conferência do dono.
5. **Patinha sem cor de destaque no tema escuro.** O ícone é branco sobre o gradiente da espécie (o mesmo de hoje); o `default` (`from-brand-500 to-teal-600`) também contrasta com branco. Não medido em navegador.
6. **Emoji voltar por outro caminho.** O AC5 varre as pastas do `/lab` e do Lab Free com decodificação e autoteste; emoji fora dessas pastas (por exemplo, um componente compartilhado novo) não é pego: limite declarado.
7. **Lab Free: rótulo diferente do dado.** O texto mostrado é "Cão"/"Gato" e o salvo continua `Canino`/`Felino`; quem inspecionar o `localStorage` verá o antigo (sem efeito para o usuário). Um dev que "corrigir" o valor salvo quebraria a cor da lista e pacientes antigos: AC10 e M17 a M20 travam. O `ProductDemo` fica com "Canino" (D5; risco de comunicação, não de dado).
8. **Estimativa.** 0,75 d (palpite); o trabalho de teste (7 reescritos, 2 mais estritos, 17 novos, 36 mutantes) pesa mais que o de código.

## Fora de escopo

- O **dado salvo** do Lab Free (`Canino`/`Felino` no `localStorage`), migração de dados salvos, `marketing/ProductDemo.tsx`, `reference-library.json`.
- Exportação CSV/XLSX (B-105), resultado do laudo gravado (`results-local`, `exames-manuais`), `reference-values.ts`, PDF e laudos já emitidos.
- Valor gravado (`canino`, `felino`), enum da API, função SQL, migrations, formato do `POST`/`PATCH` de `/api/pets`.
- Emoji que não é de espécie (lista em "Fora desta story").
- Ícone de traço novo no `/lab` no lugar dos avatares (D11: nada no lugar); cor por espécie no `/lab`.
- Novas espécies, tema, cor do selo de status, B-106 (pendências low do gate da REL-FIX-050).

## Não conferido

- **Navegador e aparelhos.** Nenhuma página foi renderizada em navegador nesta revalidação (as telas do `/lab` são componentes de servidor com consulta ao Supabase; o Lab Free foi renderizado só por `renderToStaticMarkup`). Conferência do dono depois do deploy aceito (B-62): fichas do tutor e do paciente sem avatar, painel do Lab Free sem o quadro, lista do Lab Free com cor e patinha, tema claro e escuro.
- **Leitor de tela** (NVDA ou VoiceOver): a espécie é lida uma vez ("Cão" ou "Gato"); a patinha não é lida.
- **Produção.** Nenhum dado visto (invariante 6). A pergunta aberta da B-47 sobre valores de `pets.especie` fora dos nove segue como está.
- **CI do PR**, "E2E Public" e "E2E Smoke" e a condição do Vercel (B-62): só depois do push, pelo `@devops`. `next build` e CodeRabbit não rodados.

## Conferência em navegador (o que o dono precisa fazer)

1. Depois do merge e do deploy aceito (B-62), abrir `/lab/pacientes` com um paciente cão, um gato e outro de outra espécie: conferir "Cão" e "Gato" na lista, sem desenho.
2. Abrir a ficha de um cão e de um gato e a ficha do tutor: sem desenho ao lado do nome, o nome alinhado no começo do cartão e do cabeçalho; `/lab/pacientes/<id>/laudos`: subtítulo com "Cão" ou "Gato"; aviso do lançamento manual com "(Cão)" ou "(Gato)".
3. No cadastro de paciente, conferir que a lista mostra "Cão" e "Gato".
4. Na planilha pública (`/ferramentas`, Lab Free), abrir um paciente já salvo como cão e um como gato: "Cão"/"Gato" na lista, no painel e no PDF; o quadro colorido da lista com a patinha branca, igual para todos; o painel do paciente sem o quadro azul-marinho; o paciente antigo continua abrindo.
5. Nada a rodar no banco; nenhuma migration.

## Invariantes respeitados

1. Migrations append-only: nenhuma migration nova nem editada; `check:migrations` sem mudança.
2. Tenancy: nenhuma consulta nova nem mudança de `select`/`clinic_id`; só texto e desenho de exibição.
3. Service role: não tocado; módulos puros, seguros no cliente.
4. Cron: não tocado.
5. Calculadoras: não tocadas.
6. Produção: nada rodado; nenhuma credencial usada.
7. Sem PII: espécie não é dado pessoal; testes com valores sintéticos; nenhum log novo.

Constitution: Artigo III (story antes do código), IV (nada inventado: "Cão", "Gato", a retirada do emoji e "cor + patinha" são do dono; o tamanho do ícone repete o do emoji e a cor repete a patinha do mesmo arquivo), V (gate) e VI (imports absolutos `@/lib/...`).

## File List (prevista)

- `web/src/lib/lab/especie-paciente.ts` (rótulos de `canino` e `felino`; comentário, se tocado, sem "Canino"/"Felino")
- `web/src/app/lab/tutores/[id]/page.tsx` (`:30-34` e `:190-192` saem)
- `web/src/app/lab/pacientes/[petId]/page.tsx` (`:67-71` e `:217-219` saem)
- `web/src/lib/lab-free/species-label.ts` (novo)
- `web/src/lib/lab-free/pdf-export.ts` (`:40`, import)
- `web/src/components/ferramentas/lab-free/FreePatientList.tsx` (import, `:30-33` sai, `:82`, `:214` sai, `:229`, `:234`)
- `web/src/components/ferramentas/lab-free/FreeDashboard.tsx` (import, `:84-87` e `:116-121` saem, `:125`, `:263`)
- `web/src/components/ferramentas/lab-free/FreePatientForm.tsx` (import, `:174`)
- `web/tests/unit/lab-free-rotulo-especie.test.ts` (novo)
- `web/tests/unit/especie-paciente.test.ts`
- `web/tests/unit/guardrails/especie-paciente.test.ts`
- `docs/stories/REL-FIX-054.especie-cao-e-gato-com-emoji-no-lab.md` (esta story; o nome do arquivo fica)

**Sem edição (herdam o texto pelo módulo):** `web/src/app/lab/pacientes/page.tsx`, `web/src/app/lab/pacientes/[petId]/laudos/page.tsx`, `web/src/components/lab/ManualExamForm.tsx`, `web/src/app/lab/pacientes/novo/PacienteForm.tsx`, `web/tests/unit/guardrails/status-paciente.test.ts`, `web/tests/unit/paciente-form-idade-exibicao.test.ts`.
Fora da File List e **sem diff**: `web/src/components/marketing/ProductDemo.tsx` (D5), `web/src/app/api/**`, `web/src/lib/lab/export-*`, `reference-values.ts`, `local-extraction/**`, `web/src/lib/lab-free/storage.ts` e `types.ts`, o resto de `web/src/components/ferramentas/**`, `supabase/**`, `.github/**`, `web/tests/coverage-floor.json`, `web/tests/e2e/**`, `.aiox-core/**`, `docs/plano-conclusao-2026-12.md` (a linha B-110 é do `@po`/orquestrador).

## Divergências com a REL-FIX-050

1. A D1 da REL-FIX-050 dizia: "Se mudar, o `completo` do formulário continua 'Canino (Cão)'". Esta story muda o `completo` **também** (D1 abaixo): as palavras do dono foram "Muda para cão e gato".
2. A REL-FIX-050 listou os mapas de emoji locais como "ficam como estão" (Fora de escopo) e travou os dois avatares por teste (`AC9`). Esta story os **tira** (decisão final do dono, D11) e troca o `AC9` desses dois pontos por testes de ausência (AC4).
3. A linha B-47 do plano ainda cita a pergunta ao dono "Cão"/"Gato" como aberta; esta story a **responde**. Anotar no fechamento da B-47 é do `@po`/orquestrador (bloco da D10).

## Decisões abertas para o `@po` (propostas do `@sm`, forma com emoji; histórico)

As propostas D1 a D10 do `@sm` foram decididas abaixo; D2, D6, D7 e D8 tratavam do emoji e foram **substituídas** por D11 e D12. O texto original está no histórico do git (`7f4c8b0`).

## Validação anterior do `@po` (forma com emoji; substituída)

Em 2026-12-08 o `@po` validou a forma com emoji (GO 9/10, `7f4c8b0`, evidências em `/tmp/claude-0/s/933048846366/scratchpad/po-b110/`). Dela continuam valendo, por serem independentes do emoji: a decisão D1 (cadastro), D3, D4, D5, D9 (revista) e D10 (texto revisto); o render do cadastro do Lab Free com dado salvo antigo; a medição do PDF (o Helvetica do jsPDF grava "Cão" como o byte 0xE3 do WinAnsi, legível, e emoji como bytes sem sentido); a exceção medida do U+FE0F em `pdf-export.ts:120`; o par de guardrail afrouxado medido como limite. A conferência do gato preto no Chromium do container deixou de importar: o dono, depois de ver o desenho, mandou tirar.

## Revalidação do `@po` (2026-12-08, Pax; decisão final do dono)

**Decisão: GO, 9/10. Status: Ready (mantido).** Régua: as quatro falas do dono (cabeçalho). D11 e D12 decidem o que a decisão final mudou; D1 a D10 valem onde não conflitam.

**Checklist de 10 pontos**

| # | Ponto | Resultado | Observação |
|---|---|---|---|
| 1 | Título claro | OK depois de ajuste | O título falava em "com emoji"; passa a dizer "sem emoji de espécie" e cita a planilha pública. O nome do arquivo fica (instrução do orquestrador). |
| 2 | Descrição completa | OK | Linguagem simples refeita (onde o desenho sai, o que fica no lugar, por quê); arquivo:linha reconferidos em `adfaf79`. |
| 3 | ACs testáveis | OK depois de ajuste | ACs 2, 4, 5, 6, 8 e 11 reescritos de "presença de emoji" para "ausência de emoji de espécie" e "patinha decorativa"; o antigo AC12 (emoji condicional) caiu, a escada terminou. Achado no protótipo: tirar os `SPECIES_EMOJI` derruba a exceção "Réptil" do `AC8` da REL-FIX-050 em dois arquivos (AC6 b manda estreitar, não apagar); e o `lucide-react` 1.16.0 já põe `aria-hidden` no ícone, o que torna o M28 equivalente em execução (nota no AC11). |
| 4 | Escopo dentro e fora | OK | Lab Free entra em texto e na retirada do emoji; emoji que não é de espécie fica fora, com lista medida. |
| 5 | Dependências | OK | B-47 no `main`; rebase sobre `adfaf79` (B-50 no Lab Free) sem mudar nenhuma linha citada. |
| 6 | Estimativa | OK depois de ajuste | 1 d da forma com emoji vira 0,75 d (menos código, menos testes que mudam: 7 em vez de 14). |
| 7 | Valor | OK | Fala como o dono fala; sem desenho que cada aparelho mostra de um jeito. |
| 8 | Riscos | OK depois de ajuste | Riscos de fonte e contraste do gato preto saíram; entraram exceção do `AC8`, layout sem avatar, alcance do guardrail. |
| 9 | Critério de pronto | OK | Gate local, 36 mutantes, versões de antes falhando exatamente nos 7, conferência do dono. |
| 10 | Alinhamento | Parcial | Sem conflito com a REL-FIX-050 além das divergências declaradas; o `ProductDemo` segue dizendo "Canino" até o dono responder (D5): o produto se contradiz na página de demonstração, de propósito e por pouco tempo. |

**Reprodução por execução (cópias `git archive` fora da árvore; evidências em `/tmp/claude-0/s/933048846366/scratchpad/po2-b110/`, não versionadas; Node 22.23.5; dados sintéticos)**

1. **Base `adfaf79` com esta story (`7f4c8b0`):** `npm test` 2169/2169, "Piso de cobertura: OK." (`base-full.out`).
2. **Protótipo do código pela forma D** (`scripts/proto_src.py`, `proto-final.diff`): `tsc --noEmit` 0, `eslint src/ scripts/ tests/` 0. Com os testes de hoje: **2169 testes, falham exatamente os 7** das linhas 1 a 7 da tabela "Testes existentes que mudam", nenhum outro (`proto-oldtests-full.out`).
3. **Testes reescritos e novos** (`scripts/proto_tests.py`; não é o código do `@dev`, é a prova de que a tabela se cumpre): `tsc` 0, `eslint` 0, `npm test` **2186/2186**, "Piso de cobertura: OK.", `especie-paciente.ts` e `species-label.ts` 100/100/100 (`proto-final-full.out`). Os testes novos e reescritos sobre o código de antes: vermelhos pelo motivo certo: 12 testes nos arquivos que carregam (os 4 do módulo, AC5 de `pet.especie` mais estrito, AC8 da varredura com a exceção estreita, AC3, os dois do AC4, a varredura e os identificadores do AC5, e a higiene do AC9, esta por `species-label.ts` ainda não existir), mais o arquivo do Lab Free, que não carrega sem `species-label.ts` (`newtests-on-base.out`).
4. **Render do Lab Free** (harness do projeto, `renderToStaticMarkup`): lista com pacientes salvos como `Canino`, `Felino` e `Ovino` mostra "Cão · SRD · ...", "Gato · SRD · ..." e "Ovino · SRD · ...", três avatares com o gradiente de cada espécie e o mesmo `<svg class="lucide lucide-paw-print h-6 w-6 text-white" ... aria-hidden="true">`; cadastro com `<option value="Canino" selected="">Cão</option>` e `<option value="Felino">Gato</option>`.
5. **Mutantes novos** (`scripts/muts.py`, `muts.out`): para cada um, a suíte unitária **inteira** com os testes de hoje sobre o protótipo mutado e os arquivos do tema com os testes propostos; um por vez, restaurado e conferido (`git status --porcelain` vazio). Base: o protótipo sem mutante falha só os 7 de sempre com os testes de hoje (2169). **14 mutantes; 13 vivem com os testes de hoje (falham só os mesmos 7 da suíte inteira) e morrem com os propostos**: N01 emoji do cão de volta no cartão da ficha do tutor, por escape (M7; 2 falhas); N02 avatar só com a cor, sem glifo, na ficha do paciente (M9; 1); N03 `PawPrint` sem `aria-hidden` (M28; 1, pelo trecho exato); N04 gradiente por espécie trocado por cor fixa (M30; 2, trecho e render); N05 `<option>` do Lab Free grava o rótulo no `localStorage` (M17; 2, trecho e render); N06 "Canino" sobrevive na linha "Espécie" do painel do Lab Free (M21; 1); N08 gato preto de volta no painel do Lab Free, por escape com U+200D (M26; 2); N09 gato ganha emoji em vez da patinha (M31; 3); N10 emoji do cão por par de surrogates no avatar da lista (M31; 3); N11 emoji do gato por entidade HTML na ficha do tutor (M7; 2); N12 mapa de emoji de volta no módulo (M6; 3); N13 `aria-hidden` tirado do quadro do avatar da lista (M29; 2); N14 "Canino" por escape no título da ficha do tutor (M12; 1). O 14o, N07 ("Canino" por escape no subtítulo de laudos), já morre com os testes de hoje (trecho `PONTOS` do `AC5` da REL-FIX-050) e também com os propostos (AC3): não conta como novo, e por isso o N14 o repete fora de trecho travado.
6. **Guardrail sem falso positivo:** os emoji que não são de espécie no escopo (U+1F44B em `app/lab/page.tsx:83`, U+1F9EA/U+1F534/U+26AA/U+1F48A/U+1F7E1/U+1F4CB em `LabEvolutionTable.tsx` e `LaudoUploader.tsx`, U+1F4A1 em `FreeLabApp.tsx:265`, U+26A0 U+FE0F em `pdf-export.ts:120`) ficam fora da classe do AC5 (varredura medida; o autoteste fixa três deles).

## Decisões do `@po` (prevalecem; D11 e D12 prevalecem sobre D1 a D10)

- **D1. Cadastro: "Cão" e "Gato" (alternativa A).** `completo` igual ao `curto` para os dois. Motivo: a fala do dono é "Muda para cão e gato"; manter "Canino (Cão)" no cadastro deixaria "Canino" no `/lab`. Substitui a nota "o `completo` do formulário continua 'Canino (Cão)'" da D1 da `REL-FIX-050` (ver D10). Os outros sete rótulos não mudam.
- **D2. Onde o emoji aparece.** *Substituída pela D11* (nenhum emoji de espécie).
- **D3. Aviso do lançamento manual: sem emoji.** `ManualExamForm.tsx` sem edição.
- **D4. `<select>` do cadastro: sem emoji.**
- **D5. Fora do `/lab`: alternativa A.** O PDF do Lab Free mostra "Cão"/"Gato" e **nunca** emoji. `marketing/ProductDemo.tsx:200` **fica fora**: as falas do dono citam o `/lab` e a planilha pública, não a página de demonstração; incluí-la seria inventar escopo (Artigo IV). A pergunta "a demonstração da página pública também passa a 'Cão'?" vai ao dono junto da conferência (texto da B-110); se ele disser sim, é uma string, em item pequeno.
- **D6. Mapa de emoji.** *Substituída pela D11 e pela D12.*
- **D7. Forma do emoji (escada A a D).** *Encerrada:* o dono escolheu a forma **D** (só a palavra) na decisão final; ver D11.
- **D8. Emoji de valor desconhecido.** *Caiu com a D11* (não há emoji).
- **D9. Estimativa 0,75 d (revista); numeração `REL-FIX-054` e `B-110` confirmadas** (B-110 ainda não está no plano de `adfaf79`).
- **D10. Fechamento da D1 da `REL-FIX-050`.** O `@po` não edita gates nem o plano; bloco revisto para o orquestrador colar no fim de `docs/qa/gates/REL-FIX-050-rotulo-unico-de-especie-no-lab.yml` (depois de `closure_proposals`; ainda não colado em `adfaf79`), já agora, porque a resposta não depende do merge da B-110:

```yaml
closure_d1_rel_fix_054:
  data: '2026-12-08'
  aplicado_por: 'orquestrador, com o texto da D10 do @po na REL-FIX-054 (revalidação GO 9/10, decisão final do dono)'
  item: >-
    D1 da REL-FIX-050, pergunta ao dono ("Canino"/"Felino" ou "Cão"/"Gato"), citada em status_reason,
    texto_em_portugues_simples.pergunta_ao_dono, next_steps e closure_proposals.closure_lab_fix_009.residual.
  how: >-
    Respondida pelo dono (médico veterinário) em 2026-12-08, com decisão final no mesmo dia: "Cão" e "Gato",
    sem emoji de espécie ("REMOVE O EMOJIS ... DEIXA APENAS O NOME MESMO POR FAVOR"), também na planilha pública.
    Vira o item B-110, story REL-FIX-054: curto e completo de canino e felino passam a "Cão" e "Gato" (o completo
    também muda, D1 do @po na REL-FIX-054, o que substitui a nota "o completo do formulário continua
    'Canino (Cão)'" da D1 desta story); os dois mapas locais de emoji do /lab e os avatares que os mostravam saem
    (os testes AC9 desses dois pontos viram testes de ausência); 7 testes de guardrail desta story mudam de
    esperado sem perder força e 2 ficam mais estritos (tabela da REL-FIX-054).
  status: 'D1 respondida e fechada aqui; implementação acompanhada na B-110.'
  residual: >-
    COND-RF50-02 (conferência em navegador e leitor de tela) segue pendente e passa a ser feita junto da
    conferência da B-110. A linha B-47 do plano ainda cita a pergunta como aberta: anotar "respondida em
    2026-12-08, ver B-110" ao atualizá-la.
```

- **D11. Forma D: nenhum emoji de espécie no `/lab` nem no Lab Free.** Falas do dono, na ordem: "Sim muda também na planilha pública por favor e ajuste o emoji se necessário ou se não ficar bom / Remove o emoji e deixa só a palavra mesmo"; depois "usa o gato simples (emoji do gato, U+1F408) OU ENTÃO REMOVE O EMOJIS ACHEI QUE FICOU LEGAL NÃO DEIXA APENAS O NOME MESMO POR FAVOR". Leitura: das duas saídas que ele ofereceu, a segunda é a pedida ("NÃO DEIXA APENAS O NOME MESMO POR FAVOR"), e a primeira fala já autorizava remover. Saem: os mapas `ESPECIE_EMOJI` e os elementos que os mostram em `web/src/app/lab/tutores/[id]/page.tsx` (o `<span className="text-2xl" aria-hidden="true">`) e `web/src/app/lab/pacientes/[petId]/page.tsx` (o `<div>` do avatar); em `web/src/components/ferramentas/lab-free/FreeDashboard.tsx`, o quadro do emoji e o `SPECIES_EMOJI`. **No lugar do avatar da ficha do paciente: nada** (nem a cor sem glifo). Motivo: o fundo do quadro é `bg-brand-50` **fixo**, igual para todas as espécies (medido em `:217`), então sem o desenho ele não informa nada e pareceria imagem que não carregou; a fala do dono é "deixa apenas o nome"; e fica coerente com a ficha do tutor e o painel do Lab Free, onde o elemento também sai inteiro. Nenhum texto novo. O módulo não ganha mapa de emoji. Guardrail novo (AC5) por teste de fonte. O resto da story vale: "Canino"→"Cão" e "Felino"→"Gato" (curto e completo) no `/lab`; no Lab Free só no texto exibido, por `freeSpeciesLabel`; valor gravado, enum, `localStorage`, exportação e resultado do laudo não mudam; nenhum emoji em `<option>`, aviso do lançamento manual nem PDF.
- **D12. Avatar da lista do Lab Free: "Manter cor + patinha"** (resposta do dono). Em `FreePatientList.tsx` o quadro com o gradiente por espécie fica (o `<div>` byte a byte, `SPECIES_GRADIENTS` e `const grad` byte a byte); o emoji dá lugar ao ícone `PawPrint` do `lucide-react` (já importado no arquivo), `<PawPrint className="h-6 w-6 text-white" aria-hidden="true" />`, igual para todas as espécies; `SPECIES_EMOJI` e `const emoji` saem. Tamanho e cor: os do emoji de hoje (`text-2xl`, 24 px) e os da patinha do estado vazio do mesmo arquivo (`text-white`); nada inventado.

### Texto proposto para o plano (do `@po`; substitui o da validação anterior)

Linha nova, só a B-110 (6 colunas, 7 barras, nenhuma barra dentro de célula; conferido por script). Não editada no plano pelo `@po`. Linha B-111 não é necessária.

```
| B-110 | Espécie como "Cão" e "Gato", sem emoji de espécie, no `/lab` e na planilha pública (story `REL-FIX-054`, revalidada GO 9/10 pelo `@po`, Ready; decisão final do dono em 2026-12-08, resposta à pergunta da D1 da `REL-FIX-050`/B-47: "Muda para cão e gato", "Sim muda também na planilha pública por favor" e, depois de ver o desenho, "REMOVE O EMOJIS ... DEIXA APENAS O NOME MESMO POR FAVOR"; na lista da planilha pública, "Manter cor + patinha"). No mapa único `web/src/lib/lab/especie-paciente.ts` (`:16-17`), "Canino" vira "Cão" e "Felino" vira "Gato" nas telas de leitura e no cadastro (D1 do `@po`; os outros sete rótulos não mudam; o módulo não ganha emoji). Saem os mapas locais `ESPECIE_EMOJI` e os avatares que os mostravam na ficha do tutor (`tutores/[id]/page.tsx:30-34,190-192`) e no cabeçalho da ficha do paciente (`pacientes/[petId]/page.tsx:67-71,217-219`), sem nada no lugar (D11); lista, laudos, aviso do lançamento manual e cadastro do `/lab` sem edição. Planilha pública (Lab Free): novo `web/src/lib/lab-free/species-label.ts`, rótulo só de exibição na lista, no painel, no cadastro (`<option value="Canino">Cão</option>`), na busca e no PDF (`FreePatientList.tsx:82,234`, `FreeDashboard.tsx:125,263`, `FreePatientForm.tsx:173-175`, `lib/lab-free/pdf-export.ts:40`), sem migrar dado (o valor salvo no navegador continua `Canino`/`Felino`); o quadro do emoji do painel e o `SPECIES_EMOJI` saem (`FreeDashboard.tsx:84-87,116-121`); na lista o quadro com a cor por espécie fica e o emoji vira o ícone `PawPrint` decorativo, igual para todas as espécies (`FreePatientList.tsx:30-33,214,229`; D12). Guardrail novo: teste de fonte reprova emoji de animal (U+1F400 a U+1F43F, U+1F98E, U+1F9AE, inclusive U+1F415, U+1F408, U+1F436, U+1F431 e a sequência com U+200D, em qualquer escrita) em `web/src/app/lab/**`, `web/src/components/lab/**`, `web/src/components/ferramentas/lab-free/**` e `web/src/lib/lab-free/**`. Reescreve 7 testes de guardrail da `REL-FIX-050` e deixa 2 mais estritos, sem perder força (medido pelo `@po` em cópia sobre `adfaf79`: base 2169/2169; protótipo com os testes de hoje, falham exatamente os 7; com os reescritos e os novos, 2186/2186, piso OK; 13 mutantes novos vivos com os testes de hoje e mortos com os propostos). Não mudam: o valor gravado (`canino`, `felino`), o enum das rotas e do SQL, a exportação (B-105), o resultado do laudo e a referência clínica; `marketing/ProductDemo.tsx:200` ("Canino") fica fora (D5; perguntar ao dono se a demonstração acompanha). Conferência do dono depois do deploy aceito (B-62), tema claro e escuro: fichas sem avatar, painel do Lab Free sem o quadro, lista do Lab Free com cor e patinha; fecha também a COND-RF50-02 (origem: `REL-FIX-050`, D1) | `@dev` `@qa`; dono na conferência | B-47 | 0,75 d | Teste do módulo com os nove rótulos escritos à mão por escape e exports exatos (sem mapa de emoji); guardrails da `REL-FIX-050` reescritos sem perder força (as versões de antes falham exatamente nos 7 sobre o código novo; sem "Canino"/"Felino" no `/lab`; fichas sem avatar por trecho exato); guardrail de emoji de espécie com autoteste do detector; Lab Free com "Cão"/"Gato" na tela e a patinha igual em todos os avatares por teste de render, `Canino`/`Felino` ainda salvos; M1 a M36 mortos (M28 equivalente em execução, morto pelo trecho exato), exceto M35, declarado como limite; `lint`, `typecheck` e `test` verdes com "Piso de cobertura: OK." |
```

## Autoverificação do `@sm` (story-draft-checklist, forma com emoji; histórico)

| Bloco | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | OK | Pedido do dono em linguagem simples, origem (B-47, D1), valor e dependência. |
| 2. Orientação técnica | OK | Arquivo:linha, forma do módulo, o que não muda. |
| 3. Referências | OK | REL-FIX-050 resumida (não só citada). |
| 4. Autossuficiência | OK | Termos explicados, casos de borda. |
| 5. Testes | OK | ACs, mutantes, tabela dos testes que mudam, protótipo medido. |
| 6. CodeRabbit | N/A | A story de referência (REL-FIX-050) não traz a seção; CLI indisponível neste ambiente. |

## Dev Agent Record (Dex, `@dev`, 2026-12-08)

**Agente:** Dex (`@dev`), modo YOLO, TDD. Worktree `/tmp/claude-0/s/933048846366/scratchpad/wt-b110`, branch `local/b110`, sobre o `main` `adfaf79` com a story em `e4d48d6`; Node 22.23.5. Evidências (não versionadas) em `/tmp/claude-0/s/933048846366/scratchpad/dev2-b110/`: `base-full.out`, `red-tema.out`, `green-tema.out`, `muts.out`, `ac8-oldtests-newcode.tap`, `gate-*.out`, `scripts/muts.py`, `scripts/scan.py`. Os artefatos da forma com emoji (`dev-b110/`) não foram usados; o protótipo do `@po` (`po2-b110/`) serviu de referência e cada trecho foi conferido contra os ACs.

**Régua (falas do dono, como estão na D11 e na D12):** "Sim muda também na planilha pública por favor e ajuste o emoji se necessário ou se não ficar bom / Remove o emoji e deixa só a palavra mesmo"; depois "usa o gato simples (emoji do gato, U+1F408) OU ENTÃO REMOVE O EMOJIS ACHEI QUE FICOU LEGAL NÃO DEIXA APENAS O NOME MESMO POR FAVOR"; e, sobre o avatar da lista da planilha pública, "Manter cor + patinha".

### Commits

| Hash | Mensagem |
|---|---|
| `9ba6d02` | `test(especie)`: vermelho (7 testes reescritos, 2 mais estritos, 17 novos) |
| `8855efb` | `fix(especie)`: módulo, duas fichas do `/lab`, `species-label.ts` e os quatro pontos do Lab Free |
| (este) | `docs(story)`: este registro |

### Base, vermelho e verde (por execução)

- **Base `adfaf79` (com a story):** `npm test` **2169/2169**, "Piso de cobertura: OK." (`base-full.out`). Confere com o `@po`.
- **Vermelho (testes novos e reescritos sobre o código de `adfaf79`, arquivos do tema):** 121 testes, **13 falhas**: os 4 do módulo (mapa, `ESPECIES_PACIENTE`, `especieLabel` canino e felino), `AC5` de `pet.especie` mais estrito, `AC8` da varredura com a exceção estreita, AC3, os dois do AC4, a varredura e os identificadores do AC5, a higiene do AC9 (por `species-label.ts` ainda não existir) e o arquivo `lab-free-rotulo-especie.test.ts`, que não carrega (`ERR_MODULE_NOT_FOUND` de `species-label.ts`). Os dois testes do AC2 passam na base (o módulo de antes já não tinha emoji nem export a mais), como previsto (`red-tema.out`). `status-paciente.test.ts` e `paciente-form-idade-exibicao.test.ts` verdes sem edição.
- **Verde (arquivos do tema):** 130/130 (`green-tema.out`).
- **AC8 (versões de `adfaf79` dos dois arquivos de teste editados, sobre o código novo, suíte inteira, em cópia):** 2179 testes, **falham exatamente 7**: `AC1: o mapa tem os nove valores...`, `AC1: ESPECIES_PACIENTE tem 9 itens...`, `AC1: especieLabel('canino')...`, `AC1: especieLabel('felino')...`, `AC8: o módulo tem os rótulos; a exceção nomeada do Lab Free ainda existe`, `AC9: na ficha do tutor o emoji é decorativo...` e `AC9: no cabeçalho da ficha do paciente o <div> do emoji tem aria-hidden`; nenhum outro (`ac8-oldtests-newcode.tap`).

### Testes (contagem)

- `tests/unit/especie-paciente.test.ts`: `ESPERADO` de `canino` e `felino` reescrito à mão (`'C\u00e3o'`, `'Gato'`); +2 (AC2: exports exatos por `import * as`; rótulos e `label` sem `\p{Extended_Pictographic}`, U+200D nem U+FE0F, com autoteste do detector).
- `tests/unit/guardrails/especie-paciente.test.ts`: linhas 5 a 9 da tabela (`ROTULOS` sem os dois, `ROTULOS_DO_MODULO`, `EXCECAO_LAB_FREE` só com `FreePatientForm.tsx` e `EXCECAO_LAB_FREE.includes(rel)` no lugar de `LAB_FREE`, `PET_ESPECIE_PERMITIDO` sem o índice do emoji, os dois `AC9` do avatar substituídos pelos dois do AC4); +5 (AC3 com autoteste da decodificação, autoteste do detector do AC5, varredura do AC5 com alcance conferido, identificadores de mapa de emoji, higiene do AC9). Cabeçalho "não executa código" mantido; nenhum import de `src/`.
- `tests/unit/lab-free-rotulo-especie.test.ts` (novo): 10 testes (AC10 rótulo e entradas que voltam iguais, módulo sem import e com `Object.hasOwn`, h, i, j, k, l por render; AC11 a, b, c por render).
- Total: 2169 + 2 + 5 + 10 = **2186**; nenhum `skip`, `only` nem `todo`; nenhuma asserção removida sem substituta igual ou mais forte.

### Mutantes (um por vez, em cópia `git archive` fora da árvore, suíte unitária inteira; `falhas/testes`)

Cópia: `git archive HEAD` mais o código da implementação, `git init` próprio, `web/node_modules` por link; depois de cada mutante, `git checkout -- web` e `git status --porcelain` vazio (conferido pelo script). Base da cópia sem mutante: 0/2186. Saída completa em `muts.out`.

| Id | Mutante | Resultado | Quem matou |
|---|---|---|---|
| M1 | `canino.curto` `'Canino'` | morto 3/2186 | AC1 (mapa, `especieLabel`), AC3 |
| M2 | `felino.curto` `'Felino'` | morto 3/2186 | AC1, AC3 |
| M3 | `canino.completo` `'Canino (Cão)'`; `felino.completo` `'Gato (Felino)'` | mortos 3/2186 cada | AC1 (mapa, `ESPECIES_PACIENTE`), AC3 |
| M4 | rótulos de `canino` e `felino` trocados | morto 4/2186 | AC1 |
| M5 | `curto: '\u{1F415} Cão'`; emoji no `label` do `<select>` | mortos 4/2186 e 3/2186 | AC1, AC2, AC5 |
| M6 | `ESPECIE_PACIENTE_EMOJI` no módulo; `especieEmoji` sem uso e sem emoji | mortos 3/2186 e 2/2186 | AC2 (exports exatos), AC5 (identificadores e varredura) |
| M7 | emoji no cartão da ficha do tutor: literal, `'\u{1F415}'`, `&#x1F431;` | mortos 2/2186 cada | AC4, AC5 |
| M8 | avatar com emoji de volta no cabeçalho da ficha do paciente | morto 2/2186 | AC4, AC5 |
| M9 | avatar só com a cor (`h-14 w-14 ... bg-brand-50`, sem glifo) | morto 1/2186 | AC4 |
| M10 | `ESPECIE_EMOJI` vazio de volta na ficha do tutor, sem uso | morto 2/2186 | AC4, AC5 (identificadores) |
| M11 | emoji por escape na lista, nos laudos, no aviso do lançamento manual e na `<option>` do cadastro do `/lab` | mortos 3, 2, 2 e 2/2186 | AC5 e os trechos `PONTOS`/`AC4`/`AC6` da REL-FIX-050 |
| M12 | "Canino" literal e por escape no título da ficha do tutor; "Felino" por entidade (`F&#101;lino`) na ficha do paciente | mortos 1, 1 e 2/2186 | AC3 (e AC4 no terceiro) |
| M13 | `capitalize` de volta na ficha do tutor | morto 3/2186 | `AC7` da REL-FIX-050, AC4, guardrail de status |
| M14 | `'use client'` no módulo; `import 'server-only'` no módulo | mortos 1/2186 e 2/2168 | `AC1` da REL-FIX-050 (o segundo também derruba o carregamento do teste do módulo) |
| M15 | `ProductDemo` ou JSON de referências alterado | não é mutante do `npm test`: morre pelo `git diff` do gate (AC7), medido 0 bytes nos dois | gate |
| M16 | `freeSpeciesLabel` devolve `Canino`; `Cão`/`Gato` trocados | mortos 3/2186 e 2/2186 | AC10, AC10 l, AC11 c |
| M17 | `<option value={freeSpeciesLabel(s)}>` | morto 2/2186 | AC10 j e l |
| M18 | `<option key={s}>` sem `value` | morto 2/2186 | AC10 j e l |
| M19 | `species: 'Cão'`; lista de valores com `Cão`/`Gato` | mortos 2/2186 cada | AC10 j e l |
| M20 | `SPECIES_GRADIENTS` reindexado por `Cão`/`Gato` | morto 2/2186 | AC11 b e c |
| M21 | rótulo esquecido no PDF, no cartão da lista, no cabeçalho e na linha "Espécie" do painel | mortos 1, 2, 1 e 1/2186 | AC10 i (e AC11 c no cartão) |
| M22 | busca sem o rótulo; busca sem o valor salvo | mortos 1/2186 cada | AC10 k |
| M23 | `in` no lugar de `Object.hasOwn` | morto 2/2186 | AC10 (`constructor` volta função; fonte) |
| M24 | `freeSpeciesLabel` importado em `storage.ts`; aplicado em `reviewed-result.ts:195` | mortos 34/2146 e 1/2186 | AC10 h (no primeiro, o import sem `.ts` também derruba o carregamento de `storage.ts` em `frontend-safety` e afins; o AC10 h sozinho já mata) |
| M25 | módulo do `/lab` importado na lista do Lab Free | morto 2/2186 | `AC5/AC10` e `AC10` da REL-FIX-050 |
| M26 | gato preto por escape (`'\u{1F408}\u200D\u2B1B'`) e emoji literal no painel do Lab Free | mortos 2/2186 cada | AC5, AC11 a |
| M27 | quadro do painel só com o gradiente | morto 1/2186 | AC11 a |
| M28 | `PawPrint` sem `aria-hidden` | morto 1/2186 | AC11 b (trecho exato); equivalente em execução no `lucide-react` 1.16.0, como a story declara |
| M29 | `aria-hidden` tirado do `<div>` do avatar da lista | morto 2/2186 | AC11 b e c |
| M30 | cor fixa no avatar; `SPECIES_GRADIENTS` fora do cálculo de `grad` | mortos 2/2186 cada | AC11 b e c |
| M31 | gato com emoji por escape; cão com emoji por surrogates; gato com outro ícone (`Plus`) | mortos 3, 3 e 2/2186 | AC11 b e c (mesmo conteúdo), AC5 nos dois de emoji |
| M32 | `PawPrint` com `aria-label={p.species}`; com `role="img"` | mortos 3/2186 e 2/2186 | AC11 b e c (e AC10 i no primeiro) |
| M33 | `SPECIES_EMOJI` literal sem uso na lista; `SPECIES_EMOJI` vazio no painel | mortos 2/2186 e 1/2186 | AC5 (identificadores e varredura) |
| M34 | trecho dos testes reescritos afrouxado | mutante de teste: não roda no `npm test`; defesa pelo AC8 (acima: as versões de `adfaf79` falham exatamente nos 7) e pela revisão do `@qa` | revisão |
| M35 | guardrail afrouxado junto de um mutante de código | **limite declarado** pela story (não morre no `npm test`); defesa: AC6 e, AC8, revisão asserção a asserção do `@qa` | limite |
| M36 | `freeSpeciesLabel` aplicado no `onChange` antes de salvar | morto 1/2186 | AC10 j (`freeSpeciesLabel(` uma vez no cadastro) |

Todos os mutantes de código (M1 a M33 e M36, 57 variantes) morreram; M15 morre no gate; M34 e M35 ficam como a story declara.

### Gate local (raiz do worktree, depois do `fix`)

- `npm run lint`: 0. `npm run typecheck`: 0. `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)".
- `npm test`: **2186/2186**, "Piso de cobertura: OK."; `src/lib/**` 93/98 arquivos, linhas 95,05%, branches 94,40%, funções 94,87%; `src/app/api/**` 21/21, 93,95 / 91,94 / 95,12; `especie-paciente.ts` e `species-label.ts` 100/100/100. `coverage-floor.json` sem mudança.
- `git diff adfaf79 -- web/src`: só os 8 arquivos da File List. 0 bytes em `.github`, `supabase`, `ProductDemo.tsx`, `app/api`, `clinical-references`, `local-extraction`, `lib/lab-free/storage.ts` e `types.ts`, `coverage-floor.json`, `tests/e2e`, `.aiox-core`, lista e laudos do `/lab`, `pacientes/novo`, `components/lab`; em `components/ferramentas` só os 3 arquivos do Lab Free previstos. `git diff --check` limpo.
- Varredura (`scripts/scan.py`): linhas novas de todos os arquivos tocados (inclusive esta story) e os arquivos inteiros `especie-paciente.ts`, `species-label.ts`, `FreePatientList.tsx`, `FreeDashboard.tsx` e `FreePatientForm.tsx`: nenhum caractere astral, U+200B a U+200F, U+2060, U+2B1B, U+FE00 a U+FE0F, U+FEFF, controle C0/C1 nem espaço especial. Emoji e acento nos testes só por escape.

### Decisões e desvios

- [AUTO-DECISION] Nome dos testes novos → prefixo `REL-FIX-054 ACn` com o número do AC desta story (reason: o guardrail já usa `ACn` da REL-FIX-050; o prefixo evita ambiguidade na revisão do `@qa`).
- [AUTO-DECISION] Autotestes um pouco mais largos que o mínimo do AC5 (também U+1F98E e U+1F9AE) e autoteste da decodificação no AC3 (`C&#97;nino`, `F\u0065lino`) (reason: provar que o detector cobre a classe inteira declarada; nada afrouxa).
- [AUTO-DECISION] Import de `freeSpeciesLabel` logo depois do import de `types` em cada arquivo do Lab Free (no `pdf-export.ts`, relativo `./species-label`, como os vizinhos) (reason: estilo dos arquivos; o protótipo o punha no topo).
- O comentário de cabeçalho de `species-label.ts` cita "Canino"/"Felino" como valor salvo; o arquivo está em `lib/lab-free/`, fora da varredura do AC3, como a story prevê.
- Nenhuma necessidade de gravar "Cão"/"Gato" nem de migrar dado salvo apareceu.
- Não conferido (como a story): navegador, leitor de tela, CI do PR, `next build`, CodeRabbit (CLI indisponível neste ambiente).

### File List (real)

- `web/src/lib/lab/especie-paciente.ts`
- `web/src/app/lab/tutores/[id]/page.tsx`
- `web/src/app/lab/pacientes/[petId]/page.tsx`
- `web/src/lib/lab-free/species-label.ts` (novo)
- `web/src/lib/lab-free/pdf-export.ts`
- `web/src/components/ferramentas/lab-free/FreePatientList.tsx`
- `web/src/components/ferramentas/lab-free/FreeDashboard.tsx`
- `web/src/components/ferramentas/lab-free/FreePatientForm.tsx`
- `web/tests/unit/lab-free-rotulo-especie.test.ts` (novo)
- `web/tests/unit/especie-paciente.test.ts`
- `web/tests/unit/guardrails/especie-paciente.test.ts`
- `docs/stories/REL-FIX-054.especie-cao-e-gato-com-emoji-no-lab.md`

Igual à File List prevista; nada fora dela.

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-054-especie-cao-e-gato-com-emoji-no-lab.yml`. Revisado `51b2718..b7424a5` (branch rebaseada sobre o `main` `1d95821`) em cópias `git archive` fora da árvore (rascunho `qa-b110/`, não versionado); o worktree não recebeu mutação.

- **Escopo:** `git diff 51b2718..HEAD` só nos 12 arquivos da File List; 0 byte em `.github`, `supabase`, `.aiox-core`, `coverage-floor.json`, `tests/e2e`, `ProductDemo.tsx`, `app/api`, `lib/lab-free/storage.ts` e `types.ts`, lista e laudos do `/lab`, `pacientes/novo` e `components/lab`. Nenhum `skip`, `only` nem `todo`; os três títulos removidos são os previstos (AC5 mais estrito, os dois AC9 do avatar trocados pelos do AC4). 0 caractere invisível ou emoji literal nas 473 linhas novas.
- **AC8 refeito:** as versões de `adfaf79` dos dois testes editados, sobre o código novo, suíte inteira: 2181 testes, falham exatamente os 7 previstos.
- **Dados:** nada grava "Cão"/"Gato"; `freeSpeciesLabel` só em exibição; `<option value={s}>`; paciente salvo como `Canino`/`Felino` aparece como "Cão"/"Gato" com a cor de antes; valor desconhecido volta igual.
- **Mutantes da story:** 57 variantes de M1 a M33 e M36, todas mortas; M15 pelo diff (0 byte); M34 pela prova do AC8 e pela comparação asserção a asserção; M35 vive (limite declarado, medido como Q10).
- **Mutantes próprios:** 20, 10 mortos e 10 vivos com a suíte 2188/2188, `lint` 0 e `typecheck` 0 (Q08a e Q04 também pelo runner, piso OK): emoji por `String.fromCodePoint` (ficha do tutor, painel do Lab Free, PDF, lista do `/lab`), emoji importado de `src/lib/` ou por `content` de CSS, "Canino"/"Felino" por concatenação em `title`/`aria-label`, rótulo gravado por alias da função (Q08a) e guardrail estreitado (Q10). Nenhum está no código entregue: TEST-RF54-01 e TEST-RF54-02 (low), INFO-RF54-01; sem linha nova.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2188/2188 (2186 desta story + 2 da REL-FIX-055 vindos do `main`), "Piso de cobertura: OK.", `src/lib/**` 95,05 / 94,40 / 94,87, `src/app/api/**` 93,95 / 91,94 / 95,12, os dois módulos 100/100/100; `check:migrations` PASS.
- **Navegador (Lab Free, dados fictícios, Chromium):** cadastro com `value` Canino/Felino e texto Cão/Gato; lista com "Cão"/"Gato", quadro laranja e roxo com a mesma patinha, tema claro e escuro; painel sem o quadro de emoji; aba Paciente "Espécie Cão"; `localStorage` só com `Canino`/`Felino`; sem erro no console. `/lab` (login) fica com o dono.
- **Desvios do `@dev`:** aceitos (prefixo `REL-FIX-054 ACn`; autotestes mais largos; ordem dos imports; comentário de `species-label.ts` fora da varredura do AC3). Hashes e total do Dev Agent Record são de antes do rebase (DOC-RF54-01, low).
- **Condições:** COND-RF54-01 (CI do PR verde na cabeça mesclada) e COND-RF54-02 (conferência do dono no navegador, roteiro no gate; fecha também a COND-RF50-02). Texto da B-110 e bloco de fechamento da D1 para o gate da `REL-FIX-050` em `closure_proposals`.

Gate: PASS → docs/qa/gates/REL-FIX-054-especie-cao-e-gato-com-emoji-no-lab.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir da decisão do dono (B-110): levantamento dos pontos de rótulo e de emoji em `0e81668`, protótipo em cópia, desenho com mapa de emoji único no módulo, 10 ACs, 26 mutantes, 10 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2 | Segunda decisão do dono: Lab Free entra só no texto mostrado, sem migrar dado salvo; emoji condicional com escada A a D; AC11 e AC12, M27 a M34, T4b | River (`@sm`) |
| 2026-12-08 | 0.3 | Validação do `@po` da forma com emoji: GO 9/10, Draft → Ready; 43 mutantes próprios; D1 a D10 | Pax (`@po`) |
| 2026-12-08 | 0.4 | **Emenda do `@po` para a decisão final do dono** (forma D: só a palavra; lista do Lab Free com cor e patinha): título, linguagem simples, desenho, tabelas do Lab Free, ACs 1 a 11 (sai o AC12), tabela dos testes que mudam (7 + 2 mais estritos, em vez de 14), 36 mutantes, tarefas, riscos, File List (sem as telas de lista e laudos, sem `status-paciente` e `paciente-form-idade-exibicao`), estimativa 0,75 d, D11 e D12, D2/D6/D7/D8 substituídas, D10 e texto da B-110 revistos. Revalidação por execução em cópia sobre `adfaf79`: base 2169/2169; protótipo com os testes de hoje, falham exatamente 7; com os propostos, 2186/2186, piso OK, `tsc` e `eslint` 0; mutantes novos conferidos. GO 9/10, Ready | Pax (`@po`) |
| 2026-12-08 | 0.5 | Implementada pelo `@dev` (TDD): vermelho `9ba6d02`, código `8855efb`; 2186/2186, piso OK; AC8 medido (as versões de `adfaf79` falham exatamente nos 7); 57 variantes dos mutantes M1 a M33 e M36 mortas, M15 no gate, M34 e M35 declarados; Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #120 mesclado (`aa03d5a`); CI do PR: run `48061562785` (`pull_request`, cabeça `f2e690a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2197 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 213 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48062956438` (`push`, `aa03d5a`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2197 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8378610155`, 2026-12-08 12:46 UTC) e em Preview. Plano atualizado (B-110 Concluída; linha nova B-110 criada neste PR); anotação de fechamento no gate da REL-FIX-050. Status: Done | orquestrador (@devops) |
