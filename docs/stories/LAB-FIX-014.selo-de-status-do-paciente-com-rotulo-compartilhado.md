# LAB-FIX-014 — Selo de status do paciente: rótulo único e compartilhado ("Em tratamento" e "Óbito", não "Em_tratamento" e "Obito")

**Status:** Done (2026-12-07; mesclada pelo PR #83, merge `d43fe5d`; gate do `@qa` PASS; CI do PR: run `47736292819` (`pull_request`, cabeça `adf9237`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1309 testes, `src/lib/**` 94.13%, 93.37% e 94.15% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores; o status "Vercel" na cabeça ficou em *Deployment rate limited* (limite de publicações da conta, B-62), não é check de teste. Falta a conferência na tela, com o dono, A-09.)
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-07 · **Validação:** GO 9/10 (`@po`, 2026-12-07; ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-46** de `docs/plano-conclusao-2026-12.md:106` ("Selo de status da lista de pacientes (`web/src/app/lab/pacientes/page.tsx:190-191`) mostra o valor do `CHECK` com `capitalize`: 'Em_tratamento' e 'Obito' (sem acento; `CHECK` em `supabase/migrations/20260531000000_full_schema_setup.sql:97`). Usar o rótulo de `STATUS_LABELS`, hoje copiado em `web/src/app/lab/pacientes/[petId]/page.tsx:71-77` e `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:31`, movido para um módulo compartilhado e usado nos três lugares; tirar o `capitalize` do selo (origem: parecer de UX e D4 da `LAB-FIX-009`; não conferido na tela)"). Critério do plano: "Teste do mapa com os cinco valores do `CHECK` e esperado escrito à mão; guardrail de fonte que proíbe `{pet.status_paciente}` cru no selo e uma segunda definição de `STATUS_LABELS`; `lint`, `typecheck` e `test` verdes".
**Origem do achado:** `LAB-FIX-009`, "Parecer de UX" item 5 e decisão D4 do `@po` (`docs/stories/LAB-FIX-009.linha-de-resumo-do-pet-capitalize-so-na-especie.md`).
**Dependência:** nenhuma (o plano marca "—").
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** P, 0,25 dia (a do plano). Sem banco, sem migration, sem rota, sem E2E novo.

## Problema

A lista de pacientes (`/lab/pacientes`) desenha o selo de status com o valor gravado no banco, sem tradução, e ainda aplica `capitalize`. O valor do banco é minúsculo, sem acento e, no caso de "em tratamento", com sublinhado. O navegador transforma a inicial de cada palavra (o sublinhado conta como caractere de palavra, então não separa palavras) e o selo sai "Em_tratamento" e "Obito". As duas telas de detalhe do mesmo paciente já mostram "Em tratamento" e "Óbito", porque cada uma tem sua cópia de `STATUS_LABELS`. Resultado: o mesmo paciente aparece com dois textos diferentes conforme a tela, e o rótulo existe em duas cópias que podem divergir.

## Valor

O status clínico é lido a cada passagem pela lista. Texto cru de coluna de banco parece erro e perde o acento de "Óbito". Um mapa único evita que a lista, a ficha do paciente e a ficha do tutor voltem a divergir (hoje são duas cópias idênticas e uma terceira forma, o valor cru).

## Levantamento (por leitura de código, árvore `9567778`, 2026-12-07)

### 1. Valores do `CHECK` de `status_paciente`

- `supabase/migrations/20260531000000_full_schema_setup.sql:96-97`: `status_paciente text NOT NULL DEFAULT 'ativo' CHECK (status_paciente IN ('ativo','em_tratamento','alta','inativo','obito'))`. **Cinco valores**: `ativo`, `em_tratamento`, `alta`, `inativo`, `obito`.
- `grep -rn "status_paciente" supabase/migrations | grep -i "check\|constraint"` e `grep -rln em_tratamento supabase/migrations`: só a migration inicial (o `CHECK`) e `20261202120300_iter003_tutores_pets_write_rpc.sql` (validação na RPC, abaixo). **Nenhuma migration posterior altera o `CHECK`.**
- A RPC de escrita aceita só quatro: `supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql:484`: `IF v_status NOT IN ('ativo', 'em_tratamento', 'alta', 'inativo')`; `obito` só entra pelo workflow de óbito (`:25`, `:700`; `web/src/app/api/pets/[id]/obito/route.ts`). Ou seja, os cinco valores existem na tabela, mas só quatro são escolhidos à mão.
- Tipo gerado: `web/src/types/database.generated.ts:485` (`status_paciente: string`; o tipo do banco não restringe os valores). Por isso o código TypeScript trata o campo como `string` e o mapa precisa de reserva para valor desconhecido.

### 2. Definições atuais de `STATUS_LABELS` (iguais entre si, conferido letra a letra)

`web/src/app/lab/pacientes/[petId]/page.tsx:71-77` e `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:31-37`, texto idêntico:

```ts
const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  ativo: { label: 'Ativo', color: 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300' },
  em_tratamento: { label: 'Em tratamento', color: 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' },
  alta: { label: 'Alta', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' },
  obito: { label: 'Óbito', color: 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-science-200' },
  inativo: { label: 'Inativo', color: 'bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-science-400' },
}
```

Rótulos atuais, letra a letra: `ativo` → "Ativo"; `em_tratamento` → "Em tratamento" (E maiúsculo, "tratamento" minúsculo, espaço simples); `alta` → "Alta"; `obito` → "Óbito" (Ó acentuado maiúsculo); `inativo` → "Inativo". Conferido com `diff` das duas faixas de linhas: sem diferença.

Existe outro `STATUS_LABELS` em `web/src/lib/lab/export-format.ts:80` (`Record<string, string>`), que rotula o **status de referência de exame** (`status_ref`), não o do paciente. **Não é o mesmo conceito e não entra no escopo.** O guardrail desta story precisa ignorá-lo (ver T4) para não dar falso positivo.

### 3. Todos os lugares de `web/src` que desenham ou usam `status_paciente` (`grep -rn status_paciente web/src`)

Desenham texto de status na tela:

| Onde | O que faz | Texto de cada valor hoje |
|---|---|---|
| `web/src/app/lab/pacientes/page.tsx:190-191` | selo da lista: `{pet.status_paciente}` cru, com `capitalize` (`:190`) | `ativo` → "Ativo"; `em_tratamento` → **"Em_tratamento"**; `alta` → "Alta"; `inativo` → "Inativo"; `obito` → **"Obito"** |
| `web/src/app/lab/pacientes/[petId]/page.tsx:201` (cálculo), `:229-231` (selo do cabeçalho), `:431-436` (campo "Status" de "Dados clínicos") | `statusInfo = STATUS_LABELS[pet.status_paciente] ?? { label: pet.status_paciente, color: cinza }`; usa `statusInfo.label` e `statusInfo.color` | "Ativo", "Em tratamento", "Alta", "Inativo", "Óbito"; valor desconhecido → o valor cru, em cinza (`bg-slate-100 text-slate-500 ...`), sem `capitalize` |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:78` (cálculo), `:217-219` (selo) | mesma construção, cópia local do mapa (`:31-37`) | idem ao anterior |

Correção do `@po`: `TutorPetActions` (`'use client'`, `:1`) é desenhado em **dois** lugares, no cartão de cada pet da ficha do tutor (`tutores/[id]/page.tsx:8` import, `:223`) **e** no cabeçalho da ficha do paciente (`pacientes/[petId]/page.tsx:5` import, `:246`). A ficha do paciente mostra, portanto, três selos de status (cabeçalho `:229-231`, `TutorPetActions` `:246`, "Dados clínicos" `:434-436`), todos hoje iguais entre si. Os "três lugares" desta story continuam sendo três **arquivos** com texto de status: a lista, `pacientes/[petId]/page.tsx` e `TutorPetActions.tsx`.

Só leem o valor (sem desenhar o texto do status): `web/src/app/lab/tutores/[id]/page.tsx:80` (`.neq('status_paciente', 'inativo')`) e `:183` (`pet.status_paciente === 'obito'` só escurece o cartão; o texto do selo sai do `TutorPetActions`); `pacientes/[petId]/page.tsx:180` e `:247` (condição de óbito); `TutorPetActions.tsx:79` e `:172`; `api/pets/route.ts`, `api/pets/[id]/route.ts`, `api/pets/[id]/obito/route.ts` (servidor, sem texto de tela). As duas rotas de escrita têm conjuntos próprios de valores aceitos (`api/pets/route.ts:27`, quatro valores sem `obito`; `api/pets/[id]/route.ts:31`, os cinco), validação de servidor que **não** é tocada nesta story (fora de escopo, invariante de rota).

Onde o status é **escolhido**: `web/src/app/lab/pacientes/novo/PacienteForm.tsx:33-38` define a lista local `statusOptions` (`ativo` "Ativo", `em_tratamento` "Em tratamento", `alta` "Alta", `inativo` "Inativo") e a desenha em `:227-229`. **Os rótulos batem com o `STATUS_LABELS`**, e `obito` está ausente de propósito (a RPC recusa `obito` por escrita comum, `:484`). É uma terceira cópia dos mesmos quatro rótulos (ver D3).

Total: três lugares desenham o selo (lista, ficha do paciente, ficha do tutor via `TutorPetActions`); dois deles com cópia do mapa, um com valor cru.

### 4. Cores do selo por status

- **Lista:** mapa local `statusColors`, `pacientes/page.tsx:79-85` (declarado dentro do componente), indexado pelo valor cru, com reserva `bg-slate-50 text-slate-500 dark:bg-white/10 dark:text-science-300` (`:190`):
  `ativo` `bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300`; `em_tratamento` `bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300`; `alta` `bg-emerald-50 text-emerald-700 ...` (igual a `ativo`); `inativo` `bg-slate-50 text-slate-500 dark:bg-white/10 dark:text-science-300`; `obito` `bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300`.
- **Detalhe e `TutorPetActions`:** a cor vem do mesmo `STATUS_LABELS` (campo `color`, bloco da seção 2), com tons `-100`/`-200` e **`obito` em cinza-azulado** (não vermelho) e `alta` em verde diferente de `ativo`.
- **Divergência de cor entre as telas:** `obito` é **vermelho** na lista e **cinza** nas fichas; `ativo` e `alta` são iguais entre si na lista e diferentes nas fichas; os tons são `-50` na lista e `-100` nas fichas. A cor da lista também depende do valor cru (chave de `statusColors`), mas a chave é o valor do banco, correta; o defeito é só o texto. **Esta story não unifica cores** (ver D2); o `@po` decide se a divergência vira outra linha do plano.

### 5. Estado atual por execução

Nenhum navegador neste ambiente: o texto desenhado "Em_tratamento"/"Obito" **não foi conferido na tela**. Ele decorre da regra de `text-transform: capitalize` (inicial de cada "palavra"; "em_tratamento" é uma palavra só por causa do sublinhado) aplicada ao texto do DOM `em_tratamento`/`obito`, que está confirmado na fonte (`pacientes/page.tsx:190-191`). O texto do DOM de hoje é, portanto, `em_tratamento` e `obito` (sem acento e com sublinhado, antes mesmo do `capitalize`); a correção troca o texto do DOM pelo rótulo, provado por função pura.

## Comportamento esperado

1. O selo de status da lista mostra o rótulo de `STATUS_LABELS` para cada um dos cinco valores, sem `capitalize` e sem o valor cru.
2. As três telas (lista, ficha do paciente, ficha do tutor) leem o rótulo de **um único módulo**, sem cópia local do mapa.
3. Rótulos, sem mudança: "Ativo", "Em tratamento", "Alta", "Óbito", "Inativo".
4. Valor desconhecido ou ausente: comportamento de reserva definido e testado (D1).
5. Nenhuma mudança de rota, banco, migration, autorização ou dado.
6. O formulário de cadastro tira os rótulos do mesmo módulo, com as mesmas quatro opções na mesma ordem e sem `obito` (D3).
7. Nenhuma classe de cor muda em nenhuma das três telas nem no formulário (D2).

## Critérios de Aceitação

1. **AC1 (mapa, cinco valores, esperado escrito à mão).** Existe um módulo compartilhado (D4: `web/src/lib/lab/status-paciente.ts`, ver proposta) com o mapa tipado `STATUS_PACIENTE_LABELS` de rótulos e cores de status do paciente. O teste do mapa usa uma tabela **escrita à mão** (literais no teste, sem reutilizar o mapa para produzir o esperado) com exatamente: `ativo` → `Ativo`; `em_tratamento` → `Em tratamento`; `alta` → `Alta`; `obito` → `Óbito`; `inativo` → `Inativo`; e confere que o conjunto de chaves do mapa tem **exatamente esses cinco** (nem a mais, nem a menos).
2. **AC2 (os cinco valores do `CHECK`, ligação com o banco; D5).** Guardrail de fonte (sem importar `src/`) que lê **todas** as migrations de `supabase/migrations/*.sql`, com comentários `--` retirados, e exige: (a) exatamente **uma** ocorrência de `CHECK (status_paciente IN (...))` em todo o diretório, em `20260531000000_full_schema_setup.sql`, cujos valores extraídos (sem aspas e espaços, comparados como conjunto) são exatamente `ativo`, `em_tratamento`, `alta`, `inativo`, `obito`, lista **escrita à mão no guardrail**; (b) nenhuma **outra** migration tem instrução (trecho entre `;`) que contenha `status_paciente` e a palavra `CHECK` ou `CONSTRAINT`. A mensagem de falha manda atualizar o módulo, o teste do mapa e este guardrail juntos. A ligação com o mapa é transitiva: o guardrail fixa CHECK = lista à mão; o teste do AC1 fixa mapa = a mesma lista à mão (o guardrail não pode importar o módulo, regra de `guardrails-sem-import.test.ts`). Conferido pelo `@po` contra a árvore `a3f72d2`: (a) casa uma única vez, no arquivo e com os valores esperados; (b) não casa em nenhuma outra migration (a validação da RPC `IF v_status NOT IN (...)` não é `CHECK` e não casa).
3. **AC3 (valor desconhecido e vazio, D1).** `statusLabel(valor)` devolve o rótulo para os cinco valores; para texto não vazio fora dos cinco (ex.: `'arquivado'`, `'Ativo'` com maiúscula, `'em tratamento'` com espaço) devolve **o valor exatamente como veio** (sem `capitalize`, sem `trim`, sem troca de `_`); para `null`, `undefined`, `''` e texto só de espaços (`'  '`) devolve `'—'` (travessão U+2014, o mesmo da lista para tutor ausente). `statusPaciente(valor)` devolve `{ label, color }` com o rótulo acima e, fora dos cinco, a cor cinza de reserva das fichas `bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-science-200`. Teste com esperado escrito à mão, incluindo `'__proto__'`, `'constructor'`, `'toString'` e `'hasOwnProperty'`: devolvem o próprio texto como rótulo e a cor de reserva, nunca membro herdado (consulta por `Object.hasOwn`; o objeto devolvido é sempre um objeto simples com `label` e `color` do tipo `string`).
4. **AC4 (um único mapa de status do paciente; D4).** Guardrail de fonte que varre **todos** os `.ts`/`.tsx` de `web/src` (inclusive `src/lib`) e falha se: (a) `STATUS_LABELS` for declarado (`const`/`let`/`var`/`export const`) em qualquer arquivo que não seja `web/src/lib/lab/export-format.ts` (exceção nomeada no teste, com comentário: é o mapa de `status_ref` de exame, outro conceito); (b) `STATUS_PACIENTE_LABELS` for declarado fora de `web/src/lib/lab/status-paciente.ts`; (c) os literais de rótulo `'Em tratamento'` ou `'Óbito'` (aspas simples ou duplas, como valor de `label:` ou como item de lista) aparecerem fora do módulo. Além disso, `pacientes/page.tsx`, `pacientes/[petId]/page.tsx`, `tutores/[id]/TutorPetActions.tsx` e `pacientes/novo/PacienteForm.tsx` importam de `'@/lib/lab/status-paciente'` (caminho absoluto, Artigo VI). Conferido pelo `@po` na árvore `a3f72d2`: hoje `'Em tratamento'`/`'Óbito'` como literal só aparecem nas duas cópias do mapa e no formulário (`grep`), logo (c) não dá falso positivo depois da mudança; o texto "Óbito registrado" (`pacientes/[petId]/page.tsx:250`) é texto JSX, não literal entre aspas, e não casa.
5. **AC5 (selo da lista sem valor cru e sem `capitalize`).** Guardrail de fonte em `pacientes/page.tsx`: o JSX do selo **não** contém `{pet.status_paciente}` (nem `{p.status_paciente}`) como filho de texto, e o `<span>` do selo **não** contém a classe `capitalize`. A coluna "Espécie" da mesma página mantém o `capitalize` (`:185`, fora do escopo; o teste prova que a remoção foi só no selo).
6. **AC6 (o texto que a lista desenha).** O selo da lista usa `statusLabel(pet.status_paciente)` (ou o campo `label` do mapa) como conteúdo; o teste de fonte exige essa chamada dentro do `<span>` do selo. O texto final por valor fica provado pela função pura (AC1/AC3); a ligação função→selo, pelo guardrail (AC4/AC5/AC6). Nada disso substitui a conferência na tela (ver "Limites de verificação").
7. **AC7 (as duas fichas continuam iguais).** As fichas do paciente e do tutor continuam mostrando "Ativo", "Em tratamento", "Alta", "Óbito", "Inativo" e a mesma reserva de cor cinza para valor desconhecido: (a) o teste do módulo compara as cinco classes `color` do mapa, uma a uma, com os literais da seção 2 **escritos à mão** no teste, e a cor de reserva com o literal do AC3; (b) guardrail de fonte: `pacientes/[petId]/page.tsx` e `TutorPetActions.tsx` calculam `statusInfo` por `statusPaciente(pet.status_paciente)` e o JSX dos selos (`{statusInfo.label}` e `${statusInfo.color}`, nas classes de hoje) não muda. O e2e existente `web/tests/e2e/lab-crud.spec.ts:133` (`getByText('Em tratamento', { exact: true }).first()`) continua sem edição.
8. **AC8 (cores da lista não mudam nesta story; D2).** Guardrail de fonte em `pacientes/page.tsx`: o mapa `statusColors` continua com as cinco entradas e a reserva da seção 4 **literais escritas à mão no guardrail** (as cinco classes e `bg-slate-50 text-slate-500 dark:bg-white/10 dark:text-science-300`), e a classe do selo continua indexada pelo valor do banco, isto é, contém literalmente `statusColors[pet.status_paciente]` (não `statusColors[statusLabel(...)]` nem outra chave). Nenhuma classe de cor muda em nenhuma tela: `git diff` do `@dev` não altera nenhuma string de classe `bg-*`/`text-*` nos quatro arquivos de tela, salvo a remoção de `capitalize` no selo da lista e as linhas do mapa removidas das fichas (conferido no gate pelo `@qa`).
9. **AC9 (nada fora do escopo mudou).** `git diff --stat` do `@dev` lista só: o módulo novo, `pacientes/page.tsx`, `pacientes/[petId]/page.tsx`, `TutorPetActions.tsx`, `PacienteForm.tsx` (D3), os testes e esta story. **Nenhum** arquivo em `supabase/`, `web/src/app/api/`, `web/src/proxy.ts`, `web/src/lib/server-*`, `web/src/lib/supabase/`, `web/tests/e2e/` nem em calculadoras. Verificação: `git diff --name-only <base>..HEAD` conferido na File List e no gate.
10. **AC10 (módulo puro, importável por servidor e cliente; cobertura).** `web/src/lib/lab/status-paciente.ts` não tem diretiva `'use client'`, `'use server'` nem `import 'server-only'`, e não importa nada (nem `next`, `react`, Supabase, `@/lib/supabase/*`, `server-*`, nem outro módulo do projeto): só tipo, constante e funções. Usa só sintaxe de TypeScript apagável (sem `enum`, `namespace` nem parâmetro com modificador), para carregar em `node --test --experimental-strip-types`. Guardrail de fonte lê o texto do módulo e falha com qualquer `import`/`require` ou com uma das três diretivas. O teste do AC1/AC3 cobre todos os ramos de `statusPaciente` e `statusLabel` (conhecido, desconhecido, vazio/espaços, `null`, `undefined`, chave herdada), de modo que `src/lib/**` não cai abaixo do piso 93/92/92 (`web/tests/coverage-floor.json`; o runner mede `src/**` carregado pelos testes, `web/scripts/run-unit-tests.mjs:46`).
11. **AC11 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz; `npm run check:coverage` conforme o CI (job "Quality Gates") sem violação.
12. **AC12 (invariantes).** Sem PII em teste, fixture, log ou story (valores de status e rótulos fixos; nenhum nome de paciente, tutor ou clínica); nenhuma mudança de autorização, de dado, de rota ou de migration; calculadoras fora de escopo.
13. **AC13 (formulário de cadastro; D3).** `PacienteForm.tsx` mantém **local** a lista de valores do `<select>`, exatamente `ativo`, `em_tratamento`, `alta`, `inativo`, nessa ordem, **sem `obito`**, e tira cada rótulo de `statusLabel(valor)`. O `defaultValue="ativo"`, o `name`/`id` `status_paciente` e o envio (`:119`) não mudam. Guardrail de fonte: a sequência dos quatro valores aparece nessa ordem, `'obito'` não aparece no arquivo, e o arquivo chama `statusLabel(`. As opções desenhadas continuam "Ativo", "Em tratamento", "Alta", "Inativo" (provado pela função, AC1).
14. **AC14 (mudança de comportamento declarada na reserva; D1).** Únicas mudanças de texto além de "Em tratamento"/"Óbito" na lista: (a) na lista, valor desconhecido não vazio passa a sair como veio, **sem** `capitalize` (antes saía com a inicial de cada palavra em maiúscula); (b) nas três telas, `null`/vazio/só espaços passa a sair `—` (antes, selo sem texto). Os dois casos só ocorrem com dado fora do `CHECK` ou fora do tipo (`status_paciente` é `NOT NULL` com `CHECK`), e estão provados pelo AC3. A cor de reserva de cada tela não muda: lista com a reserva de `statusColors` (AC8), fichas com a cinza do AC3.

## Proposta de módulo e assinatura (decisões do `@po` D1 e D4)

Padrão do projeto: funções puras de exibição moram em `web/src/lib/lab/` e `web/src/lib/forms/` (ex.: `lib/forms/paciente-form.ts` com `formatIdadePaciente`/`formatPesoKg`; `lib/lab/pet-death.ts`), com teste em `web/tests/unit/` que importa a fonte (`../../src/lib/...ts`). O piso de cobertura de `src/lib/**` é 93/92/92 (`web/tests/coverage-floor.json`, escopo `src/lib/**`, sem exceção para este arquivo): o teste do módulo precisa cobrir todos os ramos.

Assinatura **decidida pelo `@po`** (D1, D4; substitui a proposta do `@sm`):

- **Arquivo:** `web/src/lib/lab/status-paciente.ts` (novo). Teste do módulo: `web/tests/unit/status-paciente.test.ts` (importa `../../src/lib/lab/status-paciente.ts`). Guardrails de fonte: arquivo próprio `web/tests/unit/guardrails/status-paciente.test.ts` (sem importar `src/`, regra de `guardrails-sem-import.test.ts`; arquivo próprio para não inchar `ui-e-textos.test.ts` e para o `@qa` repetir as mutações rodando um arquivo só).
- **Conteúdo (exatamente estes nomes):**
  - `export type StatusPaciente = 'ativo' | 'em_tratamento' | 'alta' | 'obito' | 'inativo'`.
  - `export const STATUS_PACIENTE_LABELS: Readonly<Record<StatusPaciente, { label: string; color: string }>>`, com o conteúdo da seção 2 copiado sem alterar rótulo nem classe. Nome **diferente** de `STATUS_LABELS` de propósito: `web/src/lib/lab/export-format.ts:80` já exporta `STATUS_LABELS` (de `status_ref`) no mesmo diretório, e dois exports homônimos em `src/lib/lab/` convidam o import automático do editor a trazer o errado. O critério do plano ("proíbe uma segunda definição de `STATUS_LABELS`") fica cumprido e reforçado pelo AC4.
  - `export function statusPaciente(valor: string | null | undefined): { label: string; color: string }`: se `valor` é texto e `Object.hasOwn(STATUS_PACIENTE_LABELS, valor)`, devolve `{ label, color }` da entrada; senão, `{ label: <reserva do AC3>, color: 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-science-200' }`.
  - `export function statusLabel(valor: string | null | undefined): string`: `statusPaciente(valor).label`.
  - Sem `import`, sem diretiva (AC10).
- **Cor da lista:** fica onde está (D2); a lista só troca o texto.
- **Servidor × cliente (conferido pelo `@po`):** `pacientes/page.tsx` e `pacientes/[petId]/page.tsx` são componentes de servidor (`async`, sem diretiva); `TutorPetActions.tsx:1` e `PacienteForm.tsx:1` são `'use client'`. Um módulo sem import e sem diretiva entra nos dois grafos sem arrastar código de servidor, e não há segredo nem service role a vazar (invariante 3). O AC10 trava isso por guardrail.

## Tarefas

- [x] T1 (`@dev`). Reproduzir o estado atual antes de mexer: rodar o teste novo (T3) contra a árvore de `9567778` e registrar a falha esperada (módulo ausente) e, com a função de reserva escrita, mostrar no Dev Agent Record o texto cru `em_tratamento`/`obito` que a lista desenha hoje (leitura de `pacientes/page.tsx:190-191`).
- [x] T2 (`@dev`). Criar `web/src/lib/lab/status-paciente.ts` com `StatusPaciente`, `STATUS_PACIENTE_LABELS` (conteúdo idêntico ao da seção 2, copiado, sem retocar rótulo ou classe), `statusPaciente` e `statusLabel`, com a reserva da D1. Sem `import` e sem diretiva (AC10).
- [x] T3 (`@dev`). Teste `web/tests/unit/status-paciente.test.ts`: tabela escrita à mão dos cinco valores e rótulos (AC1); conjunto de chaves exato (AC1); desconhecido, maiúscula, espaço no lugar de `_`, vazio, só espaços, `null`, `undefined`, `'__proto__'`, `'constructor'`, `'toString'`, `'hasOwnProperty'` (AC3); cinco cores e cor de reserva iguais aos literais escritos à mão (AC7 a); cobre todos os ramos (AC10).
- [x] T4 (`@dev`). Guardrails de fonte em `web/tests/unit/guardrails/status-paciente.test.ts` (AC2, AC4, AC5, AC6, AC7 b, AC8, AC10, AC13): (a) `CHECK` único nas migrations, com os cinco valores, e nenhuma outra migration com `CHECK`/`CONSTRAINT` sobre `status_paciente`; (b) varredura de **todo** `web/src` por declaração de `STATUS_LABELS` (exceção nomeada `web/src/lib/lab/export-format.ts`), de `STATUS_PACIENTE_LABELS` fora do módulo e dos literais `'Em tratamento'`/`'Óbito'` fora do módulo; os quatro arquivos de tela importam `'@/lib/lab/status-paciente'`; (c) selo da lista sem `{pet.status_paciente}` cru, sem `capitalize` no `<span>` do selo, com `statusLabel(pet.status_paciente)` dentro dele; coluna da espécie ainda com `capitalize`; (d) `statusColors` da lista com as classes literais de hoje e indexação `statusColors[pet.status_paciente]`; (e) fichas com `statusPaciente(pet.status_paciente)`; (f) módulo sem `import`/`require`/diretiva; (g) formulário com os quatro valores na ordem, sem `'obito'`, com `statusLabel(`. Guardrails **sem número de linha** (casam por texto, como na `LAB-FIX-009`).
- [x] T5 (`@dev`). Trocar o selo da lista: `statusLabel(pet.status_paciente)` como conteúdo; remover `capitalize` do `className` do selo (`pacientes/page.tsx:190`); manter `statusColors` e o resto da coluna; importar com `@/lib/lab/status-paciente`.
- [x] T6 (`@dev`). Trocar as duas fichas: remover a cópia local do mapa em `pacientes/[petId]/page.tsx:71-77` e em `TutorPetActions.tsx:31-37`; `statusInfo = statusPaciente(pet.status_paciente)`. Sem alterar o JSX dos selos (`:229-231`, `:431-436`, `:217-219`).
- [x] T7 (`@dev`, D3 = incluir). `PacienteForm.tsx:33-38`: derivar os rótulos de `statusLabel(value)`, mantendo local a lista de **quatro valores** na ordem de hoje (`ativo`, `em_tratamento`, `alta`, `inativo`; sem `obito`), AC13. Nada mais muda no formulário.
- [x] T8 (`@dev`). Mutações (tabela abaixo): aplicar cada uma sozinha, rodar o arquivo de teste, ver falhar, desfazer (`git checkout --`), conferir `git status --short`; registrar no Dev Agent Record.
- [x] T9 (`@dev`). Gate local: `npm run lint`, `npm run typecheck`, `npm test` na raiz; `git diff --stat` para o AC9; atualizar File List e checkboxes.
- [x] T10 (`@qa`). Gate: conferir AC1 a AC14, repetir pelo menos M1, M2, M3, M15 e M17; confirmar que o e2e `lab-crud.spec.ts:133` não foi editado.
- [ ] T11 (dono, A-09). Conferir na tela a lista e as duas fichas (ver "Limites de verificação").

## Mutações a matar (`@dev` e `@qa`)

Cada uma aplicada sozinha; o arquivo de teste indicado tem de falhar.

| # | Mutação | Quem deve matar |
|---|---|---|
| M1 | Voltar `{pet.status_paciente}` cru como conteúdo do selo da lista | guardrail AC5/AC6 |
| M2 | Recolocar `capitalize` no `className` do selo da lista | guardrail AC5 |
| M3 | Redefinir `const STATUS_LABELS` local em `pacientes/[petId]/page.tsx` ou em `TutorPetActions.tsx` (ou na lista) | guardrail AC4 |
| M4 | Trocar um rótulo no módulo (`Em tratamento` → `Em Tratamento`, ou `Óbito` → `Obito`) | teste do mapa AC1 |
| M5 | Tirar um valor do mapa (por exemplo `inativo`) | teste do mapa AC1 (chaves exatas) e AC3 (cairia na reserva) |
| M6 | Acrescentar um sexto valor ao mapa sem o `CHECK` | teste do mapa AC1 e guardrail AC2 |
| M7 | Trocar `statusLabel` para devolver o valor cru em vez de reserva configurada, ou devolver `undefined` para valor desconhecido | teste AC3 |
| M8 | Consulta ao mapa por `mapa[valor]` sem proteção de protótipo (`'constructor'` devolvendo função) | teste AC3 |
| M9 | A lista deixar de importar do módulo (cópia local com outro nome, literal de rótulo inline) | guardrail AC4 |
| M10 | Mudar uma classe de cor do mapa do módulo (por exemplo `obito` vermelho) | teste AC7 |
| M11 | Mudar `statusColors` da lista (por exemplo `obito` cinza) | guardrail AC8 |
| M12 | Importar `next/*` ou Supabase no módulo | guardrail AC10 (varredura de imports do próprio módulo) |
| M13 | Selo da lista com `statusLabel(pet.status_paciente)` como conteúdo, mas `capitalize` mantido no `className` | guardrail AC5 |
| M14 | Mapa do módulo correto, import feito, mas o selo da lista ainda com `{pet.status_paciente}` cru | guardrail AC5/AC6 |
| M15 | Cor da lista indexada pelo rótulo: `statusColors[statusLabel(pet.status_paciente)]` | guardrail AC8 |
| M16 | Reintroduzir `const STATUS_LABELS` (ou `STATUS_PACIENTE_LABELS`) em outro arquivo de `web/src/lib/` que não seja `export-format.ts` nem o módulo | guardrail AC4 (a)/(b) |
| M17 | `obito` nas opções do formulário (`{ value: 'obito', label: statusLabel('obito') }`) | guardrail AC13 |
| M18 | Trocar a ordem das opções do formulário (ex.: `alta` antes de `em_tratamento`), ou rótulo literal `'Em tratamento'` de volta no formulário | guardrail AC13 / AC4 (c) |
| M19 | Reserva devolvendo `''` (ou o valor cru) para `null`/vazio/só espaços, ou `trim`/`capitalize` aplicado ao valor desconhecido | teste AC3 |
| M20 | Cor de reserva das fichas trocada (ex.: a reserva da lista `bg-slate-50 ...`) | teste AC3/AC7 a |
| M21 | Diretiva `'use client'` ou `import 'server-only'` no módulo | guardrail AC10 |
| M22 | Uma ficha volta a calcular `statusInfo` sem `statusPaciente(...)` (ex.: `STATUS_PACIENTE_LABELS[pet.status_paciente] ?? ...` inline) | guardrail AC7 b |
| M23 | Nova migration de teste (descartável, não commitada) com `ALTER TABLE public.pets ADD CONSTRAINT ... CHECK (status_paciente IN (...))` | guardrail AC2 (b) |
| M24 | Tirar o `capitalize` também da coluna "Espécie" da lista | guardrail AC5 (prova de que a remoção foi só no selo) |

## Como testar a tela sem navegador

A lista é componente de servidor (`async function`, `requireLabClinicContext`) e `TutorPetActions` é de cliente; nenhum dos dois roda em `node --test` sem montar o Next. As stories vizinhas provaram texto de tela assim:

- **`LAB-FIX-009`:** função pura (`formatResumoPetDetalhes`) com teste de valores escritos à mão, mais guardrail de fonte que casa o JSX por texto sem número de linha (`web/tests/unit/paciente-form-idade-exibicao.test.ts`, `:71` e `:167`).
- **`LAB-FIX-013`:** função escolhe o texto, teste dos literais, guardrail de que o componente chama a função.
- Guardrails de textos em `web/tests/unit/guardrails/ui-e-textos.test.ts` leem `pacientes/page.tsx` como texto (`:457`).

Esta story segue o mesmo molde: **função pura prova o texto por valor** (AC1, AC3) e **guardrail de fonte prova a ligação** (AC4 a AC6). O e2e `web/tests/e2e/lab-crud.spec.ts:120-133` cadastra um paciente `em_tratamento` e espera "Em tratamento" na ficha; não cobre a lista, e **esta story não cria e2e** (a lista exigiria sessão autenticada de laboratório; custo fora do 0,25 d do plano). O `@po` pode pedir o contrário em D6.

## Riscos

- **Reserva silenciosa.** Se o banco ganhar um sexto valor, a tela mostraria o valor cru (D1), sem erro. Mitigação: o AC2 (b) faz o guardrail falhar com qualquer migration nova de `CHECK`/`CONSTRAINT` sobre `status_paciente` e manda atualizar o módulo junto.
- **Cor.** Mover o mapa para `src/lib` não pode mudar classe de cor. O projeto usa Tailwind v4 (`web/package.json`, `@import "tailwindcss"` no CSS global, sem `tailwind.config`), cuja detecção automática varre os arquivos do projeto fora do `.gitignore`, inclusive `src/lib` (já há classes de cor em `src/lib`, ex.: `dieta-renal-calculator.ts`). Build não executado pelo `@po`: conferir no CI. AC7/AC8 guardam as classes.
- **Divergência de cor entre lista e fichas** (seção 4) continua; fora desta story (D2).
- **Falso positivo do guardrail** com o `STATUS_LABELS` de `export-format.ts` (outro conceito): coberto por exceção nomeada.
- **Piso de cobertura** de `src/lib/**`: módulo pequeno e coberto por AC10; sem risco esperado.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do @po")

- **D1 (reserva para valor desconhecido, `null`, `undefined` ou vazio).** Hoje as fichas mostram o valor cru em cinza e a lista mostra o cru com `capitalize`. Opções: **A (recomendada)** valor cru como veio para texto não vazio desconhecido, com a cor cinza das fichas, e `'—'` para `null`/`undefined`/vazio (traço já usado na lista para tutor ausente; o campo é `NOT NULL`, então só ocorre por dado ou tipo inesperado); **B** sempre `'—'` ou "Status desconhecido" (esconde o dado que veio e exige texto novo: o `@sm` não inventa rótulo); **C** só o valor cru, sem tratamento de vazio (vazio desenha selo sem texto). Recomendação: **A**.
- **D2 (cores).** Recomendação: **mover só o mapa das fichas (rótulo + cor, sem alterar) e deixar `statusColors` da lista como está**; texto novo e cor antiga na lista. A divergência de cor (óbito vermelho na lista, cinza nas fichas; tons `-50` vs `-100`) é decisão de UX e vira linha nova no plano se o dono quiser unificar. Alternativa: unificar agora usando a cor das fichas na lista (muda o visual da lista, não pedido pelo plano; precisa de parecer de UX).
- **D3 (formulário de cadastro).** `PacienteForm.tsx:33-38` é uma terceira cópia dos mesmos quatro rótulos. Recomendação: **incluir** (T7, 4 linhas; os rótulos hoje batem), mantendo local a lista de quatro valores sem `obito`, para a próxima mudança de rótulo não deixar o formulário para trás. Se o `@po` preferir escopo mínimo, deixar de fora e registrar linha nova; nesse caso o guardrail do AC4 não alcança o formulário.
- **D4 (onde mora o módulo e nomes).** Recomendação: `web/src/lib/lab/status-paciente.ts`, exportando `STATUS_LABELS` (nome que o plano usa), `statusPaciente` e `statusLabel`. Alternativa: acrescentar em `web/src/lib/forms/paciente-form.ts` (já importado pelas duas fichas; mas é módulo de formulário e já grande).
- **D5 (guardrail do `CHECK`).** Recomendação: ler só a migration inicial **e** fixar a lista à mão (AC1/AC2). Alternativa (mais forte, mais frágil): varrer todas as migrations por `CHECK` de `status_paciente` e exigir que a última definição bata com o mapa.
- **D6 (e2e).** Recomendação: **sem e2e novo** (custo, sessão autenticada; provado por função pura e guardrail). A conferência na tela vai ao dono (A-09).
- **D7 (rótulos).** Recomendação: **manter os cinco rótulos como estão** ("Ativo", "Em tratamento", "Alta", "Óbito", "Inativo"). O `@sm` não propôs rótulo novo. Única dúvida possível de redação ao `@po`/`@ux-design-expert`: "Alta" sozinho (alta clínica) pode soar ambíguo num selo; **mantido por não haver pedido de mudança**.

### Parecer de UX

`@ux-design-expert` consta no plano para esta linha, mas **já existe parecer suficiente** para o que a story faz: `LAB-FIX-009`, "Parecer de UX" item 5 (`docs/stories/LAB-FIX-009.linha-de-resumo-do-pet-capitalize-so-na-especie.md`, seção "Parecer de UX (@ux-design-expert)"), que classifica o selo como defeito real, aponta "Em_tratamento"/"Obito" e propõe usar o rótulo de `STATUS_LABELS` movido para módulo compartilhado; a D4 do `@po` confirma. Nenhum texto novo e nenhuma mudança visual além do texto do selo, então **não falta parecer**. O que **só UX decide e fica fora** desta story: unificar as cores entre lista e fichas (D2) e a clareza de "Alta" (D7). Se o `@po` quiser unificar cor, pedir parecer antes. O parecer anterior não foi conferido na tela.

## Validação do @po (Pax, 2026-12-07, árvore `a3f72d2` sobre `9567778`)

**Veredito: GO, 9/10.** Status Draft → Ready.

### Integridade do arquivo (pedido do orquestrador)

O `@sm` relatou que o arquivo mudou em disco depois da escrita, sem saber a origem. Lido do começo ao fim (226 linhas na `a3f72d2`): seções na ordem esperada (Problema, Valor, Levantamento 1 a 5, Comportamento esperado, ACs 1 a 12, Proposta, Tarefas T1 a T11, Mutações M1 a M12, Como testar, Riscos, Decisões D1 a D7, Parecer de UX, Fora de escopo, Limites, Dev Notes, File List, Change Log); nenhum trecho truncado, duplicado, fora de ordem ou estranho ao assunto; UTF-8 sem `CR`, sem caractere invisível (os únicos não ASCII são letras acentuadas do português, `—`, `→` e `·`); termina com quebra de linha. O commit `a3f72d2` é o único que toca o arquivo. Não há como saber o que mudou em disco antes do commit (não existe cópia anterior); o conteúdo commitado é coerente e bate com o código nos pontos conferidos abaixo. **Nada suspeito encontrado.**

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um selo, um módulo, três arquivos de tela mais o formulário; título igual à B-46 |
| 2 | Descrição completa (problema, estado atual) | 1 | Levantamento conferido linha a linha (abaixo); estado na tela declarado como não conferido |
| 3 | Critérios de aceite testáveis | 1 | Depois dos ajustes: AC2 com o algoritmo do guardrail fixado e provado contra a árvore; AC3 com a reserva fechada; AC4 varre todo `web/src`; AC8 com as classes literais; AC13/AC14 novos |
| 4 | Escopo dentro e fora definido | 1 | AC9 lista o que não pode aparecer no diff; cores e "Alta" fora, com pergunta ao dono |
| 5 | Dependências mapeadas | 1 | Nenhuma (plano "—"); sem banco, migration nem rota |
| 6 | Estimativa compatível | 1 | P, 0,25 d; o formulário (D3) acrescenta quatro linhas |
| 7 | Valor claro | 1 | Texto certo e com acento na tela mais vista; um mapa só |
| 8 | Riscos documentados | 1 | Reserva silenciosa agora travada pelo AC2 (b); Tailwind conferido pela configuração |
| 9 | Critério de pronto | 1 | AC11 (gate), T8/T10 (mutações), T11 (dono, A-09) |
| 10 | Alinhamento com plano e fatos do código | 0,5 | Fatos do `@sm` conferem, com três lacunas corrigidas acima: `TutorPetActions` também é desenhado na ficha do paciente; o e2e `:133` usa `.first()`; os conjuntos de valores das rotas de escrita não estavam listados. Desvio consciente do plano: o mapa exportado se chama `STATUS_PACIENTE_LABELS` (D4) |

Total 9,5, arredondado para 9 por conservadorismo.

### Fatos conferidos no código (árvore `a3f72d2`, igual a `9567778` fora desta story)

- **`CHECK`:** `supabase/migrations/20260531000000_full_schema_setup.sql:97`, cinco valores. Varredura de todas as migrations (comentários retirados) pela expressão `CHECK (status_paciente IN (...))`: uma ocorrência só, nesse arquivo. Nenhuma instrução de outra migration tem `status_paciente` com `CHECK`/`CONSTRAINT`. As migrations que citam `status_paciente` (`20261118120000_security_audit_total_hardening.sql`, `20261119120000_pet_death_audit_workflow.sql`, `20261202120300_iter003_tutores_pets_write_rpc.sql`) só leem ou gravam o valor e validam em PL/pgSQL; nenhuma troca o `CHECK`. A última migration da árvore é `20261204120000_pets_peso_tres_casas.sql` (peso, não status).
- **Duas cópias de `STATUS_LABELS`:** `pacientes/[petId]/page.tsx:71-77` e `TutorPetActions.tsx:31-37`, idênticas (conferido). Reserva idêntica nos dois: `:201` e `:78`.
- **Lista:** `pacientes/page.tsx:79-85` (`statusColors`), `:190` (`capitalize` e indexação pelo valor), `:191` (`{pet.status_paciente}` cru), `:185` (espécie com `capitalize`, fica).
- **Formulário:** `PacienteForm.tsx:1` `'use client'`; `statusOptions` em `:33-38` (quatro valores, sem `obito`), desenhadas em `:227-229`, `defaultValue="ativo"` em `:224`.
- **Outro `STATUS_LABELS`:** `web/src/lib/lab/export-format.ts:80` (`status_ref`), usado por `export-csv.ts:1,44` e `export-xlsx.ts:1,59` e fixado por `web/tests/unit/lab-export-output.test.ts:295`. Não é tocado.
- **Testes existentes que leem os arquivos tocados:** `web/tests/unit/guardrails/ui-e-textos.test.ts:348-354` (lê `TutorPetActions.tsx`; nada sobre o mapa) e `:454-480` (lê `pacientes/page.tsx`; paginação). Nenhum deles fixa o mapa, o selo ou o `capitalize`; continuam válidos depois da mudança.
- **Runner e cobertura:** `web/scripts/run-unit-tests.mjs:44-46` (`--experimental-strip-types`, cobertura de `src/**` carregado); piso `src/lib/**` 93/92/92 em `web/tests/coverage-floor.json`. `tsconfig.json`: `lib` `esnext` (`Object.hasOwn` disponível; já usado em `src/lib/clinical/eletrolitos-produtos.ts`).
- **Não conferido:** a tela (sem navegador); `lint`, `typecheck` e `test` (nenhum código mudou nesta etapa); build do Tailwind.

## Decisões do @po

- **D1, reserva: alternativa A, fechada.** Texto não vazio fora dos cinco → o valor exatamente como veio (sem `capitalize`, sem `trim`); `null`, `undefined`, `''` e só espaços → `—`. Cor de reserva: cada tela mantém a sua (fichas, cinza `bg-slate-100 ...`, devolvida por `statusPaciente`; lista, a reserva de `statusColors`). Razão: nas fichas, o caso desconhecido não muda (já é o cru em cinza); mostrar o dado que veio ajuda a achar o erro, e o `@sm` não inventa rótulo ("Status desconhecido" seria texto novo sem parecer). As duas mudanças de comportamento que restam (lista sem `capitalize` no desconhecido; `—` no vazio, nas três telas) só acontecem com dado fora do `CHECK`/`NOT NULL` e ficam declaradas no AC14.
- **D2, cores: mover o mapa das fichas sem alterar e deixar `statusColors` da lista como está.** Razão: o plano pede só o texto; unificar cor muda o visual da lista e é decisão de UX. Nenhuma classe de cor muda em nenhuma tela (AC7, AC8, mutações M10, M11, M15, M20). A divergência de cor (óbito vermelho na lista e cinza nas fichas; tons `-50` contra `-100`; `ativo` igual a `alta` na lista) vai como pergunta ao dono, sem linha nova no plano até ele responder.
- **D3, formulário: entra.** Razão: é a terceira cópia dos mesmos rótulos, a mudança é de quatro linhas e o próximo ajuste de rótulo não deixa o formulário para trás. `obito` continua fora das opções (a RPC recusa `obito` por escrita comum, `20261202120300_iter003_tutores_pets_write_rpc.sql:481-485`, e a rota de criação também, `api/pets/route.ts:27`) e a ordem não muda (AC13, mutações M17 e M18).
- **D4, local e nome: `web/src/lib/lab/status-paciente.ts`, mapa `STATUS_PACIENTE_LABELS`, funções `statusPaciente` e `statusLabel`.** Razão do local: junto de `pet-death.ts` e dos módulos de exibição do laboratório; `lib/forms/paciente-form.ts` é de formulário. Razão do nome: evitar dois exports `STATUS_LABELS` no mesmo diretório (ver Proposta). Piso de cobertura: risco nulo se o AC10 for cumprido; o módulo novo, carregado e com 100% dos ramos cobertos, só pode subir a média de `src/lib/**`. Se o `@dev` medir queda, a story não fecha (AC11).
- **D5, guardrail do `CHECK`: varrer todas as migrations, com regra que não fica frágil.** Razão: as migrations são append-only, então a ocorrência da migration inicial nunca muda; o guardrail exige que ela seja a **única** e falha com qualquer migration nova que crie ou troque `CHECK`/`CONSTRAINT` de `status_paciente` (AC2). Não depende de número de linha nem de ordem de arquivos, e a expressão foi provada contra a árvore atual sem falso positivo. A lista dos cinco fica escrita à mão no guardrail e no teste do mapa.
- **D6, sem e2e novo: aceito.** Razão: o texto por valor é provado pela função pura; a ligação função → selo, pelos guardrails; um e2e da lista exigiria sessão autenticada de laboratório e dado sintético em `em_tratamento` e `obito`, fora do 0,25 d. O e2e existente da ficha (`lab-crud.spec.ts:133`) continua sem edição. Fica para a conferência do dono (A-09): abrir `/lab/pacientes` com pacientes sintéticos em `em_tratamento` e `obito` e ver "Em tratamento" e "Óbito" (sem sublinhado, com acento); abrir a ficha de um deles e a ficha do tutor e ver os selos iguais a antes; abrir o cadastro e ver as quatro opções de sempre; tema claro e escuro.
- **D7, rótulos: os cinco ficam como estão.** "Alta" sozinho num selo pode ser lido como "prioridade alta" em vez de "alta clínica": fica como **pergunta para o dono**, que não bloqueia esta story e não muda texto agora.

### Perguntas para o dono (não bloqueiam)

1. **"Alta" no selo:** manter "Alta" ou trocar por algo como "Alta clínica"? Se trocar, vira linha própria (muda o texto nas três telas e no formulário, com parecer de UX).
2. **Cores do selo:** unificar a cor entre a lista e as fichas (hoje óbito é vermelho na lista e cinza nas fichas)? Se sim, vira linha própria com parecer de UX.

## Fora de escopo

- Unificar cores do selo entre lista e fichas (D2).
- Rótulo único de espécie e `capitalize` da espécie (linha B-47 do plano).
- O `STATUS_LABELS` de `status_ref` em `web/src/lib/lab/export-format.ts:80`.
- Qualquer mudança em `CHECK`, migration, RPC, rota, autorização, `proxy.ts`, dados ou calculadoras.
- Filtro por status na lista, ordenação por status, ou novo status.
- E2E novo (D6).
- Leitor de tela e acessibilidade do selo (não conferido; só texto).

## Limites de verificação (declarados)

- **Não conferido na tela:** nenhum navegador neste ambiente. O texto desenhado hoje ("Em_tratamento", "Obito") foi deduzido da fonte e da regra CSS, e o texto depois da correção será provado por função pura e guardrail. Vai para a **conferência do dono (A-09)**: abrir `/lab/pacientes` com pacientes em `em_tratamento` e `obito` (dados sintéticos de teste) e ver "Em tratamento" e "Óbito" sem sublinhado, mais as fichas do paciente e do tutor iguais a antes, em tema claro e escuro.
- O guardrail do `CHECK` (D5) detecta `CHECK`/`CONSTRAINT` sobre `status_paciente` escrito em SQL nas migrations; não detecta mudança feita fora das migrations (ex.: direto no banco), o que o invariante 1 já proíbe.
- Cores não conferidas visualmente; só as classes, por texto.
- `npm run lint`, `typecheck` e `test` **não foram executados** nesta etapa (story em rascunho; nenhum código mudou).

## Dev Notes

Referências (árvore `9567778`, conferidas por leitura; guardrails não podem depender de número de linha):

- Selo da lista: `web/src/app/lab/pacientes/page.tsx:190-191` (`<span ... capitalize ${statusColors[pet.status_paciente] ?? '...'}>` e `{pet.status_paciente}`); `statusColors`: `:79-85`; coluna da espécie com `capitalize` (fica): `:185`; consulta: `:48` (`status_paciente` no `select`); tipo do dado: `:64`.
- Ficha do paciente: `web/src/app/lab/pacientes/[petId]/page.tsx:71-77` (mapa), `:201` (reserva), `:229-231` e `:431-436` (selos), `:180` e `:247` (condição de óbito, não tocar).
- Ficha do tutor: `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:31-37` (mapa), `:78` (reserva), `:217-219` (selo), `:79` e `:172` (lógica, não tocar); `web/src/app/lab/tutores/[id]/page.tsx:80` e `:183` (lógica, não tocar).
- Formulário: `web/src/app/lab/pacientes/novo/PacienteForm.tsx:33-38` e `:227-229`.
- `CHECK`: `supabase/migrations/20260531000000_full_schema_setup.sql:96-97`. RPC (quatro valores): `supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql:484`.
- Padrão de módulo puro e teste: `web/src/lib/forms/paciente-form.ts`, `web/tests/unit/paciente-form-idade.test.ts` (importa `../../src/lib/forms/paciente-form.ts`); guardrails de fonte: `web/tests/unit/guardrails/ui-e-textos.test.ts`; regra "guardrail não importa `src/`": `web/tests/unit/guardrails/guardrails-sem-import.test.ts`.
- Piso de cobertura: `web/tests/coverage-floor.json` (`src/lib/**` 93/92/92).
- Imports com caminho absoluto `@/lib/...` (Artigo VI); `TutorPetActions.tsx` é `'use client'`.
- Consulta ao mapa por chave com proteção de protótipo (`Object.hasOwn`), porque o valor vem do banco como `string`.
- `web/AGENTS.md`: APIs do Next 16 diferem; esta story não toca em API do Next.
- Contexto cruzado: `docs/stories/LAB-FIX-009...` (origem), `LAB-FIX-013...` (molde de story e de guardrail). Não consultei `accumulated-context.md` (não existe no repositório; não conferido).

## Dev Agent Record (`@dev`, Dex, 2026-12-07)

**Modo:** YOLO, TDD. Worktree sobre `be86d0e` (base `82c729c` = `origin/main`). Evidências fora do repositório (scratchpad da sessão): `red.out`, `green.out`, `mutations-summary.out`, `npm-test.out`, `gate.out`, `build.out` e o script `mutate.py`.

### Commits

- `503c016` `test(lab): selo de status do paciente com rótulo compartilhado, vermelho [B-46]`
- `362af65` `fix(lab): selo de status do paciente com rótulo único em lib/lab/status-paciente [B-46]`
- este commit de story (`docs(story): ...`)

### T1, vermelho (testes novos contra o código de `be86d0e`, sem o módulo)

Comando: os dois arquivos novos e `guardrails-sem-import.test.ts`. Resultado: 19 testes de topo, 6 passam, 13 falham. O arquivo do mapa falha inteiro com `ERR_MODULE_NOT_FOUND` (`src/lib/lab/status-paciente.ts` ausente). Passam de propósito, porque guardam o que já está certo e não pode mudar: AC2 a/b (o `CHECK` único com os cinco valores; nenhuma outra migration com `CHECK`/`CONSTRAINT` sobre `status_paciente`), AC8 `statusColors` com as cinco classes de hoje, e os três de `guardrails-sem-import`. Texto cru que a lista desenha hoje, mostrado pela falha do AC5/AC6: `expected: '{statusLabel(pet.status_paciente)}'`, `actual: '{pet.status_paciente}'`; classe do selo hoje com `capitalize` (`actual: "inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${statusColors[pet.status_paciente] ?? '...'}"`). Ou seja, o DOM da lista recebe `em_tratamento`/`obito` e o CSS desenha "Em_tratamento"/"Obito" (dedução pela regra CSS, não conferida na tela). AC4 a acusou as duas cópias de `STATUS_LABELS` (`pacientes/[petId]/page.tsx` e `TutorPetActions.tsx`); AC7 b acusou a consulta `STATUS_LABELS[pet.status_paciente] ?? {...}` nas duas fichas.

### Verde

Mesmos arquivos mais `ui-e-textos.test.ts`: 50 testes, 50 passam. Os dois arquivos novos somam 22 testes (7 do mapa, 15 de guardrail).

### Implementação

- `web/src/lib/lab/status-paciente.ts`: `StatusPaciente`, `STATUS_PACIENTE_LABELS` (rótulos e classes copiados da seção 2 sem retoque), `statusPaciente(valor)` e `statusLabel(valor)`. Consulta por `Object.hasOwn`; devolve sempre um objeto novo `{ label, color }`; reserva da D1: texto não vazio fora dos cinco sai como veio, `null`/`undefined`/vazio/só espaços sai `—`, cor cinza das fichas. Sem import, sem diretiva, sem `enum`/`namespace`.
- Lista: import de `statusLabel`; selo com `{statusLabel(pet.status_paciente)}`; `capitalize` removido só do selo; `statusColors` e a indexação por `pet.status_paciente` intactos; espécie com `capitalize` (B-47).
- Fichas: cópia local do mapa removida; `const statusInfo = statusPaciente(pet.status_paciente)`; JSX dos três selos sem mudança.
- Formulário: mesma lista local de quatro valores, na mesma ordem, sem `obito`; cada rótulo por `statusLabel('<valor>')`; `defaultValue`, `id`/`name` e envio sem mudança.
- `git diff -w 82c729c -- web/src/app`: só o import, a troca do conteúdo do selo da lista, a remoção de `capitalize` do selo, as linhas dos mapas removidas, as duas atribuições de `statusInfo` e os quatro rótulos do formulário. Nenhuma string de classe `bg-*`/`text-*` alterada.

### Decisões de implementação

- [AUTO-DECISION] Formato das opções do formulário → objeto `{ value: 'x', label: statusLabel('x') }` por linha (reason: diff de quatro linhas, mesmo formato da M17 da story; o guardrail exige que o argumento de `statusLabel` seja o próprio `value`, o que mata a troca de rótulo entre opções).
- [AUTO-DECISION] Guardrail do selo da lista compara a classe inteira com um literal escrito à mão (reason: prende de uma vez `capitalize`, a indexação `statusColors[pet.status_paciente]` e a reserva da lista, AC5 e AC8).
- [AUTO-DECISION] Guardrail AC4 c casa também crase além de aspas simples e duplas (reason: um template literal `` `Óbito` `` também seria cópia do rótulo; sem falso positivo na árvore atual).
- IDS: REUSE do padrão de módulo puro de `src/lib/lab/` e do molde de guardrail de `ui-e-textos.test.ts`; CREATE do módulo (exigido pela D4) e dos dois arquivos de teste (exigidos pela story).

### T8, mutações (47 aplicadas, 0 vivas)

Cada uma sozinha, com os dois arquivos de teste novos, restauração por `git checkout --` (ou remoção do arquivo criado) e `git status --porcelain` vazio conferido depois de cada uma.

| # | Quem matou |
|---|---|
| M1, M14 (`{ pet.status_paciente }` com espaços) | AC5/AC6 (selo) |
| M2, M13 (`capitalize` no fim da classe) | AC5 (capitalize) e AC8 (classe literal) |
| M3 (lista, ficha do paciente, `TutorPetActions`) | AC4 a |
| M4 (`Em Tratamento`; `Obito`) | AC1 rótulos e AC7 a |
| M5 | AC1 chaves exatas, AC1 rótulos, AC7 a |
| M6 | AC1 chaves exatas e AC3 (o valor novo deixa de cair na reserva). O guardrail AC2 **não** mata a M6 sozinho: ele não pode importar o módulo (regra de `guardrails-sem-import`); a ligação é transitiva, como a story prevê |
| M7 (valor cru; `undefined`) | AC1/AC3 |
| M8 (`valor in mapa`; `mapa[valor]`) | AC3 protótipo e AC10 (`Object.hasOwn`) |
| M9 | AC4 c, AC4 import, AC5/AC6 |
| M10 | AC7 a |
| M11 | AC8 `statusColors` |
| M12 (`next/headers`; `@/lib/supabase/server`) | AC10 (e o arquivo do mapa deixa de carregar) |
| M15 | AC8 classe literal |
| M16 (`STATUS_LABELS` em `src/lib/lab/`; `STATUS_PACIENTE_LABELS` em `src/lib/forms/`) | AC4 a; AC4 b |
| M17, M18 (ordem trocada) | AC13 |
| M18 (rótulo literal no formulário) | AC4 c e AC13 |
| M19 (`''`; valor cru no vazio; `trim`; `capitalize`; só espaços como texto) | AC3 |
| M20 | AC3 (cor de reserva) |
| M21 (`'use client'`; `server-only`) | AC10 |
| M22 (ficha do paciente; `TutorPetActions`) | AC7 b |
| M23 (`ADD CONSTRAINT ... CHECK (status_paciente IN ...)`; `DROP CONSTRAINT` sobre o `CHECK`) | AC2 a e b; AC2 b |
| M24 | AC5 (espécie) |
| X1 rótulo da ficha em caixa alta; X2 classe do selo do `TutorPetActions` | AC7 b |
| X3 `defaultValue` do formulário; X6 opção com rótulo de outro valor | AC13 |
| X4 literal `"Óbito"` em outra tela | AC4 c |
| X5 rótulos de `ativo` e `alta` trocados | AC1 e AC7 a |
| X7 `enum` no módulo | AC10 (e o arquivo do mapa deixa de carregar) |
| X8 import relativo na ficha do tutor | AC4 import |

### T9, gate local (raiz do worktree)

- `npm run lint`: verde. `npm run typecheck`: verde. `npm run check:migrations`: PASS (45 arquivos, manifesto inalterado).
- `npm test`: 1298 testes, 1298 passam (base 1276 + 22 novos). Cobertura `src/lib/**`: 94,13% linhas / 93,37% ramos / 94,15% funções (piso 93/92/92; base 94,11/93,36/94,13). `src/app/api/**`: 92,10 / 86,83 / 95,12 (piso 91/84/94; igual à base). `status-paciente.ts`: 100/100/100. "Piso de cobertura: OK." `npm --prefix web run check:coverage`: OK.
- `npm run build` em `web/`: verde ("Compiled successfully"), sem erro de import entre servidor e cliente.
- AC9: `git diff --name-only 82c729c..HEAD` lista só o módulo, os quatro arquivos de tela, os dois testes e esta story. Nada em `supabase/`, `web/src/app/api/`, `proxy.ts`, `lib/server-*`, `lib/supabase/`, `web/tests/e2e/` (o `lab-crud.spec.ts` não foi tocado), `coverage-floor.json` ou `package.json`.

### Self-critique e DoD

- Sem PII: os testes usam só valores de status, rótulos e classes; nenhuma pessoa, clínica ou dado clínico.
- Sem número de linha nos guardrails; todos os esperados escritos à mão.
- Nenhum teste existente foi pulado, desabilitado ou enfraquecido.

### Desvios e limites

- T1 pede o vermelho "contra a árvore de `9567778`"; rodei contra `be86d0e` (base `82c729c` mais os commits da story), que é a árvore entregue a este `@dev`. O código das telas é o descrito no levantamento (conferido pelo vermelho).
- **Não conferido:** a tela (sem navegador; vai para T11, dono, A-09); o e2e `lab-crud.spec.ts` (não executado, sem Playwright instalado; não editado); o CSS gerado pelo Tailwind para as classes movidas para `src/lib` (o build passou, mas não inspecionei o CSS de saída).

## File List (prevista)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab/status-paciente.ts` | novo |
| `web/src/app/lab/pacientes/page.tsx` | selo: `statusLabel`, sem `capitalize` |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | remove cópia local; importa do módulo |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | remove cópia local; importa do módulo |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx` | rótulos por `statusLabel` (D3, AC13) |
| `web/tests/unit/status-paciente.test.ts` | novo |
| `web/tests/unit/guardrails/status-paciente.test.ts` | novo; guardrails AC2, AC4, AC5, AC6, AC7 b, AC8, AC10, AC13 |
| `docs/stories/LAB-FIX-014.selo-de-status-do-paciente-com-rotulo-compartilhado.md` | esta story |
| `docs/plano-conclusao-2026-12.md` | só o orquestrador, ao concluir |

## File List (real, `@dev`)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab/status-paciente.ts` | novo |
| `web/src/app/lab/pacientes/page.tsx` | selo: `statusLabel`, sem `capitalize` |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | remove cópia local; `statusPaciente` |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | remove cópia local; `statusPaciente` |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx` | rótulos por `statusLabel` |
| `web/tests/unit/status-paciente.test.ts` | novo (7 testes) |
| `web/tests/unit/guardrails/status-paciente.test.ts` | novo (15 testes) |
| `docs/stories/LAB-FIX-014.selo-de-status-do-paciente-com-rotulo-compartilhado.md` | esta story |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-07 · **Base:** `82c729c` · **Cabeça revisada:** `b240afe` · **Gate:** `docs/qa/gates/LAB-FIX-014-selo-de-status-do-paciente-com-rotulo-compartilhado.yml`

**Veredito: PASS**, com duas condições abertas: COND-LF14-01 (CI do PR verde, inclusive E2E, do orquestrador/`@devops`) e COND-LF14-02 (conferência na tela pelo dono, A-09, T11; não bloqueia o merge, D6).

- **Escopo (AC9):** `git diff --name-only 82c729c..HEAD` igual à File List real; nada em `supabase/`, `src/app/api/`, `proxy.ts`, `lib/server-*`, `lib/supabase/`, `tests/e2e/`, `coverage-floor.json` ou `package.json`.
- **Cores (AC7, AC8):** nenhuma string de classe `bg-*`/`text-*`/`border-*` nova ou alterada nas telas; os mapas antigos das duas fichas eram idênticos entre si e ao módulo; `statusColors` e reserva da lista idênticos antes e depois. Conferido valor por valor por script (cinco valores, desconhecido, vazio, só espaços, `null`, `undefined`, chaves de protótipo).
- **Texto visível:** com dado válido, só a lista muda, e só em `em_tratamento` ("Em_tratamento" → "Em tratamento") e `obito` ("Obito" → "Óbito"). Bordas conforme AC3/AC14; a chave de protótipo nas fichas (antes selo vazio, agora o texto em cinza) é exigida pelo AC3 e não está listada no AC14 (INFO-LF14-02).
- **TDD:** vermelho refeito sobre `82c729c` (19 testes, 13 falham pelo motivo certo: módulo ausente, cópias de `STATUS_LABELS`, `{pet.status_paciente}` cru, `capitalize` no selo, consulta antiga nas fichas, rótulos literais no formulário); verde 50/50.
- **Módulo puro (AC10):** sem import nem diretiva; `npm run build` verde (servidor e cliente importam o módulo); `bg-blue-100`, hoje usada só no módulo, aparece no CSS gerado, logo o Tailwind v4 varre `src/lib`.
- **Mutações:** 47 do `@dev` rodadas de novo (47 mortas, inclusive M1, M2, M3, M15 e M17) e 32 próprias (25 mortas, 3 equivalentes justificadas, 4 vivas). Vivas: `capitalize` no `<td>` pai do selo (TEST-LF14-01, low), cópia do mapa com outro nome e escapes unicode (TEST-LF14-02, low), troca dos valores por DOMAIN/ENUM numa migration nova (TEST-LF14-03, low; dentro da letra do AC2).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1298/1298 (`src/lib/**` 94,13/93,37/94,15; `src/app/api/**` 92,10/86,83/95,12; "Piso de cobertura: OK."), `check:migrations` PASS.
- **E2E:** `lab-crud.spec.ts` sem diff; a única asserção de texto de status em `web/tests/e2e/` é a da ficha (`:133`, "Em tratamento", continua válida); nenhuma depende do texto antigo do selo da lista. Não executado aqui.
- **Pergunta ao dono (preexistente, não é regressão):** "Óbito" é vermelho na lista e cinza nas fichas; "Ativo" e "Alta" têm a mesma cor na lista (INFO-LF14-01).
- **Não executado:** navegador, E2E, CI do PR, tsc/ESLint das mutações, CodeRabbit (só WSL).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho: levantamento do `CHECK` (cinco valores, nenhuma migration posterior), das duas cópias idênticas de `STATUS_LABELS`, dos três lugares que desenham o selo, das cores divergentes, módulo proposto, 12 ACs, 12 mutações e decisões D1 a D7 para o `@po` | `@sm` (River) |
| 2026-12-07 | 0.2 | Validação: GO 9/10, Draft → Ready. Integridade do arquivo conferida (nada suspeito). Levantamento corrigido (`TutorPetActions` também na ficha do paciente; e2e `:133` com `.first()`; conjuntos de valores das rotas). D1 a D7 decididas: reserva A fechada (AC3, AC14 novo); cores intactas (AC8 com literais); formulário incluído (AC13 novo); mapa `STATUS_PACIENTE_LABELS` em `web/src/lib/lab/status-paciente.ts`; guardrail do `CHECK` em todas as migrations (AC2); sem e2e novo; rótulos mantidos. AC4 varre todo `web/src`; AC10 exige módulo sem import nem diretiva. Mutações M13 a M24 acrescentadas. Duas perguntas ao dono | `@po` (Pax) |
| 2026-12-07 | 0.3 | Implementação por TDD: módulo `status-paciente.ts`, selo da lista com rótulo e sem `capitalize`, fichas e formulário no módulo; 22 testes novos; 47 mutações mortas (M1 a M24 e X1 a X8); `lint`, `typecheck`, `test` (1298), `check:migrations` e `build` verdes. Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-07 | 0.4 | Gate do `@qa`: PASS com COND-LF14-01 (CI do PR) e COND-LF14-02 (tela, dono). Vermelho e verde refeitos; 79 mutações (72 mortas, 3 equivalentes, 4 vivas registradas como TEST-LF14-01 a 03, low); nenhuma cor mudou; gate local verde e build verde. Status não alterado | `@qa` (Quinn) |
| 2026-12-07 | 1.0 | PR #83 mesclado (`d43fe5d`); CI do PR: run `47736292819` (`pull_request`, cabeça `adf9237`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1309 testes, `src/lib/**` 94.13%, 93.37% e 94.15% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores; o status "Vercel" na cabeça ficou em *Deployment rate limited* (limite de publicações da conta, B-62), não é check de teste. CI do `main`, run `47820469780` (`push`, `d43fe5d`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1309 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* (12:29 UTC; a produção volta a coincidir com o `main`). Plano atualizado (B-46 Concluída; TEST-LF14-01 e TEST-LF14-02 anotados na B-47); anotação de fechamento no gate da LAB-FIX-009. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
