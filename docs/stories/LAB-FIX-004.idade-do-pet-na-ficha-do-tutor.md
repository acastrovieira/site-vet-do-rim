# LAB-FIX-004 — Idade do pet na ficha do tutor: mostrar o filhote (0 ano e meses), ler os meses e escrever "1 ano"

**Status:** Done
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-06 · **Validação:** @po (Pax), GO 9/10, 2026-12-06
**Origem:** item B-11 de `docs/plano-conclusao-2026-12.md:71` ("Exibição da idade na ficha do tutor (`web/src/app/lab/tutores/[id]/page.tsx:200`): `pet.idade_anos ?` esconde 0 ano, os meses não são lidos e o texto sai "1 anos". Só exibição, sem gravação errada"; critério do plano: "Filhote com 0 ano e meses aparece na ficha; teste do texto exibido"). Registrado pelo @po na validação da `LAB-FIX-002` (`docs/stories/LAB-FIX-002.idade-do-paciente-so-inteiro.md`, "Fora de escopo" e "Decisões do @po" item 3). Story irmã: `LAB-FIX-002` (como a idade é gravada: anos 0–40, meses 0–11, inteiros).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,5 dia (o plano dá 0,25 dia; a diferença é a prova por mutação, o antes e depois em dois tempos e a grade de equivalência da página do paciente; ver "Decisões do @po", D8). Sem banco, sem API, sem migration, sem E2E.

## Problema

Na ficha do tutor (`/lab/tutores/[id]`), cada pet aparece num cartão com uma linha de resumo (espécie · raça · idade). A idade sai de uma expressão inline (`web/src/app/lab/tutores/[id]/page.tsx:200`):

```
{pet.idade_anos ? ` · ${pet.idade_anos} anos` : ''}
```

Três defeitos, todos de exibição (o que está gravado no banco está certo):

1. **Zero some.** `pet.idade_anos ?` é falso para 0, então um filhote com 0 ano e 4 meses fica sem idade nenhuma na ficha.
2. **Meses não são lidos.** A consulta do cartão seleciona só `idade_anos` (`page.tsx:78`) e o tipo da linha não tem a coluna de meses (`:71-74`). A coluna se chama `idade_meses` (`web/src/types/database.generated.ts:481`; a página do paciente a seleciona em `web/src/app/lab/pacientes/[petId]/page.tsx:117`). Um pet com 3 anos e 5 meses aparece como "3 anos".
3. **Plural errado.** O texto é fixo "anos": 1 ano sai "1 anos".

## Valor

A idade é dado clínico de triagem (filhote, adulto, idoso). Na ficha do tutor, o veterinário vê o pet sem idade (filhote) ou com idade imprecisa. O plano pede que o filhote apareça e que o texto exibido tenha teste.

## O que já existe (conferido no código, 2026-12-06)

**Não há formatador compartilhado de idade.** Existem quatro implementações separadas de texto de idade; nenhuma em `web/src/lib/`:

- `web/src/app/lab/pacientes/[petId]/page.tsx:201-204` (`idadeStr`, usado em `:236` e `:421`): já faz certo plural (`ano`/`anos`, `mês`/`meses`), esconde o que for 0 ou nulo, junta com " e " e devolve `null` se nada sobrar. **É o comportamento de referência** e a única das quatro com a regra completa. **Corrigido pela D10 (DOC-LF4-03):** o plural de mês não estava certo; o inline montava `mês` + `es` e escrevia "mêses". A regra de referência vale para o resto (esconder 0 ou nulo, juntar com " e ", `null` se nada sobrar); a grafia passa a "meses" com esta story.
- `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:29-34` e `web/src/app/api/laudos/[id]/results-local/route.ts:32-37`: cópias idênticas de `formatAge`, com regra diferente (mostra o 0 se não for nulo: "0 anos e 4 meses", "0 anos e 0 meses"; nulo vira cadeia vazia). O resultado é **gravado** no laudo (`paciente.idade`, `web/src/lib/lab/local-extraction/reviewed-result.ts:185`).
- `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79` (`getAge`): ferramenta pública, idade calculada a partir da data de nascimento, texto "mês(es)" literal.
- `web/src/app/lab/tutores/[id]/page.tsx:200`: o defeito desta story.

**Onde pôr o formatador.** `web/src/lib/forms/paciente-form.ts` já guarda `formatPesoKg` (`:41`), importado pelas duas páginas (`tutores/[id]/page.tsx:10`, `pacientes/[petId]/page.tsx:9`), e as leituras e limites da idade (`readIdadeAnos`, `readIdadeMeses`, `IDADE_PACIENTE`, `:54-99`). Um `formatIdadePaciente` ali reaproveita o módulo, o padrão e o import, sem criar arquivo novo.

## Pontos de `web/src` que exibem idade de pet (levantamento para o @po)

| # | Onde | O que mostra | Estado | Proposta |
|---|---|---|---|---|
| 1 | `web/src/app/lab/tutores/[id]/page.tsx:200` | ` · {anos} anos` | **Defeituoso**: esconde 0 ano, ignora meses, "1 anos" | **Entra** (B-11) |
| 2 | `web/src/app/lab/pacientes/[petId]/page.tsx:201-204`, usado em `:236` (cabeçalho) e `:421` (campo "Idade") | `idadeStr` | **Correto, exceto a grafia "mêses"** (regra completa, ver acima; correção da D10, DOC-LF4-03) | **Entra como troca de implementação** pelo formatador novo; texto idêntico (D3), exceto "mêses" que vira "meses" (D10). Sem isso o repositório passa a ter duas cópias da mesma regra |
| 3 | `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:29-34` (uso `:112`) | `formatAge` gravado em `paciente.idade` do laudo | Plural correto; mostra "0 anos", "0 anos e 0 meses"; nulo vira vazio. **Dado persistido** | **Fora** (D4) |
| 4 | `web/src/app/api/laudos/[id]/results-local/route.ts:32-37` (uso `:156`) | idem, cópia idêntica | idem | **Fora** (D4) |
| 5 | `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79` (uso `:130`, cabeçalho, e `:224` → `:271`, cartão de informações; o `:130` foi acrescentado pelo @po) | `getAge` por data de nascimento | Plural errado só em meses ("mês(es)" literal); com data de nascimento no mesmo mês, "0 mês(es)"; outro dado (`birthDate`) | **Fora** (D5) |
| 6 | `web/src/app/lab/pacientes/page.tsx` (lista de pacientes), `web/src/app/lab/tutores/page.tsx` (lista de tutores), `web/src/app/lab/page.tsx` | — | Não exibem idade (conferido por `grep` de `idade_`, `anos`, `meses`; a consulta da lista de pacientes seleciona `id, nome, especie, raca, status_paciente, criado_em, tutores(nome)`, `pacientes/page.tsx:48`) | Nada a fazer |
| 7 | Exportação CSV/XLSX (`web/src/app/api/lab/export/route.ts`, `web/src/lib/lab/export-*.ts`) e PDF do Lab Free (`web/src/lib/lab-free/pdf-export.ts`) | — | Não exibem idade do pet (sem ocorrência de `idade` ou `age`) | Nada a fazer |

Entradas (não exibição): `PacienteForm.tsx` e as rotas `/api/pets` e `/api/pets/[id]` tratam a idade (LAB-FIX-002); fora do escopo desta story.

## Comportamento esperado

Um único formatador puro, `formatIdadePaciente(anos, meses)`, devolve o texto ou `null` (nada a mostrar). Regra (a mesma de `pacientes/[petId]/page.tsx:201-204`, que já é a convenção do `/lab`):

- Valor nulo, indefinido ou 0 não gera parte do texto (sem "0 anos" nem "0 meses"). O teste de presença é o mesmo do inline de hoje: valor "verdadeiro" em JavaScript (diferente de `null`, `undefined`, `0` e `NaN`), não "maior que zero".
- Singular só para exatamente 1: "1 ano", "1 mês"; demais: "anos", "meses".
- Anos antes de meses, juntos por " e ".
- Sem nenhuma parte, devolve `null` (a linha do cartão não ganha " · " solto).
- **Valor fora da faixa do cadastro** (meses >= 12, anos > 40, negativo): exibido como está, sem corrigir, converter (14 meses não vira "1 ano e 2 meses"), arredondar nem esconder. É só exibição: o formatador não valida, e o comportamento é o mesmo do inline da página do paciente hoje (D9). As colunas são `integer` (`supabase/migrations/20260531000000_full_schema_setup.sql:93-94`), sem `CHECK` na tabela; a faixa 0–40 / 0–11 é imposta na gravação pela RPC (`20261202120300_iter003_tutores_pets_write_rpc.sql:585-586`, `:719-724`) e pelo formulário (LAB-FIX-002). Fração não chega do banco; não há caso de fração.

