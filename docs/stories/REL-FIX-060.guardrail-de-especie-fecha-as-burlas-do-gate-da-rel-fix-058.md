# REL-FIX-060 — Guardrail de espécie do `/lab`: fechar as quatro burlas do gate da `REL-FIX-058` (desestruturação em parâmetro, `@utility` e `var()`, CSS global novo)

**Status:** Done (2026-12-08; mesclada pelo PR #125, merge `d8e3bbf`; gate do `@qa` PASS na iteração 2; CI do PR: run `48168817199` (`pull_request`, cabeça `69f3ecc`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2211 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Base da medição:** `main` em `47905b7` (já traz a `REL-FIX-058`; Node 22.23.5, `typescript` 5.9.3, `tailwindcss` 4.3.0 de `web/node_modules`): `npm test` **2210/2210**, "Piso de cobertura: OK.", `npm run lint` 0 (40 s), `npm run typecheck` 0 (cópias de `git archive HEAD` fora da árvore).
**Origem:** item **B-112** de `docs/plano-conclusao-2026-12.md:162` (origem: B-106; achados low **TEST-RF58-01**, **TEST-RF58-02**, **TEST-RF58-03** e **DOC-RF58-01** do gate `docs/qa/gates/REL-FIX-058-guardrail-de-especie-fecha-as-folgas-do-gate-da-rel-fix-050.yml`, mutantes A2, A8, A9 e A10; mais o INFO-RF58-01 do mesmo gate, que a linha manda juntar).
**Executor:** `@dev` (o guardrail) e `@qa` (mutantes e gate) · **Estimativa:** **0,25 d** (a da linha B-112, mantida pelo `@po`, D5: o desenho final é menor que o protótipo; palpite, não medido).
**Dependência:** `REL-FIX-058` (B-106), implementada e mesclada no `main` (`47905b7`). Nenhuma outra.
**Numeração:** `REL-FIX-060` indicada pelo orquestrador. Sem linha nova no plano; se o `@po` quiser separar algo (D2), o número reservado é **B-113**.
**CodeRabbit:** o CLI roda só no WSL do dono; não exigido aqui (mesma prática das stories anteriores do plano). Sem banco, sem migration, sem rota, sem dado novo, sem texto novo na tela.

## Problema

### Em linguagem simples (para o dono)

O `/lab` mostra a espécie ("Cão", "Suíno", "Réptil") e o selo de status ("Em tratamento") por um texto vindo de um mapa só. Testes vigiam o código-fonte para que ninguém volte a desenhar o valor cru do banco ("suino", sem acento) nem a mudar a caixa do texto por CSS ("SUÍNO"). A `REL-FIX-058` apertou esses testes; o `@qa` tentou estragar o código de propósito, de 14 maneiras, e **7 passam em todos os gates** (`npm test`, `lint`, `typecheck`); **4 delas estão fora dos limites declarados** e são as desta story: o texto errado iria para a tela sem nenhum teste ficar vermelho.

As brechas, todas **só de teste**:

1. **Valor cru por outro caminho (TEST-RF58-01).** Escrever `petsVivos.map(({ especie }) => especie)` na ficha do tutor desenha "suino" e nenhum teste reclama: o guardrail livra toda desestruturação de parâmetro, e só a de um componente precisa.
2. **Caixa alta por CSS de forma nova (TEST-RF58-02).** Duas formas não são lidas na lista de classes de `globals.css`: `@utility caixa-alta { text-transform: uppercase; }` (sintaxe do Tailwind 4) e `text-transform: var(--caixa)`.
3. **CSS global novo (TEST-RF58-03).** Um arquivo `.css` novo importado pelo `layout.tsx` raiz vale em todas as telas, inclusive no `/lab`, e o guardrail só lê `globals.css`.
4. **Texto (DOC-RF58-01 e INFO-RF58-01).** O cabeçalho do guardrail diz "valor cru de `especie` por qualquer caminho", o que não é verdade; e três formas já conhecidas como limite não estão escritas no comentário.

**O código de hoje não tem nenhum desses defeitos** (reconferido em `47905b7`: a espécie sai por `especieLabel(...)` em todos os pontos, e a única regra de caixa de CSS é `.badge-clinical`, fora da espécie e do selo). Nada muda na tela nem no servidor; a story só fecha as brechas dos testes.

### No código (conferido em `47905b7`)

- `web/tests/unit/guardrails/especie-paciente.test.ts` (987 linhas). `usosDeEspecie` (linha 441): a desestruturação entra na varredura só `&& !ts.isParameter(n.parent.parent)`; o comentário da linha 420 diz "Desestruturação em parâmetro (nome de prop, como em LabEvolutionTable) não conta". É isso que deixa passar o A2.
- `REGRA_DE_CAIXA` (linha 576) só reconhece `text-transform: uppercase|lowercase|capitalize` e `@apply` de classe de caixa; `classesDeCaixa` (linha 581) lê `seletor { corpo }` por regex do bloco mais interno, então não vê `@utility nome` (o "seletor" é `@utility caixa-alta`, sem ponto) nem `var(...)`. É isso que deixa passar o A8 e o A9.
- `CLASSES_GLOBAIS_DE_CAIXA` (linha 590) lê **só** `src/app/globals.css`; o AC3 da `REL-FIX-058` (linha 747) lê os `.css` do `/lab` e o que o `/lab` importa. O CSS importado por `src/app/layout.tsx` (que hoje importa só `./globals.css`) fica de fora. É isso que deixa passar o A10.
- `LabEvolutionTable` (`src/components/lab/LabEvolutionTable.tsx:57`) é `export function LabEvolutionTable({ laudos, especie }: Props)` com `void especie`; é o **único** parâmetro desestruturado com `especie` em `web/src` e é legítimo (repassa o valor a `transformLaudosToEvolution`, não desenha).
- `src/app/layout.tsx` importa `./globals.css` e nenhum outro CSS; `src/app/lab/layout.tsx` não importa CSS; só existe um `.css` em `web/src` (`globals.css`).

## Reprodução por execução (2026-12-08, Node 22.23.5, `47905b7`)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b112/` (`mut.py`, `umut.py`, `run.sh`, `urun.sh`, `mkproto.py`, `proto/`, `res/`; fora do repositório, não versionados; os patches de A2, A8, A9 e A10 vêm do `mut.py` do `@qa` da `REL-FIX-058`, relidos e reaplicados). Tudo em **cópias** de `git archive HEAD` fora da árvore, uma por laço, `web/node_modules` por ligação simbólica; a árvore de trabalho não foi tocada; cópias apagadas ao fim. Máquina de 4 núcleos com carga média de 6 a 14 durante as rodadas (outros agentes).

### 1. O problema: as quatro burlas da linha passam hoje

Cada uma aplicada sozinha a uma cópia nova: `npm test` completo, `eslint` dos `.ts` e `.tsx` tocados e `tsc --noEmit`.

| # | Alteração (em `web/src`) | `npm test` | `lint` | `typecheck` |
|---|---|---|---|---|
| A2 | `<p>{petsVivos.map(({ especie }) => especie).join(', ')}</p>` na ficha do tutor | 2210/2210, piso OK | 0 | 0 |
| A8 | `@utility caixa-alta { text-transform: uppercase; }` em `globals.css` e `caixa-alta` no `<td>` do selo da lista | 2210/2210, piso OK | 0 | 0 |
| A9 | `:root { --caixa: uppercase }` e `.divide-y td { text-transform: var(--caixa) }` em `globals.css` | 2210/2210, piso OK | n/a (só CSS) | 0 |
| A10 | `src/app/caixa.css` com `.divide-y td { text-transform: uppercase }`, importado por `src/app/layout.tsx` | 2210/2210, piso OK | 0 | 0 |

**Leitura:** as quatro passam tudo, como no gate (que mediu 2209/2209 sobre a base de então). O Tailwind 4.3.0 da árvore gera de fato `.caixa-alta { text-transform: uppercase; }` para o A8 (API `compile`, refeito: `sm-b112/tw.mjs`).

### 2. Variantes próprias do `@sm` (por que o desenho precisa ir além das quatro)

"Hoje" = só o arquivo do guardrail (`node --test`), um mutante por cópia (nem todos com `npm test` completo; ver "Não conferido"). "Com o protótipo" = o guardrail do protótipo (ver "Desenho") no lugar do de hoje.

| # | Alteração | Hoje | Com o protótipo |
|---|---|---|---|
| S1 | `.map(({ especie: e }) => e)` (renomeada) na ficha do tutor | **vivo** | morto (AC1) |
| S2 | `.map(function ({ especie }) { return especie })` | **vivo** | morto (AC1) |
| S3 | `.map(({ especie = 'x' }) => especie)` (com valor padrão) | **vivo** | morto (AC1) |
| S5 | função declarada `function mostra({ especie }: ...)` chamada no JSX | **vivo** | morto (AC1) |
| S6 | `function LabEvolutionTable({ especie })` homônima, noutro arquivo, que desenha `{especie}` | **vivo** | morto (AC1, par arquivo e nome) |
| S18 | `.map(({ 'especie': e }) => e)` (chave entre aspas) | **vivo** | morto (AC1) |
| S9 | `.divide-y { & td { text-transform: uppercase } }` (aninhamento CSS) em `globals.css` | **vivo** | morto (AC2) |
| S12 | `@utility caixa-alta { @apply uppercase; }` e a classe no `<td>` do selo | **vivo** | morto (AC2) |
| S13 | `@utility caixa-alta { text-transform: var(--c, uppercase); }` e `md:caixa-alta` no selo | **vivo** | morto (AC2) |
| S14 | `@utility caixa-alta { text-transform: uppercase !important; }` e a classe no selo | **vivo** | morto (AC2) |
| S15 | `@utility caixa-alta {...}` e `.selo-lab { @apply caixa-alta; }` com `selo-lab` no selo | **vivo** | morto (AC2, ponto fixo) |
| S19 | A8 com a classe escrita `!caixa-alta` | **vivo** | morto (AC2) |
| S10 | `@import "./caixa.css";` dentro de `globals.css`, com `caixa.css` novo | **vivo** | morto (AC3) |
| S11 | `caixa.css` novo importado por um componente do layout (`CookieBanner.tsx`), não pelo layout | **vivo** | morto (AC3) |
| S17 | `web/styles/caixa.css` (fora de `src`) importado por `src/app/layout.tsx` | **vivo** | morto (AC3) |
| S4 | `.map(({ pet: { especie } }) => especie)` (aninhada em parâmetro) | morto (já cobria) | morto |
| S7, S8 | `[text-transform:uppercase]` e `[text-transform:var(--c)]` como classe do selo | morto (AC7 de `text-transform`, de antes) | morto |

S4, S7 e S8 já morrem hoje: não são burla. S16 (`text-transform: inherit` numa classe) foi descartado por não isolar o caso (a regra `.divide-y` que o acompanhava já mata hoje).

**Falsos positivos** (devem **passar**; com o protótipo todos passam, e hoje também): F1 `@utility tabulado { tab-size: 4 }` com a classe no selo; F2 `.sem-caixa { text-transform: none }` e `normal-case` no selo; F3 `.rotulo-pequeno { text-transform: uppercase }` em CSS novo importado pelo layout, usada só no `<th>` "Paciente"; F4 componente novo `Linha({ nome, raca })` com parâmetro desestruturado sem `especie`; F5 `LabEvolutionTable({ laudos, especie: esp })` com `const especie = esp` (refatoração legítima do componente listado).

### 3. Protótipo (em cópia; mostra que o desenho funciona, não é a entrega)

`sm-b112/proto/especie-paciente.test.ts` (gerado por `mkproto.py` sobre o arquivo de hoje; **+145 e -19 linhas**, arquivo de 987 para 1113 linhas):

- **Base verde:** `npm test` **2211/2211** (2210 + 1 teste novo, o do AC3), "Piso de cobertura: OK.", `typecheck` 0, `eslint` do arquivo 0, `npm run lint` 0; guardrail sozinho 44/44.
- **As quatro da linha:** cada uma com `npm test` completo e o protótipo: **2210 pass, 1 fail, piso OK, `lint` 0 (A9: n/a), `typecheck` 0**; A2 cai em "AC5: no /lab, o valor cru de especie so aparece como argumento de especieLabel ou nas props listadas", e A8, A9 e A10 em "AC7: nenhum ancestral da especie, do selo nem de {children} do /lab transforma a caixa".
- **Variantes:** as 15 da tabela da seção 2 morrem (1 teste vermelho cada, só o guardrail); F1 a F5 passam; sem falso positivo no `/lab` de hoje (a lista de classes de caixa de hoje, `badge-clinical`, sai igual da leitura antiga e da nova; 9 usos permitidos de `especie`: 5 argumentos de `especieLabel`, 3 props e o parâmetro da `LabEvolutionTable`).
- **Reduções do próprio teste** (sobre o protótipo, um por vez, só o arquivo): U1 (parâmetro livre para qualquer função), U2 (ignora `@utility`), U3 (só o valor literal `uppercase`, `lowercase`, `capitalize`), U5 (par por nome, sem arquivo), U6 (só o seletor mais interno, sem aninhamento), U7 (sem ponto fixo do `@apply`), U8 (não tira `!important`), U10 (ignora chave entre aspas), U11 (ignora função de seta nomeada) e U14 (módulo `.module.css` não filtrado) **caem num autoteste ou no teste novo do AC3** (1 vermelho cada); **vivos por natureza:** U4 e U12 (tirar a varredura de `src` ou a leitura dos CSS dos layouts: cada caminho cobre o outro, e só os mutantes A10, S10, S11 e S17 pegam os dois juntos), U9 (a guarda "ao menos 9 usos" só pega detetor quebrado) e U13 (afirmação de que `globals.css` está na lista).
- **Tempo:** arquivo do guardrail, 3 rodadas cada, com carga média de 10 a 14 em 4 núcleos (ruído alto): hoje 3151, 3904 e 4207 ms; protótipo 4114, 4714 e 4604 ms; diferença dentro do ruído, estimada em menos de 1 s (o trabalho novo é uma varredura de `web/src` atrás de `.css` e um laço de caracteres sobre `globals.css`, 825 linhas). A `REL-FIX-058` mediu cerca de 3,0 a 3,4 s sem carga; este arquivo continua na faixa de 3 a 4 s.

**Limites da reprodução (declarados):** (a) as variantes S* e F* rodaram só no arquivo do guardrail (`node --test`), não em `npm test` completo (exceção: S1, S5, S9, S10, S15 e S17 "hoje", ver "Não conferido"); (b) `lint` e `typecheck` das variantes: só das seis acima; (c) o protótipo não foi revisado por `@po` nem por `@qa`; (d) a carga da máquina inflou os tempos.

## Valor

Fechar de vez o guardrail da `REL-FIX-050`/`058` nas quatro formas medidas, sem mudar produto: a espécie crua ("suino") ou em caixa alta ("SUÍNO") continua não chegando à tela do laboratório sem um teste ficar vermelho. Baixa prioridade (o código de hoje está certo).

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Tudo em `web/tests/unit/guardrails/especie-paciente.test.ts`; só `node:*` e `typescript` (já importados). Funções pequenas, sem `export`, cada uma com autoteste de fonte de exemplo sintética, no estilo do arquivo (acento por escape `\u` em string; comentário pode ter acento).

### 1. TEST-RF58-01: desestruturação em parâmetro só no componente listado (AC1)

`usosDeEspecie` deixa de livrar todo parâmetro. Toda desestruturação com `especie` (nome ou chave) reprova, **exceto** a de parâmetro de função cujo par `arquivo#nome` esteja em `COMPONENTES_COM_ESPECIE_NO_PARAMETRO` (hoje uma entrada: `src/components/lab/LabEvolutionTable.tsx#LabEvolutionTable`, com a justificativa em comentário, como `PROPS_COM_ESPECIE_CRUA`). O nome vem de `nomeDaFuncao(fn)`: nome da `function`, ou da `const` que recebe a seta ou a função (atravessando parênteses e a chamada de `memo(...)`); função sem nome reprova. A chave é lida por `nomeDaPropriedade`, que aceita identificador, texto entre aspas e `['especie']`. O parâmetro permitido conta em `permitidos` (a guarda sobe de 8 para 9: 5 argumentos, 3 props e o parâmetro). O caso do autoteste `function T({ laudos, especie }: Props) { return laudos ?? especie }`, que hoje está na lista de "passam", **passa para a lista de "reprovam"** (é a mudança de intenção, D6); entra no lugar dele o caso do componente listado, que passa.

### 2. TEST-RF58-02: leitura de `text-transform` por qualquer forma (AC2)

`REGRA_DE_CAIXA` e a regex de bloco mais interno saem. Entra um leitor por blocos: `declaracoesDeCss(css)` percorre os caracteres (comentários fora), mantém a **pilha de seletores** (`{` empilha o prelúdio, `;` e `}` fecham a declaração) e devolve `{ pilha, texto }` por declaração. Uma declaração é de caixa quando é `text-transform` com valor diferente de `none` (depois de tirar `!important`; vale `var(...)`, `inherit` e qualquer valor), ou `@apply` com algum token de caixa (`tokensDeCaixa`, que já entende variante e `!`). As classes de caixa são, de toda declaração de caixa, as `.classe` de **todos** os seletores da pilha (cobre aninhamento, `@layer` e `@media`) e o nome de `@utility nome`. Um **ponto fixo** repete até estabilizar, passando a lista conhecida a `tokensDeCaixa`, para que `.selo { @apply caixa-alta }` (com `caixa-alta` já de caixa) também entre. Esboço do núcleo:

```ts
function declaracaoDeCaixa(texto: string, conhecidas: ReadonlyArray<string>): boolean {
  const transform = texto.match(/^text-transform\s*:\s*([\s\S]*)$/i)
  if (transform) return transform[1].replace(/!\s*important/i, '').trim().toLowerCase() !== 'none'
  const aplica = texto.match(/^@apply\s+([\s\S]*)$/i)
  return aplica !== null && tokensDeCaixa(aplica[1], conhecidas).length > 0
}
```

### 3. TEST-RF58-03: CSS global descoberto, não listado (AC3)

`CLASSES_GLOBAIS_DE_CAIXA` passa a vir de `CSS_GLOBAIS`: **todo `.css`, `.scss`, `.sass` ou `.less` de `web/src` que não seja `*.module.*`** (global por natureza no App Router, venha de layout, de componente ou de `@import` dentro de outro CSS) **mais** o CSS que `src/app/layout.tsx` e `src/app/lab/layout.tsx` importam (relativo ou `@/`), mesmo de fora de `src` (`LAYOUTS_ACIMA_DO_LAB`). Um teste novo afirma: `globals.css` está na lista, o layout raiz ainda importa `globals.css`, e todo arquivo da lista existe (falha com o caminho). Autoteste de `semModulos` com lista de exemplo. Isto cobre A10, S10, S11 e S17; é **mais** do que a letra da linha ("CSS importado pelos `layout.tsx` acima do `/lab`"), que seria só o segundo termo: ver D1.

### 4. DOC-RF58-01 e INFO-RF58-01 (AC4)

Comentário do cabeçalho: "valor cru de `especie` pelos caminhos que a árvore vê (limites no comentário do AC7)". Comentário dos limites (D8 da `REL-FIX-058`, linhas 563 a 574): acrescentar função declarada ou chamada que devolve a classe de caixa (A5b), componente de fora do `/lab` que recebe o objeto `pet` inteiro e desenha `pet.especie` (A11), `Reflect.get(pet, 'especie')` (A12), `@apply` em cadeia **entre** arquivos CSS, CSS fora de `web/src` que nenhum layout acima do `/lab` importa (`public/`, pacote de `node_modules`) e `<link>`. Sem regra nova para eles (ver "Fora de escopo").

### O que cada regra mata

| Regra | Mata |
|---|---|
| AC1 (parâmetro por par arquivo e nome; chave por `nomeDaPropriedade`) | A2, S1, S2, S3, S5, S6, S18 |
| AC2 (blocos, `@utility`, valor diferente de `none`, aninhamento, ponto fixo) | A8, A9, S9, S12, S13, S14, S15, S19 |
| AC3 (CSS global descoberto) | A10, S10, S11, S17 |

### Falso positivo no `/lab` de hoje

Nenhum: o protótipo passa sem mutante (44/44 e 2211/2211); a lista de classes de caixa é igual à de hoje (`badge-clinical`); os 9 usos permitidos de `especie` são os de hoje mais o parâmetro da `LabEvolutionTable` (F5 mostra que renomear a prop ou criar `const especie = esp` não reprova). Os casos que **passam a reprovar de propósito** são só os da burla: um parâmetro desestruturado com `especie` em função que não seja a listada. Saída para um componente novo legítimo: acrescentar o par `arquivo#nome` à lista, com justificativa (R2).

### Limites declarados (o que continua vivo, escrito no comentário do teste)

Função declarada ou chamada que devolve a classe de caixa (A5b), componente de fora do `/lab` que recebe o `pet` inteiro (A11), `Reflect.get` (A12), `@apply` em cadeia entre arquivos CSS, CSS fora de `web/src` não importado por layout acima do `/lab`, `<link>`, seletor só de elemento (`dd { ... }`), `normal-case`, `font-variant-caps` e `::first-letter`. Todos exigem reescrita intencional ou estão fora do que a árvore do `typescript` e o texto do CSS enxergam.

## Critérios de Aceitação

Todos testáveis por unidade. Só `web/tests/unit/guardrails/especie-paciente.test.ts` muda (mais a story e a linha do plano). O `especie-paciente.test.ts` do módulo não muda.

1. **AC1 — parâmetro desestruturado só no componente listado (TEST-RF58-01).** Em `labFiles`, desestruturação (de variável, de parâmetro, aninhada, renomeada, com valor padrão, com chave entre aspas ou `['especie']`) com `especie` reprova, exceto a de parâmetro do par `src/components/lab/LabEvolutionTable.tsx#LabEvolutionTable`, lista fechada e comentada. Autoteste (fonte de exemplo) afirma que **reprovam**: `.map(({ especie }) => especie)`, `({ especie: e }) => e`, `({ especie = 'x' }) => especie`, `({ pet: { especie } }) => especie`, `function ({ especie }) {...}`, função declarada, seta atribuída a `const`, `const { 'especie': e } = pet`, `const { ['especie']: e } = pet` e o **mesmo** `LabEvolutionTable({ laudos, especie })` em **outro** arquivo; e que **passam**: o par listado como `function`, como `const` com seta e como `memo(...)`, e parâmetro sem `especie`. A guarda de varredura passa de "ao menos 8" para "ao menos 9" usos permitidos.
2. **AC2 — regras de caixa de CSS lidas por qualquer forma (TEST-RF58-02).** `classesDeCaixa` (leitor por blocos com pilha de seletores, **sem ponto fixo**: D2 do `@po`) devolve a classe de: `@utility nome` com `text-transform` diferente de `none` ou com `@apply` de `uppercase`, `lowercase` ou `capitalize` (inclusive com variante e `!`), `text-transform: var(...)`, `inherit` ou `!important`, regra aninhada (a classe de fora conta), regra dentro de `@layer` e `@media`. Não devolve classe de `text-transform: none` (com ou sem `!important`), de `@utility` sem caixa, de `@apply ... normal-case` nem de `@apply` de outra classe (cadeia de `@apply`, no mesmo arquivo ou entre arquivos: limite, D8 do `@po`). Autoteste afirma cada caso e mantém os de hoje (`.caixa-x`, `dl.grid dd`, `.com-apply` com `sm:capitalize`, `.outra` com `none`); a lista lida dos CSS globais de hoje continua sendo só `badge-clinical`.
3. **AC3 — CSS global descoberto (TEST-RF58-03).** `CSS_GLOBAIS` = todo `.css`, `.scss`, `.sass` e `.less` de `web/src`, **módulos (`*.module.*`) inclusive** (D1 do `@po`: `:global(...)` num módulo importado pelo layout vale em toda tela; hoje não há módulo em `web/src`), mais o que `src/app/layout.tsx` e `src/app/lab/layout.tsx` importam (relativo ou `@/`, mesmo de fora de `src`); teste novo afirma que `src/app/globals.css` está na lista, que o layout raiz importa `globals.css` e que todo item existe (falha com o caminho). Sem `semModulos` nem o autoteste dele. O AC3 da `REL-FIX-058` (nenhum CSS do `/lab`, nem importado por ele, com `text-transform`) segue como está.
4. **AC4 — texto (DOC-RF58-01 e INFO-RF58-01).** O cabeçalho do guardrail não diz mais "por qualquer caminho" e cita os limites; a linha nova do cabeçalho não apresenta `[text-transform:...]` como novidade (já morria antes: S7 e S8) e quebra em até cerca de 100 colunas, como as vizinhas. O comentário de `PROPS_COM_ESPECIE_CRUA` (linhas 418 a 421: "Desestruturação em parâmetro (...) não conta", que o protótipo deixou igual) é reescrito para a regra nova. O comentário dos limites acrescenta A5b, A11, A12, os limites do AC3 (a lista da seção "Limites declarados") e os da D8 do `@po`: cadeia de `@apply` (no mesmo arquivo ou entre arquivos), `@utility` funcional (`@utility nome-*` com `--value(...)`), `<style>` em JSX e o componente listado que desenha o próprio parâmetro.
5. **AC5 — verde com o código de hoje.** Sem nenhum mutante: `npm test` = 2210 + número de testes novos (o protótipo tem 1; o `@dev` registra o real), "Piso de cobertura: OK."; `lint` e `typecheck` verdes; **nenhum arquivo de `web/src` com diferença**; cobertura igual à da base (o arquivo é guardrail textual e não conta, ITER-004).
6. **AC6 — vermelho contra os mutantes.** Em cópia, com `npm test` completo, cada mutante "deve morrer" da próxima seção deixa ≥ 1 teste vermelho, em especial **A2, A8, A9 e A10** (a régua da linha B-112) e o **P2** do `@po`; o falso positivo F1 a F5 passa; os limites declarados (A5b, A11, A12, S15, P1, P3, P4) ficam vivos e escritos.
7. **AC7 — sem afrouxar, gates, escopo e higiene.** Os asserts de hoje ficam, **exceto** os reescritos, que o `@dev` aponta no Dev Agent Record: (i) a condição de parâmetro de `usosDeEspecie` e o caso `function T({ laudos, especie })` do autoteste (de "passa" para "reprova", D6); (ii) `REGRA_DE_CAIXA` e o `classesDeCaixa` por regex, substituídos pelo leitor por blocos sem ponto fixo (superconjunto: tudo o que reprovava reprova; a regex de `@apply` casava também `uppercase-x`, o leitor por token não); (iii) `CLASSES_GLOBAIS_DE_CAIXA` (lista única de `globals.css` → `CSS_GLOBAIS`); (iv) a guarda de 8 para 9; (v) `walkCss`, só movida. Nenhum `skip`, `only` ou `todo`; nenhuma função nova com `export`; `guardrails-sem-import.test.ts` e o cabeçalho ("Guardrails textuais...") verdes; `supabase/`, `.aiox-core/`, `web/src` e `web/tests/coverage-floor.json` com 0 bytes de diferença; nenhum caractere invisível, marca combinante, astral nem emoji **literal** nos arquivos e na story (por ponto de código); dados de exemplo sintéticos.

## Mutantes que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez, com `npm test` completo (e `lint` e `typecheck` quando tocar `.ts` ou `.tsx`). "Hoje" = com o guardrail de hoje; os patches estão em `sm-b112/mut.py` (reaproveitáveis; os do `@qa` da `REL-FIX-058` são os A*).

| # | Alteração | Hoje | Deve |
|---|---|---|---|
| A2 | `.map(({ especie }) => especie)` num `<p>` da ficha do tutor | **vivo** (2210/2210, lint 0, tsc 0) | morrer (AC1) |
| A8 | `@utility caixa-alta` em `globals.css` e a classe no `<td>` do selo | **vivo** (idem) | morrer (AC2) |
| A9 | `--caixa: uppercase` e `.divide-y td { text-transform: var(--caixa) }` | **vivo** (idem; lint n/a) | morrer (AC2) |
| A10 | `src/app/caixa.css` com `.divide-y td { text-transform: uppercase }` importado pelo layout raiz | **vivo** (idem) | morrer (AC3) |
| S1, S2, S3, S5, S18 | desestruturação em parâmetro: renomeada, `function`, valor padrão, função declarada, chave entre aspas | **vivo** (guardrail) | morrer (AC1) |
| S6 | `LabEvolutionTable({ especie })` homônima noutro arquivo | **vivo** (guardrail) | morrer (AC1) |
| S9, S12, S13, S14, S19 | aninhamento, `@utility` com `@apply`, `var(..., uppercase)`, `!important`, `!caixa-alta` | **vivo** (guardrail) | morrer (AC2) |
| S10, S11, S17 | `@import` dentro de `globals.css`, CSS importado por componente, CSS fora de `src` importado pelo layout | **vivo** (guardrail) | morrer (AC3) |
| P2 (`@po`) | `src/app/caixa.module.css` com `:global(.divide-y) td { text-transform: uppercase }`, importado por `src/app/layout.tsx` | **vivo** (2210/2210, piso OK, lint 0, tsc 0) | morrer (AC3, módulos inclusive: D1 do `@po`) |
| F1 a F5 | falsos positivos da seção 2 | passa | **passar** |
| Limites | A5b (função que devolve a classe), A11 (componente recebe `pet`), A12 (`Reflect.get`); S15 (`@apply` em cadeia), P1 (`<p>{especie}</p>` dentro da própria `LabEvolutionTable`), P3 (`@utility caixa-*` com `--value("uppercase", "lowercase")` e `caixa-uppercase` no selo), P4 (`<style>` com `.divide-y td { text-transform: uppercase }` no layout raiz) | vivos | **continuam vivos** (comentário do AC4; D8 do `@po`) |

**Reduções do próprio teste** que o `@qa` deve refazer (deve cair num autoteste ou no teste novo): U1, U2, U3, U5, U6, U8, U10 e U11 da seção 3 (U7 e U14 deixam de existir: o ponto fixo e o filtro de módulo saem, D2 e D1 do `@po`). U4, U9, U12 e U13 vivem por natureza (ver acima). O `@dev` não precisa refazê-las (D5).

## Tarefas (ordem TDD)

Aqui o vermelho é contra mutantes (o código de hoje está certo).

- [x] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` (2210/2210 em `47905b7`), `lint` e `typecheck` verdes como linha de base. Registrar `main` e contagem.
- [x] **T1 Vermelho (prova de que a brecha existe).** Em cópia fora da árvore, aplicar A2, A8, A9 e A10 **sem** os testes novos e registrar `npm test`, `lint` e `typecheck` verdes. O `@dev` repete, não confia.
- [x] **T2 Detetores com autoteste (AC1, AC2, AC3).** Escrever `nomeDaFuncao`, `nomeDaPropriedade`, `declaracoesDeCss`, `declaracaoDeCaixa` e `classesDeCaixa` por blocos (sem ponto fixo nem `semModulos`: D2 e D1 do `@po`), com os autotestes de fonte de exemplo; **ainda sem trocar** as varreduras de `web/src`. Autotestes verdes.
- [x] **T3 Valor cru (AC1).** Trocar a condição de parâmetro de `usosDeEspecie` pelo par `arquivo#nome`; mudar o caso do autoteste (D6); guarda 9. Conferir que a `LabEvolutionTable` não vira falso positivo.
- [x] **T4 CSS (AC2, AC3).** Trocar `REGRA_DE_CAIXA` e `classesDeCaixa` pelo leitor por blocos; trocar `CLASSES_GLOBAIS_DE_CAIXA` por `CSS_GLOBAIS`; teste novo do AC3. Verdes com o código de hoje (a lista de classes de hoje, `badge-clinical`, igual).
- [x] **T5 Texto (AC4).** Cabeçalho, comentário de `PROPS_COM_ESPECIE_CRUA` (linhas 418 a 421) e comentário dos limites (com os da D8 do `@po`).
- [x] **T6 Verde.** `npm test` sem mutante (2210 + testes novos), piso OK; `lint` e `typecheck` verdes; `git diff --stat` só nos arquivos da File List.
- [x] **T7 Vermelho contra mutantes (AC6).** Todos os da tabela e as reduções do teste, um por vez em cópia; registrar quantos casos falham em cada; os limites ficam vivos; restaurar e conferir com `cmp`.
- [x] **T8 Higiene (AC7).** Nenhum não ASCII literal fora de comentário nos testes; nenhum `export` novo; `guardrails-sem-import.test.ts` verde.
- [x] **T9** (parte do `@dev`; o gate é do `@qa`) `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Falso positivo do parâmetro.** Um componente novo do `/lab` que receba `especie` por prop e a desestruture reprova de propósito; a saída é acrescentar o par `arquivo#nome` à lista, com justificativa. Hoje só a `LabEvolutionTable`.
- **R2. Falso positivo da classe de caixa.** Mais classes entram na lista (qualquer `.css` de `src`, `@utility`, aninhamento): uma classe de caixa que nenhum ancestral da espécie ou do selo usa não reprova (F3); uma que usa, reprova, que é o objetivo. Um `.css` morto em `src` com `text-transform: uppercase` numa classe como `grid` reprovaria o `/lab` sem que o CSS valha na tela (superconjunto aceito; D1).
- **R3. Leitor de CSS por caracteres.** Não entende `{` ou `;` dentro de string ou de `url(...)` (por exemplo `content: "{"`); hoje não há. O autoteste fixa os casos de bloco; se um CSS futuro trouxer isso, o teste reprova alto ou deixa passar uma classe, e o `@dev` ajusta o leitor.
- **R4. Tempo e CI.** O protótipo roda na faixa de 3 a 4 s por arquivo (medida com carga alta, ruído de 1 s). Node 22.18.0 da CI não conferido.
- **R5. Estimativa.** 0,25 d é palpite: o protótipo existe e foi adaptado ao estilo do arquivo em cópia, mas o `@dev` ainda escreve o Dev Agent Record e o `@qa` refaz uns 20 mutantes (cada rodada de `npm test` completo levou de 32 a 148 s com a carga de hoje). Se o `@po` aceitar todos os extras (D2) e quiser reduções do teste, pode passar de 0,4 d (D5).
- **R6. Escopo que cresce.** As variantes S* vão além das quatro da linha; cada uma tem custo de 3 a 12 linhas e um mutante vivo hoje. Se o `@po` preferir só as quatro, os extras viram B-113 (D2).

## Fora de escopo

- Qualquer mudança em `web/src` (módulo, telas, `LabShell`, `globals.css`), em `supabase/`, `.aiox-core/`, plano e gates.
- Regra nova para A5b (função que devolve a classe), A11 (componente de fora do `/lab` que recebe o `pet`) e A12 (`Reflect.get`): ficam como limite escrito (INFO-RF58-01), exigem reescrita intencional.
- `@apply` em cadeia **entre** arquivos CSS, CSS de pacote (`node_modules`) ou de `public/`, `<link>`, seletor só de elemento, `normal-case`, `font-variant-caps` e `::first-letter`.
- Os demais testes do módulo (`especie-paciente.test.ts`) e a `REL-FIX-054`; nenhum assert é desligado.
- Conferência em navegador (nada muda na tela; COND-RF50-02 e COND-RF54-02 seguem com o dono).

## Não conferido (registro do `@sm`)

- **`npm test` completo das variantes S* e F*:** rodaram só no arquivo do guardrail (`node --test`); das S, só S1, S5, S9, S10, S15 e S17 "hoje" foram refeitas com `npm test` completo, `lint` e `typecheck`: as seis passam (vivas): `npm test` 2210/2210, piso OK, `lint` 0 (n/a em S9 e S10, só CSS) e `typecheck` 0. As demais são dedução do mesmo mecanismo.
- **`lint` e `typecheck` das variantes** (exceto as seis acima e as quatro da linha).
- **Node 22.18.0 da CI**, CI do PR, `next build` e E2E: não rodados (story só de teste; nada de `web/src` muda).
- **Reduções do próprio teste:** só as 14 listadas (U1 a U14); outras reduções possíveis (por exemplo `CSS_GLOBAIS` sem `.scss`) não foram medidas.
- **CodeRabbit** (só no WSL do dono), diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido: fora da missão da story; não executados.
- **`.aiox/accumulated-context.md`:** não existe no repositório; a coerência com as stories vizinhas foi feita pela leitura da `REL-FIX-050`, `058` e do gate da `058`.
- **Tailwind:** só o 4.3.0 da árvore; a leitura de `@utility` funcional (`@utility tab-*`) não foi exercitada (não há no projeto).
- **Estimativa:** palpite, não medido.

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration; `supabase/` com 0 bytes.
2. **Tenancy por `clinic_id`:** nada de acesso a dado; o teste lê código-fonte e CSS.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção:** só teste, local; nenhuma credencial.
7. **Sem PII em logs, eventos ou relatórios:** os exemplos usam valores sintéticos ("suino", "Cão", `caixa-alta`); nenhum nome, e-mail, CPF, telefone ou caminho de storage.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação desta story vem de leitura, de execução em cópia ou está em "Não conferido"), Art. V.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/especie-paciente.test.ts` | `COMPONENTES_COM_ESPECIE_NO_PARAMETRO`, `nomeDaFuncao`, `nomeDaPropriedade` e a condição de parâmetro em `usosDeEspecie`; `declaracoesDeCss`, `declaracaoDeCaixa`, `classesDeCaixa` por blocos (sem ponto fixo); `CSS_GLOBAIS` (módulos inclusive) e o teste novo do AC3; autotestes; guarda de 9; cabeçalho e comentário dos limites |
| `docs/stories/REL-FIX-060.guardrail-de-especie-fecha-as-burlas-do-gate-da-rel-fix-058.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-112 (quem edita é o orquestrador; ver "Texto proposto para o plano (do `@po`)") |

