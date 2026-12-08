# REL-FIX-054 — `/lab`: espécie como "Cão" e "Gato", com emoji que identifica a espécie

**Status:** Ready (validada pelo `@po` em 2026-12-08, GO 9/10; escrita pelo `@sm`). A seção "Decisões do `@po`" prevalece sobre as propostas do `@sm`.
**Tipo:** mudança de texto visível por decisão do dono + guardrail (SDC) · **Data:** 2026-12-08
**Origem:** item **B-110**, nascido da **decisão do dono** (médico veterinário) em 2026-12-08, resposta à pergunta D1 da `REL-FIX-050` (B-47: "Canino"/"Felino" ou "Cão"/"Gato"). Palavras do dono: "Muda para cão e gato e coloca um emoji para identificar a espécie" (cão: U+1F415; gato preto: U+1F408 U+200D U+2B1B). **Segunda decisão do dono, mesmo dia (orquestrador):** (1) a planilha pública (Lab Free) também passa a dizer "Cão" e "Gato" no que é texto mostrado; (2) o emoji é condicional: "ajuste o emoji se necessário ou se não ficar bom remove o emoji e deixa só a palavra mesmo" (ver "Critério de 'fica bom' do emoji").
**Executor:** `@dev` (módulo, telas e testes) e `@qa` (mutações e gate) · **Estimativa:** **1 d** (D9 do `@po`; palpite, não medido: 2 rótulos e 1 mapa de emoji num módulo que já existe, 4 telas do `/lab`, um rótulo só de exibição e 5 pontos na planilha pública, mais os 2 emoji e 1 `aria-hidden` do Lab Free (D6), 14 testes que mudam de esperado, testes novos (um deles de render) e 42 mutantes; o protótipo do `@po` fez o código e os testes em cópia, então o risco está nos mutantes e no gate, não no desenho).
**Dependência:** `B-47` (`REL-FIX-050`): o módulo `especie-paciente.ts` e os guardrails dela já estão no `main` (`0e81668`, árvore deste levantamento; Node 22.23.5).
**Numeração:** `REL-FIX-054` e `B-110` indicados pelo orquestrador.
**Sem banco, sem migration, sem rota, sem E2E.** Muda `web/src` (um módulo existente, quatro telas do `/lab`, um arquivo novo e 4 arquivos da planilha pública) e `web/tests/unit`. `ProductDemo` fica fora (D5 do `@po`). **O valor gravado em `pets.especie` (`canino`, `felino`), o enum das rotas e do SQL, a exportação (B-105), o resultado do laudo e o valor salvo no `localStorage` da planilha pública (`Canino`, `Felino`) não mudam.**
**Muda texto visível e acrescenta emoji:** ver "Texto exato proposto" e "Conferência em navegador".

## Problema

### Em linguagem simples (para o dono)

O `/lab` mostra a espécie do paciente como "Canino" e "Felino". O dono, que é o médico veterinário, quer o que ele e os tutores dizem no dia a dia: **"Cão" e "Gato"**, e um **desenho pequeno** ao lado do texto para a espécie saltar aos olhos: um cachorro para o cão e um **gato preto** para o gato. Hoje já há desenhos, mas só em dois lugares (a ficha do tutor e o cabeçalho da ficha do paciente), e são um rosto de cachorro e um rosto de gato; na lista de pacientes e na tela de laudos não há desenho nenhum.

A **planilha pública** (Lab Free, em `/ferramentas`) também passa a dizer "Cão" e "Gato" onde mostra a espécie: na lista de pacientes, no cartão do paciente, na lista de escolha do cadastro e no PDF que ela gera. Os pacientes que alguém já salvou no próprio navegador continuam funcionando, sem nenhuma conversão (por dentro continua "Canino" e "Felino"; só o texto na tela muda).

O desenho é **condicional**, nas palavras do dono: se o gato preto não ficar bom (por exemplo, aparecer um gato e um quadrado preto solto em aparelho antigo, ou sumir no tema escuro), ajusta-se o desenho ou tira-se o desenho e fica só a palavra.

O que **não** muda para quem usa: o que fica gravado no banco (continua `canino` e `felino`), os arquivos exportados, os laudos já emitidos e a escolha da referência clínica. É só o que aparece na tela.

Dois cuidados de quem usa leitor de tela: o desenho nunca é lido (o texto "Cão" ou "Gato" já diz a espécie), e o desenho **não** entra na lista de espécies do cadastro (lá o leitor de tela leria o nome do emoji junto do texto).

### No código (conferido em `0e81668`)

- Módulo único de rótulos (REL-FIX-050): `web/src/lib/lab/especie-paciente.ts:15-25` (`ESPECIE_PACIENTE_ROTULOS`); hoje `canino: { curto: 'Canino', completo: 'Canino (Cão)' }` (`:16`) e `felino: { curto: 'Felino', completo: 'Felino (Gato)' }` (`:17`). `ESPECIES_PACIENTE` (`:28-30`, o `<select>` do cadastro) usa o `completo`; `especieLabel` (`:38-44`) devolve o `curto`.
- Telas de leitura que desenham o rótulo (todas já por `especieLabel`): lista `web/src/app/lab/pacientes/page.tsx:187` (coluna "Espécie", `hidden sm:table-cell`); ficha do tutor `web/src/app/lab/tutores/[id]/page.tsx:201`; ficha do paciente `web/src/app/lab/pacientes/[petId]/page.tsx:228` (resumo) e `:390` ("Dados clínicos"); tela de laudos `web/src/app/lab/pacientes/[petId]/laudos/page.tsx:138` (subtítulo); aviso do lançamento manual `web/src/components/lab/ManualExamForm.tsx:230` (`especieLabel(petSpecies)`, recebe `pet.especie` de `pacientes/[petId]/page.tsx:379` e de `laudos/page.tsx`); `<select>` do cadastro `web/src/app/lab/pacientes/novo/PacienteForm.tsx:188-190`.
- Dois mapas de emoji locais e idênticos, ambos `Record<string, string>` indexados por `pet.especie` com reserva `?? '\u{1F43E}'`: `tutores/[id]/page.tsx:30-34` (usado em `:191`, dentro de `<span className="text-2xl" aria-hidden="true">`) e `pacientes/[petId]/page.tsx:67-71` (usado em `:218`, dentro do `<div ... aria-hidden="true">` do avatar). Valores de hoje (medidos): canino U+1F436, felino U+1F431, equino U+1F434, bovino U+1F42E, suíno U+1F437, ave U+1F426, roedor U+1F42D, réptil U+1F98E, outro U+1F43E; nenhum tem U+FE0F nem U+200D. Como o índice é um objeto comum, um valor como `constructor` devolveria uma função em vez do emoji (o mapa novo usa `Object.hasOwn`, como o `especieLabel`).
- Fora do `/lab` (ver "Planilha pública"): o Lab Free (`FreePatientList.tsx:234`, `FreeDashboard.tsx:125` e `:263`, `FreePatientForm.tsx:173-175`, `lib/lab-free/pdf-export.ts:40`) mostra o texto salvo `p.species`; `marketing/ProductDemo.tsx:200` diz "Canino".
- Guardrails da REL-FIX-050 que **travam o texto antigo e o mapa de emoji local** e vão ter de mudar: ver "Testes existentes que mudam".

## Reprodução por execução (2026-12-08, `0e81668`, Node 22.23.5)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b110/` (`proto.diff`, `proto-test.out`, `proto-label-only.out`, `proto-full.out`, `base-full.out`). Toda sonda em cópia `git archive HEAD` (`copy/`), com `web/node_modules` por link; o worktree não recebeu nenhuma mudança além desta story. Dados sintéticos.

1. **Base.** `node scripts/run-unit-tests.mjs` em `0e81668`: **2141/2141**, "Piso de cobertura: OK.".
2. **Protótipo descartável** (`proto.diff`: módulo com `Cão`/`Gato` e `ESPECIE_PACIENTE_EMOJI` + `especieEmoji`, os dois mapas locais trocados por `especieEmoji(pet.especie)`, emoji `aria-hidden` acrescentado na lista e no subtítulo de laudos): `tsc --noEmit` saída 0, `eslint` do módulo e de `src/app/lab` saída 0. Suíte inteira: **2141 testes, 14 falham, exatamente estes** (todos de guardrail da REL-FIX-050; nenhum de produção, de rota ou E2E):
   - `tests/unit/especie-paciente.test.ts` (4): `AC1: o mapa tem os nove valores...`, `AC1: ESPECIES_PACIENTE tem 9 itens...`, `AC1: especieLabel('canino')...`, `AC1: especieLabel('felino')...`.
   - `tests/unit/guardrails/especie-paciente.test.ts` (7): `AC5` lista (trecho do `<td>`), `AC5` laudos (trecho do `<p>`), `AC5: contagem de especieLabel( por arquivo e import...`, `AC5: no /lab, pet.especie só aparece...`, `AC8: o módulo tem os rótulos...`, `AC9` ficha do tutor, `AC9` cabeçalho do paciente.
   - `tests/unit/guardrails/status-paciente.test.ts` (1): `AC5: o selo da lista não tem capitalize; a coluna Espécie ...`.
   - `tests/unit/paciente-form-idade-exibicao.test.ts` (2): `guardrail: a linha do cartão da ficha do tutor...` e `guardrail: a linha do cabeçalho do paciente...` (os dois só pelo `import { especieLabel }` exato).
3. **Só a troca de texto** (módulo com `Cão`/`Gato`, telas intactas): 5 dos 14 falham (os 4 do módulo e o `AC8: o módulo tem os rótulos`); os outros 9 vêm do emoji e da mudança de import. Nenhum outro teste muda de resultado: `ui-e-textos`, `leitura-local-erros`, `guardrails-sem-import`, `lab-laudo-ilegivel-aviso` e `production-safety` ficam verdes (rodados no protótipo).
4. **O emoji é uma sequência válida (por execução, Node 22.23.5):** `'\u{1F415}'`, `'\u{1F408}\u200D\u2B1B'` e os sete de hoje passam em `/^\p{RGI_Emoji}$/v` e em `\p{Emoji_Presentation}`. O gato preto tem 3 pontos de código e 4 unidades UTF-16 (`length === 4`). **Limite declarado:** isso é a tabela Unicode do Node, não uma fonte; como o desenho aparece em cada aparelho só se vê no navegador (ver Riscos e "Não conferido").
5. **Planilha pública (protótipo `proto2.diff`, em cima do anterior):** arquivo novo `lib/lab-free/species-label.ts` (`freeSpeciesLabel`, só `Canino`→`Cão` e `Felino`→`Gato`, `Object.hasOwn`, o resto devolve igual) usado nos 5 pontos que mostram o texto salvo, `<option key={s} value={s}>` (hoje `<option key={s}>{s}</option>`, o valor da opção era o próprio texto) e a busca da lista também por rótulo (`FreePatientList.tsx:82`, para quem digitar "cão"): `tsc` 0, `eslint` 0, suíte **2141 testes, os mesmos 14 falham e nenhum a mais** (nenhum teste de hoje lê o texto do Lab Free). **Sem migração:** o valor salvo (`localStorage`, validado só como texto limitado em `lib/lab-free/storage.ts:158`) fica `Canino`/`Felino`; os mapas de emoji e de cor do Lab Free são indexados por esse valor e seguem intactos.
6. **Onde "Cão" e "Gato" já existem como texto fora do módulo (medido, `grep` em `web/src`):** "Cão" em 7 arquivos e "Gato" em 10 (calculadoras de `/ferramentas`, `lib/clinical/eletrolitos-apresentacao.ts`, `lib/peso-controller.ts` etc.). Consequência de desenho: o guardrail `AC8` da REL-FIX-050 ("rótulo só existe como texto no módulo") **não pode** ganhar "Cão"/"Gato" na lista, nasceria vermelho; ver AC7.
7. **E2E e testes de rota não dependem do texto:** `tests/e2e/lab-crud.spec.ts:62` escolhe a espécie por **valor** (`selectOption('canino')`); `iter003-tutores-pets-routes.test.ts:106,394` mandam `"Canino"` como corpo da API (a rota faz `toLowerCase`, `api/pets/route.ts:69`, e valida contra o enum); nenhum E2E lê "Canino"/"Felino" do `/lab`. `tools-functional.spec.ts:278` e `frontend-safety.test.ts` (14 linhas) usam `species: 'Canino'` do **Lab Free** como **dado salvo**: continuam válidos e sem edição, porque o valor salvo não muda.

