# REL-FIX-050 — `/lab`: rótulo único de espécie ("Suíno", "Réptil") em vez do valor do banco com `capitalize`

**Status:** Done (2026-12-08; mesclada pelo PR #115, merge `0e81668`; gate do `@qa` PASS; CI do PR: run `48000445328` (`pull_request`, cabeça `2fb50ff`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2141 testes, `src/lib/**` 94.96%, 94.41% e 95.06% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de defeito de exibição (texto visível) + guardrail (SDC) · **Data:** 2026-12-08
**Origem:** item **B-47** de `docs/plano-conclusao-2026-12.md:107` (origem do achado: parecer de UX e D4 da `LAB-FIX-009`; pendências low TEST-LF14-01 e TEST-LF14-02 da `LAB-FIX-014`, gate `docs/qa/gates/LAB-FIX-014-selo-de-status-do-paciente-com-rotulo-compartilhado.yml`, linhas `:145` e `:146`).
**Executor:** `@dev` (módulo, telas e testes) e `@qa` (mutações e gate) · **Estimativa:** **0,5 d** (a da linha B-47 no plano; o briefing do `@sm` dizia 0,25 d, que é a da B-46; ver "Divergências"). Palpite, não medido: um módulo puro de 9 linhas, 6 trocas de texto em 4 telas, 2 atributos de acessibilidade, a lista do formulário passando a vir do módulo, 5 testes existentes reescritos e testes novos.
**Dependência:** `B-21` (`LAB-FIX-009`), Done e no `main`. Árvore do levantamento: `main` em `9fdbaf9`, Node 22.23.5.
**Numeração:** `REL-FIX-050` indicada pelo orquestrador.
**Sem banco, sem migration, sem rota, sem E2E.** Muda `web/src` (um arquivo novo em `src/lib/lab` e texto de telas do `/lab`) e `web/tests/unit`. **O valor gravado em `pets.especie` e o enum da API não mudam.**
**Muda texto visível** (rótulo de espécie): ver "Texto exato proposto" e "Conferência em navegador e em produção".

## Problema

### Em linguagem simples (para o dono)

No cadastro do paciente o médico veterinário escolhe a espécie numa lista com acento: "Suíno (Porco)", "Réptil". Por dentro, o sistema guarda a espécie sem acento e em minúsculas (`suino`, `reptil`), para não ter problema de acentuação no banco. Na hora de mostrar o paciente depois, as telas do `/lab` pegam esse valor guardado e só põem a primeira letra em maiúscula. Resultado: o que foi cadastrado como "Suíno" aparece como **"Suino"** e o que foi cadastrado como "Réptil" aparece como **"Reptil"**, sem acento. É um erro de português visível na lista de pacientes, na ficha do paciente e na ficha do tutor. As outras sete espécies (canino, felino, equino, bovino, ave, roedor, outro) saem certas, só porque não têm acento.

Há dois pontos parecidos que o item B-47 já listava:

- Na tela de laudos do paciente e no aviso do lançamento manual de exame, a espécie aparece **crua**, em minúscula: "canino", "suino" (nem a letra maiúscula).
- O desenho (emoji) do animal tem, na ficha do tutor, um texto para leitor de tela que repete a espécie sem acento ("suino", "reptil"), e na ficha do paciente não é marcado como decoração. Quem usa leitor de tela ouve a espécie duas vezes, uma delas errada.

A correção é ter **um mapa só**, valor do banco → rótulo, e todas as telas do `/lab` o usarem. O formulário de cadastro passa a ler a mesma lista, para as duas pontas nunca mais divergirem.

### No código (conferido em `9fdbaf9`)

- Enum: `web/src/app/api/pets/route.ts:26` (`ESPECIES`, 9 valores); mesma lista em `web/src/app/api/pets/[id]/route.ts:30` e na função SQL `private.pet_payload_especie`, `supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql:457`. A coluna é `text NOT NULL` sem `CHECK` (`20260531000000_full_schema_setup.sql:91`); quem barra valor fora da lista é a API e a RPC.
- Lista do formulário (rótulo com acento): `web/src/app/lab/pacientes/novo/PacienteForm.tsx:22-32` (`const especies`, usada em `:198-200`).
- Telas que desenham o valor cru com `capitalize` (CSS `text-transform: capitalize`, que **não** põe acento):
  - `web/src/app/lab/pacientes/page.tsx:186`, coluna "Espécie" da lista;
  - `web/src/app/lab/tutores/[id]/page.tsx:200`, linha de resumo do cartão do pet (`<span className="capitalize">{pet.especie}</span>`);
  - `web/src/app/lab/pacientes/[petId]/page.tsx:227`, linha de resumo do cabeçalho;
  - `web/src/app/lab/pacientes/[petId]/page.tsx:389`, "Dados clínicos" (`<dd ... capitalize>{pet.especie}</dd>`).
- Telas que desenham o valor cru **sem** `capitalize` (não estavam na linha B-47): `web/src/app/lab/pacientes/[petId]/laudos/page.tsx:137` (`{pet.especie}{pet.raca ? ...`) e `web/src/components/lab/ManualExamForm.tsx:229` (`petSpecies ? \` (${petSpecies})\``, recebe `pet.especie` de `pacientes/[petId]/page.tsx:378` e de `.../laudos/page.tsx:145`).
- Acessibilidade do emoji: `web/src/app/lab/tutores/[id]/page.tsx:189` (`role="img" aria-label={pet.especie}`), com o texto da espécie ao lado em `:200`; `web/src/app/lab/pacientes/[petId]/page.tsx:215-218` (o `<div>` do emoji, sem `aria-hidden`).
- Dois mapas de emoji idênticos, locais: `tutores/[id]/page.tsx:29-33` e `pacientes/[petId]/page.tsx:66-70`. **Ficam como estão** (ver "Fora de escopo").
- Guardrails de hoje que **travam o `capitalize` da espécie** e vão ter de mudar (5 testes, medidos abaixo): `web/tests/unit/guardrails/status-paciente.test.ts:146-152` ("a coluna Espécie continua com capitalize") e `web/tests/unit/paciente-form-idade-exibicao.test.ts:180-253` (`ESPECIE_CAPITALIZADA`, `LINHA_DO_CARTAO`, `LINHA_DO_CABECALHO`, `CAPITALIZE_SO_NA_ESPECIE` com contagens 1 e 2).

## Reprodução por execução (2026-12-08, Node 22.23.5, `9fdbaf9`)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b47/` (`repro.mjs`, `repro.out`, `base-test.out`, `proto-test.out`). Toda mutação foi em cópia `git archive HEAD` fora da árvore (`copy/`, `base/`), com `web/node_modules` por link. Dados sintéticos; nenhum dado de produção.

### 1. O que cada ponto desenha hoje, valor a valor

`repro.mjs` lê o enum de `api/pets/route.ts`, os rótulos de `PacienteForm.tsx` e confere por regex que cada ponto existe no código; aplica `text-transform: capitalize` por simulação em JS (primeira letra de cada palavra em maiúscula). **Limite declarado:** é a regra do CSS simulada, não um navegador (ver "Não conferido").

| Valor gravado | Formulário mostra | Lista `:186`, cartão `:200`, cabeçalho `:227`, "Dados clínicos" `:389` | Laudos `:137`, `aria-label` `:189`, `ManualExamForm` `:229` |
|---|---|---|---|
| `canino` | Canino (Cão) | Canino | canino |
| `felino` | Felino (Gato) | Felino | felino |
| `equino` | Equino (Cavalo) | Equino | equino |
| `bovino` | Bovino (Boi/Vaca) | Bovino | bovino |
| `suino` | **Suíno (Porco)** | **Suino** | suino |
| `ave` | Ave | Ave | ave |
| `roedor` | Roedor | Roedor | roedor |
| `reptil` | **Réptil** | **Reptil** | reptil |
| `outro` | Outro | Outro | outro |

Saída do script: "Valores em que o desenho de L1 difere do início do rótulo do formulário (antes do parêntese): `suino: "Suino" x "Suíno (Porco)"`, `reptil: "Reptil" x "Réptil"`". Os quatro pontos com `capitalize` dão o mesmo texto entre si; o defeito é só nos dois valores acentuados. Os três pontos sem `capitalize` mostram todas as nove espécies em minúscula.

### 2. Todos os pontos do repositório que mostram espécie

`grep -rn especie web/src` e `supabase/functions`, classificados. **Entra** só o que é tela do `/lab` desenhando `pets.especie` para a pessoa ler.

| Ponto | O que faz com a espécie | Entra? |
|---|---|---|
| `lab/pacientes/page.tsx:186` | coluna da lista, `capitalize` | **Entra** |
| `lab/tutores/[id]/page.tsx:200` | resumo do cartão, `capitalize` | **Entra** |
| `lab/tutores/[id]/page.tsx:189` | `aria-label` do emoji (repete a espécie crua) | **Entra** (acessibilidade, B-47) |
| `lab/pacientes/[petId]/page.tsx:227` e `:389` | resumo do cabeçalho e "Dados clínicos", `capitalize` | **Entra** |
| `lab/pacientes/[petId]/page.tsx:215-218` | emoji sem `aria-hidden` | **Entra** (B-47) |
| `lab/pacientes/[petId]/laudos/page.tsx:137` | subtítulo da tela de laudos, crua | **Entra** (mesmo defeito, mesma família; `@po` confirma em D4) |
| `components/lab/ManualExamForm.tsx:229` | aviso "planilha evolutiva (canino)", cru | **Entra** (D4), tratado dentro do componente |
| `lab/pacientes/novo/PacienteForm.tsx:22-32` | lista do `<select>` | **Entra**: passa a ler o mapa (fonte única) |
| `lab/tutores/[id]/TutorPetActions.tsx:24` | só o tipo `Pet`; não desenha espécie | Fora (nada a mudar) |
| `components/lab/LabEvolutionTable.tsx:26,58-63` | recebe `especie`, faz `void especie`; não desenha | Fora |
| `api/lab/export/route.ts:187` → `lib/lab/export-csv.ts:45`, `export-xlsx.ts:60`, `export-format.ts:23` | coluna "espécie" do CSV/XLSX baixado, valor cru (`canino`, `suino`) | **Fora** (D6; arquivo que o usuário baixa e pode alimentar planilhas; sai como candidata B-105) |
| `api/laudos/[id]/results-local/route.ts:167` e `api/lab/pacientes/[petId]/exames-manuais/route.ts:103` → `lib/lab/local-extraction/reviewed-result.ts:178,195` | gravam `paciente.especie = pet.especie` **dentro do resultado do laudo** (JSON gravado); `lib/lab/reference-values.ts:79-87` lê esse texto para escolher a referência canina/felina | **Fora, e não pode mudar**: alterar o texto gravado mexeria em dado clínico já emitido e na escolha da referência |
| `supabase/functions/parse-laudo/index.ts:248-254` | `especie` extraída do PDF pela IA, texto livre do laudo | Fora (não é o enum) |
| `components/ferramentas/lab-free/*` (`FreeDashboard.tsx:86`, `FreePatientForm.tsx:173`, `FreePatientList.tsx:32`) | Lab Free: outra lista (inclui Ovino e Caprino), já com acento, dados em `localStorage` do navegador | Fora (outro domínio; outra lista **não** deve ser unificada) |
| `ferramentas/*` (dieta, peso, eletrólitos, fluidoterapia), `marketing/ProductDemo.tsx:71-87` | `cão`/`gato` das calculadoras; "especie" do demo é raça | Fora |
| Portal (`src/app/portal`), e-mail, cron | `grep especie` nesses caminhos: nenhuma ocorrência | Não há ponto a mudar |
| PDF e laudo gravado | o PDF original do laudo é o arquivo enviado (`laudos_pdf`), não é gerado do `pets.especie`; a espécie dentro do resultado gravado está na linha dos `results-local`/`exames-manuais` acima | **Fora de escopo, e mudar ali alteraria documento já emitido**: não mexer |

### 3. A suíte de hoje, e o que quebra com a mudança (protótipo em cópia)

Protótipo descartável em `copy/` (módulo de 9 linhas + trocas nas 4 telas + `aria-hidden`): `tsc --noEmit` saída 0, `eslint` das telas e do módulo sem erro.

- **Base** `9fdbaf9` (`base/`, `node scripts/run-unit-tests.mjs`): **2030/2030**, "Piso de cobertura: OK."; `src/lib/**` 89/95 arquivos, **94,93 / 94,36 / 95,03** contra o piso 93/92/92; `src/app/api/**` 93,92 / 91,64 / 95,12 contra 91/84/94.
- **Protótipo** (`proto-test.out`, mais 10 testes meus no módulo): 2040 testes, **5 falham, exatamente estes**: (1) `AC5: o selo da lista não tem capitalize; a coluna Espécie continua com capitalize` (`guardrails/status-paciente.test.ts`); (2) `guardrail: a linha do cartão da ficha do tutor é a espécie num <span> e formatResumoPetDetalhes, sem condição sobre a idade`; (3) `guardrail: a linha do cabeçalho do paciente tem capitalize só na espécie`; (4) `guardrail: na ficha do tutor, capitalize só em elemento com {pet.especie} (1)`; (5) `guardrail: na página do paciente, capitalize só em elemento com {pet.especie} (2)` (os quatro últimos em `paciente-form-idade-exibicao.test.ts`). Nenhum outro teste (`ui-e-textos`, `leitura-local-erros`, os do módulo de status) mudou de resultado.
- **Cobertura:** `src/lib/**` passa a 90/96 arquivos, 94,93 / 94,37 / 95,03 (o arquivo novo tem 100/100/100 com 9 casos); o piso **não muda** e `web/tests/coverage-floor.json` **não é tocado**. As telas ficam fora de `src/lib/**` e de `src/app/api/**`, então o piso delas é o mesmo de hoje.

## Valor

O dono vê "Suíno" e "Réptil" certos em todo o `/lab`, e a lista de espécies do cadastro e a do resto das telas deixam de poder divergir (hoje são duas escritas à mão). O texto do `aria-label` errado deixa de ser lido. Guardrails novos impedem a volta do `capitalize` sobre dado do banco no `/lab` (fecha TEST-LF14-01).

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1 a D8)