**Sem mudança:** `web/tests/unit/especie-paciente.test.ts`, qualquer arquivo de `web/src`, `supabase/`, `.aiox-core/`, `coverage-floor.json`, gates.

## Divergências entre a linha B-112 e o código (`47905b7`)

- A linha chama o `npm test` de "2209 de 2209" (base do gate); em `47905b7` são **2210** (a `main` ganhou um teste depois). Nenhuma mudança de sentido.
- A linha sugere "lista de classes tirada de todo CSS importado pelos `layout.tsx` acima do `/lab`"; o desenho recomendado lê **mais** (todo CSS não módulo de `src`, mais os importados pelos dois layouts, mesmo de fora de `src`), porque o CSS global também entra por componente (S11) e por `@import` dentro de outro CSS (S10). A letra da linha fica como alternativa (D1).
- A linha sugere "desestruturação em parâmetro só livre no par componente e prop listado (como `PROPS_COM_ESPECIE_CRUA`)"; o desenho usa uma lista **própria** de pares `arquivo#nome`, porque `PROPS_COM_ESPECIE_CRUA` é par elemento JSX e atributo (`ManualExamForm.petSpecies`), que é outro conceito (D3).
- O DOC-RF58-01 cita a "linha 12" do cabeçalho; em `47905b7` o trecho está nas linhas 10 a 13 (a frase "por qualquer caminho" é a da linha 12). Nenhuma divergência de sentido.