## Valor

O `/lab` passa a falar como o dono fala ("Cão", "Gato") e a espécie se reconhece de relance na lista, nas fichas e na tela de laudos. A lista de emoji e a de rótulos ficam num módulo só (dois mapas locais saem), e os guardrails garantem que o emoji nunca é lido por leitor de tela, nunca entra no cadastro, na exportação nem no laudo gravado.

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1 a D10)

**Módulo `web/src/lib/lab/especie-paciente.ts` (o da REL-FIX-050, sem import e sem diretiva):**

```ts
// rótulos: só canino e felino mudam
canino: { curto: 'Cão', completo: 'Cão' },
felino: { curto: 'Gato', completo: 'Gato' },

// mapa novo, separado (a forma { curto, completo } do mapa de rótulos e o guardrail AC3 ficam como estão)
export const ESPECIE_PACIENTE_EMOJI: Readonly<Record<EspeciePaciente, string>> = {
  canino: '\u{1F415}',
  felino: '\u{1F408}\u200D\u2B1B',
  equino: '\u{1F434}', bovino: '\u{1F42E}', suino: '\u{1F437}', ave: '\u{1F426}',
  roedor: '\u{1F42D}', reptil: '\u{1F98E}', outro: '\u{1F43E}',
}
export function especieEmoji(valor: string | null | undefined): string  // Object.hasOwn; ausente, vazio ou desconhecido: '\u{1F43E}'
```

- Os nove emoji **por escape** (os dois novos, como o dono e o repositório exigem; os sete que ficam também, para o arquivo ter uma regra só e o teste escrever o esperado à mão por escape). Os sete mantêm exatamente os pontos de código de hoje (lista no "Texto exato"). O U+200D do gato aparece **só** como a sequência de seis caracteres `\u200D` no fonte; nunca como caractere.
- Mapa **separado** do de rótulos (em vez de um terceiro campo): o guardrail `AC3` da REL-FIX-050 lê o mapa de rótulos linha a linha no formato `{ curto: '...', completo: '...' }` (`tests/unit/guardrails/especie-paciente.test.ts:87-95`) e o teste do módulo exige exatamente as chaves `completo` e `curto` (`tests/unit/especie-paciente.test.ts:31`); o mapa separado preserva os dois sem afrouxar. A ordem e as chaves do mapa novo são travadas contra o enum (AC2).
- `especieEmoji` devolve `U+1F43E` (o mesmo que a reserva `?? '\u{1F43E}'` das telas faz hoje) para ausente, vazio, só espaços ou valor fora dos nove (inclusive o valor antigo `Canino` ou `cão`, como hoje: sem normalização, sem inventar); consulta por `Object.hasOwn` (`constructor`, `__proto__`, `toString` não podem achar membro herdado).
- `ESPECIES_PACIENTE` continua derivada do mapa de rótulos: o `<select>` mostra "Cão" e "Gato" (D1 do `@po` decide o texto do cadastro).

**Onde o emoji aparece (D2 a D4; recomendação do `@sm`).** Sempre dentro de elemento com `aria-hidden="true"` e sem `role="img"` nem `aria-label` (a espécie já está dita pelo texto ao lado).

| Tela | Hoje | Proposta |
|---|---|---|
| Lista de pacientes, coluna "Espécie" (`pacientes/page.tsx:187`) | só o texto | `<span aria-hidden="true" className="mr-1.5">{especieEmoji(pet.especie)}</span>` antes de `{especieLabel(pet.especie)}`, dentro do mesmo `<td>` (mesma classe) |
| Ficha do tutor, cartão do pet (`tutores/[id]/page.tsx:190-192`) | `<span className="text-2xl" aria-hidden="true">` com o mapa local | o mesmo `<span>`, com `{especieEmoji(pet.especie)}`; o mapa local `ESPECIE_EMOJI` (`:30-34`) sai; sem emoji extra na linha de resumo (`:200-201`), porque o avatar ao lado já é o emoji |
| Ficha do paciente, avatar do cabeçalho (`pacientes/[petId]/page.tsx:217-219`) | `<div ... aria-hidden="true">` com o mapa local | o mesmo `<div>`, com `{especieEmoji(pet.especie)}`; o mapa local (`:67-71`) sai; sem emoji extra no resumo (`:228`) nem em "Dados clínicos" (`:390`) (D2 alternativa B) |
| Tela de laudos, subtítulo (`pacientes/[petId]/laudos/page.tsx:138`) | só o texto | `<span aria-hidden="true" className="mr-1">{especieEmoji(pet.especie)}</span>` antes de `{especieLabel(pet.especie)}`, no mesmo `<p>` |
| Aviso do lançamento manual (`ManualExamForm.tsx:230`) | "...planilha evolutiva (Canino), sem upload..." | **sem emoji** (D3): é frase corrida; fica "(Cão)" ou "(Gato)" |
| `<select>` do cadastro (`PacienteForm.tsx:188-190`) | `<option>` com o texto | **sem emoji** (D4): num `<option>` o emoji é lido pelo leitor de tela (o nome do desenho, que muda conforme a voz) junto do texto e não dá para marcar parte da opção como decorativa; o texto basta |

## Texto exato proposto (muda o que o usuário lê)

| Valor | Rótulo curto (telas de leitura) antes → depois | `completo` (cadastro) antes → depois | Emoji antes → depois |
|---|---|---|---|
| `canino` | Canino → **Cão** | Canino (Cão) → **Cão** | U+1F436 → **U+1F415** |
| `felino` | Felino → **Gato** | Felino (Gato) → **Gato** | U+1F431 → **U+1F408 U+200D U+2B1B** |
| `equino` | Equino | Equino (Cavalo) | U+1F434 (igual) |
| `bovino` | Bovino | Bovino (Boi/Vaca) | U+1F42E (igual) |
| `suino` | Suíno | Suíno (Porco) | U+1F437 (igual) |
| `ave` | Ave | Ave | U+1F426 (igual) |
| `roedor` | Roedor | Roedor | U+1F42D (igual) |
| `reptil` | Réptil | Réptil | U+1F98E (igual) |
| `outro` | Outro | Outro | U+1F43E (igual) |

Mudam, portanto: "Canino" vira "Cão" e "Felino" vira "Gato" na lista, nas duas fichas, na tela de laudos e no aviso do lançamento manual ("...planilha evolutiva (Gato), sem upload de arquivo e sem consumo de cota de IA."); o cadastro mostra "Cão" e "Gato" (D1); a lista e o subtítulo de laudos ganham o desenho; os desenhos do cão e do gato das duas fichas mudam. **Nenhuma outra frase da tela muda.** O `value` das `<option>` continua `canino`/`felino`.

## Planilha pública (Lab Free) e outros textos fora do `/lab`

**Entra nesta story (segunda decisão do dono): o texto mostrado.** Levantamento por `grep` em `web/src`, separando **rótulo** (o que a pessoa lê) de **dado salvo** (o que fica no `localStorage`):

| Ponto | O que é | Tratamento |
|---|---|---|
| `lab-free/FreePatientForm.tsx:58` | valor inicial `species: 'Canino'` do formulário | **dado salvo**: fica `'Canino'` |
| `lab-free/FreePatientForm.tsx:173-175` | lista `['Canino', 'Felino', 'Equino', ...]` com `<option key={s}>{s}</option>` (sem `value`: o valor era o texto) | **rótulo e dado juntos hoje**: a lista de valores fica; a opção passa a `<option key={s} value={s}>{freeSpeciesLabel(s)}</option>` (mostra "Cão"/"Gato", grava `Canino`/`Felino`) |
| `lab-free/FreePatientList.tsx:234` | `{p.species}` no cartão do paciente | rótulo: `{freeSpeciesLabel(p.species)}` |
| `lab-free/FreePatientList.tsx:82` | busca por `p.species.toLowerCase().includes(q)` | a busca continua pelo valor salvo **e** passa a achar pelo rótulo (quem digita "cão" acha o paciente) |
| `lab-free/FreeDashboard.tsx:125` e `:263` | `{patient.species}` no cabeçalho e linha "Espécie" do cartão | rótulo: `freeSpeciesLabel(patient.species)` |
| `lib/lab-free/pdf-export.ts:40` | linha do PDF gerado na hora (`${patient.species}`) | rótulo: o PDF mostra "Cão"/"Gato"; **nada é gravado** a partir dele (D5) |
| `lab-free/FreePatientList.tsx:31-37`, `FreeDashboard.tsx:85` | mapas de emoji (U+1F436, U+1F431) e de cor, **indexados pelo valor salvo** `Canino`/`Felino` | **dado**: as chaves ficam; os valores de emoji do cão e do gato passam aos do `/lab`, por escape, e o `<span>` do emoji no painel (`FreeDashboard.tsx:120`, hoje sem `aria-hidden`) ganha `aria-hidden="true"` (D6 do `@po`) |
| `lib/lab/local-extraction/reviewed-result.ts:195` (`especie: patient.species`) | grava o valor salvo no resultado do laudo e `resolveReferenceSpecies` o lê | **dado**: não muda (e `resolveReferenceSpecies('Cão')` já devolve `canino`, `production-safety.test.ts:588`) |

**Por que não precisa migrar dado:** o rótulo novo é só de exibição (`freeSpeciesLabel`, arquivo novo `web/src/lib/lab-free/species-label.ts`, **separado** do módulo do `/lab`: a lista do Lab Free tem Ovino e Caprino e a REL-FIX-050 mandou não unificar as duas). Pacientes salvos como `Canino`/`Felino` aparecem como "Cão"/"Gato" sem tocar no `localStorage`; nenhum valor novo é gravado diferente do de hoje. **Se, na implementação, aparecer qualquer necessidade de gravar `Cão` ou `Gato` no `localStorage` (ou de aceitar os dois valores), parar e trazer ao `@po` como decisão** (regra da decisão do dono).

**Fora desta story, com recomendação:**