**Casos de exibição** (esperados escritos à mão no teste; a coluna "Fonte" diz de onde veio o texto):

| # | anos | meses | Texto esperado | Fonte |
|---|---|---|---|---|
| 1 | 0 | 4 | `4 meses` | convenção da página do paciente (`:201-204`); **D1** |
| 2 | 0 | 1 | `1 mês` | idem |
| 3 | 0 | 0 | `null` (nada exibido) | idem; **D2** |
| 4 | 1 | 0 | `1 ano` | idem (singular) |
| 5 | 1 | null | `1 ano` | idem |
| 6 | 1 | 1 | `1 ano e 1 mês` | idem |
| 7 | 3 | 0 | `3 anos` | idem |
| 8 | 3 | 5 | `3 anos e 5 meses` | idem |
| 9 | 2 | 11 | `2 anos e 11 meses` | idem (limite superior dos meses, LAB-FIX-002) |
| 10 | null | 6 | `6 meses` | idem |
| 11 | 2 | null | `2 anos` | idem |
| 12 | null | null | `null` | idem (idade ausente) |
| 13 | 0 | null | `null` | idem |
| 14 | null | 0 | `null` | idem |
| 15 | undefined | undefined | `null` | idem (argumento ausente) |
| 16 | 0 | 12 | `12 meses` | fora da faixa, exibido como está (D9; igual ao inline de hoje) |
| 17 | 2 | 14 | `2 anos e 14 meses` | idem, sem converter em anos |
| 18 | 41 | null | `41 anos` | idem |
| 19 | -1 | null | `-1 anos` | idem (o inline de hoje mostra assim; só dado legado anterior à RPC poderia ter isso) |

Conferência do @po, caso a caso, contra o inline de `pacientes/[petId]/page.tsx:201-204` (leitura do código, não execução): os 19 casos dão exatamente o texto da coluna "Texto esperado" (inclusive `null` quando o `join` dá `''`, por causa do `|| null`). **Nenhum caso muda o texto que a página do paciente mostra hoje.**

**Correção do @po (D10, depois da implementação):** a frase acima está errada. A leitura não viu que o inline monta o plural de mês como `mês` + `es`, ou seja, a página do paciente escreve hoje **"4 mêses"** e "3 anos e 5 mêses". O @dev achou isso ao executar a grade (D-DEV-1). Os casos 1, 8, 9, 10, 16 e 17 da tabela mudam o texto da página do paciente de "mêses" para "meses". Toda combinação com meses verdadeiro e diferente de 1 muda, e nenhuma outra. A tabela continua sendo o esperado primário, com a grafia correta.

Linha do cartão da ficha: `{especie}{ · raça se houver}{ · idade se houver}`, a mesma ordem de hoje; por exemplo (dados sintéticos) `cão · SRD · 4 meses`, `gato · 1 ano e 1 mês`, `cão · 3 anos e 5 meses`; sem idade, nada depois da raça. Observação do @po: o `<p>` do cartão tem a classe `capitalize` (`tutores/[id]/page.tsx:199`), então o navegador desenha "3 Anos E 5 Meses"; o cabeçalho da página do paciente já faz o mesmo hoje (`pacientes/[petId]/page.tsx:234`). É defeito visual anterior, fora desta story (backlog B-21, ver "Decisões do @po"); o texto no DOM, que é o que os testes conferem, fica em minúsculas.

## Critérios de aceite