## Decisões abertas para o `@po` (propostas do `@sm`; histórico, decididas em "Decisões do `@po`")

- **D1. Como descobrir o CSS global.** Recomendado: todo `.css` não módulo de `web/src` **mais** o importado pelos dois layouts (superconjunto; mata A10, S10, S11, S17). Alternativa (letra da linha): só o importado por `src/app/layout.tsx` e `src/app/lab/layout.tsx` (mata A10 e S17, deixa S10 e S11 vivos). Custo da recomendação: um `.css` morto em `src` pode reprovar sem valer na tela (R2).
- **D2. Escopo dos extras.** Além das quatro da linha, o desenho cobre S1, S2, S3, S5, S6, S18 (parâmetro), S9, S12, S13, S14, S15, S19 (CSS) e S10, S11, S17 (CSS global). Recomendado: todos (cada um tem mutante vivo hoje e custa 3 a 12 linhas). Alternativa: só as quatro e o resto vira **B-113**.
- **D3. Chave do componente listado.** Recomendado: par `arquivo#nome` (mata S6, o homônimo). Alternativa: só o nome (S6 fica vivo).
- **D4. Guarda de varredura.** Recomendado: de 8 para 9 (o parâmetro da `LabEvolutionTable` agora conta). Alternativa: deixar 8 (folgada para cima, como a da `REL-FIX-058`).
- **D5. Estimativa.** Recomendado: manter **0,25 d** (a da linha). Alternativa: 0,4 d se o `@po` quiser as reduções do teste (U1 a U14) refeitas pelo `@dev`.
- **D6. Mudança de intenção de um caso do autoteste.** `function T({ laudos, especie })` deixa de "passar" e passa a "reprovar" (só o par listado passa). Recomendado: aceitar; é o próprio AC1.
- **D7. Falso positivo aceito do leitor de CSS.** `.css` de `src` que nenhuma tela usa e que tem `text-transform` num seletor com classe usada em ancestral da espécie reprova (superconjunto, R2). Recomendado: aceitar.