| Ponto | Recomendação |
|---|---|
| `web/src/components/marketing/ProductDemo.tsx:200` (`{ label: 'Espécie', value: 'Canino' }`, demonstração da página pública) | **trocar para "Cão" na mesma leva é barato (uma string) e evita o produto se contradizer, mas não é parte explícita da decisão do dono**: recomendo incluir só se o `@po` confirmar com ele (D5 B); por padrão fica fora |
| `web/src/lib/lab/clinical-references/reference-library.json` ("Canino"/"Felino" em referências) | conteúdo clínico homologado; **não mexer** |
| testes com `species: 'Canino'` (`frontend-safety.test.ts`, `lab-free-cache-entre-abas.test.ts:297`, `tests/e2e/tools-functional.spec.ts:278`) | **dado salvo**, ficam como estão |

Calculadoras de `/ferramentas` já dizem "Cão" e "Gato" (`DietaRenalCalculator.tsx:283-284`, `FluidoterapiaCalculator.tsx:346-347`, `ControlePesoTool.tsx:398-399`, IRIS etc.): sem mudança.

## Critério de "fica bom" do emoji (regra do dono: ajustar ou remover)

O emoji é desejável, não obrigatório. Ele **fica bom** quando, nos aparelhos e navegadores que a clínica usa, em tema claro e escuro, **todas** forem verdadeiras:

1. **Um desenho só por espécie:** o gato preto aparece como um gato (não "gato mais quadrado preto" nem caixa vazia) e o cão como um cão.
2. **Visível:** o desenho se distingue do fundo no tema escuro (cartão do tutor, lista).
3. **Não polui:** não aumenta a altura da linha da lista nem desalinha o texto, e o texto "Cão"/"Gato" segue legível.
4. **Reconhecível** como a espécie, para o dono (ele é quem julga).

Se algum falhar, a escada de ajuste, em ordem (D7): **(A)** gato preto como está (U+1F408 U+200D U+2B1B); **(B)** gato simples, só U+1F408 (um ponto de código, sem ZWJ; um valor e um esperado mudam); **(C)** sem emoji nos pontos novos (lista e laudos) e as fichas como estavam antes (avatares com os emoji de antes); **(D)** sem nenhum emoji de espécie, só a palavra. A estrutura do desenho (um mapa único no módulo, aplicado por `especieEmoji`) faz de B uma troca de uma linha e C ou D a remoção de um `<span>` por ponto, com os testes mudando junto. **Recomendação do `@sm`:** implementar **A** e conferir com o dono no navegador depois do merge e do deploy aceito (B-62; a referência "A-09" do rascunho estava errada: A-09 é a ativação do CI); se reprovar, ele já autorizou B, C ou D por esta regra, então a troca não pede nova decisão, só um item pequeno. A decisão final da forma é do `@po` dentro dessa regra.

## Critérios de Aceitação

Todos testáveis no `npm test` (sem E2E). Acento e emoji nos testes **só por escape** (`ã`, `\u{1F415}`, `\u{1F408}\u200D\u2B1B`); nenhum caractere invisível nem emoji literal (AC10).

1. **Rótulos.** `ESPECIE_PACIENTE_ROTULOS`: `canino` com `curto` `Cão` e `completo` `Cão`; `felino` com `curto` `Gato` e `completo` `Gato`; os outros sete **iguais aos de hoje** (tabela). `ESPECIES_PACIENTE` tem 9 itens, na mesma ordem, com `value` do enum e `label` igual ao `completo` (os de canino e felino viram `Cão` e `Gato`). `especieLabel('canino')` é `Cão`, `especieLabel('felino')` é `Gato`; o comportamento de valor desconhecido, vazio e membro herdado da REL-FIX-050 (AC2 dela) **não muda**, inclusive `especieLabel('cão')` → `Cão` (valor antigo, só pela primeira letra).
2. **Mapa de emoji.** `ESPECIE_PACIENTE_EMOJI` tem **nove chaves, na ordem do enum**, escritas à mão no teste: `canino` = `'\u{1F415}'` (um ponto de código); `felino` = `'\u{1F408}\u200D\u2B1B'` (exatamente 3 pontos de código `[0x1F408, 0x200D, 0x2B1B]`, sem U+FE0F); os sete outros com os pontos de código de hoje (tabela). Cada emoji forma **um único grafema** (`Intl.Segmenter`): a sequência sem o U+200D (cat + quadrado) tem 2 e reprova. Nenhum valor contém U+FE0F nem texto ASCII. O módulo continua sem `import` e sem diretiva (AC1 da REL-FIX-050). Se o teste conferir `\p{RGI_Emoji}`, usar `new RegExp('^\\p{RGI_Emoji}$', 'v')`: o literal `/.../v` dá TS1501 no `tsc` do projeto (medido no protótipo do `@po`).
3. **`especieEmoji`.** Os nove valores devolvem o emoji do mapa; `null`, `undefined`, `''` e `'  '` devolvem `'\u{1F43E}'`; `'constructor'`, `'__proto__'`, `'toString'`, `'hasOwnProperty'`, `'Canino'` e `'cão'` devolvem `'\u{1F43E}'` (nunca membro herdado, nunca função); sempre `string`; não lança para nenhuma entrada.
4. **Telas.** Em cada ponto, trecho exato (elemento, classe e expressão), como na REL-FIX-050:
   - lista: `<td className="px-5 py-4 text-slate-600 dark:text-science-200 hidden sm:table-cell"><span aria-hidden="true" className="mr-1.5">{especieEmoji(pet.especie)}</span>{especieLabel(pet.especie)}</td>`;
   - laudos: `<span aria-hidden="true" className="mr-1">{especieEmoji(pet.especie)}</span>{especieLabel(pet.especie)}{pet.raca ? ...` no mesmo `<p>` de hoje, com o resto do subtítulo igual;
   - fichas: o `<span className="text-2xl" aria-hidden="true">` do tutor e o `<div className="h-14 w-14 ... shrink-0" aria-hidden="true">` do paciente com `{especieEmoji(pet.especie)}` (sem `?? ...`);
   - contagem exata de `especieEmoji(` por arquivo: lista 1, ficha do tutor 1, ficha do paciente 1, laudos 1; `ManualExamForm.tsx` e `PacienteForm.tsx` 0; `ESPECIE_EMOJI` não existe mais em `web/src` (0 ocorrências);
   - as contagens de `especieLabel(` da REL-FIX-050 (lista 1, tutor 1, ficha 2, laudos 1, `ManualExamForm` 1) **não mudam**; os trechos de resumo do cartão, do cabeçalho e de "Dados clínicos" ficam byte a byte como estão.
5. **Emoji decorativo e fora do cadastro.** Todo `{especieEmoji(...)}` em `web/src/app/lab/**` e `web/src/components/lab/**` é o **único filho** de um `<span>` ou `<div>` próprio que tem `aria-hidden="true"` **no próprio elemento** (não num ancestral: `aria-hidden` no `<td>` esconderia também o texto "Cão"/"Gato"; nem `aria-hidden="false"`), e o número desses elementos é igual ao de chamadas `especieEmoji(` no arquivo (forma do teste no protótipo do `@po`: `<(span|div) atributos> {especieEmoji(pet.especie)} </\1>` sobre o fonte com espaços colapsados); só as quatro telas citam `especieEmoji`; nenhum `role="img"` no `/lab` ligado à espécie e nenhum `aria-label` com espécie ou emoji (a regra `AC9` da REL-FIX-050 continua). Nenhum `label` de `ESPECIES_PACIENTE` contém emoji (`\p{Extended_Pictographic}`), o aviso do `ManualExamForm` e as `<option>` do `PacienteForm` não chamam `especieEmoji`, e o `PacienteForm` continua montando as `<option>` exatamente como no `AC4` dela.
6. **Texto antigo fora do `/lab`.** Nenhum arquivo de `web/src/app/lab/**`, `web/src/components/lab/**` nem o módulo contém "Canino" ou "Felino" como texto (varredura com a decodificação de `\u`, `\u{}`, `\x`, entidades HTML e NFC do `AC8` dela; o valor gravado `canino`/`felino`, em minúscula, é só o do enum e não conta). O Lab Free (onde `Canino`/`Felino` seguem como **valor salvo** em código, por desenho), o `ProductDemo` e o JSON de referências **não** são varridos; a planilha pública tem a regra do AC11.
7. **Guardrail da REL-FIX-050 atualizado sem perder força.** (a) `ROTULOS` do `AC8` perde `Canino (Cão)` e `Felino (Gato)` e **mantém os outros cinco** ("Equino (Cavalo)", "Bovino (Boi/Vaca)", "Suíno (Porco)", "Suíno", "Réptil") e a exceção nomeada do Lab Free; "Cão" e "Gato" **não** entram na varredura "só no módulo" (7 e 10 arquivos legítimos, medido), e são fixados por (b). (b) O teste do módulo e o `AC8: o módulo tem os rótulos` passam a exigir `Cão` e `Gato` no módulo (texto decodificado) e o teste do módulo fixa os quatro textos novos à mão. Limite medido: o `AC8` com `Cão`/`Gato` passa também no módulo de antes ("Canino (Cão)" contém "Cão"); a trava real é o teste do módulo (esperado exato) e o AC6 (sem "Canino"/"Felino"). (c) O `AC5` troca `ESPECIE_EMOJI[pet.especie]` por `especieEmoji(pet.especie)` em `PET_ESPECIE_PERMITIDO` (continua sendo a única forma permitida de usar `pet.especie` como índice) e o import exato das quatro telas vira `import { especieEmoji, especieLabel } from '@/lib/lab/especie-paciente'` (as outras duas continuam com `{ especieLabel }`). (d) O `AC9` é reescrito para o `<span>` e o `<div>` com `{especieEmoji(pet.especie)}` e `ocorrencias(fonte, 'ESPECIE_EMOJI')` igual a 0. (e) As chaves do mapa de emoji, na ordem, são iguais ao enum (novo, no padrão do `AC3`, com a mesma mensagem `ATUALIZAR_JUNTOS`). (f) `AC10` estendido: `especieEmoji` e `ESPECIE_PACIENTE_EMOJI` não aparecem em `api/**`, `lib/lab/export-*`, `lib/lab/local-extraction/**`, `lib/lab/reference-values.ts` nem `components/ferramentas/**`. (g) Nenhuma asserção é removida sem uma mais forte ou igual no lugar; o total de testes **não cai** (base 2141).
8. **O que fica de fora não muda.** `git diff` contra `0e81668` não toca: `web/src/app/api/**`, `web/src/lib/lab/export-*.ts`, `web/src/lib/lab/reference-values.ts`, `web/src/lib/lab/local-extraction/**`, `web/src/components/ferramentas/**` **exceto** `lab-free/FreePatientForm.tsx`, `FreePatientList.tsx`, `FreeDashboard.tsx` (os pontos do AC11, os valores de emoji do cão e do gato dos dois mapas e o `aria-hidden` do `<span>` do painel, D6), `web/src/lib/lab-free/**` exceto `species-label.ts` (novo) e `pdf-export.ts`, `web/src/components/marketing/**` (salvo D5 B), `web/src/lib/lab/clinical-references/**`, `supabase/**`, `.github/**`, `web/tests/coverage-floor.json`, `web/tests/e2e/**`. O `<select>` envia os mesmos 9 `value`; `species: pet.especie` (`results-local`, `exames-manuais`) e `especie: pet.especie` (exportação) seguem como estão (os testes `AC10` de hoje continuam verdes).
9. **Testes existentes: o que muda e o que não.** Os **14** testes da seção "Reprodução" mudam de esperado conforme a tabela "Testes existentes que mudam", cada um com a justificativa dela; **nenhum** é apagado, `skip`, `only` ou `todo`; `ui-e-textos`, `leitura-local-erros`, `guardrails-sem-import`, `lab-laudo-ilegivel-aviso`, `production-safety`, os de rota (`iter003-tutores-pets-routes`) e os E2E **não** são editados e seguem verdes.
10. **Gate e higiene.** `npm run lint`, `npm run typecheck` e `npm test` verdes, "Piso de cobertura: OK." (`src/lib/**` e `src/app/api/**` acima do piso 93/92/92 e 91/84/94; `especie-paciente.ts` e `species-label.ts` 100/100/100 com os testes novos); `check:migrations` sem mudança. **Varredura como teste do `npm test`** (guardrail; só `rg` no gate deixa o M9 vivo): o módulo, as quatro telas, `species-label.ts` e os testes novos ou reescritos não têm caractere astral literal nem U+200B a U+200F, U+2060, U+2B1B, U+FE00 a U+FE0F ou U+FEFF literais; `FreePatientList.tsx`, `FreeDashboard.tsx` e `FreePatientForm.tsx` não têm U+200B a U+200F, U+2060, U+FE00 a U+FE0F nem U+FEFF literais (os emoji literais das outras espécies nos mapas do Lab Free são de antes e ficam). **Exceção medida:** `lib/lab-free/pdf-export.ts:120` já tem um U+FE0F literal (o sinal de aviso do rodapé, de antes, linha não tocada); esse arquivo fica fora da varredura do arquivo inteiro e entra só na conferência das linhas do diff. Na story e nas linhas novas de todos os arquivos tocados, `rg -nP` (ou script) sem controles C0/C1, espaços especiais nem marcas invisíveis; o U+200D só como a sequência `\u200D` do fonte e dos testes. Dados sintéticos, sem PII, nenhum `console.*` novo.

