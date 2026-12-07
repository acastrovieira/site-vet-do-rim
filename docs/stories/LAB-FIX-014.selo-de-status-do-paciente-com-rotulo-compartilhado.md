# LAB-FIX-014 — Selo de status do paciente: rótulo único e compartilhado ("Em tratamento" e "Óbito", não "Em_tratamento" e "Obito")

**Status:** Draft (2026-12-07; `@sm`, River; aguarda validação do `@po`)
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-07 · **Validação:** pendente (`@po`)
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

Só leem o valor (sem desenhar o texto do status): `web/src/app/lab/tutores/[id]/page.tsx:80` (`.neq('status_paciente', 'inativo')`) e `:183` (`pet.status_paciente === 'obito'` só escurece o cartão; o texto do selo sai do `TutorPetActions`); `pacientes/[petId]/page.tsx:180` e `:247` (condição de óbito); `TutorPetActions.tsx:79` e `:172`; `api/pets/route.ts`, `api/pets/[id]/route.ts`, `api/pets/[id]/obito/route.ts` (servidor, sem texto de tela).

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

## Critérios de Aceitação

1. **AC1 (mapa, cinco valores, esperado escrito à mão).** Existe um módulo compartilhado (D1/D4: `web/src/lib/lab/status-paciente.ts`, ver proposta) com o mapa tipado de rótulos de status do paciente. O teste do mapa usa uma tabela **escrita à mão** (literais no teste, sem reutilizar o mapa para produzir o esperado) com exatamente: `ativo` → `Ativo`; `em_tratamento` → `Em tratamento`; `alta` → `Alta`; `obito` → `Óbito`; `inativo` → `Inativo`; e confere que o conjunto de chaves do mapa tem **exatamente esses cinco** (nem a mais, nem a menos).
2. **AC2 (os cinco valores do `CHECK`, ligação com o banco).** Um guardrail de fonte lê o `CHECK` em `supabase/migrations/20260531000000_full_schema_setup.sql` (a expressão `status_paciente IN (...)`), extrai os valores e confere que são **os mesmos cinco** do mapa (se alguém trocar o `CHECK` em migration nova e esquecer o mapa, o guardrail só vê a migration inicial; por isso o teste também fixa a lista dos cinco à mão, AC1, e a limitação vai declarada em "Limites de verificação"). *Opcional, decisão do `@po` (D5): varrer todas as migrations atrás de novo `CHECK` de `status_paciente`.*
3. **AC3 (valor desconhecido e vazio, D1).** A função `statusLabel(valor)` devolve o rótulo para os cinco valores; para um valor fora dos cinco (ex.: `'arquivado'`) e para `''`, `null` e `undefined` devolve o resultado fixado pelo `@po` em D1 (recomendação: o valor cru como veio, para texto não vazio, que é o comportamento de hoje nas duas fichas; `'—'` para `null`, `undefined` e vazio, igual ao traço que a lista já usa para tutor ausente). Teste com esperado escrito à mão, incluindo que `'__proto__'` e `'constructor'` **não** devolvem membro herdado do objeto (consulta por `Object.hasOwn`/mapa sem protótipo).
4. **AC4 (os três lugares usam o módulo).** Guardrail de fonte: `pacientes/page.tsx`, `pacientes/[petId]/page.tsx` e `tutores/[id]/TutorPetActions.tsx` importam do módulo compartilhado (caminho absoluto `@/lib/lab/status-paciente`, Artigo VI) e **nenhum dos três** contém `const STATUS_LABELS` nem outro literal `Record<string, { label: string; color: string }>` de status do paciente. O guardrail varre todos os `.ts`/`.tsx` de `web/src/app` e `web/src/components` e falha se achar `STATUS_LABELS` declarado fora do módulo e fora de `web/src/lib/lab/export-format.ts` (que é de `status_ref`, exceção nomeada no teste com comentário).
5. **AC5 (selo da lista sem valor cru e sem `capitalize`).** Guardrail de fonte em `pacientes/page.tsx`: o JSX do selo **não** contém `{pet.status_paciente}` (nem `{p.status_paciente}`) como filho de texto, e o `<span>` do selo **não** contém a classe `capitalize`. A coluna "Espécie" da mesma página mantém o `capitalize` (`:185`, fora do escopo; o teste prova que a remoção foi só no selo).
6. **AC6 (o texto que a lista desenha).** O selo da lista usa `statusLabel(pet.status_paciente)` (ou o campo `label` do mapa) como conteúdo; o teste de fonte exige essa chamada dentro do `<span>` do selo. O texto final por valor fica provado pela função pura (AC1/AC3); a ligação função→selo, pelo guardrail (AC4/AC5/AC6). Nada disso substitui a conferência na tela (ver "Limites de verificação").
7. **AC7 (as duas fichas continuam iguais).** As fichas do paciente e do tutor continuam mostrando "Ativo", "Em tratamento", "Alta", "Óbito", "Inativo" e a mesma reserva de cor cinza para valor desconhecido: o teste prova que `statusInfo.label` e `statusInfo.color` agora vêm do módulo e que as classes de cor do mapa são **as mesmas** da seção 2 (comparadas com literais escritos à mão no teste), para a mudança de lugar não alterar o visual das fichas. O e2e existente `web/tests/e2e/lab-crud.spec.ts:133` (`getByText('Em tratamento', { exact: true })`) continua verde sem edição.
8. **AC8 (cores da lista não mudam nesta story).** O mapa `statusColors` da lista continua com os mesmos valores de hoje (D2); o teste de fonte prova que a chave de cor continua o valor do banco e que as classes de `obito` na lista continuam as de hoje. Nenhuma classe de cor muda em nenhuma tela.
9. **AC9 (nada fora do escopo mudou).** `git diff --stat` do `@dev` lista só: o módulo novo, as três páginas/componentes, (se D3 = incluir) `PacienteForm.tsx`, os testes e esta story. **Nenhum** arquivo em `supabase/`, `web/src/app/api/`, `web/src/proxy.ts`, `web/src/lib/server-*` nem em calculadoras. Verificação: `git diff --name-only <base>..HEAD` conferido na File List e no gate.
10. **AC10 (cobertura do módulo novo).** O módulo novo em `web/src/lib/` fica coberto pelo teste do AC1/AC3 (todos os ramos de `statusLabel`: valor conhecido, desconhecido, vazio/ausente), de modo que `src/lib/**` não cai abaixo do piso 93/92/92 (`web/tests/coverage-floor.json`). O módulo **não** importa `next`, `react` nem Supabase (puro; carregável em `node --test`).
11. **AC11 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz; `npm run check:coverage` conforme o CI (job "Quality Gates") sem violação.
12. **AC12 (invariantes).** Sem PII em teste, fixture, log ou story (valores de status e rótulos fixos; nenhum nome de paciente, tutor ou clínica); nenhuma mudança de autorização, de dado, de rota ou de migration; calculadoras fora de escopo.