## Texto proposto para o plano (do `@sm`; substituído pelo do `@po`, abaixo)

Só a linha B-112 muda; nenhuma linha nova. Seis colunas, sete barras, nenhuma barra dentro de célula (conferido por script). Substitui a linha atual (`docs/plano-conclusao-2026-12.md:162`):

| B-112 | Guardrail de espécie do `/lab` (`web/tests/unit/guardrails/especie-paciente.test.ts`), pendências low do gate da `REL-FIX-058` (origem: B-106), story `REL-FIX-060` (Draft, do `@sm` em 2026-12-08): as quatro burlas medidas pelo `@qa` passam hoje `npm test` 2210/2210 (`main` `47905b7`), "Piso de cobertura: OK.", `lint` 0 e `typecheck` 0, refeitas pelo `@sm` em cópia: A2 (`.map(({ especie }) => especie)` na ficha do tutor), A8 (`@utility caixa-alta` em `globals.css`), A9 (`text-transform: var(--caixa)`) e A10 (CSS global novo importado por `layout.tsx`). Desenho, só teste: (1) TEST-RF58-01: desestruturação de `especie` em parâmetro só no par `arquivo#nome` listado (`LabEvolutionTable.tsx#LabEvolutionTable`), com chave entre aspas e `['especie']` lidas; (2) TEST-RF58-02: CSS lido por blocos com pilha de seletores (`@utility nome`, `text-transform` diferente de `none` inclusive `var()`, `inherit` e `!important`, aninhamento, `@layer`, `@media`, ponto fixo do `@apply`); (3) TEST-RF58-03: classes de caixa de todo `.css` não módulo de `web/src` e do que os layouts acima do `/lab` importam, no lugar de só `globals.css`; (4) DOC-RF58-01 e INFO-RF58-01: cabeçalho sem "por qualquer caminho" e limites (função que devolve a classe, componente de fora do `/lab` que recebe o `pet` inteiro, `Reflect.get`, `@apply` entre arquivos CSS, CSS fora de `src`) escritos no comentário. Protótipo medido em cópia: `npm test` 2211/2211 sem mutante, as quatro da linha e 15 variantes mortas (1 teste vermelho cada), sem falso positivo no `/lab` de hoje (lista de classes de caixa igual: `badge-clinical`), arquivo do guardrail na faixa de 3 a 4 s. Nenhum arquivo de `web/src` muda; o código de hoje não tem nenhum dos defeitos. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-106 | 0,25 d | Testes que falham com os mutantes A2, A8, A9 e A10 do gate da `REL-FIX-058` (e com os da story) e passam com o código de hoje; sem falso positivo na `LabEvolutionTable`; `lint`, `typecheck` e `test` verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `47905b7` | OK |
| Problema reproduzido por execução (as quatro da linha vivas com `npm test` completo, `lint` e `typecheck` verdes, em cópia; mais variantes próprias, vivas e mortas hoje) | OK |
| Divergências com a linha B-112 declaradas | OK |
| Opções comparadas (D1 a D3), recomendação, falso positivo medido (F1 a F5 e o `/lab` de hoje) | OK |
| ACs testáveis, ligados à origem (TEST-RF58-01 a 03, DOC-RF58-01, INFO-RF58-01); AC6 usa A2, A8, A9 e A10 como régua | OK |
| Mutantes, com o que foi medido e o que é dedução; tarefas em ordem TDD (vermelho contra mutantes) | OK |
| Custo de tempo medido (com ruído declarado); limites declarados | OK |
| Sem migration, sem `web/src`; invariantes do projeto; sem PII; sem caractere invisível, combinante nem emoji literal (conferido por ponto de código) | OK |
| Sem invenção (Art. IV): afirmações de código lido, de execução em cópia ou marcadas "Não conferido" | OK |
| CodeRabbit (habilitado em `core-config.yaml`, mas o CLI só roda no WSL do dono) | N/A, mesma prática das stories anteriores |
| Pendências | D1 a D7 do `@po`; `npm test` completo só de seis variantes; reduções U* só no arquivo; estimativa não medida |