11. **Planilha pública: rótulo novo, dado salvo igual.** Novo `web/src/lib/lab-free/species-label.ts` com `freeSpeciesLabel(species: string): string`: `Canino` → `Cão`, `Felino` → `Gato`, qualquer outro texto (os sete da lista, `Cão`, `cão`, `constructor`, `__proto__`, vazio) volta **igual**, por `Object.hasOwn`, sem lançar; módulo sem `import` e sem diretiva (testado como o do `/lab`; o `Cão` por escape `\u00e3`). Nos cinco pontos (`FreePatientList.tsx:234`, `FreeDashboard.tsx:125` e `:263`, `pdf-export.ts:40`, e a `<option>` do `FreePatientForm.tsx`) o texto mostrado passa por `freeSpeciesLabel(`, com trecho exato; a `<option>` tem `value={s}` (o valor salvo, `Canino`/`Felino`) e mostra `freeSpeciesLabel(s)`; o valor inicial `species: 'Canino'` (`FreePatientForm.tsx:58`) e os mapas de emoji e cor ficam indexados por `Canino`/`Felino`; a busca da lista acha por valor salvo **e** por rótulo (`cão`, `gato`). **Nenhum arquivo de `lab-free` nem `storage.ts` passa a gravar `Cão` ou `Gato`**; o conjunto de valores da lista (`['Canino', 'Felino', 'Equino', 'Bovino', 'Ovino', 'Caprino', 'Ave', 'Réptil', 'Outro']`) é travado por teste (o dado salvo não muda). `freeSpeciesLabel` não é importado fora de `components/ferramentas/lab-free/` e `lib/lab-free/`, e o módulo do `/lab` não é importado pelo Lab Free (a regra `AC10` da REL-FIX-050 continua verde). O teste do `AC8` da REL-FIX-050 que confere a exceção nomeada "Réptil" no Lab Free segue verde. **Ajustes do `@po`:** (h) a lista de quem importa `species-label`/`freeSpeciesLabel` é **fechada e exata**: `FreeDashboard.tsx`, `FreePatientForm.tsx`, `FreePatientList.tsx` e `pdf-export.ts` (a regra "fora de `components/ferramentas/lab-free/` e `lib/lab-free/`" deixava `storage.ts` e `reviewed-result.ts` de fora só pelo `git diff`; com a lista fechada o M34 morre no `npm test`); (i) cada um dos quatro pontos de leitura (`FreePatientList.tsx:234`, `FreeDashboard.tsx:125` e `:263`, `pdf-export.ts:40`) não tem mais `{p.species}`, `{patient.species}`, `${patient.species}` nem `['Espécie', patient.species]`; `freeSpeciesLabel(` aparece uma vez no `FreePatientForm.tsx`; (j) **teste de render** (harness `tests/unit/support/render/render.ts`, já usado no projeto): `FreePatientList` com pacientes sintéticos salvos como `Canino`, `Felino` e `Ovino` mostra "Cão · ...", "Gato · ..." e "Ovino · ...", e `FreePatientForm` monta `<option value="Canino" selected="">Cão</option>` e `<option value="Felino">Gato</option>` (o `FreeDashboard` não carrega no harness por import relativo sem extensão: fica por trecho exato); (k) **D6:** nos mapas `SPECIES_EMOJI` de `FreePatientList.tsx:30-33` e `FreeDashboard.tsx:84-87`, só os valores de `Canino` e `Felino` mudam, para `'\u{1F415}'` e `'\u{1F408}\u200D\u2B1B'` (escape, a mesma linha travada por teste nos dois arquivos); as chaves e os outros sete ficam; o `<span>` do emoji do painel (`FreeDashboard.tsx:120`) passa a `<span aria-hidden="true">` (o avatar da lista já tem `aria-hidden`, `FreePatientList.tsx:228`); (l) o PDF **nunca** recebe emoji (medido: o Helvetica do jsPDF grava "Cão" como o byte 0xE3 do WinAnsi, legível, e grava emoji como bytes sem sentido), então `especieEmoji`, `SPECIES_EMOJI` e `freeSpeciesLabel` não montam emoji em `pdf-export.ts`.
12. **Emoji condicional.** O mapa de emoji do módulo é a **única fonte** do desenho no `/lab` (AC2 e AC4) e os dois mapas do Lab Free repetem os mesmos dois valores do cão e do gato (AC11 k). Trocar a forma (escada da D7) muda só valores, esperados e, em C ou D, os `<span>` do emoji; nenhum outro texto da tela (prova por mutação no protótipo do `@po`: Q02, Q11 e Q12 morrem só pelos testes do mapa e do ponto). A forma de partida é a **A** (D7 do `@po`); se a conferência do dono reprovar, B, C ou D já estão autorizadas por ele e viram item pequeno, com o `@po` reescrevendo antes as linhas afetadas dos ACs 2 a 5 e 11 k.

## Testes existentes que mudam (medido no protótipo; nenhum afrouxa)

| # | Teste (arquivo:linha de hoje) | Por que falha com a decisão | Como é reescrito (mesma força ou mais) |
|---|---|---|---|
| 1-2 | `especie-paciente.test.ts:12-13` (`ESPERADO`) e o que depende dela: `:25` (mapa), `:35` (`ESPECIES_PACIENTE`), `:43-47` (`especieLabel` canino e felino) | o esperado era `Canino`/`Canino (Cão)` e `Felino`/`Felino (Gato)` | `:12` vira `['canino', 'Cão', 'Cão']`; `:13` vira `['felino', 'Gato', 'Gato']`; mesmas asserções, esperado novo escrito à mão. Quatro testes vermelhos viram verdes por isso |
| 3 | testes novos no mesmo arquivo | o módulo ganha mapa e função de emoji | `ESPECIE_PACIENTE_EMOJI` e `especieEmoji` (AC2 e AC3), esperados à mão por escape |
| 4 | `guardrails/especie-paciente.test.ts:316-324` (`ROTULOS`) e `:345-347` (`AC8: o módulo tem os rótulos`) | exigia "Canino (Cão)" e "Felino (Gato)" no módulo | `ROTULOS` sem os dois; `ROTULOS_DO_MODULO = [...ROTULOS, 'Cão', 'Gato']` para a checagem do módulo; a varredura "só no módulo" (`:357`) continua com `ROTULOS` (sem "Cão"/"Gato"). Nova varredura: "Canino"/"Felino" como texto em `labFiles` e no módulo reprova (AC6) |
| 5 | `:160-184` (`PONTOS`) para a lista (`:161`) e os laudos (`:179-183`) | os trechos dos dois pontos ganham o `<span>` do emoji | trechos novos do AC4; os outros três pontos (tutor, resumo e "Dados clínicos" da ficha) ficam iguais |
| 6 | `:201-208` (contagem e import) | o import das quatro telas passa a ter `especieEmoji` | regex do import por arquivo (`{ especieEmoji, especieLabel }` nas quatro, `{ especieLabel }` no `ManualExamForm`) e contagem exata de `especieEmoji(` (AC4); a contagem de `especieLabel(` fica |
| 7 | `:221-226` (`PET_ESPECIE_PERMITIDO`) e `:228-238` | `ESPECIE_EMOJI[pet.especie]` deixa de existir | `'especieEmoji(pet.especie)'` no lugar; a regra "nenhum `pet.especie` cru" fica igual |
| 8 | `:379-400` (AC9, tutor e cabeçalho) | o trecho do emoji era `{ESPECIE_EMOJI[pet.especie] ?? '...'}` | trecho com `{especieEmoji(pet.especie)}` no mesmo `<span>`/`<div>`, `aria-hidden="true"` mantido; `ocorrencias(..., 'ESPECIE_EMOJI')` igual a 0; sem `role="img"` mantido |
| 9 | `:427` (AC10) | regex dos nomes proibidos fora do escopo | acrescenta `especieEmoji` e `ESPECIE_PACIENTE_EMOJI` (mais forte) |
| 10 | `status-paciente.test.ts:172-181` (`AC5` da coluna Espécie) | o regex do `<td>` era `<td className="...">{especieLabel(pet.especie)}</td>` | o regex passa a casar `<td className="...">` seguido do `<span aria-hidden="true" ...>` do emoji e de `{especieLabel(pet.especie)}`; mantém a **classe exata** da coluna, a contagem 1, "sem `capitalize`" e "sem `{pet.especie}` cru" |
| 11-12 | `paciente-form-idade-exibicao.test.ts:184` (`IMPORT_ROTULO`, usado em `:199` e `:242`) | o import das duas telas passa a ter `especieEmoji` | `IMPORT_ROTULO` casa `import { especieEmoji, especieLabel } from '@/lib/lab/especie-paciente'` (as duas telas importam as duas); `LINHA_DO_CARTAO`, `LINHA_DO_CABECALHO` e as contagens ficam byte a byte |