## Proposta de módulo e assinatura (decisões do `@po` D1 e D4)

Padrão do projeto: funções puras de exibição moram em `web/src/lib/lab/` e `web/src/lib/forms/` (ex.: `lib/forms/paciente-form.ts` com `formatIdadePaciente`/`formatPesoKg`; `lib/lab/pet-death.ts`), com teste em `web/tests/unit/` que importa a fonte (`../../src/lib/...ts`). O piso de cobertura de `src/lib/**` é 93/92/92 (`web/tests/coverage-floor.json`, escopo `src/lib/**`, sem exceção para este arquivo): o teste do módulo precisa cobrir todos os ramos.

Proposta (recomendada pelo `@sm`):

- **Arquivo:** `web/src/lib/lab/status-paciente.ts` (novo). Teste: `web/tests/unit/status-paciente.test.ts`. Guardrail de fonte: no arquivo de guardrails de interface (`web/tests/unit/guardrails/ui-e-textos.test.ts`) ou, se o `@po` preferir arquivo próprio, `web/tests/unit/guardrails/status-paciente.test.ts` (sem importar `src/`, regra de `guardrails-sem-import.test.ts`).
- **Conteúdo:**
  - `export type StatusPaciente = 'ativo' | 'em_tratamento' | 'alta' | 'obito' | 'inativo'`.
  - `export const STATUS_PACIENTE: Readonly<Record<StatusPaciente, { label: string; color: string }>>` (mesmo conteúdo da seção 2, texto e classes sem alteração; nome do mapa a critério do `@dev`, **desde que** não seja `STATUS_LABELS` fora do módulo se o guardrail do AC4 procura esse nome; ver T4: o guardrail procura o literal `STATUS_LABELS` em qualquer arquivo fora do módulo e de `export-format.ts`, então o módulo pode exportar `STATUS_LABELS` com esse nome, que é o que o plano pede).
  - `export function statusPaciente(valor: string | null | undefined): { label: string; color: string }`: devolve a entrada do mapa, ou a reserva (rótulo cru e cor cinza `'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-science-200'`, a reserva das fichas hoje).
  - `export function statusLabel(valor: string | null | undefined): string`: `statusPaciente(valor).label`.
