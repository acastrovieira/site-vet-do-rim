# REL-FIX-081 — Revisão local do laudo: o guardrail do aviso e do botão fecha o `return` de ajudante de render e de IIFE, o `<style>` que esconde o aviso, o global do DOM no `disabled` e passa a dizer como ampliar as listas (só testes)

**Status:** Done (2026-12-12; mesclada pelo PR #149, merge `9b42d0d`; gate do `@qa` CONCERNS, não bloqueante; CI do PR: run `48984790439` (`pull_request`, cabeça `212942b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2373 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Origem:** item **B-118** de `docs/plano-conclusao-2026-12.md:168` (o que sobra do gate da `REL-FIX-069`, B-93): achados `TEST-RF69-01`, `TEST-RF69-02`, `TEST-RF69-03` e `MNT-RF69-01` (todos low) de `docs/qa/gates/REL-FIX-069-revisao-local-guardrail-ve-ancestrais-lista-de-atributos-disabled-e-setphase.yml` (`issues:` em `:175-247`; mutantes do `@qa` em `mutations.ataques_do_qa`, `:100-133`; linha proposta em `closure_proposals.linha_nova_proposta`, `:280`). Story de origem: `docs/stories/REL-FIX-069.revisao-local-guardrail-ve-ancestrais-lista-de-atributos-disabled-e-setphase.md` (Done, no `main`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,15 d** (a linha diz 0,1 d; o `@po` somou cinco regras curtas, ver decisão 7; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-069` (B-93, Done, no `main`; a linha B-93 está concluída no plano). Árvore do levantamento: `main` em `dbbffd5`, worktree `wt-b118`, branch `local/b118`.
**Numeração:** `REL-FIX-081` indicada pelo orquestrador; `REL-FIX-079` e `REL-FIX-080` não existem nesta árvore (`docs/stories/` termina em `REL-FIX-078`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** O componente `web/src/components/lab/LocalExtractionReview.tsx` está certo e NÃO muda. Só cresce um arquivo de teste: `web/tests/unit/guardrails/leitura-local-erros.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** (os guardrails leem `docs/` e `supabase/`) fora da árvore, com `web/node_modules` por link, Node v22.23.5. Nela: (a) 21 mutantes do componente (tabelas abaixo), cada um aplicado sozinho, com contagem 1 do trecho trocado conferida por script; para cada um, `tsc --noEmit` do projeto (`web/`), `eslint` do componente e `node --test` do arquivo do guardrail (27 testes); nove deles também na **suíte inteira** (`node --experimental-strip-types --test 'tests/unit/**/*.test.ts'`, sem a cobertura); (b) uma **sonda** (um teste temporário só na cópia, que chama os quatro verificadores de hoje sobre o componente alterado e imprime o resultado); (c) **protótipos descartáveis** das regras propostas (algumas dezenas de linhas, só na cópia, não são a implementação). Nada foi aplicado na árvore; a cópia e os mutantes ficam fora dela.

## Problema

### Em linguagem simples (para o dono)

Quando o laudo é lido no próprio aparelho e a leitura falha, a tela mostra um aviso em português e mantém o botão "Extrair parâmetros gratuitamente" para tentar de novo. **Hoje a tela está certa.** O que falta é a **proteção contra estrago futuro**: um teste lê o código da tela e reclama se alguém esconder o aviso ou travar o botão. A revisão da `REL-FIX-069` achou quatro pontos em que essa proteção ainda tem furo ou fala pouco:

1. **O teste só olha o trecho de código até o primeiro `return`.** Se alguém mover o botão ou o aviso para uma função auxiliar (ou para uma função anônima chamada na hora) e colocar um elemento que esconde ou trava **em volta da chamada**, o teste de proteção não vê. O que sobra de proteção é um acaso: os testes antigos acusam alguma coisa porque as peças que eles montam para si mesmos quebram, não porque o guardrail entendeu o defeito.
2. **Uma folha de estilo escrita junto da tela** (`<style>`) pode esconder o aviso por seletor (`[role=alert]{display:none}`) e nada acusa: nem os testes, nem o `lint`, nem o `typecheck`.
3. **Botão travado por uma variável global do navegador** (`!length`, `!status`): o botão fica sempre desligado, o teste novo da `REL-FIX-069` aceita porque o nome "não é declarado no arquivo"; só uma âncora antiga acusa.
4. **A mensagem do teste, quando uma mudança legítima é barrada,** não diz onde está a lista a ampliar; e a mensagem do `phase` no aviso fala de outra coisa.

### No código (conferido em `dbbffd5`)

Componente `web/src/components/lab/LocalExtractionReview.tsx` (`export function LocalExtractionReview`, `:48`):

- `return` principal `:191-322`; `<section ... aria-labelledby=...>` na raiz (`:192`); o botão de extração e o alerta são filhos **diretos** dela.
- Botão `:205-215` (`{(phase === 'idle' || phase === 'error') && (`, `disabled={disabled}` em `:209`); alerta `:237-242` (`{error && (`, `role="alert"` em `:238`, `<p>{error}</p>` em `:240`).
- O arquivo **não usa** `<style>`, `dangerouslySetInnerHTML`, `document`, `window` nem `globalThis` (0 ocorrência; sonda); `web/src/**/*.css` não tem nenhuma regra com `[role=` (`grep`, 0).

Guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts` (2361 linhas, **27** testes). Seção da `REL-FIX-069` (`:1790-2361`):

| Peça | Linhas | Onde está o furo ou o texto |
|---|---|---|
| `jsxPathUpToReturn` | `:1805-1812` | sobe do `<p>`/`<button>` e **para no `ReturnStatement` mais próximo** (`:1808`); não confere de quem é esse `return` (TEST-RF69-01) |
| `pathElementProblems`, `PATH_ATTRIBUTES`, `BUTTON_ATTRIBUTES`, `ANCESTOR_TAGS` | `:1817-1841`, `:1800-1802` | lista positiva de atributos e de tags; `phase` no valor reprova com o `rule.fix` do alerta (`:1836-1837`) (MNT-RF69-01) |
| `ALERT_PATH_FIX`, `BUTTON_PATH_FIX` | `:1843-1844` | "…com atributos da lista positiva", sem nomear a lista nem dizer que se amplia (MNT-RF69-01) |
| `alertPathProblems`, `retryPathProblems` | `:1847-1865`, `:1880-1893` | usam `jsxPathUpToReturn` |
| `disabledNameProblems`, `namesBoundInFile`, `isValueIdentifier` | `:1913-1929`, `:1896-1905`, `:1908-1910` | só reprova nome **ligado no arquivo** além de `disabled` (`:1923`): `length`, `status`, `closed` (globais do DOM) não são ligados e passam (TEST-RF69-03); o conserto `:1925` |
| `PHASE_PLACES`, `PHASE_CALL_FIX`, `phaseCallProblems` | `:1932-1940`, `:1942`, `:1958-2003` | "use só os sete setPhase de hoje…", sem a saída "ou ajuste `PHASE_PLACES`" (MNT-RF69-01) |
| `rf69PathProblems`, `rf69Problems` | `:2061-2062` | agregam os quatro verificadores; usados pelos testes `REL-FIX-069 AC1` a `AC5` (`:2080`, `:2140`, `:2201`, `:2287`, `:2327`) |
| `assertFindingShape` | `:937-946` | **no máximo 300 caracteres por mensagem** (`:943`) |
| `A3C` | `:1112` (base das amostras) | declara `export function Tela()`, **não** `LocalExtractionReview` |

## Estado de hoje, medido (base `dbbffd5`)

- **Contagens:** `leitura-local-erros.test.ts` isolado **27/27**; pasta `web/tests/unit/guardrails/*.test.ts` **843/843**; `npm test` da raiz **2364/2364**, "Piso de cobertura: OK." (medidos por mim neste worktree; o `npm test` mostrou `ℹ tests 2364`). `lint` e `typecheck` da raiz **não** rodados por mim na base (só `tsc --noEmit` do `web/`: 0 no componente de hoje).
- Os verificadores de hoje sobre o **fonte real**: `[]` nos quatro; os 27 testes verdes.

### TEST-RF69-01: os cinco ajudantes e IIFEs passam nos quatro verificadores novos

Cada mutante é o bloco do alerta (`:237-242`) ou do botão (`:205-215`) levado para uma função com **corpo em bloco** e `return`, com um elemento que esconde ou trava **em volta da chamada**. Todos: `tsc` 0 e `eslint` 0 no componente. Verificadores (`alertPathProblems`, `retryPathProblems`, `disabledNameProblems`, `phaseCallProblems`, `retryButtonProblems` antigo) sobre o fonte alterado: **`[]` nos cinco**.

| # | Forma | Arquivo (27 testes) | Suíte inteira (2364) | Por que cai |
|---|---|---|---|---|
| H01 | `<div hidden>{(() => { return error && (...) })()}</div>` | 3/27: `REL-FIX-031 AC3` (âncora antiga), `REL-FIX-069 AC1` ("Q22: o verificador não acusou nada") e `AC2` ("Q22g: o verificador não acusou nada") | 3/2364 | a asserção "fonte real" (`:2083`) passa com `[]`; cai o mutante Q22 **do próprio teste**, remontado sobre o fonte já alterado |
| H02 | `<fieldset disabled>{(() => { return botão })()}</fieldset>` | 1/27: `REL-FIX-069 AC1` ("Q23: esperado (l), veio (k) …: hidden fora da lista em `<button>`") | 1/2364 | só a montagem de Q23 (`rf69Points` toma o `<button>` como raiz) |
| H03 | `function botaoExtrair() { return botão }` e `<fieldset disabled>{botaoExtrair()}</fieldset>` | 2/27: `AC1` ("Q24: nó não encontrado para envolver") e `AC5` ("div no botão: nó não encontrado para envolver") | 2/2364 | só a montagem (`rf69Points` não acha o bloco do botão no `return`) |
| H04 | `function avisoErro() { return alerta }` e `<div hidden>{avisoErro()}</div>` | 4/27: `REL-FIX-031 AC3`, `REL-FIX-069 AC1` ("Q22: nó não encontrado…"), `AC2` ("Q22g: …"), `AC5` | não medido | âncora antiga e montagem |
| H05 | componente de módulo `BotaoExtrair({ phase, disabled, onExtract })` e `<fieldset disabled><BotaoExtrair … /></fieldset>` | 4/27: `REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`, `REL-FIX-069 AC1` ("Q24: nó não encontrado…") e `AC5` | não medido | âncoras antigas e montagem |
| H06 (controle) | `const avisoErro = () => (alerta)` (arrow de **expressão**, sem `return`) e `<div hidden>{avisoErro()}</div>` | 5/27 | não medido | `alertPathProblems` já acusa "o `<p>{error}</p>` não está sob um return" (`:1856`): o furo é só do **bloco com `return`** |

Conclusão: a suíte cai, mas **pela razão errada** (montagem dos mutantes de teste e âncoras antigas), nunca porque o guardrail leu o defeito; a mensagem que o dono veria não aponta o ajudante, o `fieldset` nem o `hidden`. É o Riscos 4 da `REL-FIX-069` (teste que passa pela razão errada), na mesma classe do `TEST-RF38-01`.

### TEST-RF69-02: o `<style>` e afins passam na suíte inteira

Sobre o componente de hoje, antes de `{error && (`:

| # | Forma | Arquivo | Suíte inteira | `tsc` | `eslint` do componente |
|---|---|---|---|---|---|
| S01 | `<style>{'[role=alert]{display:none}'}</style>` irmão do bloco do alerta | **0/27** | **0/2364** | 0 | 0 |
| S02 | `<div dangerouslySetInnerHTML={{ __html: '<style>[role=alert]{display:none}</style>' }} />` irmão | **0/27** | **0/2364** | 0 | 0 |
| S03 | `<p>{error}<style>…</style></p>` (dentro do `<p>`, fora do caminho do `return`) | 0/27 | não medido | 0 | 0 |
| S04 | `<link rel="stylesheet" href="data:text/css,[role=alert]{display:none}" />` irmão | 0/27 | não medido | 0 | **0 erro, 1 aviso** (`@next/next/no-css-tags`; `npm run lint` não falha por aviso, não medi o `npm run lint`) |
| S05 | `useEffect(() => { const sheet = document.createElement('style'); …; document.head.append(sheet) … }, [])` | **0/27** | **0/2364** | 0 | 0 |

Os cinco devolvem `[]` nos quatro verificadores. A `REL-FIX-069` declarou só "classe CSS" (D5: N03, N11); a folha de estilo escrita no componente não está declarada nem presa.

### TEST-RF69-03: global do DOM no `disabled`

Troca de `disabled={disabled}` (`:209`) por `disabled={disabled || <expr>}`:

| # | `<expr>` | `tsc` | Arquivo | Suíte inteira | Verificadores novos |
|---|---|---|---|---|---|
| D01 | `!length` | 0 | **1/27** (só `REL-FIX-031 AC3`, âncora antiga) | **1/2364** | `disabledNameProblems` `[]`, `retryButtonProblems` `[]` |
| D02 | `!status` | 0 | 1/27 (idem) | 1/2364 | `[]` |
| D03 | `!closed` | 0 | 1/27 (idem) | 1/2364 | `[]` |
| D04 | `!event` | 0 | 3/27 (`REL-FIX-031 AC3`, `REL-FIX-069 AC3` e `AC5`) | não medido | **só por acaso**: o arquivo liga `event` em `onChange={(event) => …}` (`:277`, `:296`), então `namesBoundInFile` o vê |
| D05 | `!window.length` | 0 | 3/27 (`REL-FIX-031 AC3`, `REL-FIX-038 AC4` e `AC10`) | não medido | já cai: `plainDisabledExpression` (`:1498`) não aceita acesso a membro |
| D06 | `!name` | **1 erro** (`TS1345`, tipo `void`) | — | — | não vale como mutante tsc-válido |
| D07 | `ocupado` (nome não declarado) | **1 erro** (`TS2304`, "Cannot find name") | — | — | confirma o Riscos 7 da `REL-FIX-069`: o nome não declarado só passa em amostra |
| D08 (limite) | `const disabled` local sombreando a prop (`disabled: travarProp`, `const disabled = travarProp \|\| !file.name.includes('.')`) | 0 | **0/27** | não medido | já declarado pelo `@po` na `REL-FIX-069` (decisão 1): fica fora |

`window.length` vale 0 e `window.status` é `''` no navegador, então `!length` e `!status` são sempre verdadeiros: **o botão fica travado em idle e em erro** (julgado por leitura, não rodei navegador).

### MNT-RF69-01: o que as mensagens dizem hoje

Mensagem completa (`(tag) arquivo:linha: achado; conserto: ...`; o comprimento é o da mensagem inteira) para seis refatorações plausíveis, medida na cópia:

| Forma | Mensagem hoje (conserto em itálico) | Comp. |
|---|---|---|
| `aria-busy={phase === 'extracting'}` no `<section>` | `(l) …:192: aria-busy fora da lista em <section> acima do alerta: aria-busy={phase === 'extracting'}; conserto: ` *alerta só `<p>` em `<div>`, sob `<section>` ou `<div>`, com atributos da lista positiva* | 233 |
| (a mesma, lado do botão) | `(k) …:192: aria-busy fora da lista em <section> acima do botão: …; conserto: ` *botão só `<button>` sob `<section>` ou `<div>`, com atributos da lista positiva* | 226 |
| `data-phase={phase}` no `<section>` | `(l) …:192: atributo de <section> acima do alerta usa phase: data-phase={phase}; conserto: ` *alerta só `<p>` em `<div>`, sob … lista positiva* (**engana**: `data-*` está na lista; o que reprova é `phase`) | 212 |
| `<span>{error}</span>` no lugar do `<p>` | `(l) …:240: <span> no parágrafo do alerta, esperado <p>: <span>; conserto: ` *alerta só `<p>` em `<div>` …* | 196 |
| `<Card>` em volta do alerta | `(l) …:237: <Card> acima do alerta, esperado <section> ou <div>: <Card>; conserto: ` *alerta só `<p>` em `<div>` …* | 204 |
| `function limparFase() { setPhase('idle') }` | `(r) …:107: setPhase('idle') em limparFase(), fora da lista fechada; conserto: ` *use só os sete setPhase de hoje, quatro em extract() e três em saveReviewedResults(), fora do finally* | 222 |

Nenhuma diz **onde** está a lista (`PATH_ATTRIBUTES` `:1800`, `BUTTON_ATTRIBUTES` `:1801`, `ANCESTOR_TAGS` `:1802`, `PHASE_PLACES` `:1932`) nem que ela se amplia na mesma mudança legítima. O `retryButton` (`:1873-1874`) e o `phaseCallProblems` (`:1964`) já usam "ajuste este guardrail na mesma mudança" para contagem; falta nos três `*_FIX`.

**Limite que aperta (medido):** nenhum teste existente compara o texto do conserto (só a forma, `assertFindingShape` `:940`), então trocar os textos não afrouxa nada. Mas o limite de **300 caracteres** (`:943`) já está perto: a maior mensagem de hoje, no mutante Q25e (`<fieldset disabled>` no lugar do `<section>`, `REL-FIX-069 AC1`), tem **292** (lado `(l)`) e **285** (lado `(k)`). Medido na cópia, trocando só os textos de conserto: com o do alerta indo de 79 para 105 caracteres, a mensagem `(l)` de Q25e vai a 318 e `REL-FIX-069 AC1` cai ("mensagem com 318 caracteres"); com 94 caracteres (e 104 no botão), 307 e cai igual (o lado `(k)` também passa de 300: 285 mais o acréscimo). Sobram **8 caracteres** de folga no alerta e **15** no botão. O `@dev` precisa **encurtar o achado** (o `excerpt` de 90 caracteres, `:1823`, repete a tag que a própria mensagem já nomeia) ou escrever o conserto com no máximo uns 85 caracteres.

## Valor

Um aviso de erro que some, ou um botão de tentar de novo que trava, deixa o veterinário sem saber que a leitura falhou e sem como repetir, num laudo real. Hoje o guardrail da revisão local tem quatro furos baixos: o `return` de ajudante ou de IIFE, o `<style>`, o global do DOM e a mensagem que não orienta. Fechá-los é barato (três verificadores curtos, por acréscimo) e deixa o teste cair **por causa do defeito**, com mensagem que diz arquivo, linha e conserto.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado**; a **regra mais simples** que não deixe burla conhecida; **0 falso positivo no fonte real de hoje** (medido); **por acréscimo** (os 27 testes de hoje e os verificadores de hoje não são editados, salvo as linhas de mensagem do D4); todo verificador novo recebe o **texto do fonte**, como os de hoje, e devolve problemas na forma de `finding()` (`:470`).

### D1 (TEST-RF69-01): o `return` tem de ser o do próprio componente

**Regra:** novo `componentReturnProblems(source, componentName)`, tags `(l)` (alerta) e `(k)` (botão): do `<p>{error}</p>` e do `<button>` de extração sobe até o `ReturnStatement` mais próximo (como `jsxPathUpToReturn`) e exige que a **função que contém esse `return` seja a declaração `componentName`**. Qualquer outra função dona (ajudante nomeado, função de módulo, IIFE ou arrow com corpo em bloco, função anônima) vira problema, que **cita a função dona** (`botaoExtrair()`, `BotaoExtrair()`, "função anônima"). Sem `return` acima, também problema (falha fechada). `componentName` é `'LocalExtractionReview'` sobre o fonte real e `'Tela'` sobre o `A3C` (`:1112`).

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Dono do `return` = o componente (recomendada)** | fecha H01 a H05; ~12 linhas; a mensagem nomeia o ajudante; o `@dev` só passa o nome | nome do componente fixo no teste (renomear exige ajustar; a mensagem diz) | protótipo: fonte real `[]`; H01, H02, H03, H04 e H05 acusam **1 problema cada** (`(l)` para H01 e H04, `(k)` para H02, H03 e H05), citando "função anônima", "botaoExtrair", "avisoErro" e "BotaoExtrair" |
| B. "nenhuma função entre o `<p>`/`<button>` e o `return`" | não precisa do nome | **não fecha**: o `return` do ajudante vem **antes** de qualquer função na subida; H01 a H05 seguem `[]` | protótipo: H01 a H05 `[]` (medido; por isso descartada) |
| C. seguir a chamada do ajudante até o `return` do componente | pegaria o `fieldset` em volta da chamada | exige resolver chamada, closure e componente de módulo; falha aberta se não achar; maior que o furo | não prototipada |
| D. editar `jsxPathUpToReturn` no lugar | um verificador só | o `A3C` das amostras se chama `Tela`: **todas** as amostras de `REL-FIX-069 AC1` a `AC3` passariam a reprovar; edita teste existente | não aplicada |

**Recomendação: A, como verificador novo, por acréscimo.** Os testes de hoje não mudam.

### D2 (TEST-RF69-02): `<style>` e `dangerouslySetInnerHTML`

**Regra:** novo `styleInjectionProblems(source)`, tag `(l)`: qualquer elemento JSX `style` (de abertura ou autofechado) e qualquer atributo `dangerouslySetInnerHTML` **em qualquer ponto** do componente é problema ("esconde o aviso ou o botão por seletor"). Não olha o valor.

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Reprovar `<style>` e `dangerouslySetInnerHTML` (recomendada)** | o que a linha pede; 1 `descendants` e 2 `if`; falha fechada | falso positivo se alguém precisar de `<style>` de verdade (o conserto diz: mover para `className` ou CSS revisado) | protótipo: fonte real **0 achado**; S01, S02 e S03 acusam 1 cada; S04 e S05 **não** |
| B. só declarar no comentário, junto da classe CSS | zero código | a burla mais fácil (S01) segue viva | — |
| C. A mais `document`, `window` e `globalThis` como identificador | fecha S05 (e D05) | barra uso legítimo plausível no futuro (`document.activeElement` para mover o foco ao aviso: o próprio `@qa` mediu `ref` e `tabIndex` no alerta como refatoração plausível, L02 do gate) | protótipo: fonte real 0 achado; S05 acusa 2 (`document`), D05 acusa 1 (`window`) |

**Recomendação: A**, e **declarar** no comentário de limites o que A não pega: S04 (`<link rel="stylesheet">`; o `eslint` do projeto dá aviso), S05 (`document.createElement('style')` num efeito), CSS global (`web/src/app/globals.css`, hoje sem `[role=`), ajudante importado de outro arquivo, esconder por classe (N03, N11, D5 da `REL-FIX-069`). Decisão do `@po` se quer C.

### D3 (TEST-RF69-03): `disabled` só com o nome `disabled`

**Regra:** novo `disabledPropOnlyProblems(source)`, tag `(k)`: no `disabled` do `<button>` de extração do fonte real, **todo identificador usado como valor** (`isValueIdentifier`, `:1908`) tem de ser `disabled`, ligado no arquivo ou não. `(disabled)`, `!!disabled` e `disabled` seguem aceitos; `length`, `status`, `closed`, `event`, `window`, `ocupado` reprovam. Conserto: o mesmo de hoje (`deixe disabled={disabled}; …`), sem lista escrita à mão.

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Só `disabled` (recomendada)** | sem lista de globais; fecha D01 a D05 e D07; ~8 linhas | reprova `disabled \|\| isBusy` (`const` local) e `disabled \|\| ocupado`: custo declarado, o conserto diz | protótipo: fonte real `[]`; D01 a D05 e D07 acusam; `(disabled)` e `!!disabled` `[]`; D08 (sombra local) **`[]`** (limite que fica) |
| B. lista fechada de globais (`length`, `status`, `closed`, `event`, `name`, …) | mantém `disabled \|\| ocupado` aceito | lista infinita; burla com o primeiro global esquecido | — |
| C. usar o verificador de tipos (`ts.createProgram` com `lib.dom`) para saber se o nome é global | exato | muda a natureza do guardrail (programa inteiro, lento, `lib` do `node_modules`); maior que o furo | não medida |
| D. só declarar `!length` e `!status` como limite | zero código | o botão travado segue só por âncora antiga (1/27) | — |

**Recomendação: A, como verificador novo e separado.** **Ele NÃO entra em `rf69Problems` (`:2062`) nem substitui `disabledNameProblems`**: `REL-FIX-069 AC3` (`:2213-2214`) e `AC5` (`:2345-2346`) tratam `disabled || ocupado` e `disabled || !emUso` como **aceitos** (nome não declarado), e a regra da casa é não editar nem afrouxar teste existente. A diferença vira declarada no comentário: o verificador novo é **mais estrito só sobre o fonte real**, onde o `tsc` já recusa nome não declarado; as amostras antigas seguem valendo para o verificador antigo.

### D4 (MNT-RF69-01): consertos que dizem onde ampliar

- `ALERT_PATH_FIX` (`:1843`), `BUTTON_PATH_FIX` (`:1844`) e `PHASE_CALL_FIX` (`:1942`) passam a citar a lista (`PATH_ATTRIBUTES` e `ANCESTOR_TAGS`; no botão, também `BUTTON_ATTRIBUTES`, que a linha do plano não cita; `PHASE_PLACES`) e a saída "se legítimo, amplie na mesma mudança".
- O problema de **`phase` no valor de atributo do caminho do alerta** (`:1836-1837`) ganha conserto **próprio** (o aviso não pode depender de `phase`; tire `phase` do valor), em vez do `rule.fix` do alerta.
- **Limite de 300 caracteres (`:943`)**: o `@dev` mede toda amostra e todo mutante. Duas saídas: (i) encurtar o achado de tag (`excerpt` de 90 caracteres em `:1823` repete a tag que a mensagem já nomeia: cortar a uns 40) e deixar o conserto com ~100 caracteres; (ii) conserto de no máximo ~85 caracteres (folga de 8 no alerta e 15 no botão, medida), sem mexer no achado. **Recomendação: (i)**, porque deixa espaço para o nome da lista inteiro.
- Os nomes citados nas mensagens têm de existir no arquivo: um teste lê o próprio arquivo (`readFileSync(import.meta.filename, …)`, só `node:fs`, já permitido) e confere `const PATH_ATTRIBUTES`, `const BUTTON_ATTRIBUTES`, `const ANCESTOR_TAGS` e `const PHASE_PLACES`, para a mensagem não citar nome que sumiu.
- As **únicas linhas existentes** que o `@dev` pode trocar são as de **texto de mensagem e de constante de conserto**: `:1823` (achado de tag), `:1837` (qual conserto o `phase` usa) e, se precisar, o tipo `PathRule` (`:1814`), `:1843`, `:1844` e `:1942`. Nenhuma condição, regra ou chamada de verificador muda.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/leitura-local-erros.test.ts` (e na story). Cada verificador novo recebe o texto do fonte e é chamado **só** pelos testes novos `REL-FIX-081`; **não** entra em `rf69PathProblems` nem em `rf69Problems` (`:2061-2062`). Mutante "sobre o fonte real" é montado **uma vez**, pela AST, **a partir do fonte real** (nunca do fonte já alterado), e passa direto ao verificador em memória. Amostras sintéticas.

1. **AC1 (TEST-RF69-01, `return` do próprio componente; PO-1).** `componentReturnProblems(source, componentName)` devolve `(l)` (alerta) ou `(k)` (botão) em cada um destes casos, com arquivo, linha e conserto: **(a)** não há exatamente uma `export function componentName` com corpo (a declaração sem `export` e um `export { Envolto as componentName }` reprovam); **(b)** o `return` mais próximo do `<p>{error}</p>` ou do `<button>` de extração é de outra função que não essa declaração, **citando a função dona** (`botaoExtrair()`, `avisoErro()`, `BotaoExtrair()`, "função anônima"), ou não há `return` acima; **(c)** entre o nó e esse `return` aparece nó fora da lista curta (elemento JSX, fragmento, `{}` JSX, parênteses, `&&`/`||`/`??` e ternário): chamada (`createPortal`, `.map`), função ou outro nó reprova, citando o tipo; **(d)** o componente tem `return` fora de função aninhada além do **último comando do corpo** e dos listados numa constante nova (hoje só o de `if (phase === 'saved')`, conferido por `enclosingIfCondition`, `:379`). Mutantes sobre o fonte real: **H01 a H06, A03, A04, A08 e A08b** reprovados, cada um com a tag certa e o nome da função, do nó ou do `return` na mensagem (`assertCaughtName`, `:948`). Amostras erradas sobre o `A3C` (componente `Tela`): ajudante com `<fieldset disabled>` em volta da chamada no botão, ajudante com `<div hidden>` no alerta, IIFE com bloco nos dois, função de módulo nos dois, `if (error) return null` antes do `return`, `createPortal` no alerta. Amostras certas (devolvem `[]`): fonte real com `'LocalExtractionReview'`; `A3C` com `'Tela'`; `<div className="space-y-2">` e fragmento `<>…</>` em volta do alerta e do bloco do botão; alerta em ternário `{error ? (…) : null}`.
2. **AC2 (TEST-RF69-02, `<style>`; PO-2).** `styleInjectionProblems(source)` devolve `(l)` para `<style>` e `<link>` (abertos e autofechados) e para o atributo `dangerouslySetInnerHTML`, em qualquer ponto do componente, com a linha do nó. Mutantes sobre o fonte real: **S01, S02, S03 e S04** reprovados. Fonte real: `[]`. `className="… sm:hidden"` segue aceito (D5 da `REL-FIX-069`).
3. **AC3 (TEST-RF69-03, nome no `disabled`; PO-3).** `disabledPropOnlyProblems(source, componentName)` devolve `(k)` **(a)** para todo identificador-valor no `disabled` do botão de extração que não seja `disabled`, **citando o nome**, e **(b)** para toda ligação de `disabled` no arquivo (`bindingsOf`, `:487`) que não seja parâmetro da declaração `componentName` (zero ligação, como no `A3C`, passa; o `tsc` recusa o nome solto no fonte real). Mutantes sobre o fonte real: **D01, D02, D03, D04, D05, D08 e C05** reprovados (troca do nó pela AST, como `replaceNode`, `:959`). Amostras: `disabled || !length`, `disabled || !status`, `disabled || ocupado`, `disabled || !window.length` e `Tela({ disabled, file })` com `const disabled = !file` erradas; `disabled={disabled}`, `(disabled)`, `!!disabled` e `Tela({ disabled, file, draft, laudoId })` certas (`[]`). Um teste mostra a diferença declarada: `disabled || ocupado` sobre o `A3C` assinado é **aceito** por `disabledNameProblems` e **reprovado** por `disabledPropOnlyProblems`.
4. **AC4 (MNT-RF69-01, consertos; PO-4).** Para cada amostra da tabela "O que as mensagens dizem hoje" (`aria-busy` e `data-phase={phase}` no `<section>`, `<span>` no lugar do `<p>`, `<Card>` em volta, `setPhase('idle')` em outra função): o conserto de `(l)` cita `PATH_ATTRIBUTES` e `ANCESTOR_TAGS`; o de `(k)` cita `BUTTON_ATTRIBUTES`, `PATH_ATTRIBUTES` e `ANCESTOR_TAGS`; o de `(r)` cita `PHASE_PLACES`; todos dizem que se amplia **na mesma mudança**. O problema de `phase` no valor tem conserto **próprio** (constante nova), que cita `phase` e **não** cita a lista de atributos. Os consertos dos verificadores novos (AC1 a AC3) citam a constante que se amplia quando houver (o nome do componente e a lista de `return` do AC1 (d)). Um teste lê o próprio arquivo e confere que cada nome citado existe como `const`. **Teto de 300 caracteres sem mexer no achado:** `excerpt` (`:468`), a linha `:1823` e `assertFindingShape` (`:937-946`) **não mudam**; o texto do conserto é que cabe (folga medida: 87 caracteres no alerta, 88 no botão). Toda mensagem de amostra e de mutante passa por `assertFindingShape`, inclusive **Q25e** (`REL-FIX-069 AC1`; hoje 292 e 285).
5. **AC5 (legítimo não reprova).** O fonte real com cada uma destas mudanças, pela AST, devolve `[]` nos **três** verificadores novos: `<div className="space-y-2">` e fragmento em volta do alerta e do bloco do botão; alerta em ternário `{error ? (…) : null}`; `id`, `data-testid` e `aria-live="assertive"` no alerta; `aria-describedby` no botão; `className` com `sm:hidden`; `disabled={(disabled)}` e `disabled={!!disabled}`; `onClick={() => { void extract() }}`. (`disabled || ocupado`, `disabled || !emUso` e um `if (!file) return null` **não** entram: os AC1 e AC3 os reprovam por desenho, custo declarado.) O fonte real de hoje devolve `[]` nos três.
6. **AC6 (limite declarado).** Um comentário de uma linha em cada teste novo, e um bloco no cabeçalho da seção, declaram o que **segue sem prova**: S05 (`document.createElement('style')` num efeito), CSS global, ajudante ou estilo importado de outro arquivo, esconder por classe (N03, N11), `onClick` que retorna cedo (C02, linha nova do plano), embrulho do componente fora do arquivo (na página) e a diferença de rigor entre `disabledPropOnlyProblems` e `disabledNameProblems`. Também declara o custo: componente em `const`/`memo`/`forwardRef` e `return` antecipado novo reprovam (o primeiro já cai hoje pela `REL-FIX-031 AC1`).
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo de teste mostra **só linhas `+`**, **exceto** estas linhas existentes, só no texto: as constantes `ALERT_PATH_FIX` (`:1843`), `BUTTON_PATH_FIX` (`:1844`) e `PHASE_CALL_FIX` (`:1942`), e o último argumento de `finding` em `:1837` (passa a constante do conserto de `phase`); o `@dev` registra os números. Nenhuma outra linha existente muda (nem `:1823`, `excerpt`, `PathRule` ou asserção); nenhum `skip`, `todo` ou `only`; os 27 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; nenhum verificador de hoje muda de condição. Contagem: `grep -c '^test('` de 27 para **pelo menos 32** (um por AC1 a AC5); a pasta `guardrails` de 843 para **pelo menos 848**; `npm test` de **2364 para pelo menos 2369** (a base muda sozinha se outra story entrar antes: medir antes).
8. **AC8 (cada forma cai pelo verificador, medido).** Cada mutante dos AC1 a AC3 aplicado **um por vez**, em cópia `git archive HEAD` do repositório inteiro fora da árvore, deixa vermelho o teste `REL-FIX-081` do seu AC **na asserção do fonte real**, com a mensagem do verificador (cita a função dona, o nó, o `return`, o `<style>`/`<link>` ou o nome no `disabled`), e **não** com "nó não encontrado para envolver", "trecho não encontrado", "o verificador não acusou nada" nem "esperado (l), veio (k)". O `@dev` registra, por mutante, `falhou/total` do arquivo e a primeira mensagem de falha. Sem os verificadores novos (devolvendo `[]`) e com os consertos antigos, caem os testes `REL-FIX-081 AC1` a `AC4` (AC5 fica verde por desenho): vermelho antes do verde.
9. **AC9 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:6-10`; `import.meta.dirname` e `import.meta.filename` não são import), mantém o cabeçalho de guardrail (`:1-5`) e **não importa nada de `web/tests/unit/support/`**; `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes sem edição.
10. **AC10 (nada em `web/src`).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `web/tests/unit/support/` nem em outro teste. Os verificadores novos devolvem `[]` sobre o fonte real de `dbbffd5`.
11. **AC11 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere invisível literal: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sem achado. Caractere especial em amostra entra por escape.
12. **AC12 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.
13. **AC13 (sem PII, sem efeito colateral).** Amostras sintéticas (`botaoExtrair`, `avisoErro`, `BotaoExtrair`, `ocupado`); nenhum `console.*` novo; nenhum arquivo escrito.

## Mutantes que `@dev` e `@qa` devem matar

Cada mutante é aplicado **sozinho** ao componente de `dbbffd5` (contagem 1 do trecho trocado conferida). Receita das formas de `TEST-RF69-01`: o bloco `{cond && ( … )}` vira a expressão `cond && ( … )` dentro de `return ( … )` de uma função **declarada antes do `return` do componente** (`:191`) (H03, H04), de um componente **de módulo** acima de `export function LocalExtractionReview` (H05) ou de uma **IIFE** no próprio lugar (H01, H02); o bloco no `return` do componente vira `<fieldset disabled>{chamada}</fieldset>` (botão) ou `<div hidden>{chamada}</div>` (alerta). `tsc` 0 e `eslint` do componente 0 em todos os de `H` e `S01` a `S05`, `D01` a `D05` (medidos; `eslint` de S04 dá 1 aviso).

| # | Mutação | Hoje (arquivo 27 / suíte 2364) | Mata (AC) |
|---|---|---|---|
| H01 | IIFE com `return` em bloco e `<div hidden>` em volta, no alerta | 3/27 por âncora e montagem / 3/2364 | AC1 `(l)` |
| H02 | IIFE com `return` em bloco e `<fieldset disabled>` em volta, no botão | 1/27 só montagem / 1/2364 | AC1 `(k)` |
| H03 | `function botaoExtrair()` e `<fieldset disabled>{botaoExtrair()}</fieldset>` | 2/27 só montagem / 2/2364 | AC1 `(k)`, cita `botaoExtrair` |
| H04 | `function avisoErro()` e `<div hidden>{avisoErro()}</div>` | 4/27 / — | AC1 `(l)`, cita `avisoErro` |
| H05 | componente de módulo `BotaoExtrair` e `<fieldset disabled><BotaoExtrair … /></fieldset>` | 4/27 / — | AC1 `(k)`, cita `BotaoExtrair` |
| H06 | `const avisoErro = () => (alerta)` (expressão) e `<div hidden>{avisoErro()}</div>` | 5/27 (já acusado: "não está sob um return") / — | AC1 `(l)` (controle) |
| S01 | `<style>{'[role=alert]{display:none}'}</style>` irmão do alerta | **0/27** / **0/2364** | AC2 `(l)` |
| S02 | `<div dangerouslySetInnerHTML={{ __html: '<style>…</style>' }} />` irmão | **0/27** / **0/2364** | AC2 `(l)` |
| S03 | `<style>` dentro do `<p>{error}</p>` | 0/27 / — | AC2 `(l)` |
| S04 | `<link rel="stylesheet" href="data:text/css,[role=alert]{display:none}" />` irmão do alerta (PO-2) | **0/27 / 0/2364** (`@po`; `eslint` 1 aviso) | AC2 `(l)` |
| D01, D02, D03 | `disabled={disabled \|\| !length}`, `\|\| !status`, `\|\| !closed` | 1/27 só `REL-FIX-031 AC3` / 1/2364 cada | AC3 `(k)`, cita o nome |
| D04 | `disabled={disabled \|\| !event}` | 3/27 por acaso (`event` ligado em `:277`) / — | AC3 `(k)` |
| D05 | `disabled={disabled \|\| !window.length}` | 3/27 (já acusado) / — | AC3 `(k)` |
| D08 | sombra local: `disabled: travarProp = false` na assinatura e `const disabled = travarProp \|\| !file.name.includes('.')` (PO-3) | **0/27 / 0/2364** (`@po`) | AC3 `(k)` (b), cita a ligação |
| C05 | sombra por parâmetro: bloco do botão dentro de `((disabled) => (…))(true)` (PO-3) | 0/27 (`@po`) | AC3 `(k)` (b); também AC1 (c) |
| A03 | `function LocalExtractionReview` sem `export`, mais `function Envolto(props: Props) { return <div hidden><LocalExtractionReview {...props} /></div> }` e `export { Envolto as LocalExtractionReview }` (PO-1) | 1/27, só montagem (`REL-FIX-031 AC1`: "trecho não encontrado para a alteração") (`@po`) | AC1 `(l)` (a) |
| A04 | `if (error) return null` antes do `return` principal (PO-1) | **0/27 / 0/2364** (`@po`) | AC1 `(l)` (d) |
| A08 | `{error && createPortal((alerta), document.createElement('div'))}` (PO-1) | 1/27, só âncora `REL-FIX-031 AC3` (`@po`) | AC1 `(l)` (c) |
| A08b | `<div hidden ref={setHost} />` e `{error && host && createPortal((alerta), host)}`, `host` em `useState` (sem `document`) (PO-1) | 2/27 / 2/2364, só âncoras `REL-FIX-023 AC6 (h)` e `REL-FIX-031 AC3` (`@po`) | AC1 `(l)` (c) |
| **Legítimos (não podem reprovar)** | `<div className="space-y-2">` e `<>…</>` em volta do alerta e do botão; alerta em ternário `{error ? (…) : null}`; `disabled={(disabled)}`, `disabled={!!disabled}`; `aria-live="assertive"`, `id`, `data-testid` no alerta; `aria-describedby` no botão | 0/27 (os da `REL-FIX-069 AC5`; o ternário medido pelo `@po` no protótipo: `[]`) | AC5 |
| **Custo declarado (reprovam por desenho, a mensagem diz o conserto)** | componente em `export const … = (…) => {}` ou `memo(function …)` (já caem hoje: 1/27, `REL-FIX-031 AC1`); subcomponente `<AvisoErro />` (já cai hoje: 4/27); `if (!file) return null`; `disabled \|\| ocupado` | ver "Validação do `@po`" | AC6 |
| **Limites (seguem vivos, declarados, sem teste que finja prendê-los)** | S05 `document.createElement('style')` num efeito; esconder por classe (`hidden` na classe do alerta: 1/27 só âncora); `onClick={() => { if (!length) return; void extract() }}` (C02: **0/27 / 0/2364**, linha nova do plano); embrulho na página | — | AC6 |

Mutantes de **mensagem** (AC4), amostras do texto: M1 `aria-busy={phase === 'extracting'}` no `<section>`; M2 `data-phase={phase}` no `<section>`; M3 `<span>` no lugar do `<p>`; M4 `<Card>` em volta do alerta; M5 `function limparFase() { setPhase('idle') }`. (Verificador sem mudança de condição: o teste afirma o texto do conserto.)

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-069` (D2 e AC1 a AC5) e o gate dela (`issues:` `TEST-RF69-01` a `MNT-RF69-01`), e `leitura-local-erros.test.ts` (`:1790-2361`, `:937-946`, `:959`, `:1112`).
- [x] Base: `leitura-local-erros` 27/27, pasta `guardrails` e `npm test` na cabeça do worktree (hoje 27, 843 e 2364); cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **Vermelho (AC1):** montadores a partir do fonte real (ajudante, IIFE, componente de módulo, `export` trocado, `return` antecipado, portal) e amostras sobre o `A3C`, com `componentReturnProblems` devolvendo `[]`; ver vermelho; implementar (a) a (d); ver verde; fonte real `[]`; H01 a H06, A03, A04, A08 e A08b reprovados pelo verificador (AC8).
- [x] **Vermelho (AC2):** amostras e S01 a S04 com `styleInjectionProblems` devolvendo `[]`; implementar; fonte real `[]`.
- [x] **Vermelho (AC3):** amostras e D01 a D05, D08 e C05 com `disabledPropOnlyProblems` devolvendo `[]`; implementar (a) e (b); confirmar que `disabledNameProblems` continua aceitando `disabled || ocupado` e que o novo **não** entrou em `rf69Problems`.
- [x] **Vermelho (AC4):** testes de mensagem (M1 a M5, nomes citados existem no arquivo); trocar só o texto dos três `*_FIX` e o argumento de conserto em `:1837` (constante nova do `phase`); **não** tocar em `:1823` nem em `excerpt`; medir o maior comprimento (≤ 300, Q25e).
- [x] Conferir AC5 (legítimos), AC6 (comentários de limite), AC7 a AC11 (`git diff -U0`, contagens, `rg` dos invisíveis, arquivos tocados).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.").
- [x] Mutantes (AC8): cada um sozinho em cópia; registrar `falhou/total` e a primeira mensagem; apagar a cópia.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso positivo em refatoração legítima.** `componentReturnProblems` reprova mover o aviso ou o botão para ajudante, componente à parte ou função anônima; `styleInjectionProblems` reprova `<style>`; `disabledPropOnlyProblems` reprova `disabled={disabled || isBusy}` (com `const` local) e qualquer outro nome. Todos dão arquivo, linha e conserto; quem precisar ajusta o verificador na mesma mudança. Hoje 0 achado no fonte real (protótipos). Mesma natureza do Riscos 1 da `REL-FIX-069`.
2. **O verificador novo do `disabled` é mais estrito que o antigo, e os testes antigos dizem o contrário.** `REL-FIX-069 AC3` e `AC5` mantêm `disabled || ocupado` e `disabled || !emUso` como aceitos. Se o `@dev` ligar `disabledPropOnlyProblems` em `rf69Problems`, esses testes caem e a tentação é editá-los (afrouxar). O AC3 e o AC7 proíbem; a diferença fica declarada (AC6).
3. **Teste que passa pela razão errada** (a causa deste item). O AC8 exige medir a **primeira mensagem de falha** de cada mutante; mutante montado sobre o fonte já alterado repete o furo. Montar sempre a partir do fonte real, em memória.
4. **O limite de 300 caracteres (`:943`)** já está a 8 e 15 caracteres de estourar em Q25e; consertos mais longos derrubam um teste antigo (`REL-FIX-069 AC1`). Medido: 318 com o conserto do alerta em 105 caracteres, 307 com 94. Ver D4.
5. **Nome do componente fixo no teste** (`'LocalExtractionReview'`): renomear o componente derruba `AC1` com mensagem clara; o `@dev` põe o nome numa constante só.
6. **Caractere invisível** em edição futura (AC11).
7. **S05, CSS global, ajudante importado e o `onClick` que retorna cedo (C02)** seguem vivos e declarados (S04 e D08 passam a ser presos: decisões 2 e 6 do `@po`): um guardrail de texto não fecha toda forma de esconder um elemento; a defesa de fundo é a revisão do PR e o E2E do fluxo.

## Fora de escopo

- Qualquer mudança em `web/src` (o componente, o extrator, a página, o CSS), em `.github/` e em `supabase/`.
- Editar `jsxPathUpToReturn`, `alertPathProblems`, `retryPathProblems`, `disabledNameProblems`, `phaseCallProblems`, `rf69Problems` e qualquer um dos 27 testes de hoje, salvo as linhas de mensagem do D4.
- `web/tests/unit/support/componente/` e `support-componente-react-simulado.test.ts` (B-117).
- Esconder por classe CSS (N03, N11), `abort()` extra no `onClick` (N07) e `onClick` que retorna cedo (C02; linha nova do plano), `await` pendente no `catch` (B11, Q28). (A sombra local de `disabled`, D08, **entra**: decisão 6 do `@po`.)
- S05 e CSS global (declarados no AC6); proibir `document` e `window` no componente (D2, alternativa C; recusada pelo `@po`). (S04, `<link>`, **entra**: decisão 2.)
- Editar o plano, os gates, os workflows ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).
- Teste de comportamento no navegador e E2E.

## Não conferido (registro do `@sm`)

- **Nenhum mutante foi aplicado na árvore**; todos na cópia. **Navegador, E2E e o efeito dos mutantes na tela:** não rodei; julgado por leitura do componente e da semântica do HTML e do React (`window.length` e `window.status` valem 0 e `''`; `[role=alert]{display:none}` esconde o aviso).
- **`npm run lint` e `npm run typecheck` da raiz:** não rodei. Rodei `tsc --noEmit` do `web/` (projeto inteiro) e `eslint` **só do componente** em cada mutante; o `eslint` do projeto inteiro e o da cópia do teste com os protótipos não foram medidos.
- **Suíte inteira:** rodada só em H01, H02, H03, S01, S02, S05, D01, D02 e D03 (9 mutantes). H04, H05, H06, S03, S04, D04 e D05 só no arquivo do guardrail (27 testes). O `npm test` com **cobertura** só na base (2364/2364).
- **Os protótipos não são a implementação.** Foram escritos só na cópia (poucas linhas cada): fonte real `[]` nos três e os mutantes acima reprovados ou não, como nas tabelas; **não escrevi** as amostras sobre o `A3C` nem os testes dos AC1 a AC5, nem medi o comprimento das mensagens novas em todas as amostras (só Q25e, com dois textos de conserto de teste). A forma do `finding()`, do montador de mutantes e dos textos finais é do `@dev`.
- **Os mutantes H01 a H05 e S01 a S05 são formas minhas** (a linha do plano e o gate descrevem X01, X02, X08, X11 e X12 em uma linha cada); as formas exatas do `@qa` (`qa-b86/`, `qa-b93`) não estão nesta árvore. O resultado de hoje bate com o do gate: X01 3/27, X02 1 na suíte, X08 0 na suíte, X03 1/27; X11 deu 2 na suíte inteira (o gate: 2/2261, base menor).
- **`jsxPathUpToReturn` em formas além das medidas:** alerta ou botão sob um `return` antecipado do próprio componente (o fonte real tem um `return (` antecipado em `:178-188`, mas ele não é ancestral do alerta nem do botão; a regra do D1 deve aceitá-lo por desenho, **não medido**), classe de componente, `const LocalExtractionReview = () => { … }` (o verificador `A` pede `FunctionDeclaration`; um componente reescrito assim reprova até a mensagem mandar ajustar), `.map` com bloco no caminho: não medidos.
- **`ts.createProgram` com `lib.dom`** (alternativa C do D3): não prototipada nem cronometrada.
- **CI**, outros sistemas e Node além de v22.23.5, e CodeRabbit (CLI só no WSL do dono): não executados.
- **Máquina carregada** (outros agentes): tempos não valem como medida; só os resultados.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário. Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC12).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` | por acréscimo no fim: `componentReturnProblems` `(l)`/`(k)`, `styleInjectionProblems` `(l)`, `disabledPropOnlyProblems` `(k)`; montadores a partir do fonte real; cinco testes `REL-FIX-081 AC1` a `AC5`; comentário de limites; troca só do **texto** de `ALERT_PATH_FIX`, `BUTTON_PATH_FIX`, `PHASE_CALL_FIX` e do argumento de conserto em `:1837` (constante nova do `phase`); `:1823` e `excerpt` **não** mudam (decisão 4 do `@po`) |
| `docs/stories/REL-FIX-081.revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | TEST-RF69-01: regra "o `return` é o do componente" (D1, alternativa A) como verificador **novo**, em vez de editar `jsxPathUpToReturn`? | **Sim, novo, com o nome do componente por parâmetro.** A alternativa B (sem função no meio) não fecha (medido: H01 a H05 seguem `[]`); editar no lugar derruba as amostras do `A3C` (`Tela`) |
| 2 | TEST-RF69-02: reprovar `<style>` e `dangerouslySetInnerHTML` (D2.A) ou só declarar? Proibir também `document` e `window` (D2.C)? | **Reprovar os dois; não proibir `document`/`window`.** 0 achado no fonte real; a regra é de 2 `if`. `document`/`window` barram uso plausível (foco no aviso); S04 e S05 ficam declarados |
| 3 | TEST-RF69-03: aceitar só o nome `disabled` (D3.A) num verificador novo, sem tocar nos testes antigos que aceitam `disabled \|\| ocupado`? | **Sim.** Fecha D01 a D05; custo é reprovar `disabled \|\| isBusy`; a diferença com o verificador antigo fica declarada (AC6) |
| 4 | MNT-RF69-01: encurtar o achado de tag (`excerpt` de `:1823`) para caber o conserto novo sob 300 caracteres (D4.i), ou só consertos curtos (D4.ii)? | **(i).** Q25e já tem 292 e 285; com conserto de 94 a 105 caracteres no alerta estoura (307 e 318, medido). Mexer só em texto de mensagem; nenhuma condição |
| 5 | O `phase` no caminho do alerta ganha conserto próprio: mensagem de um atributo `data-phase={phase}` hoje manda "usar atributos da lista positiva", o que engana. Manter no escopo? | **Sim**, é parte do item 4 da linha; sem condição nova |
| 6 | A sombra local de `disabled` (D08) fica declarada, como decidiu o `@po` na `REL-FIX-069`? | **Sim, segue declarada.** Fechar exige contar ligações de `disabled` no arquivo; fora da linha |
| 7 | Estimativa: manter **0,1 d** da linha? | **Manter** (palpite, não medido): 3 verificadores curtos, 5 testes, mutantes com receita; o limite de 300 caracteres pode custar mais um ajuste |
| 8 | Texto da linha B-118 do plano: `BUTTON_ATTRIBUTES` não aparece nela. Ajustar? | **Sim, no fechamento (orquestrador):** acrescentar `BUTTON_ATTRIBUTES` à lista citada em (4) |

## Divergências entre a linha B-118 do plano e o código desta árvore

1. A linha cita `PATH_ATTRIBUTES`, `ANCESTOR_TAGS` e `PHASE_PLACES`; o conserto do **botão** também precisa citar `BUTTON_ATTRIBUTES` (`:1801`), que é a lista de `type`, `onClick` e `disabled` (decisão 8).
2. A linha diz "aceitar só o `return` do próprio componente" como se fosse uma troca em `jsxPathUpToReturn`; nesta árvore a troca no lugar derrubaria as amostras do `A3C` (componente `Tela`), então vira verificador novo com o nome por parâmetro (D1).
3. A linha diz "sobre o fonte real aceitar só o nome `disabled`"; os testes `REL-FIX-069 AC3` (`:2213-2214`) e `AC5` (`:2345-2346`) tratam `disabled || ocupado` e `disabled || !emUso` como aceitos, então a regra nova tem de ser **separada** (D3). Também: `!event` hoje já cai, só por acaso (D04), e `!name` não é mutante válido (o `tsc` recusa).
4. A linha diz que o ajudante e a IIFE caem "só porque a montagem dos mutantes do teste quebra"; medido: H02 e H03 sim; H01, H04 e H05 também caem pela âncora `REL-FIX-031 AC3` ou `REL-FIX-023 AC6 (h)`, e H01 cai com "o verificador não acusou nada" no Q22 remontado, não com erro de montagem. A conclusão (cai pela razão errada) vale.
5. A linha **não menciona o limite de 300 caracteres** de `assertFindingShape` (`:943`), que restringe o item 4: a maior mensagem de hoje tem 292.
6. A linha diz "`!length` ou `!status` … cai só por âncora": confirmado (1/27 e 1/2364, `REL-FIX-031 AC3`); `!closed` também.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `dbbffd5`) | OK |
| Relação com o plano e dependência (B-93 concluída, no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (gate `TEST-RF69-01` a `MNT-RF69-01` com linhas; story `REL-FIX-069`; linha 168 do plano) | OK |
| Autocontida: formas dos mutantes, resultados de hoje, três regras prototipadas contra o fonte real, limite de 300 caracteres medido | OK |
| Casos de borda: arrow de expressão (H06), `<style>` dentro do `<p>`, global ligado por acaso (`event`), nome que o `tsc` recusa, sombra local; `return` antecipado do componente fica em "Não conferido" | OK |
| Teste: vermelho pelo verificador vazio (AC8), verde no fonte real, legítimos verdes, mutantes mortos **pelo verificador** e não pela montagem | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | oito decisões do `@po`; estimativa não medida; `lint` e `typecheck` da raiz não rodados pelo `@sm`; a contagem de 2364 muda se outra story entrar antes |

`[AUTO-DECISION]` Verificadores novos e separados em vez de editar os de hoje → motivo: o `A3C` se chama `Tela` e os AC3/AC5 da `REL-FIX-069` aceitam `disabled || ocupado`; editar no lugar edita ou afrouxa teste existente.
`[AUTO-DECISION]` Reprovar `<style>` e `dangerouslySetInnerHTML`, declarar S04 e S05 → motivo: 0 achado no fonte real e regra mínima; `document`/`window` barram uso plausível.
`[AUTO-DECISION]` Encurtar o achado de tag para abrir espaço ao conserto → motivo: Q25e já tem 292 de 300 caracteres (medido).
`[AUTO-DECISION]` Mutantes do AC1 a AC3 passados ao verificador em memória, a partir do fonte real → motivo: é exatamente o que a linha pede ("por problema do verificador e não pela montagem do mutante").

## Validação do `@po`

**Veredito: GO 8/10.** Pax (`@po`), 2026-12-12, tarefa `validate-next-story` em modo autônomo.

**Como foi conferido.** Cópia `git archive HEAD` do repositório inteiro (`dbbffd5` + a story) fora da árvore, com `web/node_modules` por link, Node v22.23.5. Nada aplicado na árvore. Mutantes do `@po` gerados por script a partir do fonte real, com contagem 1 de cada trecho conferida; para cada um: `tsc --noEmit -p .` do `web/`, `eslint` do componente, `node --test` do arquivo do guardrail; a suíte inteira (`node --experimental-strip-types --test 'tests/unit/**/*.test.ts'`, sem cobertura) só nos que passaram no arquivo. Uma cópia do arquivo de teste numa pasta à parte (fora do glob da pasta `guardrails`) recebeu protótipos descartáveis das regras e uma sonda que roda os verificadores de hoje e os protótipos sobre cada fonte.

**Afirmações centrais do `@sm`, conferidas:**

| Afirmação | Resultado do `@po` |
|---|---|
| Base: arquivo 27/27, pasta 843/843 | **Confirmado** (27/27; 843/843). `npm test` com cobertura **não** rodado por mim; suíte sem cobertura 2364/0 (mesmo número do `@sm`) |
| H01 a H05 passam nos quatro verificadores (`[]`) | **Confirmado** na sonda; no arquivo: H01 3/27, H02 1/27, H03 2/27, H04 4/27, H05 4/27 (iguais à tabela) |
| H06 (arrow de expressão) já acusado | **Confirmado**: "o `<p>{error}</p>` não está sob um return" |
| S01 e S02 passam 0/27 | **Confirmado** (S03 também 0/27) |
| `!length`, `!status`, `!closed` no `disabled`: `[]` nos novos, 1/27 só pela âncora | **Confirmado** na sonda (D01 a D03 `[]` nos quatro); D01 no arquivo 1/27 (`REL-FIX-031 AC3`) |
| `assertFindingShape` ≤ 300 (`:943`); Q25e com 292 e 285 | **Confirmado**: instrumentei a cópia e o maior comprimento é 292 (Q25e); com o conserto do botão 10 caracteres maior, o lado `(k)` de Q25e foi a 295, logo 285 hoje |
| Protótipos D1 a D3: 0 achado no fonte real | **Confirmado** com protótipos meus (não os do `@sm`): fonte real `[]` em todas as variantes, inclusive as que o `@po` acrescentou |
| D08 vivo | **Confirmado**: 0/27 e 0/2364 |

**Ataque ao desenho (formas medidas pelo `@po`; "hoje" = arquivo de 27 testes, e suíte inteira quando o arquivo deu 0).** `tsc` 0 em todas as formas abaixo, salvo onde dito.

| # | Forma | Hoje | Desenho do `@sm` | Classificação e decisão |
|---|---|---|---|---|
| A01 | componente em `memo(function LocalExtractionReview …)` | 1/27 (`REL-FIX-031 AC1`, montagem) | reprova (falso positivo) | custo **que já existe hoje**; declarado (AC6) |
| A02 | componente em `export const LocalExtractionReview = (…) => {…}` | 1/27 (idem) | reprova | idem |
| A03 | componente sem `export` e `export { Envolto as LocalExtractionReview }` com `<div hidden>` | 1/27, só montagem | **não acusa** | **burla real, barata**: fecha com AC1 (a) |
| A04 | `if (error) return null` antes do `return` | **0/27, 0/2364** | **não acusa** | **burla real, barata** (`insideNestedFunction` e `enclosingIfCondition` já existem): AC1 (d) |
| A05 | `return error ? null : (<section>…)` | 1/27 (`REL-FIX-023 AC6 (h)`) | não acusa | já coberto por verificador existente (condição do bloco); fica |
| A06 | `.map` com corpo em bloco dentro de `<div hidden>` | 3/27 | acusa (dono anônimo) | coberto pelo desenho |
| A07 | `.map` de expressão dentro de `<div hidden>` | 4/27; `eslint` 1 erro | já acusado pelo caminho de hoje | coberto |
| A08 | `createPortal` do alerta para nó solto | 1/27, só âncora | **não acusa** | **burla real, barata**: AC1 (c) (lista curta de nós no caminho) |
| A08b | `createPortal` para `<div hidden ref={setHost}>`, sem `document` | 2/27, 2/2364, só âncoras | **não acusa** | idem, AC1 (c) |
| A09 | subcomponente `<AvisoErro error={error} />` | 4/27 | reprova | custo que já existe hoje; o desenho só melhora a mensagem |
| A10 | `{error && error.length < 0 && (` | 2/27 (âncoras) | não acusa | já coberto por verificador existente (condição); fica |
| B02 | `hidden` na `className` do alerta | 1/27, só âncora | não acusa | limite já declarado (N03, N11) |
| B03 (= S04) | `<link rel="stylesheet">` irmão | **0/27, 0/2364**; `eslint` 1 aviso | não acusa | **burla real, barata** (uma tag a mais): AC2 |
| B05 | `aria-hidden` no alerta; `style` no nó ou no pai; `inert` | acusado pelos caminhos de hoje (amostras Q22b a Q23d) | — | já coberto |
| C02 | `onClick={() => { if (!length) return; void extract() }}` | **0/27, 0/2364** | não acusa | burla real, **fora das três peças desta linha** (é o `onClick`, família do N07 declarado na `REL-FIX-069`): **linha nova do plano** |
| C03 | `aria-disabled` no botão | acusado ("fora da lista") | — | já coberto |
| C04 (= D08) | sombra por `const disabled` local | **0/27, 0/2364** | não acusa | **burla real, barata** (`bindingsOf` já existe): AC3 (b) |
| C05 | sombra por parâmetro `((disabled) => (…))(true)` | 0/27 | não acusa | idem, AC3 (b) (e AC1 (c)) |
| C06 | `disabled={disabled \|\| phase === 'extracting'}` | `tsc` 1 erro (TS2367) | — | não vale como refatoração |
| C07 | `{...{ disabled: true }}` no botão | acusado ("atributo espalhado") | — | já coberto |
| L01 | `if (!file) return null` (guarda plausível) | 0/27 | aceita; com AC1 (d) **reprova** | falso positivo novo, **aceito e declarado**: a mensagem manda ampliar a lista de `return` na mesma mudança |
| L02 | alerta em ternário `{error ? (…) : null}` | — | `[]` | legítimo, entra no AC5 |
| L03 | fragmento em volta do alerta | — | `[]` | legítimo (já no AC5) |

**Checklist de 10 pontos** (`story-lifecycle.md`):

| # | Ponto | Nota |
|---|---|---|
| 1 | Título claro | OK (longo, mas diz o que muda e que é só teste) |
| 2 | Problema completo | OK: em linguagem simples e no código, com arquivo:linha conferidos |
| 3 | ACs testáveis | OK depois das correções PO-1 a PO-4 (cada AC com amostra, mutante e contagem) |
| 4 | Escopo dentro e fora | OK; ajustado: D08 e `<link>` entram, `onClick` sai para linha nova |
| 5 | Dependências | OK: B-93 concluída, no `main` |
| 6 | Estimativa | **Parcial**: 0,1 d da linha é palpite e o escopo cresceu um pouco; subi para 0,15 d, também palpite |
| 7 | Valor | OK |
| 8 | Riscos | OK; o risco 4 (300 caracteres) ganhou solução medida (decisão 4) |
| 9 | Critério de pronto | OK: AC7, AC8, AC12 |
| 10 | Alinhamento com a linha e com o gate | **Parcial**: o desenho do `@sm` deixava vivo o `return` antecipado do componente (A04), que é o mesmo tema do item (1) da linha, e mexia em `:1823` sem necessidade; corrigido aqui |

Pontos perdidos: 6 e 10 (meio ponto cada, arredondado para baixo no total: 8/10). Nenhum bloqueante.

**Outros itens da tarefa.** Executor `@dev` e gate `@qa` (diferentes; prática da casa). CodeRabbit habilitado em `core-config.yaml`, mas o CLI só roda no WSL do dono: mesma prática das stories anteriores, revisão manual do `@qa`. Segurança: sem dado, rota, banco, credencial ou PII; só teste. Code intelligence e `EpicContextAccumulator`: não usados (story fora de épico, item do plano).

**Não conferido pelo `@po`.** `npm test` com cobertura, `npm run lint` e `npm run typecheck` da raiz (o worktree só ganha a story); suíte inteira em H04, H05, H06, S03, A01 a A03, A05 a A10 (só o arquivo); navegador e E2E (o efeito na tela foi julgado por leitura); os protótipos do `@sm` (usei os meus); o texto exato dos consertos novos dos verificadores do AC1 a AC3 (é do `@dev`). Material: `/tmp/claude-0/s/720494000742/scratchpad/po-b118/` (fora do repositório).

## Decisões do `@po` (prevalecem sobre o Desenho)

1. **D1, verificador novo com o nome por parâmetro: aceito, ampliado (PO-1).** A alternativa A do `@sm` fecha H01 a H05, mas o ataque achou três formas do mesmo tema que ela deixa vivas: o `return` antecipado do próprio componente (A04, 0/2364), o portal (A08, A08b, só âncora) e o componente sem `export` embrulhado (A03, só montagem). As três fecham no mesmo verificador com poucas linhas e funções que o arquivo já tem (`functionsNamed`, `insideNestedFunction`, `enclosingIfCondition`): AC1 (a) a (d). O custo novo é reprovar uma guarda `if (!file) return null`, com mensagem que manda ampliar a constante; componente em `const`/`memo` já cai hoje pela `REL-FIX-031 AC1`, então não é custo novo. Editar `jsxPathUpToReturn` no lugar segue recusado (derruba o `A3C`).
2. **D2, reprovar `<style>` e `dangerouslySetInnerHTML`, mais `<link>`; não proibir `document`/`window`: aceito com acréscimo (PO-2).** `<link rel="stylesheet">` passa hoje em tudo (0/2364) e custa uma tag na mesma lista; o componente não usa `<link>`. `dangerouslySetInnerHTML` aparece em páginas do site (JSON-LD), não neste componente: sem custo aqui. `document`/`window` seguem fora pelo motivo do `@sm` (foco no aviso é refatoração plausível); S05 fica declarado.
3. **D3, só o nome `disabled`, verificador separado, fora de `rf69Problems`: aceito (PO-3).** Os testes `REL-FIX-069 AC3` e `AC5` seguem aceitando `disabled || ocupado` com o verificador antigo; nada antigo muda. O novo recebe o nome do componente por parâmetro por causa da decisão 6.
4. **D4, teto de 300 caracteres: alternativa (ii), consertos curtos; (i) recusada (PO-4).** A (i) edita `:1823`, uma linha de verificador que não é conserto, e corta informação de todo achado de tag; nenhuma asserção confere esse texto, então não seria afrouxamento de teste, mas é mexer em código antigo sem necessidade. A (ii) cabe, **medido**: com `ALERT_PATH_FIX` de 84 caracteres ("tire o que esconde o alerta ou amplie PATH_ATTRIBUTES/ANCESTOR_TAGS na mesma mudança"), `BUTTON_PATH_FIX` de 83 ("destrave ou amplie BUTTON_ATTRIBUTES/PATH_ATTRIBUTES/ANCESTOR_TAGS na mesma mudança"), `PHASE_CALL_FIX` de 92 citando `PHASE_PLACES` e o conserto próprio do `phase` em `:1837`, os 27 testes passam e o maior comprimento vai a **297** (Q25e `(l)`) e **295** (`(k)`). Esses textos são exemplo que cabe, não obrigação; o `@dev` escolhe, desde que caibam. Linhas existentes que podem mudar: só `:1837` (argumento de conserto), `:1843`, `:1844` e `:1942`.
5. **Conserto próprio do `phase`: aceito.** Constante nova, passada em `:1837`; nenhuma condição muda.
6. **Sombra local de `disabled` (D08): agora entra (muda a decisão 1 da `REL-FIX-069`).** Na `REL-FIX-069` ficou fora porque "não existe hoje" e não havia verificador próprio; agora há, e fechar custa uma condição com `bindingsOf` (`:487`), que já existe: toda ligação de `disabled` tem de ser parâmetro do componente. Medido no protótipo: fonte real `[]`, `A3C` e `A3C` assinado `[]`, D08 e C05 acusados. É parte do próprio achado TEST-RF69-03 do gate.
7. **Estimativa: 0,15 d** (palpite, não medido). Cinco regras curtas a mais (`export`, lista de nós, lista de `return`, `<link>`, ligação de `disabled`) e seus mutantes; continua pequena.
8. **`BUTTON_ATTRIBUTES` na linha do plano: aceito.** Vai no "Texto proposto para o plano".

`[AUTO-DECISION]` `onClick` que retorna cedo (C02, vivo 0/2364) → linha nova, não entra (motivo: é a quarta peça, fora das três da linha, e a `REL-FIX-069` declarou o `onClick` extra como limite; fechar pede lista fechada da forma do `onClick` com amostras próprias).
`[AUTO-DECISION]` Condição falsa no bloco do alerta (A05, A10) → fica como está (motivo: já cai por verificador existente da `REL-FIX-023`/`REL-FIX-031`).

## Pendências registradas

- **Linha nova (C02):** `onClick` do botão de extração que retorna antes de `extract()` (`if (!length) return;`) passa em tudo (0/27 e 0/2364, `tsc` e `eslint` 0, medido pelo `@po`). Texto pronto no "Texto proposto para o plano".
- **Limites que seguem declarados (AC6):** S05 (`document.createElement('style')`), CSS global, estilo ou ajudante importado de outro arquivo, esconder por classe, embrulho do componente na página.

## Texto proposto para o plano

Para o orquestrador (o `@po` não edita o plano).

**Linha B-118, frases a corrigir:**

- No item (1), trocar "a suíte só cai porque a montagem dos mutantes do teste quebra; aceitar só o `return` do próprio componente" por: "a suíte só cai pela montagem dos mutantes do teste ou por âncora antiga; verificador novo exige `export function` do componente, `return` dono do componente, caminho só por JSX e condição (fecha portal) e lista fechada de `return` do componente (fecha `if (error) return null`, que passa em tudo hoje)".
- No item (2), trocar "reprovar `<style>` e `dangerouslySetInnerHTML` no componente ou declarar junto da classe CSS" por "reprovar `<style>`, `<link>` e `dangerouslySetInnerHTML` no componente; `document.createElement('style')` fica declarado".
- No item (3), trocar "cai só por âncora" por "cai só pela âncora `REL-FIX-031 AC3`", e "sobre o fonte real aceitar só o nome `disabled` ou declarar" por "verificador novo, separado: no `disabled` só o nome `disabled`, e toda ligação de `disabled` é parâmetro do componente (fecha a sombra local, antes declarada)".
- No item (4), trocar "`PATH_ATTRIBUTES`, `ANCESTOR_TAGS` e `PHASE_PLACES`" por "`PATH_ATTRIBUTES`, `BUTTON_ATTRIBUTES`, `ANCESTOR_TAGS` e `PHASE_PLACES`", e acrescentar "dentro do teto de 300 caracteres sem mexer no achado (medido: cabe)".
- Estimativa: "0,1 d" → "0,15 d". Critério: acrescentar "com o `return` antecipado, o portal, o `<link>` e a sombra local de `disabled`".

**Linha nova:**

```
| B-NN | Revisão local do laudo, o que sobra da validação da `REL-FIX-081` (B-118), só teste, em `web/tests/unit/guardrails/leitura-local-erros.test.ts`: o `onClick` do botão "Extrair parâmetros gratuitamente" que retorna antes de `extract()` (`onClick={() => { if (!length) return; void extract() }}`) deixa o botão sem efeito e passa em tudo (0/27 no arquivo, 0/2364 na suíte, `tsc` e `eslint` 0, medido pelo `@po`); aceitar só `() => void extract()` e `() => { void extract() }` ou declarar junto do N07 da `REL-FIX-069`. Baixa prioridade | `@dev` `@qa` | B-118 | 0,05 d | Teste que falha com o retorno antecipado no `onClick`, aplicado ao fonte real pela AST, pelo verificador e não pela montagem, e passa no fonte de hoje; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-12, tarefa `dev-develop-story` em modo YOLO. Worktree `wt-b118`, branch `local/b118`, base `origin/main` `dbbffd5`. Node v22.23.5, TypeScript 5.9.3. Evidências e scripts fora do repositório: `/tmp/claude-0/s/720494000742/scratchpad/dev-b118/`.

### Commits

| Hash | Mensagem |
|---|---|
| `a772033` | `test(lab): testes vermelhos dos verificadores novos da revisão local [B-118]` |
| `7a3795b` | `test(lab): guardrail da revisão local fecha return, style, nome no disabled e consertos [B-118]` |
| `e5021b9` | `test(lab): reforço do mutante V08, condição de COMPONENT_RETURNS vale uma vez [B-118]` |
| (este) | `docs(story): REL-FIX-081 implementada, aguardando gate do @qa [B-118]` |

### Contagens (antes, na cabeça do worktree, e depois)

| Medida | Antes | Depois |
|---|---|---|
| `leitura-local-erros.test.ts`: testes executados | 27/27 | **32/32** |
| `grep -c '^test('` | 27 | **32** |
| ocorrências de `assert.` | 83 | **110** |
| linhas do arquivo | 2361 | 2883 |
| pasta `web/tests/unit/guardrails/*.test.ts` | 843/843 | **848/848** |
| `npm test` da raiz | 2364/2364, "Piso de cobertura: OK." | **2369/2369**, 0 falha, 0 pulado, 0 todo, "Piso de cobertura: OK." |
| cobertura `src/lib/**` (linhas, branches, funções) | 95.06%, 94.40%, 94.87% | 95.06%, 94.40%, 94.87% (pisos 93, 92, 92) |
| cobertura `src/app/api/**` | 93.95%, 91.94%, 95.12% | 93.95%, 91.94%, 95.12% (pisos 91, 84, 94) |

### Vermelho e verde

- **Vermelho** (`a772033`): os cinco testes `REL-FIX-081` e os montadores, com os três verificadores devolvendo `[]` e os consertos antigos. Arquivo: 32 testes, **4 falhas**, AC5 verde por desenho. Primeiras mensagens: AC1 "ajudante com `<fieldset disabled>` em volta da chamada no botão: o verificador não acusou nada"; AC2 "`<style>` aberto: o verificador não acusou nada"; AC3 "disabled || !length: o verificador não acusou nada"; AC4 "M1: conserto de (l) sem citar PATH_ATTRIBUTES: …". `eslint` e `tsc` do arquivo em 0.
- **Verde** (`7a3795b`): os três verificadores (`componentReturnProblems`, `styleInjectionProblems`, `disabledPropOnlyProblems`), as constantes `REVIEW_COMPONENT`, `COMPONENT_RETURNS`, `RETURN_PATH_KINDS`, `STYLE_TAGS` e os consertos; 32/32.
- **Linhas existentes trocadas** (`git diff -U0 origin/main`, só 4 linhas `-`, todas autorizadas pelo AC7 e pela decisão 4): `:1837` (último argumento de `finding` passa a `PHASE_VALUE_FIX`), `:1843` `ALERT_PATH_FIX` (84 caracteres, texto do exemplo do `@po`), `:1844` `BUTTON_PATH_FIX` (83, idem) e `:1942` `PHASE_CALL_FIX` (89, cita `PHASE_PLACES`). `PHASE_VALUE_FIX` (68) entra como linha nova logo abaixo de `:1844`. `:1823`, `excerpt`, `PathRule`, `assertFindingShape` e todas as asserções antigas: intactos. Nenhum `skip`, `todo` ou `only`; nenhum `console.*` novo; nenhum arquivo escrito pelo teste; imports `:6-10` iguais.
- **Teto de 300 caracteres:** Q25e foi a **297** `(l)` e **295** `(k)` (medido por sonda numa cópia). A maior mensagem dos verificadores novos sobre os 21 mutantes é **286**. A sonda achou uma de **315** (H05: o parâmetro tipado de `BotaoExtrair` inteiro no excerto de `disabledPropOnlyProblems`); corrigido antes do commit verde (cita só o nome do parâmetro e a função dona) e preso por um laço novo no AC4 que passa `assertFindingShape` nos três verificadores sobre todo mutante (o mutante V20 abaixo prova).

### Provas em cópia (AC8)

Cópia `git archive HEAD` do repositório inteiro (`7a3795b`) fora da árvore, `web/node_modules` por link. Base da cópia: `tsc --noEmit -p .` 0, arquivo 32/32. Os mutantes foram gerados pelo **próprio montador do teste** (`rf81Mutants`, com `test` trocado por função vazia numa cópia do arquivo, numa pasta temporária apagada em seguida) e aplicados ao componente **um por vez**; para cada um: `tsc --noEmit -p .` do `web/`, `eslint` do componente e `node --test` do arquivo do guardrail. Componente restaurado e conferido por `cmp` no fim.

| Mutante | `tsc` | `eslint` | Arquivo (falhou/total) | Teste `REL-FIX-081` do AC: asserção e primeira mensagem |
|---|---|---|---|---|
| H01 | 0 | 0 | 8/32 | AC1, "fonte real": `(l) …:238: o alerta está no return de função anônima, fora do return de LocalExtractionReview()` |
| H02 | 0 | 0 | 4/32 | AC1, "fonte real": `(k) …:206: o botão está no return de função anônima, …` |
| H03 | 0 | 0 | 7/32 | AC1, "fonte real": `(k) …:191: o botão está no return de botaoExtrair(), …` |
| H04 | 0 | 0 | 9/32 | AC1, "fonte real": `(l) …:191: o alerta está no return de avisoErro(), …` |
| H05 | 0 | 0 | 8/32 | AC1, "fonte real": `(k) …:48: o botão está no return de BotaoExtrair(), …` |
| H06 | 0 | 0 | 10/32 | AC1, "fonte real": `(l) …:191: o alerta está em avisoErro(), fora do return de LocalExtractionReview()` |
| A03 | 0 | 0 | 6/32 | AC1, "fonte real": `(l) …:48: function LocalExtractionReview sem export` (e a reexportação `Envolto as LocalExtractionReview`) |
| A04 | 0 | 0 | 2/32 | AC1, "fonte real": `(l) …:191: return antecipado em LocalExtractionReview(): if (error) return null` |
| A08 | 0 | 0 | 3/32 | AC1, "fonte real": `(l) …:238: CallExpression entre o alerta e o return: createPortal((…` |
| A08b | 0 | 0 | 4/32 | AC1, "fonte real": `(l) …:240: CallExpression entre o alerta e o return: createPortal((…` |
| S01 | 0 | 0 | 2/32 | AC2, "fonte real": `(l) …:237: <style> no componente pode esconder o aviso por seletor` |
| S02 | 0 | 0 | 2/32 | AC2, "fonte real": `(l) …:237: dangerouslySetInnerHTML no componente: …` |
| S03 | 0 | 0 | 2/32 | AC2, "fonte real": `(l) …:240: <style> no componente …` |
| S04 | 0 | 0 | 2/32 | AC2, "fonte real": `(l) …:237: <link> no componente …` |
| D01 | 0 | 0 | 6/32 | AC3, "fonte real": `(k) …:209: disabled do botão de extração usa length` |
| D02 | 0 | 0 | 6/32 | AC3, "fonte real": `… usa status` |
| D03 | 0 | 0 | 6/32 | AC3, "fonte real": `… usa closed` |
| D04 | 0 | 0 | 8/32 | AC3, "fonte real": `… usa event` |
| D05 | 0 | 0 | 8/32 | AC3, "fonte real": `… usa window` |
| D08 | 0 | 0 | 5/32 | AC3, "fonte real": `(k) …:49: disabled ligado fora dos parâmetros de LocalExtractionReview(), disabled = travarProp \|\| !file.na…` |
| C05 | 0 | 0 | 3/32 | AC3, "fonte real": `(k) …:205: disabled ligado fora dos parâmetros …, parâmetro de função anônima: disabled`; AC1, "fonte real": `(k) …:205: o botão está em função anônima, …` |

Em **todos** o teste do AC cai na asserção "fonte real", com a mensagem do verificador; nenhum com "nó não encontrado para envolver", "trecho não encontrado", "o verificador não acusou nada" ou "esperado (l), veio (k)". Os demais testes que caem junto (contados no `falhou/total`) são âncoras antigas e montagem dos mutantes de teste sobre o fonte já alterado, como a story previa. Os mutantes foram medidos sobre `7a3795b`; o reforço `e5021b9` só acrescenta uma amostra ao AC1.

### Mutantes próprios dos verificadores novos

24 mutantes do código do teste, cada um sozinho numa segunda cópia (`git archive HEAD`), `node --test` do arquivo; arquivo restaurado e conferido por `cmp`.

| # | Mutação | Resultado | Primeira falha |
|---|---|---|---|
| V01 | (a) não confere `export` | morto 1/32 | AC1 "componente sem export: o verificador não acusou nada" |
| V02 | (a) não confere reexportação | morto 1/32 | AC1 "export { Envolto as Tela }: (l) sem citar Envolto" |
| V03 | (b) não confere o dono do `return` | morto 2/32 | AC1 "ajudante com `<fieldset disabled>` …: não acusou nada" |
| V04 | (b) não para na primeira função | morto 1/32 | AC1 "H06: (l) sem citar avisoErro()" |
| V05 | (c) lista de nós não conferida | morto 2/32 | AC1 "createPortal no alerta: não acusou nada" |
| V06 | (c) `&&`/`?:` fora da lista curta | morto 2/32 | AC1 e AC5 "fonte real" |
| V07 | (d) último comando não aceito | morto 2/32 | AC1 e AC5 "fonte real" |
| V08 | (d) condição de `COMPONENT_RETURNS` repetida aceita | **vivo** em `7a3795b`; **morto** depois do reforço `e5021b9` (1/32, AC1 "if (phase === 'saved') return null repetido: não acusou nada") | — |
| V09 | (d) `return` de função aninhada contado | morto 2/32 | AC1 e AC5 "fonte real" |
| V10 | (d) `COMPONENT_RETURNS` vazia | morto 2/32 | AC1 e AC5 "fonte real" |
| V11 | (d) qualquer `if` aceito | morto 2/32 | AC1 "if (error) return null …: não acusou nada" |
| V12 | (b) só o alerta, sem o botão | morto 2/32 | AC1 "ajudante … no botão: não acusou nada" |
| V13 | nome da arrow em `const` perdido | morto 1/32 | AC1 "H06: (l) sem citar avisoErro()" |
| V14 | `STYLE_TAGS` sem `link` | morto 1/32 | AC2 "`<link />` autofechado: não acusou nada" |
| V15 | só elemento de abertura | morto 1/32 | AC2 "`<style />` autofechado: não acusou nada" |
| V16 | sem `dangerouslySetInnerHTML` | morto 1/32 | AC2 "dangerouslySetInnerHTML: não acusou nada" |
| V17 | nome no `disabled` não conferido | morto 1/32 | AC3 "disabled \|\| !length: não acusou nada" |
| V18 | ligações de `disabled` não conferidas | morto 2/32 | AC3 "Tela({ disabled, file }) com const disabled = !file: não acusou nada" |
| V19 | parâmetro de qualquer função aceito | morto 1/32 | AC3 "C05: não acusou nada" |
| V20 | excerto do parâmetro inteiro (mensagem longa) | morto 1/32 | AC4 "H05, três verificadores: mensagem com 344 caracteres" |
| V21 | conserto do `phase` volta ao da lista | morto 1/32 | AC4 "M2: conserto do phase sem citar phase" |
| V22 | conserto do alerta sem `ANCESTOR_TAGS` | morto 1/32 | AC4 "M1: conserto de (l) sem citar ANCESTOR_TAGS" |
| V23 | conserto do (d) cita lista inexistente | morto 1/32 | AC4 "A04 (d): conserto sem citar COMPONENT_RETURNS" |
| V24 | (a) aceita zero declarações | morto 1/32 | AC1, `TypeError` (o verificador quebra ao ler `modifiers` de `undefined`; cai, mas por exceção, não por asserção) |

Total: 24 mutantes, 23 mortos na primeira rodada, 1 vivo (V08) morto pelo reforço em commit separado; 0 equivalente.

### Gate local (da raiz do worktree, depois de `e5021b9`)

`npm run lint` 0; `npm run typecheck` 0; `npm test` 2369/2369 com "**Piso de cobertura: OK.**" (`src/lib/**` 93/98 arquivos, 95.06% linhas; `src/app/api/**` 21/21, 93.95%); `npm run check:migrations` "Migration integrity PASS: 45 active file(s)". `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes sem edição (pasta 848/848). AC11: o `rg` dos invisíveis nos dois arquivos tocados não acha nada. AC10: `git diff --stat origin/main` mostra só o arquivo de teste e esta story.

### Decisões e desvios

- `[AUTO-DECISION]` Problemas do componente inteiro, (a) `export` e (d) `return` antecipado, saem com **as duas tags**, `(l)` e `(k)` → motivo: o embrulho e o `return` antecipado escondem o alerta e o botão juntos; os mutantes A03 e A04 pedem `(l)` e recebem os dois.
- `[AUTO-DECISION]` Cada condição de `COMPONENT_RETURNS` vale **uma vez** no componente → motivo: lista fechada; sem isso, um segundo `if (phase === 'saved') return …` passaria (V08). Amostra no AC1.
- `[AUTO-DECISION]` (b): a subida para no primeiro `return` **ou** na primeira função; função antes de `return` (arrow de expressão, H06; IIFE de expressão, C05) vira problema citando a função dona → motivo: falha fechada sem depender da mensagem antiga "não está sob um return".
- `[AUTO-DECISION]` O teste do AC4 lê o próprio arquivo com `readFileSync(import.meta.filename)` e `ts` (sem import novo) e confere que **todo nome em maiúsculas com `_`** citado em qualquer conserto medido existe como `const` do arquivo (além da lista explícita) → motivo: pega nome que sumir de qualquer conserto, não só dos quatro.
- `[AUTO-DECISION]` Laço extra no AC4: `assertFindingShape` dos três verificadores sobre **todo** mutante da story → motivo: a sonda achou uma mensagem de 315 caracteres que os testes por AC não mediam (só olhavam o verificador do próprio AC).
- Amostra certa a mais no AC1: `if (phase === 'saved') return null` no `A3C` (a condição listada é aceita).
- `PHASE_CALL_FIX` tem texto próprio (89 caracteres), não o do `@po` (92); os de `ALERT_PATH_FIX` e `BUTTON_PATH_FIX` são os exemplos do `@po`.
- Montador H05 no teste: o componente de módulo recebe `phase`, `disabled` e `onExtract` tipados, para o mesmo texto valer no `tsc` da cópia (0 erro).

### Achados novos para o `@qa` e o `@po` (não implementados; fora dos ACs)

- **X01, alerta movido para o `return` de `if (phase === 'saved')`** (a condição listada em `COMPONENT_RETURNS`) e tirado do `return` principal: `tsc` 0, `eslint` 0, **3/32 só pela razão errada** (`REL-FIX-031 AC3` "trecho não encontrado para a alteração", `REL-FIX-069 AC1` "Q23: esperado (l), veio (k)", `REL-FIX-081 AC4` "M1: esperado (l), veio (k)", todos montagem). `componentReturnProblems` aceita por desenho (o dono é o componente e o `return` é listado). Na tela, o aviso só apareceria na fase salva (julgado por leitura). Fechamento sugerido: exigir que o `return` dono do alerta e do botão seja o **último comando** do corpo. Medido na cópia (`mutantes-limites.log`).
- **S05** (`document.createElement('style')` num efeito) medido: `tsc` 0, `eslint` 0, **0/32** no arquivo; segue vivo e declarado (AC6).

### Não conferido

- **Suíte inteira por mutante:** não rodada; cada mutante só no arquivo do guardrail (32 testes). O `npm test` com cobertura só na base e no fim (sem mutante).
- **Navegador e E2E:** não rodados; o efeito dos mutantes na tela foi julgado por leitura.
- **Mutantes da story sobre `e5021b9`:** medidos sobre `7a3795b`; o reforço só acrescenta uma amostra ao AC1 (a asserção "fonte real" vem antes dela).
- `React.createElement('style', …)` e `cloneElement` fora de JSX: não medidos (mesma família do S05).
- **CI**, Node além de v22.23.5 e **CodeRabbit** (CLI só no WSL do dono): não executados. O diagnóstico SYNAPSE anexado ao pedido não foi rodado (fora do escopo da story).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` | por acréscimo no fim (seção `REL-FIX-081`, `:2365` em diante): constantes `REVIEW_COMPONENT`, `COMPONENT_RETURNS`, `RETURN_PATH_KINDS`, `STYLE_TAGS` e consertos; `functionLabel`, `alertParagraph`; verificadores `componentReturnProblems` `(l)`/`(k)`, `styleInjectionProblems` `(l)`, `disabledPropOnlyProblems` `(k)`; `rf81Problems`, `editAt`, `rf81Points`, `rf81Mutants`, `fixOf`; cinco testes `REL-FIX-081 AC1` a `AC5`; comentário de limites. Linhas existentes trocadas, só no texto: `:1837`, `:1843`, `:1844`, `:1942`; `PHASE_VALUE_FIX` acrescentada abaixo de `:1844` |
| `docs/stories/REL-FIX-081.revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.md` | esta story: status, caixas, Dev Agent Record, File List, Change Log |

Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `web/tests/unit/support/`.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-118 a partir do gate da `REL-FIX-069`, com os mutantes e as regras medidos em cópia de `dbbffd5`. |
| 2026-12-12 | `@po` (Pax) | Validada GO (8/10). Status: Draft → Ready. Ataque medido em cópia: AC1 ganha `export`, lista curta de nós no caminho e lista fechada de `return` (A03, A04, A08, A08b); AC2 ganha `<link>` (S04); AC3 ganha a ligação de `disabled` (D08, C05); AC4 fica nos consertos curtos, sem tocar em `:1823` (medido: 297 e 295 de 300); `onClick` que retorna cedo vai para linha nova. Estimativa 0,15 d. |
| 2026-12-12 | `@dev` (Dex) | Implementada só em teste (`a772033` vermelho, `7a3795b` verde, `e5021b9` reforço do V08): três verificadores novos, consertos que dizem qual lista ampliar, cinco testes `REL-FIX-081`. Arquivo 27 → 32 testes, pasta 843 → 848, `npm test` 2364 → 2369, "Piso de cobertura: OK.". 21 mutantes da story mortos na asserção "fonte real" em cópia (`tsc` e `eslint` 0); 24 mutantes próprios, 1 vivo (V08) fechado por reforço. Achado novo X01 para o `@qa`/`@po`. Status: Ready → Ready for Review. |
| 2026-12-12 | `@po` (Pax) | Decisão sobre o gate `CONCERNS` do `@qa`: sem iteração 2; TEST-RF81-01 a 06 vão para uma linha nova do plano, junto com o C02 (texto confirmado com correções na seção "Decisão do `@po` sobre o gate"). Anotações datadas no AC1, AC4 e AC5, sem mudar o texto original. Conferido em cópia `git archive HEAD` (`668edee`): X01, alerta em ternário e `onClick` em bloco já caíam antes da story (2 de 27), nada piora. Status segue Ready for Review. |
| 2026-12-12 | orquestrador (`@devops`) | PR #149 mesclado (`9b42d0d`); CI do PR: run `48984790439` (`pull_request`, cabeça `212942b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2373 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48985736784` (`push`, `9b42d0d`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2373 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8496830003` success (14:30 UTC) no commit. Plano atualizado (B-118 concluída; linha nova B-125); anotação de fechamento no gate da REL-FIX-069; Status: Ready for Review → Done |

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-12 · **Cabeça revisada:** `ab7d4eb` (base de comparação `c888ad3`, sobre `origin/main` `dbbffd5`) · **Gate:** `docs/qa/gates/REL-FIX-081-revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.yml`

**Veredito: CONCERNS, não bloqueante** (iteração 1). AC1 a AC13 cumpridos, conferidos por execução própria.

- **Escopo:** `git diff c888ad3..HEAD --name-only` = o arquivo de teste e esta story; nada em `web/src`, `.github/`, `package.json`, `supabase/`, `.aiox-core/` nem `web/tests/unit/support/`. Linhas `-` do teste (`git diff -U0`): só as 4 autorizadas (argumento de conserto do `phase`, `ALERT_PATH_FIX`, `BUTTON_PATH_FIX`, `PHASE_CALL_FIX`), todas só texto; nenhuma afrouxa asserção. 27 testes antigos com mesmos nomes e ordem; `test(` 27 → 32; `assert.` 83 → 110; sem `skip`/`only`/`todo`; imports iguais; `rg` do AC11 sem achado; `guardrails-sem-import` e `erros-nos-componentes` verdes sem edição.
- **Gate local (raiz do worktree):** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2369/2369** (base 2364 medida pelo `@qa` com o arquivo de `c888ad3`, + 5), "Piso de cobertura: OK." (`src/lib/**` 95.06% linhas; `src/app/api/**` 93.95%), `check:migrations` PASS (45). Pasta `guardrails` 843 → 848.
- **Vermelho e verde refeitos:** com os três verificadores devolvendo `[]` e os consertos antigos, caem AC1 a AC4 (AC5 verde por desenho); na cabeça, 32/32 e fonte real `[]` nos três.
- **Mutantes da story (21), montados por script próprio a partir do fonte real** (`tsc` 0 e `eslint` 0 em todos): todos caem no teste `REL-FIX-081` do seu AC, na asserção "fonte real", com a mensagem do verificador (função dona, nó, `return`, `<style>`/`<link>` ou nome no `disabled`); contagens iguais às do Dev Agent Record. Do `@dev`: V08 vivo em `7a3795b` e morto na cabeça; V03, V13, V18, V20, V21 mortos; V24 morre por `TypeError`, morte válida (a mesma mutação sem lançar cai na asserção). **25 mutantes próprios** dos verificadores novos: 19 mortos, 4 vivos equivalentes ou cobertos por verificador antigo, 2 vivos que viram achado (TEST-RF81-04).
- **Ataques do `@qa`** (cerca de 40 formas, em cópia): fechados pelos novos `return` em `try`/`switch`/laço, componente renomeado e reexportado, casca com o nome, `<svg><style>`, `disabled: d`, `disabled || !!onSaved`, botão em `.map`; cobertos por verificador antigo fragmento com chave, condição sempre falsa, `aria-busy`, `tabIndex={-1}`, `props.disabled`; limites declarados classes (`invisible`, `opacity-0`, `sr-only`, `pointer-events-none`), CSS importado e S05.

**Achados (nenhum bloqueante; vão para uma linha nova junto com o C02):**

- **TEST-RF81-01 (low):** X01 confirmado. Alerta posto no `return` de `if (phase === 'saved')`: `[]` em todos os verificadores, 3/32 só por montagem; o aviso nunca aparece (`setError(null)` antes de `setPhase('saved')`).
- **TEST-RF81-02 (low):** folha de estilo por caminho indireto passa em tudo (0/32): `createElement('style', …)`, tag dinâmica com `'style'` e `dangerouslySetInnerHTML` por atributo espalhado.
- **TEST-RF81-03 (low):** botão travado só com o nome `disabled`: reatribuição no corpo (0/32), alias `{ file: disabled }` com `!!disabled` (3/32 só montagem), tautologia "disabled OU NÃO disabled" (1/32 só âncora).
- **TEST-RF81-04 (low):** a composição de `rf81Problems` não tem autoteste (tirar um verificador do agregador deixa 32/32).
- **TEST-RF81-05 (low):** `rf81Mutants` afirma todos os pontos de uma vez, com âncora no texto do `onClick`: `onClick` em bloco e alerta em ternário (legítimos do AC5) aplicados ao fonte real derrubam AC1 a AC4 juntos, e o C02 cai 4/32 pela razão errada.
- **TEST-RF81-06 (low):** com o componente renomeado ou embrulhado, a mensagem de `disabledPropOnlyProblems` tem 312 caracteres (padrão desestruturado inteiro).
- **INFO-RF81-01 e 02:** mutantes vivos equivalentes ou cobertos; `{ disabled = true }` vivo mas equivalente hoje (o único chamador sempre passa `disabled`).

**Decisões do `@dev` julgadas:** as cinco `[AUTO-DECISION]` aceitas (tags dobradas em (a)/(d), condição listada uma vez, subida para na primeira função, conferência de toda constante citada, laço de 300 caracteres); `PHASE_CALL_FIX` próprio e H05 tipado aceitos.

**Condições (para o PR):** COND-RF81-01 (CI verde com o total da base do main mais 5 e "Piso de cobertura: OK."); COND-RF81-02 (rebase sobre o `main` e gate local refeito).

**Não executado:** CI do PR; cobertura e suíte inteira por mutante ou forma (só o arquivo, `tsc` do projeto e `eslint` do componente); 17 dos 24 mutantes do `@dev`; navegador e E2E (efeito na tela julgado por leitura); CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão de gate).

## Decisão do `@po` sobre o gate

**Pax (`@po`), 2026-12-12.** Gate `CONCERNS`, não bloqueante, iteração 1 (`docs/qa/gates/REL-FIX-081-revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.yml`). **Decisão: sem iteração 2.** Os seis achados low (TEST-RF81-01 a 06) vão para **uma linha nova** do plano, junto com o C02. Status segue **Ready for Review**; o fechamento segue as condições COND-RF81-01 e COND-RF81-02 do gate.

**Critério aplicado.** Item de baixa prioridade, 0,15 d, só teste. Iteração 2 só se um achado contradissesse um AC como escrito ou deixasse o guardrail pior do que antes da story. Nenhum dos seis faz isso.

**Como foi conferido.** Leitura da story inteira, do gate inteiro (`issues`, `conditions`, `closure_proposals`), das evidências do `@qa` (formas e sondas) e do código dos verificadores novos (`componentReturnProblems`, `styleInjectionProblems`, `disabledPropOnlyProblems`, `rf81Problems`, `rf81Mutants` e o teste do AC5). Execução numa cópia `git archive HEAD` (`668edee`) do repositório inteiro, fora da árvore, com `web/node_modules` por link: `node --test` do arquivo do guardrail com o arquivo de teste da cabeça (32 testes) e com o de `c888ad3`, de antes da story (27), sobre o fonte real e sobre quatro formas do `@qa` (X01, alerta em ternário, `onClick` em bloco e C02). Componente e teste restaurados na cópia e conferidos por `cmp`; nada aplicado na árvore.

| Forma no fonte real | Antes da story (`c888ad3`, 27) | Cabeça (`668edee`, 32) |
|---|---|---|
| fonte de hoje | 0/27 | 0/32 |
| X01, alerta no `return` de `saved` (TEST-RF81-01) | 2/27, só montagem (`REL-FIX-031 AC3`, `REL-FIX-069 AC1`) | 3/32, só montagem (as duas antigas e `REL-FIX-081 AC4`) |
| alerta em ternário (AC5; TEST-RF81-05) | 2/27 (`REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`) | 7/32 (as duas antigas e `REL-FIX-081 AC1` a `AC5`) |
| `onClick` em bloco (AC5; TEST-RF81-05) | 2/27 (`REL-FIX-038 AC10`, `REL-FIX-069 AC5`) | 7/32 (as duas antigas e `REL-FIX-081 AC1` a `AC5`) |
| C02, `onClick` que retorna cedo | 0/27 | 4/32 (`REL-FIX-081 AC1` a `AC4`, só montagem) |

### Decisões, uma a uma

1. **TEST-RF81-01 (X01): linha nova.** Não contradiz o AC1: o texto do AC1 (b) pede que o `return` mais próximo seja da declaração do componente, e o de `if (phase === 'saved')` é; o AC1 (d) aceita por desenho os `return` listados em `COMPONENT_RETURNS`, lista que o próprio `@po` decidiu. Também não deixa o guardrail pior: antes da story X01 caía 2/27, só pela montagem; hoje cai 3/32, também só pela montagem (medido acima). É um furo do desenho do `@po` na mesma família do item (1) da B-118, que eu reconheço, mas que não piora nada; o conserto sugerido pelo `@dev` (o `return` dono do alerta e do botão tem de ser o último comando do corpo) vai como está para a linha nova, com amostra no `A3C` e o mutante X01 montado do fonte real. A sonda do `@qa` (`[]` nos três verificadores novos e nos antigos) **não** foi refeita por mim; o efeito na tela (aviso nunca aparece) foi conferido só por leitura (`setError(null)` em `:151` antes de `setPhase('saved')` em `:167`).
2. **TEST-RF81-05: não contradiz o AC5; o AC5 está cumprido como escrito; anotação abaixo; o conserto vai para a linha nova.** O AC5 afirma que o fonte real com cada mudança listada, montado pela AST, devolve `[]` nos **três verificadores novos**. Isso vale: o teste `REL-FIX-081 AC5` (`:2856-2883`) monta o ternário (`:2869`) e o `onClick` em bloco (`:2877`) a partir do fonte real e afirma `rf81Problems(...) == []`, verde. O que o `@qa` achou é outra coisa: se a forma legítima **virar o fonte real**, o montador `rf81Mutants` (`:2579-2586`) não acha os pontos e afirma "ajuste este autoteste", derrubando `AC1` a `AC5` juntos. Isso é custo de manutenção do autoteste, não reprovação pelo verificador; e as duas formas já derrubavam 2 testes antigos antes da story (medido acima), então quem refatora já tinha de mexer no guardrail. O C02 passa de 0/27 a 4/32 pela razão errada, o que pode parecer preso; não piora a proteção (antes nada acusava) e segue declarado como limite no cabeçalho da seção (`:2374`) e na linha nova.
3. **TEST-RF81-06 (mensagem de 312 caracteres): linha nova.** O AC4 exige o teto de 300 em **toda mensagem de amostra e de mutante** da story, e todas cabem (maior 286, conferido pelo `@qa`; laço no AC4). A forma de 312 é do `@qa` (componente renomeado ou embrulhado) e não é amostra nem mutante da story; a mensagem segue com arquivo, linha e conserto, só mais longa. Não contradiz AC e não piora. As 312 vêm da sonda do `@qa` (`runs/Q07_renomeado` e `runs/Q08_casca`), lidas, não refeitas por mim.
4. **TEST-RF81-02, 03 e 04: linha nova.** As três são formas ou mutantes fora do texto dos ACs (o `@qa` marca AC2 e AC3 cumpridos, com as formas indiretas fora do texto). 02 e 03 passavam também antes da story (nenhum verificador olhava `<style>` nem a forma do `disabled`), então nada piora. 04 (agregador sem autoteste) é robustez do teste contra mutação do próprio teste; com o código de hoje, `rf81Problems` (`:2527-2531`) chama os três verificadores, e o AC5 e o laço de 300 do AC4 valem como escritos. Não refiz os mutantes QM23 e QM24 nem as formas de 02 e 03; uso as evidências do `@qa`.
5. **Iteração 2: não.** Nenhum achado contradiz AC1 a AC13 como escritos, nenhum deixa o guardrail pior do que em `c888ad3` (conferido por execução para X01, ternário, `onClick` em bloco e C02; por leitura para os demais), e o item é de baixa prioridade. Nada para o `@dev` nem para o `@qa` reabrir nesta story.

### Anotações de AC (2026-12-12, `@po`; o texto original dos ACs não muda)

- **AC5, anotação (2026-12-12):** "devolve `[]` nos três verificadores novos" vale para a mudança montada pela AST **a partir do fonte de hoje**, que é o que o teste `REL-FIX-081 AC5` afirma. O AC5 não promete que o montador `rf81Mutants` dos testes `REL-FIX-081 AC1` a `AC4` continue achando seus pontos quando a forma legítima vira o fonte real; isso é custo de manutenção do autoteste (TEST-RF81-05, linha nova), que já existia nos testes antigos para as mesmas formas.
- **AC1, anotação (2026-12-12):** o `return` de `if (phase === 'saved')` listado em `COMPONENT_RETURNS` é aceito por desenho **inclusive como dono do alerta e do botão**; fechar isso (exigir o último comando do corpo) é da linha nova (TEST-RF81-01), não desta story.
- **AC4, anotação (2026-12-12):** o teto de 300 caracteres vale para as amostras e os mutantes da story; forma fora deles com mensagem maior (TEST-RF81-06) é da linha nova.

### Texto da linha nova (confirmado com correções)

Parto de `closure_proposals.linha_nova_onclick` do gate. Correções do `@po`: no item (1), a contagem de antes da story (0 de 27, medida); no item (5), a ação (o texto do `@qa` só descrevia o achado); no item (6), que as duas formas são legítimas pelo AC5 e que os testes antigos já caíam; no item (7), a amostra de padrão longo; no critério, o agregador, as duas formas legítimas e o teto de 300. Conferido por script: 6 colunas, 7 barras verticais, marcador `B-NN`, nenhuma barra dentro de célula.

```
| B-NN | Revisão local do laudo, o que sobra da `REL-FIX-081` (B-118), só teste, em `web/tests/unit/guardrails/leitura-local-erros.test.ts`: (1) o `onClick` do botão "Extrair parâmetros gratuitamente" que retorna antes de `extract()` (`onClick={() => { if (!length) return; void extract() }}`) deixa o botão sem efeito e passa nos verificadores (medido pelo `@po` e pelo `@qa`, `tsc` e `eslint` 0; antes da `REL-FIX-081` 0 de 27, depois o arquivo cai 4 de 32, mas só porque a montagem dos mutantes não acha o `onClick` de hoje); aceitar só `() => void extract()` e `() => { void extract() }` ou declarar junto do N07 da `REL-FIX-069`; (2) TEST-RF81-01 (low): o alerta posto no `return` de `if (phase === 'saved')` passa nos verificadores e cai só pela montagem; o aviso nunca aparece; exigir que o `return` dono do alerta e do botão seja o último comando do componente; (3) TEST-RF81-02 (low): folha de estilo por caminho indireto (`createElement('style', …)`, tag dinâmica com `'style'`, `dangerouslySetInnerHTML` por atributo espalhado) passa em tudo; reprovar atributo espalhado, `createElement` e literal `'style'` ou `'link'` no componente (0 hoje) ou declarar; (4) TEST-RF81-03 (low): botão travado só com o nome `disabled` (reatribuição no corpo, alias de outra prop na desestruturação, tautologia "disabled OU NÃO disabled") passa nos verificadores; aceitar só `{ disabled }` ou `{ disabled = false }`, nenhuma atribuição a `disabled` e no valor só `disabled`, `(disabled)` e `!!disabled`; (5) TEST-RF81-04 (low): a composição de `rf81Problems` não tem autoteste (tirar um verificador do agregador deixa o arquivo verde); afirmar que o agregador traz o achado de cada verificador ou chamar os três um a um no AC5 e no laço de 300 caracteres; (6) TEST-RF81-05 (low): `rf81Mutants` afirma todos os pontos de uma vez com âncora no texto do `onClick`, então o `onClick` em bloco e o alerta em ternário (legítimos pelo AC5 da `REL-FIX-081`) aplicados ao fonte real derrubam AC1 a AC5 juntos pela montagem (os testes antigos já caíam, 2 de 27); montar cada mutante sob demanda e achar o `onClick` pela AST; (7) TEST-RF81-06 (low): mensagem de 312 caracteres com o componente renomeado ou embrulhado (padrão desestruturado inteiro); citar só o elemento `disabled` e a função dona, com amostra de padrão longo. Baixa prioridade | `@dev` `@qa` | B-118 | 0,15 d | Testes que falham com o `onClick` que retorna cedo, com o alerta no `return` de `saved`, com `createElement('style')`, tag dinâmica e `dangerouslySetInnerHTML` espalhado, com a reatribuição, o alias e a tautologia no `disabled`, aplicados ao fonte real pela AST, pelo verificador e não pela montagem, e passam no fonte de hoje; o agregador com autoteste; o `onClick` em bloco e o alerta em ternário aplicados ao fonte real não derrubam os testes da `REL-FIX-081` pela montagem; amostra de padrão longo dentro de 300 caracteres; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

`[AUTO-DECISION]` Iteração 2 ou linha nova → linha nova para os seis (motivo: nenhum contradiz AC como escrito nem piora o guardrail em relação a `c888ad3`, medido nas formas que eram base da dúvida; item de baixa prioridade).
`[AUTO-DECISION]` TEST-RF81-05 contra o AC5 → anotação no AC5, sem iteração (motivo: o AC5 fala dos três verificadores, que dão `[]`; a queda é do montador do autoteste e já existia nos testes antigos).

**Não conferido pelo `@po`.** Suíte inteira e `npm test` com cobertura (o gate local é do `@qa`: 2369/2369, "Piso de cobertura: OK."; nada de código mudou depois); `lint` e `typecheck` (esta decisão só toca a story); a sonda dos verificadores em X01; as formas de TEST-RF81-02, 03 e 06 e os mutantes QM23 e QM24 (evidências do `@qa`, lidas); navegador e E2E (efeito na tela julgado por leitura); CI (COND-RF81-01). Material: `/tmp/claude-0/s/720494000742/scratchpad/po-b118-gate/` (fora do repositório).