**Não mudam e não precisam:** `tests/unit/guardrails/especie-paciente.test.ts` `AC3` (o mapa de rótulos segue no formato `{ curto, completo }`), `AC4` (formulário), `AC6` (`ManualExamForm` e as duas chamadas `petSpecies={pet.especie}`), `AC7`, `AC10` (valor cru gravado e exportado); `production-safety.test.ts:588` (`resolveReferenceSpecies('Cão')` já devolve `canino`, e a referência clínica lê o valor cru, não o rótulo). Nenhum E2E.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um, um por vez, em cópia fora da árvore (`git archive`), `cmp` igual e `git status --porcelain` limpo depois; todos devem deixar o `npm test` vermelho (ou declarar equivalente com a prova).

| # | Mutação | Quem mata |
|---|---|---|
| M1 | `canino.curto` volta a `'Canino'` | AC1, AC6 |
| M2 | `felino.curto` volta a `'Felino'` | AC1, AC6 |
| M3 | `canino.completo` ou `felino.completo` com parêntese (`Canino (Cão)`, `Gato (Felino)`) ou diferente do curto, se a D1 for A | AC1 |
| M4 | trocar `canino` e `felino` entre si (rótulos ou emoji) | AC1, AC2 |
| M5 | emoji do cão trocado por U+1F436 (o de hoje) ou por cão-guia (`U+1F415 U+200D U+1F9BA`) | AC2 |
| M6 | gato sem o U+200D (`U+1F408 U+2B1B`: gato mais quadrado, 2 grafemas) | AC2 (igualdade exata e grafema) |
| M7 | gato sem o quadrado (só U+1F408) ou só o quadrado | AC2 |
| M8 | gato com U+FE0F depois do quadrado ou depois do gato | AC2, AC10 (varredura de seletor de variação) |
| M9 | gato com o U+200D e o emoji escritos como **caracteres literais** (mesma string em execução; equivalente em tempo de execução) | AC10 (varredura de fonte: sem U+200D nem astral literal no módulo e nas telas) |
| M10 | qualquer um dos sete emoji que ficam trocado (U+1F434, U+1F42E, U+1F437, U+1F426, U+1F42D, U+1F98E, U+1F43E) | AC2 (os nove fixados) |
| M11 | `ESPECIE_PACIENTE_EMOJI` com 8 ou 10 chaves, ou na ordem trocada | AC2 (chaves = enum, na ordem) |
| M12 | `Object.hasOwn` trocado por `in` ou por indexação direta em `especieEmoji` | AC3 (`constructor`, `__proto__`, `toString`) |
| M13 | reserva vira `''` ou `undefined`, ou `especieEmoji(null)` lança | AC3 |
| M14 | `aria-hidden="true"` tirado do `<span>` da lista, do `<span>` de laudos, do `<span>` do tutor ou do `<div>` do paciente | AC5 |
| M15 | `role="img"` e `aria-label={especieLabel(pet.especie)}` no emoji (lido duas vezes) | AC5 (regra do AC9 e a nova) |
| M16 | emoji dentro do rótulo do `<select>` (`label` com emoji, ou `<option>{especieEmoji(e.value)} {e.label}</option>`) | AC5 (`Extended_Pictographic` em `ESPECIES_PACIENTE`) e o `AC4` da REL-FIX-050 (trecho exato das `<option>`) |
| M17 | emoji no aviso do `ManualExamForm` (`especieEmoji(petSpecies)`) | AC4 (contagem 0), AC5 |
| M18 | mapa local `ESPECIE_EMOJI` de volta numa das fichas (com os emoji de hoje, em escape ou literal) | AC4 (`ESPECIE_EMOJI` 0 e contagem de `especieEmoji(`) |
| M19 | `especieEmoji(pet.raca)` (ou outro campo) num ponto | AC4 (trecho exato) |
| M20 | `especieLabel` passa a devolver emoji junto do texto (ex.: `curto: '\u{1F415} Cão'`) | AC1 (esperado exato), AC5 |
| M21 | `especieEmoji` ou `ESPECIE_PACIENTE_EMOJI` usado em `export-csv.ts`, `results-local` ou `exames-manuais` | AC7 f (AC8 do `git diff`) |
| M22 | "Canino" ou "Felino" escrito de volta como texto numa tela do `/lab` (inclusive por escape, entidade ou forma decomposta) | AC6 |
| M23 | `capitalize`/`text-transform` de volta na coluna ou no `<span>` do emoji | AC7 da REL-FIX-050 (continua valendo) |
| M24 | `IMPORT_ROTULO` ou o regex de import reescrito para aceitar qualquer import (afrouxar o guardrail) | revisão do `@qa` da tabela de testes (AC9); mutante do próprio `@qa` com o import errado em uma tela |
| M25 | `'use client'` ou `import` no módulo | AC1 da REL-FIX-050 (continua valendo) |
| M26 | `ProductDemo` (fora de D5 B) ou o JSON de referências alterado "para combinar" | `git diff` do gate (AC8) |
| M27 | `freeSpeciesLabel` devolvendo `Canino` de volta, ou `Cão`/`Gato` trocados | AC11 |
| M28 | `<option>` do Lab Free com `value={freeSpeciesLabel(s)}` (grava `Cão` no `localStorage`) ou de volta sem `value` mostrando o rótulo | AC11 (valor da opção = valor salvo) |
| M29 | valor inicial `species: 'Cão'` ou lista de valores com `Cão`/`Gato` no lugar de `Canino`/`Felino` | AC11 (conjunto de valores travado) |
| M30 | mapa de emoji/cor do Lab Free reindexado por `Cão`/`Gato` (pacientes salvos perdem emoji e cor) | AC11 |
| M31 | `freeSpeciesLabel` esquecido no PDF, no cartão da lista ou no cabeçalho do dashboard (volta `Canino`) | AC11 (trecho exato por ponto) |
| M32 | busca da lista sem o rótulo (digitar `cão` não acha) ou sem o valor salvo | AC11 |
| M33 | `Object.hasOwn` trocado por `in` em `freeSpeciesLabel` (`constructor` devolve função) | AC11 |
| M34 | rótulo do Lab Free aplicado em `reviewed-result.ts:195` ou em `storage.ts` (grava rótulo) | AC11 h (lista fechada de quem importa) e AC8 do `git diff` |
| M35 | `aria-hidden="true"` movido do `<span>` do emoji para o `<td>` da lista (esconde também "Cão"/"Gato") | AC5 (atributo no próprio elemento), AC4 |
| M36 | o rótulo entra no `<span aria-hidden>` junto do emoji (`{especieEmoji(...)}{especieLabel(...)}</span>`) | AC4, AC5 (único filho) |
| M37 | `aria-hidden="false"` no `<span>` de laudos | AC5, AC4 |
| M38 | `<option key={s}>{freeSpeciesLabel(s)}</option>` no Lab Free (sem `value`: grava "Cão") | AC11 (trecho exato), AC11 j |
| M39 | `<span>` do emoji do painel do Lab Free sem `aria-hidden` (D6) | AC11 k |
| M40 | valores do Lab Free de volta a U+1F436/U+1F431, ou o gato com U+200D literal | AC11 k, AC10 |
| M41 | `especieEmoji` ou o módulo do `/lab` importado no Lab Free | `AC10` da REL-FIX-050 e AC7 f |
| M42 | **guardrail afrouxado**: tirar "Equino (Cavalo)" de `ROTULOS` (ou qualquer asserção da tabela "Testes existentes que mudam") junto de um mutante de código que só ela pegava | **não morre no `npm test`** (medido: o par vive, 137/137; só o mutante de código, com o guardrail intacto, morre). Defesa: AC7 g, tabela linha a linha e comparação asserção a asserção do `@qa`, e as versões de antes dos 4 arquivos de teste rodadas sobre o código novo devem falhar **exatamente** nos 14 da tabela |

## Tarefas (TDD)

- [ ] **T1 (vermelho do módulo).** Atualizar `web/tests/unit/especie-paciente.test.ts` (`:12-13` e testes novos de `ESPECIE_PACIENTE_EMOJI` e `especieEmoji`: AC1 a AC3, esperado à mão por escape, grafema por `Intl.Segmenter`). Rodar: vermelho (módulo sem o mapa). Registrar a contagem.
- [ ] **T2 (módulo).** Em `web/src/lib/lab/especie-paciente.ts`: `Cão`/`Gato`, `ESPECIE_PACIENTE_EMOJI` e `especieEmoji` (nove emoji por escape, `Object.hasOwn`); atualizar o comentário de cabeçalho (rótulos "Cão" e "Gato"; a lista de arquivos a atualizar junto passa a incluir o mapa de emoji). Verde do T1.
- [ ] **T3 (vermelho dos guardrails).** Reescrever os testes 4 a 12 da tabela e acrescentar AC4, AC5, AC6, AC7 e/f e a varredura do AC10 no `guardrails/especie-paciente.test.ts` (mantendo o cabeçalho "não executa código" das quatro primeiras linhas). Rodar sobre o código de antes: vermelho pelo motivo certo.
- [ ] **T4 (telas).** `pacientes/page.tsx:187`, `tutores/[id]/page.tsx` (`:30-34` sai, `:191`), `pacientes/[petId]/page.tsx` (`:67-71` sai, `:218`) e `laudos/page.tsx:138`, com os imports do AC7 c. Nenhuma outra linha; `ManualExamForm.tsx` e `PacienteForm.tsx` **sem edição** (herdam o texto pelo módulo).
- [ ] **T4b (planilha pública).** Teste novo `web/tests/unit/lab-free-rotulo-especie.test.ts` (AC11, vermelho primeiro); `lib/lab-free/species-label.ts`; os 3 componentes do Lab Free e `pdf-export.ts` (só os pontos da tabela, os dois valores de emoji e o `aria-hidden` do painel, AC11 k); teste de render do AC11 j; conferir que `localStorage` e `storage.ts` não mudam. Verde.
- [ ] **T5 (reescrever os testes que mudam).** `status-paciente.test.ts:172-181` e `paciente-form-idade-exibicao.test.ts:184` (testes 10 a 12). Verde.
- [ ] **T6 (mutantes).** M1 a M42, um por vez, em cópia (`git archive`); anotar `falhas/testes`. O M9 **não** é equivalente: morre pela varredura do AC10 no `npm test`. O M42 é de teste e se declara como limite (ver tabela). Rodar também as versões de `0e81668` dos 4 arquivos de teste reescritos sobre o código novo: falham exatamente os 14.
- [ ] **T7 (gate).** Raiz: `npm run lint`, `npm run typecheck`, `npm test` (piso OK), `npm run check:migrations`; varredura de invisíveis e de emoji literal (AC10); `git diff -U0 0e81668 --stat` só nos arquivos da File List; **conferir que o resto de `components/ferramentas/**`, `lib/lab-free/storage.ts`, `api/**` e `supabase/**` têm 0 bytes de diferença**.
- [ ] **T8 (registro).** Dev Agent Record e File List; `@qa` faz o gate. **Sem commit nem push pelo `@sm`.**

## Riscos