- **Cor da lista:** fica onde está (D2); a lista só troca o texto.
- `TutorPetActions.tsx` é `'use client'`: o módulo é puro, sem dependência de servidor, e pode ser importado por componente de cliente (conferir no typecheck; por isso o módulo não importa `next/*` nem Supabase, AC10).

## Tarefas

- [ ] T1 (`@dev`). Reproduzir o estado atual antes de mexer: rodar o teste novo (T3) contra a árvore de `9567778` e registrar a falha esperada (módulo ausente) e, com a função de reserva escrita, mostrar no Dev Agent Record o texto cru `em_tratamento`/`obito` que a lista desenha hoje (leitura de `pacientes/page.tsx:190-191`).
- [ ] T2 (`@dev`). Criar `web/src/lib/lab/status-paciente.ts` com o tipo, o mapa (conteúdo idêntico ao da seção 2, copiado, sem retocar rótulo ou classe), `statusPaciente` e `statusLabel`, com a reserva escolhida em D1. Sem `next`, `react` nem Supabase.
- [ ] T3 (`@dev`). Teste `web/tests/unit/status-paciente.test.ts`: tabela escrita à mão dos cinco valores e rótulos (AC1); conjunto de chaves exato (AC1); desconhecido, vazio, `null`, `undefined`, `'__proto__'`, `'constructor'` (AC3); cores iguais aos literais da seção 2 (AC7); cobre todos os ramos (AC10).
- [ ] T4 (`@dev`). Guardrails de fonte (AC2, AC4, AC5, AC6, AC8): (a) `CHECK` da migration inicial tem os cinco valores do mapa; (b) as três páginas importam `@/lib/lab/status-paciente` e nenhuma declara `STATUS_LABELS`; varredura de `web/src/app` e `web/src/components` por `STATUS_LABELS` declarado fora do módulo, com a exceção nomeada de `web/src/lib/lab/export-format.ts` (fica fora do escopo de varredura por ser `src/lib`, mas o comentário do teste explica); (c) selo da lista sem `{pet.status_paciente}` cru e sem `capitalize` no `<span>` do selo; (d) `statusColors` da lista intacto. Guardrails **sem número de linha** (casam por texto, como na `LAB-FIX-009`).
- [ ] T5 (`@dev`). Trocar o selo da lista: `statusLabel(pet.status_paciente)` como conteúdo; remover `capitalize` do `className` do selo (`pacientes/page.tsx:190`); manter `statusColors` e o resto da coluna; importar com `@/lib/lab/status-paciente`.
- [ ] T6 (`@dev`). Trocar as duas fichas: remover a cópia local do mapa em `pacientes/[petId]/page.tsx:71-77` e em `TutorPetActions.tsx:31-37`; `statusInfo = statusPaciente(pet.status_paciente)`. Sem alterar o JSX dos selos (`:229-231`, `:431-436`, `:217-219`).
- [ ] T7 (`@dev`, se D3 = incluir). `PacienteForm.tsx:33-38`: derivar os rótulos de `statusLabel(value)`, mantendo local a lista de **quatro valores** (sem `obito`).
- [ ] T8 (`@dev`). Mutações (tabela abaixo): aplicar cada uma sozinha, rodar o arquivo de teste, ver falhar, desfazer (`git checkout --`), conferir `git status --short`; registrar no Dev Agent Record.
- [ ] T9 (`@dev`). Gate local: `npm run lint`, `npm run typecheck`, `npm test` na raiz; `git diff --stat` para o AC9; atualizar File List e checkboxes.
- [ ] T10 (`@qa`). Gate: conferir AC1 a AC12, repetir pelo menos M1, M2 e M3; confirmar que o e2e `lab-crud.spec.ts:133` não foi editado.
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
| M12 | Importar `next/*` ou Supabase no módulo | guardrail AC10 (módulo puro: falha ao carregar em `node --test` ou por varredura de imports do próprio módulo) |