**Módulo puro `web/src/lib/lab/especie-paciente.ts`** (o mesmo padrão e a mesma pasta do `status-paciente.ts` da `LAB-FIX-014`; sem import e sem diretiva `'use client'`, para entrar no grafo do servidor e do cliente):

```ts
export type EspeciePaciente = 'canino' | 'felino' | 'equino' | 'bovino' | 'suino' | 'ave' | 'roedor' | 'reptil' | 'outro'

// Ordem = a da lista do formulário (e a do enum). `completo` é o rótulo do formulário; `curto` é o de leitura.
export const ESPECIE_PACIENTE_ROTULOS: Readonly<Record<EspeciePaciente, { curto: string; completo: string }>>

export const ESPECIES_PACIENTE: ReadonlyArray<{ value: EspeciePaciente; label: string }>  // `label` = `completo`; alimenta o <select>

export function especieLabel(valor: string | null | undefined): string                    // `curto`
```

**Rótulo curto × rótulo do formulário (D2, recomendado: curto nas telas de leitura, completo só no formulário).** O formulário precisa explicar "Canino (Cão)" e "Suíno (Porco)" porque quem cadastra escolhe numa lista; numa linha de resumo ("Suíno (Porco) · SRD · 3 anos") o parêntese só polui, e na coluna da lista estreita. Hoje as telas já mostram só a primeira palavra ("Canino"), então **curto** é o que o usuário já vê, só que correto. "Dados clínicos" (`:389`) é um campo isolado e poderia mostrar o `completo`; recomendo **curto também**, para uma espécie ter um único texto fora do cadastro (alternativa na D2).

**Rótulos (extraídos da lista do formulário, nada inventado):** o `curto` é o rótulo do formulário sem o parêntese; o `completo` é o do formulário, caractere a caractere. Tabela no "Texto exato proposto".

**Valor fora do enum, vazio ou ausente (D3).** Hoje um valor antigo fora do enum (dado gravado antes da validação da RPC, `20261202120300`; nada se sabe da produção, ver "Não conferido") passa pelo `capitalize` e sai com a inicial maiúscula (ex.: `cão` → "Cão"). Para **não regredir** isso, recomendo: texto como veio, **só com a primeira letra maiúscula** (a primeira do texto, não de cada palavra), e `—` (travessão) para `null`, vazio ou só espaços; a consulta ao mapa por `Object.hasOwn` (para `constructor`, `__proto__`, `toString` não acharem membro herdado, o mesmo cuidado de `statusPaciente`). Alternativa B (D3): devolver exatamente como veio, igual ao `statusLabel`; é mais simples, mas um `cão` antigo passaria a sair "cão".

**Onde cada tela usa.**
- Lista `:186`, cartão `:200`, cabeçalho `:227`, "Dados clínicos" `:389` e laudos `:137`: `{especieLabel(pet.especie)}`; sai o `capitalize` e, no cartão e no cabeçalho, o `<span>` que só existia para conter o `capitalize` (a cauda `formatResumoPetDetalhes` continua; `formatResumoPet` e `formatResumoPetDetalhes` não mudam, só o comentário de `lib/forms/paciente-form.ts:63-67`, que cita o `capitalize`, é atualizado).
- `ManualExamForm`: **o rótulo é aplicado dentro do componente**, em `:229` (`petSpecies ? \` (${especieLabel(petSpecies)})\``), e as duas chamadas `petSpecies={pet.especie}` ficam **iguais**. Motivo medido: elas são travadas literalmente por `tests/unit/guardrails/leitura-local-erros.test.ts:902,1135-1197` e `ui-e-textos.test.ts:588` (dezenas de mutantes escritos sobre esse texto); mudar a chamada obrigaria a reescrever esses guardrails sem ganho.
- `PacienteForm.tsx`: `const especies = [...]` sai; `<select>` lê `ESPECIES_PACIENTE`.
- Emoji: cartão do tutor `role="img" aria-label={pet.especie}` vira `aria-hidden="true"` (o texto da espécie está logo ao lado, D5); `<div>` do emoji do cabeçalho do paciente ganha `aria-hidden="true"`. Os mapas de emoji não mudam.

**Forma do teste.** (a) Teste do módulo com os nove valores e o esperado escrito à mão (acento por escape `\u`), para `curto` e `completo`, mais valor desconhecido, vazio, `null`, `undefined`, `constructor`/`__proto__`. (b) Guardrail de fonte (padrão de `guardrails/status-paciente.test.ts`, sem importar `src/`): as chaves do mapa são iguais, na ordem, aos enums de `api/pets/route.ts`, `api/pets/[id]/route.ts` e da função SQL `pet_payload_especie`; o formulário importa `ESPECIES_PACIENTE`; nenhum `capitalize` sobre espécie e nenhum `{pet.especie}` como texto nas telas; o rótulo `completo`/`curto` só existe como literal no módulo (com decodificação de `\uXXXX`, TEST-LF14-02). (c) Reescrever os 5 testes da seção 3.

**Efeito no piso de cobertura.** Arquivo novo em `src/lib/**`, 100% próprio com o teste do módulo (medido no protótipo: 94,93 / 94,37 / 95,03, folga de 1,93, 2,37 e 3,03 pontos); `src/app/api/**` intocado; **`web/tests/coverage-floor.json` não muda**.

### Limites declarados

1. O mapa cobre os 9 valores do enum de hoje. Um décimo valor no enum exige mudar o enum (API, SQL) **e** o mapa; o guardrail (b) acusa a divergência, não a conserta.
2. Não decide "Canino" × "Cão" (D1): a story preserva o primeiro termo do rótulo do formulário. Trocar depois é editar uma string e o esperado do teste.
3. `especieLabel` só devolve texto; **não** é usado em nada que grave dado, escolha referência clínica (`reference-values.ts`) ou monte arquivo exportado.
4. A regra de maiúscula do valor desconhecido (primeira letra do texto) **não** reproduz o `capitalize` do CSS para texto de várias palavras ("cão de guarda" saía "Cão De Guarda"); é diferença declarada e provavelmente irrelevante (D3).
5. Não faz nenhuma consulta ao banco; não há dado de produção visto.