1. **Fonte sem suporte ao gato preto.** U+1F408 U+200D U+2B1B é uma sequência com ZWJ do Emoji 13.0 (2020). Em sistema ou fonte que não a conhece, o aparelho desenha as peças soltas: **um gato seguido de um quadrado preto** (efeito padrão de sequência ZWJ não suportada; **não medido aqui**, sem navegador). O texto "Gato" ao lado continua dizendo a espécie e o desenho é decorativo (`aria-hidden`), então o efeito é estético, nunca clínico: **aceitável como primeira tentativa**, e o dono já autorizou ajustar ou remover ("Critério de 'fica bom'", D7); a conferência é do dono nos aparelhos da clínica (inclusive um Windows antigo, se houver). Não há detecção de suporte no código (seria complexidade sem ganho clínico). Alternativa se o dono rejeitar o resultado: só U+1F408 (gato), sem ZWJ, trocando um valor e um esperado.
2. **Gato preto em fundo escuro.** O `/lab` tem tema escuro (`dark:`); o corpo do gato é preto e pode ficar com pouco contraste no cartão do tutor e na lista. O avatar da ficha do paciente tem fundo claro fixo (`bg-brand-50`). **Não conferido** em navegador; decorativo, o texto está ao lado.
3. **Cão e gato de corpo inteiro ao lado de rostos.** O cão (U+1F415) e o gato (U+1F408...) são o animal inteiro; cavalo, vaca, porco e rato continuam rostos (U+1F434, U+1F42E, U+1F437, U+1F42D). É a escolha do dono; só estético.
4. **Afrouxar guardrail ao reescrever (AC7).** Mitigação: tabela "Testes existentes que mudam" com justificativa linha a linha, AC9 e M24; o `@qa` compara asserção a asserção, como na REL-FIX-050.
5. **Armadilha do `AC8`.** Pôr "Cão" e "Gato" na lista "só no módulo" nasceria vermelho (7 e 10 arquivos legítimos); AC7 a evita e fixa os dois por teste do módulo.
6. **Emoji vazar para arquivo ou laudo gravado.** `especieLabel` passa a devolver "Cão"/"Gato" e a B-105 propõe usá-lo na exportação: se for feita, o arquivo teria "Cão"/"Gato", **nunca** emoji; AC7 f e M21 travam `especieEmoji` fora das telas. O resultado do laudo grava o valor cru (`pet.especie`), inalterado (AC8).
7. **Emoji lido por leitor de tela.** Cada ponto é `aria-hidden`; no `<select>` e no aviso o emoji nem entra (D3, D4). Conferir com NVDA ou VoiceOver (não conferido).
8. **Lab Free: rótulo diferente do dado.** O texto mostrado é "Cão"/"Gato" e o salvo continua `Canino`/`Felino`; quem inspecionar o `localStorage` verá o antigo (sem efeito para o usuário). Um dev que "corrigir" o valor salvo quebraria emoji, cor e pacientes antigos: AC11 e M28 a M30 travam. O `ProductDemo` fica com "Canino" se a D5 B não for aprovada (risco de comunicação, não de dado).
9. **Estimativa.** 1 d (D9 do `@po`; palpite); o trabalho de teste (14 reescritos, testes novos, 42 mutantes) pesa mais que o de código.
10. **Gato preto com pouco contraste no fundo escuro** (medido no Chromium do container, fonte Noto Color Emoji; ver "Validação do `@po`"): o desenho sai como **um gato só**, cinza-escuro com contorno, sem quadrado solto; no tema escuro do `/lab` e, sobretudo, no avatar do painel do Lab Free (gradiente azul-marinho, `FreeDashboard.tsx:117-118`) o contraste é baixo, mas o gato é reconhecível. Outros sistemas (Apple, Windows) desenham diferente e só o dono vê. É o primeiro ponto da conferência dele (D7).

## Fora de escopo

- O **dado salvo** do Lab Free (`Canino`/`Felino` no `localStorage`), migração de dados salvos, `marketing/ProductDemo.tsx` (salvo D5 B), `reference-library.json`.
- Exportação CSV/XLSX (B-105), resultado do laudo gravado (`results-local`, `exames-manuais`), `reference-values.ts`, PDF e laudos já emitidos.
- Valor gravado (`canino`, `felino`), enum da API, função SQL, migrations, formato do `POST`/`PATCH` de `/api/pets`.
- Emoji no `<select>`, no aviso do lançamento manual e em arquivos exportados.
- Novas espécies, trocar os emoji das outras sete, tema, cor do selo de status, B-106 (pendências low do gate da REL-FIX-050).
- Detecção de suporte de fonte e fallback do gato preto.

## Não conferido

- **Navegador e aparelhos.** Nenhuma página foi renderizada (são componentes de servidor com consulta ao Supabase). Como o cão e o gato preto aparecem em cada sistema (Windows, macOS, Android, iOS), em tema claro e escuro, é conferência do dono, depois do deploy aceito (B-62): lista em tela larga (a coluna some abaixo de `sm`), ficha do paciente, ficha do tutor, tela de laudos, aviso do lançamento manual e cadastro (lista de espécies sem emoji).
- **Leitor de tela** (NVDA ou VoiceOver): o desenho não é lido, a espécie é lida uma vez ("Cão" ou "Gato"), a lista do cadastro lê só o texto.
- **Produção.** Nenhum dado visto (invariante 6); a decisão não depende de dado. A pergunta aberta da B-47 sobre valores de `pets.especie` fora dos nove (consulta de leitura ao dono) segue como está.
- **CI do PR**, "E2E Public" e "E2E Smoke" e a condição do Vercel (B-62): só depois do push, pelo `@devops`. `next build` e CodeRabbit não rodados.
- **Fonte exata** de cada sistema para U+1F408 U+200D U+2B1B: só o dono vê (a validação RGI acima é da tabela Unicode do Node, não de fonte).

## Conferência em navegador (o que o dono precisa fazer)

1. Depois do merge e do deploy aceito (B-62), abrir `/lab/pacientes` com um paciente cão, um gato e outro de outra espécie: conferir "Cão" e "Gato", o desenho antes do texto, e como o **gato preto** aparece no aparelho (gato inteiro, sem quadrado solto), em tema claro e escuro.
2. Na planilha pública (`/ferramentas`, Lab Free), abrir um paciente já salvo como cão e um como gato: conferir "Cão"/"Gato" na lista, no cartão e no PDF (o PDF sem emoji), e que o paciente antigo continua abrindo, agora com o desenho novo do cão e do gato preto (o mesmo do `/lab`, D6), inclusive no avatar azul-marinho do painel em tema escuro.
2b. Abrir a ficha de um cão e de um gato, a ficha do tutor e `/lab/pacientes/<id>/laudos`; conferir o aviso do lançamento manual ("(Cão)" ou "(Gato)").
3. No cadastro de paciente, conferir que a lista mostra "Cão" e "Gato", sem desenho.
4. Dizer se o desenho do gato preto agrada nos aparelhos da clínica (D7).
5. Nada a rodar no banco; nenhuma migration.

## Invariantes respeitados

1. Migrations append-only: nenhuma migration nova nem editada; `check:migrations` sem mudança.
2. Tenancy: nenhuma consulta nova nem mudança de `select`/`clinic_id`; só texto e desenho de exibição.
3. Service role: não tocado; módulo puro, seguro no cliente.
4. Cron: não tocado.
5. Calculadoras: não tocadas.
6. Produção: nada rodado; nenhuma credencial usada.
7. Sem PII: espécie não é dado pessoal; testes com valores sintéticos; nenhum log novo.

Constitution: Artigo III (story antes do código), IV (nenhum rótulo inventado: "Cão", "Gato" e os emoji são do dono; os sete emoji que ficam são os de hoje), V (gate) e VI (imports absolutos `@/lib/...`).

## File List (prevista)

- `web/src/lib/lab/especie-paciente.ts` (rótulos, `ESPECIE_PACIENTE_EMOJI`, `especieEmoji`, comentário)
- `web/src/app/lab/pacientes/page.tsx` (`:187`, import)
- `web/src/app/lab/tutores/[id]/page.tsx` (`:30-34` sai, `:191`, import)
- `web/src/app/lab/pacientes/[petId]/page.tsx` (`:67-71` sai, `:218`, import)
- `web/src/app/lab/pacientes/[petId]/laudos/page.tsx` (`:138`, import)
- `web/src/lib/lab-free/species-label.ts` (novo)
- `web/src/lib/lab-free/pdf-export.ts` (`:40`, import)
- `web/src/components/ferramentas/lab-free/FreePatientList.tsx` (`:82`, `:234`, valores do cão e do gato em `:31`)
- `web/src/components/ferramentas/lab-free/FreeDashboard.tsx` (`:125`, `:263`, valores do cão e do gato em `:85`, `aria-hidden` em `:120`)
- `web/src/components/ferramentas/lab-free/FreePatientForm.tsx` (`:173-175`)
- `web/tests/unit/lab-free-rotulo-especie.test.ts` (novo)
- `web/tests/unit/especie-paciente.test.ts`
- `web/tests/unit/guardrails/especie-paciente.test.ts`
- `web/tests/unit/guardrails/status-paciente.test.ts` (`:172-181`)
- `web/tests/unit/paciente-form-idade-exibicao.test.ts` (`:184`)
- `docs/stories/REL-FIX-054.especie-cao-e-gato-com-emoji-no-lab.md` (esta story)

**Sem edição (herdam o texto pelo módulo):** `web/src/components/lab/ManualExamForm.tsx`, `web/src/app/lab/pacientes/novo/PacienteForm.tsx`.
Fora da File List e **sem diff**: `web/src/components/marketing/ProductDemo.tsx` (D5 do `@po`), `web/src/app/api/**`, `web/src/lib/lab/export-*`, `reference-values.ts`, `local-extraction/**`, `web/src/lib/lab-free/storage.ts` e `types.ts`, o resto de `web/src/components/ferramentas/**`, `supabase/**`, `.github/**`, `web/tests/coverage-floor.json`, `web/tests/e2e/**`, `.aiox-core/**`, `docs/plano-conclusao-2026-12.md` (a linha B-110 é do `@po`/orquestrador).

## Divergências com a REL-FIX-050