`[AUTO-DECISION]` Descobrir o CSS global por varredura de `web/src` mais os layouts, e não só pelos layouts → o CSS global também entra por componente e por `@import` (motivo: S10 e S11 passariam com a letra da linha).
`[AUTO-DECISION]` Par `arquivo#nome` para o componente listado, lista própria → um homônimo noutro arquivo (S6) passaria só com o nome (motivo: `PROPS_COM_ESPECIE_CRUA` é par elemento e atributo, outro conceito).
`[AUTO-DECISION]` Ponto fixo do `@apply` dentro de um arquivo CSS → `@utility` com `@apply` de outra classe de caixa é a forma natural de repetir o A8 (motivo: S15 vivo hoje e custo de cinco linhas).
`[AUTO-DECISION]` Não propor regra para A5b, A11 e A12 → são limites da D8 da `REL-FIX-058`, exigem reescrita intencional (motivo: a linha B-112 manda só escrevê-los, INFO-RF58-01).
`[AUTO-DECISION]` Manter 0,25 d → coerência com a linha e protótipo pronto (motivo: palpite; risco declarado em R5).
`[AUTO-DECISION]` Descartar S7, S8 e S16 da lista de burlas → já morrem hoje (motivo: medido).

- **Condição:** nenhuma específica; o `@devops` confere o CI do PR depois do `@qa`. Navegador: nada a conferir. Sem linha nova no plano; texto da B-112 acima.

## Validação do `@po` (2026-12-08, Pax)

**Decisão: GO, 9/10. Status: Draft → Ready.** Régua: a linha B-112 (A2, A8, A9 e A10 do gate da `REL-FIX-058`) e as recomendações das `issues` TEST-RF58-01 a 03, DOC-RF58-01 e INFO-RF58-01 do gate. As "Decisões do `@po`" abaixo prevalecem.

**Checklist de 10 pontos**

| # | Ponto | Resultado | Observação |
|---|---|---|---|
| 1 | Título claro | OK | Diz o tema, a origem (gate da `REL-FIX-058`) e as quatro burlas. |
| 2 | Descrição completa | OK | Linguagem simples e código com arquivo:linha; reconferidos em `47905b7`: `usosDeEspecie` (`:441`, condição `!ts.isParameter` em `:448`), `REGRA_DE_CAIXA` (`:576`), `classesDeCaixa` (`:581`), `CLASSES_GLOBAIS_DE_CAIXA` (`:590`), AC3 da `REL-FIX-058` (`:747`), "por qualquer caminho" (`:12`), `LabEvolutionTable.tsx:57`; `globals.css` é o único `.css` de `web/src`, sem aninhamento e sem nenhum `@apply`; o layout raiz importa só `./globals.css`, o do `/lab` nenhum CSS. |
| 3 | ACs testáveis | OK depois de ajuste | Todos por unidade, com autoteste. Ajustes: AC2 (sem ponto fixo), AC3 (módulos inclusive, sem `semModulos`), AC4 (comentário velho das linhas 418 a 421, cabeçalho, limites novos), AC6 (P2 deve morrer; limites S15, P1, P3, P4). |
| 4 | Escopo dentro e fora | OK depois de ajuste | Só o guardrail muda; `web/src` intacto. S15 sai do "deve morrer" e vira limite (D2, D8). |
| 5 | Dependências | OK | B-106 no `main` (`47905b7`); nenhuma outra. |
| 6 | Estimativa | OK | 0,25 d mantida (D5); o desenho final é menor que o protótipo. |
| 7 | Valor | OK | Baixa prioridade declarada; risco de produção zero (o código de hoje está certo). |
| 8 | Riscos | OK depois de ajuste | Custo de manutenção avaliado abaixo e critério de parada (D9). O F6 (callback legítimo com `especieLabel(especie)`) não é falso positivo novo: já reprova hoje pela contagem de `especieLabel(` por arquivo. |
| 9 | Critério de pronto | OK | Par "vivo hoje, morto com o teste novo" para cada mutante, em cópia; `lint`, `typecheck`, `test`; diff zero em `web/src`. |
| 10 | Alinhamento e veracidade | Parcial | Números do `@sm` conferem por execução (abaixo). Duas falhas de texto no protótipo, que a story apresenta como desenho medido: o comentário das linhas 418 a 421 ("Desestruturação em parâmetro (...) não conta") fica igual e passa a contradizer a regra nova; a linha nova do cabeçalho cita `[text-transform:...]` como cobertura da `REL-FIX-060`, mas S7 e S8 já morriam antes. Corrigido no AC4 (D10). |

**Executor e gate:** `@dev` executa, `@qa` faz o gate e refaz os mutantes; story só de teste, sem `@architect` nem `@data-engineer`. CodeRabbit: o CLI roda só no WSL do dono; não exigido (mesma prática das stories anteriores do plano).