- [x] AC1. `export function formatIdadePaciente(anos: number | null | undefined, meses: number | null | undefined): string | null` em `web/src/lib/forms/paciente-form.ts`, logo depois de `formatPesoKg`, função pura, sem módulo novo e sem import novo no arquivo (`git diff` do arquivo mostra só a função e o comentário dela). Presença de cada parte pelo mesmo critério do inline de hoje (valor verdadeiro em JavaScript), sem validar, converter nem arredondar (D9). Verificação: leitura do diff e AC2.
- [x] AC2. Para cada uma das **19 linhas** da tabela "Casos de exibição", `formatIdadePaciente(anos, meses)` é estritamente igual (`assert.strictEqual`) ao valor da coluna "Texto esperado", escrito à mão no teste (`null` não é cadeia vazia). Verificação: `node --test` do arquivo do AC5, saída registrada.
- [x] AC3. Em `web/src/app/lab/tutores/[id]/page.tsx`: (a) o `.select(...)` de `pets` (`:78`) passa a ser exatamente `'id, nome, especie, raca, idade_anos, idade_meses, status_paciente, peso_atual'`, com `{ count: 'exact' }`; (b) `PetRow` (`:71-74`) ganha `idade_meses: number | null`; (c) a linha do cartão (`:200`) passa a usar `formatIdadePaciente(pet.idade_anos, pet.idade_meses)` uma vez (variável local ou chamada direta, à escolha do @dev), com " · " só quando o retorno não for `null`, na mesma posição (depois de espécie e raça); (d) `pet.idade_anos ?` e o literal `} anos` deixam de existir no arquivo; (e) filtros (`.eq('tutor_id', id)`, `.neq('status_paciente', 'inativo')`, `.eq('clinic_id', activeClinic.clinicId)`), `.order`, `.range`, `assertServerQuerySucceeded` e o peso (`:202-204`) ficam como estão. Verificação: guardrails do AC6 e leitura do diff.
- [x] AC4 (D3 e D10). Em `web/src/app/lab/pacientes/[petId]/page.tsx`, as linhas `:201-204` viram `const idadeStr = formatIdadePaciente(pet.idade_anos, pet.idade_meses)`, com `formatIdadePaciente` acrescentado ao import já existente de `@/lib/forms/paciente-form` (`:9`). Os usos de `idadeStr` (`:236`, `:418`, `:421`) e o resto da página ficam intactos: o `git diff` do arquivo tem só essas duas alterações (import e definição de `idadeStr`). **O texto exibido é idêntico ao de antes, exceto pela correção de grafia do plural de mês** ("N mêses" passa a "N meses" quando meses é verdadeiro e diferente de 1; D10). A regra é provada pelo AC5(c), não presumida. Conferido pelo @po em 2026-12-06: `git diff ef1ee54 -- web/src/app/lab/pacientes/[petId]/page.tsx` dá 2 inserções e 5 remoções, só no import (`:9`) e em `idadeStr` (`:201`).
- [x] AC5. Testes `node:test` em `web/tests/unit/paciente-form-idade-exibicao.test.ts` (novo; `paciente-form-idade.test.ts` da LAB-FIX-002 fica intocado), dados sintéticos, sem `skip`, `todo`, `only` nem `fixme`: (a) os 19 casos do AC2 com esperado literal; (b) **caracterização do "antes"** da ficha do tutor: a expressão antiga copiada para o teste como função local `linhaIdadeTutorAntes(pet)` (marcada "antes, só caracterização") dá, para os casos 1, 4 e 8, respectivamente `''`, `' · 1 anos'` e `' · 3 anos'`; (c) **equivalência da página do paciente, com uma única diferença nomeada (D10)**: a expressão antiga de `pacientes/[petId]/page.tsx:201-204` copiada literalmente para o teste como `idadeStrPacienteAntes(anos, meses)` (marcada "antes, só caracterização"), com um teste que fixa o "antes" literal (`'4 mêses'`, `'3 anos e 5 mêses'`, `'1 mês'`, `'1 ano'`); na grade completa anos ∈ {null, 0, 1, 2, 3, 40, 41, -1} × meses ∈ {null, 0, 1, 2, 11, 12, -1} (56 combinações), `assert.strictEqual(formatIdadePaciente(a, m), antes === null ? null : antes.replace('mêses', 'meses'))`, com a combinação na mensagem de erro; toda combinação em que o texto novo difere do antigo tem meses verdadeiro e diferente de 1; o total de combinações diferentes é travado em **32** (meses ∈ {2, 11, 12, -1} × 8 valores de anos); e um teste confere que a grade tem 56 combinações (para a grade não encolher em silêncio). O esperado primário continua sendo o literal do item (a) (lição do TEST-005 da LAB-FIX-003: oráculo calculado com a mesma fórmula do código não prova nada sozinho).
- [x] AC6. Guardrails de fonte no mesmo arquivo (técnica de `paciente-form-peso.test.ts` e `guardrails/ui-e-textos.test.ts:454-490`: `readFileSync` do `.tsx` e `assert.match`/`doesNotMatch` sobre trechos curtos): (a) `tutores/[id]/page.tsx` importa `formatIdadePaciente` de `@/lib/forms/paciente-form` e contém `formatIdadePaciente(pet.idade_anos, pet.idade_meses)`; (b) a mesma página contém o `select` exato do AC3(a) e `idade_meses: number | null`, e não contém `pet.idade_anos ?` nem `} anos`; (c) `pacientes/[petId]/page.tsx` contém `const idadeStr = formatIdadePaciente(pet.idade_anos, pet.idade_meses)` e não contém `ano${` nem `mês${`. Os guardrails existentes não são alterados: `git diff --name-only` não lista nada em `web/tests/unit/guardrails/` (conferido pelo @po: nenhum deles trava o texto de idade das duas páginas; ver D3).
- [x] AC7. **Falha antes, passa depois**, em dois tempos, com saída registrada na story: (i) só o arquivo de teste novo contra a árvore atual: o arquivo **falha ao carregar** (export `formatIdadePaciente` inexistente; registrar a mensagem). Em ESM, a falha de import derruba o arquivo inteiro, então nenhum caso roda nesse tempo; (ii) com o formatador já implementado e as páginas **ainda antigas**: AC5(a), AC5(b) e AC5(c) passam e os guardrails AC6(a), AC6(b) e AC6(c) reprovam (registrar quais); (iii) depois de ligar as páginas: tudo verde.
- [x] AC8. **Mutações mortas**, uma a uma, cada uma desfeita e com `git status --short` conferido depois, registradas em tabela (mutação, teste que pegou, resultado). Formatador: M1 "ano" sempre plural ("1 anos"); M2 "mês" sempre plural ("1 meses"); M3 meses ignorados; M4 separador " e " trocado por ", "; M5 0 ano exibido ("0 anos e 4 meses"); M6 presença testada por `!= null` em vez de valor verdadeiro ("1 ano e 0 meses"); M7 ordem invertida (meses antes de anos); M8 devolve `''` em vez de `null`; M9 presença por `> 0` (some o "-1 anos" do caso 19 e quebra a equivalência). Páginas: M10 `select` sem `idade_meses`; M11 `PetRow` sem `idade_meses`; M12 argumentos trocados (`pet.idade_meses, pet.idade_anos`); M13 volta a `pet.idade_anos ?` na ficha do tutor; M14 passa só `pet.idade_anos`; M15 a página do paciente volta ao cálculo inline. Qualquer mutação viva: o @dev registra por quê e o @qa decide.
- [x] AC9. **Sem efeito colateral.** `git diff --name-only main...HEAD` lista só os arquivos da "File List" (nada em `supabase/`, `web/src/app/api/`, `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `web/tests/e2e/` nem `web/tests/unit/guardrails/`); nenhum `console.*` novo (`git diff main...HEAD | grep '^+.*console\.'` vazio); a única mudança de consulta é a coluna a mais no `select` de `pets`, já sob o filtro de clínica e a RLS existentes (tenancy inalterada, invariante 2); sem PII em teste, log ou registro (dados sintéticos).
- [x] AC10 (D7). **Sem E2E nesta story.** Nenhuma mudança em `web/tests/e2e/` (conferido pelo AC9). Motivo em D7: o caso "7 anos" do `lab-crud.spec.ts` já passava com o código antigo (não distingue o defeito) e um caso de filhote nunca executado arriscaria deixar vermelho o primeiro ciclo do job autenticado na A-09.
- [ ] AC11 [Dono, A-09]. **Pendência nomeada, não bloqueia o Done.** Prova em navegador com sessão real da ficha do tutor: um pet com 0 ano e 4 meses mostra "4 meses" no cartão, um com 1 ano mostra "1 ano" e um com 3 anos e 5 meses mostra "3 anos e 5 meses"; e, na página do paciente (D10), o mesmo pet de 3 anos e 5 meses mostra "3 anos e 5 meses" (não mais "mêses") no cabeçalho e no campo "Idade". Feita na A-09 (E2E autenticado ativado, `docs/runbooks/iter-004-ativacao-ci-staging.md`), por teste E2E escrito **e executado** naquele momento ou por conferência manual registrada pelo dono. Nenhum agente marca este item sem execução real. Precedente: AC8c da LAB-FIX-002 e AC18 da LAB-FIX-003.
- [x] AC12. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce pelos testes do AC5 e AC6; nenhum teste existente some).

## Definição de pronto

AC1 a AC10 e AC12 marcados com evidência na story (saídas do antes e depois em três tempos, tabela de mutações, `git diff --name-only`); AC11 fica aberto como pendência do dono até a A-09, e isso aparece no registro do @dev e no gate do @qa. "Coberto" sem execução real não conta.

## Decisões para o @po (cada uma com a recomendação do @sm)

1. **D1, filhote: "4 meses" ou "0 anos e 4 meses"?** O plano pede que o filhote "apareça" e não fixa o texto. O formatador existente da página do paciente (`:201-204`) esconde o 0 e escreve "4 meses". **Recomendação: "4 meses"**, igual à página do paciente; mostrar "0 anos" é ruído e criaria duas convenções no mesmo `/lab`. Alternativa: "0 anos e 4 meses" (igual às cópias do `formatAge` das rotas). Não é regra clínica; é texto.
2. **D2, 0 ano e 0 mês (ou os dois nulos): nada.** A página do paciente já não mostra nada nesses casos. **Recomendação: manter nada**, sem inventar "recém-nascido" nem "menos de 1 mês" (seria regra clínica nova). Não conferido: se o banco distingue "0 e 0" digitado de "não informado" (`PacienteForm` grava `0` se o campo tiver "0", `null` se estiver em branco, LAB-FIX-002); para o texto, os dois ficam sem idade.
3. **D3, trocar também a página do paciente (`:201-204`).** Ela já está correta; o motivo é não manter duas cópias da mesma regra (o projeto prega não duplicar). Custo: poucas linhas e a grade de equivalência do AC5(c). **Recomendação: incluir (AC4).** Se o @po preferir o menor diff, o formatador entra só na ficha do tutor e a regra fica duplicada (ainda assim, uma só deixa de ser inline defeituosa).
4. **D4, `formatAge` de `exames-manuais` e `results-local` (cópias, regra diferente, dado gravado em `paciente.idade` do laudo).** Unificar mudaria texto persistido de laudos novos ("0 anos e 4 meses" passaria a "4 meses") e toca rotas de gravação clínica, que esta story promete não tocar (AC9). **Recomendação: fora.** Se o @po quiser, linha de backlog: "unificar `formatAge` das rotas `exames-manuais` e `results-local` com `formatIdadePaciente`, decidindo a regra do 0 para o texto gravado" (estimativa 0,25 dia; precisa de teste que prove o texto gravado). Não conferido: onde `paciente.idade` do resultado é lido depois (PDF, tela).
5. **D5, `getAge` do Lab Free (`FreeDashboard.tsx:74-79`).** Outro dado (data de nascimento), ferramenta pública, texto "mês(es)" literal. **Recomendação: fora**; se o @po quiser, backlog próprio (estimativa 0,25 dia). Não conferido: se a ferramenta Lab Free é alvo de outro item do plano.
6. **D6, nível do teste da página.** Opções: **(A, recomendada)** formatador puro + guardrail de fonte (esta story); **(B)** extrair a linha do cartão para um componente de apresentação e renderizar com `carregarTsx`/`renderizar` (`web/tests/unit/support/render/render.ts`, `renderToStaticMarkup`). B mexe na estrutura da página por uma linha de texto e o ganho é só provar a composição " · "; fica como alternativa se o @po exigir o HTML renderizado. Conferido: nenhum teste do repositório renderiza uma página de servidor assíncrona do `/lab`; os testes de página leem o fonte (`ui-e-textos.test.ts:455-490`, `rotas-e-autorizacao.test.ts:596`).

## Decisões do @po (Pax, 2026-12-06)

Validação feita lendo o código, sem executar nada (nem teste, nem build, nem E2E).

- **D1, filhote → "4 meses"** (recomendação do @sm aceita). É o texto que a página do paciente já mostra hoje; "0 anos e 4 meses" criaria uma segunda convenção no `/lab`. Não é regra clínica.
- **D2, 0 e 0 (ou ambos nulos) → nada** (aceita). Nenhum rótulo novo ("recém-nascido", "menos de 1 mês") seria inventado. Fica declarado: o banco distingue `0` digitado de `null`, mas a exibição trata os dois como "sem idade", como a página do paciente já faz.
- **D3, trocar também a página do paciente → aceita, com prova de equivalência obrigatória** (AC4, AC5c). Pesei "não duplicar regra" contra "mexer em página que funciona sem prova de navegador". Entra porque: (1) conferi caso a caso que os 19 casos da tabela dão no formatador o mesmo texto que o inline dá hoje, e nenhum muda o que a página mostra (afirmação errada, corrigida pela D10: o inline escrevia "mêses"); (2) a troca fica restrita a duas linhas (import e definição de `idadeStr`), com os três usos (`:236`, `:418`, `:421`) intactos; (3) a grade de 56 combinações, incluindo valores fora da faixa, prova a equivalência por execução, não por leitura; (4) nenhum guardrail existente trava o texto de idade: conferi `guardrails/ui-e-textos.test.ts` (`:398-404` lê a página do paciente só para rótulos de status de laudo; `:454-490` lê a ficha do tutor só para `count: 'exact'`, `.range(` e `<ListPagination`), `guardrails/rotas-e-autorizacao.test.ts` (`:596`, `:612`, `:655`, `:972`: status de laudo, "Revisar", `review_rejected`, âncora `evolucao-laboratorial`, cookie de clínica) e `guardrails/sql-e-migrations.test.ts:268` (âncora da tabela evolutiva). A troca não quebra nenhum; o `select` novo da ficha do tutor mantém `{ count: 'exact' }`, que o guardrail de listas exige. O E2E existente (`lab-crud.spec.ts:132`, `getByText('7 anos', { exact: true })` no `<dd>` da página do paciente) continua válido, porque "7 anos" sai igual.
- **D4, `formatAge` das rotas `exames-manuais` e `results-local` → fora** (aceita). Muda texto gravado em laudo e toca rotas de gravação clínica. Vira a B-19 (linha abaixo).
- **D5, `getAge` do Lab Free → fora** (aceita). Outro dado (data de nascimento), ferramenta pública, e nenhum item do plano trata disso (a D-02 trata só da tabela evolutiva). Vira a B-20 (linha abaixo). Correção do levantamento: além de `:224`/`:271`, o `getAge` também é usado no cabeçalho, `FreeDashboard.tsx:130`.
- **D6, nível do teste → (A)**, formatador puro mais guardrail de fonte. A opção (B) mexeria na estrutura da página para provar uma junção com " · ". A prova da página renderizada fica no AC11.
- **D7, E2E → não escrever nesta story** (muda o AC10 do rascunho). O caso proposto ("7 anos" no cartão) já passa com o código antigo (`pet.idade_anos ?` é verdadeiro para 7 e o plural está certo), então não prova nenhum dos três defeitos. Um caso de filhote proveria, mas exigiria alterar o fluxo do `lab-crud.spec.ts` (um `PATCH` de idade depois da conferência dos "7 anos") sem nunca ter sido executado: este ambiente não roda E2E autenticado e o job do CI depende das variáveis e segredos do dono (A-09). O risco de um teste nunca executado é ele deixar vermelho o primeiro ciclo do job autenticado e atrasar a própria A-09. Fica a pendência nomeada no AC11, a ser cumprida com execução real na A-09. O risco fica declarado assim: "Limites de verificação" e AC11 dizem que não existe prova em navegador; o @qa não pode tratar o AC11 como coberto.
- **D8, estimativa → 0,5 dia** (o plano dá 0,25 dia). Função e ligação são pequenas, mas a story exige 19 casos literais, grade de 56 combinações, antes e depois em três tempos e 15 mutações registradas. Avisar o @pm/dono para ajustar a coluna do plano no fechamento da B-11.
- **D9, valores fora da faixa → exibidos como estão.** A LAB-FIX-002 limita o cadastro a anos 0–40 e meses 0–11, inteiros (`IDADE_PACIENTE`, `paciente-form.ts:54-57`; RPC `tenant_payload_number(..., 0, 40)` e `(..., 0, 11)`); as colunas são `integer` e não têm `CHECK`, então só dado legado gravado antes da RPC poderia ter meses >= 12 ou negativo (não conferido em banco). Decisão conservadora para algo que é só exibição: não validar, não converter meses em anos, não arredondar, não esconder. Mostrar o que está gravado é mais honesto que sumir com o dado, e mantém a equivalência exata com o inline de hoje (D3). Fração não chega de coluna `integer`; não há caso de fração.
- **D10, "mêses" na página do paciente (D-DEV-1 do @dev) → a correção de grafia entra nesta story** (decidido depois da implementação, 2026-12-06). A D3 e a nota de conferência afirmavam que a troca não mudava o texto da página do paciente; estava errado: minha leitura não viu que o inline montava `mês` + `es` ("4 mêses"). Escolhi corrigir porque: (1) "mêses" é erro de ortografia, não convenção do `/lab`, e manter o erro só para preservar a igualdade contrariaria a tabela literal do AC2, que é o esperado primário; (2) a alternativa (rejeitar a D3 e deixar a página do paciente com o inline) manteria a regra duplicada e o erro visível, sem ganho; (3) a mudança é só de grafia, sem dado, regra clínica, banco nem autorização; (4) o `grep` em `web/` e `docs/` não acha "mêses" em teste, E2E, guardrail ou documento fora desta story e do teste novo (o `lab-crud.spec.ts` confere "7 anos", que não muda). A regra de verificação é a que o @dev já implementou (AC5c reescrito): igualdade com o texto antigo após trocar "mêses" por "meses", diferenças só com meses verdadeiro e diferente de 1, total travado em 32. Conferido pelo @po: li o teste e o diff, e rodei só o arquivo (`node --experimental-strip-types --test tests/unit/paciente-form-idade-exibicao.test.ts`, em `web/`: 28 testes, 28 passam). AC4 e AC5 marcados. Fica declarado: a página do paciente **muda texto visível** sem prova de navegador (ver "Limites de verificação" e AC11).
- **Local do formatador → `web/src/lib/forms/paciente-form.ts` confirmado.** O módulo não tem `'use client'`, não importa React, navegador nem servidor (o único import é `./decimal-input.ts`) e já é importado pelo componente cliente `PacienteForm.tsx` e pelas duas páginas de servidor (`tutores/[id]/page.tsx:10`, `pacientes/[petId]/page.tsx:9`). Uma função pura a mais não muda isso; o AC1 proíbe import novo.

### Linhas de backlog para o plano (prontas para `docs/plano-conclusao-2026-12.md`; o @po não edita o plano daqui)

| ID | Item | Agentes | Depende de | Estimativa | Critério de pronto |
|---|---|---|---|---|---|
| B-19 | Texto de idade gravado no laudo: `formatAge` duplicado em `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:29-34` e `web/src/app/api/laudos/[id]/results-local/route.ts:32-37` (vai para `paciente.idade` do resultado) usa regra diferente da tela: mostra "0 anos e 4 meses" e "0 anos e 0 meses", e idade nula vira texto vazio. Decidir se passa a usar `formatIdadePaciente` (LAB-FIX-004) e o que gravar quando não há idade; só laudos novos, sem reescrever os gravados. Primeiro passo: levantar onde `paciente.idade` é lido depois (PDF, tela, exportação), não conferido (registrado pelo `@po` na validação da `LAB-FIX-004`, D4) | `@sm` `@po` `@dev` `@qa` | LAB-FIX-004 | 0,25–0,5 d | Uma só regra nas duas rotas; teste do texto gravado para filhote, "1 ano" e idade ausente; laudos já gravados intactos |
| B-20 | Lab Free (ferramenta pública), idade por data de nascimento em `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79` (usada em `:130` e `:224`): abaixo de 1 ano o texto sai "N mês(es)" literal, inclusive "0 mês(es)" no primeiro mês. Corrigir só o plural ("1 mês", "N meses"), sem regra clínica nova; decidir por escrito o texto do primeiro mês (registrado pelo `@po` na validação da `LAB-FIX-004`, D5) | `@sm` `@po` `@dev` `@qa` | — | 0,25 d | Teste do texto com data fixa (relógio controlado) para 0, 1 e 5 meses e 1 e 3 anos |
| B-21 | Linha de resumo do pet com `capitalize` (`web/src/app/lab/tutores/[id]/page.tsx:199` e `web/src/app/lab/pacientes/[petId]/page.tsx:234`): o navegador desenha a idade como "3 Anos E 5 Meses" (e a raça com todas as iniciais maiúsculas). Aplicar o `capitalize` só à espécie. Mudança de marcação; precisa de conferência visual (registrado pelo `@po` na validação da `LAB-FIX-004`) | `@ux-design-expert` `@dev` `@qa` | LAB-FIX-004 | 0,25 d | Guardrail de fonte que prende `capitalize` só à espécie; captura de tela das duas páginas no claro e no escuro |

## Dependências

- Nenhuma story bloqueante. Reaproveita `LAB-FIX-001` e `LAB-FIX-002` (módulo `paciente-form.ts`, faixas da idade).
- AC11 depende da A-09 (`docs/plano-conclusao-2026-12.md`, dono): ativação do E2E autenticado no CI ou conferência manual com sessão real.

## Tarefas

1. Escrever o arquivo de teste (tabela literal, caracterização do "antes", grade de equivalência, guardrails) e registrar a falha de carga contra a árvore atual — AC5, AC6, AC7(i).
2. Implementar `formatIdadePaciente` em `paciente-form.ts` e registrar o tempo intermediário (unidades verdes, guardrails vermelhos) — AC1, AC2, AC7(ii).
3. Ligar na ficha do tutor (`select`, tipo, linha do cartão) — AC3.
4. Trocar a definição de `idadeStr` na página do paciente — AC4.
5. Registrar o tempo final (tudo verde) — AC7(iii).
6. Prova por mutação — AC8.
7. Gates, `git diff --name-only` e registro na story — AC9, AC10, AC12.

## Riscos

- **Texto do paciente mudar sem querer** na troca (AC4): mitigado pela grade de 56 combinações (AC5c), pelo esperado literal (AC5a) e pelo diff restrito a duas linhas (AC4).
- **Guardrail de fonte frágil a reformatação** do `.tsx`: usar `assert.match` sobre trechos curtos e estáveis (`formatIdadePaciente(pet.idade_anos, pet.idade_meses)`, lista do `select`), não sobre blocos de JSX.
- **Falta de prova de navegador** com sessão (ver abaixo). A lógica é pura e provada por unidade; a ligação, pelo fonte; a página renderizada, só na A-09 (AC11). Sem E2E escrito e não executado (D7).
- **Dado legado fora da faixa** (anterior à RPC da ITER-003) aparece como está, por exemplo "14 meses" (D9). Não conferido se existe no banco; não é corrigido aqui.
- **`capitalize` no cartão** desenha "Anos E Meses" com iniciais maiúsculas: defeito visual anterior, já presente no cabeçalho da página do paciente, fora do escopo (B-21).
- **Coluna lida e RLS:** `idade_meses` está na mesma tabela `pets`, já lida pela página do paciente com a mesma política; não conferido em ambiente com banco (sem Docker aqui).

## Fora de escopo

- Gravação e leitura da idade nos formulários e na API (LAB-FIX-002, concluída).
- `formatAge` das duas rotas de API (D4, backlog B-19) e `getAge` do Lab Free (D5, backlog B-20).
- Classe `capitalize` das linhas de resumo (B-21).
- Qualquer E2E (D7).
- Cálculo de idade por data de nascimento, regras clínicas de faixa etária, correção de dado legado e rótulos como "filhote", "adulto" ou "idoso".
- Qualquer mudança em banco, migration, produção, autorização, cron ou CI.

## Limites de verificação (declarados)

- **A página do paciente muda texto visível** (D10): "N mêses" passa a "N meses" no cabeçalho (`:236`) e no campo "Idade" (`:421`). Provado só por unidade (grade de 56 com 32 diferenças contadas) e pelo diff de duas linhas; **sem prova em navegador**. Pendência do dono na A-09, junto do AC11: conferir também um pet com meses diferente de 1 na página do paciente.
- **A ficha do tutor é página autenticada** (`/lab`, sessão Supabase e banco). Neste ambiente não há Docker nem Supabase local, portanto **não há prova em navegador do cartão renderizado**: nem o filhote (0 ano e meses) nem o "1 ano". O que fica provado aqui é a função pura (19 casos e 56 combinações de equivalência) e a ligação por leitura do fonte. A prova em navegador fica no AC11 (dependência A-09), aberta.
- Nenhum E2E é escrito (D7); o `lab-crud.spec.ts` continua conferindo "7 anos" só na página do paciente.
- Leitor de tela e celular reais: sem mudança de marcação, não verificados.
- CodeRabbit só no WSL do dono: não executado.

## Dev Notes (conferido no código, 2026-12-06)

- Cartão do pet: `tutores/[id]/page.tsx:179-219`; linha de resumo `:199-201` (classe `capitalize`, texto `especie`, ` · raca`, idade); peso na linha seguinte (`:202-204`, `formatPesoKg`, não mexer).
- Consulta: `:76-86`; `PetRow` `:71-74`; resultado lido com `assertServerQuerySucceeded` (`:93`). Não mudar `count: 'exact'` (exigido por `guardrails/ui-e-textos.test.ts:454-490`), `.range`, `.order`.
- Página do paciente: `idadeStr` em `:201-204`, usado em `:236`, `:418` e `:421`; manter o nome da variável para não tocar o JSX.
- Convenção de teste do módulo: `web/tests/unit/paciente-form-peso.test.ts` (`node:test`, import de `../../src/lib/forms/paciente-form.ts`, `readFileSync` do `.tsx`, `webRoot`); caracterização "antes" no estilo de `paciente-form-idade.test.ts` (LAB-FIX-002).
- Esperados escritos à mão; as expressões antigas entram no teste só como oráculo de caracterização, nunca como fonte do esperado primário.
- Dados sintéticos: `Pet Sintetico`, `Tutor Sintetico`.
- Invariantes tocadas: 2 (tenancy inalterada) e 7 (sem PII). Nenhuma outra.
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/forms/paciente-form.ts` | `formatIdadePaciente(anos, meses)` logo depois de `formatPesoKg`, com comentário; `formatResumoPet({ especie, raca, idade })` (QA loop 2, TEST-LF4-01); sem import novo |
| `web/src/app/lab/tutores/[id]/page.tsx` | import; `PetRow` com `idade_meses`; `select` com `idade_meses`; linha do cartão por `formatResumoPet` + `formatIdadePaciente` (QA loop 2: `idadeTexto` removida) |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | import; `const idadeStr = formatIdadePaciente(pet.idade_anos, pet.idade_meses)` (D3) |
| `web/tests/unit/paciente-form-idade-exibicao.test.ts` | novo: 19 casos literais, caracterização do "antes" das duas páginas, grade de 56 combinações, guardrails de fonte; QA loop 2: 7 linhas do cartão com texto literal, 1 teste de `formatResumoPet` e 1 guardrail da linha do cartão (37 testes) |
| `docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:71` e do código citado. Modelos de formato: `LAB-FIX-002` e `LAB-FIX-003`.
- `[AUTO-DECISION]` Formatador novo em `paciente-form.ts` → o módulo já guarda `formatPesoKg` e as faixas da idade, e as duas páginas já o importam (reason: reaproveitar, sem arquivo novo).
- `[AUTO-DECISION]` Texto dos casos tirado da página do paciente (`:201-204`) → é o único formatador completo e já em uso no `/lab` (reason: não inventar regra; as divergências estão em D1, D2 e D4).
- `[AUTO-DECISION]` Teste da página por leitura do fonte + formatador puro → nenhum teste do repositório renderiza páginas de servidor assíncronas (reason: D6; sem infraestrutura de DOM nova).
- Não conferido: execução de qualquer teste, build ou E2E (story em rascunho); leitura posterior de `paciente.idade` do laudo; restrições `CHECK` de `idade_anos`/`idade_meses` no banco; renderização real da ficha.

## Dev Agent Record (@dev, Dex, 2026-12-06)

### Achado que diverge da story (D-DEV-1): o inline da página do paciente escreve "mêses"

A conferência do @po foi por leitura; executada, a grade do AC5(c) reprovou na primeira combinação com meses diferentes de 1: o inline antigo de `pacientes/[petId]/page.tsx:201-204` monta o plural como `` `mês${... ? 'es' : ''}` ``, isto é, **"4 mêses"**, "3 anos e 5 mêses". A tabela literal da story (AC2, esperado primário) pede "4 meses". As duas exigências não podem valer ao mesmo tempo (casos 1, 8, 9, 10, 16 e 17 da tabela). Saída registrada no tempo (ii), primeira versão do teste:

```
not ok 24 - idade: o formatador dá o mesmo texto que o inline antigo da página do paciente (56 combinações)
    anos=null, meses=2
    + '2 meses'
    - '2 mêses'
```

- `[AUTO-DECISION]` Qual prevalece, a tabela literal ("meses") ou a igualdade estrita com o inline ("mêses")? → a tabela literal (reason: o próprio AC5 diz que "o esperado primário continua sendo o literal do item (a)"; "mêses" é erro de grafia, não convenção; nenhum teste, guardrail ou E2E depende de "mêses", conferido por `grep` em `web/`; o E2E `lab-crud.spec.ts` confere "7 anos", que não muda).
- Consequência: a página do paciente **muda de texto** quando há meses diferentes de 1 ("4 mêses" → "4 meses"). Isso contraria a frase "Nenhum caso muda o texto que a página do paciente mostra hoje" e o "texto idêntico" do AC4. Por isso **AC4 e AC5 ficam desmarcados** para decisão do @po/@qa, embora implementados.
- Como a grade ficou (AC5c adaptado): o oráculo `idadeStrPacienteAntes` é a cópia literal do inline (com "mêses"); para cada uma das 56 combinações, `assert.strictEqual(formatIdadePaciente(a, m), antes === null ? null : antes.replace('mêses', 'meses'))`, com a combinação na mensagem; toda combinação que difere tem de ter meses verdadeiro e diferente de 1, e o total de diferentes é travado em **32** (meses ∈ {2, 11, 12, -1} × 8 anos). Um teste a mais caracteriza o "antes" literal da página do paciente (`'4 mêses'`, `'3 anos e 5 mêses'`, `'1 mês'`, `'1 ano'`). Ou seja: equivalência provada por execução, com uma única diferença nomeada e contada.
- Alternativa, se o @po preferir: manter "mêses" é impossível sem contrariar AC2; a outra saída é tirar a página do paciente do escopo (D3 rejeitada) e deixar a regra duplicada.

### Outras decisões

- `[AUTO-DECISION]` Como chamar o formatador "uma vez" no JSX do cartão sem reescrever o `map` → função `idadeTexto(idade: string | null)` no nível do módulo da página (" · " + texto, ou `''`), chamada como `idadeTexto(formatIdadePaciente(pet.idade_anos, pet.idade_meses))` (reason: AC3c deixa a forma ao @dev; evita reindentar o JSX do cartão).
- IDS: REUSE de `paciente-form.ts` (módulo já importado pelas duas páginas) e da convenção de `paciente-form-peso.test.ts`; CREATE só do arquivo de teste exigido pelo AC5. Nenhum import novo em `paciente-form.ts`.

### AC7, três tempos (comando: `node --experimental-strip-types --test tests/unit/paciente-form-idade-exibicao.test.ts`, em `web/`)

- (i) Árvore sem o formatador: o arquivo falha ao carregar, nenhum caso roda: `SyntaxError: The requested module '../../src/lib/forms/paciente-form.ts' does not provide an export named 'formatIdadePaciente'` (`tests 1, pass 0, fail 1`).
- (ii) Formatador implementado, páginas antigas: 25 passam (19 casos, argumentos ausentes, contagem da tabela, caracterizações, grade de 56 e sua contagem) e 3 reprovam, exatamente os guardrails AC6(a) "a ficha do tutor importa e usa formatIdadePaciente com anos e meses", AC6(b) "a ficha do tutor lê idade_meses e não usa mais a expressão antiga" e AC6(c) "a página do paciente usa o formatador, sem o cálculo inline" (`tests 28, pass 25, fail 3`). Antes da adaptação descrita em D-DEV-1, a grade também reprovou nesse tempo (saída acima).
- (iii) Páginas ligadas: `tests 28, pass 28, fail 0`.

### AC8, mutações (cada uma aplicada, arquivo de teste rodado, desfeita com `git checkout -- <arquivo>`; `git status --short` vazio depois de todas as 15)

| Mutação | Teste que pegou | Resultado |
|---|---|---|
| M1 "ano" sempre plural | casos 4, 5, 6; caracterização tutor; grade | morta |
| M2 "mês" sempre plural | casos 2, 6; grade | morta |
| M3 meses ignorados | casos 1, 2, 6, 8, 9, 10, 16, 17; caracterização; grade | morta |
| M4 " e " → ", " | casos 6, 8, 9, 17; caracterização; grade | morta |
| M5 0 ano exibido | casos 1, 2, 16; caracterização; grade | morta |
| M6 presença por `!= null` | casos 1, 2, 3, 4, 7, 13, 14, 16; caracterização; grade | morta |
| M7 meses antes de anos | casos 6, 8, 9, 17; caracterização; grade | morta |
| M8 `''` em vez de `null` | casos 3, 12, 13, 14, 15; argumentos ausentes; grade | morta |
| M9 presença por `> 0` | caso 19; grade | morta |
| M10 `select` sem `idade_meses` | guardrail AC6(b) | morta |
| M11 `PetRow` sem `idade_meses` | guardrail AC6(b) | morta |
| M12 argumentos trocados | guardrail AC6(a) | morta |
| M13 volta a `pet.idade_anos ?` | guardrails AC6(a) e AC6(b) | morta |
| M14 só `pet.idade_anos` | guardrail AC6(a) | morta |
| M15 página do paciente volta ao inline | guardrail AC6(c) | morta |

### Gates (da raiz)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: antes 965 testes; depois **993 testes, 993 pass, 0 fail, 0 skipped, 0 todo** (+28, todos do arquivo novo; nenhum existente sumiu); piso de cobertura OK.
- Build (`web/`, `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build`): `Compiled successfully`, saída 0; `/lab/tutores/[id]` e `/lab/pacientes/[petId]` na lista de rotas.
- AC9: o commit de código (`git show --name-only`) lista só os 4 arquivos da File List além da story; nada em `supabase/`, `web/src/app/api/`, `proxy.ts`, `server-authorization.ts`, `web/tests/e2e/` nem `web/tests/unit/guardrails/`; nenhum `console.` adicionado. O `main` local está atrás de `origin/main`; `git diff --name-only origin/main...HEAD` também lista `docs/STATUS.md`, `docs/plano-conclusao-2026-12.md` e a story REL-FIX-003, vindos do commit `451b12e` do orquestrador, não desta story.

### Não conferido

- Página renderizada com sessão real (as duas páginas são autenticadas; sem Supabase local nem Docker aqui): AC11 aberto, do dono (A-09).
- CodeRabbit (só no WSL do dono): não executado.
- Existência de dado legado fora da faixa no banco.

### QA loop, iteração 2 (TEST-LF4-01, 2026-12-06)

Achado do @qa: a ligação do formatador no cartão da ficha só era vigiada por leitura do fonte; QA-6 (`idadeTexto` devolvendo `''`) e QA-8 (`{!!pet.idade_anos && ...}`, o filhote volta a sumir) sobreviveram com 28/28.

- Mudança: a linha de resumo do cartão saiu do JSX para `formatResumoPet({ especie, raca, idade })` em `paciente-form.ts` (pura, sem import novo), com o texto de antes: `{especie}{ · raça se verdadeira}{ · idade se não nula}`. A página renderiza `{formatResumoPet({ especie: pet.especie, raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}` no mesmo `<p>` (classes e `capitalize` intactos, B-21); `idadeTexto` some. Página do paciente sem mudança.
- `[AUTO-DECISION]` `formatResumoPet` recebe o texto da idade, não `idadeAnos`/`idadeMeses` (sugestão do orquestrador) → a chamada `formatIdadePaciente(pet.idade_anos, pet.idade_meses)` fica dentro da própria expressão do cartão (reason: AC3(c) e AC6(a) exigem essa chamada literal na página e não posso alterar ACs; a correspondência espécie/raça/anos/meses continua numa única expressão, presa pelo guardrail exato; os testes do cartão compõem as duas funções como a página faz).
- Testes novos (texto literal, dados sintéticos): `cão · SRD · 4 meses` (0 ano e 4 meses), `gato · 1 ano e 1 mês` (sem raça), `cão · SRD` (sem idade), `cão` (sem raça e sem idade), `cão · SRD · 3 anos e 5 meses`, `cão · 1 ano` (raça vazia), `cão · SRD` (0 ano e 0 mês); mais um teste com a idade já em texto. Guardrail: o `<p ... capitalize>` contém só `{formatResumoPet({ especie: pet.especie, raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}`; uma chamada de cada função; sem `idadeTexto`; nenhum `pet.idade_anos`/`pet.idade_meses` seguido de `&&`, `?` ou `||`.
- Três tempos: (i) sem a função, o arquivo falha ao carregar (`does not provide an export named 'formatResumoPet'`); (ii) com a função e a página antiga, 36 de 37 passam e só o guardrail novo reprova; (iii) com a página ligada, 37 de 37.

Mutações (aplicadas uma a uma sobre `2984795`, desfeitas com `git checkout -- <arquivo>`, `git status --short` vazio depois de cada):

| Mutação | Teste que pegou | Resultado |
|---|---|---|
| QA-6 (lib): `formatResumoPet` sem a idade | 4 linhas do cartão com idade; teste de texto | morta |
| QA-6 (página): `idade: null` | guardrails AC6(a) e da linha do cartão | morta |
| QA-6 (página, forma original): `idadeTexto` local devolvendo `''` | guardrail da linha do cartão | morta |
| QA-8: `{!!pet.idade_anos && formatResumoPet(...)}` | guardrail da linha do cartão | morta |
| QA-8b: `idade: pet.idade_anos ? formatIdadePaciente(...) : null` | guardrail da linha do cartão; AC6(b) | morta |
| QA-8c: `idade: (pet.idade_anos && formatIdadePaciente(...)) \|\| null` | guardrail da linha do cartão | morta |
| R1 (lib): raça ignorada | 4 linhas do cartão; teste de texto | morta |
| R2 (lib): separador da idade `, ` | 4 linhas do cartão; teste de texto | morta |
| M9 presença por `> 0` (reaplicada) | caso 19; grade | morta |
| M10 `select` sem `idade_meses` (reaplicada) | guardrail AC6(b) | morta |
| M11 `PetRow` sem `idade_meses` (reaplicada) | guardrail AC6(b) | morta |
| M12 argumentos trocados (reaplicada) | guardrails AC6(a) e da linha do cartão | morta |
| M13 cartão volta à expressão antiga (reaplicada na forma nova: a linha inteira volta) | guardrails AC6(a), AC6(b) e da linha do cartão | morta |
| M14 só `pet.idade_anos` (reaplicada) | guardrails AC6(a) e da linha do cartão | morta |
| M15 página do paciente volta ao inline (reaplicada) | guardrail AC6(c) | morta |

Gates da raiz: `npm run lint` verde; `npm run typecheck` verde; `npm test` **1002 testes, 1002 pass, 0 fail, 0 skipped, 0 todo** (antes 993; +9, todos do arquivo da story), piso de cobertura OK. Build em `web/` com as variáveis de placeholder: `Compiled successfully`, saída 0, `/lab/tutores/[id]` e `/lab/pacientes/[petId]` na lista de rotas. Não conferido: cartão renderizado com sessão real (AC11, dono, A-09); CodeRabbit.

## QA Results

**Gate:** CONCERNS, sem bloqueio · **Revisor:** Quinn (@qa) · **Data:** 2026-12-06 · **Revisão técnica:** `7fe0547` (base `ef1ee54`, head `c3081ba`) · **Arquivo:** `docs/qa/gates/LAB-FIX-004-idade-do-pet-na-ficha-do-tutor.yml`

- **ATENÇÃO, sem prova de navegador:** as duas telas mudam texto visível (cartão da ficha do tutor: filhote, meses e "1 ano"; página do paciente: "N mêses" → "N meses" no cabeçalho e no campo "Idade"). Nada foi visto renderizado com sessão real. Pendência do dono no AC11, na A-09, com execução real.
- **ACs:** AC1 a AC10 e AC12 atendidos e conferidos no código e nos testes (rastreio em `ac_trace` no gate). AC11 é do dono, aberto.
- **D10 conferida:** no `main` (`ef1ee54`), `pacientes/[petId]/page.tsx:203` monta `mês` + `es` ("4 mêses"). A função `idadeStrPacienteAntes` do teste é cópia fiel das linhas removidas. A parte dos anos é idêntica letra por letra, e a grade (56 combinações, 32 diferenças, todas com meses verdadeiro e diferente de 1) prova por execução que a única mudança de texto da página do paciente é a grafia "meses". A decisão está bem registrada (D10, AC4, AC5c, "Limites de verificação", AC11), com a ressalva DOC-LF4-03.
- **Consulta da ficha do tutor:** só a lista do `select` mudou. Filtros (`tutor_id`, status, `clinic_id`), `count: 'exact'`, as duas `order`, `range` e `assertServerQuerySucceeded` estão intactos. `idade_meses` existe no tipo gerado e no schema. `pets` é lida direto da tabela, não por visão. `SELECT` é concedido a `authenticated` no nível da tabela (`20261118120000_security_audit_total_hardening.sql`), e nenhuma migration posterior revoga o `SELECT`. A página do paciente já lê essa coluna com o mesmo cliente. Não conferido: grants reais no banco de produção.
- **Valores estranhos (D9), executados contra o formatador:** `NaN` some, fração sai "1.5 anos", `Infinity` sai "Infinity anos" e a string `"1"` sai "1 anos". Nenhuma entrada lança exceção, e nenhuma dessas chega de coluna `integer` (REQ-LF4-02, aceito).
- **Gates reexecutados pelo @qa:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 993 testes, 993 pass, 0 fail, 0 skipped, 0 todo, piso OK. O arquivo novo sozinho dá 28/28.
- **Mutações refeitas pelo @qa** (desfeitas com `git checkout`, árvore limpa conferida): QA-1 "ano" sempre plural (5 fail); QA-2 singular de mês por `<= 1` (1 fail, grade); QA-3 meses só com anos, o que esconde o filhote (6 fail); QA-4 `select` sem `idade_meses` (1 fail); QA-5 argumentos trocados na página do paciente (1 fail); QA-7 `pet.idade_anos ? … : ''` na ficha (1 fail); QA-9 argumentos trocados na ficha (1 fail). **Sobreviveram:** QA-6 (`idadeTexto` devolve sempre `''`) e QA-8 (`!!pet.idade_anos && …`, que reintroduz o "filhote some"), ambas com 28/28.
- **Achados (nenhum bloqueia):**
  - EVID-LF4-01 (medium): as duas telas mudam texto sem prova de navegador. Pendência do dono no AC11/A-09.
  - TEST-LF4-01 (medium): a ligação no cartão da ficha só tem guardrail de texto, e as mutações QA-6 e QA-8 ficam vivas. Recomendação: mover a composição para `paciente-form.ts` e testá-la com literais, ou travar o trecho exato do JSX e o corpo de `idadeTexto`.
  - REQ-LF4-02 (low, accepted): saídas estranhas para fração, `Infinity` e string, inalcançáveis a partir do banco.
  - DOC-LF4-03 (low): as linhas 30 e 42 da story ainda dizem que a página do paciente "já faz certo plural" e terá "texto idêntico". Cabe ao @po anotar a D10 nelas.
- **AC9:** em `ef1ee54..HEAD` não há arquivo de código ou teste fora da File List. `docs/STATUS.md`, o plano e a story REL-FIX-003 vêm do commit de documentação `451b12e`, fora da revisão técnica.
- **Status:** `[AUTO-DECISION]` CONCERNS permite InReview → Done. O @qa não mudou a linha de Status porque o pedido limitou a edição a esta seção e ao Change Log (motivo: a instrução explícita é mais restrita que a regra geral).
- **Não executado:** AC11 (sessão real), grants no banco real, build, os três tempos do AC7 e as mutações M1 a M15 uma a uma (a amostra de 9 bate com a tabela do @dev), CI da branch, CodeRabbit (só no WSL do dono), diagnóstico SYNAPSE e checklist-runner.

### QA loop, iteração 2 (Quinn, @qa, 2026-12-06; revisão de `2984795`, head `8f59f1a`)

**Gate:** CONCERNS mantido, sem bloqueio (bloco `iteration_2` no mesmo arquivo de gate).

- **ATENÇÃO, continua sem prova de navegador:** as duas telas mudam texto visível. EVID-LF4-01 segue aberto com o dono (AC11, na A-09).
- **TEST-LF4-01: fechado.** A linha do cartão sai de `formatResumoPet` (`paciente-form.ts`), que mantém a regra do JSX antigo e é testada com 7 linhas literais. A página tem uma única chamada dentro do `<p capitalize>`, presa por um guardrail exato.
- **Mutações refeitas pelo @qa** (desfeitas com `git checkout`, árvore limpa conferida):
  - **Mortas:**
    - QA-6 na forma nova, com a lib ignorando a idade (5 fail).
    - QA-8 na forma nova, `!!pet.idade_anos && formatResumoPet(...)` (1 fail).
    - R3, `idade: pet.idade_anos ? … : null` (2 fail).
    - R4, `idade: null` com a expressão antiga concatenada no mesmo `<p>` (3 fail).
    - R5, `Number(pet.idade_anos) > 0 ? … : null` (1 fail).
    - R6, idade antes da raça na lib (3 fail).
    - R7, meses anulados quando anos é 0 (2 fail).
  - **Sobreviveu:** R8, com o `<p>` inteiro condicionado por `Boolean(pet.idade_anos) &&` (37/37). É burla deliberada, aceita como TEST-LF4-04 (low). A prova definitiva é o AC11.
- **E2E `lab-crud.spec.ts` "7 anos":** procura `getByText('7 anos', { exact: true })` na **página do paciente** (`:127-132`), e o único elemento com esse texto inteiro é o `<dd>` do campo "Idade". O `<p>` do cabeçalho já não casava antes. A iteração 2 não toca a página do paciente, e o E2E não confere idade na ficha do tutor. O E2E não quebra (lido, não executado). Na ficha, o `<p>` para cão, SRD e 7 anos continua com o texto "cão · SRD · 7 anos": antes eram três nós de texto, agora é um só.
- **Gates reexecutados:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 1002 testes, 1002 pass, 0 fail, 0 skipped, 0 todo, piso OK. O arquivo da story dá 37/37.
- **Achados novos (low, aceitos):**
  - TEST-LF4-04: o R8 acima.
  - REQ-LF4-05: o AC1 previa só uma função nova em `paciente-form.ts`; `formatResumoPet` é consequência da correção pedida pelo @qa.
- **DOC-LF4-03** fica aberto, com o orquestrador.
- **Status:** não alterado. CONCERNS permite Done.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-11. Status: Draft | @sm (River) |
| 2026-12-06 | 0.2 | Validação do @po (Pax): GO 9/10. Status: Draft → Ready. Seção "Decisões do @po" (D1 a D9 e local do formatador); tabela de casos de 14 para 19 (argumento ausente e valores fora da faixa); ACs reforçados (AC3 com `select` exato, AC4 restrito a duas linhas, AC5c com grade de 56 combinações, AC7 em três tempos, AC8 com M9 e M15, AC9 por `git diff --name-only`); AC10 deixa de escrever E2E (D7) e AC11 vira pendência do dono com execução real na A-09; estimativa 0,5 d; linhas de backlog B-19, B-20 e B-21 redigidas; uso `:130` do `getAge` acrescentado ao levantamento | @po (Pax) |
| 2026-12-06 | 0.3 | Implementação do @dev (Dex) em TDD: `formatIdadePaciente`, ficha do tutor e página do paciente ligadas, 28 testes, 15 mutações mortas, gates verdes (993 testes), build ok. Achado D-DEV-1 (o inline antigo escrevia "mêses"): AC4 e AC5 implementados e deixados desmarcados para decisão do @po/@qa. AC11 aberto (dono). Status: Ready → InReview | @dev (Dex) |
| 2026-12-06 | 0.4 | Decisão do @po (Pax) sobre o D-DEV-1: D10 aceita a correção de grafia "mêses" → "meses" na página do paciente como parte da story. AC4 e AC5(c) reescritos para dizer a verdade (texto idêntico exceto o plural de mês; regra de verificação com troca "mêses"→"meses", diferenças só com meses diferente de 1, total 32) e marcados após leitura do teste e do diff e execução só do arquivo de teste (28/28). Nota de conferência da tabela corrigida (a leitura anterior não viu o "mêses"); "Limites de verificação" e AC11 incluem a mudança de texto visível sem prova de navegador. Status inalterado (InReview) | @po (Pax) |
| 2026-12-06 | 0.5 | QA gate CONCERNS, sem bloqueio (`docs/qa/gates/LAB-FIX-004-idade-do-pet-na-ficha-do-tutor.yml`). Gates reexecutados: lint e typecheck verdes, test 993/993 com piso. D10 conferida no `main` (`ef1ee54`): a única mudança de texto na página do paciente é "mêses" → "meses". 9 mutações refeitas, 7 mortas e 2 vivas na ligação da ficha (TEST-LF4-01). Achados: EVID-LF4-01 (as duas telas mudam texto sem prova de navegador, AC11/A-09), TEST-LF4-01, REQ-LF4-02 (accepted), DOC-LF4-03. Linha de Status não alterada por instrução do orquestrador; o gate permite Done | @qa (Quinn) |
| 2026-12-06 | 0.6 | QA loop, iteração 2 (@dev, Dex): TEST-LF4-01 corrigido. Linha do cartão da ficha por `formatResumoPet` (lib), testada com texto literal; guardrail exato da linha; QA-6 e QA-8 (e variantes) mortas, M9 a M15 reaplicadas e mortas; 1002 testes; build ok. Status segue InReview | @dev (Dex) |
| 2026-12-06 | 0.7 | QA loop, iteração 2 (@qa, Quinn): gate CONCERNS mantido, sem bloqueio. TEST-LF4-01 fechado (`formatResumoPet` + guardrail exato). 8 mutações refeitas: 7 mortas, R8 (`<p>` condicionado por `Boolean(pet.idade_anos)`) viva e aceita como TEST-LF4-04 (low); REQ-LF4-05 (low, accepted). E2E `lab-crud` "7 anos" não afetado (procura o `<dd>` da página do paciente). Gates: lint e typecheck verdes, test 1002/1002 com piso. EVID-LF4-01 (sem prova de navegador, AC11/A-09) e DOC-LF4-03 abertos. Linha de Status não alterada | @qa (Quinn) |
| 2026-12-06 | 0.8 | DOC-LF4-03 corrigido: "O que já existe" e a linha 2 do levantamento passam a dizer que o inline da página do paciente escrevia "mêses" (coerência com a D10). Só texto de contexto; ACs e escopo intactos. | orquestrador |
| 2026-12-06 | 0.9 | Mesclada pelo PR #45 (`0e24ce7`); CI do PR em `8853d37` com 12 checks success, 1 skipped, tentativa 1, sem teste instável. Status: InReview → Done (gate CONCERNS sem bloqueio). AC11 segue com o dono (A-09). | orquestrador |
