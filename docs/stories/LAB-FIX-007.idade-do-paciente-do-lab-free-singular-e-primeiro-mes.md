# LAB-FIX-007 — Planilha pública (Lab Free): idade do paciente com singular e plural certos ("1 mês", "5 meses") e texto decidido para o primeiro mês

**Status:** Draft
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-06 · **Validação:** pendente (@po)
**Origem:** item B-20 de `docs/plano-conclusao-2026-12.md:80` ("Lab Free (ferramenta pública), idade por data de nascimento em `FreeDashboard.tsx:74-79` (usada em `:130` e `:224`): abaixo de 1 ano o texto sai "N mês(es)" literal, inclusive "0 mês(es)" no primeiro mês. Corrigir só o plural ("1 mês", "N meses"), sem regra clínica nova; decidir por escrito o texto do primeiro mês"; critério do plano: "Teste do texto com data fixa (relógio controlado) para 0, 1 e 5 meses e 1 e 3 anos"). Registrado pelo @po na validação da `LAB-FIX-004` (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md`, D5, que pôs o `getAge` do Lab Free fora daquela story, e D2, que decidiu "0 ano e 0 mês → nada" no `/lab`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (como no plano; pode subir para 0,5 se o @po incluir o caso do dia 29 de fevereiro, Q4). Sem banco, sem API, sem migration. E2E: não (D-E2E abaixo).

## Problema

Na planilha pública (`/ferramentas/planilha-laboratorial`), o painel do paciente mostra a idade calculada a partir da data de nascimento. A conta está numa função interna do componente cliente (`web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79`):

```
function getAge() {
  if (!patient.birthDate) return null
  const b = parseISO(patient.birthDate)
  const y = differenceInYears(new Date(), b)
  return y >= 1 ? `${y} ano${y !== 1 ? 's' : ''}` : `${differenceInMonths(new Date(), b)} mês(es)`
}
```

A partir de 1 ano o texto está certo ("1 ano", "2 anos"). **Abaixo de 1 ano** o texto é o literal `mês(es)`, então o tutor ou o veterinário lê "5 mês(es)" e "1 mês(es)". No primeiro mês de vida o número é 0 e sai **"0 mês(es)"** (conferido por execução de uma réplica da função, ver "Limites de verificação").

## Valor

A planilha é a ferramenta pública mais aberta do site (ver "Estado da ferramenta"). O texto "mês(es)" parece erro de programação a quem a usa e é o único lugar do projeto, depois da `LAB-FIX-004`, que ainda escreve idade assim. O plano pede o plural certo e uma decisão escrita para o primeiro mês.

## O que existe hoje (conferido no código, 2026-12-06)

### 1. Onde o texto de `getAge()` aparece

`getAge` só existe em `FreeDashboard.tsx`; `grep -rn getAge web/src web/tests` acha só estas quatro linhas:

| # | Onde | O que mostra |
|---|---|---|
| 1 | `FreeDashboard.tsx:74-79` | definição |
| 2 | `FreeDashboard.tsx:130` (cabeçalho do paciente, dentro do `<p>` de `:128-131`) | `{getAge() && ` · ${getAge()}`}`: **chama a função duas vezes** (uma na condição, outra no texto), cada chamada com um `new Date()` próprio. Idade nula: nada depois da raça. Idade "0 mês(es)": a cadeia é verdadeira, então aparece " · 0 mês(es)" |
| 3 | `FreeDashboard.tsx:224` → `:264` (`PatientInfoCard`) → `:271` | aba "Paciente", linha `['Idade', age \|\| '—']` no `<dl>`: nulo vira "—" |

**Fora da tela, não aparece.** Conferido por `grep -rniE "idade\|\bage\b\|getAge\|anos"` em `web/src/components/ferramentas/lab-free`, `web/src/lib/lab-free` e `web/src/app/ferramentas`, e por `grep -rn "print\|clipboard\|writeText\|csv"` na mesma pasta (só achou `legacyFingerprint`, sem relação):

- **PDF** (`web/src/lib/lab-free/pdf-export.ts`): o cabeçalho (`:40`) leva nome, espécie, raça e tutor, **sem idade**; o nome do arquivo (`:127`) também não.
- **Impressão, cópia de texto, CSV, XLSX:** a planilha pública só exporta PDF; nenhuma dessas saídas existe em `components/ferramentas/lab-free` nem em `lib/lab-free`.
- **Lista de pacientes** (`FreePatientList.tsx`): sem idade.
- A **data de nascimento** (outro dado) aparece em `FreeDashboard.tsx:270` ("Data de Nascimento", `dd/MM/yyyy`) e fica como está.
- **E2E:** nenhum teste confere o texto da idade do Lab Free; a única fixture com `birthDate` (`web/tests/e2e/tools-functional.spec.ts:280`) usa `''`, que não gera idade.

### 2. Já existe formatador de idade reaproveitável?

Existe `formatIdadePaciente(anos, meses)` em `web/src/lib/forms/paciente-form.ts:45-59` (LAB-FIX-004). **Recebe dois inteiros já calculados** (`number | null | undefined`), **não a data de nascimento**. Regra: parte nula, indefinida ou 0 não entra; singular só para 1 ("ano", "mês"; plural "anos", "meses"); anos antes de meses, juntos por " e "; sem nenhuma parte devolve `null`. Não calcula nada a partir de data.

A regra do Lab Free **não é a mesma**:

| | `formatIdadePaciente` (`/lab`) | `getAge` (Lab Free) |
|---|---|---|
| Entrada | anos e meses gravados no cadastro | data de nascimento (cadeia `YYYY-MM-DD`) |
| 1 ano e 5 meses | "1 ano e 5 meses" | "1 ano" (meses **descartados** a partir de 1 ano) |
| Menos de 1 ano | "N meses" | "N mês(es)" |
| Primeiro mês | `null` (nada; D2 da LAB-FIX-004) | "0 mês(es)" |

O plano manda corrigir **só o plural, sem regra clínica nova**. Logo o Lab Free **mantém** "só anos a partir de 1 ano" e "só meses abaixo de 1 ano". Opções de reaproveitamento (decisão do @po, Q5):

- **A. Reaproveitar o plural chamando `formatIdadePaciente(anos, 0)` ou `formatIdadePaciente(0, meses)`.** Um só lugar de plural; o primeiro mês cai em `null` (nada exibido: cabeçalho sem idade, aba com "—"), ou seja, **decide o primeiro mês sem texto**, como a D2 da LAB-FIX-004. Custo: a ferramenta pública passa a importar um módulo do `/lab` (`lib/forms/paciente-form.ts`; o módulo é puro e sem `'use client'`, só importa `./decimal-input.ts`, e já é importado por componente cliente do `/lab`, mas o acoplamento Lab Free → formulário do `/lab` é novo). Se o @po quiser texto no primeiro mês, A não basta e precisa de ramo próprio.
- **B. Função própria do Lab Free** (`formatLabFreeAge`, ver abaixo), com o plural escrito ali. Duplica duas palavras de plural (já há outras quatro implementações de idade, ver LAB-FIX-004), mas deixa a ferramenta pública independente do `/lab` e permite texto próprio no primeiro mês.
- **C. B por cima de A:** a função própria calcula anos e meses a partir da data e delega o plural a `formatIdadePaciente`; o primeiro mês é tratado antes, no ramo próprio. Um só plural no projeto, com o acoplamento de A.

**Recomendação do @sm: B**, pelo menor acoplamento e porque o primeiro mês (Q1) é uma decisão específica da planilha pública.

### 3. Como testar

`FreeDashboard.tsx` é `'use client'` (`:1`), importa `dynamic` do Next (`:6`) e usa `@/` (`:4`, `:5`, `:13`, `:14`); o suporte `web/tests/unit/support/render/render.ts` só tem `carregarTsx` (`:15`) e `renderizar` com `renderToStaticMarkup` (`:9`, `:19-20`). Além disso o componente lê o relógio com `new Date()` dentro da função (`:77`, `:78`), sem como injetar a data. Renderizá-lo exigiria simular `Date` (o repositório só simula `setTimeout`, `lab-free-cache-entre-abas.test.ts:371`) e carregar o componente com `dynamic`, `lucide-react` e `date-fns`: **não verificado que funcione**, e provaria menos do que uma função pura.

**Proposta (a natural, Q6):** extrair `formatLabFreeAge(birthDate: string, now: Date): string | null` para `web/src/lib/lab-free/age.ts` (arquivo novo; a pasta já tem módulos puros do Lab Free, como `reference-status.ts` e `pdf-table.ts`, importados pelos testes com caminho relativo e extensão `.ts`, por exemplo `web/tests/unit/lab-free-integrity.test.ts:7-9`). O componente passa a chamar `formatLabFreeAge(patient.birthDate, new Date())`, de preferência **uma vez** por render (variável local), em vez de duas no `:130`. O teste usa `now` fixo, sem depender do relógio.

Pontos a conferir pelo @dev:

- **`date-fns` na camada `lib`:** `date-fns` `^4.1.0` está em `web/package.json:48`, mas nenhum arquivo de `web/src/lib` o importa hoje (`grep -rln date-fns web/src/lib web/tests/unit` não achou nada); o `date-fns` entra no teste pela primeira vez. A alternativa é calcular sem `date-fns`, mas aí a regra de fim de mês do `differenceInMonths` seria reimplementada à mão (risco de mudar o número em casos de borda). **Recomendação: manter `date-fns`**, para não mudar nenhum número que a tela mostra hoje fora do que esta story decide.
- **Fuso:** `parseISO('2026-12-06')` devolve meia-noite **local**. O teste deve montar `now` com o construtor local (`new Date(2026, 11, 6, 12, 0, 0)`, meio-dia, longe de virada de dia e de horário de verão), para ser igual em qualquer fuso. O runner não fixa `TZ` (`web/scripts/run-unit-tests.mjs` sem `TZ`/`env`); a máquina desta sessão está em UTC. Não conferido o `TZ` do CI.
- **Guardrails de fonte que tocam `FreeDashboard.tsx`** (nenhum fixa o texto da idade nem os imports de `date-fns`; conferido): `web/tests/unit/guardrails/ui-e-textos.test.ts:505-526` (`aria-label="Voltar para pacientes"`, `role="tablist"`, `aria-selected`, o botão de aba e `flex flex-wrap items-center`) e `:564-575` (existência de `dark:`). `iris-e-funil.test.ts:209-212` varre `components/ferramentas/lab-free` só por "conta gratuita"; um arquivo novo em `lib/lab-free` nem entra nessa varredura. `referencias-clinicas.test.ts:284` inclui `lib/lab-free/` no escopo de uma regra contra faixas de normalidade (`min: N, max: N`); o arquivo novo não tem isso. **Nenhum guardrail existente precisa mudar**, desde que a edição preserve essas linhas.
- **Lint:** depois da extração, `differenceInYears` e `differenceInMonths` ficam sem uso em `FreeDashboard.tsx:19` e precisam sair do import; `format` e `parseISO` continuam em uso (`:159`, `:270`). Não conferido: se o lint do projeto reprova import sem uso (não executado).
- **Piso de cobertura:** `src/lib/**` tem piso (`web/tests/coverage-floor.json`); arquivo novo coberto pelo teste novo só sobe a cobertura. Não executado.

### 4. Casos de borda (execução de réplica, 2026-12-06; `now` = 2026-12-06 12:00 local)

Réplica literal de `getAge` rodada com `date-fns` 4.1.0 num script fora do repositório (ver "Limites de verificação"). Resultados do **comportamento atual**:

| Nascimento | Texto de hoje | Observação |
|---|---|---|
| 2026-12-06 (hoje) | `0 mês(es)` | primeiro mês, dia 0 |
| 2026-11-20 | `0 mês(es)` | 16 dias |
| 2026-11-07 | `0 mês(es)` | 29 dias |
| 2026-11-06 | `1 mês(es)` | exatamente 1 mês |
| 2026-07-06 | `5 mês(es)` | |
| 2025-12-07 | `11 mês(es)` | 11 meses e 29 dias, ainda abaixo de 1 ano |
| 2025-12-06 | `1 ano` | exatamente 1 ano (já certo) |
| 2025-12-05 | `1 ano` | 1 ano e 1 dia (certo) |
| 2024-12-06 | `2 anos` | |
| 2023-12-06 | `3 anos` | |
| `''` (sem data) | `null` | cabeçalho sem idade; aba "—" |
| 2026-12-20 (futuro, 14 dias) | `0 mês(es)` | |
| 2027-03-01 (futuro) | `-2 mês(es)` | número negativo na tela |
| `abc` ou 2026-02-30 (data inválida) | `NaN mês(es)` | `parseISO` devolve `Invalid Date`; a cadeia "NaN mês(es)" é verdadeira e vai para a tela |
| nasc. 2024-02-29, hoje 2025-02-28 | `12 mês(es)` | **inconsistência de borda**: `differenceInYears` ainda dá 0 e `differenceInMonths` já dá 12 (no dia 2025-03-01 vira "1 ano") |
| nasc. 2026-01-31, hoje 2026-02-28 | `1 mês(es)` | fim de mês: o `differenceInMonths` conta 1 mês |

**Alcance dos casos estranhos pela interface:** futuro e inválido **não são alcançáveis pelo cadastro normal**. O formulário recusa data no futuro (`FreePatientForm.tsx:90`, comparação de cadeias com `getLocalIsoDate()`, `:26-29`) e o `<input type="date">` tem `max` (`:203`); o armazenamento só aceita `YYYY-MM-DD` que seja data de calendário válida (`web/src/lib/lab-free/storage.ts:133-138`, usado para `birthDate` em `:161`), mas **não** recusa data futura. Futuro só aparece se o relógio do aparelho voltar atrás depois do cadastro, ou se o `localStorage` for editado à mão. Inválido não passa pela validação do armazenamento. O dia 29 de fevereiro é alcançável (data válida) e raro.

### Estado da ferramenta (invariante 5 do `.claude/CLAUDE.md`)

O Lab Free **não está contido**; é uma ferramenta pública aberta e indexável:

- `web/src/app/ferramentas/planilha-laboratorial/page.tsx` não usa `ClinicalReviewNotice` e o `metadata` (`:7-21`) não tem `robots`/`noindex` (só `ReposicaoEletrolitica`, `DietaRenal` e `Fluidoterapia` os usam: `reposicao-eletrolitica/page.tsx:4,13,36`, `dieta-renal/page.tsx:4,22,49`, `fluidoterapia/page.tsx:4,13,38`).
- Está no `sitemap` (`web/src/app/sitemap.ts:13`) e listada em `/ferramentas` como "Freemium" (`web/src/app/ferramentas/page.tsx:51-60`).
- O checklist clínico a registra como "Liberada" (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md:15`), com a ressalva "comparação estrita contra faixa informada pelo usuário".

A idade exibida **não entra em nenhum cálculo clínico** da planilha: `getAge` só devolve texto para `:130` e `:271`; `reference-status.ts` e o PDF não leem `birthDate`. Esta story **não muda esse estado** nem regra clínica.

## Comportamento esperado

`formatLabFreeAge(birthDate: string, now: Date): string | null` (nome e lugar sujeitos a Q5 e Q6):

- `birthDate === ''` (falsy) → `null` (igual ao `:75` de hoje).
- Anos inteiros completos >= 1 → "1 ano", "N anos" (singular só para 1). **Meses descartados** (igual a hoje; "1 ano e 11 meses" continua "1 ano").
- Anos = 0 → meses completos: "1 mês", "N meses" (singular só para 1).
- Primeiro mês (0 meses completos), data futura e data inválida: **conforme Q1, Q2 e Q3**; enquanto o @po não decidir, a story não pode ir a Ready.
- Cálculo (`differenceInYears`, `differenceInMonths` de `date-fns`, `parseISO`) **inalterado**: nenhum número muda, só o texto.

**Casos de exibição** (esperados escritos à mão no teste; `now` = 2026-12-06 12:00 local):

| # | Nascimento | Texto esperado | Origem |
|---|---|---|---|
| 1 | 2026-12-06 (0 meses) | **PENDENTE Q1** | decisão do @po |
| 2 | 2026-11-20 (0 meses, 16 dias) | **PENDENTE Q1** | idem |
| 3 | 2026-11-06 (1 mês) | `1 mês` | plano, B-20 |
| 4 | 2026-07-06 (5 meses) | `5 meses` | plano, B-20 |
| 5 | 2025-12-07 (11 meses e 29 dias) | `11 meses` | plural; ainda abaixo de 1 ano |
| 6 | 2025-12-06 (exatamente 1 ano) | `1 ano` | plano, B-20; já certo hoje |
| 7 | 2025-12-05 (1 ano e 1 dia) | `1 ano` | já certo hoje |
| 8 | 2023-12-06 (3 anos) | `3 anos` | plano, B-20; já certo hoje |
| 9 | 2024-12-06 (2 anos) | `2 anos` | já certo hoje |
| 10 | `''` | `null` | `:75` de hoje |
| 11 | 2026-12-20 (futuro) | **PENDENTE Q2** | decisão do @po |
| 12 | `abc` e 2026-02-30 (inválida) | **PENDENTE Q3** | decisão do @po |
| 13 | 2024-02-29, `now` 2025-02-28 | **PENDENTE Q4** (hoje "12 mês(es)") | decisão do @po |

Os casos 6 a 9 já saem certos hoje: entram para travar que a correção **não mexe** em "anos".

## Critérios de aceite

- [ ] AC1. Existe `formatLabFreeAge(birthDate: string, now: Date): string | null` (lugar e nome finais conforme Q5 e Q6), função **pura**, sem ler `new Date()` por dentro, sem efeito colateral. Os cálculos continuam sendo `parseISO`, `differenceInYears` e `differenceInMonths` do `date-fns` já em uso, sem alterar a regra de "só anos a partir de 1 ano, só meses abaixo disso". Verificação: leitura do diff e AC2.
- [ ] AC2. Para cada linha da tabela "Casos de exibição" **já decidida**, a função é estritamente igual (`assert.strictEqual`) ao texto da coluna "Texto esperado", escrito à mão no teste (`null` não é cadeia vazia). Em particular, com `now` fixo: **1 mês → `1 mês`; 5 meses → `5 meses`; 1 ano → `1 ano`; 3 anos → `3 anos`**; e **0 meses → o texto decidido em Q1** (linhas 1 e 2; **pendente** até a decisão do @po, não implementar por suposição). As linhas pendentes 11, 12 e 13 só entram quando Q2, Q3 e Q4 forem decididas.
- [ ] AC3. **Relógio controlado.** Todo caso do AC2 passa `now` fixo, montado com o construtor local de `Date` (meio-dia), sem `Date.now()`, sem `new Date()` sem argumento e sem simular o relógio global; o teste dá o mesmo resultado em qualquer dia e em qualquer fuso. Verificação: leitura do teste; `grep` por `new Date()` sem argumento no arquivo de teste vazio. Mutação M7 do AC6 prova.
- [ ] AC4. `FreeDashboard.tsx` usa a função nos dois lugares em que mostra idade: cabeçalho (`:130`) e `PatientInfoCard` (`:224`, `age`). O `getAge` interno e o literal `mês(es)` deixam de existir no arquivo; `differenceInYears` e `differenceInMonths` saem do import `:19` (`format` e `parseISO` ficam, usados em `:159` e `:270`). **Nenhuma mudança visual além do texto**: o `git diff` de `FreeDashboard.tsx` toca só o import, a definição de `getAge` e as linhas de uso da idade; classes, estrutura do JSX, `aria-*`, ordem das abas e o resto do arquivo ficam iguais; o cabeçalho continua com " · " só quando há idade e a aba continua com "—" quando não há. Guardrail de fonte no arquivo de teste novo (técnica de `ui-e-textos.test.ts:505-526`: `readFileSync` + `assert.match`/`doesNotMatch` sobre trechos curtos): o componente chama a função, não contém `mês(es)`, `differenceInMonths` nem `differenceInYears`. Os guardrails existentes (`ui-e-textos.test.ts:505-526`, `:564-575`) continuam verdes **sem edição**.
- [ ] AC5. **Falha antes, passa depois**, em três tempos, com saída registrada na story (como `LAB-FIX-004` AC7 e `LAB-FIX-006` AC5): (i) só o teste novo contra a árvore atual: falha ao carregar (export inexistente; registrar a mensagem); (ii) função implementada e componente **ainda antigo**: AC2 passa e o guardrail do AC4 reprova (registrar); (iii) componente ligado: tudo verde. Além disso, **caracterização do "antes"**: a expressão antiga copiada para o teste como `getAgeAntes(birthDate, now)` (marcada "antes, só caracterização") dá, com o mesmo `now`, `0 mês(es)`, `1 mês(es)` e `5 mês(es)` para as linhas 1, 3 e 4 e `1 ano` e `3 anos` para as linhas 6 e 8, provando que o defeito existe nos dados do teste e que "anos" não muda. O esperado primário continua sendo o literal da tabela (lição do TEST-005 da LAB-FIX-003: oráculo calculado com a mesma fórmula do código não prova nada sozinho).
- [ ] AC6. **Mutações mortas**, uma a uma, cada uma desfeita e `git status --short` conferido, em tabela (mutação, teste que pegou, resultado): M1 "ano" sempre plural ("1 anos"); M2 "mês" sempre plural ("1 meses"); M3 "mês" sempre singular ("5 mês"); M4 o limite de 1 ano muda de `y >= 1` para `y > 1` (a linha 6, exatamente 1 ano, cairia em "12 meses"); M5 o limite muda para `y >= 2` (a linha 9 e a linha 7 cairiam em meses); M6 argumentos de `differenceInMonths` trocados (resultado negativo); M7 a função ignora o parâmetro `now` e lê `new Date()` (o teste com data fixa precisa falhar em qualquer dia; por isso as datas do teste ficam longe de qualquer "hoje" plausível ou o `now` fixo é distinto do relógio real); M8 anos e meses trocados na montagem do texto; M9 `''` devolve `''` em vez de `null`; M10 o texto do primeiro mês (Q1) alterado em uma palavra; M11 o componente volta a conter `mês(es)` ou o cálculo inline; M12 o componente passa `new Date()` fixo errado ou argumentos trocados (`formatLabFreeAge(new Date(), patient.birthDate)`); M13 só o cabeçalho usa a função e a aba "Paciente" volta ao antigo (ou o inverso). **Mutante equivalente conhecido:** trocar `y !== 1` por `y > 1` dentro do ramo `y >= 1` não muda nenhum resultado (os dois só diferem para y < 1, que não entra no ramo); o @dev registra como equivalente e não como mutação viva. Qualquer outra mutação viva: o @dev registra por quê e o @qa decide.
- [ ] AC7. **Sem regra clínica nova e sem mudar o estado da ferramenta (invariante 5).** Esta story **não altera** que o Lab Free é uma ferramenta pública aberta: não acrescenta nem retira `ClinicalReviewNotice`, `robots`/`noindex`, entrada no `sitemap` ou na lista de `/ferramentas`, nem o status "Liberada" do checklist clínico; não altera `reference-status.ts`, faixas, PDF, exportação nem armazenamento. A idade continua só texto de exibição, sem faixa etária, rótulo clínico ("filhote", "idoso") nem cálculo derivado. Verificação: `git diff --name-only` só com os arquivos da "File List"; `git diff` sem `ClinicalReviewNotice`, `noindex`, `robots`, `sitemap`.
- [ ] AC8. **Sem efeito colateral.** `git diff --name-only` lista só os arquivos da "File List" (nada em `supabase/`, `web/src/app/`, `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `web/src/lib/lab-free/storage.ts`, `web/src/lib/lab-free/pdf-export.ts`, `web/tests/e2e/`, `web/tests/unit/guardrails/`); nenhum `console.*` novo; nenhum `skip`, `todo`, `only`, `fixme`, `timeout` ou `retries` alterado ou acrescentado; sem PII em teste, log ou texto (datas sintéticas, sem nomes); nenhuma nova dependência (`web/package.json` e o lockfile intocados).
- [ ] AC9 [Dono, sem A-09]. **Pendência nomeada, não bloqueia o Done.** Prova em navegador: na planilha pública (não exige login nem banco), cadastrar pacientes sintéticos com nascimento hoje, há 1 mês, há 5 meses, há 1 ano e há 3 anos e ver o cabeçalho e a aba "Paciente" com o texto da tabela. Nenhum agente marca este item sem execução real. Precedente: AC11 da `LAB-FIX-004`, AC8 da `LAB-FIX-006`.
- [ ] AC10. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce pelo arquivo novo; nenhum teste existente some).

## Definição de pronto

AC1 a AC8 e AC10 marcados com evidência na story (saídas dos três tempos, tabela de mutações, `git diff --name-only`); AC9 fica aberto como pendência do dono, e isso aparece no registro do @dev e no gate do @qa. "Coberto" sem execução real não conta. **Antes de Ready, o @po responde Q1 a Q6.**

## Perguntas abertas para o @po (cada uma com a recomendação do @sm)

1. **Q1. Texto do primeiro mês (0 meses completos)**, hoje "0 mês(es)". O plano exige decisão por escrito. Opções: (a) **nada** (`null`: cabeçalho sem idade, aba "Paciente" com "—"), igual à D2 da `LAB-FIX-004` para o `/lab`; (b) **"menos de 1 mês"**: descreve só o cálculo, sem classificar; (c) **"recém-nascido"**: é rótulo clínico, contra o "sem regra clínica nova" do plano; (d) **dias** ("16 dias"): exige regra e cálculo novos. **Recomendação do @sm: (b) "menos de 1 mês".** Motivo: aqui a data de nascimento **existe** (aparece na linha de cima da mesma aba, `:270`), então "—" na Idade esconde um dado conhecido, diferente do `/lab`, onde 0 e 0 pode ser "não informado" (motivo da D2). A D2 chamou "menos de 1 mês" de inventado **naquele contexto**; se o @po preferir a consistência com o `/lab`, a opção (a) é a segunda escolha e não exige texto novo. (c) e (d) descartadas: regra nova.
2. **Q2. Data de nascimento no futuro** (hoje "0 mês(es)" ou "-2 mês(es)"; só alcançável com relógio do aparelho atrasado ou `localStorage` editado, ver tabela de borda). Opções: (a) `null` (sem idade, "—"); (b) mesmo texto do primeiro mês; (c) manter como está (fora de escopo, sem teste). **Recomendação: (a)**, porque número negativo não é idade e não inventa texto; o cadastro já recusa a data (`FreePatientForm.tsx:90`).
3. **Q3. Data inválida** (hoje "NaN mês(es)" na tela; não alcançável pela validação de `storage.ts:133-138`). Opções: (a) `null`; (b) manter. **Recomendação: (a)**, como defesa barata; um teste com `abc` e `2026-02-30`.
4. **Q4. Dia 29 de fevereiro:** nascido em 2024-02-29, em 2025-02-28 o texto sai "12 mês(es)" (e "1 ano" no dia seguinte), porque `differenceInYears` e `differenceInMonths` não concordam no limite. Depois do plural certo ficaria "12 meses". Opções: (a) **fora de escopo** (o plano diz só plural), registrar linha de backlog e **não** fixar "12 meses" em teste; (b) incluir: se meses >= 12 em ano < 1, mostrar "1 ano" (regra de limite, não clínica; estimativa sobe para 0,5 d). **Recomendação: (a).** Comportamento alcançável, mas raro (um dia em quatro anos por pet nascido em 29/02) e fora do que o plano pediu.
5. **Q5. Reaproveitar `formatIdadePaciente` (`web/src/lib/forms/paciente-form.ts:51-59`)?** Opções A (chamar `formatIdadePaciente(anos, 0)` / `(0, meses)`), B (função própria do Lab Free) e C (própria, delegando o plural), descritas em "O que existe hoje, item 2". **Recomendação: B.** Se o @po escolher A, o primeiro mês fica `null` (Q1 opção (a)) e o AC1 muda para "usa `formatIdadePaciente`".
6. **Q6. Lugar da função pura e uso de `date-fns` em `lib`.** Opções: (a) `web/src/lib/lab-free/age.ts`, arquivo novo (recomendada: pasta própria do Lab Free, testável sem DOM); (b) ao lado do componente em `web/src/components/ferramentas/lab-free/` (fica no pacote de componentes, que a varredura de `iris-e-funil.test.ts:209-212` percorre); (c) dentro de `paciente-form.ts` (só com a opção A de Q5). **Recomendação: (a)**, com `date-fns` mantido (sem reimplementar o cálculo de meses).
7. **Q7. Confirmar que "1 ano e 11 meses" continua "1 ano"** (meses descartados a partir de 1 ano, comportamento de hoje). Mostrar meses também seria regra de exibição nova, fora do "só o plural" do plano. **Recomendação: confirmar, manter.** O teste trava a linha 7 (1 ano e 1 dia → "1 ano").
8. **Q8. Chamar a função uma vez** (variável local) em vez das duas chamadas do `:130`, com `new Date()` único por render. Sem efeito visível; evita cabeçalho e aba divergirem na virada de dia entre duas chamadas. **Recomendação: sim**, desde que a linha do JSX e as classes fiquem intactas (AC4).

## Decisões do @sm sem pergunta (pelo plano)

- **D-E2E, sem E2E.** O E2E público roda no CI sem login, mas nenhuma fixture dele cria paciente com data de nascimento (`tools-functional.spec.ts:280` usa `''`) e a data de hoje muda a cada dia; um E2E exigiria relógio simulado do Playwright (não conferido que o projeto use) para um texto que a função pura já prova. A conferência de navegador fica no AC9.
- **Nome do arquivo de teste (proposta):** `web/tests/unit/lab-free-idade.test.ts` (o runner descobre `tests/unit/*.test.ts` por glob, `web/scripts/run-unit-tests.mjs`; não conferido o glob exato, só o cabeçalho do script).

## Dependências

- Nenhuma story bloqueante. Parte da decisão D5 da `LAB-FIX-004` (concluída); não depende dela em código (função própria, opção B).
- Se o @po escolher a opção A de Q5, depende de `formatIdadePaciente` (já no `main`).
- **Coordenação:** `FreeDashboard.tsx` é arquivo único; conferir antes de começar se outra story em andamento o toca (B-22 e B-24 do plano falam de teste E2E das duas abas da planilha, não deste arquivo; não conferido o diff aberto de outras branches).

## Tarefas

1. Escrever o arquivo de teste (tabela literal do AC2 sem as linhas pendentes, `getAgeAntes`, guardrail do componente) e registrar a falha de carga contra a árvore atual — AC5(i).
2. Implementar `formatLabFreeAge` e registrar o tempo intermediário — AC1, AC5(ii).
3. Ligar no `FreeDashboard.tsx` (import, uma chamada, usar nos dois pontos, retirar `getAge` e os imports sem uso) — AC4.
4. Registrar o tempo final — AC5(iii).
5. Prova por mutação — AC6.
6. Gates, `git diff --name-only` e registro na story — AC7, AC8, AC10.

## Riscos

- **Texto do primeiro mês escolhido sem decisão**: o @dev não pode escolher; AC2 pendente enquanto Q1 aberta.
- **Mudar número, não só texto**: se o cálculo for reescrito sem `date-fns`, casos de borda (fim de mês, 29/02) podem mudar o número exibido; mitigado por manter `date-fns` (Q6) e pela caracterização "antes" do AC5.
- **Teste que depende do fuso ou do relógio**: mitigado pelo `now` com construtor local ao meio-dia e pela M7. Não conferido o fuso do CI.
- **Falta de prova de navegador**: a lógica é pura e provada por unidade; a ligação, por leitura do fonte; a tela renderizada, só no AC9.
- **Ampliar o escopo** para faixa etária ou rótulo clínico: proibido pelo AC7.
- **Dado inválido ou futuro no `localStorage`**: hoje mostra "NaN mês(es)"/"-2 mês(es)"; resolvido só se Q2/Q3 forem decididas como (a).

## Fora de escopo

- Qualquer regra clínica (faixa etária, "filhote", "idoso", "recém-nascido", dias de vida), nova regra de exibição de meses a partir de 1 ano (Q7) e o limite do dia 29/02 (Q4, salvo decisão do @po).
- `formatAge` das rotas `exames-manuais` e `results-local` (B-19), `capitalize` do `/lab` (B-21), idade do pet na ficha do tutor e na página do paciente (`LAB-FIX-004`, concluída).
- A data de nascimento exibida (`FreeDashboard.tsx:270`), o formulário de cadastro (`FreePatientForm.tsx`) e o armazenamento (`storage.ts`), inclusive recusar data futura ao ler do `localStorage`.
- PDF, `reference-status.ts`, `ClinicalReviewNotice`, `noindex`, `sitemap`, homologação clínica.
- E2E, banco, migration, produção, autorização, cron, CI.

## Limites de verificação (declarados)

- **Não executei** a suíte (`npm test`), `lint`, `typecheck`, build nem E2E, nem escrevi teste ou código de produção, como pedido.
- **Executei duas réplicas descartáveis de `getAge` com `date-fns` 4.1.0 e `node`**, em scripts fora do repositório (`probe-b20.cjs` e `probe2-b20.cjs` no diretório de rascunho da sessão, usando o `node_modules` do checkout principal, porque o worktree desta branch não tem `node_modules`). Os resultados da tabela de borda (item 4) vêm dessa execução, fuso UTC da sessão, `now` montado com o construtor local. É **réplica** da expressão de `FreeDashboard.tsx:74-79`, **não** a execução do componente. O fuso do CI e o comportamento com horário de verão: não conferidos.
- **Não vi a tela** (cabeçalho e aba "Paciente") renderizada; "0 mês(es)" e "1 mês(es)" na tela decorrem da leitura do JSX (`:130`, `:271`) mais a réplica.
- **Não conferido:** se o lint do projeto reprova import sem uso (`FreeDashboard.tsx:19`); se `date-fns` carrega no runner de unidade (`node --test` com `--experimental-strip-types`) a partir de `web/src/lib` (nenhum arquivo de `lib` o importa hoje); o glob exato do runner; se há outra branch aberta tocando `FreeDashboard.tsx`.
- **Não conferido:** se o `render.ts` consegue carregar `FreeDashboard.tsx` (uso de `dynamic`, alias `@/`, `lucide-react`); a proposta de teste não depende disso.
- Leitor de tela e celular reais: sem mudança de marcação, não verificados.
- CodeRabbit só no WSL do dono: não executado.

## Dev Notes (conferido no código, 2026-12-06)

- Convenção de teste do projeto: `node:test`, import de `../../src/lib/...ts` com extensão (`web/tests/unit/paciente-form-idade-exibicao.test.ts:11`), `readFileSync` do `.tsx` para guardrail de fonte (`ui-e-textos.test.ts:505-526`). Esperados escritos à mão; a expressão antiga entra só como oráculo de caracterização.
- Dados sintéticos: só datas; sem nome de pet ou tutor.
- Datas do teste, com `now = new Date(2026, 11, 6, 12, 0, 0)`: 2026-12-06, 2026-11-20, 2026-11-06, 2026-07-06, 2025-12-07, 2025-12-06, 2025-12-05, 2024-12-06, 2023-12-06 (resultados da tabela de borda, item 4, conferidos pela réplica).
- Invariantes tocadas: 5 (declarada não alterada, AC7) e 7 (sem PII). Nenhuma outra (sem tenancy, service role, cron, migration; a planilha pública guarda dados só no `localStorage`, `web/src/lib/lab-free/types.ts:2-4`).
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab-free/age.ts` | **novo** (lugar sujeito a Q6): `formatLabFreeAge(birthDate, now)` |
| `web/src/components/ferramentas/lab-free/FreeDashboard.tsx` | import da função; `getAge` interno removido; imports `differenceInYears` e `differenceInMonths` retirados; idade em `:130` e `:224` pela função |
| `web/tests/unit/lab-free-idade.test.ts` | **novo**: tabela literal, `getAgeAntes`, guardrail de fonte do componente |
| `docs/stories/LAB-FIX-007.idade-do-paciente-do-lab-free-singular-e-primeiro-mes.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:80`, da D5 e da D2 da `LAB-FIX-004` e do código citado. Modelos de formato: `LAB-FIX-004` e `LAB-FIX-006`. Worktree `wt-b20`, branch `local/b20`, base `51e1327`.
- `[AUTO-DECISION]` Recomendar função própria (opção B) e não `formatIdadePaciente` → a regra do Lab Free difere (meses descartados a partir de 1 ano, entrada por data) e o primeiro mês é decisão própria (reason: menor acoplamento Lab Free ↔ `/lab`; o @po decide em Q5).
- `[AUTO-DECISION]` Recomendar "menos de 1 mês" para o primeiro mês → a data de nascimento é conhecida e visível na mesma aba, e o texto só descreve o cálculo (reason: não esconder dado conhecido; divergência declarada da D2 da `LAB-FIX-004`, que decidiu "nada" para o `/lab`; opção "nada" listada como segunda escolha; o @po decide em Q1).
- `[AUTO-DECISION]` Casos 29/02, futuro e inválido viram perguntas, não ACs fechados → não são pedidos pelo plano e dois deles não são alcançáveis pela interface (reason: não inventar regra; Q2 a Q4).
- `[AUTO-DECISION]` Sem E2E; navegador no AC9 sem depender da A-09 → a planilha é pública e sem login (reason: D-E2E).
- **Divergências entre o pedido do orquestrador, o plano e o código:** (1) o texto de `getAge()` aparece só em duas telas (`:130` e `:224` → `:271`); **não há** impressão, PDF, exportação nem cópia que mostre a idade (item 1), então o plano não deixou nada de fora. (2) `formatIdadePaciente` recebe **anos e meses inteiros, não data**, e a regra do Lab Free difere (descarta meses a partir de 1 ano); não é reaproveitável sem escolha (item 2, Q5). (3) O `:130` chama `getAge()` **duas vezes** na mesma linha, detalhe não citado no plano (Q8). (4) Além de "0 mês(es)", há "NaN mês(es)" (data inválida), "-2 mês(es)" (futuro) e "12 mês(es)" (nascido em 29/02, um dia antes do aniversário) no comportamento atual; os dois primeiros não são alcançáveis pelo cadastro normal (item 4). (5) O Lab Free **não** é contido por `ClinicalReviewNotice`/`noindex`: é aberto, no sitemap e "Liberada" no checklist clínico (AC7).
- **Checklist de rascunho (`story-draft-checklist.md`, autoavaliação do @sm, sem executar nada):** 1 objetivo e contexto: claro (problema, origem, valor); 2 orientação técnica: arquivos e linhas lidos, função e lugar propostos, imports e lint apontados; 3 referências: as da `LAB-FIX-004`, `LAB-FIX-006` e do plano, com linha; 4 autossuficiência: tabela de casos e de borda inclusas, decisões marcadas como pendentes; 5 testes: tabela literal, relógio fixo, "antes" caracterizado, 13 mutações. Item 3 do checklist (CodeRabbit) é condicional e não se aplica a este ambiente. **Resultado: pronto para o @po, com as pendências Q1 a Q8 explícitas; não equivale a Ready.**
- Não conferido: tudo o que está em "Limites de verificação".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-20. Status: Draft; perguntas Q1 a Q8 abertas para o @po | @sm (River) |
