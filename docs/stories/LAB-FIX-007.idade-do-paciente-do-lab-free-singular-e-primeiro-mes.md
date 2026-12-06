# LAB-FIX-007 — Planilha pública (Lab Free): idade do paciente com singular e plural certos ("1 mês", "5 meses") e texto decidido para o primeiro mês

**Status:** Done (2026-12-06; mesclada pelo PR #66, merge `479496b`; gate do `@qa` PASS; CI do PR, run `47683733192` (`pull_request`, cabeça `afdfbb1`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped; "E2E Smoke" 3 passed no Chromium tablet e no WebKit; **no Firefox, 1 flaky e 2 passed**: o teste das duas abas da planilha (`cross-browser-smoke.spec.ts:49`, que o PR não toca) estourou os 60 s na primeira tentativa e passou na segunda, mesmo sintoma da linha B-26 do plano, causa não determinada; mesclado pela regra do dono de 2026-12-06. **Pendência nomeada: AC9, conferência no navegador, do dono.**)
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-06 · **Validação:** GO 9/10 (@po, 2026-12-06; ver "Validação do @po")
**Origem:** item B-20 de `docs/plano-conclusao-2026-12.md:80` ("Lab Free (ferramenta pública), idade por data de nascimento em `FreeDashboard.tsx:74-79` (usada em `:130` e `:224`): abaixo de 1 ano o texto sai "N mês(es)" literal, inclusive "0 mês(es)" no primeiro mês. Corrigir só o plural ("1 mês", "N meses"), sem regra clínica nova; decidir por escrito o texto do primeiro mês"; critério do plano: "Teste do texto com data fixa (relógio controlado) para 0, 1 e 5 meses e 1 e 3 anos"). Registrado pelo @po na validação da `LAB-FIX-004` (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md`, D5, que pôs o `getAge` do Lab Free fora daquela story, e D2, que decidiu "0 ano e 0 mês → nada" no `/lab`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,5 dia (o plano dá 0,25 dia; ajuste do @po, ver "Validação do @po", D-EST). Sem banco, sem API, sem migration. E2E: não (D-E2E abaixo).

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

`formatLabFreeAge(birthDate: string, now: Date): string | null` em `web/src/lib/lab-free/age.ts` (decidido pelo @po: D5, D6). Regras, nesta ordem:

1. `birthDate` vazio (`''`) → `null` (igual ao `:75` de hoje).
2. `parseISO(birthDate)` sem data válida (`Invalid Date`) → `null` (D3).
3. Nascimento **depois** de `now` (comparação estrita dos instantes: `nascimento > now`; nascimento igual a `now` não é futuro) → `null` (D2).
4. Anos completos (`differenceInYears(now, nascimento)`) >= 1 → `1 ano` ou `N anos` (singular só para 1). **Meses descartados**, como hoje (D7).
5. Senão, meses completos (`differenceInMonths(now, nascimento)`) >= 1 → `1 mês` ou `N meses` (singular só para 1).
6. Senão (0 meses completos, primeiro mês de vida) → `menos de 1 mês` (D1).

Cálculo **inalterado**: `parseISO`, `differenceInYears` e `differenceInMonths` do `date-fns` já usados em `FreeDashboard.tsx:19` (D6). Nenhum número exibido hoje para data válida e não futura muda; só o texto ao redor do número e o primeiro mês. Textos exatos possíveis da função: `null`, `menos de 1 mês`, `1 mês`, `N meses` (N >= 2; o 12 aparece na borda do 29/02, linha 21), `1 ano`, `N anos` (N >= 2). Nenhum outro texto, nenhum rótulo clínico.

**Casos de exibição** (esperados escritos à mão no teste, `assert.strictEqual`). Coluna `now`: **N** = `new Date(2026, 11, 6, 12, 0, 0)` (6 de dezembro de 2026, meio-dia local); **N0** = `new Date(2026, 11, 6, 0, 0, 0)`; **N23** = `new Date(2026, 11, 6, 23, 59, 59)`; demais com o construtor local escrito na linha. Todos os resultados foram conferidos pelo @po por execução de uma réplica candidata (ver "Validação do @po"), iguais em `TZ=UTC` e `TZ=America/Sao_Paulo`.

| # | Nascimento | `now` | Texto esperado | Por quê |
|---|---|---|---|---|
| 1 | `2026-12-06` | N | `menos de 1 mês` | primeiro mês, dia 0 (D1); plano: "0 meses" |
| 2 | `2026-12-06` | N0 | `menos de 1 mês` | nascimento igual a `now`: não é futuro (regra 3, `>` estrito) |
| 3 | `2026-11-20` | N | `menos de 1 mês` | 16 dias |
| 4 | `2026-11-07` | N | `menos de 1 mês` | borda de dia: **amanhã faz 1 mês** |
| 5 | `2026-11-07` | N23 | `menos de 1 mês` | mesma borda no último segundo do dia |
| 6 | `2026-11-06` | N | `1 mês` | borda de dia: **hoje faz exatamente 1 mês**; plano: "1 mês" |
| 7 | `2026-11-06` | N0 | `1 mês` | mesma borda no primeiro segundo do dia |
| 8 | `2026-07-06` | N | `5 meses` | plano: "5 meses" |
| 9 | `2025-12-07` | N | `11 meses` | 11 meses e 29 dias, ainda abaixo de 1 ano |
| 10 | `2025-12-06` | N | `1 ano` | exatamente 1 ano; plano: "1 ano"; já certo hoje |
| 11 | `2025-12-05` | N | `1 ano` | 1 ano e 1 dia; já certo hoje |
| 12 | `2024-12-07` | N | `1 ano` | 1 ano, 11 meses e 29 dias: meses descartados (D7) |
| 13 | `2024-12-06` | N | `2 anos` | já certo hoje |
| 14 | `2023-12-06` | N | `3 anos` | plano: "3 anos"; já certo hoje |
| 15 | `''` | N | `null` | sem data (`:75` de hoje) |
| 16 | `2026-12-07` | N | `null` | futuro, amanhã (D2) |
| 17 | `2026-12-20` | N | `null` | futuro no mesmo mês; hoje sai "0 mês(es)" (D2) |
| 18 | `2027-03-01` | N | `null` | futuro; hoje sai "-2 mês(es)" (D2) |
| 19 | `abc` | N | `null` | inválida; hoje sai "NaN mês(es)" (D3) |
| 20 | `2026-02-30` | N | `null` | dia inexistente; hoje sai "NaN mês(es)" (D3) |
| 21 | `2024-02-29` | `new Date(2025, 1, 28, 12, 0, 0)` | `12 meses` | 29/02: número do `date-fns` mantido, só o plural (D4) |
| 22 | `2024-02-29` | `new Date(2025, 2, 1, 12, 0, 0)` | `1 ano` | 29/02, dia seguinte (D4) |
| 23 | `2026-01-31` | `new Date(2026, 1, 28, 12, 0, 0)` | `1 mês` | fim de mês: regra do `differenceInMonths` mantida (D6) |
| 24 | `2020-01-15` | `new Date(2020, 2, 15, 12, 0, 0)` | `2 meses` | par com a 25: o resultado depende de `now` (mata M7 em qualquer dia) |
| 25 | `2020-01-15` | `new Date(2023, 0, 15, 12, 0, 0)` | `3 anos` | par com a 24 |

As linhas 10, 11, 13 e 14 já saem certas hoje e as 21 a 23 travam o número do `date-fns`: entram para provar que a correção **não mexe** em "anos" nem no cálculo. O `now` N coincide com a data desta validação (2026-12-06); por isso a prova de que a função usa o parâmetro `now` vem do par 24/25, e não da tabela com N.

## Critérios de aceite

- [x] AC1. Existe `export function formatLabFreeAge(birthDate: string, now: Date): string | null` em `web/src/lib/lab-free/age.ts` (arquivo novo; D5, D6), função **pura**: não lê `new Date()`, `Date.now()` nem relógio global por dentro, sem efeito colateral, sem `'use client'`, sem React. Imports permitidos: só `parseISO`, `differenceInYears` e `differenceInMonths` de `date-fns` (já dependência, `web/package.json:48`); **não** importa `web/src/lib/forms/paciente-form.ts` nem nada do `/lab` (D5). Aplica as seis regras de "Comportamento esperado", na ordem: `''` → `null`; data inválida → `null`; nascimento estritamente depois de `now` → `null`; anos completos >= 1 → `1 ano`/`N anos`; meses completos >= 1 → `1 mês`/`N meses`; senão → `menos de 1 mês`. Os únicos textos que a função devolve são `null`, `menos de 1 mês`, `1 mês`, `N meses`, `1 ano` e `N anos` (N inteiro >= 2, espaço simples, minúsculas, sem ponto). Verificação: leitura do diff e AC2.
- [x] AC2. **Tabela literal.** Para cada uma das 25 linhas de "Casos de exibição", `assert.strictEqual(formatLabFreeAge(nascimento, now), esperado)` com o esperado escrito à mão no teste (`null` é `null`, não cadeia vazia). Cobre o critério do plano (B-20): **0 meses → `menos de 1 mês`** (linhas 1 a 5), **1 mês → `1 mês`** (6, 7), **5 meses → `5 meses`** (8), **1 ano → `1 ano`** (10), **3 anos → `3 anos`** (14); e as bordas decididas: futuro → `null` (16 a 18), inválida → `null` (19, 20), 29/02 → `12 meses` e `1 ano` (21, 22), fim de mês → `1 mês` (23), par dependente de `now` (24, 25). Nenhuma linha pode ser omitida, agrupada num laço que esconda o esperado ou ter o esperado calculado.
- [x] AC3. **Relógio e fuso controlados.** (a) Todo `now` do teste é montado com o construtor **local** de `Date` com componentes explícitos, `new Date(ano, mêsBase0, dia, hora, minuto, segundo)` (N = `new Date(2026, 11, 6, 12, 0, 0)`, N0 = `new Date(2026, 11, 6, 0, 0, 0)`, N23 = `new Date(2026, 11, 6, 23, 59, 59)` e os da tabela); o nascimento é a cadeia `YYYY-MM-DD`, que o `parseISO` lê como meia-noite **local**; como os dois lados são locais, a diferença em dias de calendário é a mesma em qualquer fuso. Proibidos no teste: `Date.now()`, `new Date()` sem argumento, `new Date('...')` com cadeia ou com `Z`/deslocamento, `Date.UTC` e simulação do relógio global (`mock.timers` ou equivalente). (b) **Bordas de dia obrigatórias:** "hoje faz exatamente 1 mês" (linhas 6 e 7, nascimento `2026-11-06` → `1 mês` ao meio-dia e à 00:00:00) e "amanhã faz 1 mês" (linhas 4 e 5, nascimento `2026-11-07` → `menos de 1 mês` ao meio-dia e às 23:59:59); nascimento igual a `now` não é futuro (linha 2). (c) **Execução nos dois fusos, saída registrada na story:** em `web/`, `TZ=UTC node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/lab-free-idade.test.ts` e o mesmo com `TZ=America/Sao_Paulo`, mesmos testes, todos verdes nos dois. Verificação: leitura do teste; `grep -nE "Date\.now|new Date\(\)|Date\.UTC|mock\.timers" web/tests/unit/lab-free-idade.test.ts` sem nenhuma linha além do padrão do guardrail de fonte do AC4 (que procura `formatLabFreeAge(patient.birthDate, new Date())` no componente); as duas saídas.
- [x] AC4. **Ligação no componente, sem mudança visual além do texto.** Em `web/src/components/ferramentas/lab-free/FreeDashboard.tsx`: (a) a idade é calculada **uma vez** por render, no corpo do componente, como `const age = formatLabFreeAge(patient.birthDate, new Date())` (D8); (b) o cabeçalho (`:130` de hoje) passa a `` {age && ` · ${age}`} ``, dentro do mesmo `<p>` e com as mesmas classes; (c) a aba "Paciente" (`:224` de hoje) passa a `<PatientInfoCard patient={patient} age={age} />`; (d) `PatientInfoCard` fica **intacto**, inclusive `['Idade', age || '—']` (`:271`), de modo que `null` continua "—" na aba e nada depois da raça no cabeçalho; (e) a função `getAge` e o literal `mês(es)` deixam de existir no arquivo; `differenceInYears` e `differenceInMonths` saem do import do `date-fns` (`:19`); `format` e `parseISO` ficam (usados em `:159` e `:270`); (f) o `git diff` do arquivo toca só os imports, a remoção de `getAge`, a linha `const age = ...` e as duas linhas de uso; classes, JSX, `aria-*` e ordem das abas iguais. Guardrail de fonte no teste novo (técnica de `ui-e-textos.test.ts:504-526`, `readFileSync` + `assert.match`/`doesNotMatch`): exatamente **uma** ocorrência de `formatLabFreeAge(patient.birthDate, new Date())`; presença de `age={age}` e de `` ` · ${age}` ``; import de `formatLabFreeAge` vindo de `@/lib/lab-free/age`; ausência de `getAge`, `mês(es)`, `differenceInMonths` e `differenceInYears`. Os guardrails existentes que leem o arquivo (`ui-e-textos.test.ts:504-526` e `:561-578`) continuam verdes **sem edição**.
- [x] AC5. **Falha antes, passa depois**, em três tempos, com saída registrada na story (como `LAB-FIX-004` AC7 e `LAB-FIX-006` AC5): (i) só o teste novo contra a árvore atual: falha ao carregar (`age.ts` inexistente; registrar a mensagem); (ii) função implementada e componente **ainda antigo**: AC2 e AC3 passam e o guardrail do AC4 reprova (registrar); (iii) componente ligado: tudo verde. Além disso, **caracterização do "antes"**: a expressão antiga copiada para o teste como `getAgeAntes(birthDate, now)` (comentário "antes, só caracterização; não é oráculo"), com o mesmo `now`, dá estritamente `0 mês(es)` (linha 1), `1 mês(es)` (linha 6), `5 mês(es)` (linha 8), `-2 mês(es)` (linha 18), `NaN mês(es)` (linha 19), `1 ano` (linha 10) e `3 anos` (linha 14), provando que o defeito existe nos dados do teste e que "anos" não muda. O esperado primário continua sendo o literal da tabela (lição do TEST-005 da `LAB-FIX-003`).
- [x] AC6. **Mutações mortas**, uma a uma, cada uma desfeita e `git status --short` conferido, em tabela (mutação, teste que pegou, resultado): M1 "ano" sempre plural (`1 anos`); M2 "mês" sempre plural (`1 meses`); M3 "mês" sempre singular (`5 mês`); M4 limite de anos `>= 1` → `> 1` (linha 10 cai em `12 meses`); M5 limite de anos → `>= 2` (linhas 10 a 12 caem em meses); M6 argumentos do `differenceInMonths` trocados; M7 a função ignora `now` e lê `new Date()` (o par 24/25 precisa falhar em qualquer dia de execução); M8 anos e meses trocados na montagem do texto; M9 `''` devolve `''` em vez de `null`; M10 `menos de 1 mês` alterado em uma palavra ou trocado por `null`; M11 o componente volta a conter `mês(es)` ou o cálculo inline; M12 argumentos trocados na chamada do componente (`formatLabFreeAge(new Date(), patient.birthDate)`, que o `typecheck` também recusa; registrar qual dos dois pegou); M13 só o cabeçalho usa `age` e a aba "Paciente" volta ao antigo (ou o inverso); M14 sem a regra do futuro (linhas 16 a 18 saem `menos de 1 mês`); M15 sem a regra da data inválida (linhas 19 e 20 saem `menos de 1 mês`); M16 regra do futuro com `>=` em vez de `>` (linha 2 sai `null`); M17 limite de meses `>= 1` → `> 1` (linhas 6, 7 e 23 saem `menos de 1 mês`). **Mutante equivalente conhecido:** trocar o teste de singular `y === 1` por `y <= 1` (ou `y !== 1` por `y > 1`) dentro do ramo `y >= 1` não muda nenhum resultado; o @dev registra como equivalente. Qualquer outra mutação viva: o @dev registra por quê e o @qa decide.
- [x] AC7. **Sem regra clínica nova e sem mudar o estado da ferramenta (invariante 5).** O Lab Free é ferramenta "Liberada" (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md:15`), aberta e indexável (`web/src/app/sitemap.ts:13`; `web/src/app/ferramentas/page.tsx:51`; `planilha-laboratorial/page.tsx` sem `ClinicalReviewNotice`, `robots` nem `noindex`). Esta story **não** acrescenta nem retira `ClinicalReviewNotice`, `robots`/`noindex`, entrada no `sitemap` ou na lista de `/ferramentas`, nem altera o status no checklist clínico, `reference-status.ts`, faixas, PDF, exportação ou armazenamento. A idade continua só texto de exibição: nenhum rótulo clínico ou faixa etária ("recém-nascido", "neonato", "filhote", "adulto", "idoso"), nenhum texto em dias ou semanas, nenhum cálculo derivado usado em outro lugar. Verificação: `git diff --name-only` só com os arquivos da "File List"; `git diff` sem `ClinicalReviewNotice`, `noindex`, `robots`, `sitemap`; `grep -niE "rec[ée]m|neonat|filhote|adulto|idoso|semana|\bdias?\b" web/src/lib/lab-free/age.ts` vazio.
- [x] AC8. **Sem efeito colateral.** `git diff --name-only` lista só os arquivos da "File List" (nada em `supabase/`, `web/src/app/`, `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `web/src/lib/forms/`, `web/src/lib/lab-free/storage.ts`, `web/src/lib/lab-free/pdf-export.ts`, `web/tests/e2e/`, `web/tests/unit/guardrails/`, `docs/clinical/`); nenhum `console.*` novo; nenhum `skip`, `todo`, `only`, `fixme`, `timeout` ou `retries` alterado ou acrescentado; sem PII em teste, log ou texto (só datas sintéticas, sem nome de pet ou tutor); nenhuma dependência nova (`web/package.json` e o lockfile intocados).
- [ ] AC9 [Dono, sem A-09]. **Pendência nomeada, não bloqueia o merge nem o Done.** Prova em navegador: na planilha pública (sem login nem banco), cadastrar pacientes sintéticos com nascimento hoje, há 20 dias, há exatamente 1 mês, há 5 meses, há exatamente 1 ano e há 3 anos e ver no cabeçalho (" · menos de 1 mês", " · 1 mês", " · 5 meses", " · 1 ano", " · 3 anos") e na linha "Idade" da aba "Paciente" o texto da tabela; e um paciente sem nascimento, com cabeçalho sem idade e "—" na aba. Nenhum agente marca este item sem execução real. Precedente: AC11 da `LAB-FIX-004`, AC8 da `LAB-FIX-006`.
- [x] AC10. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce pelo arquivo novo; nenhum teste existente some) e o piso de cobertura (`web/tests/coverage-floor.json`, chamado pelo runner) aprovado.

## Definição de pronto

AC1 a AC8 e AC10 marcados com evidência na story (saídas dos três tempos, saídas nos dois fusos, tabela de mutações, `git diff --name-only`); AC9 fica aberto como pendência do dono, e isso aparece no registro do @dev e no gate do @qa. "Coberto" sem execução real não conta. Q1 a Q8 respondidas pelo @po (D1 a D8, "Validação do @po").

## Perguntas que o @sm deixou para o @po (cada uma com a recomendação do @sm)

> **Respondidas pelo @po em 2026-12-06: ver D1 a D8 em "Validação do @po".** O texto abaixo é o registro do rascunho e não vale como decisão.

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
- **Nome do arquivo de teste:** `web/tests/unit/lab-free-idade.test.ts`. O runner descobre por glob `tests/unit/**/*.test.ts` (`web/scripts/lib/unit-test-discovery.mjs:11`, usado em `web/scripts/run-unit-tests.mjs:14,52`; conferido pelo @po), então o arquivo entra sem registro manual.

## Dependências

- Nenhuma story bloqueante. Parte da decisão D5 da `LAB-FIX-004` (concluída); não depende dela em código (função própria, D5 desta validação).
- **Coordenação:** `FreeDashboard.tsx` é arquivo único; conferir antes de começar se outra story em andamento o toca (B-22 e B-24 do plano falam de teste E2E das duas abas da planilha, não deste arquivo; não conferido o diff aberto de outras branches).

## Tarefas

1. Escrever `web/tests/unit/lab-free-idade.test.ts`: as 25 linhas literais do AC2, `getAgeAntes` do AC5 e o guardrail de fonte do AC4; registrar a falha de carga contra a árvore atual — AC5(i).
2. Criar `web/src/lib/lab-free/age.ts` com `formatLabFreeAge` (seis regras, nessa ordem) e registrar o tempo intermediário — AC1, AC2, AC5(ii).
3. Rodar o arquivo de teste com `TZ=UTC` e com `TZ=America/Sao_Paulo` e registrar as duas saídas — AC3(c).
4. Ligar no `FreeDashboard.tsx`: import de `@/lib/lab-free/age`, `const age = formatLabFreeAge(patient.birthDate, new Date())`, os dois usos, remoção de `getAge` e de `differenceInYears`/`differenceInMonths` do import — AC4.
5. Registrar o tempo final — AC5(iii).
6. Prova por mutação M1 a M17 — AC6.
7. Gates da raiz, `git diff --name-only`, greps do AC7 e registro na story — AC7, AC8, AC10. AC9 fica aberto (dono).

## Riscos

- **Texto do primeiro mês**: decidido (D1, `menos de 1 mês`); o @dev não muda a redação; M10 trava.
- **Mudar número, não só texto**: se o cálculo for reescrito sem `date-fns`, casos de borda (fim de mês, 29/02) podem mudar o número exibido; mitigado por manter `date-fns` (D6) e pelas linhas 21 a 23 da tabela.
- **`date-fns` não carregar no runner de unidade**: risco baixo; há precedente de teste que carrega pacote de `node_modules` por arquivo de `src/lib` (`web/tests/unit/production-safety.test.ts:49` importa `src/lib/blog.ts`, que importa `yaml` em `:3`), e o @po carregou `date-fns` 4.1.0 a partir de um `src/lib/lab-free/age.ts` de rascunho com as flags do runner (Node 22.23.5; o CI usa 22.18.0, `.github/workflows/ci.yml:47`, não executado nessa versão). Se falhar no CI, o @dev para e devolve ao @po; não troca por `Date` puro por conta própria (D6).
- **Teste que depende do fuso ou do relógio**: mitigado pelo AC3 (construtor local com componentes, bordas de dia, execução em `UTC` e `America/Sao_Paulo`) e pelo par 24/25 (M7). O CI não define `TZ` (`.github/workflows/ci.yml`, `runs-on: ubuntu-latest`; fuso padrão do executor não conferido), o que o AC3(c) cobre.
- **`now` igual ao dia da validação**: o N (2026-12-06) é o dia de hoje; sozinho, não provaria o uso de `now`. Mitigado pelo par 24/25.
- **Falta de prova de navegador**: a lógica é pura e provada por unidade; a ligação, por leitura do fonte; a tela renderizada, só no AC9.
- **Ampliar o escopo** para faixa etária ou rótulo clínico: proibido pelo AC7.
- **Dado inválido ou futuro no `localStorage`**: a idade passa a `null` (D2, D3). Resíduo conhecido e fora de escopo: com data inválida, a linha "Data de Nascimento" da aba (`FreeDashboard.tsx:270`) chama `format(parseISO(...))`, que lança `RangeError: Invalid time value` (conferido pelo @po por execução com `date-fns` 4.1.0); não é alcançável, porque a leitura do `localStorage` passa por `parsePatientsStorage` (`web/src/lib/lab-free/storage.ts:214-215`), que exige data de calendário válida (`:133-138`, `:161`).

## Fora de escopo

- Qualquer regra clínica (faixa etária, "filhote", "idoso", "recém-nascido", "neonato", dias ou semanas de vida), nova regra de exibição de meses a partir de 1 ano (D7) e qualquer regra própria para o limite do dia 29/02 (D4; proposta como B-43).
- `formatAge` das rotas `exames-manuais` e `results-local` (B-19), `capitalize` do `/lab` (B-21), idade do pet na ficha do tutor e na página do paciente (`LAB-FIX-004`, concluída).
- A data de nascimento exibida (`FreeDashboard.tsx:270`), o formulário de cadastro (`FreePatientForm.tsx`) e o armazenamento (`storage.ts`), inclusive recusar data futura ao ler do `localStorage`.
- PDF, `reference-status.ts`, `ClinicalReviewNotice`, `noindex`, `sitemap`, homologação clínica.
- E2E, banco, migration, produção, autorização, cron, CI.

## Limites de verificação (declarados)

- **Não executei** a suíte (`npm test`), `lint`, `typecheck`, build nem E2E, nem escrevi teste ou código de produção, como pedido.
- **Executei duas réplicas descartáveis de `getAge` com `date-fns` 4.1.0 e `node`**, em scripts fora do repositório (`probe-b20.cjs` e `probe2-b20.cjs` no diretório de rascunho da sessão, usando o `node_modules` do checkout principal, porque o worktree desta branch não tem `node_modules`). Os resultados da tabela de borda (item 4) vêm dessa execução, fuso UTC da sessão, `now` montado com o construtor local. É **réplica** da expressão de `FreeDashboard.tsx:74-79`, **não** a execução do componente. O fuso do CI e o comportamento com horário de verão: não conferidos.
- **Não vi a tela** (cabeçalho e aba "Paciente") renderizada; "0 mês(es)" e "1 mês(es)" na tela decorrem da leitura do JSX (`:130`, `:271`) mais a réplica.
- **Não conferido (pelo @sm):** se o lint do projeto reprova import sem uso (`FreeDashboard.tsx:19`); se `date-fns` carrega no runner de unidade a partir de `web/src/lib`; o glob exato do runner; se há outra branch aberta tocando `FreeDashboard.tsx`. **Conferido depois pelo @po** (ver "Validação do @po"): o lint só avisa (`@typescript-eslint/no-unused-vars: 'warn'` no `eslint-config-next`, e `eslint src/ scripts/ tests/` sem `--max-warnings`, `web/package.json:14`), por isso a remoção dos imports é exigida pelo AC4 e não pelo lint; `date-fns` carrega; o glob é `tests/unit/**/*.test.ts`. Outras branches: continua não conferido.
- **Não conferido:** se o `render.ts` consegue carregar `FreeDashboard.tsx` (uso de `dynamic`, alias `@/`, `lucide-react`); a proposta de teste não depende disso.
- Leitor de tela e celular reais: sem mudança de marcação, não verificados.
- CodeRabbit só no WSL do dono: não executado.

## Dev Notes (conferido no código, 2026-12-06)

- Convenção de teste do projeto: `node:test`, import de `../../src/lib/...ts` com extensão (`web/tests/unit/paciente-form-idade-exibicao.test.ts:11`), `readFileSync` do `.tsx` para guardrail de fonte (`ui-e-textos.test.ts:505-526`). Esperados escritos à mão; a expressão antiga entra só como oráculo de caracterização.
- Dados sintéticos: só datas; sem nome de pet ou tutor.
- Datas e `now` do teste: exatamente as 25 linhas de "Casos de exibição" (resultados conferidos pelo @po por execução de réplica candidata, em `UTC` e `America/Sao_Paulo`).
- Invariantes tocadas: 5 (declarada não alterada, AC7) e 7 (sem PII). Nenhuma outra (sem tenancy, service role, cron, migration; a planilha pública guarda dados só no `localStorage`, `web/src/lib/lab-free/types.ts:2-4`).
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab-free/age.ts` | **novo** (D6): `formatLabFreeAge(birthDate, now)` |
| `web/src/components/ferramentas/lab-free/FreeDashboard.tsx` | import da função; `getAge` interno removido; `const age = formatLabFreeAge(patient.birthDate, new Date())` uma vez; idade em `:130` e `:224` por `age`; `differenceInYears` e `differenceInMonths` retirados do import |
| `web/tests/unit/lab-free-idade.test.ts` | **novo**: 25 linhas literais, `getAgeAntes`, guardrail de fonte do componente |
| `docs/stories/LAB-FIX-007.idade-do-paciente-do-lab-free-singular-e-primeiro-mes.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

Conferido pelo @dev: `git diff --name-only b9e9dff` lista exatamente estes quatro arquivos. `git diff --numstat b9e9dff` (código): `FreeDashboard.tsx` 5+/9−, `age.ts` 24+/0, `lab-free-idade.test.ts` 164+/0.

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:80`, da D5 e da D2 da `LAB-FIX-004` e do código citado. Modelos de formato: `LAB-FIX-004` e `LAB-FIX-006`. Worktree `wt-b20`, branch `local/b20`, base `51e1327`.
- `[AUTO-DECISION]` Recomendar função própria (opção B) e não `formatIdadePaciente` → a regra do Lab Free difere (meses descartados a partir de 1 ano, entrada por data) e o primeiro mês é decisão própria (reason: menor acoplamento Lab Free ↔ `/lab`; o @po decide em Q5).
- `[AUTO-DECISION]` Recomendar "menos de 1 mês" para o primeiro mês → a data de nascimento é conhecida e visível na mesma aba, e o texto só descreve o cálculo (reason: não esconder dado conhecido; divergência declarada da D2 da `LAB-FIX-004`, que decidiu "nada" para o `/lab`; opção "nada" listada como segunda escolha; o @po decide em Q1).
- `[AUTO-DECISION]` Casos 29/02, futuro e inválido viram perguntas, não ACs fechados → não são pedidos pelo plano e dois deles não são alcançáveis pela interface (reason: não inventar regra; Q2 a Q4).
- `[AUTO-DECISION]` Sem E2E; navegador no AC9 sem depender da A-09 → a planilha é pública e sem login (reason: D-E2E).
- **Divergências entre o pedido do orquestrador, o plano e o código:** (1) o texto de `getAge()` aparece só em duas telas (`:130` e `:224` → `:271`); **não há** impressão, PDF, exportação nem cópia que mostre a idade (item 1), então o plano não deixou nada de fora. (2) `formatIdadePaciente` recebe **anos e meses inteiros, não data**, e a regra do Lab Free difere (descarta meses a partir de 1 ano); não é reaproveitável sem escolha (item 2, Q5). (3) O `:130` chama `getAge()` **duas vezes** na mesma linha, detalhe não citado no plano (Q8). (4) Além de "0 mês(es)", há "NaN mês(es)" (data inválida), "-2 mês(es)" (futuro) e "12 mês(es)" (nascido em 29/02, um dia antes do aniversário) no comportamento atual; os dois primeiros não são alcançáveis pelo cadastro normal (item 4). (5) O Lab Free **não** é contido por `ClinicalReviewNotice`/`noindex`: é aberto, no sitemap e "Liberada" no checklist clínico (AC7).
- **Checklist de rascunho (`story-draft-checklist.md`, autoavaliação do @sm, sem executar nada):** 1 objetivo e contexto: claro (problema, origem, valor); 2 orientação técnica: arquivos e linhas lidos, função e lugar propostos, imports e lint apontados; 3 referências: as da `LAB-FIX-004`, `LAB-FIX-006` e do plano, com linha; 4 autossuficiência: tabela de casos e de borda inclusas, decisões marcadas como pendentes; 5 testes: tabela literal, relógio fixo, "antes" caracterizado, 13 mutações. Item 3 do checklist (CodeRabbit) é condicional e não se aplica a este ambiente. **Resultado: pronto para o @po, com as pendências Q1 a Q8 explícitas; não equivale a Ready.**
- Não conferido: tudo o que está em "Limites de verificação".

## Validação do @po (Pax, 2026-12-06)

**Veredito: GO, 9/10.** Status Draft → Ready.

Validação feita lendo o código no worktree (`local/b20`, base `77b1f11`) e executando só uma sonda descartável fora do repositório (abaixo). Nenhum teste, build, lint, typecheck ou E2E do projeto foi executado; nenhum arquivo além desta story foi alterado.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um texto, dois pontos de uso, uma decisão de primeiro mês |
| 2 | Descrição completa (problema, estado atual) | 1 | Função, usos `:130` e `:224`→`:271`, ausência no PDF e na lista, réplica do comportamento atual; conferidos linha a linha (abaixo) |
| 3 | Critérios de aceite testáveis | 0,5 | No rascunho, o AC2 tinha cinco linhas pendentes e o `now` fixo (2026-12-06) é o dia de hoje, então a M7 só seria morta por acaso de data. Corrigido: 25 linhas literais, par 24/25 dependente de `now`, bordas de dia e execução em dois fusos (AC3) |
| 4 | Escopo dentro e fora definido | 1 | "Fora de escopo" e File List fechados; AC7 e AC8 listam o que não pode aparecer no diff |
| 5 | Dependências mapeadas | 1 | Nenhuma bloqueante; LAB-FIX-004 concluída; coordenação de arquivo declarada |
| 6 | Estimativa compatível | 0,5 | 0,25 d não cobre 25 casos literais, três tempos, dois fusos e 17 mutações; ajustada para 0,5 d (D-EST), como na D8 da `LAB-FIX-004` |
| 7 | Valor claro | 1 | Tira "mês(es)" e "0 mês(es)" da ferramenta pública mais aberta |
| 8 | Riscos documentados | 1 | Incluídos agora o carregamento do `date-fns` no runner, o fuso do CI e o `now` igual ao dia de hoje |
| 9 | Critério de pronto | 1 | Exige evidência executada; AC9 aberto e nomeado |
| 10 | Alinhamento com plano, épico e fatos do código | 1 | Fatos do rascunho conferidos e corretos; os "não conferidos" do @sm resolvidos abaixo; nenhum fato errado encontrado |

Total 9/10.

### Fatos conferidos no código (worktree em `77b1f11`)

- **Função e usos.** `getAge` em `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79`; cabeçalho `:130` chama `getAge()` duas vezes (`` {getAge() && ` · ${getAge()}`} ``); aba `:224` passa `age={getAge()}` ao `PatientInfoCard`. Import `differenceInYears, differenceInMonths, format, parseISO` em `:19`; `format`/`parseISO` também em `:159` e `:270`.
- **`PatientInfoCard` com `null`.** Assinatura `age: string | null` (`:264`); a linha é `['Idade', age || '—']` (`:271`), então `null` (e também `''`) vira "—". O mesmo cartão usa "—" para dado ausente em `:267` (raça) e `:270` (data de nascimento). No cabeçalho, `null &&` não renderiza nada.
- **Data inválida derruba a aba de qualquer jeito.** `:270` faz `format(parseISO(patient.birthDate), ...)`; com `Invalid Date` o `date-fns` 4.1.0 lança `RangeError: Invalid time value` (executado na sonda). Inalcançável: a leitura passa por `parsePatientsStorage` (`web/src/lib/lab-free/storage.ts:214-215`), que aplica `isFreePatient` (`:154-163`) com `isCalendarDate(value.birthDate, true)` (`:133-138`, `:161`). Futuro não é recusado pelo armazenamento (só pelo formulário, `FreePatientForm.tsx:90` e `max` em `:203`), então só aparece com relógio do aparelho atrasado ou `localStorage` editado.
- **Guardrails que leem `FreeDashboard.tsx`.** Só dois: `web/tests/unit/guardrails/ui-e-textos.test.ts:504-526` (`aria-label="Voltar para pacientes"`, `role="tablist"`, `aria-selected={tab === t.id}`, botão de aba, `flex flex-wrap items-center`) e `:561-578` (presença de `dark:`). Nenhum trava texto de idade, `getAge` ou import do `date-fns`; a mudança do AC4 não os afeta. `grep -rn "parseISO\|date-fns\|differenceIn" web/tests/unit`: nada. `referencias-clinicas.test.ts:283-290` inclui `lib/lab-free/` e só procura `min: N, max: N`; o arquivo novo não tem isso.
- **Runner e `date-fns`.** `npm test` → `node scripts/run-unit-tests.mjs` (`web/package.json:18`), que roda `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --experimental-test-coverage ... --test tests/unit/**/*.test.ts` (`web/scripts/run-unit-tests.mjs:43-53`; glob em `web/scripts/lib/unit-test-discovery.mjs:11`), sem `TZ`. Nenhum arquivo de `web/src/lib` importa `date-fns` hoje. **Precedente de pacote de `node_modules` carregado por arquivo de `src/lib` num teste de unidade:** `web/tests/unit/production-safety.test.ts:49` importa `../../src/lib/blog.ts`, que importa `yaml` (`web/src/lib/blog.ts:3`). **Sonda:** em `/tmp/claude-0/s/414586641564/scratchpad/po-b20/web/` (com `node_modules` apontando, só para leitura, para o do checkout principal), um `src/lib/lab-free/age.ts` de rascunho importando `date-fns` carregou e rodou com `--experimental-strip-types --test` em Node 22.23.5, com `TZ=UTC` e `TZ=America/Sao_Paulo`; os 25 casos da tabela deram o mesmo resultado nos dois fusos. O CI usa Node 22.18.0 (`.github/workflows/ci.yml:47`): não executado nessa versão; o precedente do `yaml` roda nela.
- **Lint.** `eslint src/ scripts/ tests/` (`web/package.json:14`) sem `--max-warnings`; `eslint-config-next` declara `@typescript-eslint/no-unused-vars: 'warn'` (`node_modules/eslint-config-next/dist/typescript.js:36`, checkout principal). Import sem uso não reprova o gate; o AC4 exige a remoção.
- **Invariante 5.** "Planilha Laboratorial Gratuita" está "Liberada" em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:15`; `web/src/app/ferramentas/planilha-laboratorial/page.tsx` sem `robots`, `noindex` nem `ClinicalReviewNotice` (`grep` vazio); no `sitemap` (`web/src/app/sitemap.ts:13`) e em `/ferramentas` (`web/src/app/ferramentas/page.tsx:51`).
- **D2 da `LAB-FIX-004`** (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md:124`): "0 e 0 (ou ambos nulos) → nada. Nenhum rótulo novo ('recém-nascido', 'menos de 1 mês') seria inventado", com a ressalva de que a exibição do `/lab` trata `0` digitado e `null` como "sem idade".

### Decisões

- **D1 (Q1), primeiro mês → `menos de 1 mês`.** Escolhi o texto descritivo e não "nada" porque aqui o dado é outro: a D2 da `LAB-FIX-004` decidiu "nada" para o `/lab`, onde a entrada são dois inteiros e "0 e 0" não se distingue de "não informado"; no Lab Free a data de nascimento é conhecida e aparece na linha de cima do mesmo cartão (`:270`), e "—" é a marca de dado ausente nesse cartão (`:267`, `:270`), então "—" na Idade diria "não sabemos" sobre algo que sabemos. "menos de 1 mês" só lê o cálculo que já existe (zero meses completos de `differenceInMonths`), não cria limite novo, não classifica e não usa rótulo clínico. Reconheço que a D2 citou essa expressão como "inventada"; a divergência fica restrita ao Lab Free e a D2 continua valendo no `/lab`. Rejeitados: "recém-nascido", "neonato", "filhote" (rótulos clínicos, fora do plano) e dias/semanas (cálculo novo).
- **D2 (Q2), nascimento no futuro → `null`** (sem idade no cabeçalho, "—" na aba). Futuro estrito (`nascimento > now`); nascimento igual a `now` não é futuro (linha 2). Defesa barata contra "-2 meses" e contra "menos de 1 mês" para quem ainda não nasceu; não muda formulário nem armazenamento.
- **D3 (Q3), data inválida → `null`.** Inalcançável pela leitura validada, mas a guarda custa uma linha e impede "NaN meses" se a validação mudar. A queda da linha "Data de Nascimento" com data inválida fica fora (inalcançável; registrada em Riscos, sem linha de plano).
- **D4 (Q4), 29/02 → manter o número do `date-fns`, só o plural** ("12 meses" em 28/02/2025, "1 ano" em 01/03/2025). Fixado no teste (linhas 21 e 22) como comportamento aceito, porque prova que o cálculo não mudou; qualquer regra de limite é nova e vira a B-43 (baixa prioridade).
- **D5 (Q5), função própria do Lab Free (opção B), sem importar `formatIdadePaciente`.** A regra difere (entrada por data, meses descartados a partir de 1 ano) e o primeiro mês tem texto próprio (D1), que a opção A não comporta; a ferramenta pública não passa a depender de módulo do `/lab`. Duplica duas palavras de plural, aceito.
- **D6 (Q6), `web/src/lib/lab-free/age.ts`, mantendo `date-fns`.** Pasta de módulos puros do Lab Free, testável sem DOM, fora da varredura de componentes. `date-fns` mantido porque reimplementar `differenceInMonths` com `Date` puro arrisca mudar o número em fim de mês e 29/02 (linhas 21 a 23), e o risco de carga no runner é baixo (precedente `blog.ts`/`yaml` e sonda). Se o runner do CI não carregar o `date-fns`, o @dev para e devolve ao @po, sem trocar o cálculo por conta própria.
- **D7 (Q7), "1 ano e 11 meses" continua `1 ano`.** Mostrar meses depois de 1 ano seria regra de exibição nova; linha 12 trava.
- **D8 (Q8), uma chamada por render.** `const age = formatLabFreeAge(patient.birthDate, new Date())` no corpo do componente, usada no cabeçalho e na aba; evita duas leituras de relógio na mesma tela.
- **D-EST, estimativa 0,5 d** (o plano dá 0,25 d), pelo volume de prova exigido. Texto substituto do B-20 abaixo leva a nova estimativa.
- **D-AC9, prova em navegador com o dono**, pendência nomeada que não bloqueia merge nem Done, como o AC11 da `LAB-FIX-004` e o AC8 da `LAB-FIX-006`.

### ACs alterados

- AC1: lugar e nome fechados; seis regras em ordem; textos possíveis enumerados; proibido importar `paciente-form.ts`.
- AC2: tabela de 13 linhas (5 pendentes) → 25 linhas literais, sem pendência.
- AC3: construção do `now` explicitada (construtor local com componentes), bordas de dia obrigatórias, execução em `TZ=UTC` e `TZ=America/Sao_Paulo`.
- AC4: forma exata da ligação (`const age`, `age={age}`, `` ` · ${age}` ``) e guardrail com contagem de uma ocorrência.
- AC5: caracterização do "antes" ganha "-2 mês(es)" e "NaN mês(es)".
- AC6: M7 passa a depender do par 24/25; novas M14 a M17.
- AC7: fontes do estado "Liberada"/indexável citadas; `grep` contra rótulos clínicos.
- AC8: `web/src/lib/forms/` e `docs/clinical/` na lista de proibidos.
- AC9: casos do navegador com os textos exatos; não bloqueia merge.
- AC10: piso de cobertura explicitado.

### Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`; o @po não edita o plano daqui)

**B-20 (substitui a linha atual):**

| B-20 | Lab Free (ferramenta pública), idade por data de nascimento em `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79` (usada em `:130` e `:224`). Story `LAB-FIX-007` (GO 9/10, Ready). Função pura `formatLabFreeAge(birthDate, now)` em `web/src/lib/lab-free/age.ts`, com o cálculo do `date-fns` mantido, chamada uma vez por render para o cabeçalho e a aba "Paciente": "1 mês", "N meses", "1 ano", "N anos" (meses continuam descartados a partir de 1 ano); primeiro mês → "menos de 1 mês" (texto descritivo, sem rótulo clínico; difere de propósito da D2 da `LAB-FIX-004`, porque aqui a data é conhecida); nascimento futuro ou data inválida → sem idade ("—" na aba). Ferramenta segue "Liberada" e indexável. Prova em navegador fica com o dono, sem bloquear | `@dev` `@qa` | — | 0,5 d | Teste com 25 casos literais e relógio controlado (0, 1 e 5 meses, 1 e 3 anos, bordas de dia, futuro, inválida, 29/02), verde com `TZ=UTC` e `TZ=America/Sao_Paulo`; 17 mutações mortas; lint, typecheck e test verdes |

**B-43 (nova, baixa prioridade):**

| B-43 | Lab Free, idade de pet nascido em 29/02: em 28/02 de ano não bissexto o texto sai "12 meses" e no dia seguinte "1 ano", porque `differenceInMonths` e `differenceInYears` do `date-fns` divergem nesse limite (linhas 21 e 22 do teste da `LAB-FIX-007`). Decidir por escrito se entra regra de limite de calendário (meses >= 12 com anos 0 → "1 ano") ou se fica como está; não é regra clínica. Um dia a cada quatro anos por pet afetado (origem: D4 da `LAB-FIX-007`) | `@sm` `@po` `@dev` `@qa` | B-20 | 0,25 d | Decisão escrita; se mudar, só as linhas 21 e 22 do teste mudam, por decisão do `@po`, e os outros 23 casos ficam iguais |

### Não conferido pelo @po

- Execução de qualquer teste, lint, typecheck ou build do projeto; Node 22.18.0 do CI; fuso padrão do executor do CI.
- Renderização da planilha no navegador (AC9).
- Branches abertas que toquem `FreeDashboard.tsx`.
- Todas as varreduras amplas de `src/` nos guardrails (li as que citam `lab-free`, `date-fns` e `FreeDashboard`; não li cada `sourceFiles` de `assinatura-anderflow`, `inventario-handlers-de-rota`, `csp-e-headers` e `field-e-graficos`).

## Dev Agent Record (@dev, Dex, 2026-12-06)

Worktree `wt-b20`, branch `local/b20`, base `b9e9dff`. Node v22.23.5 (o CI usa 22.18.0: não executado nessa versão). Saídas completas guardadas fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/dev-b20/` (diretório de rascunho da sessão, apagável).

### Commits

| Ordem | Hash | Conteúdo |
|---|---|---|
| 1 | `1ecdd52` | `test(lab-free)`: só o teste novo (estado vermelho, tempo 1) |
| 2 | `b8c624f` | `fix(lab-free)`: `age.ts` e `FreeDashboard.tsx` |
| 3 | (este) | `docs(story)`: registro e Status `InReview` |

### Implementação

- `web/src/lib/lab-free/age.ts`: `formatLabFreeAge(birthDate, now)`, seis regras na ordem do AC1. Data inválida por `Number.isNaN(birth.getTime())`; futuro por `birth.getTime() > now.getTime()`. Imports: só `differenceInMonths`, `differenceInYears`, `parseISO` de `date-fns`. `date-fns` carregou no runner de unidade (D6), sem erro.
- `FreeDashboard.tsx`: import de `@/lib/lab-free/age`; `getAge` trocado por `const age = formatLabFreeAge(patient.birthDate, new Date())` no mesmo lugar do corpo do componente; `{age && ` · ${age}`}` no cabeçalho; `age={age}` na aba; import do `date-fns` reduzido a `format, parseISO`. `PatientInfoCard`, classes, `aria-*` e ordem das abas intactos.
- Teste `web/tests/unit/lab-free-idade.test.ts`: 25 `test()` separados, um por linha da tabela, cada um com `assert.strictEqual` e esperado literal; `getAgeAntes` (caracterização); guardrail de fonte (contagem de exatamente uma ocorrência por `split` da cadeia literal da chamada, `import` de `@/lib/lab-free/age`, `<PatientInfoCard patient={patient} age={age} />`, `{age && ` · ${age}`}`, ausência de `getAge`, `mês(es)`, `differenceInMonths`, `differenceInYears`). Total do arquivo: 27 testes.

### IDS

- `age.ts`: CREATE, decidido pelo @po (D5, D6). `formatIdadePaciente` (`lib/forms/paciente-form.ts`) conferido e não reaproveitado por decisão da story.
- Teste: CREATE no nome fixado pela story; convenção copiada de `paciente-form-idade-exibicao.test.ts` (import relativo com `.ts`) e de `ui-e-textos.test.ts` (`readFileSync` + `assert.match`).
- Componente: ADAPT (só as linhas do AC4(f)).

### AC5: três tempos (comando de arquivo único, a partir de `web/`)

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec tests/unit/lab-free-idade.test.ts`

**(i) Teste sem a função** (commit `1ecdd52`; `dev-b20/tempo1.txt`):

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../web/src/lib/lab-free/age.ts' imported from .../web/tests/unit/lab-free-idade.test.ts
✖ tests/unit/lab-free-idade.test.ts (604.20232ms)
ℹ tests 1
ℹ pass 0
ℹ fail 1
exit=1
```

**(ii) Função criada, componente ainda antigo** (`dev-b20/tempo2.txt`): linhas 1 a 25 e a caracterização passam; só o guardrail reprova.

```
✖ guardrail de fonte: FreeDashboard calcula a idade uma vez com formatLabFreeAge e usa age nos dois lugares
  AssertionError [ERR_ASSERTION]: a idade deve ser calculada exatamente uma vez por render
  0 !== 1
ℹ tests 27
ℹ pass 26
ℹ fail 1
exit=1
```

**(iii) Componente ligado** (commit `b8c624f`; `dev-b20/tempo3-UTC.txt`): `ℹ tests 27`, `ℹ pass 27`, `ℹ fail 0`, exit 0.

**Caracterização do "antes"** (teste `caracterização do antes`, verde nos tempos ii e iii): `getAgeAntes` com o `now` N devolve estritamente `0 mês(es)` (linha 1), `1 mês(es)` (6), `5 mês(es)` (8), `-2 mês(es)` (18), `NaN mês(es)` (19), `1 ano` (10) e `3 anos` (14).

### AC3: dois fusos

| Fuso | Conferência do fuso | Comando | Resultado |
|---|---|---|---|
| `TZ=UTC` | `getTimezoneOffset()` de 6/12/2026 = 0, `UTC` | com `--test-reporter=spec` (`tempo3-UTC.txt`) e o literal do AC3(c) (`ac3-literal-UTC.txt`) | 27 testes, 27 pass, 0 fail, exit 0 nos dois |
| `TZ=America/Sao_Paulo` | `getTimezoneOffset()` = 180, `America/Sao_Paulo` | idem (`tempo3-America_Sao_Paulo.txt`, `ac3-literal-America_Sao_Paulo.txt`) | 27 testes, 27 pass, 0 fail, exit 0 nos dois |

`grep -nE "Date\.now|new Date\(\)|Date\.UTC|mock\.timers" web/tests/unit/lab-free-idade.test.ts` → uma linha só, a 154 (`const chamada = 'formatLabFreeAge(patient.birthDate, new Date())'`), que é a cadeia procurada pelo guardrail do AC4.

### AC6: mutações

Cada mutação aplicada por substituição única no arquivo, arquivo de teste rodado com o comando acima, mutação desfeita com `git checkout -- web` e `git status --short` conferido vazio (0 linhas) depois de cada uma. Relógio da máquina na execução: 2026-12-06 (UTC), o mesmo dia de N. Saídas em `dev-b20/mut/`.

| Mutação | O que foi aplicado | Teste(s) que pegou | Resultado |
|---|---|---|---|
| M1 | ramo de anos sempre `${years} anos` | linhas 10, 11, 12, 22 | morta |
| M2 | ramo de meses sempre `${months} meses` | linhas 6, 7, 23 | morta |
| M3 | ramo de meses sempre `${months} mês` | linhas 8, 9, 21, 24 | morta |
| M4 | `years >= 1` → `years > 1` | linhas 10, 11, 12, 22 | morta |
| M5 | `years >= 1` → `years >= 2` | linhas 10, 11, 12, 22 | morta |
| M6 | `differenceInMonths(birth, now)` | linhas 6, 7, 8, 9, 21, 23, 24 | morta |
| M7 | `now = new Date()` no início da função | linhas 21, 22, 23, 24, 25 (o par 24/25 incluído) | morta |
| M8 | unidades trocadas no ramo de anos (`1 mês`/`N meses`) | linhas 10 a 14, 22, 25 | morta |
| M8b | unidades trocadas no ramo de meses (`1 ano`/`N anos`) | linhas 6 a 9, 21, 23, 24 | morta |
| M9 | `''` devolve `''` | linha 15 | morta |
| M10a | `menos de 1 mês` → `menos de um mês` | linhas 1 a 5 | morta |
| M10b | `menos de 1 mês` → `null` | linhas 1 a 5 | morta |
| M11a | cabeçalho com `` ` · ${age} mês(es)` `` | guardrail de fonte ("cabeçalho deve usar age") | morta |
| M11b | `getAge` antigo (cálculo inline) reinserido no componente | guardrail de fonte (`doesNotMatch /getAge/`) | morta |
| M11c | componente inteiro de volta ao de `b9e9dff` | guardrail de fonte (contagem `0 !== 1`) | morta |
| M11d | só o literal `mês(es)` acrescentado (`const ageLabel = age ?? 'mês(es)'`) | guardrail de fonte (`doesNotMatch /mês\(es\)/`) | morta |
| M12 | `formatLabFreeAge(new Date(), patient.birthDate)` | guardrail de fonte (contagem `0 !== 1`) **e** `npm run typecheck` (exit 2, `FreeDashboard.tsx(75,32): error TS2345: Argument of type 'Date' is not assignable to parameter of type 'string'.`): os dois pegaram | morta |
| M13a | aba "Paciente" volta a `age={getAge()}` | guardrail de fonte (falta `<PatientInfoCard patient={patient} age={age} />`) | morta |
| M13b | cabeçalho volta a `{getAge() && ` · ${getAge()}`}` | guardrail de fonte ("cabeçalho deve usar age") | morta |
| M14 | regra do futuro removida | linhas 16, 17, 18 | morta |
| M15 | regra da data inválida removida | linhas 19, 20 | morta |
| M16 | futuro com `>=` | linha 2 | morta |
| M17 | `months >= 1` → `months > 1` | linhas 6, 7, 23 | morta |
| equivalente | `years === 1 ? '1 ano'` → `years <= 1 ? '1 ano'` | nenhum (exit 0) | viva, **equivalente** conhecida (AC6): dentro do ramo `years >= 1`, `<= 1` e `=== 1` coincidem |

17 de 17 mortas (M8, M10, M11 e M13 em mais de uma variante, todas mortas). Nenhuma viva além do mutante equivalente previsto.

### AC7 e AC8

- `grep -niE "rec[ée]m|neonat|filhote|adulto|idoso|semana|\bdias?\b" web/src/lib/lab-free/age.ts` → vazio (exit 1).
- `git diff b9e9dff` procurado por `ClinicalReviewNotice|noindex|robots|sitemap|docs/clinical|console\.|\.skip|\.only|todo|fixme|timeout|retries`: um só acerto, a palavra portuguesa "todo" no comentário do teste ("todo `now` é montado…"), sem relação com `test.todo`. Nenhum `ClinicalReviewNotice`, `noindex`, `robots`, `sitemap`, `docs/clinical/`, `console.*`, `skip`/`only`/`timeout`/`retries`.
- `web/package.json` e lockfile intocados; nenhuma dependência nova. Só datas sintéticas no teste.

### AC10: gate na raiz

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0, sem aviso impresso |
| `npm run typecheck` | exit 0 |
| `npm test` antes (árvore em `b9e9dff`) | 1073 testes, 1073 pass, 0 fail; "Piso de cobertura: OK" |
| `npm test` depois (árvore em `b8c624f`) | **1100** testes, 1100 pass, 0 fail (+27 do arquivo novo); "Piso de cobertura: OK"; `age.ts` 100% linhas, branches e funções |
| `npm run check:migrations` | exit 0, "Migration integrity PASS: 45 active file(s)" |

**Observação de cobertura (não bloqueia, para o @qa).** No `npm test` depois, `src/lib/**` ficou em 92,39% linhas / 92,33% branches / 92,39% funções (pisos 90/90/92), contra 93,20 / 93,17 / 93,80 antes. A queda não vem de `age.ts` (100%): vem de `src/lib/lab-free/storage.ts`, arquivo que esta story não toca, reportado com 64,71% linhas em vez de 79,55%. Investigado: `lab-free-cache-entre-abas.test.ts` carrega `storage.ts` várias vezes com `?aba=N` e `frontend-safety.test.ts` o carrega de novo em outro processo; rodando só esses dois arquivos com cobertura, a mesma árvore (com a mudança) deu 64,71% numa execução e 79,55% na seguinte, e 79,55% com a ordem dos arquivos invertida. É instabilidade da junção de cobertura do Node entre processos, não efeito do código. Ainda assim, o piso de funções de `src/lib/**` ficou com folga de 0,39 pp numa das execuções; o @qa decide se vale linha de backlog.

### Não executado

- AC9 (navegador): não executado; continua aberto, pendência do dono.
- Node 22.18.0 do CI e fuso padrão do executor do CI: não executados; a cobertura de fuso foi feita por `TZ=UTC` e `TZ=America/Sao_Paulo`.
- `npm run check:predeploy`, build, E2E: não executados (a story não pede).
- CodeRabbit: não executado (só no WSL do dono).
- Branches abertas que toquem `FreeDashboard.tsx`: não conferido.

### Desvios da story

- Nenhum desvio de comportamento. Variantes extras de mutação (M8b, M10b, M11b a M11d, M13b) acrescentadas para cobrir os "ou" do AC6; não substituem nenhuma das 17.
- Guardrail do AC4: a presença de `age={age}` é conferida pela linha inteira `<PatientInfoCard patient={patient} age={age} />` (mais estrita que o texto do AC).

## QA Results

**Gate: PASS** (Quinn, @qa, 2026-12-06; iteração 1). Arquivo: `docs/qa/gates/LAB-FIX-007-idade-do-paciente-do-lab-free-singular-e-primeiro-mes.yml`. Base `b9e9dff`, cabeça `59f14cb`. Status e checkboxes não alterados pelo @qa (só esta seção); AC9 continua aberto para o dono.

### Executado pelo @qa

- **Diff:** `git diff --name-only b9e9dff` = os 4 arquivos da File List. `FreeDashboard.tsx` lido linha a linha: só import (`:5`, `:20`), `const age` (`:75`), cabeçalho (`:126`) e aba (`:220`); `PatientInfoCard` intacto (`:267`). Cabeçalho e aba recebem a mesma variável, calculada uma vez por render. Nada além do texto da idade muda na tela.
- **Gate da raiz:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 1100/1100 com "Piso de cobertura: OK" (base `b9e9dff`: 1073/1073); `npm run check:migrations` PASS (45 arquivos).
- **Fusos:** `lab-free-idade.test.ts` 27/27 em `UTC`, `America/Sao_Paulo`, `Pacific/Auckland`, `Asia/Kolkata`, `Pacific/Kiritimati` e `America/Los_Angeles`.
- **Antes/depois** (checkout descartável da base, fora do repositório): sem `age.ts`, `ERR_MODULE_NOT_FOUND` (1 fail); com `age.ts` e componente antigo, 26/27 (só o guardrail); com a expressão antiga de `getAge` no lugar da função, 9/27 (falham as linhas com `0 mês(es)`, `5 mês(es)`, `-2 mês(es)`, `NaN mês(es)`, `12 mês(es)`); cabeça 27/27.
- **Mutações próprias (19, diferentes de M1 a M17):** 15 mortas, 4 vivas e equivalentes.

| Mutação | Resultado |
|---|---|
| Q1 guarda de futuro antes da de inválida | viva, equivalente (`NaN > x` é falso) |
| Q2 `parseISO` → `new Date(birthDate)` | morta em todos os fusos rodados; em `UTC` só pela linha 20; em `America/Sao_Paulo` e `America/Los_Angeles` linhas 5 e 20; em `Asia/Kolkata` 2, 7, 20; em `Pacific/Auckland` 10 linhas |
| Q3 futuro comparado com o início do dia | viva, equivalente (nascimento é sempre meia-noite local) |
| Q4 anos por `differenceInMonths / 12` | morta (linha 21) |
| Q5a/Q5b/Q5c espaço duro, "mes" sem acento | mortas (linhas 1 a 5; 6, 7, 23) |
| Q6/Q6b idade calculada duas vezes no JSX | mortas (guardrail) |
| Q7 `new Date()` como constante de módulo; Q7b `useMemo` por `birthDate` | mortas (guardrail) |
| Q8 `patient.birthDate ?? ''` | morta (guardrail; equivalente na prática) |
| Q9 sem guarda de vazio | viva, equivalente (`parseISO('')` é inválido) |
| Q10 inválida por `!birth` | morta (linhas 19, 20) |
| Q11/Q12 `differenceInCalendarYears`/`Months` | mortas |
| Q13 singular por `months <= 1` | viva, equivalente |
| Q14 cabeçalho com ternário | morta (guardrail; equivalente na tela) |
| Q15 futuro por `differenceInMonths < 0` | morta (linhas 16, 17) |

- **Hidratação (leitura):** sem risco e igual ao antes. O painel só é montado com `storageStatus === 'ready' && view === 'dashboard' && currentPatient` (`FreeLabApp.tsx:221`), estados iniciados como `'loading'`, `'list'` e `null` (`:53`, `:47`, `:51`) e mudados só no cliente; o servidor nunca renderiza a idade. Na tela, nenhum erro de console.
- **Tela (Chromium headless, `next dev` na porta 3220, fuso `America/Sao_Paulo`, dados sintéticos):** 5 meses → "Canino · 5 meses" / "5 meses"; 10 dias → "Canino · menos de 1 mês" / "menos de 1 mês"; hoje, 1 mês, 1 ano, 3 anos e sem data também como a tabela ("—" na aba e nada no cabeçalho sem data). Servidor encerrado ao fim.
- **Cobertura (12 execuções, 6 na cabeça e 6 na base):** dois resultados possíveis nas duas árvores. Funções de `src/lib/**`: cabeça 92,39 (2/6) ou 93,81 (4/6); base 92,38 (3/6) ou 93,80 (3/6); piso 92; 0 de 12 abaixo do piso. A oscilação é pré-existente e esta story não a piora (+0,01 ponto nos dois modos). Causa medida: o lcov tem 49 registros de `storage.ts` (instâncias `?aba=N` de `lab-free-cache-entre-abas.test.ts:37`) e `parseLcov` (`web/scripts/lib/coverage-floor.mjs:92-110`) fica com o último, que varia com a ordem de leitura dos arquivos de cobertura do V8.

### Achados

| ID | Severidade | Bloqueia? | Resumo |
|---|---|---|---|
| COV-LF7-01 | medium | não | Piso de `src/lib/**` medido sobre um registro arbitrário de `storage.ts` (pré-existente). Proposta de linha B-44 no gate |
| INFO-LF7-02 | info | não | Em `UTC`, a troca de `parseISO` por `new Date` só é pega pela linha 20 |
| EVID-LF7-03 | low | não | AC9 segue com o dono; execução equivalente do @qa em Chromium registrada |
| INFO-LF7-04 | info | não | Guardrail fixa o texto exato da ligação (refatoração equivalente também reprova), como o AC4 pede |

### Não executado pelo @qa

AC9 no navegador do dono e `next build`; Node 22.18.0 e fuso do executor do CI; M1 a M17 do @dev uma a uma; conserto da B-44; E2E e `check:predeploy`; CodeRabbit (só WSL); branches abertas que toquem `FreeDashboard.tsx`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-20. Status: Draft; perguntas Q1 a Q8 abertas para o @po | @sm (River) |
| 2026-12-06 | 0.2 | Validação do @po (Pax): GO 9/10. Status: Draft → Ready. D1 a D8 decididas (primeiro mês `menos de 1 mês`; futuro e data inválida → `null`; 29/02 mantém o número do `date-fns`; função própria em `web/src/lib/lab-free/age.ts` com `date-fns`; meses descartados a partir de 1 ano; uma chamada por render); tabela de casos de 13 linhas (5 pendentes) para 25 literais; AC3 com construção do `now`, bordas de dia e execução em `UTC` e `America/Sao_Paulo`; AC6 com M14 a M17 e M7 pelo par 24/25; estimativa 0,5 d; B-20 reescrita e B-43 proposta | @po (Pax) |
| 2026-12-06 | 0.3 | Implementação do @dev (Dex): `formatLabFreeAge` em `web/src/lib/lab-free/age.ts`, ligação no `FreeDashboard.tsx`, teste `lab-free-idade.test.ts` (27 testes). Três tempos, dois fusos, 17 mutações mortas, gate verde (1073 → 1100 testes). AC1 a AC8 e AC10 marcados; AC9 aberto (dono). Status: Ready → InReview | @dev (Dex) |
| 2026-12-06 | 1.0 | PR #66 mesclado (`479496b`); CI do PR: run `47683733192` (`pull_request`, cabeça `afdfbb1`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped; "E2E Smoke" 3 passed no Chromium tablet e no WebKit; **no Firefox, 1 flaky e 2 passed**: o teste das duas abas da planilha (`cross-browser-smoke.spec.ts:49`, que o PR não toca) estourou os 60 s na primeira tentativa e passou na segunda, mesmo sintoma da linha B-26 do plano, causa não determinada; mesclado pela regra do dono de 2026-12-06. CI do `main` no push `479496b`: run `47684491793` success na primeira tentativa (12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped; os três "E2E Smoke" 3 passed cada; sem teste instável); Vercel "Deployment has completed". Linhas B-43 (29/02) e B-44 (piso de cobertura não determinístico, `COV-LF7-01`) criadas no plano. Status: Done, com o AC9 pendente do dono | orquestrador (@devops) |