## Como testar a tela sem navegador

A lista é componente de servidor (`async function`, `requireLabClinicContext`) e `TutorPetActions` é de cliente; nenhum dos dois roda em `node --test` sem montar o Next. As stories vizinhas provaram texto de tela assim:

- **`LAB-FIX-009`:** função pura (`formatResumoPetDetalhes`) com teste de valores escritos à mão, mais guardrail de fonte que casa o JSX por texto sem número de linha (`web/tests/unit/paciente-form-idade-exibicao.test.ts`, `:71` e `:167`).
- **`LAB-FIX-013`:** função escolhe o texto, teste dos literais, guardrail de que o componente chama a função.
- Guardrails de textos em `web/tests/unit/guardrails/ui-e-textos.test.ts` leem `pacientes/page.tsx` como texto (`:457`).

Esta story segue o mesmo molde: **função pura prova o texto por valor** (AC1, AC3) e **guardrail de fonte prova a ligação** (AC4 a AC6). O e2e `web/tests/e2e/lab-crud.spec.ts:120-133` cadastra um paciente `em_tratamento` e espera "Em tratamento" na ficha; não cobre a lista, e **esta story não cria e2e** (a lista exigiria sessão autenticada de laboratório; custo fora do 0,25 d do plano). O `@po` pode pedir o contrário em D6.

## Riscos

- **Reserva silenciosa.** Se o banco ganhar um sexto valor, a lista mostraria o valor cru (D1), sem erro. Mitigação: AC2 e AC1 fixam os cinco; qualquer migration nova de `CHECK` já exige ler este módulo (registrar em Dev Notes).
- **Cor.** Mover o mapa para `src/lib` não pode mudar classe de cor; o Tailwind varre `src/` inteiro, então as classes continuam geradas (conferir no build do CI; sem mudança de configuração). AC7/AC8 guardam as classes.
- **Divergência de cor entre lista e fichas** (seção 4) continua; fora desta story (D2).
- **Falso positivo do guardrail** com o `STATUS_LABELS` de `export-format.ts` (outro conceito): coberto por exceção nomeada.
- **Piso de cobertura** de `src/lib/**`: módulo pequeno e coberto por AC10; sem risco esperado.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (reserva para valor desconhecido, `null`, `undefined` ou vazio).** Hoje as fichas mostram o valor cru em cinza e a lista mostra o cru com `capitalize`. Opções: **A (recomendada)** valor cru como veio para texto não vazio desconhecido, com a cor cinza das fichas, e `'—'` para `null`/`undefined`/vazio (traço já usado na lista para tutor ausente; o campo é `NOT NULL`, então só ocorre por dado ou tipo inesperado); **B** sempre `'—'` ou "Status desconhecido" (esconde o dado que veio e exige texto novo: o `@sm` não inventa rótulo); **C** só o valor cru, sem tratamento de vazio (vazio desenha selo sem texto). Recomendação: **A**.
- **D2 (cores).** Recomendação: **mover só o mapa das fichas (rótulo + cor, sem alterar) e deixar `statusColors` da lista como está**; texto novo e cor antiga na lista. A divergência de cor (óbito vermelho na lista, cinza nas fichas; tons `-50` vs `-100`) é decisão de UX e vira linha nova no plano se o dono quiser unificar. Alternativa: unificar agora usando a cor das fichas na lista (muda o visual da lista, não pedido pelo plano; precisa de parecer de UX).
- **D3 (formulário de cadastro).** `PacienteForm.tsx:33-38` é uma terceira cópia dos mesmos quatro rótulos. Recomendação: **incluir** (T7, 4 linhas; os rótulos hoje batem), mantendo local a lista de quatro valores sem `obito`, para a próxima mudança de rótulo não deixar o formulário para trás. Se o `@po` preferir escopo mínimo, deixar de fora e registrar linha nova; nesse caso o guardrail do AC4 não alcança o formulário.
- **D4 (onde mora o módulo e nomes).** Recomendação: `web/src/lib/lab/status-paciente.ts`, exportando `STATUS_LABELS` (nome que o plano usa), `statusPaciente` e `statusLabel`. Alternativa: acrescentar em `web/src/lib/forms/paciente-form.ts` (já importado pelas duas fichas; mas é módulo de formulário e já grande).
- **D5 (guardrail do `CHECK`).** Recomendação: ler só a migration inicial **e** fixar a lista à mão (AC1/AC2). Alternativa (mais forte, mais frágil): varrer todas as migrations por `CHECK` de `status_paciente` e exigir que a última definição bata com o mapa.
- **D6 (e2e).** Recomendação: **sem e2e novo** (custo, sessão autenticada; provado por função pura e guardrail). A conferência na tela vai ao dono (A-09).
- **D7 (rótulos).** Recomendação: **manter os cinco rótulos como estão** ("Ativo", "Em tratamento", "Alta", "Óbito", "Inativo"). O `@sm` não propôs rótulo novo. Única dúvida possível de redação ao `@po`/`@ux-design-expert`: "Alta" sozinho (alta clínica) pode soar ambíguo num selo; **mantido por não haver pedido de mudança**.