1. A D1 da REL-FIX-050 dizia: "Se mudar, o `completo` do formulário continua 'Canino (Cão)'". Esta story propõe que o `completo` **também** mude (para "Cão" e "Gato", D1 abaixo): as palavras do dono foram "Muda para cão e gato", e deixar "Canino (Cão)" no cadastro manteria "Canino" na tela do `/lab`. O `@po` decide.
2. A REL-FIX-050 listou os mapas de emoji locais como "ficam como estão" (Fora de escopo). Esta story os **funde** no módulo, porque a decisão do dono muda dois emoji que moram nos dois mapas.
3. A linha B-47 do plano ainda cita a pergunta ao dono "Cão"/"Gato" como aberta; esta story a **responde**. Anotar no fechamento da B-47 é do `@po`/orquestrador (não editado aqui).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. `completo` do cadastro.** (A, recomendado) **"Cão" e "Gato"**, igual ao curto: é a palavra do dono; "Equino (Cavalo)" explica um termo técnico pelo comum, e aqui o termo já é o comum. (B) "Cão (Canino)" e "Gato (Felino)", mantendo o termo técnico na lista; fora da régua do dono e deixa "Canino"/"Felino" no `/lab`. (C) manter "Canino (Cão)"/"Felino (Gato)" (a nota da D1 da REL-FIX-050); não recomendo.
- **D2. Onde o emoji aparece.** (A, recomendado) lista e subtítulo de laudos (novos), e os dois avatares das fichas (troca do mapa local); sem emoji extra no resumo nem em "Dados clínicos", porque a mesma tela já mostra o avatar. (B) também em linha de resumo e "Dados clínicos" (mais um `aria-hidden` por tela; os testes de trecho exato mudam junto).
- **D3. Aviso do lançamento manual (`ManualExamForm.tsx`).** Recomendo **sem emoji** (frase corrida; texto basta; zero edição no componente).
- **D4. `<select>` do cadastro.** Recomendo **sem emoji**: num `<option>` o emoji é lido pelo leitor de tela (o nome do desenho, que muda com a voz) junto do texto e não pode ser marcado como decorativo.
- **D5. Fora do `/lab`.** O Lab Free **entra** por decisão do dono, só no texto mostrado, sem migração (AC11). Abertas: (A, recomendado) PDF da planilha mostra "Cão"/"Gato" (é o que a pessoa lê; nada é gravado) e `ProductDemo` **fica fora**; (B) incluir também `marketing/ProductDemo.tsx:200` ("Canino" → "Cão", uma string) se o dono confirmar que a demonstração acompanha. O `@po` confirma com o dono.
- **D6. Mapa de emoji.** (A, recomendado) um só no módulo do `/lab`, com os **nove** por escape; (B) só os dois novos por escape e os sete como literais visíveis. **No Lab Free:** (A, recomendado) trocar só os valores de emoji do cão e do gato nos dois mapas locais para os mesmos do `/lab`, em escape (as chaves `Canino`/`Felino` não mudam), para o mesmo paciente não ter dois desenhos; (B) deixar U+1F436 e U+1F431 como estão. Se a D7 cair em C ou D, o Lab Free acompanha.
- **D7. Forma final do emoji (regra do dono: ajustar ou remover).** Escada do "Critério de 'fica bom'": (A, recomendado como primeira entrega) gato preto U+1F408 U+200D U+2B1B, conferido pelo dono em navegador; (B) U+1F408 simples; (C) sem emoji em lista e laudos, fichas como antes; (D) só a palavra. O `@po` fixa o ponto de partida e registra que B, C ou D estão pré-autorizados se o dono reprovar a conferência.
- **D8. Valor desconhecido ou ausente.** Recomendo U+1F43E (o mesmo de hoje, o de `outro`), sem normalizar valor antigo como `Canino`.
- **D9. Estimativa 0,75 d e numeração** (`REL-FIX-054`, `B-110`, indicados pelo orquestrador).
- **D10. Fechamento da pergunta D1 da REL-FIX-050** no plano (linha B-47) e no gate dela: a pergunta ao dono está respondida; anotar fica com o `@po`/orquestrador.

## Validação do `@po` (2026-12-08, Pax)

**Decisão: GO, 9/10. Status: Draft → Ready.** Régua: as duas falas do dono (cabeçalho da story). O que elas não dizem foi decidido abaixo (D1 a D10), e essa seção prevalece sobre as propostas do `@sm`.

**Checklist de 10 pontos**

| # | Ponto | Resultado | Observação |
|---|---|---|---|
| 1 | Título claro | OK | Diz o que muda e onde. |
| 2 | Descrição completa | OK | Linguagem simples para o dono, pontos de código com arquivo:linha (conferidos em `0e81668`), dado salvo × texto mostrado separados. |
| 3 | ACs testáveis | OK depois de ajuste | AC10 como estava mandava varrer o arquivo inteiro de `pdf-export.ts`, que já tem um U+FE0F literal (linha 120, de antes): o `@dev` ficaria vermelho sem culpa. AC11 deixava `storage.ts` e `reviewed-result.ts` fora do `npm test` (M34 só no `git diff`). AC5 não dizia que o `aria-hidden` tem de estar no próprio elemento do emoji. Os três corrigidos nos ACs. |
| 4 | Escopo dentro e fora | OK | Lab Free só no texto mostrado; `ProductDemo` fora (D5). |
| 5 | Dependências | OK | B-47 já no `main` (`0e81668`); conferência do dono depende do deploy aceito (B-62). |
| 6 | Estimativa | Parcial, corrigida | Cabeçalho dizia 0,75 d, Riscos 0,5 d; mutantes "26", "32" e "34" em lugares diferentes. Fixado: 1 d e 42 mutantes (D9). |
| 7 | Valor | OK | Fala como o dono fala; espécie de relance. |
| 8 | Riscos | OK | Acrescido o risco 10 (contraste medido no Chromium). |
| 9 | Critério de pronto | OK | Gate local, mutantes, conferência do dono com escada pré-autorizada. |
| 10 | Alinhamento | OK depois de ajuste | "A-09" citado como conferência estava errado (A-09 é ativar o CI): trocado por B-62. Divergência com a D1 da `REL-FIX-050` resolvida pela D1 abaixo e fechada pela D10. |

**Reprodução por execução (cópias `git archive` fora da árvore; evidências em `/tmp/claude-0/s/933048846366/scratchpad/po-b110/`, não versionadas; Node 22.23.5; dados sintéticos)**

1. **Base `0e81668`:** `npm test` 2141/2141, "Piso de cobertura: OK." (`base-full.out`).
2. **Protótipo do código pelos ACs** (`proto-final.diff`): `tsc --noEmit` 0, `eslint src/ scripts/ tests/` 0. Com os testes de antes: **2141 testes, falham exatamente os 14** da tabela "Testes existentes que mudam", nenhum outro (`proto-full.out`).
3. **Reescrita dos 14 e testes novos** (no mesmo protótipo; não é o código do `@dev`, é a prova de que a tabela se cumpre): `npm test` **2166/2166**, "Piso de cobertura: OK.", `especie-paciente.ts` e `species-label.ts` 100/100/100 (`proto-final-full.out`). Os testes novos sobre o código de antes: vermelhos pelo motivo certo (19 testes nos arquivos que carregam, mais os dois arquivos que não carregam por falta do mapa e do `species-label.ts`).
4. **Força dos reescritos:** os mutantes que as versões de antes matavam (Q36 `capitalize` no `<span>`, Q37 `{pet.especie}` cru no `<td>`, Q38 classe do `<td>`, Q39 `especieLabel` importado de outro módulo, Q40 cauda do cabeçalho) morrem com as versões novas.
5. **Mutantes próprios:** 43 (Q01 a Q43), um por vez, restaurados e conferidos (`git status --porcelain` vazio depois de cada um): **43 mortos** (`muts.out`). Entre eles os pedidos no briefing: gato com U+200D e quadrado **literais** (Q01, morre pela varredura do AC10 e pelo formato por escape do mapa), `aria-hidden` faltando (Q11, Q12), `aria-hidden="false"` (Q13), `aria-hidden` no `<td>` (Q14), emoji no `<option>` do cadastro (Q17), rótulo gravado no `localStorage` pela `<option>` (Q23, Q24), valor inicial e lista de valores com "Cão" (Q25, Q26), `storage.ts` e laudo local gravando rótulo (Q32, Q33), `especieEmoji` com `in` ou indexação direta (Q06, Q07), `freeSpeciesLabel` com `in` (Q31). **Guardrail afrouxado** (par Q-G1: tirar "Equino (Cavalo)" de `ROTULOS` e escrever "Equino (Cavalo)" numa tela): o par **vive** (137/137); com o guardrail intacto o mesmo mutante de código morre. Vira M42 (limite declarado; defesa pelo `@qa`).
6. **Lab Free, dado antigo:** render real (`renderToStaticMarkup`, harness do projeto) com pacientes salvos como `Canino`, `Felino` e `Ovino`: a lista mostra "Cão · SRD · ...", "Gato · SRD · ..." e "Ovino · SRD · ..."; o cadastro monta `<option value="Canino" selected="">Cão</option>` e `<option value="Felino">Gato</option>` (`render-labfree.out`). Nenhuma conversão; `storage.ts` sem diff.
7. **Busca da lista do Lab Free:** acha por valor salvo e por rótulo (teste do protótipo; Q30 tira o rótulo e morre).
8. **PDF do Lab Free:** o Helvetica do jsPDF grava "Cão" como o byte 0xE3 do WinAnsi (legível) e grava emoji como bytes sem sentido; daí o AC11 l (PDF nunca com emoji).
9. **Emoji só por escape:** o protótipo pegou sozinho o caso: um gerador de texto meu gravou o U+200D e o U+2B1B como caracteres no módulo, e a varredura do AC10 (como teste) reprovou na hora.
10. **Desenho no navegador** (`gato-preto.png`; página estática com as cores reais do projeto, Chromium 158 do container, `executablePath` só na sonda, fonte Noto Color Emoji): o gato preto sai como **um gato só**, cinza-escuro com contorno, sem quadrado solto; o cão de corpo inteiro, idem. A altura da linha da lista é a mesma com e sem emoji (49 px nas seis linhas medidas). Contraste baixo, mas reconhecível, no tema escuro e no avatar azul-marinho do painel do Lab Free. **Isto não substitui a conferência do dono no aparelho dele** (Apple e Windows desenham diferente).

## Decisões do `@po` (prevalecem)