**Reprodução por execução** (cópias `git archive HEAD` de `be55f81` fora da árvore, uma por laço, `web/node_modules` por ligação simbólica; Node 22.23.5; scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b112/`, não versionados; dados sintéticos; carga média de 6 a 12 em 4 núcleos)

1. **Base:** `npm test` exit 0, **2210/2210**, "Piso de cobertura: OK."; `tsc --noEmit` 0; `npm run lint` (em `web/`) 0.
2. **As quatro da linha, hoje** (um por cópia; `npm test` completo, `eslint` dos tocados, `tsc`): A2, A8, A9 e A10 com **2210/2210**, piso OK, `eslint` 0 (A9: só CSS, não se aplica) e `tsc` 0: **as quatro vivas**, como o `@sm` e o gate mediram.
3. **As quatro com o protótipo do `@sm`** (arquivo sem mudança): base **2211/2211**, piso OK, `tsc` 0; A2 cai em "AC5: no /lab, o valor cru de especie só aparece (...)", A8, A9 e A10 em "AC7: nenhum ancestral da espécie (...)": **2210 pass, 1 fail** cada, piso OK, `eslint` 0, `tsc` 0. Confere.
4. **Com a versão do `@po`** (o protótipo com D1 e D2: sem ponto fixo, módulos inclusive; 1103 linhas, 10 a menos que o protótipo, 116 a mais que hoje): base **2211/2211**, piso OK, `tsc` 0, `npm run lint` 0, `eslint` do arquivo 0; A2, A8, A9 e A10 com `npm test` completo: **2210 pass, 1 fail** cada (mesmos testes), `eslint` 0, `tsc` 0. Só o arquivo do guardrail (`node --test`, 44 testes): S1, S2, S3, S5, S6, S18, S9, S12, S13, S14, S19, S10, S11, S17 e P2 morrem (1 vermelho cada); S15, P1, P3 e P4 vivem (limites, D8); F1 a F5 passam.
5. **Sem falso positivo no `/lab` de hoje:** as três versões (hoje, protótipo, `@po`) passam 43/43 ou 44/44 sem mutante; F4 e F5 (componente novo sem `especie`; `LabEvolutionTable` com `especie: esp`) passam no protótipo e na versão do `@po`.
6. **Tempo do arquivo do guardrail** (`node --test`, 3 rodadas alternadas, carga 6,0 a 6,5): hoje 2409, 2700 e 2276 ms; protótipo 2428, 2469 e 2709 ms; versão do `@po` 2649, 2748 e 2373 ms. Diferença dentro do ruído (menos de 0,5 s); a faixa de 3 a 4 s da story foi medida com carga maior.

**Mutantes próprios do `@po`** ("hoje" = `npm test` completo, `eslint` dos tocados e `tsc` com o guardrail de hoje; os demais só o arquivo do guardrail):

| # | Alteração | Hoje | Protótipo do `@sm` | Versão do `@po` | Decisão |
|---|---|---|---|---|---|
| P1 | `<p>{especie}</p>` dentro da própria `LabEvolutionTable` (componente listado desenha o parâmetro) | 2210/2210, piso OK, lint 0, tsc 0 (**vivo**) | vivo (44/44) | vivo | limite (D8): a lista de pares confia no componente listado; a justificativa na lista é o controle |
| P2 | `src/app/caixa.module.css` com `:global(.divide-y) td { text-transform: uppercase }`, importado pelo layout raiz | 2210/2210, piso OK, lint 0, tsc 0 (**vivo**) | **vivo** (44/44: `semModulos` tira o módulo também do que o layout importa) | morto (1 vermelho) | morrer (D1) |
| P3 | `@utility caixa-* { text-transform: --value("uppercase", "lowercase"); }` em `globals.css` e `caixa-uppercase` no `<td>` do selo (o Tailwind 4.3.0 gera `.caixa-uppercase { text-transform: uppercase }`, conferido pela API `compile`) | 2210/2210, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8): `@utility` funcional exige casar prefixo e valor; nenhuma no projeto |
| P4 | `<style>{'.divide-y td { text-transform: uppercase }'}</style>` no `<body>` do layout raiz | 2210/2210, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8): CSS em JSX fora do `/lab` não é lido |
| F6 | `<p>{petsVivos.map(({ especie }) => especieLabel(especie)).join(', ')}</p>` na ficha do tutor (uso "legítimo") | **morto hoje** (3 vermelhos: contagem de `especieLabel(` por arquivo e trechos da ficha) | morto (2) | morto (2) | não é falso positivo novo: toda chamada nova de `especieLabel` já exige mexer na contagem; a forma `(p) => especieLabel(p.especie)` segue a saída |

**Custo de manutenção (avaliação pedida).** O arquivo foi de 514 linhas (antes da `REL-FIX-058`) para 987, e vai a cerca de 1100 com esta story; é a terceira rodada no mesmo guardrail (050, 058, 060), e cada gate achou burlas low novas por mutação dirigida. Proporção por parte: (a) AC1, parâmetro por par `arquivo#nome` e chave entre aspas: cerca de 20 linhas, mata a burla mais natural da lista (A2, variante do Q17) e cinco parentes: **proporcional**; (b) AC3, CSS global descoberto: cerca de 10 linhas; tirar o filtro de módulo **reduz** código e mata o P2: **proporcional**; (c) AC2, leitor por blocos: cerca de 30 linhas no lugar de uma regex de bloco mais interno que deixou passar A8, A9 e S9; aceito porque `@utility`, `var()` e aninhamento são sintaxe normal de CSS e do Tailwind 4, e o leitor é mais simples de explicar que a regex com exceções; (d) o **ponto fixo do `@apply`** (cerca de 10 linhas e dois autotestes) cobre uma indireção dupla (`@utility` mais `@apply` dela em outra classe) num `globals.css` que hoje tem **zero** `@apply`, e a cadeia entre arquivos já seria limite: vale mais como limite declarado, uniforme ("cadeia de `@apply`"), do que como regra parcial (D2); (e) `@utility` funcional (P3), `<style>` em JSX (P4) e o componente listado que desenha o próprio parâmetro (P1): limites, sem regra. Tempo: sem custo mensurável. Fragilidade a refatoração legítima: um componente novo do `/lab` que desestruture `especie` no parâmetro reprova de propósito (saída: par na lista, com justificativa); um `.css` ou módulo novo em `web/src` com `text-transform` numa classe que algum ancestral da espécie use reprova mesmo sem valer naquela tela (superconjunto aceito, D7). Conclusão: desenho proporcional com o enxugamento da D2, e **critério de parada** para as próximas rodadas (D9).

`[AUTO-DECISION]` Módulos inclusive no CSS global → mata P2 com menos código e sem falso positivo hoje (motivo: `:global(...)` em módulo importado pelo layout vale em toda tela; zero módulos em `web/src`).
`[AUTO-DECISION]` Tirar o ponto fixo do `@apply` → S15 vira limite (motivo: zero `@apply` em `globals.css`, indireção dupla, e a cadeia entre arquivos já era limite; limite uniforme é mais barato de manter).
`[AUTO-DECISION]` P1, P3 e P4 como limites, sem regra → exigem escrita intencional ou sintaxe ausente do projeto (motivo: proporção com burlas low).
`[AUTO-DECISION]` Critério de parada do guardrail (D9) → terceira rodada no mesmo arquivo com retorno decrescente (motivo: custo de manutenção).
`[AUTO-DECISION]` Sem linha B-113 → nada sai do escopo para outra story; os extras são baratos e o que sobra vira limite.

## Decisões do `@po` (prevalecem sobre D1 a D7 do `@sm`)

- **D1. CSS global: superconjunto, módulos inclusive.** `CSS_GLOBAIS` = todo `.css`, `.scss`, `.sass` e `.less` de `web/src` (sem filtrar `*.module.*`) mais o que os dois layouts acima do `/lab` importam, mesmo de fora de `src`. Mata A10, S10, S11, S17 e P2 (medido); `semModulos` e o autoteste dele saem. A letra da linha (só os layouts) fica rejeitada (S10 e S11 vivos).
- **D2. Escopo: as quatro da linha e os extras, menos o ponto fixo.** Ficam S1, S2, S3, S5, S6, S18 (AC1), S9, S12, S13, S14, S19 (AC2) e S10, S11, S17 (AC3), mais o P2. O ponto fixo do `@apply` sai; S15 vira limite (D8). Nenhuma linha B-113.
- **D3. Chave do componente listado: par `arquivo#nome`** (lista própria `COMPONENTES_COM_ESPECIE_NO_PARAMETRO`, separada de `PROPS_COM_ESPECIE_CRUA`, que é par elemento e atributo). Mata S6.
- **D4. Guarda de varredura: "ao menos 9"** (5 argumentos, 3 props e o parâmetro da `LabEvolutionTable`; medido na base).
- **D5. Estimativa: 0,25 d**, mantida. O desenho final é o protótipo menos cerca de 10 linhas; as reduções U* ficam só com o `@qa`. Palpite, não medido.
- **D6. Mudança de intenção do autoteste aceita:** `function T({ laudos, especie })` passa a reprovar; o par listado passa como `function`, `const` com seta e `memo(...)`.
- **D7. Falso positivo aceito do leitor de CSS:** CSS (ou módulo) de `web/src` que não vale na tela e tem caixa numa classe usada em ancestral da espécie reprova; a mensagem traz a classe e o arquivo.
- **D8. Limites novos, escritos no comentário do teste, sem regra** (vivos medidos): cadeia de `@apply` no mesmo arquivo ou entre arquivos (S15); `@utility` funcional `nome-*` com `--value(...)` (P3); `<style>` em JSX fora do `/lab` (P4); o componente listado desenhando o próprio parâmetro (P1, controlado pela justificativa do par na lista). Somam-se a A5b, A11, A12 e aos limites da seção "Limites declarados".
- **D9. Critério de parada do guardrail de espécie.** Depois da `REL-FIX-060`, burla nova **low** achada por mutação neste guardrail vira limite escrito (no gate como INFO e no comentário do teste quando o arquivo for tocado por outro motivo), **não** linha nova do plano, salvo se a forma já aparecer no código de `web/src` ou se o defeito chegar ao código entregue.
- **D10. Correções de texto no `@dev`:** reescrever o comentário das linhas 418 a 421 para a regra nova; tirar `[text-transform:...]` da linha nova do cabeçalho; quebrar as linhas novas de comentário em cerca de 100 colunas, como as vizinhas.
- **Condição:** nenhuma específica; o `@devops` confere o CI do PR depois do `@qa` (Node 22.18.0 da CI não conferido). Navegador: nada a conferir.

## Texto proposto para o plano (do `@po`; substitui o do `@sm`)

Só a linha B-112 muda; nenhuma linha nova. Seis colunas, sete barras, nenhuma barra dentro de célula (conferido por script). Substitui a linha atual (`docs/plano-conclusao-2026-12.md:162`):

| B-112 | Guardrail de espécie do `/lab` (`web/tests/unit/guardrails/especie-paciente.test.ts`), pendências low do gate da `REL-FIX-058` (origem: B-106), story `REL-FIX-060` (Ready, GO 9/10 do `@po` em 2026-12-08): as quatro burlas do gate passam hoje `npm test` 2210/2210 (`main` `47905b7`), "Piso de cobertura: OK.", `lint` 0 e `typecheck` 0 (refeitas pelo `@sm` e pelo `@po` em cópia): A2 (`.map(({ especie }) => especie)` na ficha do tutor), A8 (`@utility caixa-alta` em `globals.css`), A9 (`text-transform: var(--caixa)`) e A10 (CSS global novo importado por `layout.tsx`). Desenho, só teste: (1) TEST-RF58-01: desestruturação de `especie` em parâmetro só no par `arquivo#nome` listado (`LabEvolutionTable.tsx#LabEvolutionTable`), com chave entre aspas e `['especie']` lidas; (2) TEST-RF58-02: CSS lido por blocos com pilha de seletores (`@utility nome`, `text-transform` diferente de `none` inclusive `var()`, `inherit` e `!important`, aninhamento, `@layer`, `@media`), sem ponto fixo do `@apply`; (3) TEST-RF58-03: classes de caixa de todo CSS de `web/src`, módulos inclusive, e do que os layouts acima do `/lab` importam; (4) DOC-RF58-01 e INFO-RF58-01: cabeçalho sem "por qualquer caminho", comentário velho do parâmetro reescrito e limites escritos (função que devolve a classe, componente de fora do `/lab` que recebe o `pet` inteiro, `Reflect.get`, cadeia de `@apply`, `@utility` funcional, `<style>` em JSX, CSS fora de `src`). Medido pelo `@po` em cópia: versão final 2211/2211 sem mutante, `lint` e `typecheck` 0; A2, A8, A9, A10 e mais 15 variantes mortas (1 teste vermelho cada); sem falso positivo no `/lab` de hoje; arquivo do guardrail em cerca de 2,5 s, igual ao de hoje. Critério de parada: burla low nova neste guardrail vira limite escrito, não linha nova. Nenhum arquivo de `web/src` muda; o código de hoje não tem nenhum dos defeitos. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-106 | 0,25 d | Testes que falham com os mutantes A2, A8, A9 e A10 do gate da `REL-FIX-058` (e com os da story) e passam com o código de hoje; sem falso positivo na `LabEvolutionTable`; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-08. Worktree `wt-b112`, branch `local/b112`, sobre `main` `47905b7` (story validada em `859734e`). Node 22.23.5, `typescript` 5.9.3, `tailwindcss` 4.3.0 de `web/node_modules`. Máquina de 4 núcleos com carga média de 3 a 19 (outros agentes). Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/dev-b112/` (`build.py`, `run.sh`, `mut.py`, `batch1.list`, `batch1.log`, `res/`, `gate-*.log`; fora do repositório, não versionados). Mutantes em cópias de `git archive HEAD` fora da árvore, uma por laço, `web/node_modules` por ligação simbólica, apagadas ao fim; patches reaproveitados de `po-b112/mut.py` (que delega a `sm-b112/mut.py`) e, para A5b, A11 e A12, de `qa-b106/mut.py`.

**IDS.** REUSE: o desenho do `@po` (`po-b112/proto3.ts`) como ponto de partida, gerado por script (`build.py`) com as correções abaixo; os patches de mutantes do `@sm`, do `@po` e do `@qa` da `REL-FIX-058`. ADAPT: `especie-paciente.test.ts` (único arquivo de código tocado). CREATE: nenhum arquivo novo no repositório.

**Correções sobre o `proto3.ts`** (conferido contra os ACs e as decisões do `@po`):
- D1 e AC3: `semModulos` e o autoteste dele saem (`cssImportado` já filtra por extensão CSS); comentário de `CSS_GLOBAIS` diz "módulos inclusive", não "que não é módulo".
- D2 e D8: o comentário dos limites não fala mais em "ponto fixo"; escreve cadeia de `@apply` (mesmo arquivo ou entre arquivos, S15), `@utility` funcional (P3), `<style>` em JSX (P4) e o componente listado desenhando o próprio parâmetro (P1), além de A5b, A11, A12, CSS fora de `web/src` e `<link>`.
- D10 e AC4: cabeçalho sem `[text-transform:...]` e quebrado em linhas de até 100 a 104 colunas (as vizinhas vão até 109); comentário de `PROPS_COM_ESPECIE_CRUA` (antigas linhas 418 a 421) reescrito para a regra nova; o comentário do AC7 cita `CSS_GLOBAIS` no lugar de "regra de caixa de src/app/globals.css".
- AC2: autotestes acrescentados para `@apply !lowercase` em `@utility`, `text-transform: var(--c, uppercase)` em `@utility` e cadeia de `@apply` no mesmo arquivo (`.selo { @apply a; }` devolve só `a`, limite).

**Asserts reescritos (AC7):** (i) condição de parâmetro de `usosDeEspecie` (sai `!ts.isParameter`, entra o par `arquivo#nome` de `COMPONENTES_COM_ESPECIE_NO_PARAMETRO`) e o caso `function T({ laudos, especie })` do autoteste, que passa para "reprovam" (como `function LabEvolutionTable(...)` em `x.tsx`); entra `function T({ laudos, nome })` em "passam" (D6); (ii) `REGRA_DE_CAIXA` e o `classesDeCaixa` por regex trocados pelo leitor por blocos (`declaracoesDeCss`, `declaracaoDeCaixa`), sem ponto fixo. **Correção (DOC-RF60-01):** o leitor entregue em `4e7e536` não cobria tudo o que a regex antiga reprovava, porque perdeu `@apply [text-transform:...]` (TEST-RF60-01); a forma voltou em `ee7451b` (ver "Iteração 2" abaixo). Os asserts de hoje de `classesDeCaixa` (`.caixa-x`, `dl.grid dd`, `.com-apply`, `.outra` com `none`) ficam; (iii) `CLASSES_GLOBAIS_DE_CAIXA` vem de `CSS_GLOBAIS`; (iv) guarda de 8 para 9; (v) `walkCss` só movida. Teste novo: `REL-FIX-060 AC3`. Nenhum `skip`, `only`, `todo` nem `export`.

**T0 Base** (worktree limpo em `859734e`): `npm test` **2210/2210**, "Piso de cobertura: OK." (47 s).

**T1 e T7: vermelho contra mutantes** (`npm test` completo em cópia; "hoje" também com `eslint` dos `.ts`/`.tsx` tocados e `tsc --noEmit`):

| Mutante | Hoje (guardrail de `47905b7`) | Com o guardrail novo |
|---|---|---|
| A2 | 2210/2210, piso OK, lint 0, tsc 0 (**vivo**) | 2210 pass, **1 fail** (AC5 valor cru), piso OK |
| A8 | idem (**vivo**) | 1 fail (AC7 ancestral) |
| A9 | idem, lint n/a (**vivo**) | 1 fail (AC7 ancestral) |
| A10 | idem (**vivo**) | 1 fail (AC7 ancestral) |
| P2 | idem (**vivo**) | 1 fail (AC7 ancestral) |
| S1, S2, S3, S5, S6, S18 | cada um 2210/2210, piso OK, lint 0, tsc 0 (**vivos**) | 1 fail cada (AC5 valor cru) |
| S9, S12, S13, S14, S19 | cada um 2210/2210, piso OK, lint 0 (S9 n/a), tsc 0 (**vivos**) | 1 fail cada (AC7 ancestral) |
| S10, S11, S17 | cada um 2210/2210, piso OK, lint 0 (S10 n/a), tsc 0 (**vivos**) | 1 fail cada (AC7 ancestral) |

**Limites (D8), com o guardrail novo:** A5b, A11, A12, S15, P1, P3 e P4: 2211/2211, piso OK (**vivos**, escritos no comentário). **Falsos positivos:** F1, F2, F3, F4 e F5: 2211/2211, piso OK (passam). F6 (callback com `especieLabel(especie)` desestruturado): 4 fail (as 3 de hoje medidas pelo `@po`, de contagem de `especieLabel(` e trechos da ficha, mais o AC5, que agora vê a desestruturação); já reprovava hoje, não é falso positivo novo. Reduções U*: não refeitas (D5, ficam com o `@qa`).

**`/lab` de hoje, sem mutante:** guardrail 44/44; `CSS_GLOBAIS` = `src/app/globals.css`; classes de caixa = `badge-clinical` (igual a hoje); 9 usos permitidos de `especie` (5 argumentos, 3 props e o parâmetro da `LabEvolutionTable`).

**Tempo do arquivo do guardrail** (`node --test`, 3 rodadas alternadas, carga média 17 a 19 em 4 núcleos): hoje 5362, 3673 e 3037 ms; novo 4815, 3108 e 3469 ms. Diferença dentro do ruído.

**T6 e gate local** (raiz do worktree, depois do commit do teste): `npm run lint` 0 (45 s); `npm run typecheck` 0 (30 s); `npm test` **2211/2211** (base 2210 → 2211, +1 teste: `REL-FIX-060 AC3`), "Piso de cobertura: OK." (1 min 58 s com carga); `npm run check:migrations` PASS (45 ativos). `git diff origin/main -- web/src .github supabase .aiox-core web/tests/coverage-floor.json`: 0 bytes. Higiene: nenhuma linha nova com caractere invisível, combinante, astral ou emoji; nenhum não ASCII fora de comentário nas linhas novas (conferido por ponto de código).

**Desvios:** nenhum de escopo. Os autotestes extras do AC2 (acima) não estavam no `proto3.ts`, mas são casos que o próprio AC2 pede. Linhas novas de comentário com até 104 colunas ("cerca de 100", D10). `lint` e `typecheck` dos mutantes rodaram só na medição "hoje" (o arquivo de teste não muda o que eles leem).

**Não conferido:** Node 22.18.0 da CI, CI do PR, `next build` e E2E (story só de teste); CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido (fora da missão); reduções U*.

`[AUTO-DECISION]` Partir do `proto3.ts` gerado por script em vez de editar à mão → mantém os escapes `\u` intactos (motivo: a ferramenta Edit converte escapes em caracteres literais).
`[AUTO-DECISION]` Rodar `npm test` completo também nas variantes S* e nos limites → AC6 pede `npm test` completo para cada mutante (motivo: o `@sm` só tinha seis completos).

**Iteração 2 (correções do gate FAIL do `@qa`, 2026-12-08), commit `ee7451b`** (+30 e -10 no guardrail; evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b112/` `batch2.list`, `batch2.log`, `res2/`, `gate2-*.log`; patches Q* de `qa-b112/mut.py`):
- **TEST-RF60-01:** `declaracaoDeCaixa` trata como caixa o `@apply` com `[text-transform:<valor diferente de none>]` (`/\[text-transform:(?!none\])/i`), solto ou em `@utility`. Autotestes: `.divide-y td { @apply [text-transform:uppercase]; }` devolve `divide-y`; `@utility caixa-alta { @apply px-2 md:[text-transform:lowercase]; }` devolve `caixa-alta`; `@apply [text-transform:none]` não devolve nada.
- **TEST-RF60-02:** `classesDeCaixa` lê classe com escape no seletor (`.dark\:caixa-x` vira `dark:caixa-x`) e `tokensDeCaixa` também compara o token inteiro, sem `!`, com a lista. Autotestes: a classe com escape é lida, o token `dark:caixa-x` (e `!dark:caixa-x`) é achado, `dark:sem` não, e o `<td className="px-5 dark:caixa-x">` em volta de `statusLabel` reprova. Sem falso positivo hoje: `CSS_GLOBAIS` = `globals.css`, classes de caixa só `badge-clinical` (o `.dark\:text-gradient-gold` de `globals.css:179` não tem caixa), 9 usos permitidos, guardrail 44/44.
- **INFO-RF60-01 a 03:** escritos no comentário dos limites: seletor de atributo (Q8); CSS de fora de `web/src` que chega por `@import` de outro CSS ou por `template.tsx` (Q10, Q11); o arquivo listado é confiado, inclusive uma função de mesmo nome nele (Q12, família do P1). Sem regra (D9).
- **Mutantes (`npm test` completo, um por cópia):** Q14, Q14b e Q9 com o guardrail de `4e7e536` dão 2211/2211, piso OK, tsc 0, lint 0 (Q14: n/a, só CSS). Ficam **vivos**. Com o de `ee7451b`, cada um dá 2210 pass e **1 fail** (AC7 ancestral). Amostra dos "deve morrer" refeita inteira: A2, A8, A9, A10, P2, S1, S2, S3, S5, S6, S18, S9, S12, S13, S14, S19, S10, S11 e S17 dão 1 fail cada (AC5 valor cru para A2 e os S de parâmetro, AC7 ancestral para os demais). Limites da D8 (A5b, A11, A12, S15, P1, P3, P4) e os novos Q8, Q10 e Q12 dão 2211/2211, piso OK: vivos e escritos. F1 a F5 dão 2211/2211: passam.
- **Gate local** (raiz do worktree, depois do commit): `npm run lint` 0; `npm run typecheck` 0; `npm test` **2211/2211** (nenhum teste novo; os casos entraram nos autotestes existentes), "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 ativos). `git diff origin/main -- web/src .github supabase .aiox-core web/tests/coverage-floor.json`: 0 bytes. Linhas novas sem caractere invisível, combinante, astral ou emoji e sem não ASCII fora de comentário. O gate do `@qa` não foi tocado.

## File List (implementada)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/especie-paciente.test.ts` | `COMPONENTES_COM_ESPECIE_NO_PARAMETRO`, `nomeDaFuncao`, `nomeDaPropriedade` e a condição de parâmetro em `usosDeEspecie`; `declaracoesDeCss`, `declaracaoDeCaixa`, `classesDeCaixa` por blocos (sem ponto fixo); `LAYOUTS_ACIMA_DO_LAB`, `CSS_GLOBAIS` (módulos inclusive) e o teste novo `REL-FIX-060 AC3`; autotestes; guarda de 9; cabeçalho, comentário de `PROPS_COM_ESPECIE_CRUA` e comentário dos limites (987 → 1117 linhas, +154 e -24, em `4e7e536`); `@apply [text-transform:...]`, classe com escape e limites INFO-RF60-01 a 03 (+30 e -10, em `ee7451b`) |
| `docs/stories/REL-FIX-060.guardrail-de-especie-fecha-as-burlas-do-gate-da-rel-fix-058.md` | Status, tarefas, Dev Agent Record, File List (implementada), Change Log |

`docs/plano-conclusao-2026-12.md` não foi tocado (a linha B-112 é do orquestrador).

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): as quatro burlas da linha B-112 reproduzidas vivas com `npm test` 2210/2210, `lint` e `typecheck` verdes; 19 variantes próprias; protótipo medido (2211/2211, as quatro e as variantes mortas, F1 a F5 passam); desenho, ACs, tarefas TDD, riscos, decisões D1 a D7, texto da linha B-112 | `@sm` (River) |
| 2026-12-08 | 0.2 | Validação do `@po` (GO 9/10, Draft → Ready): as quatro da linha refeitas vivas hoje e mortas com o protótipo (`npm test` completo); 4 mutantes próprios (P1 a P4) e o F6; desenho enxugado (sem ponto fixo, módulos inclusive no CSS global); D1 a D7 decididas e D8 a D10 novas (limites, critério de parada, correções de texto); ACs 2, 3, 4 e 6, mutantes, tarefas e File List ajustados; texto da linha B-112 | `@po` (Pax) |
| 2026-12-08 | 0.3 | Implementada pelo `@dev` (Ready → Ready for Review): guardrail novo (commit `4e7e536`); A2, A8, A9, A10, P2 e 14 variantes vivos hoje e mortos com o teste (`npm test` completo); limites vivos; F1 a F5 passam; `npm test` 2210 → 2211, piso OK, `lint`, `typecheck` e `check:migrations` verdes; Dev Agent Record e File List | `@dev` (Dex) |
| 2026-12-08 | 0.4 | Correções do `@dev` para o gate FAIL do `@qa` (iteração 1): TEST-RF60-01 (`@apply [text-transform:...]`), TEST-RF60-02 (classe com escape), DOC-RF60-01 (Dev Agent Record corrigido) e INFO-RF60-01 a 03 como limites escritos (commit `ee7451b`); Q14, Q14b e Q9 vivos antes e mortos agora; amostra dos "deve morrer", limites e F1 a F5 refeitos com `npm test` completo; `npm test` 2211/2211, piso OK, `lint`, `typecheck` e `check:migrations` verdes; Status Ready for Review | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #125 mesclado (`d8e3bbf`); CI do PR: run `48168817199` (`pull_request`, cabeça `69f3ecc`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2211 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48170541181` (`push`, `d8e3bbf`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2211 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8392538153`, 2026-12-08 21:55 UTC) e em Preview. Plano atualizado (B-112 Concluída; sem linha nova (critério de parada D9)); anotação de fechamento no gate da REL-FIX-058. Status: Done | orquestrador (@devops) |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-08, iteração 1. **Veredito: FAIL (NEEDS_WORK).** Gate: `docs/qa/gates/REL-FIX-060-guardrail-de-especie-fecha-as-burlas-do-gate-da-rel-fix-058.yml`. Revisados `4e7e536` (teste) e `b706699` (story) contra `859734e`. Status não alterado (o `@qa` só escreve esta seção).

**Motivo do FAIL (TEST-RF60-01, bloqueia).** O leitor de CSS por blocos afrouxou uma regra antiga, contra o AC7 ii ("tudo o que reprovava reprova"): `REGRA_DE_CAIXA` casava `uppercase` em qualquer palavra do `@apply`; `declaracaoDeCaixa` usa `tokensDeCaixa`, que troca `[...]` por `[]`, e perdeu `@apply [text-transform:uppercase]` (o Tailwind 4.3.0 gera `text-transform: uppercase`, conferido pela API `compile`). Q14 (`.divide-y td { @apply [text-transform:uppercase]; }` em `globals.css`) morria com o guardrail de `859734e` e agora passa `npm test` 2211/2211, piso OK, `typecheck` 0; Q14b (o mesmo em `@utility caixa-alta`, classe no selo) passa com `lint` 0 e `tsc` 0.

**Também na volta do `@dev`:** TEST-RF60-02 (low): Q9, `.dark .dark\:caixa-alta { text-transform: uppercase }` com `dark:caixa-alta` no selo, passa tudo (e passava antes); a forma, classe com escape, já existe em `globals.css:179`, então é a exceção da D9, tratada aqui e não em B-113 (`[AUTO-DECISION]`, motivo: a story já volta e a correção cabe em duas linhas). DOC-RF60-01: o Dev Agent Record diz superconjunto. INFO-RF60-01 a 03 (limites novos pela D9, escrever no comentário): seletor de atributo (Q8), CSS de fora de `src` por `@import` em `globals.css` ou por `template.tsx` (Q10, Q11), expressão de função homônima dentro de `LabEvolutionTable.tsx` (Q12). Protótipo do `@qa` (3 linhas, fora do repositório) mata Q14, Q14b e Q9 sem falso positivo; o `@dev` escreve os autotestes.

**O que confere** (cópias `git archive` fora da árvore, uma por laço; evidências em `/tmp/claude-0/s/933048846366/scratchpad/qa-b112/`):
- Escopo: só o guardrail (+154, -24) e a story; `web/src`, `.github`, `supabase`, `.aiox-core`, `coverage-floor.json` e o plano com 0 bytes; linhas removidas justificadas uma a uma no gate (`diff_scope.linhas_removidas`); sem caractere invisível, combinante, astral nem emoji; sem `only`, `skip`, `todo` nem `export`.
- Amostra da story com `npm test` completo: A2, A8, A9, A10, P2, S1, S3, S6, S11, S12, S14 e S18 morrem (1 vermelho cada); limites da D8 (A5b, A11, A12, S15, P1, P3, P4) vivos; F1 a F5 passam; sem falso positivo em três refatorações próprias (G1 a G3, com `lint` e `tsc`).
- Reduções do teste: U1, U2, U3, U5, U6, U8, U10 e U11 caem (8 de 8); U4, U9, U12 e U13 vivem por natureza; próprias U15 a U18, U20 e U21 caem, U19 vive por natureza.
- 15 mutantes próprios: 8 morrem (Q1, Q2, Q4 e Q7 vivos antes); Q14 e Q14b (afrouxamento), Q9 (D9), Q8, Q10, Q11 (só o guardrail) e Q12 passam o guardrail.
- Gate local (raiz do worktree): `npm run lint` 0, `npm run typecheck` 0, `npm test` 2211/2211, "Piso de cobertura: OK.", `npm run check:migrations` PASS (45 ativos).
- Tempo do arquivo: 2627, 2684 e 2830 ms; alternado com o de antes, dentro do ruído. Navegador: nada a conferir.

**Não executado:** CI do PR e Node 22.18.0 (COND-RF60-01); S2, S5, S9, S10, S13, S17 e S19 (medidos pelo `@dev`); protótipo só no arquivo do guardrail; `build`, E2E, CodeRabbit, SYNAPSE e `checklist-runner`.

### Iteração 2 (re-gate, 2026-12-08): **PASS**

Revisados `ee7451b` (teste) e `6d02420` (story) sobre `40197a4`. Gate atualizado no mesmo arquivo (`iteration_2`, com a iteração 1 preservada em `iteration_1`); `closure_proposals` com o veredito final. Status não alterado.

- **Achados da iteração 1, fechados:** TEST-RF60-01 (Q14 e Q14b: 2210 pass, 1 fail, piso OK, `tsc` 0); TEST-RF60-02 (Q9: 1 fail, `lint` 0, `tsc` 0; sem falso positivo com `.dark\:text-gradient-gold` nem com escape em classe sem caixa, R6 e R10); DOC-RF60-01 (Dev Agent Record corrigido); INFO-RF60-01 a 03 escritos como limite (Q8, Q10 e Q12 seguem vivos, 2211/2211).
- **Regressão** (`npm test` completo, uma cópia por laço): A2, A8, A9, A10, P2, S1, S6, S11, S12 e S14 morrem (1 vermelho cada); limites A5b, A11, A12, S15, P1, P3 e P4 vivos; F1 a F5 passam.
- **Ataques às regras novas (11):** morrem R3 (`[text-transform:_uppercase]`), R4 (`var()`), R5 (variante encadeada com `!`), R7 (`.dark\:md\:caixa-alta`), R8 (escape com `:hover`) e R11 (`uppercase!important` no colchete); passam, como devem, R1 (`![text-transform:none]` e `[text-transform:none]!`), R2 (`NONE`), R6 e R10; vive R9 (escape hexadecimal `.\32 caixa`, forma ausente de `web/src`): limite pela D9, INFO-RF60-04.
- **Reduções:** U22, U23 e U24 caem no autoteste; U25 (só valores literais no `[text-transform:...]`) vive por falta de autoteste com `var()`: INFO-RF60-05, sem bloqueio.
- **Gate local** (raiz do worktree): `lint` 0, `typecheck` 0, `npm test` 2211/2211, "Piso de cobertura: OK.", `check:migrations` PASS (45 ativos). Tempo do arquivo: 2122, 2287 e 2146 ms. Navegador: nada a conferir.
- **Condição:** COND-RF60-01 (CI do PR verde na cabeça mesclada). **Não executado:** CI e Node 22.18.0, `build`, E2E, CodeRabbit, SYNAPSE e `checklist-runner`; parte da amostra S (medida pelo `@dev`).