### Parecer de UX

`@ux-design-expert` consta no plano para esta linha, mas **já existe parecer suficiente** para o que a story faz: `LAB-FIX-009`, "Parecer de UX" item 5 (`docs/stories/LAB-FIX-009.linha-de-resumo-do-pet-capitalize-so-na-especie.md`, seção "Parecer de UX (@ux-design-expert)"), que classifica o selo como defeito real, aponta "Em_tratamento"/"Obito" e propõe usar o rótulo de `STATUS_LABELS` movido para módulo compartilhado; a D4 do `@po` confirma. Nenhum texto novo e nenhuma mudança visual além do texto do selo, então **não falta parecer**. O que **só UX decide e fica fora** desta story: unificar as cores entre lista e fichas (D2) e a clareza de "Alta" (D7). Se o `@po` quiser unificar cor, pedir parecer antes. O parecer anterior não foi conferido na tela.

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
- O guardrail do `CHECK` vê só a migration inicial (D5); migration futura que mude o `CHECK` não é detectada por ele, apenas pela tabela escrita à mão (que não muda sozinha).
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

## File List (prevista)

| Arquivo | Ação |
|---|---|
| `web/src/lib/lab/status-paciente.ts` | novo |
| `web/src/app/lab/pacientes/page.tsx` | selo: `statusLabel`, sem `capitalize` |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | remove cópia local; importa do módulo |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | remove cópia local; importa do módulo |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx` | somente se D3 = incluir |
| `web/tests/unit/status-paciente.test.ts` | novo |
| `web/tests/unit/guardrails/ui-e-textos.test.ts` (ou `status-paciente.test.ts` em `guardrails/`) | guardrails AC2, AC4, AC5, AC6, AC8 |
| `docs/stories/LAB-FIX-014.selo-de-status-do-paciente-com-rotulo-compartilhado.md` | esta story |
| `docs/plano-conclusao-2026-12.md` | só o orquestrador, ao concluir |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho: levantamento do `CHECK` (cinco valores, nenhuma migration posterior), das duas cópias idênticas de `STATUS_LABELS`, dos três lugares que desenham o selo, das cores divergentes, módulo proposto, 12 ACs, 12 mutações e decisões D1 a D7 para o `@po` | `@sm` (River) |