- **D1. Cadastro: "Cão" e "Gato" (alternativa A).** `completo` igual ao `curto` para os dois. Motivo: a fala do dono é "Muda para cão e gato"; manter "Canino (Cão)" no cadastro deixaria "Canino" no `/lab`. Substitui a nota "o `completo` do formulário continua 'Canino (Cão)'" da D1 da `REL-FIX-050` (ver D10). Os outros sete rótulos não mudam.
- **D2. Onde o emoji aparece: alternativa A.** Lista de pacientes e subtítulo de laudos (novos) e os dois avatares das fichas (troca do mapa local); sem emoji extra no resumo nem em "Dados clínicos" (a mesma tela já mostra o avatar).
- **D3. Aviso do lançamento manual: sem emoji.** Frase corrida; o texto basta; `ManualExamForm.tsx` sem edição.
- **D4. `<select>` do cadastro: sem emoji.** Dentro de `<option>` o emoji seria lido pelo leitor de tela e não pode ser marcado como decorativo.
- **D5. Fora do `/lab`: alternativa A.** O PDF do Lab Free mostra "Cão"/"Gato" (é o que a pessoa lê; nada é gravado a partir dele) e **nunca** emoji (medido: o jsPDF não desenha emoji). `marketing/ProductDemo.tsx:200` **fica fora**: as falas do dono citam o `/lab` e a planilha pública, não a página de demonstração; incluí-la seria inventar escopo (Artigo IV). A pergunta "a demonstração da página pública também passa a 'Cão'?" vai ao dono junto da conferência (texto da B-110); se ele disser sim, é uma string, em item pequeno.
- **D6. Mapa de emoji: alternativa A no `/lab` e alternativa A no Lab Free.** No módulo, um mapa só com os **nove** por escape. No Lab Free, só os valores de `Canino` e `Felino` dos dois mapas locais passam a U+1F415 e U+1F408 U+200D U+2B1B, por escape; as chaves (valor salvo) e os outros sete ficam como estão (literais de antes, fora do escopo). Motivo: a segunda fala do dono pede a mudança na planilha pública e fala em ajustar o emoji; o mesmo animal não deve ter dois desenhos no mesmo produto. **Acréscimo:** o `<span>` do emoji do painel (`FreeDashboard.tsx:120`) ganha `aria-hidden="true"`: hoje ele é lido pelo leitor de tela, e o gato preto seria lido pelo nome longo da sequência; a regra do projeto é emoji de espécie decorativo (AC9 da `REL-FIX-050`). Um atributo, sem outra mudança no componente.
- **D7. Forma de partida: A** (gato preto U+1F408 U+200D U+2B1B, cão U+1F415), no `/lab` e no Lab Free. **As formas B, C e D da escada já estão autorizadas pelo dono** ("ajuste o emoji se necessário ou se não ficar bom remove o emoji e deixa só a palavra mesmo") se a conferência dele, nos aparelhos da clínica, em tema claro e escuro, reprovar a forma A; nesse caso a troca não pede nova decisão, só um item pequeno, e o `@po` reescreve antes as linhas afetadas dos ACs 2 a 5 e 11 k. Pontos a conferir primeiro: o avatar azul-marinho do painel do Lab Free e a ficha do tutor no tema escuro (contraste baixo medido no Chromium).
- **D8. Valor desconhecido, ausente ou herdado: U+1F43E** (o mesmo de hoje e de `outro`), sem normalizar valor antigo como `Canino` nem `cão`.
- **D9. Estimativa 1 d; numeração `REL-FIX-054` e `B-110` confirmadas** (indicadas pelo orquestrador; B-110 não existe no plano de `0e81668`).
- **D10. Fechamento da D1 da `REL-FIX-050`.** A pergunta está respondida pelo dono em 2026-12-08. O `@po` não edita gates nem o plano; bloco para o orquestrador colar no fim de `docs/qa/gates/REL-FIX-050-rotulo-unico-de-especie-no-lab.yml` (depois de `closure_proposals`), já agora, porque a resposta não depende do merge da B-110:

```yaml
closure_d1_rel_fix_054:
  data: '2026-12-08'
  aplicado_por: 'orquestrador, com o texto da D10 do @po na REL-FIX-054 (validação GO 9/10)'
  item: >-
    D1 da REL-FIX-050, pergunta ao dono ("Canino"/"Felino" ou "Cão"/"Gato"), citada em status_reason,
    texto_em_portugues_simples.pergunta_ao_dono, next_steps e closure_proposals.closure_lab_fix_009.residual.
  how: >-
    Respondida pelo dono (médico veterinário) em 2026-12-08: "Muda para cão e gato e coloca um emoji para
    identificar a espécie" e, no mesmo dia, "Sim muda também na planilha pública por favor e ajuste o emoji se
    necessário ou se não ficar bom remove o emoji e deixa só a palavra mesmo". Vira o item B-110, story
    REL-FIX-054: curto e completo de canino e felino passam a "Cão" e "Gato" (o completo também muda, D1 do @po
    na REL-FIX-054, o que substitui a nota "o completo do formulário continua 'Canino (Cão)'" da D1 desta story);
    emoji decorativo de um mapa único no módulo; os 14 testes de guardrail desta story que travam o texto antigo e
    os mapas locais de emoji são reescritos sem perder força (tabela da REL-FIX-054).
  status: 'D1 respondida e fechada aqui; implementação acompanhada na B-110.'
  residual: >-
    COND-RF50-02 (conferência em navegador e leitor de tela) segue pendente e passa a ser feita junto da
    conferência do emoji da B-110 (D7 da REL-FIX-054). A linha B-47 do plano ainda cita a pergunta como aberta:
    anotar "respondida em 2026-12-08, ver B-110" ao atualizá-la.
```

**Itens fora daqui, sem linha nova:** o U+FE0F literal de antes em `pdf-export.ts:120` (o sinal de aviso do rodapé também sai como bytes sem sentido no PDF, pelo mesmo motivo do item 8) é observação; não entra nesta story e não abre linha (regra do briefing: linha nova só a B-110).

### Texto proposto para o plano (do `@po`; substitui o do `@sm`)

Linha nova, só a B-110 (6 colunas, 7 barras, nenhuma barra dentro de célula; conferido por script). Não editada no plano pelo `@po`.

```
| B-110 | Espécie como "Cão" e "Gato", com emoji, no `/lab` e na planilha pública (story `REL-FIX-054`, GO 9/10 do `@po`, Ready; decisão do dono em 2026-12-08, resposta à pergunta da D1 da `REL-FIX-050`/B-47: "Muda para cão e gato e coloca um emoji para identificar a espécie" e "Sim muda também na planilha pública por favor e ajuste o emoji se necessário ou se não ficar bom remove o emoji e deixa só a palavra mesmo"). No mapa único `web/src/lib/lab/especie-paciente.ts` (`:16-17`), "Canino" vira "Cão" e "Felino" vira "Gato" nas telas de leitura e também no cadastro (D1 do `@po`; os outros sete rótulos não mudam), e entra um mapa de emoji único, por escape, com U+1F415 para o cão e U+1F408 U+200D U+2B1B (gato preto) para o gato, os outros sete iguais aos de hoje; sempre `aria-hidden` no próprio elemento, ao lado do rótulo na lista de pacientes (`pacientes/page.tsx:187`) e no subtítulo de laudos (`laudos/page.tsx:138`) e nos avatares das fichas do tutor (`tutores/[id]/page.tsx:30-34,191`) e do paciente (`pacientes/[petId]/page.tsx:67-71,218`), que trocam os dois mapas locais pelo do módulo; sem emoji no `<select>` do cadastro, no aviso do lançamento manual, na exportação e no PDF. Reescreve 14 testes de guardrail da `REL-FIX-050` sem perder força (medido pelo `@po` em cópia: 14 falham sobre o protótipo, base 2141/2141; reescritos e testes novos, 2166/2166, piso OK; 43 mutantes próprios mortos). Planilha pública (Lab Free): novo `web/src/lib/lab-free/species-label.ts`, rótulo só de exibição na lista, no painel, no cadastro (`<option value="Canino">Cão</option>`), na busca e no PDF (`FreePatientList.tsx:82,234`, `FreeDashboard.tsx:125,263`, `FreePatientForm.tsx:173-175`, `lib/lab-free/pdf-export.ts:40`), sem migrar dado: o valor salvo no navegador continua `Canino`/`Felino` e paciente salvo antes abre como "Cão"/"Gato"; os dois mapas de emoji do Lab Free trocam só os valores do cão e do gato (D6) e o emoji do painel passa a `aria-hidden`. Não mudam: o valor gravado (`canino`, `felino`), o enum das rotas e do SQL, a exportação (B-105), o resultado do laudo e a referência clínica; `marketing/ProductDemo.tsx:200` ("Canino") fica fora (D5; perguntar ao dono se a demonstração acompanha). Emoji condicional: forma A primeiro; se o dono reprovar o desenho nos aparelhos da clínica, as formas B (gato U+1F408 simples), C e D (só a palavra) já estão autorizadas por ele (D7). Conferência do dono depois do deploy aceito (B-62), tema claro e escuro, com atenção ao gato preto no avatar azul-marinho do painel do Lab Free e na ficha do tutor no tema escuro; fecha também a COND-RF50-02 (origem: `REL-FIX-050`, D1) | `@dev` `@qa`; dono na conferência | B-47 | 1 d | Teste do módulo com os nove rótulos e os nove emoji escritos à mão por escape (sequência exata do gato preto, um grafema); guardrails da `REL-FIX-050` reescritos sem perder força (as versões de antes falham exatamente nos 14 sobre o código novo; emoji sempre `aria-hidden` no próprio elemento, fora do `<select>`, sem "Canino"/"Felino" no `/lab`, `especieEmoji` fora das rotas e da exportação, nenhum emoji nem U+200D literal no fonte); Lab Free com "Cão"/"Gato" na tela por teste de render e `Canino`/`Felino` ainda salvo; M1 a M41 mortos e M42 declarado; `lint`, `typecheck` e `test` verdes com "Piso de cobertura: OK." |
```

## Autoverificação do `@sm` (story-draft-checklist)

| Bloco | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | OK | Pedido do dono em linguagem simples, origem (B-47, D1), valor e dependência. |
| 2. Orientação técnica | OK | Arquivo:linha de hoje, forma do módulo, o que não muda, exceções de padrão (mapa separado, escape). |
| 3. Referências | OK | Linhas conferidas em `0e81668`; REL-FIX-050 resumida (não só citada). |
| 4. Autossuficiência | OK | Termos explicados (ZWJ, grafema, `aria-hidden`), casos de borda (valor desconhecido, tema escuro, fonte sem suporte). |
| 5. Testes | OK | 12 ACs, 34 mutantes, tabela dos 14 testes que mudam, protótipo medido. |
| 6. CodeRabbit | N/A | A story de referência (REL-FIX-050) não traz a seção; CLI indisponível neste ambiente. |

Pontos que o `@po` deve olhar primeiro: D1 (cadastro), D2 (onde o emoji entra), D5 (`ProductDemo` e PDF) e D7 (forma final do emoji).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir da decisão do dono (B-110): levantamento dos pontos de rótulo e de emoji em `0e81668`, protótipo em cópia (14 testes de guardrail falham, base 2141/2141, `tsc` e `eslint` 0, sequência do gato preto validada como RGI no Node 22), desenho com mapa de emoji único no módulo, 10 ACs, 26 mutantes, tabela linha a linha dos testes que mudam, lista do que existe fora do `/lab`, 10 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2 | Segunda decisão do dono (orquestrador): Lab Free entra só no texto mostrado, sem migrar dado salvo (protótipo: 14 falham, os mesmos, `tsc`/`eslint` 0); emoji condicional com critério de "fica bom" e escada A a D; AC11 e AC12, mutantes M27 a M34, T4b, D5 a D7 reescritas, estimativa 0,75 d | River (`@sm`) |
| 2026-12-08 | 0.3 | Validação do `@po`: GO 9/10, Draft → Ready. Reprodução refeita em cópia (base 2141/2141; protótipo pelos ACs com os testes de antes: falham exatamente os 14; com os reescritos e os novos: 2166/2166, piso OK, `tsc` e `eslint` 0); 43 mutantes próprios mortos e o par de guardrail afrouxado medido como limite (M42); render do Lab Free com dado salvo antigo; PDF conferido no jsPDF; gato preto renderizado no Chromium do container. Corrigidos AC2 (regex `v` no `tsc`), AC5 (`aria-hidden` no próprio elemento), AC7 b (limite), AC8, AC10 (varredura como teste; exceção medida em `pdf-export.ts:120`), AC11 (h a l: lista fechada de importadores, trechos, teste de render, D6, PDF sem emoji) e AC12; M35 a M42; T3, T4b e T6; File List (`ProductDemo` fora); referência A-09 trocada por B-62; estimativa 1 d. D1 a D10 decididas; texto da B-110 e bloco de fechamento da D1 da `REL-FIX-050` para o orquestrador | Pax (`@po`) |