## Texto exato proposto (muda o que o usuário lê)

Rótulo de leitura (`curto`), em português simples e igual ao primeiro termo do formulário:

| Valor | Antes (telas do `/lab`) | Depois (`curto`) | `completo` (formulário; não muda) |
|---|---|---|---|
| `canino` | Canino | Canino | Canino (Cão) |
| `felino` | Felino | Felino | Felino (Gato) |
| `equino` | Equino | Equino | Equino (Cavalo) |
| `bovino` | Bovino | Bovino | Bovino (Boi/Vaca) |
| `suino` | Suino | **Suíno** | Suíno (Porco) |
| `ave` | Ave | Ave | Ave |
| `roedor` | Roedor | Roedor | Roedor |
| `reptil` | Reptil | **Réptil** | Réptil |
| `outro` | Outro | Outro | Outro |

Mudam, portanto: nos dois pontos que hoje mostram minúscula crua (`laudos/page.tsx:137` e `ManualExamForm.tsx:229`), os nove textos ganham inicial maiúscula ("canino" → "Canino"); e em todos os pontos, "Suino" vira "Suíno" e "Reptil" vira "Réptil". Desaparece o "capitalize" do CSS. **Nenhuma outra frase da tela muda.** O aviso do lançamento manual passa a ler, por exemplo: "Digite valores diretamente na planilha evolutiva (Suíno), sem upload de arquivo e sem consumo de cota de IA." Se a D1 trocar para "Cão" e "Gato", só os dois primeiros textos mudam.

## Critérios de Aceitação

Todos testáveis no `npm test` (sem E2E). Escapes `\u` no que for acento dentro de testes; sem caractere invisível literal (AC12).

1. **Módulo e mapa.** Existe `web/src/lib/lab/especie-paciente.ts` com `ESPECIE_PACIENTE_ROTULOS`, `ESPECIES_PACIENTE` e `especieLabel`; sem `import` e sem `'use client'`/`'use server'`. O teste do módulo cobre os **9 valores** do enum com o `curto` e o `completo` escritos à mão (tabela acima); a lista `ESPECIES_PACIENTE` tem 9 itens, na ordem do formulário de hoje, com `value` igual ao enum e `label` igual ao `completo`.
2. **Valor fora do mapa.** `especieLabel` devolve: `null`, `undefined`, `''` e `'  '` → `—` (travessão, `—`); `'constructor'`, `'__proto__'`, `'toString'`, `'hasOwnProperty'` → o próprio texto com a inicial maiúscula (`Constructor`, `__proto__`, `ToString`, `HasOwnProperty`), **nunca** membro herdado; o valor antigo `cão` → `Cão`; `outra espécie` → `Outra espécie` (só a primeira letra do texto, não a de cada palavra; D3 do `@po`); `Suino` → `Suino`. Sem `trim` do valor. Sem lançar para nenhum `string`, `null` ou `undefined`.
3. **Uma lista só, igual à API e ao SQL.** Guardrail de fonte: as chaves de `ESPECIE_PACIENTE_ROTULOS`, na ordem, são iguais ao `new Set([...])` `ESPECIES` de `api/pets/route.ts` e de `api/pets/[id]/route.ts` e à lista `NOT IN (...)` do corpo de `CREATE [OR REPLACE] FUNCTION private.pet_payload_especie` (uma única definição em todas as migrations; o teste acusa se aparecer outra). **Âncora no nome da função, não em `v_especie NOT IN`:** `20260823000300_pdf_lifecycle_and_populate.sql:114` tem outro `v_especie NOT IN ('canino', 'felino')` (normalização da referência, outro conceito) e um regex solto acha duas (medido pelo `@po`); a mensagem do erro diz o que atualizar junto (padrão `ATUALIZAR_JUNTOS` do guardrail de status). **O enum das rotas e o SQL não são alterados** (`git diff` sem `api/`, sem `supabase/`).
4. **Formulário.** `PacienteForm.tsx` importa `ESPECIES_PACIENTE` de `@/lib/lab/especie-paciente` e monta as `<option>` dele (`value={e.value}` e `{e.label}`); não existe mais `const especies`. Os `value` enviados à API são exatamente os 9 de hoje (o campo `especie` do corpo do `POST` não muda).
5. **Telas desenham o rótulo.** Em `lab/pacientes/page.tsx`, `lab/tutores/[id]/page.tsx`, `lab/pacientes/[petId]/page.tsx` (dois pontos) e `lab/pacientes/[petId]/laudos/page.tsx`, a espécie sai por `especieLabel(pet.especie)` importado de `@/lib/lab/especie-paciente`; nenhum `{pet.especie}` como texto (filho de elemento) sobra em `web/src/app/lab/**`. As únicas ocorrências de `pet.especie` são o argumento de `especieLabel`, o índice dos mapas de emoji (`ESPECIE_EMOJI[pet.especie]`, que fica), a consulta (`select`), o tipo e `petSpecies={pet.especie}` / `especie={pet.especie}` passados como prop. Cada ponto é conferido por trecho exato (elemento, classe e expressão), com a contagem de `especieLabel(` por arquivo (lista 1, cartão 1, ficha 2, laudos 1); fora do módulo e do formulário, nenhum arquivo de `web/src/app/lab/**` ou `web/src/components/lab/**` usa `ESPECIE_PACIENTE_ROTULOS`, `ESPECIES_PACIENTE`, `.completo` ou `.curto` (o rótulo do formulário não entra numa tela de leitura por atalho).
6. **`ManualExamForm`.** O aviso usa `especieLabel(petSpecies)`; as duas chamadas `petSpecies={pet.especie}` ficam **byte a byte** como estão, e o guardrail novo trava **as duas** (os de hoje só travam a da tela de laudos: `leitura-local-erros.test.ts:900-912` e `ui-e-textos.test.ts:588` leem `laudos/page.tsx`; a da ficha, `pacientes/[petId]/page.tsx:378`, não tem trava hoje, medido pelo `@po`). Os guardrails de `leitura-local-erros.test.ts` e `ui-e-textos.test.ts` seguem verdes sem edição.
7. **Sem `capitalize` no `/lab` (TEST-LF14-01).** Nenhum arquivo em `web/src/app/lab/**` nem em `web/src/components/lab/**` contém a classe `capitalize` (medido: hoje 3 arquivos, 4 ocorrências, todas na espécie). Isto cobre também o `<td>` pai do selo de status da lista (`:185`-`:195`), que a `LAB-FIX-014` deixou sem guardrail: a classe `capitalize` em qualquer `<td>`, `<tr>` ou `<table>` da lista reprova. O teste de AC5 da `LAB-FIX-014` (`status-paciente.test.ts:146-152`) é reescrito para afirmar **o contrário** (a coluna Espécie sem `capitalize`, com `{especieLabel(pet.especie)}`).
8. **Rótulos como literal só no módulo (TEST-LF14-02).** **Espécie:** os textos "Canino (Cão)", "Felino (Gato)", "Equino (Cavalo)", "Bovino (Boi/Vaca)", "Suíno (Porco)", "Suíno" e "Réptil" só aparecem (como trecho de texto, não só como literal entre aspas) no módulo; a varredura de `web/src` **decodifica escapes `\uXXXX` e `\u{...}`, entidades HTML de JSX (`&#NNN;`, `&#xHH;`, `&iacute;`, `&eacute;`, `&atilde;`) e normaliza para NFC** antes de procurar. **Exceção nomeada:** "Réptil" existe hoje em três arquivos do Lab Free (`components/ferramentas/lab-free/FreePatientForm.tsx:173`, `FreePatientList.tsx:32`, `FreeDashboard.tsx:86`; outra lista, fora de escopo), e a varredura sem exceção nasce vermelha (medido pelo `@po`); a exceção é só "Réptil" e só em `components/ferramentas/lab-free/`, e o teste confere que ela ainda existe (padrão do `AC4 a` de status). **Status:** o `AC4 c` é reforçado com a mesma decodificação e NFC, mas **continua procurando o literal entre aspas** (`'Em tratamento'`, `'Óbito'`): "Óbito" aparece legitimamente como trecho em `pacientes/[petId]/page.tsx:243` ("Óbito registrado") e em `TutorPetActions.tsx:143`, e uma busca por trecho nasceria vermelha. Uma cópia do mapa com outro nome e rótulos em escape reprova nos dois (Q15 da `LAB-FIX-014`).
9. **Emoji decorativo.** Na ficha do tutor o `<span>` do emoji tem `aria-hidden="true"` e **não** tem `role="img"` nem `aria-label`; no cabeçalho da ficha do paciente o `<div>` do emoji tem `aria-hidden="true"`. Nenhum `aria-label={pet.especie}` em `web/src`. (Se a D5 for a alternativa B, `aria-label={especieLabel(pet.especie)}` e `role="img"`.)
10. **O que fica de fora não muda.** `git diff` contra `9fdbaf9` não toca: `web/src/app/api/**`, `web/src/lib/lab/export-*.ts`, `web/src/lib/lab/reference-values.ts`, `web/src/lib/lab/local-extraction/**`, `web/src/components/ferramentas/**`, `supabase/**`, `.github/**`, `web/tests/coverage-floor.json`. As rotas `results-local` e `exames-manuais` continuam gravando o `pet.especie` cru no resultado do laudo (um teste existente ou um guardrail novo de uma linha confirma que `especie: pet.especie`/`species: pet.especie` continua nelas).
11. **Testes existentes reescritos, não apagados.** Os 5 testes da seção 3 são reescritos para o desenho novo (resumo do cartão e do cabeçalho com `{especieLabel(pet.especie)}` e a cauda `formatResumoPetDetalhes` ou a de raça/idade/peso de hoje, sem `capitalize`; contagem de `capitalize` 0 nas duas telas); o total de testes não cai em relação à base do rebase (2030 em `9fdbaf9`; o `main` em `47b1831` acrescenta testes, e a conta é refeita sobre ele). Nenhum `skip`, `only` ou `todo`.
12. **Gate e higiene.** `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK." com `src/lib/**` e `src/app/api/**` acima do piso (93/92/92 e 91/84/94); `check:migrations` sem mudança. Em todos os arquivos tocados, nenhum caractere de controle nem invisível (faixas C0 e C1, espaços e marcas de largura zero, BOM, seletores de variação), conferido por `rg -nP`; não ASCII em testes só por escape `\u`; dados sintéticos, sem PII, nenhum `console.*` novo.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um, um por vez, em cópia fora da árvore; todos devem deixar o `npm test` vermelho (ou declarar equivalente com a prova).

| # | Mutação | Quem mata |
|---|---|---|
| M1 | `suino.curto` volta a `'Suino'` | AC1 (esperado com `í`) |
| M2 | `reptil.curto` volta a `'Reptil'` | AC1 |
| M3 | `suino.completo` sem o parêntese ou `reptil.completo` sem acento | AC1 |
| M4 | trocar dois rótulos (`canino` ↔ `felino`) | AC1 |
| M5 | remover uma chave (8 espécies) ou acrescentar uma décima | AC1, AC3 |
| M6 | trocar a ordem de `ESPECIES_PACIENTE` | AC1, AC3 |
| M7 | `Object.hasOwn(...)` trocado por `in` ou por `valor in ESPECIE_PACIENTE_ROTULOS` | AC2 (`constructor`, `__proto__`, `toString`) |
| M8 | desconhecido devolve `''` em vez de `—`, ou `null` lança | AC2 |
| M9 | desconhecido sem a inicial maiúscula (`cão` → `cão`), se a D3 for A | AC2 |
| M10 | enum de `api/pets/route.ts` ou de `[id]/route.ts` com um valor a mais, ou o SQL com um a menos (em cópia) | AC3 |
| M11 | `PacienteForm.tsx` volta a ter `const especies = [...]` própria com um rótulo diferente | AC4 |
| M12 | `<option value={e.label}>` em vez de `e.value` (grava o rótulo no banco) | AC4 |
| M13 | `capitalize` de volta em `pacientes/page.tsx:186` (e na linha do selo, `<td>` pai) | AC7 |
| M14 | `{pet.especie}` cru de volta em `tutores/[id]/page.tsx`, `[petId]/page.tsx` (resumo ou "Dados clínicos") ou `laudos/page.tsx` | AC5 |
| M15 | `especieLabel` esquecido só no "Dados clínicos" (`:389`) | AC5 |
| M16 | `ManualExamForm` sem `especieLabel` (volta "suino") | AC6 (teste de fonte do componente) |
| M17 | `petSpecies={pet.especie}` alterado para `petSpecies={especieLabel(pet.especie)}` em uma das duas telas (rótulo duas vezes, ou chamada fora do guardrail) | AC6 |
| M18 | cópia do mapa em outro arquivo com outro nome e rótulos em escape (`Suíno`) | AC8 (Q15 da `LAB-FIX-014`) |
| M19 | `aria-label={pet.especie}` ou `role="img"` de volta no cartão do tutor; tirar o `aria-hidden` do cabeçalho | AC9 |
| M20 | `especieLabel` aplicado também em `export-csv.ts` ou em `results-local` (grava rótulo no resultado do laudo) | AC10 |
| M21 | reescrita do guardrail de espécie para só contar `capitalize` em `{pet.especie}` (e deixar `capitalize` solto em outro elemento) | AC7 (varredura do arquivo inteiro) |
| M22 | rótulo em entidade HTML no JSX (`Su&iacute;no`) | AC8 (acrescentado pelo `@po`) |
| M23 | rótulo em forma decomposta por escape (`Sui\u0301no`) | AC8 (NFC) |
| M24 | `petSpecies={especieLabel(pet.especie)}` só na ficha (`pacientes/[petId]/page.tsx:378`), que os guardrails de hoje não travam | AC5 (contagem) e AC6 (trava das duas chamadas) |
| M25 | `capitalize` por `style={{ textTransform: 'capitalize' }}` na coluna da lista | AC7 (a palavra `capitalize` em qualquer forma) |
| M26 | `'use client'` no módulo | AC1 |
| M27 | `especieLabel(pet.raca)` no lugar de `especieLabel(pet.especie)` num ponto | AC5 (trecho exato) |
| M28 | tela de leitura usando `ESPECIE_PACIENTE_ROTULOS[...].completo` direto (rótulo do formulário fora do formulário) | AC5 |
| M29 | desconhecido com inicial maiúscula em cada palavra (`outra espécie` → `Outra Espécie`) | AC2 |

## Tarefas (TDD)

- [x] **T1 (vermelho do módulo).** Criar `web/tests/unit/especie-paciente.test.ts`: 9 valores com `curto` e `completo` à mão, ordem, desconhecido, vazio, `null`, `undefined`, membros herdados. Rodar: vermelho (módulo ausente). Registrar a contagem.
- [x] **T2 (módulo).** Criar `web/src/lib/lab/especie-paciente.ts` com cabeçalho no padrão do `status-paciente.ts` (lugar do enum, lista de arquivos a atualizar junto). Verde do T1.
- [x] **T3 (vermelho do guardrail).** Criar `web/tests/unit/guardrails/especie-paciente.test.ts` (padrão do `guardrails/status-paciente.test.ts`, sem importar `src/`; **abre com o cabeçalho de "não executa código"** das quatro primeiras linhas dos guardrails, senão `guardrails/guardrails-sem-import.test.ts` AC6 reprova, medido pelo `@po`): AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10. Rodar: vermelho nas telas ainda não migradas.
- [x] **T4 (telas e formulário).** `PacienteForm.tsx`, `pacientes/page.tsx`, `tutores/[id]/page.tsx`, `pacientes/[petId]/page.tsx`, `pacientes/[petId]/laudos/page.tsx`, `ManualExamForm.tsx`: só o que os ACs 4 a 9 pedem; atualizar o comentário de `lib/forms/paciente-form.ts:63-67`. Nenhuma outra linha.
- [x] **T4b (rebase).** Rebasear sobre o `main` (`47b1831` ou posterior). Conferido pelo `@po`: o `main` mexe em `PacienteForm.tsx` (import de `isMutationRefusedBeforeWrite` e a condição da trava, REL-FIX-046) e em `TutorPetActions.tsx`, longe das linhas desta story; o teste novo `cadastro-autorizacao-indisponivel.test.ts` não lê espécie nem `capitalize`.
- [x] **T5 (reescrever os 5 testes).** `guardrails/status-paciente.test.ts` (AC5 da `LAB-FIX-014`; reforço do `AC4 c`, TEST-LF14-01 e 02) e `paciente-form-idade-exibicao.test.ts` (4 testes), AC11. Verde.
- [x] **T6 (mutantes).** M1 a M29, um por vez, em cópia (`git archive`), `cmp` igual e `git status --porcelain` limpo depois de cada um; anotar `falhas/testes`; equivalentes com prova.
- [x] **T7 (gate).** Raiz: `npm run lint`, `npm run typecheck`, `npm test` (piso OK), `npm run check:migrations`; `rg -nP` de invisíveis (AC12); `git diff -U0 9fdbaf9 --stat` só nos arquivos da File List.
- [x] **T8 (registro).** Preencher Dev Agent Record e File List; `@qa` faz o gate. **Sem commit nem push pelo `@sm`.**

## Riscos

1. **Valor antigo fora do enum com outro texto** (dado anterior à validação da RPC). Sai com a inicial maiúscula (D3 A), como hoje; **não conferido em produção** (ver abaixo). Risco: baixo; efeito, só visual.
2. **Os 5 testes reescritos podem perder força** se o `@dev` só afrouxar o regex. Mitigação: AC7 e AC11 e os mutantes M13, M14, M15, M21 (precisam morrer com o teste novo, não só com o velho).
3. **`ManualExamForm` guardrails.** Tocar a chamada `petSpecies={pet.especie}` quebra dezenas de mutantes de `leitura-local-erros.test.ts`; AC6 proíbe.
4. **Confundir rótulo com valor.** `<option value={label}>` gravaria texto com acento no banco, e a API/RPC recusariam (400). M12 e o AC4 cobrem.
5. **Texto no resultado do laudo.** `especieLabel` aplicado em `results-local` ou `exames-manuais` alteraria dado clínico gravado e a escolha de referência (`resolveReferenceSpecies`); AC10 e M20.
6. **Coincidência de nome com Lab Free.** O Lab Free tem lista própria (Ovino, Caprino) e rótulos já acentuados; unificar quebraria `localStorage`. Fora de escopo.
7. **Estimativa.** 0,5 d da linha; o trabalho de teste (reescrever 5, 21 mutantes) pesa mais que o de código.

## Fora de escopo

- Exportação CSV/XLSX (coluna "espécie" com valor cru) e qualquer arquivo que o usuário baixa (D6; candidata a **B-105**, texto abaixo).
- Resultado do laudo gravado (`paciente.especie` em `results-local` e `exames-manuais`), `reference-values.ts`, PDF e laudos já emitidos.
- Lab Free, calculadoras de `/ferramentas`, `ProductDemo`, `parse-laudo`.
- Os dois mapas de emoji locais (`tutores/[id]/page.tsx:29-33`, `pacientes/[petId]/page.tsx:66-70`): sem mudar nem unificar.
- Enum da API, função SQL, migrations, `check` do banco, formato do `POST` e do `PATCH` de `/api/pets`.
- Trocar "Canino"/"Felino" por "Cão"/"Gato" (D1), a menos que o `@po` decida.
- Cor do selo de status, texto "Alta" e as perguntas ao dono da `LAB-FIX-014` (continuam na B-46).

## Não conferido

- **Navegador.** A reprodução da seção 1 simula o `capitalize` em JS; **não** abri o `/lab` em navegador nem renderizei as páginas (são componentes de servidor com consulta ao Supabase). Conferir na tela, com o dono (A-09): lista, ficha do paciente, ficha do tutor, tela de laudos e aviso do lançamento manual, com um paciente suíno e um réptil; e com leitor de tela (o emoji não deve ser lido).
- **Produção.** Não vi nenhum dado de produção (agentes não têm credencial; invariante 6). Falta saber se existem `pets.especie` fora dos 9 valores. Pedido ao dono, **somente leitura, sem PII**: `select especie, count(*) from public.pets group by 1 order by 2 desc;` pelo caminho do runbook ativo. A resposta só decide a D3 (nada trava a implementação).
- **Texto de várias palavras** em valor antigo (comportamento do CSS `capitalize` em palavra após hífen ou espaço) não foi medido em navegador (limite 4).
- **CI do PR**, "E2E Public" e "E2E Smoke" e a condição do Vercel (B-62): só depois do push, pelo `@devops`.

## Conferência em navegador e em produção (o que o dono precisa fazer)

1. Depois do merge e do deploy aceito (B-62: o deploy pode estar limitado), abrir `/lab/pacientes`, uma ficha de paciente suíno e uma de réptil, a ficha do tutor e `/lab/pacientes/<id>/laudos`; conferir "Suíno" e "Réptil" com acento e os outros sete sem mudança.
2. Rodar a consulta de leitura da seção anterior e informar se há espécie fora dos 9 valores.
3. Nada a rodar no banco; nenhuma migration.

## Invariantes respeitados

1. Migrations append-only: nenhuma migration nova nem editada; `check:migrations` sem mudança.
2. Tenancy: nenhuma consulta nova nem mudança de `select`/`clinic_id`; só texto de exibição.
3. Service role: não tocado; módulo puro, seguro no cliente.
4. Cron: não tocado.
5. Calculadoras: não tocadas.
6. Produção: nada rodado; a consulta de leitura vai ao dono pelo runbook ativo.
7. Sem PII: texto de espécie não é dado pessoal; testes com valores sintéticos; nenhum log novo.

Constitution: Artigo III (story antes do código), IV (nenhum rótulo inventado: todos vêm da lista do formulário), V (gate) e VI (imports absolutos `@/lib/...`).

## File List (prevista)

- `web/src/lib/lab/especie-paciente.ts` (novo)
- `web/src/app/lab/pacientes/novo/PacienteForm.tsx` (lista passa a vir do módulo)
- `web/src/app/lab/pacientes/page.tsx` (`:186`)
- `web/src/app/lab/tutores/[id]/page.tsx` (`:189`, `:200`)
- `web/src/app/lab/pacientes/[petId]/page.tsx` (`:215-218`, `:227`, `:389`)
- `web/src/app/lab/pacientes/[petId]/laudos/page.tsx` (`:137`)
- `web/src/components/lab/ManualExamForm.tsx` (`:229`)
- `web/src/lib/forms/paciente-form.ts` (só o comentário `:63-67`)
- `web/tests/unit/especie-paciente.test.ts` (novo)
- `web/tests/unit/guardrails/especie-paciente.test.ts` (novo)
- `web/tests/unit/guardrails/status-paciente.test.ts` (AC5 reescrito; reforço do `AC4 c`)
- `web/tests/unit/paciente-form-idade-exibicao.test.ts` (4 testes reescritos)
- `docs/stories/REL-FIX-050.rotulo-unico-de-especie-no-lab.md` (esta story)

Fora da File List e **sem diff**: `web/src/app/api/**`, `supabase/**`, `.github/**`, `web/tests/coverage-floor.json`, `.aiox-core/**`, `docs/plano-conclusao-2026-12.md` (o fechamento do B-47 é do `@po`/`@devops` depois).

## Divergências entre a linha B-47 e o código (conferidas em `9fdbaf9`)

1. **Estimativa:** a linha B-47 diz **0,5 d**; o briefing dizia 0,25 d (que é a da B-46). Esta story usa 0,5 d.
2. **Números de linha defasados:** enum em `api/pets/route.ts:26` (a linha diz `:25`); lista do formulário em `PacienteForm.tsx:22-32` (diz `:21-31`); `pacientes/page.tsx:186` (diz `:185`); emoji do cabeçalho em `pacientes/[petId]/page.tsx:215-218` (diz `:223-225`, que hoje é a linha de resumo e o status).
3. **Faltam na linha dois pontos que também desenham a espécie crua:** `pacientes/[petId]/laudos/page.tsx:137` e `ManualExamForm.tsx:229` (via `petSpecies`). Entram (D4).
4. **A linha diz "quatro lugares"** (cartão, cabeçalho, "Dados clínicos", lista); o código tem **quatro com `capitalize`** (confere) e, somados, **seis** pontos de texto mais os dois de emoji.
5. **"Decisão de produto entre 'Canino' e 'Cão'/'Gato' (a UX recomenda)":** não é decidida aqui (D1); o módulo é escrito para a troca ser de uma string.
6. A linha pede "teste do mapa com os nove valores do enum e esperado escrito à mão; guardrail de fonte sem `capitalize` sobre a espécie": ACs 1 e 7. Pede também "reforçar o guardrail do selo": AC7 (TEST-LF14-01) e AC8 (TEST-LF14-02).
7. A linha chama de "linha de resumo" o cartão e o cabeçalho; os dois usam `capitalize` num `<span>` que só existia por causa da `LAB-FIX-009` (para a raça e a idade não serem capitalizadas); some o `<span>` mas a cauda e `formatResumoPetDetalhes` ficam.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. "Canino"/"Felino" ou "Cão"/"Gato" no `curto`.** Recomendo **manter "Canino" e "Felino"** (é o termo do formulário, e é o que as telas já mostram hoje; a story só corrige acento). A UX da `LAB-FIX-009` sugeriu "Cão"/"Gato", mais natural para o tutor e para o médico; fica para o dono e o `@ux-design-expert`, e a troca é de duas strings e dois esperados do teste. Se mudar, o `completo` do formulário continua "Canino (Cão)".
- **D2. `curto` em todas as telas de leitura (recomendado) ou `completo` em "Dados clínicos".**
- **D3. Valor fora do enum:** (A, recomendado) texto como veio com a primeira letra maiúscula e `—` para vazio; (B) exatamente como veio, igual ao `statusLabel`.
- **D4. Entram `laudos/page.tsx:137` e `ManualExamForm.tsx:229`** (recomendado: sim, mesmo defeito; rótulo aplicado dentro do componente, sem tocar as chamadas) ou ficam para depois.
- **D5. Emoji:** decorativo, `aria-hidden="true"` (recomendado, o texto da espécie está ao lado) ou `aria-label={especieLabel(...)}`.
- **D6. Exportação CSV/XLSX** com a espécie crua: fica fora; abrir **B-105** se o dono quiser rótulo acentuado no arquivo (muda o conteúdo do arquivo que ele baixa).
- **D7. Estimativa 0,5 d** (a da linha) e se o reforço do selo de status (AC7 e AC8) fica nesta story (recomendado, está na linha B-47).
- **D8. Número da story e fechamento** pelo `@po` depois do gate.

### Texto proposto para o plano (proposta do `@sm`; substituída pela seção do `@po` abaixo)

`| B-105 | Exportação do `/lab` (CSV e XLSX) escreve a espécie crua do banco (`canino`, `suino`, `reptil`), sem acento nem inicial maiúscula (`web/src/app/api/lab/export/route.ts:187`, `web/src/lib/lab/export-csv.ts:45`, `web/src/lib/lab/export-xlsx.ts:60`). Usar o `especieLabel` da `REL-FIX-050` só no arquivo exportado, depois de o dono confirmar que nenhuma planilha dele depende do valor cru; **não** mudar o texto gravado no resultado do laudo (`results-local`, `exames-manuais`) nem `reference-values.ts` (origem: `REL-FIX-050`, Fora de escopo, D6) | `@sm` `@po` `@dev` `@qa` | B-47 | 0,25 d | Teste do arquivo CSV/XLSX com os nove valores e esperado à mão; `lint`, `typecheck` e `test` verdes |`

## Validação do `@po` (Pax, 2026-12-08)

Base: `local/b47` em `1bf199e` (story do `@sm` sobre `9fdbaf9`). Tudo por execução em cópia `git archive HEAD` fora da árvore (`/tmp/claude-0/s/933048846366/scratchpad/po-b47/`: `copy/`, `scripts/mut.py`, `scripts/muts.py`, `mutantes.out`, `proto-full.out`), com `web/node_modules` por link. Dados sintéticos; nada de produção.

### Checklist de 10 pontos

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título | 1 | Diz o defeito e a correção. |
| 2 | Descrição | 1 | Linguagem simples para o dono e mapa do código; reprodução refeita (abaixo). |
| 3 | ACs testáveis | 0,5 | Testáveis, mas três nasceriam errados como escritos: AC3 (âncora em `v_especie NOT IN` acha duas migrations), AC8 (varredura de `web/src` sem exceção nasce vermelha no Lab Free; sem entidade HTML) e AC6 (supõe que as duas chamadas `petSpecies` já são travadas; só a de laudos é). Corrigidos acima. |
| 4 | Escopo | 1 | Entra e fica de fora com motivo, ponto a ponto. |
| 5 | Dependências | 1 | B-21 Done; rebase sobre `47b1831` conferido (T4b). |
| 6 | Estimativa | 1 | 0,5 d, a da linha. |
| 7 | Valor | 1 | Erro de português visível em três telas; uma lista só. |
| 8 | Riscos | 1 | Inclui os de afrouxar teste e de gravar rótulo. |
| 9 | Critério de pronto | 0,5 | Gate completo; a contagem "base 2030" ficou velha com o `main` novo (AC11 corrigido). |
| 10 | Alinhamento com o plano | 1 | Divergências com a linha B-47 conferidas (abaixo). |

**Nota 9/10. GO.** Status: Ready.

### Conferido por execução

1. **O que cada ponto desenha hoje.** `repro.mjs` do `@sm` rodado de novo sobre o worktree: a tabela da seção 1 confere, valor a valor (4 pontos com `capitalize` dão "Suino" e "Reptil"; laudos, `aria-label` e `ManualExamForm` dão os nove em minúscula). Linhas de código conferidas por `grep -n`: enum em `api/pets/route.ts:26` e `[id]/route.ts:30`, SQL em `20261202120300...:457`, formulário `PacienteForm.tsx:22-32`, pontos `:186`, `:189`, `:200`, `:215-218`, `:227`, `:389`, `laudos/page.tsx:137`, `ManualExamForm.tsx:229`.
2. **Os 5 testes que quebram.** Protótipo próprio e completo (módulo, as 6 telas, formulário lendo o mapa, `ManualExamForm` com o rótulo dentro, `aria-hidden` nos dois emojis, sem o `<span>`): `tsc --noEmit` 0, `eslint` 0. Os dois arquivos de teste de hoje contra o protótipo: 61 passam e **exatamente os mesmos 5** falham (os da seção 3). Na base, os mesmos arquivos: 66/66.
3. **Reescrever é legítimo, não afrouxar.** Reescrevi os 5 em cópia: o cartão e o cabeçalho continuam com o trecho exato do JSX (mesma força; só troca `<span className="capitalize">{pet.especie}</span>` por `{especieLabel(pet.especie)}`); a regra "todo `capitalize` está na espécie, 1 e 2" vira "nenhum `capitalize` e `{especieLabel(pet.especie)}` 1 e 2 vezes" (mais forte: proíbe a classe inteira); o AC5 de status passa a afirmar a classe exata da coluna sem `capitalize` e nenhum `capitalize` na lista inteira, o que fecha o Q5 da `LAB-FIX-014` (TEST-LF14-01). Os mutantes P9 a P12 abaixo morrem nos testes reescritos, e não só nos novos.
4. **Suíte inteira do protótipo** (`node scripts/run-unit-tests.mjs`): 2043 testes, um único vermelho, `guardrails-sem-import.test.ts` AC6 (o guardrail novo sem o cabeçalho padrão; corrigido no protótipo e virou a nota do T3); `src/lib/**` 90/96, 94,93 / 94,37 / 95,04; `src/app/api/**` 93,92 / 91,64 / 95,12; "Piso de cobertura: OK.". `leitura-local-erros`, `ui-e-textos` e `status-paciente.test.ts` (módulo) verdes sem edição.
5. **Nada gravado, exportado ou de laudo muda.** `diff -rq` do protótipo contra o worktree: só as 6 telas, o formulário, o módulo e os testes; nenhum arquivo de `src/app/api/**`, `src/lib/lab/export-*`, `reference-values.ts`, `local-extraction/**` nem `supabase/**`. `results-local/route.ts:167` e `exames-manuais/route.ts:103` gravam `species: pet.especie`; `api/lab/export/route.ts:187` escreve `especie: pet.especie`; o formulário continua enviando o `value` (mutante P8).

### Mutantes do `@po` (em cópia, contra o protótipo e os testes que a story propõe)

Testes rodados por mutante: o do módulo, o guardrail novo, `guardrails/status-paciente.test.ts`, `paciente-form-idade-exibicao.test.ts`, `leitura-local-erros.test.ts`, `ui-e-textos.test.ts` e `status-paciente.test.ts`. 28 mutantes, 27 mortos, 1 vivo no protótipo (P28, coberto pelo AC1, que o protótipo não implementou).

| # | Mutação | Resultado | Quem matou |
|---|---|---|---|
| P1 | mapa sem uma espécie (`ave`) | morto | teste do módulo (2) e AC3 (o `tsc` também reprova pelo `Record`) |
| P2 | `especieLabel` devolve o `completo` (rótulo do formulário nas telas de leitura) | morto | teste do módulo |
| P3 | "Dados clínicos" com `ESPECIE_PACIENTE_ROTULOS[...].completo` direto | morto | AC5 e contagem reescrita |
| P4 | `in` no lugar de `Object.hasOwn` (`constructor`, `__proto__`, `toString`) | morto | AC2 |
| P5 | desconhecido ou vazio devolve `''` | morto | AC2 |
| P6 | desconhecido sai como veio (D3 B) | morto | AC2 (`cão` → `Cão`) |
| P7 | formulário com lista própria divergente (`Suino (Porco)`, `Reptil`) | morto | AC4 |
| P8 | `<option value={e.label}>` | morto | AC4 |
| P9 | `capitalize` mantido na coluna da lista | morto | AC5, AC7 e AC5 de status reescrito |
| P10 | `capitalize` mantido no `<dd>` de "Dados clínicos" | morto | AC5, AC7 e contagem reescrita |
| P11 | `<span className="capitalize">` mantido no cartão do tutor | morto | AC5, AC7 e dois testes reescritos |
| P12 | `capitalize` no `<td>` pai do selo de status (Q5) | morto | AC7 e AC5 de status reescrito |
| P13 | cópia do mapa em `TutorPetActions.tsx` com rótulos em escape | morto | AC8 |
| P14 | rótulo em entidade HTML (`Su&iacute;no`) | morto | AC8 com entidades (sem decodificá-las o texto não contém "Suíno"; vivo por construção, não rodado) |
| P15 | rótulo decomposto por escape (`Sui\u0301no`) | morto | AC8 (NFC) |
| P16 | `{pet.especie}` cru de volta em laudos | morto | AC5 |
| P17 | `ManualExamForm` sem `especieLabel` | morto | AC6 |
| P18 | `petSpecies={especieLabel(pet.especie)}` na ficha | morto | **só** pelo guardrail novo (AC5/AC6) e pela contagem; os guardrails de hoje não a veem |
| P19 | `role="img" aria-label={pet.especie}` de volta no cartão | morto | AC9 |
| P20 | `aria-hidden` tirado do cabeçalho | morto | AC9 |
| P21 | `especieLabel` importado em `export-csv.ts` | morto | AC10 |
| P22 | `especieLabel(pet.raca)` no cabeçalho | morto | AC5 e teste reescrito |
| P23 | enum de `[id]/route.ts` com um décimo valor | morto | AC3 |
| P24 | trocar `canino` e `felino` no `curto` | morto | teste do módulo |
| P25 | `results-local` grava valor transformado | morto | AC10 |
| P26 | `petSpecies={especieLabel(pet.especie)}` em laudos | morto | AC5, `leitura-local-erros` (2) e `ui-e-textos` |
| P27 | `capitalize` por `style` em linha | morto | AC5 e AC5 de status reescrito |
| P28 | `'use client'` no módulo | vivo no protótipo | AC1 (sem import e sem diretiva), a escrever pelo `@dev`; entra como M26 |

### Divergências entre a linha B-47 e o código

As sete do `@sm` conferem. Duas a mais, do `@po`: (8) a linha não cita a segunda chamada de `ManualExamForm` (`pacientes/[petId]/page.tsx:378`), que hoje não tem guardrail; (9) a linha não diz que o valor gravado, o enum, a exportação e o resultado do laudo **não** mudam; o texto corrigido abaixo diz.

## Decisões do `@po` (prevalecem sobre propostas e ACs acima)

- **D1. "Canino"/"Felino".** Mantidos como hoje. O plano não registra decisão do dono (`grep` em `docs/plano-conclusao-2026-12.md` e na `LAB-FIX-009`: só a recomendação da UX). **Pergunta ao dono:** "Nas telas do `/lab`, a espécie deve aparecer como 'Canino' e 'Felino' (como hoje) ou como 'Cão' e 'Gato' (recomendação da UX)?" Trocar depois é editar dois `curto` e dois esperados; o `completo` do formulário não muda. Não abre linha.
- **D2. `curto` em todas as telas de leitura, inclusive "Dados clínicos"; `completo` só no formulário.** É o texto que a tela já mostra, agora correto. O `<span>` que só existia para o `capitalize` (cartão e cabeçalho) **sai**: a linha fica `{especieLabel(pet.especie)}` seguida da cauda de hoje, e os testes reescritos fixam essa forma (o protótipo do `@sm` deixava `<span>` vazio de classe; o do `@po`, sem `<span>`, passou em tudo).
- **D3. Alternativa A**: valor fora do mapa sai como veio, com a primeira letra do texto em maiúscula, sem `trim`; `null`, `undefined`, vazio ou só espaços saem "—". Motivo: não regride o que a tela mostra hoje para um valor antigo (`cão` → "Cão"); a diferença do `capitalize` em texto de várias palavras fica declarada (limite 4) e travada pelo AC2 (`outra espécie` → `Outra espécie`, M29). Diferente do `statusLabel`, de propósito: lá o `capitalize` foi removido por estar errado; aqui ele era a única fonte da maiúscula.
- **D4. Entram** `laudos/page.tsx:137` e `ManualExamForm.tsx:229`, com o rótulo aplicado dentro do componente e as duas chamadas intocadas e travadas (AC6 corrigido).
- **D5. Emoji decorativo, `aria-hidden="true"`**, nos dois lugares; sai o `role="img"` e o `aria-label={pet.especie}` do cartão. O texto da espécie está ao lado (a própria `LAB-FIX-009`, D6, registrou a leitura duplicada).
- **D6. Exportação fora.** Abre **B-105** (texto abaixo): o arquivo baixado muda de conteúdo e pode alimentar planilhas do dono; a decisão é dele, e sem linha o achado se perde.
- **D7. 0,5 d**, e o reforço do guardrail de status (TEST-LF14-01 e TEST-LF14-02) fica nesta story, como manda a linha B-47; com a ressalva do AC8 corrigido (status continua por literal entre aspas).
- **D8. Número `REL-FIX-050` confirmado.** Fechamento da linha B-47 no plano pelo `@po` depois do gate do `@qa` e do CI; ao fechar, anotar TEST-LF14-01 e TEST-LF14-02 como resolvidos no gate da `LAB-FIX-014`.

## Texto proposto para o plano (do `@po`; substitui o do `@sm`)

Linha B-47 corrigida:

```
| B-47 | Rótulo único de espécie no `/lab` (story `REL-FIX-050`, GO 9/10 do `@po`): o enum é sem acento (`web/src/app/api/pets/route.ts:26`, `web/src/app/api/pets/[id]/route.ts:30` e a função SQL `private.pet_payload_especie`) e quatro pontos dependem do `capitalize` (`pacientes/page.tsx:186`; `tutores/[id]/page.tsx:200`, linha de resumo; `pacientes/[petId]/page.tsx:227` e `:389`, linha de resumo e "Dados clínicos"), o que desenha "Suino" e "Reptil", enquanto o formulário mostra "Suíno (Porco)" e "Réptil" (`web/src/app/lab/pacientes/novo/PacienteForm.tsx:22-32`); dois pontos desenham a espécie crua em minúscula (`pacientes/[petId]/laudos/page.tsx:137` e o aviso de `web/src/components/lab/ManualExamForm.tsx:229`, que recebe a espécie da ficha e da tela de laudos). Mapa único valor → rótulo em `web/src/lib/lab/especie-paciente.ts`: rótulo curto ("Suíno", "Réptil") nas telas de leitura e o completo só no formulário, que passa a ler o mesmo mapa; mantém "Canino" e "Felino" (pergunta ao dono: "Cão"/"Gato", recomendação da UX). No mesmo item: emoji decorativo com `aria-hidden` no cabeçalho do paciente (`pacientes/[petId]/page.tsx:215-218`) e no cartão do tutor (`tutores/[id]/page.tsx:189`, sai `aria-label={pet.especie}`) (origem: parecer de UX e D4 da `LAB-FIX-009`). Junto, reforçar o guardrail do selo de status da `LAB-FIX-014`: sem `capitalize` no `<td>` e na linha do selo (TEST-LF14-01) e escapes unicode no AC4 c (TEST-LF14-02). Não mudam: o valor gravado, o enum, a exportação (B-105) e o resultado do laudo | `@ux-design-expert` `@sm` `@po` `@dev` `@qa` | B-21 | 0,5 d | Teste do mapa com os nove valores do enum e esperado escrito à mão; guardrail de fonte sem `capitalize` no `/lab`, com o mapa igual ao enum das rotas e do SQL; os 5 testes de hoje reescritos sem perder força; `lint`, `typecheck` e `test` verdes |
```

Linha nova:

```
| B-105 | Exportação do `/lab` (CSV e XLSX) escreve a espécie crua do banco (`canino`, `suino`, `reptil`), sem acento nem inicial maiúscula (`web/src/app/api/lab/export/route.ts:187`, `web/src/lib/lab/export-csv.ts:45`, `web/src/lib/lab/export-xlsx.ts:60`). Primeiro, perguntar ao dono se alguma planilha dele depende do valor cru; se não, usar o `especieLabel` da `REL-FIX-050` só no arquivo exportado. **Não** mudar o texto gravado no resultado do laudo (`results-local`, `exames-manuais`) nem `reference-values.ts` (origem: `REL-FIX-050`, D6 do `@po`) | `@po` `@sm` `@dev` `@qa` | B-47 | 0,25 d | Decisão do dono escrita; teste do arquivo CSV e XLSX com os nove valores e esperado à mão; `lint`, `typecheck` e `test` verdes |
```

## Dev Agent Record

**Agente:** Dex (`@dev`), modelo Claude Opus 5.5 (`claude-opus-5-5`), modo YOLO com TDD. **Base:** `local/b47` rebaseada pelo orquestrador sobre o `main` `47b1831` (T4b). Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b47/` (`base-test.out`, `red.out`, `green-test.out`, `mutantes.out`, `gate-*.out`, `scripts/mut.py`, `scripts/muts.py`, `scripts/escape.py`). Dados sintéticos; nada de produção.

### Commits

| Hash | Commit |
|---|---|
| `0c77b59` | `test(lab)`: vermelho dos AC1 a AC10 e reescrita dos 5 testes do `capitalize` |
| `72a49fb` | `fix(lab)`: módulo `especie-paciente.ts`, telas, formulário, `ManualExamForm`, `aria-hidden`, comentário de `paciente-form.ts` |
| `f64ecff` | `test(lab)`: acento por escape `\u` nas linhas novas dos dois testes existentes (higiene do AC12, sem mudança de asserção) |

### Vermelho e verde

- **Base** `47b1831` (`npm test`, medido antes de mexer): **2038/2038**, "Piso de cobertura: OK.", `src/lib/**` 89/95, 94,93 / 94,37 / 95,03.
- **Vermelho** (`red.out`, só os 4 arquivos de teste, sem o módulo): 97 testes, **28 falham**: o arquivo do módulo inteiro (módulo ausente), 22 do guardrail novo (varredura, que exige o módulo; AC1, AC3 do mapa, AC4, AC5, AC6 do aviso, AC7, AC8, AC9) e os **5 reescritos** (AC5 de `status-paciente` e os 4 de `paciente-form-idade-exibicao`). Já verdes antes do código, por travarem o que não muda: SQL (AC3), as duas chamadas `petSpecies` (AC6), `text-transform`, decodificação (AC8) e AC10.
- **Verde** (`npm test` na raiz do worktree): **2085/2085** (+47: 17 do módulo, 29 do guardrail novo, 1 novo de decodificação no `AC4 c` de status; nenhum apagado, nenhum `skip`/`only`/`todo`).

### Mutantes (T6)

Um por vez, em cópia `git archive HEAD` (`72a49fb`) fora da árvore, com `git init` na cópia: depois de cada um, conteúdo restaurado conferido byte a byte e `git status --porcelain` vazio. Suíte inteira (`node --test tests/unit/**/*.test.ts`, 2085 testes) por mutante. **45 rodados, 45 mortos, nenhum vivo, nenhum equivalente.** Os da story que tinham variantes viraram mais de um (M3, M5, M6, M8, M10, M13, M14, M18, M19, M20); S1 a S3 são do reforço do `AC4 c` de status.

| # | Mutação | Falhas/testes | Quem matou |
|---|---|---|---|
| M1 | `suino.curto` = `'Suino'` | 2/2085 | módulo (mapa; `especieLabel('suino')`) |
| M2 | `reptil.curto` = `'Reptil'` | 2/2085 | módulo |
| M3a | `suino.completo` sem o parêntese | 3/2085 | módulo (mapa, lista) e AC8 (rótulo some do módulo) |
| M3b | `reptil.completo` sem acento | 2/2085 | módulo (mapa, lista) |
| M4 | `canino` ↔ `felino` | 4/2085 | módulo |
| M5a | mapa sem `ave` | 5/2085 | módulo e AC3 (mapa, duas rotas) |
| M5b | décima espécie no mapa | 5/2085 | módulo e AC3 |
| M6a | `ESPECIES_PACIENTE` em ordem inversa | 1/2085 | módulo (lista) |
| M6b | ordem do mapa trocada | 5/2085 | módulo e AC3 |
| M7 | `valor in` no lugar de `Object.hasOwn` | 2/2085 | AC2 (membros herdados) e AC1 (fonte) |
| M8a | vazio devolve `''` | 1/2085 | AC2 |
| M8b | `null` lança | 2/2085 | AC2 |
| M9 | desconhecido sem maiúscula | 3/2085 | AC2 |
| M10a | `api/pets/route.ts` com valor a mais | 1/2085 | AC3 |
| M10b | `api/pets/[id]/route.ts` com valor a mais | 1/2085 | AC3 |
| M10c | SQL sem `'outro'` | 1/2085 | AC3 (função SQL) |
| M11 | formulário com lista própria (`Suino (Porco)`) | 1/2085 | AC4 |
| M12 | `<option value={e.label}>` | 1/2085 | AC4 |
| M13a | `capitalize` de volta na coluna | 3/2085 | AC5, AC7 e AC5 de status reescrito |
| M13b | `capitalize` no `<td>` pai do selo | 2/2085 | AC7 e AC5 de status reescrito |
| M14a | `{pet.especie}` cru no cartão do tutor | 6/2085 | AC5 (trecho, contagem, importadores, usos) e 2 reescritos |
| M14b | cru no cabeçalho do paciente | 5/2085 | AC5 e 2 reescritos |
| M14c | cru em laudos | 4/2085 | AC5 |
| M15 | cru só em "Dados clínicos" | 4/2085 | AC5 e reescrito (contagem 2) |
| M16 | `ManualExamForm` sem `especieLabel` | 3/2085 | AC6 e AC5 (contagem, importadores) |
| M17 | `petSpecies={especieLabel(...)}` em laudos | 5/2085 | AC5, AC6 e 3 guardrails de hoje (`ui-e-textos`, `leitura-local-erros`) |
| M18a | cópia do mapa em arquivo novo, rótulos em escape | 1/2085 | AC8 |
| M18b | cópia em `TutorPetActions.tsx`, rótulo em escape | 1/2085 | AC8 |
| M19a | `role="img" aria-label={pet.especie}` de volta | 3/2085 | AC9 e AC5 (usos) |
| M19b | `role="img"` com `aria-hidden` | 1/2085 | AC9 |
| M19c | sem `aria-hidden` no cabeçalho | 1/2085 | AC9 |
| M20a | `especieLabel` em `export-csv.ts` | 6/2085 | AC10, AC5 (importadores) e 3 testes da exportação |
| M20b | `results-local` grava o rótulo | 7/2085 | AC10, AC5 (importadores) e 4 testes da rota |
| M21 | `capitalize` solto no `<p>` do cartão | 4/2085 | AC7 (arquivo inteiro), AC5 e 2 reescritos |
| M22 | `Su&iacute;no` em JSX (componente novo) | 1/2085 | AC8 (entidade) |
| M23 | `Sui\u0301no` (decomposto, escape) | 1/2085 | AC8 (NFC) |
| M24 | `petSpecies={especieLabel(...)}` só na ficha | 3/2085 | AC5 (contagem), AC6 e reescrito (contagem); nenhum guardrail antigo |
| M25 | `style={{ textTransform: 'capitalize' }}` | 4/2085 | AC7 (duas regras), AC5 e AC5 de status |
| M26 | `'use client'` no módulo | 1/2085 | AC1 (fonte) |
| M27 | `especieLabel(pet.raca)` no cabeçalho | 4/2085 | AC5 e 2 reescritos |
| M28 | "Dados clínicos" com `ESPECIE_PACIENTE_ROTULOS[...].completo` | 6/2085 | AC5 (trecho, atalho, usos, contagem) e 2 reescritos |
| M29 | maiúscula em cada palavra | 2/2085 | AC2 |
| S1 | `'Óbito'` fora do módulo de status | 1/2085 | `AC4 c` reforçado |
| S2 | `'O\u0301bito'` fora do módulo | 1/2085 | `AC4 c` reforçado (NFC) |
| S3 | `"&Oacute;bito"` em atributo JSX | 1/2085 | `AC4 c` reforçado (entidade) |

### Gate local (T7, raiz do worktree, `f64ecff`)

- `npm run lint`: 0 erro, 0 aviso. `npm run typecheck`: saída 0. `npm run check:migrations`: PASS, 45 arquivos, sem mudança.
- `npm test`: **2085/2085**, 124 arquivos; `src/lib/**` 90/96, **94,95 / 94,38 / 95,05** (piso 93/92/92); `src/app/api/**` 21/21, **93,92 / 91,64 / 95,12** (piso 91/84/94); **"Piso de cobertura: OK."**; `especie-paciente.ts` **100 / 100 / 100**. `web/tests/coverage-floor.json` sem diff.
- `git diff 47b1831 HEAD`: em `web/src`, só os 8 arquivos da File List; `.github`, `supabase` e `coverage-floor.json` vazios.
- AC12: `rg -nP` de controles C0/C1, espaços e marcas de largura zero, BOM, seletores de variação e tags em todos os arquivos tocados: nenhuma ocorrência. Nos testes, texto não ASCII fora de comentário só por escape `\u` (conferido por script); os comentários seguem em português acentuado, como nos testes existentes. Nenhum `console.*` novo, nenhum dado pessoal.

### Decisões e desvios

1. **[AUTO-DECISION]** `especieLabel` testa ausente/vazio antes do mapa (mesmo resultado da ordem do protótipo; os 9 valores não são vazios) e usa `toLocaleUpperCase('pt-BR')` na primeira letra; `ESPECIES_PACIENTE` é derivada do mapa (`Object.keys`), para a ordem ter uma fonte só.
2. **Guardrail ajustado no commit `fix`:** a regra "só o formulário e as cinco telas importam o módulo" procurava o texto `especie-paciente` e o nome `especieLabel` em qualquer lugar; o comentário atualizado de `paciente-form.ts` (que a T4 manda reescrever) cita `especieLabel` e reprovava. Passou a conferir o especificador do `import` e a chamada `especieLabel(`; M16, M20a e M20b seguem mortos por ela.
3. **Reforços além da letra dos ACs** (nenhum afrouxa): a lista de importadores do módulo é fechada (AC5/AC10); `pet.especie` no `/lab` só nas quatro formas permitidas (AC5); `text-transform` por `style` também reprova (AC7); a decodificação do AC8 e do `AC4 c` cobre `\xHH`, e o `AC4 c` ganhou um teste da própria decodificação (o único teste novo em arquivo existente).
4. **Commit a mais** (`f64ecff`): só troca acento literal por escape `\u` nas linhas novas dos dois arquivos de teste existentes.
5. **`main` andou durante o trabalho:** `origin/main` está em `cea530f` (B-43 e B-57, PRs #112 e #113). Nenhum arquivo da File List mudou lá; os arquivos de `web/src` que mudaram (`revisao/page.tsx`, `PdfOriginalIndisponivelAviso.tsx`, `lab-free/age.ts`, `laudo-pdf-link.ts`) não têm `capitalize`, espécie, `petSpecies` nem rótulo de status (conferido por `git show`). Rebase fica com o orquestrador / `@devops`; não rebaseei.
6. **Não feito aqui:** `next build`, conferência em navegador e com leitor de tela (ver "Não conferido"), CodeRabbit (CLI em WSL, indisponível neste ambiente) e CI do PR.

### File List (real)

- `web/src/lib/lab/especie-paciente.ts` (novo)
- `web/src/app/lab/pacientes/novo/PacienteForm.tsx`
- `web/src/app/lab/pacientes/page.tsx`
- `web/src/app/lab/tutores/[id]/page.tsx`
- `web/src/app/lab/pacientes/[petId]/page.tsx`
- `web/src/app/lab/pacientes/[petId]/laudos/page.tsx`
- `web/src/components/lab/ManualExamForm.tsx`
- `web/src/lib/forms/paciente-form.ts` (só o comentário)
- `web/tests/unit/especie-paciente.test.ts` (novo)
- `web/tests/unit/guardrails/especie-paciente.test.ts` (novo)
- `web/tests/unit/guardrails/status-paciente.test.ts`
- `web/tests/unit/paciente-form-idade-exibicao.test.ts`
- `docs/stories/REL-FIX-050.rotulo-unico-de-especie-no-lab.md`

## QA Results

**Gate do `@qa` (Quinn, 2026-12-08): PASS.** Arquivo: `docs/qa/gates/REL-FIX-050-rotulo-unico-de-especie-no-lab.yml`. Cabeça revisada `03f5936` contra a base validada `5196097` (branch rebaseada sobre o `main` `cea530f`). Evidências em `/tmp/claude-0/s/933048846366/scratchpad/qa-b47/` (não versionado). Mutações só em cópias `git archive` fora da árvore.

- **Escopo e segurança.** Em `web/src`, só os 8 arquivos da File List; `.github`, `supabase`, `coverage-floor.json`, `src/app/api`, exportação, `results-local`, `exames-manuais`, Lab Free e E2E sem diff. Nada gravado muda: o `<select>` envia os mesmos 9 valores; `species: pet.especie` e `especie: pet.especie` seguem nas rotas e na exportação. Sem consulta nova, sem PII, sem `console.` novo, nenhum caractere invisível no código e nos testes.
- **Os 5 testes reescritos.** Comparados asserção a asserção: o AC5 de status e a regra geral ficaram mais fortes (classe exata, nenhum `capitalize` no arquivo inteiro, contagens exatas, nenhum `{pet.especie}` cru); as linhas do cartão e do cabeçalho mantêm o mesmo trecho exato, só com o elemento da espécie trocado, e ganham import e contagem. As versões de antes falham exatamente nesses 5 sobre o código novo (61/66). Nenhum outro teste removido ou afrouxado; o commit de escape não muda asserção (conferido decodificando).
- **Vermelho e verde refeitos.** Testes da cabeça sobre o código de `5196097`: 28 vermelhos em 97, pelo motivo certo. Base 2086/2086; cabeça 2133/2133 (+47).
- **Mutantes.** Da story, 40 variantes de M1 a M29: todas mortas. Do `@qa`, 25: 10 mortas (inclusive o Q5 e o Q15 da `LAB-FIX-014`, o que fecha TEST-LF14-01 para `capitalize` e TEST-LF14-02), 1 equivalente provada (Q10) e 14 vivas com `npm test` 2133/2133, `lint` 0 e `typecheck` 0. Nenhuma está no código entregue e todas exigem reescrita intencional: `uppercase`/`lowercase` num ancestral ou CSS module (TEST-RF50-01), valor cru por `pet?.especie`, outra variável ou trecho guardado em comentário JSX (TEST-RF50-02), import por `.js` fora da lista fechada (TEST-RF50-03), localidade da maiúscula (TEST-RF50-04); Q3, Q7 e Q8 fora do alcance (INFO-RF50-01).
- **Gate local.** `lint` 0, `typecheck` 0, `npm test` 2133/2133, "Piso de cobertura: OK.", `src/lib/**` 94,96/94,39/95,05, `src/app/api/**` 93,92/91,64/95,12, `especie-paciente.ts` 100/100/100, `check:migrations` PASS.
- **Desvios do `@dev`.** Testes mais fortes que a letra dos ACs e commit de escape: aceitos. Guardrail que confere o especificador do `import`: aceito, mas ficou mais estreito que o anterior (TEST-RF50-03). A correção por script das conversões do Write não alcançou a story: duas marcas combinantes literais nas linhas M23 e S2 do Dev Agent Record (DOC-RF50-01, low). Hashes e contagens do Dev Agent Record são de antes do rebase (INFO-RF50-02).
- **Achados.** TEST-RF50-01 a TEST-RF50-04 e DOC-RF50-01 são low e não bloqueiam; texto da linha opcional B-106 no gate.
- **Condições.** COND-RF50-01: CI do PR verde na cabeça mesclada. COND-RF50-02: o dono confere em navegador (lista em tela larga, fichas do paciente e do tutor, tela de laudos, aviso do lançamento manual, tema claro e escuro) e com leitor de tela (emoji não lido, espécie lida uma vez com acento); não bloqueia o merge. Pergunta da D1 ("Canino"/"Felino" ou "Cão"/"Gato") segue com o dono.
- **Não executado.** CI e E2E, navegador e leitor de tela, `next build`, `check:predeploy`, produção, suíte inteira para os mutantes já mortos no subconjunto do tema, CodeRabbit (indisponível neste ambiente).

Status segue **Ready for Review**; Done só depois do merge, com COND-RF50-01 cumprida.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir do item B-47: reprodução por execução (9 valores × 7 pontos; "Suino" e "Reptil" nos 4 pontos com `capitalize`, minúscula crua em 3), mapa dos pontos que mostram espécie e quais entram, protótipo em cópia (5 testes existentes quebram, lib 94,93 / 94,37 / 95,03, `tsc` e `eslint` 0), desenho com módulo `especie-paciente.ts`, 12 ACs, 21 mutantes, 8 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2 | Validação do `@po`: GO 9/10, Ready. Reprodução e os 5 testes quebrados refeitos por execução; protótipo completo com os testes propostos (2043 testes, piso OK); 28 mutantes próprios (27 mortos, 1 coberto pelo AC1). Corrigidos AC2, AC3 (âncora na função SQL), AC5, AC6 (só a chamada de laudos era travada), AC8 (exceção do Lab Free, entidades HTML, status por literal) e AC11; M22 a M29; T3 com o cabeçalho de guardrail; T4b de rebase. D1 a D8 decididas; B-47 corrigida e B-105 proposta | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementada pelo `@dev`: vermelho 28/97, verde 2085/2085 (base 2038), 45 mutantes mortos, gate local verde (lint, typecheck, test com piso OK, check:migrations); Status Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #115 mesclado (`0e81668`); CI do PR: run `48000445328` (`pull_request`, cabeça `2fb50ff`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2141 testes, `src/lib/**` 94.96%, 94.41% e 95.06% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48001479026` (`push`, `0e81668`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2141 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (06:20 UTC), sem publicação; **produção segue em `6e867d3`, sem esta mudança nem as dos PRs #109 e #111 a #114**; o preview do PR #115 publicou (Ready). Plano atualizado (B-47 Concluída; linhas novas B-105 e B-106); anotação de fechamento nos gates da LAB-FIX-014 e da LAB-FIX-009. Status: Done | orquestrador (@devops) |
