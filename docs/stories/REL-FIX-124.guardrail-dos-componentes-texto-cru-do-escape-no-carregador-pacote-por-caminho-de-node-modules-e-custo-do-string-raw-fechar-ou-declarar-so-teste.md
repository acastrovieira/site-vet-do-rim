# REL-FIX-124 — Guardrail dos componentes depois da `REL-FIX-101` e da `REL-FIX-120`: texto cru do escape no carregador, pacote por caminho de `node_modules`, custo do `String.raw` e embrulho acima do array (B-161 e B-189; só teste)

**Status:** Done (2026-12-15; PR #197, `1a47fc4`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-161** de `docs/plano-conclusao-2026-12.md:211` (linha que começa com `| B-161 |`), aberta pelo gate do `@qa` da `REL-FIX-101` (B-139), achados low `TEST-RF101-01`, `TEST-RF101-02` e `OBS-RF101-01` (`docs/qa/gates/REL-FIX-101-guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.yml`, seção `issues`; story `docs/stories/REL-FIX-101.guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.md`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido; os candidatos medidos vão de `+2 −2` a `+22 −5` linhas no arquivo de teste, ver "Protótipos medidos").
**Dependência:** B-139 (`REL-FIX-101`, Done, no `main`).
**Árvore do levantamento:** worktree `wt-b161`, branch `local/b161`, base `bfd0709` (merge do PR #195). Último commit do arquivo de teste: `ea1226f` (a `REL-FIX-120`, B-148); SHA-256 do arquivo na base `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4`.
**Numeração:** `REL-FIX-124` indicada pelo orquestrador; linhas novas do plano só a partir da **B-195** (a B-190 a B-194 estão reservadas a outra story), e só nas condições escritas em "Textos para o plano".
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Escolha do `@po`:** **feita** (seção "Decisão do `@po`"): D1 quatro amostras; D2 reprovar com âncora; D3 declarar com `a42`; D4 juntar a B-189; D6 linha nova B-196 (resíduo declarado). Patch exato, mutantes, regra de parada e textos do plano estão lá; as seções do `@sm` abaixo ficam como registro.
**Como foi conferido:** leitura mais **execução**, em cópias `git archive` fora da árvore, em `/tmp/claude-0/s/944647417887/scratchpad/sm-b161.0yjp6Z/` (criada por `mktemp -d`): `base` (`bfd0709`, sem mudança), `ffd` (`ffd5eec`, a cabeça medida pela linha), `pre088` (`39552e2`, o pai da `REL-FIX-088`), `plant` (plantio em `src/components/zz*/`), `cand*` (os candidatos, um por saída e as combinações), `proto/` (os diffs), `tools/` (scripts próprios: `mut.py`, `probe.py`, `build.py`, `scan.py`, `linhas.py`, `gate.sh`, as listas de mutantes `mut*.json` e as fontes das sondas `cases*.json`); `web/node_modules` por link só nas cópias; Node v22.23.5. "Arquivo" = o arquivo mais `guardrails-sem-import` (45 testes) com `node --experimental-strip-types --test`; "suíte" = `npm test` da raiz da cópia. Sonda: uma cópia do arquivo de teste com um teste no fim que chama `errorUseProblems` sobre fontes dadas (só na cópia; o arquivo volta ao texto original, SHA-256 conferido pelo `mut.py`).

## Problema

### Em linguagem simples

O projeto tem um teste que lê o código dos componentes como texto e proíbe a biblioteca `react-error-boundary` (ela mostraria o motivo técnico de um erro na tela do usuário). O teste vigia o nome do pacote em todas as formas de carregá-lo, inclusive escondido dentro de uma conta (`import(cond ? 'react-error-boundary' : './x')`). Esta story fecha ou declara três pontos que o `@qa` achou ao revisar a `REL-FIX-101`; nenhum tem caso real hoje (o nome do pacote aparece em **0** arquivos de `web/src`), são portas abertas sem uso:

1. **O teste do teste tem furos.** A regra lê o texto do pacote já "cozido" (o `\u{79}` vira `y`). Se alguém trocasse a regra para ler o texto "cru" (com o `\u{79}` escrito), o pacote escrito com escape passaria, e nenhuma amostra do teste notaria a troca. Hoje só uma amostra (`a34`) cobre isso, e só na ponta de uma das cinco partes em que o texto pode estar. É medida de qualidade do guardrail, não defeito do produto.
2. **O pacote pelo caminho da pasta `node_modules`** (`import('../../../node_modules/react-error-boundary')`) passa no guardrail, porque a regra só reconhece o nome do pacote e o nome com subcaminho, não o caminho de arquivo até ele. Hoje o compilador (`typecheck`) barra duas das formas (porque o pacote não está instalado), mas **não barra uma terceira** (a mesma coisa dentro de um condicional); e as duas primeiras só são barradas porque o pacote não está instalado (se for instalado, o motivo some; não medido, não instalei).
3. **Um custo não declarado:** o guardrail acusa `import(String.raw\`react-error-boundar\u{79}\`)` mesmo que o texto que roda não seja o pacote (falha para o lado seguro, é custo inofensivo, mas o cabeçalho do teste não conta).

Cada ponto tem duas saídas: **fechar** (uma amostra nova, ou uma regra nova) ou **declarar** no cabeçalho do teste, com amostra que fixa o que passa. Esta story mede todas, com o custo de cada uma, e deixa a escolha para o `@po`.

### No código (lido na base `bfd0709`; arquivo `web/tests/unit/guardrails/erros-nos-componentes.test.ts`)

| O quê | Onde | Fato |
|---|---|---|
| Regra do pacote em expressão no 1º argumento do carregador (`REL-FIX-088`) | `:376-377` | `[node.arguments[0], ...descendants(node.arguments[0])].some((part) => (ts.isStringLiteral(part) \|\| ts.isTemplateLiteralToken(part)) && isForbiddenBoundaryModule(part.text))`; lê `part.text` (texto cozido) |
| Teste do nome do pacote | `:180` | `isForbiddenBoundaryModule = (spec) => spec === 'react-error-boundary' \|\| spec.startsWith('react-error-boundary/')`; usado só em `:373` (especificador de `import`/`export … from`/`import = require`/literal único do carregador) e em `:377` |
| Especificador por literal sozinho | `:365-375` | `loaded` e `moduleSpec`; o literal sozinho cai na regra da `REL-FIX-041 AC4` com o motivo "por import de subcaminho, reexport, import() ou require" |
| Amostras acusadas da `REL-FIX-088 AC1` | `RF88_ARGS` `:1776-1813` (37 formas: `a1` a `a37`) × `RF88_CALLEES` `:1774` (7 chamadores) = 259 fontes; `AC1` `:1817` | só `a34` (`:1810`) escreve o `y` como escape, e na cabeça do template |
| Amostras limpas dos limites do L11 | `REL-FIX-088 AC3` `:1849` (`l1` a `l10`) | `l5` (`:1856`, tipo de importação), `l7` e `l8` (B-155), `l4` (B-156) |
| Contagem dos trechos do L11 | `REL-FIX-088 AC4` `:1864`; `L11_TERMS` `:1872` (20 trechos com mínimo) | cada trecho tem de aparecer ao menos tantas vezes quanto aparece hoje |
| Casos por forma de import | `REL-FIX-041 AC4` `:1386` | `assertAccused` (11 casos) e `assertClean` (4) sobre `react-error-boundary` e subcaminho |
| L10 e L11, o comentário de limites | `:17` e `:18` (uma linha física cada) | o L11 diz o que a `REL-FIX-088` fecha, os custos aceitos e o que fica fora |
| Varredura do código real | `REL-FIX-027 AC8/AC10` `:588` | lê todo `web/src` pela mesma `errorUseProblems` |

## Estado de hoje, medido (cada afirmação da linha reproduz)

**Base** `bfd0709`: arquivo **42 testes** (`grep -c '^test('`), arquivo mais `guardrails-sem-import` **45/45** (`# tests 45`, `# pass 45`, `# fail 0`); suíte **2786 testes, 2786 pass, 0 fail**, "Piso de cobertura: OK.", `npm test` exit 0 na cópia `base` (log `base-test.log`). A linha cita a cabeça `ffd5eec` (45 testes no arquivo mais `guardrails-sem-import`), a base `d7eba56` e a regra comum cita 2680; **2786 é o número de `bfd0709`**; o `main` do dia muda de novo (vale "base do `main` + 0").

O arquivo de teste mudou entre `ffd5eec` e `bfd0709` (`git diff --stat`: +21 −4, seis trechos: o L10, `assignmentTarget`, `RF89_L10_TERMS`, `REL-FIX-089 AC1` e dois trechos do `AC3`; REL-FIX-106, 116 e 120). **Nenhum trecho toca o L11, o `RF88_ARGS`, a regra de `:377` nem `isForbiddenBoundaryModule`.**

### Medidas da linha refeitas

Cada medida da linha foi refeita na base (`bfd0709`) **e** na cabeça que a linha mediu (`ffd5eec`). Mutantes: troca de um texto por vez no arquivo (`tools/mut.py`: o texto casa exatamente uma vez, o arquivo é restaurado e conferido), arquivo mais `guardrails-sem-import`, falhas/45.

| Medida da linha | Em `ffd5eec` (refeita) | Em `bfd0709` | Mudou? |
|---|---|---|---|
| (1) ler o texto cru só no meio e na cauda do template (mutante R4 abaixo) vive | 0/45 | 0/45 | não |
| (1) ler o texto cru do literal de texto, `getText` sem as aspas (R6) vive | 0/45 | 0/45 | não |
| (1) `a34` cobre só a cabeça (ler o cru só na cabeça, R1, morre) | 1/45 | 1/45 | não |
| (1) `` import(`${''}react-error-boundar\u{79}`) `` e `import(cond ? 'react-error-boundary' : './x')` acusadas (1 problema cada, `errorUseProblems`) | sim | sim | não |
| (1) as mesmas, plantadas em `src/components/zz/`: `tsc --noEmit` sem erro, `eslint` 0, acusadas pela varredura real (`REL-FIX-027 AC8/AC10`) | não refeito em `ffd5eec` | sim (arquivos `p1` e `p2`; ver "Plantio") | n/a |
| (2) o pacote por caminho de `node_modules`: literal único, `import` estático e condicional dão 0 problemas em `errorUseProblems` | sim (0) | sim (0) | não |
| (2) idem na varredura real | não refeito em `ffd5eec` | sim (4 formas plantadas, nenhuma acusada) | n/a |
| (2) "hoje o `typecheck` barra com TS2307 enquanto o pacote não está instalado" | não refeito em `ffd5eec` | **vale só para o `import()` de literal único e para o `import` estático; não vale para o condicional** (`tsc` 0, `eslint` 0); o `require()` desse caminho passa no `tsc` e o `eslint` o recusa (`no-require-imports`) | **precisa de ajuste de texto** (divergência 2) |
| (2) "igual em `d7eba56`" | não medido (a base `d7eba56` não foi refeita) | n/a | n/a |
| (3) `` import(String.raw`react-error-boundar\u{79}`) `` é acusado (1 problema) | sim | sim | não |
| Caso real: o nome do pacote em 0 arquivos de `web/src` | n/a | `git grep -n "react-error-boundary" -- . ':!docs' ':!web/tests/unit/guardrails/erros-nos-componentes.test.ts'`: nenhuma linha; `web/package.json` e os dois `package-lock.json` sem o nome | n/a |
| Nenhum mutante que a linha tinha como vivo morreu depois (REL-FIX-106, 116, 120) | sim | sim | **nenhum morreu** |

**Dois achados novos, ainda dentro do ponto (1), vivos nas duas cabeças (0/45 cada, medidos em `ffd5eec` e em `bfd0709`):** ler o texto cru **só do meio** do template (R2) e ler o texto cru **do template sem substituição** (R5). A linha pede duas amostras (escape na cauda do template e escape num literal de texto do condicional); elas matam R3, R4 e R6, mas **não** R2 nem R5 (medido, "Decisões abertas" D1). O `@qa` listou R4 e R6 como "fora da tabela"; R2 e R5 não estavam na linha.

### Mutantes do ponto (1): base e cabeça

Cada mutante troca a leitura do texto em `isForbiddenBoundaryModule(part.text)` (`:377`) por uma leitura do texto cru (`rawText`, ou o texto do fonte sem as aspas) em uma ou mais das cinco partes em que o pacote pode estar (literal de texto, template sem substituição, cabeça, meio e cauda de template com substituição). Ids R1 a R8 desta story; os do gate: R4 = "Q8", R6 = "Q9" (R1, R2, R3, R5 e R8 são desta story).

| Id | Troca | Base `bfd0709` | Quem mata hoje |
|---|---|---|---|
| R1 | `rawText` só na cabeça do template | **1/45 (morto)** | `REL-FIX-088 AC1` (`a34`) |
| R2 | `rawText` só no meio do template | **0/45 (vivo)** | ninguém |
| R3 | `rawText` só na cauda do template | **0/45 (vivo)** | ninguém |
| R4 | `rawText` no meio e na cauda (o "Q8" do gate) | **0/45 (vivo)** | ninguém |
| R5 | `rawText` só no template sem substituição | **0/45 (vivo)** | ninguém |
| R6 | texto do literal de texto pelo `getText` sem as aspas (o "Q9" do gate) | **0/45 (vivo)** | ninguém |
| R7 | `rawText` em todo template (o `M5a` da `REL-FIX-101`) | 1/45 (morto) | `REL-FIX-088 AC1` (`a34`) |
| R8 | `getText` sem aspas no literal e `rawText` em template sem substituição, meio e cauda (cabeça cozida) | **0/45 (vivo)** | ninguém |

### O pacote por caminho de `node_modules` e o `String.raw`: sondas (`errorUseProblems`, número de problemas)

Fontes em `tools/cases1.json` e `tools/cases2.json`; a coluna "regra D2 (a)" é o candidato `cand2a` (ver D2); `import(…)` salvo onde dito.

| Forma | Base | Regra D2 (a) |
|---|---|---|
| `'../../../node_modules/react-error-boundary'` (literal único), `require(…)` do mesmo, e o subcaminho `…/dist/x.js` | 0 | 1 |
| `import { ErrorBoundary } from '…/node_modules/react-error-boundary'`, `export { … } from`, `export * from`, `import x = require(…)` | 0 | 1 |
| o caminho dentro de condicional, de template sem substituição, e `` `${base}/node_modules/react-error-boundary` `` | 0 | 1 |
| o caminho em pedaços (`'…/node_modules/' + 'react-error-boundary'`) | 1 (acusado como pedaço, a regra da `REL-FIX-088`) | 1 |
| `'/app/node_modules/react-error-boundary/index.js'` e `'file:///app/web/node_modules/react-error-boundary/dist/index.js'` | 0 | 1 |
| `…/node_modules/foo/node_modules/react-error-boundary` | 0 | 1 |
| `…/node_modules/react-error-boundary-x` e `…/node_modules/react` (outros pacotes) | 0 | 0 |
| `…/node_modules//react-error-boundary` (barra dupla), `…/node_modules/./react-error-boundary`, `…/node_modules/foo/../react-error-boundary`, e com barra invertida | 0 | **0 (passam; resíduo, B-196)** |
| `export type T = import('…/node_modules/react-error-boundary').ErrorBoundary` | 0 | 0 (mesma classe da B-155 (2)) |
| `'../old_node_modules/react-error-boundary'` (pasta de nome terminado em `node_modules`) | 0 | **1 (custo da regra sem âncora, D5)** |
| `import(String.raw\`react-error-boundar\u{79}\`)` | 1 | 1 |
| `String.raw\`react-error-boundary\`` (`a29`, sem escape) | 1 | 1 |

`String.raw\`react-error-boundar\u{79}\`` vale, no Node, o texto `react-error-boundar\u{79}` (com a barra invertida), que **não** é o pacote (`node -e`: `String.raw\`react-error-boundar\u{79}\` === "react-error-boundary"` dá `false`; o mesmo texto em template comum dá `true`), e o guardrail o acusa porque lê o texto cozido: custo inofensivo, para o lado seguro.

### Plantio (cópia `plant`, arquivos em `src/components/zz*/`, uma forma por arquivo; `npx tsc --noEmit` e `npx eslint src/components/zz`)

| Forma | `tsc --noEmit` | `eslint` | Varredura real (`REL-FIX-027 AC8/AC10`) |
|---|---|---|---|
| (1) cauda do template com escape (`p1`), meio (`p1b`), literal no condicional (`p2`), template sem substituição no condicional (`p3`) | sem erro | 0 | acusadas (4 de 4) |
| (3) `String.raw` com escape (`raw1`) | sem erro | 0 | acusada |
| (2) `import('../../../node_modules/react-error-boundary')` (`nm1`) | TS2307 | 0 | não acusada |
| (2) `import { ErrorBoundary } from '../../../node_modules/react-error-boundary'` (`nm2`) | TS2307 | 0 | não acusada |
| (2) `import(cond ? '../../../node_modules/react-error-boundary' : './x')` (`nm3`) | **sem erro** | 0 | não acusada |
| (2) `require('../../../node_modules/react-error-boundary')` (`nm4`) | sem erro | **1 erro (`@typescript-eslint/no-require-imports`)** | não acusada |

Do (2): o TS2307 de `nm1` e `nm2` existe porque o módulo não resolve; com o pacote instalado o motivo some (inferência minha: instalação não feita nem simulada, não medido). `export … from`, `export *` e `import = require` por esse caminho: 0 problemas em `errorUseProblems` (sonda); `tsc` e `eslint` sobre elas: não plantados.

### Divergências da linha B-161 do plano

1. A linha foi medida em `ffd5eec` (e cita `d7eba56`); **tudo reproduz em `bfd0709`** (tabela acima). Só a suíte e os números de linha do arquivo mudam.
2. A linha diz, do ponto (2), "hoje o `typecheck` barra com TS2307": **vale para o literal único e para o `import` estático, não para o condicional** (`tsc` 0 e `eslint` 0), e o `require()` é barrado pelo `eslint`, não pelo `tsc`. Com o pacote instalado, o `tsc` deixaria de barrar também as duas primeiras (inferência, não medida).
3. A linha lista dois mutantes do ponto (1); a família tem **quatro mutantes distintos** vivos hoje (R2 meio, R3 cauda, R5 sem substituição e R6 literal; R4 é R2 e R3 juntos e R8 é a soma), e as duas amostras do conserto candidato matam R3, R4 e R6; R2 (meio) e R5 (sem substituição) pedem mais duas.
4. A linha diz "plantadas em `src/components/zz/` com `tsc` sem erro e `eslint` 0, acusadas hoje pela varredura real": conferido por mim na base (`p1` e `p2`, mais `p1b`, `p3` e `raw1`).
5. A linha dá 0,05 d (palpite); o custo medido do conserto é de 2 a 22 linhas adicionadas (tabela de protótipos), nenhum teste novo.

## Sobreposição com as linhas vizinhas do mesmo arquivo (o que é e o que não é desta story)

Lidas as linhas B-155, B-156, B-181, B-182 e B-189 (`docs/plano-conclusao-2026-12.md:205`, `:206`, `:229`, `:230` e `:236`); **nenhuma está feita**.

| Linha | O que pede | Trechos do arquivo que toca | Colisão com esta story |
|---|---|---|---|
| B-155 | reprovar ou declarar (2) tipo de importação, (3) expressão regular, (4) texto JSX | o L11 `:18`, `L11_TERMS` `:1872` (mínimo de `B-155`), `REL-FIX-088 AC3` (`l5`, `l7`, `l8`) | **textual** com D2 (b) e D3 (trechos novos no L11 e termos novos em `L11_TERMS`): rebase; o resíduo B-196 (tipo de importação por `node_modules`) é da mesma classe da B-155 (2) |
| B-156 | reprovar ou declarar o ajudante do projeto | o L11, `L11_TERMS`, `REL-FIX-088 AC3` (`l4`), `REL-FIX-088 AC2` e `REL-FIX-089 AC2` se reprovar | **textual** (mesmas linhas do L11 e de `L11_TERMS`) |
| B-181, B-182 | apelido de `module` (seguir por nome; formas que nem isso alcança) | o L10 `:17`, `RF89_L10_TERMS`, `REL-FIX-089 AC3` | **nenhum trecho em comum**; só vizinhança `:17`/`:18` (o git pode marcar conflito em linhas adjacentes) |
| **B-189** | (1) uma amostra acusada para cada embrulho (`as`, `satisfies`, `<T>`, `!`) acima do array ou do objeto aninhado no `REL-FIX-089 AC1`; (2) reescrever o comentário das amostras `m1` a `m4` ("só com // @ts-expect-error compila") | `REL-FIX-089 AC1` `:1897-1923`, o comentário de `:1917` | **nenhum trecho em comum** com esta story: o `REL-FIX-089 AC1` (`:1897-1923`) fica em outro teste que o `RF88_ARGS` (`:1776-1813`), o `REL-FIX-088 AC3` e `AC4` (`:1849-1880`) e o `REL-FIX-041 AC4` (`:1386`); mesma classe de trabalho (só teste, amostra mais comentário), mesmo arquivo, mesmo gate |

**Medido para a decisão D4 (juntar a B-189 nesta story):** a B-189 reproduz na base. Os quatro mutantes da linha (cada um aceita um embrulho na subida de `assignmentTarget` só quando o nó é o próprio objeto literal: `E1` `as`, `E2` `satisfies`, `E3` `<T>`, `E4` `!`) estão **todos vivos** (0/45 cada) na base `bfd0709`; com quatro amostras novas (`m5` a `m8`, um embrulho cada, acima do array ou do objeto aninhado) os quatro morrem (1/45 cada, no `REL-FIX-089 AC1`), o arquivo fica 45/45 e o numstat sozinho é `+5 −1`. Fontes sondadas na base (1 problema cada, o `LOADER_PROBLEM`): `([{ require: box.r }] as never) = [module]`, `[{ require: box.r }]! = [module]`, `({ a: { require: box.r } } satisfies object) = { a: module }`, `(<never>[{ require: box.r }]) = [module]` (o de `<T>` a linha dizia não sondado assim: **1 problema**, medido), e as variantes `(<never>{ a: { require: box.r } }) = { a: module }`, `({ a: { require: box.r } } as never) = { a: module }`, `({ a: { require: box.r } })! = { a: module }`, `([{ require: box.r }] satisfies unknown[]) = [module]` (1 cada). Sem atribuição, `const o = ([{ require: 1 }] as never)` dá 0 (limpa).

**Ponto (2) da B-189 (comentário das amostras), medido** em `plant` (`src/components/zz2/`, 5 formas × 4 variantes, todas na base): sem comentário, `tsc` dá TS2364 nas 5; com `// @ts-expect-error <motivo>`, `// @ts-ignore` ou `// @ts-nocheck` o `tsc --noEmit` dá **0 erro** nas 15; o `eslint` aceita `// @ts-expect-error` com motivo (3 caracteres ou mais), recusa `// @ts-expect-error` sem motivo, e recusa `// @ts-ignore` e `// @ts-nocheck` (`@typescript-eslint/ban-ts-comment`). Ou seja, a frase do comentário ("só com // @ts-expect-error compila") vale para o `typecheck` e o `lint` **juntos**, não para o `tsc` sozinho. O texto candidato (no protótipo `P189`) diz isso.

## Decisões abertas para o `@po` (registro do `@sm`; o `@sm` não escolheu)

Critérios herdados do pedido: podendo fechar barato, fecha; nenhum mutante que morre na base pode viver na cabeça; amostra nova não reprova forma válida e plausível sem declarar; nada inventado (o que não foi medido está em "Não conferido"). Os números de linhas são `numstat` sobre a base (`git diff --no-index --numstat`), cada saída sozinha, em `proto/`.

### D1 — Ponto (1), o texto cru: quantas amostras no `RF88_ARGS`

| Opção | O que entra | numstat | Mutantes (base → candidato) | Fontes do `AC1` (7 chamadores cada) |
|---|---|---|---|---|
| **(a)** as duas da linha | `a38` (cauda do template com escape) e `a39` (escape num literal de texto no condicional) | `+3 −1` (`P1b`) | R3, R4, R6 e R8: 0 → 1/45; R1 e R7 seguem 1/45; **R2 e R5 seguem 0/45** | 273 (39 formas) |
| **(b)** as quatro (as duas mais `a40` meio do template e `a41` template sem substituição no condicional) | as quatro | `+5 −1` (`P1`) | R2 a R6 e R8: 0 → 1/45; R1 e R7 seguem 1/45 (os oito mortos) | 287 (41 formas) |
| (c) não fechar | nada | 0 | os cinco seguem vivos | 259 |

Nas duas primeiras, a frase do comentário do `RF88_ARGS` ("todas passavam no guardrail antes da `REL-FIX-088`") segue **verdadeira**: as amostras novas deram 0 problemas em cada um dos 7 chamadores no verificador de `39552e2` (35 de 35, `pre088`) e 1 problema cada na base (35 de 35). Tempo do `AC1` (3 execuções do teste isolado, ordem de grandeza): 83, 77 e 91 ms na base; 94, 88 e 118 ms com 5 amostras a mais. Se D1 = (a), a B-195 fica como linha nova (R2 e R5 vivos, forma concreta).

### D2 — Ponto (2), o pacote por caminho de `node_modules`: reprovar ou declarar

| Opção | O que entra | numstat | Mutantes e efeito | Custo / limite |
|---|---|---|---|---|
| **(a)** reprovar | `NODE_MODULES_BOUNDARY` (`node_modules/react-error-boundary` seguido de `/` ou do fim do texto) em `isForbiddenBoundaryModule`; 4 casos acusados no `REL-FIX-041 AC4` (`import()`, `import` estático, subcaminho com `./node_modules/…/dist/x.js`, condicional) e 1 caso limpo (`node_modules/react-error-boundary-x` e `node_modules/react`); uma frase no L11 e um termo em `L11_TERMS` | `+11 −3` (`P2a`) | N1 (sem a alternativa), N2 (sem o fim `/` ou fim do texto), N4 (só o nome exato, sem subcaminho), N5 (regra ancorada no início do texto), N6 (regra ancorada em `../`): todos 1/45 (não existem na base); termo do L11: 1/45; a varredura real segue verde | reprova o caminho em `import()`, `import` estático, `export … from`, `export *`, `import = require`, `require`, condicional, template e pedaços (sonda); **passam**: barra dupla, `/./`, `..` dobrado e barra invertida (resíduo, linha B-196); custo de D5 |
| **(b)** declarar | uma frase no L11 ("ficam fora, declarados") com o `import()` e o `import` estático desse caminho; 2 amostras limpas no `REL-FIX-088 AC3` (`l11`: `import()` e `import` estático; `l12`: condicional) e um termo em `L11_TERMS` | `+5 −2` (`P2b`) | N0 (aplicar a regra de D2 (a) ao código) e N0b (regra só para o caminho exato `../../../node_modules/react-error-boundary`): 1/45 cada, no `REL-FIX-088 AC3`; termo do L11: 1/45 | nenhuma forma passa a reprovar; o limite fica dito, e a regra, se for fechada depois, é obrigada a editar o L11 junto |

D2 (a) só reprova forma que de fato carrega o pacote: o caminho de `node_modules` até `react-error-boundary` (nome seguido de `/` ou do fim). `node_modules/react-error-boundary-x` e outro pacote passam (amostra limpa). Hoje o pacote não está instalado e não há caso real (0 arquivos).

### D3 — Ponto (3), o `String.raw` com escape (`OBS-RF101-01`)

| Opção | O que entra | numstat | Mutantes | Observação |
|---|---|---|---|---|
| **(a)** declarar e fixar | uma frase em "custos aceitos" do L11 (`String.raw` com escape é acusado, embora o texto em execução não seja o pacote), um termo em `L11_TERMS` e a amostra acusada `a42` ("custo aceito, L11") no `RF88_ARGS` | `+3 −2` (`P3`) | termo do L11: 1/45; ler o texto cru de template marcado: 1/45 (0/45 sem `a42`); R5: 0 → 1/45 (a `a42` é template sem substituição) | a frase é verdadeira por execução (acusado hoje; no Node o texto não é o pacote) |
| **(b)** declarar só no L11 | a frase e o termo | `+2 −2` (`P3b`) | termo do L11: 1/45; o mutante do texto cru de template marcado segue 0/45 | custo sem amostra que o fixe |
| (c) não declarar | nada | 0 | n/a | nenhuma frase é falsa hoje (o `@qa` já disse); o custo segue só neste registro |

### D4 — Juntar a B-189 nesta story, ou deixá-la como está

(a) **juntar**: `+5 −1` (`P189`, amostras `m5` a `m8` e o comentário de `m1` a `m4` reescrito para "só compila com um comentário que o cala: `// @ts-expect-error` com motivo passa no `eslint`, `// @ts-ignore` e `// @ts-nocheck` o `eslint` recusa"; quatro mutantes 0/45 → 1/45 cada); os trechos não se tocam com os de D1 a D3: o `numstat` de D4 soma exatamente (`+16 −4` = `+11 −3` de `D1b-D2b-D3a` mais `+5 −1`; `+22 −5` = `+17 −4` de `D1b-D2a-D3a` mais `+5 −1`); só as combinações de D1 a D3 dividem linhas do L11, de `RF88_ARGS` e de `L11_TERMS`. A linha B-189 é fechada no mesmo PR. (b) **deixar**: a B-189 segue aberta e independente. Sem decisão do `@sm`: custo e nenhuma colisão medidos.

### D5 — Só se D2 = (a): a regra com âncora ou sem

| Variante | numstat | O que a regra faz | O que fica |
|---|---|---|---|
| sem âncora (`P2a`; `NODE_MODULES_BOUNDARY` = `node_modules/react-error-boundary` e `/` ou fim) | `+11 −3` | acusa também `'../old_node_modules/react-error-boundary'` (1 problema; forma implausível) | declarar o custo no L11 com amostra acusada (`P2aU`, `+12 −3`, mutante N7 "com âncora" 1/45) |
| com âncora (`P2aA`; `(^\|/)node_modules/…`) | `+11 −3` | não acusa `old_node_modules/…` (0 problemas) | o mutante que tira a âncora (N3) segue **0/45 (vivo)**; uma amostra limpa `import('../old_node_modules/react-error-boundary')` o mata (`P2aA2`, `+12 −3`, N3 1/45) |

### D6 — Linhas novas do plano (B-195 em diante)

A B-195 (R2 e R5 vivos) entra **só se** D1 = (a). A B-196 (barra dupla, `/./`, `..` dobrado e barra invertida) entra **só se** D2 = (a). Com D1 = (b) e D2 = (b), nenhuma linha nova (nada com forma concreta sobra); com D1 = (c) os cinco mutantes seguem vivos e o registro é a própria decisão do `@po` na story, sem linha nova. Textos em "Textos para o plano". Não confirmado pelo `@sm`: se o `@po` preferir, no lugar da B-196 pode declarar as quatro formas no L11 com amostra limpa (custo: mais linhas e termos, não medido).

## Protótipos medidos

Pasta: `/tmp/claude-0/s/944647417887/scratchpad/sm-b161.0yjp6Z/proto/` (diffs sobre `bfd0709`; `git apply --check` verde na árvore do worktree, **sem aplicar**; a árvore ficou limpa). Cada diff e o arquivo candidato correspondente, com os SHA-256. "Arquivo": arquivo mais `guardrails-sem-import`, 45/45 em todos. Todos com 42 testes, nomes iguais e na mesma ordem da base, 0 `.skip(`, `.todo(` e `.only(`, 0 invisível (Cf, Zs fora de U+0020, CR).

| Candidato (diff) | Decisões que cobre | numstat | SHA-256 do arquivo candidato |
|---|---|---|---|
| `P1b-2amostras.diff` | D1 (a) | `+3 −1` | `c365cfbcdd0ebd16fce9bb2cb45a7208802fce1a422af28b432105664ce4285d` |
| `P1-4amostras.diff` | D1 (b) | `+5 −1` | `6f62eef4e389c42928b26837365a65b63c7d05b3db9ebc3b720ad1b5a86a9a71` |
| `P2a-reprovar.diff` | D2 (a), D5 sem âncora | `+11 −3` | `925e4bb34a60a4348a6e90026f29ebb7c0f5438fefb1b59d22c403bbe522b1ae` |
| `P2aU-sem-ancora-com-custo.diff` | D2 (a), D5 sem âncora, com amostra de custo | `+12 −3` | `efcd1af7017507f766e7ec652dc4f8efee58d4fc8956c45e8cf9ea1dc6625248` |
| `P2aA-reprovar-com-ancora.diff` | D2 (a), D5 com âncora | `+11 −3` | `8f64e297c97f2358c390dc4e63fabf1cc78ebe299b029509ee7072db122a6847` |
| `P2aA2-com-ancora-com-amostra-limpa.diff` | D2 (a), D5 com âncora e amostra limpa | `+12 −3` | `3538ca1988a749da60fe61eabee316b079827a1d89cf3de6a4297259bb7cc943` |
| `P2b-declarar.diff` | D2 (b) | `+5 −2` | `cfe1acccf67bcb96ad5cf0b332f9234d565f7d4c830cc1e80ae8b46e6f2e8a75` |
| `P3-declarar-com-a42.diff` | D3 (a) | `+3 −2` | `0935078756d92711dc6653543c8e0bba8bdf19e2ba52da67e2475301c1a67f52` |
| `P3b-declarar-sem-amostra.diff` | D3 (b) | `+2 −2` | `1102cf4569fa63fe75316467253639e8f35456ab7a4bf235a9e454b6ed4d5c84` |
| `P189-b189.diff` | D4 (a) | `+5 −1` | `49dd7dae79d854261ab0d9ac25bfff5b84631e74a30a52ebb1e652ef724c7446` |
| `minimo.diff` | D1 (a), D2 (b), D3 (a) | `+9 −3` | `cc89e68a187ed3bbb6c5ce0af2cc21c9178a657d1cb3171b3bf57d69f3b2b5fb` |
| `D1b-D2b-D3a-sem-B189.diff` | D1 (b), D2 (b), D3 (a) | `+11 −3` | `bc1312ae4f9a840f5e54f857c4569dc2b929aac00db68ada18fb2a0744e78290` |
| `D1b-D2a-D3a-sem-B189.diff` | D1 (b), D2 (a), D3 (a) | `+17 −4` | `505fd4911e2312e517db432e84b32c5a40bbbd9873f329d03f004a3a0fdcf446` |
| `tudo-B-declarar.diff` | D1 (b), D2 (b), D3 (a), D4 (a) | `+16 −4` | `54966e99e0891241cce524c48f4fd39a16effdd37c676dfce68a155ec49a31ad` |
| `tudo-A-reprovar.diff` | D1 (b), D2 (a), D3 (a), D4 (a) | `+22 −5` | `d313ce2efab3f4c8225cda79b916744b3289ebe8a53b92026929bc266dbc8da8` |

**Gate local completo** (da raiz da cópia, link temporário de `node_modules` só na cópia): `minimo`, `tudo-B-declarar` e `tudo-A-reprovar`: `npm run lint` exit 0, `npm run typecheck` exit 0, `npm test` **2786 testes, 2786 pass, 0 fail**, "Piso de cobertura: OK.", exit 0 (base `bfd0709` + 0), `npm run check:migrations` exit 0 ("Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)"). Os demais candidatos: só o arquivo (45/45); não rodei a suíte neles (nenhum tem teste novo, o número de `test(` é 42 em todos).

**Mutantes sobre os candidatos completos** (`tools/mutA.json`, `mutB.json`, `mutMin.json`; falhas/45): em `tudo-A-reprovar`: R1 a R8 todos 1/45; N1, N2, N4, N5, N6 e o termo do L11 de D2 (a): 1/45 cada; termo do L11 de D3 e mutante do texto cru de template marcado: 1/45; E1 a E4: 1/45 cada. Em `tudo-B-declarar`: R1 a R8 1/45; N0, N0b e o termo do L11 de D2 (b): 1/45; D3 e E1 a E4 como acima. Em `minimo`: R2 **0/45** (esperado: as duas amostras da linha não o matam), os outros sete R e todos os de D2 (b) e D3: 1/45. **Mutantes de stories anteriores** (`tools/mut-reg.json`, 15: os 11 da `REL-FIX-101`, `M5a`, `M5b`, `M5c`, `M6a`, `M6b`, `M6`, `M7a1`, `M7a2`, `M7b1`, `M7b2`, `M7c`, e os 4 da `REL-FIX-120`, `MA1` a `MA4`): **1/45 cada na base e em `tudo-A-reprovar`, `tudo-B-declarar` e `minimo`** (nenhum que morre na base vive na cabeça candidata).

Diferenças de forma do protótipo que o `@dev` ajusta (não são decisão): a numeração das amostras no `RF88_ARGS` do protótipo põe `a42` antes de `a38`; o `@dev` reordena. O texto das frases novas do L11 e dos comentários é o do protótipo e vale como proposta, o `@po` o fixa na decisão.

## Valor

Fecha, por amostra ou por declaração, três limites que hoje só existem no gate do `@qa`: o teste passa a morrer se alguém trocar a leitura do texto cozido por texto cru (R2 a R6), o pacote por `node_modules` fica reprovado ou dito no cabeçalho, e o custo do `String.raw` deixa de ser silencioso. Nenhum arquivo real muda de resultado (0 ocorrências do nome em `web/src`; varredura real verde nos candidatos).

## Comportamento esperado

Nenhuma mudança do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42; suíte igual à base do `main` no momento, **base + 0**; 2786 sobre `bfd0709`); ganha, conforme as decisões, amostras no `RF88_ARGS`, casos no `REL-FIX-041 AC4`, amostras no `REL-FIX-088 AC3`, trechos no L11 e termos em `L11_TERMS`.

## Critérios de Aceitação

Fixados pelo `@po` (D1 = b, D2 = a com âncora, D3 = a, D4 = juntar, D6 = B-196). Todos testáveis por comando; "arquivo" = `erros-nos-componentes.test.ts` mais `guardrails-sem-import.test.ts` com `node --experimental-strip-types --test` a partir de `web/` (45 testes); "mutante" = uma troca por vez, falhas/45.

- **AC1 (nenhum teste afrouxado).** `grep -c '^test('` do arquivo de teste **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(` novo; nenhuma asserção existente editada (só crescem listas: `RF88_ARGS`, `L11_TERMS`, os casos e as limpas do `REL-FIX-041 AC4`, as limpas do `REL-FIX-088 AC3`, as acusadas do `REL-FIX-089 AC1`; mudam comentários, o JSDoc e o corpo de `isForbiddenBoundaryModule`, e entra `NODE_MODULES_BOUNDARY`); `L11_TERMS` com os 20 trechos antigos e seus mínimos intactos, mais `pasta node_modules`, `template marcado` e `B-196` (mínimo 1 cada).
- **AC2 (arquivos reais).** `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) e `guardrails-sem-import` verdes; a única regra de `errorUseProblems` que muda é `isForbiddenBoundaryModule` (mais `NODE_MODULES_BOUNDARY`).
- **AC3 (gate).** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, suíte **base do `main` + 0** (2786 sobre `bfd0709`), "Piso de cobertura: OK.", `npm run check:migrations` verde. `git diff --name-only` contra a base: o arquivo de teste e a story (mais o plano no PR, pelo orquestrador).
- **AC4 (higiene).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (Cf, Zs fora de U+0020, CR); os escapes `\u{79}`, `y` e as barras invertidas da `l11` escritos como texto ASCII no fonte.
- **AC5 (D1, texto cru).** `a38` a `a41` no `RF88_ARGS`, cada uma com 1 `LOADER_ARGUMENT_PROBLEM` nos 7 chamadores e 0 problemas no verificador de `39552e2`; R1 a R8 morrem (1/45 cada, `REL-FIX-088 AC1`).
- **AC6 (D2 e D5, pacote por caminho de `node_modules`).** `NODE_MODULES_BOUNDARY` com âncora (início do texto ou `/`) e fim (`/` ou fim do texto); os 4 casos acusados `(B-161)` e as 2 limpas `(B-161)` no `REL-FIX-041 AC4`; N1 a N6 e N8 morrem (1/45 cada); a sonda de D2 dá o resultado da tabela "D1 a D6".
- **AC7 (D3, `String.raw`).** `a42` (custo aceito, L11) acusada nos 7 chamadores; a frase T2 no L11; T-raw e L-marcado morrem (1/45 cada).
- **AC8 (D4, B-189).** `m5` a `m8` no `REL-FIX-089 AC1` com 1 `LOADER_PROBLEM` cada; E1 a E4 vivos na base (0/45) e mortos na cabeça (1/45); o comentário de `m1` a `m8` é o T7; a linha B-189 do plano é fechada no mesmo PR.
- **AC9 (D6, resíduo B-196).** A frase T3 no L11 e a amostra limpa `l11` no `REL-FIX-088 AC3`; N9 a N12 e L-B196 morrem (1/45 cada); a linha B-196 entra no plano no mesmo PR.
- **AC10 (texto exato).** O arquivo final tem o SHA-256 `e187d99a0e868c48364326b513ead2bffe6b32e1bc5caf5df640817402b0fad4` sobre `bfd0709` (depois de rebase, o mesmo texto; o `@dev` refaz `numstat` e SHA-256); as frases T1 a T7 são reproduzidas pelo `@qa` por execução.
- **AC11 (mutantes das stories anteriores).** Os mutantes da lista "Mutantes das stories anteriores" dão na cabeça o mesmo resultado da base (nenhum que morre na base vive na cabeça).

## Decisão do `@po` (validação, 2026-12-15)

**Veredito: GO, 9/10. Status: Ready.** Executor `@dev`, gate `@qa`. Decisões tomadas com os critérios do orquestrador (podendo fechar barato, fecha; nenhum mutante que morre na base vive na cabeça; regra ou amostra nova não reprova forma válida e plausível sem declarar; o que não foi medido fica em "Não conferido do `@po`"). Tudo abaixo foi **medido pelo `@po`** em cópias `git archive` fora da árvore, em `/tmp/claude-0/s/944647417887/scratchpad/po-b161.gc1Coq/` (criada por `mktemp -d`): `base` (`bfd0709`), `fin` (`bfd0709` mais o patch), `pre088` (`39552e2`, o verificador de antes da `REL-FIX-088`), `plant` (plantio em `src/components/zzpo*/`), `repo` (clone local para gerar e aplicar o patch), `tools/` (scripts: `build.py`, `cases.py`, `probe-tail.ts`, `runall.sh`, `mut.py` (cópia do `@sm`), `mut-new.json`); `web/node_modules` só por link nas cópias; Node v22.23.5. Os relatos do `@sm` foram tratados como hipótese: cada número desta seção é saída de comando do `@po`.

### D1 a D6, com a medida que decidiu

| Decisão | Escolha | Medida |
|---|---|---|
| **D1** texto cru | **(b) quatro amostras** `a38` (cauda), `a39` (literal no condicional), `a40` (meio), `a41` (template sem substituição no condicional) | Na base, R2, R3, R4, R5, R6 e R8 vivem (0/45 cada) e R1 e R7 morrem (1/45); na cabeça, **R1 a R8 morrem (1/45 cada, `REL-FIX-088 AC1`)**. Custo: 4 linhas no `RF88_ARGS`, nenhum teste novo. As quatro dão 0 problemas nos 7 chamadores no verificador de `39552e2` (28 de 28) e 1 problema `LOADER_ARGUMENT_PROBLEM` cada na base e na cabeça (28 de 28): a frase "todas passavam no guardrail antes da REL-FIX-088" segue verdadeira. Com duas amostras (D1 a), R2 e R5 seguiriam vivos (medida do `@sm`, não refeita: a escolha (b) a torna sem efeito). |
| **D2** pacote por caminho de `node_modules` | **(a) reprovar**, com a âncora de D5 | Sonda `errorUseProblems` (`tools/cases.json`, base → cabeça): acusadas na cabeça (0 → 1 cada) `import()`, `require()`, `module.require()` de texto único, `import` estático, `export … from`, `export * from`, `import = require`, subcaminho `./node_modules/react-error-boundary/dist/x.js`, absoluto `/app/node_modules/…/index.js`, `file:///…/node_modules/…`, aninhado `node_modules/foo/node_modules/…` e `node_modules/…` no início do texto (motivo da `REL-FIX-041 AC4`); no condicional, na cauda de template e em template sem substituição no condicional (motivo `LOADER_ARGUMENT_PROBLEM`). **Falsos positivos medidos: nenhum.** Limpas na base e na cabeça (0 cada): `../old_node_modules/react-error-boundary`, `../my-node_modules/react-error-boundary`, `./node_modules_cache/react-error-boundary`, `node_modules/react-error-boundary-x`, `node_modules/react` no condicional, `node_modules/@acme/react-error-boundary`, `node_modules/react-error-boundary.js`, `./docs/node_modules.md` e `@/lib/node-modules`, e o caminho como texto fora do carregador (`{ p: '../node_modules/react-error-boundary' }`). Código real: `git grep -c node_modules bfd0709 -- web/src` sem resultado (0 arquivos); varredura real (`REL-FIX-027 AC8/AC10`) verde na cabeça. Toda forma acusada medida carrega o pacote proibido por caminho; o custo é de 9 linhas novas e 2 trocadas (`NODE_MODULES_BOUNDARY` com JSDoc, `isForbiddenBoundaryModule` e seu JSDoc, `NM`, 4 casos acusados e 2 limpos no `REL-FIX-041 AC4`), mais a frase do L11 e o termo. Fechar é barato e não acusa forma válida medida: fecha. |
| **D3** `String.raw` com escape | **(a) declarar no L11 e fixar com a amostra acusada `a42`** | `` import(String.raw`react-error-boundar\u{79}`) ``: 1 problema na base e na cabeça, 0 em `39552e2`; `node -e`: `` String.raw`react-error-boundar\u{79}` === "react-error-boundary" `` dá `false` e o mesmo texto em template comum dá `true`. O mutante T-raw (ler o texto cru do template marcado) vive na base (0/45) e morre com a `a42` (1/45). Custo: 1 linha de amostra, a frase e um termo. |
| **D4** juntar a B-189 | **(a) juntar** | E1 a E4 vivos na base (0/45 cada), mortos na cabeça (1/45 cada, `REL-FIX-089 AC1`); `m5` a `m8` dão 1 problema `LOADER_PROBLEM` cada (base e cabeça). A frase do comentário foi medida por plantio (abaixo). Custo: 4 linhas de amostra e 1 de comentário; nenhum trecho em comum com D1 a D3. |
| **D5** âncora | **com âncora**: `(^\|/)node_modules/react-error-boundary(/\|$)`, mais a amostra limpa `old_node_modules` | Sem âncora, `../old_node_modules/react-error-boundary` (caminho local válido, outra pasta) seria acusado; com âncora dá 0 (sonda). O mutante N3 (tirar a âncora) morre pela amostra limpa (1/45). |
| **D6** linhas novas | **B-195 não entra** (D1 = b, nada sobra do ponto (1)); **B-196 entra**, com forma concreta | Resíduo da regra de D2, medido na cabeça (0 problemas cada, igual à base): `node_modules//react-error-boundary`, `node_modules/./react-error-boundary`, `node_modules/x/../react-error-boundary` e o caminho com barra invertida. Declarados no L11 (trecho com `B-196`) e fixados pela amostra limpa `l11` do `REL-FIX-088 AC3`; N9 a N12 (cada normalização) morrem por ela (1/45 cada). O tipo de importação com esse caminho (`export type T = import('…/node_modules/react-error-boundary').ErrorBoundary`, 0 na base e na cabeça) é o "pacote em tipo de importação" já declarado no L11 (B-155). |

**Mudanças do `@po` sobre os protótipos do `@sm`** (todas medidas no `fin`): âncora na regra e a amostra limpa `old_node_modules` (D5); o JSDoc de `isForbiddenBoundaryModule` e o de `NODE_MODULES_BOUNDARY` dizem o que a regra casa e o que fica fora; o L11 diz por qual motivo o caminho reprova sozinho (`REL-FIX-041 AC4`) e declara o resíduo (B-196) com a amostra limpa `l11` (sem isso o L11 afirmaria mais do que a regra faz); a frase do `String.raw` entra na lista de custos com a gramática da lista; `a42` depois de `a41`; o comentário de `m1` a `m4` sem "só" (não medi todas as formas de calar o `tsc`).

### Plantio (cópia `plant` de `bfd0709`; `npx tsc --noEmit -p tsconfig.json` e `npx eslint` em `web/`)

| Forma | `tsc` | `eslint` | Varredura real na base | Varredura real com o patch |
|---|---|---|---|---|
| `import('../../../node_modules/react-error-boundary')` (`nm1`) | TS2307 | 0 | não acusada | acusada (`REL-FIX-041 AC4`) |
| `import { ErrorBoundary } from '../../../node_modules/react-error-boundary'` (`nm2`) | TS2307 | 0 | não acusada | acusada (`REL-FIX-041 AC4`) |
| `import(cond ? '../../../node_modules/react-error-boundary' : './nm1')` (`nm3`) | 0 | 0 | não acusada | acusada (`LOADER_ARGUMENT_PROBLEM`) |
| `require('../../../node_modules/react-error-boundary')` (`nm4`) | 0 | `@typescript-eslint/no-require-imports` | não acusada | acusada (`REL-FIX-041 AC4`) |
| `` import(`${''}react-error-boundar\u{79}`) `` (`p1`) e `import(cond ? 'react-error-boundary' : './nm1')` (`p2`) | 0 | 0 | acusadas | acusadas |
| `m1` a `m8` sem comentário | TS2364 nas 8 | 0 | n/a | n/a |
| `m1` a `m8` com `// @ts-expect-error alvo embrulhado de propósito` | 0 | 0 | n/a | n/a |
| `m1` a `m8` com `// @ts-expect-error` sem motivo, com `// @ts-ignore` ou com `// @ts-nocheck` no topo | 0 | `@typescript-eslint/ban-ts-comment` nas 24 | n/a | n/a |

Plantio removido depois; sem ele, o arquivo com o patch dá 42/42 na cópia `plant`.

### Patch exato

O `@dev` grava o bloco abaixo (da linha `diff --git` até a última, com uma quebra de linha no fim) e aplica com `git apply` na raiz. **SHA-256 do patch:** `eb61a99faf48ad5a2d56a5b3ffea2ecf7f5ebad34f2a58ba223c0c6c48910a8a`. **numstat:** `25 6 web/tests/unit/guardrails/erros-nos-componentes.test.ts`. **Arquivo resultante:** SHA-256 `e187d99a0e868c48364326b513ead2bffe6b32e1bc5caf5df640817402b0fad4`, **1990 linhas** (a base `bfd0709`: `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4`, 1971 linhas), **42 testes** (`grep -c '^test('`). `git apply --check` limpo num clone em `bfd0709`; aplicado, o arquivo é igual byte a byte ao `fin`. Cópia: `/tmp/claude-0/s/944647417887/scratchpad/po-b161.gc1Coq/REL-FIX-124.diff`. Se o `main` mudar o arquivo antes do merge, vale o mesmo texto depois do rebase, com o `numstat` e o SHA-256 refeitos pelo `@dev`.

````diff
diff --git a/web/tests/unit/guardrails/erros-nos-componentes.test.ts b/web/tests/unit/guardrails/erros-nos-componentes.test.ts
index 3c8f911..b1ddbc1 100644
--- a/web/tests/unit/guardrails/erros-nos-componentes.test.ts
+++ b/web/tests/unit/guardrails/erros-nos-componentes.test.ts
@@ -15,7 +15,7 @@
 // L8. Nome de fronteira (getDerivedStateFromError, componentDidCatch) ou o pacote react-error-boundary montados em tempo de execução (concatenação, variável não literal) ficam fora, como no L4; ler ou chamar esses nomes fora de chave de classe reprova também em uso legítimo (super.componentDidCatch), falha fechado (REL-FIX-041, decisão do @po).
 // L9. A REL-FIX-070 (B-96) fecha quatro formas; onde ampliar, regra por regra: (1) pacote proibido com o texto embrulhado ou carregado por require como membro, também com a chamada entre parênteses: ampliar a lista de embrulhos de unwrap (parênteses, as, satisfies, <T>, !) e o nome require em loaderCall; o pacote em si não se amplia, adotá-lo exige story com regra própria (L6); (2) parâmetro this na frente dos parâmetros das fronteiras de classe: realParameters (só o this sai); (3) uso do erro no valor padrão de um parâmetro: nada a ampliar, a leitura das fronteiras (classe e Next) é da função inteira, menos nó de tipo (typeOnly, TEST-RF70-02: anotação de parâmetro ou de retorno, typeof, genérico, assinatura em tipo literal, como reset: (error?: Error) => void, não é uso, porque tipo não existe em execução); expressão dentro de as, satisfies e <T>, a classe em extends e a instanciação f<T> continuam lidas; (4) chave error repetida no padrão da fronteira do Next: todo elemento error é vigiado, e a chave computada sem nome de texto falha fechado (L10). Os usos permitidos continuam sendo B1 a B3 e a lista ERROR_CONSUMERS (U5). Continuam fora: nome ou pacote montado em tempo de execução (L8) e qualquer valor dinâmico.
 // L10. A REL-FIX-083 (B-119) fecha três formas; onde ampliar, regra por regra: (1) chave computada sem nome de texto no padrão da fronteira do Next ([('error')], ['error' as const], ['err' + 'or'], [K]) falha fechado com NEXT_COMPUTED_KEY_PROBLEM, sem adivinhar o nome: staticName continua lendo só literal de texto; custo aceito: chave montada de outro nome (['re' + 'set']) também reprova; (2) carregador de módulo por apelido falha fechado com LOADER_PROBLEM: require (identificador ou literal de texto) fora de posição de nome e fora da chamada direta (subindo parênteses, as, satisfies, <T> e !), createRequire (identificador ou literal de texto) em qualquer posição, module.require como valor (receptor por unwrap), a propriedade require desestruturada em declaração e em atribuição (const { require: r } = module, ({ require: r } = module), for ({ require: r } of …); na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, as, satisfies, <T> e ! (REL-FIX-120, B-148: o alvo embrulhado também reprova), array, espalhamento de array ou de objeto e objetos aninhados) e require ou import com argumento espalhado; custos aceitos: typeof require, require.resolve, chave de objeto createRequire, o literal de texto require ou createRequire fora de posição de nome (x['require']), desestruturar a propriedade require de qualquer objeto, em declaração ou atribuição (function Field({ require: isRequired }), const { require: r } = rules), a ligação chamada require (const { require } = props) e o nome require em assinatura de método em tipo (interface e tipo literal), acessor (get require(), set require(v)) e membro de enum, porque a regra não lê de onde vem o valor: ler só module deixaria passar const m = module; const { require: r } = m, e isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve) (REL-FIX-089, B-130); ampliar a lista de embrulhos em directCallee ou o receptor module; ficam fora, declarados: .require como valor em outro receptor (process.mainModule.require, Module.prototype.require.call), o apelido de module (REL-FIX-116, B-173: const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome), o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error (ou typeof info, typeof error.name) como anotação inteira de parâmetro ou de retorno e o predicado error is Error passam (R-L15, R-L18), porque typeOnly pula esses nós de tipo; mudar typeOnly exige manter RF83_LEGIT limpo.
-// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')), o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`) e o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary'), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-156), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-155), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-155), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
+// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele, ou o caminho até ele por uma pasta node_modules, como ../../../node_modules/react-error-boundary, que sozinho no import estático ou no literal do carregador reprova pela REL-FIX-041 AC4; REL-FIX-124, B-161) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')), o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`), o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary') e o template marcado, lido pelo texto cozido (String.raw`react-error-boundar\u{79}` reprova, embora o texto em execução, com a barra invertida, não seja o pacote; REL-FIX-124, B-161), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-156), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-155), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-155), o caminho de node_modules fora da forma simples (node_modules//react-error-boundary, node_modules/./react-error-boundary, node_modules/x/../react-error-boundary ou com barra invertida; B-196), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
 import assert from 'node:assert/strict'
 import { readdirSync, readFileSync, statSync } from 'node:fs'
 import { relative, resolve } from 'node:path'
@@ -176,8 +176,10 @@ const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige
 const FORBIDDEN_BOUNDARY_MODULE = 'react-error-boundary'
 /** REL-FIX-041 AC2 (D2): motivo do nome de fronteira fora de chave de método ou propriedade de classe. */
 const BOUNDARY_NAME_PROBLEM = 'nome de fronteira (getDerivedStateFromError, componentDidCatch) fora de chave de método ou propriedade de classe'
-/** REL-FIX-041 AC4 (D3): o pacote proibido ou qualquer subcaminho dele. */
-const isForbiddenBoundaryModule = (spec: string) => spec === FORBIDDEN_BOUNDARY_MODULE || spec.startsWith(`${FORBIDDEN_BOUNDARY_MODULE}/`)
+/** REL-FIX-124 (B-161): o pacote proibido (ou subcaminho dele) logo depois de uma pasta node_modules, no início do texto ou depois de /; não casam o nome vizinho (node_modules/react-error-boundary-x) nem pasta de outro nome (old_node_modules/react-error-boundary); fora: barra dupla, /./, .. e barra invertida (L11, B-196). */
+const NODE_MODULES_BOUNDARY = new RegExp(`(^|/)node_modules/${FORBIDDEN_BOUNDARY_MODULE}(/|$)`)
+/** REL-FIX-041 AC4 (D3): o pacote proibido ou qualquer subcaminho dele; REL-FIX-124 (B-161): também pelo caminho de node_modules (NODE_MODULES_BOUNDARY). */
+const isForbiddenBoundaryModule = (spec: string) => spec === FORBIDDEN_BOUNDARY_MODULE || spec.startsWith(`${FORBIDDEN_BOUNDARY_MODULE}/`) || NODE_MODULES_BOUNDARY.test(spec)
 /** AC22 (b): membros de Promise que não podem ser desestruturados. */
 const PROMISE_MEMBERS = new Set(['catch', 'then', 'allSettled'])
 
@@ -1385,6 +1387,7 @@ test('REL-FIX-041 AC3: o 2º parâmetro de componentDidCatch é variável de err
 
 test('REL-FIX-041 AC4: react-error-boundary em toda forma de import, também por subcaminho', () => {
   const sub = 'react-error-boundary/dist/x'
+  const NM = '../../../node_modules/react-error-boundary'
   const cases: Array<[string, string, string]> = [
     ['export { ErrorBoundary } from (burla 4)', RF41_MODULE, "export { ErrorBoundary } from 'react-error-boundary'\n"],
     ['export * from', RF41_MODULE, "export * from 'react-error-boundary'\n"],
@@ -1397,6 +1400,10 @@ test('REL-FIX-041 AC4: react-error-boundary em toda forma de import, também por
     ['import() de subcaminho', RF41_MODULE, `export const m = import('${sub}')\n`],
     ['require de subcaminho', RF41_MODULE, `export const m = require('${sub}')\n`],
     ['import = require de subcaminho', RF41_MODULE, `import EB = require('${sub}')\nexport default EB\n`],
+    ['import() por caminho de node_modules (B-161)', RF41_MODULE, `export const m = import('${NM}')\n`],
+    ['import estático por caminho de node_modules (B-161)', RF41_MODULE, `import { ErrorBoundary } from '${NM}'\nexport { ErrorBoundary }\n`],
+    ['import() de subcaminho por caminho de node_modules (B-161)', RF41_MODULE, "export const m = import('./node_modules/react-error-boundary/dist/x.js')\n"],
+    ['import() com o caminho de node_modules no condicional (B-161)', RF41_MODULE, `export const m = import(cond ? '${NM}' : './x')\n`],
   ]
   assertAccused(cases, FORBIDDEN_BOUNDARY_MODULE)
   assertClean([
@@ -1405,6 +1412,8 @@ test('REL-FIX-041 AC4: react-error-boundary em toda forma de import, também por
     ['fonte real de FreeDashboard.tsx', 'src/components/ferramentas/lab-free/FreeDashboard.tsx', read('src/components/ferramentas/lab-free/FreeDashboard.tsx')],
     ['outro pacote com prefixo parecido', RF41_MODULE, "import x from 'react-error-boundary-x'\nexport { x }\nexport const m = import('react-error-boundary-x')\n"],
     ['o nome do pacote como valor de propriedade', RF41_MODULE, "export const o = { lib: 'react-error-boundary' }\n"],
+    ['pasta de outro nome terminado em node_modules (B-161)', RF41_MODULE, "export const m = import('../old_node_modules/react-error-boundary')\n"],
+    ['outro pacote por caminho de node_modules, com prefixo parecido ou não (B-161)', RF41_MODULE, "export const m = import('../../../node_modules/react-error-boundary-x')\nexport const n = import(cond ? '../../../node_modules/react' : './x')\n"],
   ])
 })
 
@@ -1772,7 +1781,7 @@ test('REL-FIX-083 AC4: o comentário de limites diz onde ampliar as três formas
 const RF88_PKG = "'react-error-boundary'"
 /** Chamadores carregadores (o texto antes do parêntese): loaderCall, depois dos embrulhos de unwrap. */
 const RF88_CALLEES = ['import', 'require', 'module.require', '(require)', 'x.require', 'require?.', 'module.require?.'] as const
-/** Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º); todas passavam no guardrail antes da REL-FIX-088 (a1 a a33: a coluna "hoje" da REL-FIX-088; a34 a a37: REL-FIX-101). */
+/** Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º); todas passavam no guardrail antes da REL-FIX-088 (a1 a a33: a coluna "hoje" da REL-FIX-088; a34 a a37: REL-FIX-101; a38 a a42: REL-FIX-124, B-161). */
 const RF88_ARGS: ReadonlyArray<[string, string]> = [
   ['a1 condicional com true', `true ? ${RF88_PKG} : './x'`],
   ['a2 condicional com false', `false ? './x' : ${RF88_PKG}`],
@@ -1811,6 +1820,11 @@ const RF88_ARGS: ReadonlyArray<[string, string]> = [
   ['a35 condicional e um 2º argumento', `cond ? ${RF88_PKG} : './x', {}`],
   ['a36 pacote como pedaço de caminho local, em template (custo aceito, L11)', "`./${'react-error-boundary'}-docs`"],
   ['a37 pacote como pedaço de caminho local, em concatenação (custo aceito, L11)', `'./x/' + ${RF88_PKG}`],
+  ['a38 cauda de template com o y escrito como escape', "`${''}react-error-boundar\\u{79}`"],
+  ['a39 literal de texto com o y escrito como escape, no condicional', "cond ? 'react-error-boundar\\u0079' : './x'"],
+  ['a40 meio de template com o y escrito como escape', "`${''}react-error-boundar\\u{79}${''}`"],
+  ['a41 template sem substituição com o y escrito como escape, no condicional', "cond ? `react-error-boundar\\u{79}` : './x'"],
+  ['a42 template marcado com o y escrito como escape (custo aceito, L11)', "String.raw`react-error-boundar\\u{79}`"],
 ]
 const rf88 = (callee: string, arg: string) => `export const m = ${callee}(${arg})\n`
 
@@ -1858,6 +1872,7 @@ test('REL-FIX-088 AC3: os limites declarados no L11 seguem passando (se algum pa
     ['l8 o nome em texto JSX (B-155)', 'src/components/x/reexporta.tsx', 'export const m = import(String((<>react-error-boundary</>).props.children))\n'],
     ['l9 o pacote em enum declarado antes', RF41_MODULE, `enum E { P = ${RF88_PKG} }\nexport const m = import(E.P)\n`],
     ['l10 o pacote em objeto declarado antes', RF41_MODULE, `const o = { p: ${RF88_PKG} }\nexport const m = import(o.p)\n`],
+    ['l11 o caminho de node_modules fora da forma simples (B-196)', RF41_MODULE, "export const a = import('../../../node_modules//react-error-boundary')\nexport const b = import('../../../node_modules/./react-error-boundary')\nexport const c = import('../../../node_modules/x/../react-error-boundary')\nexport const d = import('..\\\\..\\\\..\\\\node_modules\\\\react-error-boundary')\n"],
   ])
 })
 
@@ -1871,7 +1886,7 @@ test('REL-FIX-088 AC4: o comentário de limites diz o que a REL-FIX-088 fecha e
   // Cada trecho, ao menos tantas vezes quanto o L11 traz hoje: tirar uma de várias ocorrências não pode deixar o teste verde.
   const L11_TERMS: ReadonlyArray<[string, number]> = [['REL-FIX-088', 1], ['B-128', 1], ['L9', 1], ['LOADER_ARGUMENT_PROBLEM', 2], ['loaded', 1], ['loaderCall', 1],
     ['REL-FIX-041 AC4', 1], ['REL-FIX-070 AC5', 1], ['ajudante', 1], ['tipo de importação', 1], ['2º argumento', 1], ['L8', 1], ['import(import(pacote))', 1],
-    ['pedaço de template', 1], ['expressão regular', 1], ['texto JSX', 1], ['fora do 1º argumento', 1], ['B-155', 2], ['B-156', 1], ['caminho local', 1]]
+    ['pedaço de template', 1], ['expressão regular', 1], ['texto JSX', 1], ['fora do 1º argumento', 1], ['B-155', 2], ['B-156', 1], ['caminho local', 1], ['pasta node_modules', 1], ['template marcado', 1], ['B-196', 1]]
   for (const [term, min] of L11_TERMS) {
     const found = l11.split(term).length - 1
     assert.ok(found >= min, `L11 com "${term}" ${found} vez(es); o mínimo é ${min}`)
@@ -1914,11 +1929,15 @@ test('REL-FIX-089 AC1: o carregador por apelido falha fechado também na chave d
     ['4a ({ ...{ require: box.r } } = module)', RF41_MODULE, `${RF89_BOX};({ ...{ require: box.r } } = module)\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['4b for ({ ...{ require: box.r } } of [module])', RF41_MODULE, `${RF89_BOX}for ({ ...{ require: box.r } } of [module]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['4c [{ ...{ ...{ require: box.r } } }] = [module]', RF41_MODULE, `${RF89_BOX};[{ ...{ ...{ require: box.r } } }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
-    // m1 a m4: o alvo embrulhado em as, satisfies, ! ou <T> (o tsc recusa, TS2364; só com // @ts-expect-error compila) é acusado como as irmãs 3a a 3f (B-148).
+    // m1 a m4: o alvo embrulhado em as, satisfies, ! ou <T> (o tsc recusa, TS2364; // @ts-expect-error com motivo cala o tsc e passa no eslint; // @ts-ignore e // @ts-nocheck também calam o tsc, mas o eslint os recusa) é acusado como as irmãs 3a a 3f (B-148); m5 a m8: o embrulho acima do array ou do objeto aninhado, não colado no objeto literal (B-189).
     ['m1 [{ require: box.r } as never] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } as never] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['m2 [{ require: box.r } satisfies object] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } satisfies object] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['m3 [{ require: box.r }!] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }!] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['m4 [<never>{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[<never>{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m5 ([{ require: box.r }] as never) = [module]', RF41_MODULE, `${RF89_BOX};([{ require: box.r }] as never) = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m6 [{ require: box.r }]! = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }]! = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m7 ({ a: { require: box.r } } satisfies object) = { a: module }', RF41_MODULE, `${RF89_BOX};({ a: { require: box.r } } satisfies object) = { a: module }\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m8 (<never>[{ require: box.r }]) = [module]', RF41_MODULE, `${RF89_BOX};(<never>[{ require: box.r }]) = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
   ], LOADER_PROBLEM)
 })
 
````

### Texto exato dos comentários que mudam, frase por frase

O texto está no patch; esta tabela diz qual medida confirma cada frase (sonda = `errorUseProblems` sobre `tools/cases.json`, na cópia `fin`; "base" = a mesma sonda em `bfd0709`).

| # | Onde | Frase (literal do patch) | Verdade conferida por |
|---|---|---|---|
| T1 | L11, abertura | `react-error-boundary (ou subcaminho dele, ou o caminho até ele por uma pasta node_modules, como ../../../node_modules/react-error-boundary, que sozinho no import estático ou no literal do carregador reprova pela REL-FIX-041 AC4; REL-FIX-124, B-161)` | sonda: o caminho no `import` estático e como literal sozinho de `import()`, `require()` e `module.require()` dá 1 problema com o motivo da `REL-FIX-041 AC4` (`react-error-boundary por import de subcaminho, reexport, import() ou require`); dentro de expressão no 1º argumento (condicional, cauda de template, template sem substituição no condicional) dá 1 `LOADER_ARGUMENT_PROBLEM`; base: 0 em todas |
| T2 | L11, custos aceitos | `` o template cuja cabeça é o pacote mas que monta outro nome (…), o pacote como pedaço de um caminho local (…) e o template marcado, lido pelo texto cozido (String.raw`react-error-boundar\u{79}` reprova, embora o texto em execução, com a barra invertida, não seja o pacote; REL-FIX-124, B-161) `` | sonda: 1 problema na base e na cabeça; `node -e`: o `String.raw` dá `false` contra o nome do pacote, o template comum dá `true`; a troca de "e o pacote como pedaço" por ", o pacote como pedaço" só mexe na gramática da lista (os trechos `caminho local` e `pedaço de template` seguem contados) |
| T3 | L11, ficam fora | `o caminho de node_modules fora da forma simples (node_modules//react-error-boundary, node_modules/./react-error-boundary, node_modules/x/../react-error-boundary ou com barra invertida; B-196)` | sonda: 0 problemas nas quatro formas, na base e na cabeça; amostra limpa `l11` (45/45) |
| T4 | JSDoc de `NODE_MODULES_BOUNDARY` | `REL-FIX-124 (B-161): o pacote proibido (ou subcaminho dele) logo depois de uma pasta node_modules, no início do texto ou depois de /; não casam o nome vizinho (node_modules/react-error-boundary-x) nem pasta de outro nome (old_node_modules/react-error-boundary); fora: barra dupla, /./, .. e barra invertida (L11, B-196).` | sonda: `node_modules/react-error-boundary` no início do texto acusado; subcaminho acusado; `react-error-boundary-x` e `old_node_modules` limpos; resíduo limpo; N2, N3, N4, N5 e N6 morrem |
| T5 | JSDoc de `isForbiddenBoundaryModule` | `REL-FIX-041 AC4 (D3): o pacote proibido ou qualquer subcaminho dele; REL-FIX-124 (B-161): também pelo caminho de node_modules (NODE_MODULES_BOUNDARY).` | leitura do código (a função tem as três alternativas); N1 morre |
| T6 | comentário do `RF88_ARGS` | `… a34 a a37: REL-FIX-101; a38 a a42: REL-FIX-124, B-161). */` (com o "todas passavam no guardrail antes da REL-FIX-088" já existente) | sonda em `39552e2`: `a38` a `a42` nos 7 chamadores dão 0 problemas (35 de 35); na base e na cabeça, 1 `LOADER_ARGUMENT_PROBLEM` cada (35 de 35) |
| T7 | comentário de `m1` a `m8` | `// m1 a m4: o alvo embrulhado em as, satisfies, ! ou <T> (o tsc recusa, TS2364; // @ts-expect-error com motivo cala o tsc e passa no eslint; // @ts-ignore e // @ts-nocheck também calam o tsc, mas o eslint os recusa) é acusado como as irmãs 3a a 3f (B-148); m5 a m8: o embrulho acima do array ou do objeto aninhado, não colado no objeto literal (B-189).` | plantio: TS2364 nas 8 formas sem comentário; `tsc` 0 com `// @ts-expect-error` com motivo, sem motivo, `// @ts-ignore` e `// @ts-nocheck`; `eslint` 0 só com o `expect-error` com motivo, `ban-ts-comment` nas outras; `m5` a `m8` são `([{…}] as never)`, `[{…}]!`, `({ a: {…} } satisfies object)` e `(<never>[{…}])` (o embrulho acima do array ou do objeto que contém o alvo) |

Os nomes das amostras novas (`a38` a `a42`, os casos `(B-161)` do `REL-FIX-041 AC4`, `l11`, `m5` a `m8`) descrevem a forma; cada um foi conferido na sonda.

### Mutantes para o `@dev` e o `@qa` (lista fechada, medida pelo `@po`)

Arquivo mais `guardrails-sem-import` (45 testes), uma troca por vez, falhas/45, arquivo restaurado e SHA-256 conferido no fim de cada lote (`tools/runall.sh`). Base = `bfd0709`; cabeça = `bfd0709` mais o patch. Quem mata = o teste que falha (não medi qual amostra sozinha mata cada mutante). Fontes das trocas: `tools/mut-new.json` (R, T, E, N, L, desta story; R1 a R8, T-raw e E1 a E4 copiados das listas do `@sm`, `mutA.json` e `mut189.json`, com ids renomeados), e, para as stories anteriores, os scripts originais: `sm-b161.0yjp6Z/tools/mut-reg.json` (`REL-FIX-101` e `MA1` a `MA4`), `po-b141-tools/mut.py` (`REL-FIX-106`), `po-b173/tools/mut.py` (`REL-FIX-116`), `po-b148/tools/mut.py` (`REL-FIX-120`), todos em `/tmp/claude-0/s/944647417887/scratchpad/`.

#### Desta story

| Id | Troca | Base | Cabeça | Quem mata na cabeça |
|---|---|---|---|---|
| R1 | `rawText` só na cabeça do template, em `isForbiddenBoundaryModule(part.text)` | 1/45 | 1/45 | `REL-FIX-088 AC1` |
| R2 | `rawText` só no meio do template | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| R3 | `rawText` só na cauda do template | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| R4 | `rawText` no meio e na cauda (o "Q8" do gate da 101) | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| R5 | `rawText` só no template sem substituição | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| R6 | literal de texto lido por `getText()` sem as aspas (o "Q9" do gate da 101) | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| R7 | `rawText` em todo template (o `M5a` da 101) | 1/45 | 1/45 | `REL-FIX-088 AC1` |
| R8 | literal por `getText()` e `rawText` em template sem substituição, meio e cauda | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| T-raw | template marcado lido pelo texto cru | **0/45** | 1/45 | `REL-FIX-088 AC1` |
| E1 a E4 | `as`, `satisfies`, `<T>` ou `!` aceito na subida de `assignmentTarget` só quando o nó é o próprio objeto literal (um por embrulho) | **0/45 cada** | 1/45 cada | `REL-FIX-089 AC1` (por leitura: `m5` a `m8`) |
| N1 | sem ` \|\| NODE_MODULES_BOUNDARY.test(spec)` | não se aplica | 1/45 | `REL-FIX-041 AC4` |
| N2 | a expressão regular sem o fim `(/\|$)` | não se aplica | 1/45 | `REL-FIX-041 AC4` (por leitura: limpa `react-error-boundary-x`) |
| N3 | sem a âncora `(^\|/)` | não se aplica | 1/45 | `REL-FIX-041 AC4` (por leitura: limpa `old_node_modules`) |
| N4 | o fim só `$` (sem subcaminho) | não se aplica | 1/45 | `REL-FIX-041 AC4` (por leitura: `./node_modules/…/dist/x.js`) |
| N5 | a âncora só `^` | não se aplica | 1/45 | `REL-FIX-041 AC4` |
| N6 | a âncora `(^\|\.\./)` | não se aplica | 1/45 | `REL-FIX-041 AC4` (por leitura: `./node_modules/…`) |
| N8 | a regra de `:377` (expressão no argumento) com o teste antigo (nome ou subcaminho, sem `node_modules`) | 0/45 (na base é o próprio código, equivalente) | 1/45 | `REL-FIX-041 AC4` (por leitura: o condicional) |
| N9 | barra invertida trocada por `/` antes do teste | não se aplica | 1/45 | `REL-FIX-088 AC3` (por leitura: `l11`) |
| N10 | barras repetidas reduzidas antes do teste | não se aplica | 1/45 | `REL-FIX-088 AC3` (por leitura: `l11`) |
| N11 | `/./` reduzido antes do teste | não se aplica | 1/45 | `REL-FIX-088 AC3` (por leitura: `l11`) |
| N12 | `/x/../` reduzido antes do teste | não se aplica | 1/45 | `REL-FIX-088 AC3` (por leitura: `l11`) |
| L-pasta, L-marcado, L-B196 | último caractere de `pasta node_modules`, `template marcado` ou `B-196` no L11 trocado por `#` | não se aplica | 1/45 cada | `REL-FIX-088 AC4` |

#### Das stories anteriores do mesmo arquivo (mesmos scripts, base e cabeça)

| Story | Ids | Base | Cabeça |
|---|---|---|---|
| `REL-FIX-101` (B-139) | M5a, M5b, M5c, M6a, M6b (`REL-FIX-088 AC1`); M6, M7a1, M7a2, M7b1, M7b2, M7c (`REL-FIX-088 AC4`) | 1/45 cada | 1/45 cada |
| `REL-FIX-106` (B-141) | M2a, M2b, M2c, M4a, M4b (`REL-FIX-089 AC4`); M3b (`REL-FIX-089 AC1`) | 1/45 cada | 1/45 cada |
| `REL-FIX-106` | M3a | não se aplica (o trecho mudou na `REL-FIX-120`; a mesma troca no código de hoje é a Q12) | não se aplica |
| `REL-FIX-106` | Mi (sem `initializer === top` na propriedade) | 0/45 (equivalente por leitura, já registrado) | 0/45 |
| `REL-FIX-116` (B-173) | MB1, MB3, MB4 (`REL-FIX-089 AC4`); MB2, MB5, MB6, MB7 (`REL-FIX-089 AC3`) | 1/45 cada | 1/45 cada |
| `REL-FIX-120` (B-148) | Q9, Q10, Q10b, Q12, Q13, Q14, Q17 (`REL-FIX-089 AC1`); Q16, Q18 (`REL-FIX-089 AC3`); MA1 a MA4 (`REL-FIX-089 AC1`); MA5, MA6 (`REL-FIX-089 AC4`) | 1/45 cada | 1/45 cada |
| `REL-FIX-120` | Q11 | 3/45 | 3/45 |
| `REL-FIX-120` | Q15 | 2/45 | 2/45 |
| `REL-FIX-120` | Q1 (equivalente por leitura, já registrado) | 0/45 | 0/45 |

**Nenhum mutante que morre na base vive na cabeça** (44 ids das stories anteriores, 48 execuções por árvore porque MA1 a MA4 rodam pelos dois scripts, mesmo resultado nas duas árvores; sem mutante, 45/45 nas duas). Os SHA-256 do arquivo depois de cada lote: `ef4543c9…` na base e `e187d99a…` na cabeça (restaurados).

### Gate local do `@po` (cópia `gate`: `git archive bfd0709` mais `git apply` do patch; `node_modules` por link)

`npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` **2786 tests, 2786 pass, 0 fail**, "Piso de cobertura: OK.", exit 0; `npm run check:migrations` exit 0 ("Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)"). Na cópia `base` (sem patch), `npm test` 2786/2786: **base + 0**. Arquivo mais `guardrails-sem-import`: 45/45 na cabeça. Os 42 nomes de `test(` iguais e na mesma ordem (`diff` vazio); 0 `.skip(`, `.todo(`, `.only(` nas duas; 0 invisível (Cf, Zs fora de U+0020, CR) no arquivo final e no patch.

### Regra de parada do gate do `@qa`

1. **A varredura é declarada não exaustiva.** A união medida pelo `@po` é: (a) as 69 fontes de `tools/cases.json` (o caminho por `node_modules` em 15 formas acusadas, 9 formas válidas ou vizinhas limpas, as 4 do resíduo B-196 e o tipo de importação, o `String.raw` com escape, `a38` a `a42` nos 7 chamadores e `m5` a `m8`), cada uma em `bfd0709`, na cabeça e em `39552e2`; (b) os 27 mutantes desta story e os 44 das stories anteriores, listados acima; (c) o plantio (`nm1` a `nm4`, `p1`, `p2`; `m1` a `m8` em 5 variantes de comentário) com `tsc`, `eslint` e varredura real; (d) o gate local acima.
2. **Achado low fora da união** (forma nova, mutante novo, frase que poderia ser mais precisa sem ser falsa) **vira linha nova no plano**, com forma concreta, **sem reabrir a story** e sem mudar o veredito.
3. **FAIL só para:** (i) caso novo errado (uma amostra ou caso do patch com resultado diferente do escrito aqui); (ii) comentário falso (uma frase T1 a T7 que uma execução contradiga); (iii) mutante que morre na base e vive na cabeça; (iv) forma válida e plausível reprovada pela regra nova sem declaração.

### Textos para o plano, fixados pelo `@po`

Uma linha física cada, 7 barras, 6 colunas (conferido por script: `count('|') == 7`); o orquestrador troca `{PR}`, `{merge}` e `{CI}`. A linha B-161 substitui a atual (`:211`), a B-189 substitui a atual (`:236`), ambas com o texto original preservado depois de "Texto original da linha:"; a B-196 é nova. **A B-195 não entra** (D1 = b: nada sobra do ponto (1)). O número B-196 está dentro do patch (L11, JSDoc de `NODE_MODULES_BOUNDARY`, amostra `l11` e termo de `L11_TERMS`): se o orquestrador precisar de outro número, troca nos quatro lugares e o `@dev` refaz SHA-256 e mutante L-B196.

```text
| B-161 | **Implementada pela REL-FIX-124 (decisão do `@po`: fechar os três pontos; (1) quatro amostras acusadas `a38` a `a41`, (2) reprovar o pacote por caminho de uma pasta `node_modules` com regra ancorada, (3) declarar o custo do `String.raw` no L11 com a amostra `a42`; a B-189 entrou na mesma story)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-124`, GO do `@po`; só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e a story mudam, `web/src` sem diff, nenhum teste novo (arquivo 42 testes, suíte igual à base do `main` mais 0; 2786 sobre `bfd0709`); patch fixado na story, numstat `25 6`, SHA-256 do arquivo final `e187d99a0e868c48364326b513ead2bffe6b32e1bc5caf5df640817402b0fad4` sobre `bfd0709`; medido pelo `@po` em cópias `git archive` (arquivo mais `guardrails-sem-import`, 45 testes): os seis mutantes de texto cru que vivem na base (meio, cauda, meio e cauda, template sem substituição, literal de texto e a soma; 0/45 cada) morrem na cabeça (1/45 cada), e os dois que já morriam seguem mortos; a regra nova acusa o caminho até o pacote por uma pasta `node_modules` no `import()`, `require()`, `module.require()`, `import` estático, `export … from`, `export * from`, `import = require`, condicional e template, e não acusa `old_node_modules/…`, `node_modules/react-error-boundary-x`, outro pacote, pacote com escopo nem `react-error-boundary.js`; barra dupla, `/./`, `..` dobrado e barra invertida passam, declarados no L11 com amostra limpa (linha B-196); o `typecheck` só barra o `import()` de texto único e o `import` estático desse caminho (TS2307, com o pacote ausente), não o condicional, e o `require()` é recusado pelo `eslint` (`no-require-imports`); a varredura real passa a acusar as quatro formas plantadas; nenhum mutante das `REL-FIX-101`, `106`, `116` e `120` que morre na base vive na cabeça). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-101` (B-139), só teste, achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-101-guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.yml`), medidos em cópia `git archive` de `ffd5eec` (arquivo mais `guardrails-sem-import`, 45 testes): (1) TEST-RF101-01: dois mutantes da regra da `REL-FIX-088` fora da tabela ficam vivos (0/45 cada), ler o texto cru (`rawText`) no meio e na cauda do template e ler o texto cru do literal de texto (`getText` sem as aspas); a `a34` só cobre a cabeça; testemunhas `` import(`${''}react-error-boundar\u{79}`) `` e `import(cond ? 'react-error-boundar\u0079' : './x')`, plantadas em `src/components/zz/` com `tsc` sem erro e `eslint` 0, acusadas hoje pela varredura real; (2) TEST-RF101-02: o pacote por caminho de `node_modules` (`import('../../../node_modules/react-error-boundary')`, o `import` estático do mesmo caminho e o caminho num condicional) passa em `errorUseProblems` e na varredura real, porque `isForbiddenBoundaryModule` só aceita o nome e o nome com subcaminho; hoje o `typecheck` barra com TS2307 enquanto o pacote não está instalado; igual em `d7eba56`; (3) OBS-RF101-01: `` import(String.raw`react-error-boundar\u{79}`) `` é acusado, embora o texto em execução não seja o pacote (a regra lê o texto cozido); custo inofensivo, não listado no L11. Nenhum caso no código de hoje (o nome em 0 arquivos de `web/src`). Conserto candidato: (1) duas amostras em `RF88_ARGS` (escape na cauda do template e escape num literal de texto do condicional); (2) reprovar especificador que contenha `node_modules/react-error-boundary` ou declarar no L11; (3) declarar o custo no L11. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-139 (REL-FIX-101) | 0,05 d (palpite, não medido) | os dois mutantes de texto cru morrem no `REL-FIX-088 AC1`; o caminho por `node_modules` reprova com motivo próprio ou fica declarado no L11; o custo do `String.raw` declarado; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```text
| B-189 | **Implementada pela REL-FIX-124, junto com a B-161 (decisão do `@po` na story: juntar)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-124`, GO do `@po`; amostras `m5` a `m8` no `REL-FIX-089 AC1`, um embrulho cada acima do array ou do objeto aninhado: os quatro mutantes do embrulho só colado no objeto literal, vivos na base (0/45 cada), morrem na cabeça (1/45 cada); o comentário das amostras diz o que foi medido em `src/components/` de uma cópia, nas oito formas `m1` a `m8`: o `tsc` dá TS2364 sem comentário, `// @ts-expect-error` com motivo cala o `tsc` e passa no `eslint`, e `// @ts-ignore`, `// @ts-nocheck` e `// @ts-expect-error` sem motivo calam o `tsc` mas o `eslint` os recusa (`@typescript-eslint/ban-ts-comment`)). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-120` (B-148), só teste, achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-120-guardrail-dos-componentes-subida-da-atribuicao-por-as-satisfies-t-e-nao-nulo-fechar-ou-declarar-so-teste.yml`), medidos em cópias `git archive` de `c0cd651` e `db66110`: (1) TEST-RF120-01: as amostras `m1` a `m4` do `REL-FIX-089 AC1` têm o embrulho colado no objeto literal; os quatro mutantes que aceitam `as`, `satisfies`, `<T>` ou `!` na subida de `assignmentTarget` só quando o nó é o próprio objeto literal ficam vivos na cabeça (0/45 no arquivo mais `guardrails-sem-import`), embora a regra suba o embrulho também acima do array e do objeto; na sonda, `([{ require: box.r }] as never) = [module]`, `[{ require: box.r }]! = [module]` e `({ a: { require: box.r } } satisfies object) = { a: module }` dão 1 problema na cabeça e voltam a 0 com o mutante do respectivo embrulho (o de `<T>` não foi sondado assim); (2) DOC-RF120-01: o comentário das amostras diz "só com // @ts-expect-error compila", mas o `tsc --noEmit -p tsconfig.json` também dá 0 erro nas quatro formas com `// @ts-ignore` na linha de cima ou `// @ts-nocheck` no topo do arquivo; o `eslint` do projeto recusa os dois (`@typescript-eslint/ban-ts-comment`), então a frase vale para `typecheck` e `lint` juntos, não para o `tsc` sozinho; não está no L10 (2) nem no `AC4`. Caso real hoje: 0 (nada em `web/src` muda de resultado). Conserto candidato: (1) uma amostra acusada no `REL-FIX-089 AC1` para cada embrulho com o embrulho acima do array ou do objeto; (2) reescrever o comentário das amostras para dizer `typecheck` e `lint`. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-148 (REL-FIX-120) | 0,05 d (palpite, não medido) | os quatro mutantes do embrulho só colado no objeto literal morrem (1/45 cada) por amostra acusada nova; o comentário das amostras diz só o que foi medido; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```text
| B-196 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-124` (B-161), só teste, resíduo declarado da regra do pacote por caminho de `node_modules`: medido em cópia `git archive` de `bfd0709` com o patch da story (`errorUseProblems`, 0 problemas cada), `import('../../../node_modules//react-error-boundary')` (barra dupla), `import('../../../node_modules/./react-error-boundary')`, `import('../../../node_modules/x/../react-error-boundary')` e o mesmo caminho com barra invertida passam; estão declarados no L11 (trecho "o caminho de node_modules fora da forma simples", com `B-196`) e fixados pela amostra limpa `l11` do `REL-FIX-088 AC3`. `tsc`, `eslint`, Windows e o resolvedor do Node sobre essas formas: não medidos. Caso real hoje: 0 (`node_modules` em 0 arquivos de `web/src`). Conserto candidato: normalizar o especificador antes de comparar (barra invertida como `/`, segmentos vazios e `.` descartados, `..` dobrado), mover as quatro formas da amostra limpa `l11` para acusadas e tirar o trecho do L11 junto; ou manter declarado. Baixíssima prioridade | `@sm` `@po` `@dev` `@qa` | B-161 (REL-FIX-124) | 0,05 d (palpite, não medido) | as quatro formas reprovam com o motivo do pacote proibido e o L11 deixa de declará-las, ou seguem declaradas; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

### Validação do `@po` (checklist de 10 pontos)

| # | Critério | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | PASS | diz o arquivo, os três pontos da B-161, a B-189 e "só teste" |
| 2 | Descrição completa | PASS | "Problema" em linguagem simples e no código, com linhas da base |
| 3 | AC testáveis | PASS | AC1 a AC11 com número, mutante, SHA-256 e comando |
| 4 | Escopo IN/OUT | PASS | um arquivo de código; "Fora de escopo" atualizado (B-189 entra) |
| 5 | Dependências | PASS | B-139 (`REL-FIX-101`) e B-148 (`REL-FIX-120`) no `main`; colisão textual com B-155, B-156, B-181 e B-182 mapeada |
| 6 | Estimativa | PARTIAL | 0,05 d é palpite do plano; o custo medido é o patch fixado (`25 6`) |
| 7 | Valor | PASS | o guardrail passa a provar o que diz; nenhum arquivo real muda de resultado |
| 8 | Riscos | PASS | colisão no L11 e em `L11_TERMS`, contagem por trecho, regra nova (falsos positivos medidos: nenhum) |
| 9 | Critério de pronto | PASS | AC mais regra de parada; gate local verde medido |
| 10 | Alinhamento com o plano | PASS | B-161 e B-189 do plano, achados dos gates da `REL-FIX-101` e da `REL-FIX-120`; nada inventado (Artigo IV) |

**Nota: 9/10 (GO).**

### Não conferido do `@po`

- CI e o Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono); `check:predeploy`, navegador e E2E.
- O pacote `react-error-boundary` instalado (não instalei nem simulei): o que o `typecheck` faria com `nm1` e `nm2`; `next build`/Turbopack sobre as formas do ponto (2).
- `tsc` e `eslint` sobre `export … from`, `export *` e `import = require` por `node_modules`, sobre as formas do resíduo B-196 e sobre o tipo de importação por `node_modules` (só `errorUseProblems`); Windows e o resolvedor do Node para as formas da B-196.
- Qual amostra sozinha mata cada mutante (medi o teste que falha com todas as amostras; não removi amostra por amostra).
- A forma `<T>` em `.tsx` (`m4` e `m8` só em `.ts`).
- A base `d7eba56` citada pela linha B-161 (medi `bfd0709`; o `@sm` mediu também `ffd5eec`, não refeito).
- Formas fora da união da regra de parada (por exemplo `Node_Modules` com maiúsculas ou caminho com `%2F`).
- A disponibilidade do número B-196 no plano do dia (só li o plano de `bfd0709`, onde a B-190 a B-194 estão reservadas, segundo o orquestrador).

### Decisões autônomas do `@po`

[AUTO-DECISION] D1 → (b) quatro amostras (razão: barato, +4 linhas, e mata R2 e R5, que as duas da linha deixam vivos; medido).
[AUTO-DECISION] D2 → (a) reprovar (razão: barato, nenhum falso positivo nas 9 formas válidas ou vizinhas medidas nem no código real; fecha o condicional, que o `typecheck` não barra).
[AUTO-DECISION] D3 → (a) declarar com `a42` (razão: +1 linha mata T-raw; a frase é verdadeira por execução).
[AUTO-DECISION] D4 → juntar a B-189 (razão: +5 −1, nenhum trecho em comum, mesmo gate; E1 a E4 morrem).
[AUTO-DECISION] D5 → com âncora e amostra limpa `old_node_modules` (razão: sem âncora a regra acusa um caminho local válido; com âncora, 0, e N3 morre).
[AUTO-DECISION] D6 → B-196 com o resíduo declarado no L11 e amostra limpa `l11` (razão: sem a declaração, o L11 diria que o caminho por `node_modules` reprova sem as exceções medidas; a amostra mata N9 a N12 e obriga a editar o L11 se a B-196 fechar).

## Mutantes, lista candidata do `@sm` (registro; a lista fechada é do `@po`)

Arquivo mais `guardrails-sem-import` (45 testes), uma troca por vez, falhas/45; ids R (texto cru), N (caminho de `node_modules`), E (embrulho acima do array), L (termo do L11). Fontes das trocas em `tools/mut1.json`, `mut2.json`, `mut2a-l11.json`, `mut2b.json`, `mut3.json`, `mut189.json`, `mutN3.json` e `mutN7.json`.

| Id | Troca | Base | Cabeça (candidato) | Quem mata |
|---|---|---|---|---|
| R1 a R8 | ver a tabela do ponto (1) | R1 e R7 1/45; R2 a R6 e R8 0/45 | D1 (a): R2 e R5 0/45, os outros 1/45; D1 (b): todos 1/45; `a42` (D3 a) sozinha: R1, R5, R7 e R8 1/45, os outros 0/45 | `REL-FIX-088 AC1` |
| N1 | sem `\|\| NODE_MODULES_BOUNDARY.test(spec)` | não se aplica | 1/45 | `REL-FIX-041 AC4` |
| N2 | a regra sem o fim (`/` ou fim do texto) | não se aplica | 1/45 | `REL-FIX-041 AC4` (amostra limpa `react-error-boundary-x`) |
| N3 | a regra com âncora (`(^\|/)`) sem a âncora | não se aplica | **0/45 (vivo)** em `P2aA`; 1/45 em `P2aA2` | `REL-FIX-041 AC4` (amostra limpa `old_node_modules`) |
| N4 | a regra só no nome exato, sem subcaminho | não se aplica | 1/45 | `REL-FIX-041 AC4` (subcaminho `./node_modules/…/dist/x.js`) |
| N5 | a regra ancorada no início do texto | não se aplica | 1/45 | `REL-FIX-041 AC4` |
| N6 | a regra ancorada em `(../)*node_modules` | não se aplica | 1/45 | `REL-FIX-041 AC4` (o caso `./node_modules/…`) |
| N7 | a regra sem âncora trocada por com âncora (`(^\|/)`) | não se aplica | 1/45 em `P2aU` | `REL-FIX-041 AC4` (amostra acusada `old_node_modules`) |
| N0 | aplicar a regra de D2 (a) no código de `P2b` | não se aplica | 1/45 | `REL-FIX-088 AC3` (`l11`, `l12`) |
| N0b | regra só para o caminho exato `../../../node_modules/react-error-boundary` | não se aplica | 1/45 | `REL-FIX-088 AC3` |
| L-nm | corromper o termo do L11 de D2 (a) ou de D2 (b) | não se aplica | 1/45 | `REL-FIX-088 AC4` |
| L-raw | corromper o termo `template marcado` | não se aplica | 1/45 | `REL-FIX-088 AC4` |
| T-raw | ler o texto cru do template marcado | 0/45 (vivo) | 1/45 com `a42` (D3 a); 0/45 com `P3b` | `REL-FIX-088 AC1` (`a42`) |
| E1 a E4 | cada embrulho (`as`, `satisfies`, `<T>`, `!`) aceito na subida de `assignmentTarget` só quando o nó é o próprio objeto literal | **0/45 (vivos)** | 1/45 cada (com `P189`) | `REL-FIX-089 AC1` (`m5` a `m8`) |

### Frases candidatas, com a verdade conferida por execução

| # | Frase (protótipo; o `@po` fixa o texto) | Verdade conferida por |
|---|---|---|
| F1 | L11, D2 (a): "(ou subcaminho dele, ou esse caminho dentro de node_modules; REL-FIX-124, B-161)" | sondas da tabela: o caminho em literal único, `import` estático, `export … from`, `export *`, `import = require`, `require`, condicional, template e pedaços: 1 problema |
| F2 | L11, D2 (b): "o pacote por caminho de node_modules (import('../../../node_modules/react-error-boundary') e o import estático do mesmo caminho; REL-FIX-124, B-161)" fica fora | as duas formas dão 0 problemas na base (sonda) e o `l11` e o `l12` seguem limpos (arquivo 45/45) |
| F3 | L11, D3: "o texto cozido de um template marcado (String.raw`react-error-boundar\u{79}` é acusado, embora o texto em execução não seja o pacote; REL-FIX-124, B-161)" | 1 problema na sonda; no `node -e` o texto do `String.raw` não é o pacote (`false`) |
| F4 | comentário do `RF88_ARGS`: "todas passavam no guardrail antes da REL-FIX-088 (… a38 a a41: REL-FIX-124, B-161)" | 35 de 35 fontes novas com 0 problemas no verificador de `39552e2` e 1 problema na base |
| F5 | comentário de `m1` a `m4` e `m5` a `m8` (D4): "o tsc recusa, TS2364; só compila com um comentário que o cala: // @ts-expect-error com motivo passa no eslint, // @ts-ignore e // @ts-nocheck o eslint recusa" | plantio (`zz2`): sem comentário TS2364 nas 5 formas; os três comentários dão `tsc` 0; `eslint` aceita só o `expect-error` com motivo |

## Textos para o plano (proposta do `@sm`; superada por "Textos para o plano, fixados pelo `@po`")

O `@sm` não edita o plano. Uma linha física cada, 7 barras, 6 colunas (conferido por script, `tools/linhas.py`); o orquestrador troca `{PR}`, `{merge}` e `{CI}`. O texto da B-161 abaixo vale para **qualquer** saída de D1 a D4: só diz o que as medidas provam e remete à story para o numstat e o SHA-256 finais, que o `@po` fixa depois de decidir (o `@po` ajusta a frase de abertura com a saída escolhida por ponto).

Linha **B-161** inteira (substitui a linha atual `:211`; o texto original segue sem edição depois de "Texto original da linha:"):

```text
| B-161 | **Implementada pela REL-FIX-124 (saída por ponto decidida pelo `@po` em D1 a D4 da story; numstat, SHA-256 e mutantes finais fixados nela)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-124`, GO do `@po`; só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e a story mudam, `web/src` sem diff, nenhum teste novo (arquivo 42, suíte igual à base do `main` mais 0); medidas da linha refeitas em cópias `git archive` de `bfd0709` e de `ffd5eec` (arquivo mais `guardrails-sem-import`, 45 testes; suíte 2786 em `bfd0709`): os dois mutantes da linha seguem vivos (0/45 cada, nas duas cópias), nenhum morreu e nenhum número da linha mudou; achados novos da medida: o mutante que lê o texto cru do template sem substituição e o que lê o texto cru só do meio do template também vivem (0/45 cada), de modo que as duas amostras da linha (cauda do template e literal do condicional) matam a cauda e o literal e deixam esses dois, e as quatro amostras `a38` a `a41` matam os cinco; o `typecheck` só barra o pacote por caminho de `node_modules` no `import()` de texto único e no `import` estático (TS2307), não no condicional (`tsc` 0 e `eslint` 0), e o `require()` desse caminho já é recusado pelo `eslint` (`no-require-imports`); a varredura real não acusa nenhuma das quatro formas plantadas desse caminho; candidatos medidos em cópia, de +2 −2 a +22 −5 linhas no arquivo, `lint`, `typecheck` e `npm test` verdes em três deles (2786/2786, "Piso de cobertura: OK."), 15 mutantes de stories anteriores (11 da `REL-FIX-101` e 4 da `REL-FIX-120`) seguem mortos (1/45 cada) na base e nos três candidatos completos; gate do `@qa` da `REL-FIX-101` (`docs/qa/gates/REL-FIX-101-guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.yml`), achados `TEST-RF101-01`, `TEST-RF101-02` e `OBS-RF101-01`). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-101` (B-139), só teste, achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-101-guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.yml`), medidos em cópia `git archive` de `ffd5eec` (arquivo mais `guardrails-sem-import`, 45 testes): (1) TEST-RF101-01: dois mutantes da regra da `REL-FIX-088` fora da tabela ficam vivos (0/45 cada), ler o texto cru (`rawText`) no meio e na cauda do template e ler o texto cru do literal de texto (`getText` sem as aspas); a `a34` só cobre a cabeça; testemunhas `` import(`${''}react-error-boundar\u{79}`) `` e `import(cond ? 'react-error-boundar\u0079' : './x')`, plantadas em `src/components/zz/` com `tsc` sem erro e `eslint` 0, acusadas hoje pela varredura real; (2) TEST-RF101-02: o pacote por caminho de `node_modules` (`import('../../../node_modules/react-error-boundary')`, o `import` estático do mesmo caminho e o caminho num condicional) passa em `errorUseProblems` e na varredura real, porque `isForbiddenBoundaryModule` só aceita o nome e o nome com subcaminho; hoje o `typecheck` barra com TS2307 enquanto o pacote não está instalado; igual em `d7eba56`; (3) OBS-RF101-01: `` import(String.raw`react-error-boundar\u{79}`) `` é acusado, embora o texto em execução não seja o pacote (a regra lê o texto cozido); custo inofensivo, não listado no L11. Nenhum caso no código de hoje (o nome em 0 arquivos de `web/src`). Conserto candidato: (1) duas amostras em `RF88_ARGS` (escape na cauda do template e escape num literal de texto do condicional); (2) reprovar especificador que contenha `node_modules/react-error-boundary` ou declarar no L11; (3) declarar o custo no L11. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-139 (REL-FIX-101) | 0,05 d (palpite, não medido) | os dois mutantes de texto cru morrem no `REL-FIX-088 AC1`; o caminho por `node_modules` reprova com motivo próprio ou fica declarado no L11; o custo do `String.raw` declarado; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Linhas novas (só a partir da **B-195**; entram **somente** nas condições escritas; D6):

```text
| B-195 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-124` (B-161), só teste; **só entra se a D1 da story for a saída de duas amostras**: sobra do ponto (1), dois mutantes da regra do pacote proibido no carregador (`REL-FIX-088`) que as duas amostras da B-161 não matam, medidos em cópia `git archive` de `bfd0709` com as duas amostras aplicadas (arquivo mais `guardrails-sem-import`, 45 testes): ler o texto cru só do meio do template (0/45) e ler o texto cru do template sem substituição (0/45; a amostra `a42` do custo do `String.raw`, se a D3 a trouxer, mata este e não o do meio). Testemunhas `` import(`${''}react-error-boundar\u{79}${''}`) `` e `import(cond ? `react-error-boundar\u{79}` : './x')`, acusadas hoje (1 problema cada, `errorUseProblems`); com as quatro amostras (`a38` a `a41`) os cinco mutantes de texto cru morrem (1/45 cada, medido). Caso real hoje: 0 (o nome em 0 arquivos de `web/src`). Conserto candidato: as amostras `a40` e `a41` em `RF88_ARGS` (+2 linhas, nenhum teste novo, suíte base mais 0). Baixíssima prioridade | `@sm` `@po` `@dev` `@qa` | B-161 (REL-FIX-124) | 0,05 d (palpite, não medido) | os dois mutantes morrem (1/45 cada) por amostra acusada nova em `RF88_ARGS`; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```text
| B-196 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-124` (B-161), só teste; **só entra se a D2 da story for reprovar o pacote por caminho de `node_modules`**: formas do mesmo caminho que a regra nova não acusa, medidas em cópia `git archive` de `bfd0709` com a regra aplicada (`errorUseProblems`, 0 problemas cada): `import('../../../node_modules//react-error-boundary')` (barra dupla), `import('../../../node_modules/./react-error-boundary')` (ponto), `import('../../../node_modules/foo/../react-error-boundary')` (`..` dobrado) e o mesmo caminho com barra invertida (`..\\..\\node_modules\\react-error-boundary`); o tipo de importação com esse caminho (`export type T = import('../../../node_modules/react-error-boundary').ErrorBoundary`) é da mesma classe da B-155 (2) e dá 0 problemas, na base e com a regra. `tsc` e `eslint` sobre essas formas: não medidos. Caso real hoje: 0. Conserto candidato: normalizar o especificador antes de comparar (separar por `/`, descartar segmentos vazios e `.`, dobrar `..`, e tratar a barra invertida como `/`), com uma amostra acusada para cada forma, ou declarar as quatro no L11 com amostra limpa. Baixíssima prioridade | `@sm` `@po` `@dev` `@qa` | B-161 (REL-FIX-124) | 0,05 d (palpite, não medido) | as quatro formas reprovam com o motivo do pacote proibido, ou ficam declaradas no L11 com amostra limpa contada no `REL-FIX-088 AC4`; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Tarefas

- [x] `@po` valida a story e decide D1 a D6 (saída por ponto, juntar ou não a B-189, âncora), fixa o texto exato, os mutantes e a regra de parada (como na `REL-FIX-120`).
- [x] `@dev` aplica o texto fixado (as amostras primeiro: mede os mutantes vivos na base e mortos com elas), roda `lint`, `typecheck`, `test` e `check:migrations` da raiz, varre invisíveis e atualiza a File List.
- [ ] `@qa` reproduz as frases F1 a F5 por execução e os mutantes da lista fechada.
- [ ] Orquestrador refaz o `numstat` depois do rebase, se B-155, B-156, B-181 ou B-189 entrarem primeiro, e põe as linhas novas do plano no mesmo PR (se D6 as pedir).

## Riscos

- **Colisão textual no L11 e em `L11_TERMS`** com B-155 e B-156 (e na vizinhança `:17`/`:18` com B-181 e B-182): conflito de merge, não de comportamento; rebase. Se D2 = (b) ou D3 trouxerem frase ao L11, a ordem de merge importa.
- **Contagem por trecho frágil:** o `REL-FIX-088 AC4` prova o L11 por trechos; uma edição legítima futura que reescreva um trecho contado obriga a mexer no teste (preço de provar o comentário, como nas stories anteriores).
- **Regra D2 (a):** é regra nova num guardrail; o candidato `P2a` reprova só o caminho até o pacote (medido) e nenhum arquivo real muda de resultado (varredura real verde), mas a regra sem âncora acusa pasta de nome terminado em `node_modules` (D5).
- **R2 e R5 vivos** se D1 = (a): mutantes de baixa prioridade, com linha própria (B-195).

## Fora de escopo

- As linhas **B-155**, **B-156**, **B-181** e **B-182** (o mesmo arquivo, outros pontos). A **B-189** entra (D4 = juntar).
- Normalizar o caminho de `node_modules` (barra dupla, `/./`, `..`, barra invertida): fica declarado, linha B-196.
- Reprovar ou declarar o pacote em tipo de importação por caminho de `node_modules` (da mesma classe da B-155 (2)).
- Qualquer mudança em `web/src`, em outra regra de `errorUseProblems`, em outro guardrail, em `.github/` ou no L10 (2).
- Instalar o pacote `react-error-boundary` (nem simulado).

## Não conferido

- **CI** e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono); `check:predeploy`, navegador e E2E.
- **O pacote instalado:** o que o `typecheck` faz quando `react-error-boundary` estiver em `node_modules` (não instalei nem simulei); o `next build`/Turbopack sobre as formas do ponto (2).
- **A base `d7eba56`** da linha ("igual em `d7eba56`"): medido em `ffd5eec` e `bfd0709`, não em `d7eba56`.
- **`tsc` e `eslint` sobre as formas** `export … from`, `export *` e `import = require` por `node_modules` (só `errorUseProblems`), sobre as formas do B-196 (barra dupla, `/./`, `..` dobrado, barra invertida) e sobre o tipo de importação por `node_modules`; o comportamento no Windows (barra invertida) e no Node das formas do B-196.
- **Candidatos fora de `minimo`, `tudo-B-declarar` e `tudo-A-reprovar`:** só o arquivo (45/45) e os mutantes por candidato; `lint`, `typecheck` e a suíte não rodados neles (nenhum tem teste novo).
- **Mutantes das stories anteriores:** só os 15 de `tools/mut-reg.json` (11 da `REL-FIX-101` e `MA1` a `MA4` da `REL-FIX-120`); os de `REL-FIX-106` e `REL-FIX-116` (`MB1` a `MB7`, `Q1` a `Q18` da 120) **não** foram reexecutados nos candidatos (os trechos que eles trocam não são tocados, por leitura; a B-189 (D4) toca só o comentário de `m1` a `m4` e acrescenta amostras).
- **Tempo do `AC1`:** 3 execuções do teste isolado, na mesma máquina; ordem de grandeza, não benchmark.
- **A forma `<T>` em `.tsx`** (o protótipo e as sondas rodam em `.ts`); amostras só `.ts`.
- **A numeração das linhas B-195 e B-196** só no plano de `bfd0709` (a B-190 a B-194 estão reservadas, segundo o orquestrador); se outra story as usar, renumerar.

## Perguntas ao dono

Nenhuma bloqueante (sem valor clínico nem produção). Informativa: nenhum dos três pontos tem caso real hoje (o pacote não existe no código nem em `package.json`); a decisão é sobre quanto do guardrail se quer provar por teste.

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` sem edição. Sem PII (amostras sintéticas). Migrations intactas. Artigo IV: cada ponto rastreia o achado do gate (`TEST-RF101-01`, `TEST-RF101-02`, `OBS-RF101-01`); as frases que vão para o `main` são verdadeiras por execução (F1 a F5); o que não foi medido está em "Não conferido".

## File List

Confirmada pelo `@dev` (`git diff --name-only 1617445` depois dos commits; só estes dois arquivos):

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (o patch fixado na seção "Decisão do `@po`", aplicado com `git apply`, numstat `25 6`; nenhum teste novo)
- `docs/stories/REL-FIX-124.guardrail-dos-componentes-texto-cru-do-escape-no-carregador-pacote-por-caminho-de-node-modules-e-custo-do-string-raw-fechar-ou-declarar-so-teste.md` (esta story)

## Decisões autônomas do `@sm`

[AUTO-DECISION] Escolher a saída por ponto? → não (razão: o pedido manda levar as opções ao `@po` numeradas, sem decidir).
[AUTO-DECISION] Incluir os mutantes R2 e R5 (fora da linha)? → sim, como achado medido (razão: o critério "nenhum mutante que morre na base pode viver na cabeça" e "nada inventado" pedem a medida completa da família; as duas amostras da linha deixam esses dois vivos).
[AUTO-DECISION] Nomes R1 a R8 em vez dos Q8 e Q9 do gate? → sim, com a correspondência escrita (razão: o gate usa Q1 a Q15 para outras coisas; evita colisão).
[AUTO-DECISION] Texto da linha B-161 neutro quanto às decisões? → sim (razão: a story é Draft e o `@po` ainda não decidiu; o texto só afirma o que as medidas provam).
[AUTO-DECISION] Linhas novas B-195 e B-196 condicionais? → sim (razão: só sobra algo com forma concreta se D1 = (a) ou D2 = (a); com as outras saídas nada sobra).
[AUTO-DECISION] Prototipar as decisões como diffs fora da árvore e não aplicar nada no worktree? → sim (razão: limite do pedido).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem B-161 com linha e gate, dependência B-139, valor |
| 2. Guia técnico | PASS | arquivo, linhas da base, regra e sondas, protótipos com `numstat` e SHA-256 |
| 3. Referências | PASS | plano `:205`, `:206`, `:211`, `:229`, `:230`, `:236`; gate e story da `REL-FIX-101`; linhas do arquivo conferidas na base |
| 4. Auto-contenção | PARTIAL | escolha por ponto, texto exato, mutantes finais e regra de parada são decisão do `@po` (D1 a D6) |
| 5. Testabilidade | PASS | ACs com número, mutante e comando; a lista candidata de mutantes medida |
| 6. CodeRabbit | N/A | só roda no WSL do dono |

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-15, modo YOLO, 1 iteração. **Árvore:** worktree `wt-b161`, branch `local/b161`, cabeça antes da implementação `0286813` (rebaseada sobre o `main` `1617445`; o arquivo de teste em `1617445` é idêntico ao de `bfd0709`, SHA-256 `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4`, 1971 linhas). Node v22.23.5. Pastas temporárias por `mktemp -d` em `/tmp/claude-0/s/944647417887/scratchpad/`: `dev-b161.H1XfQQ` (patch extraído e logs do gate), `dev-b161-tools.Vnp26j` (scripts próprios), `dev-b161-mut.W5dJ7k` (cópias `git archive` e resultados dos mutantes).

### Patch (AC10)

- Bloco `diff` da seção "Patch exato" extraído da story: `cmp` igual à cópia `po-b161.gc1Coq/REL-FIX-124.diff`; SHA-256 dos dois `eb61a99faf48ad5a2d56a5b3ffea2ecf7f5ebad34f2a58ba223c0c6c48910a8a` (o fixado).
- `git apply --check` limpo e `git apply` na raiz. Arquivo final: SHA-256 `e187d99a0e868c48364326b513ead2bffe6b32e1bc5caf5df640817402b0fad4`, 1990 linhas; `git diff --numstat`: `25 6`. Os números fixados pelo `@po` valem sem ajuste depois do rebase.
- AC1: `grep -c '^test('` 42 antes e depois; os 42 nomes iguais e na mesma ordem (`diff` vazio); 0 linhas adicionadas com `.skip(`, `.todo(` ou `.only(`.
- AC2: `git diff --name-only 1617445` em `web/src`, `web/package.json` e nos dois `package-lock.json`: 0 arquivos.

### Mutantes (AC5 a AC9 e AC11)

Script próprio (`dev-b161-tools.Vnp26j/build_specs.py` junta as trocas, copiadas literalmente de `po-b161.gc1Coq/tools/mut-new.json`, `sm-b161.0yjp6Z/tools/mut-reg.json`, `po-b141-tools/mut.py`, `po-b173/tools/mut.py` e `po-b148/tools/mut.py`, com o mesmo escopo de casamento de cada uma; `run_shard.py` aplica uma troca por vez, roda o arquivo mais `guardrails-sem-import` com `node --experimental-strip-types --test`, restaura e confere o SHA-256; `compare.py` compara com a tabela do `@po`). Duas cópias da base (`git archive 0286813`) e duas da cabeça (a mesma mais `git apply` do patch), 4 processos em paralelo, limite de 300 s por execução e 3000 s por lote. 75 mutantes mais a execução sem mutante, nas duas árvores:

- Sem mutante: 0/45 falhas na base e na cabeça (45/45).
- Desta story: R1 e R7 1/45 na base e na cabeça; R2, R3, R4, R5, R6, R8, T-raw e E1 a E4 0/45 na base e 1/45 na cabeça; N8 0/45 na base e 1/45 na cabeça; N1 a N6, N9 a N12, L-pasta, L-marcado e L-B196 não se aplicam na base e dão 1/45 na cabeça. Quem mata na cabeça, igual à tabela: R e T-raw `REL-FIX-088 AC1`; E `REL-FIX-089 AC1`; N1 a N8 `REL-FIX-041 AC4`; N9 a N12 `REL-FIX-088 AC3`; L `REL-FIX-088 AC4`.
- Das stories anteriores: os 15 de `mut-reg.json` (`REL-FIX-101` e `MA1` a `MA4`), M2a, M2b, M2c, M3b, M4a, M4b, MB1 a MB7, Q9, Q10, Q10b, Q12, Q13, Q14, Q16, Q17, Q18, MA1 a MA4 (pelo script da 120) e MA5, MA6: 1/45 na base e na cabeça; Q11 3/45 e 3/45; Q15 2/45 e 2/45; Q1 e Mi 0/45 e 0/45; M3a não se aplica nas duas.
- `compare.py`: **0 divergências** da tabela do `@po`; **nenhum mutante que morre na base vive na cabeça**. SHA-256 restaurado nas quatro cópias (`ef4543c9…` na base, `e187d99a…` na cabeça).

### Gate local (AC3)

Da raiz do worktree, com `web/node_modules` por link temporário (removido antes do commit): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, **2808 tests, 2808 pass, 0 fail**, 0 skipped, 0 todo, "Piso de cobertura: OK."; `npm run check:migrations` exit 0 ("Migration integrity PASS: 46 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)"). Suíte = base do `main` `1617445` (2808, número do orquestrador) + 0.

### Higiene (AC4)

Varredura com Python (Cf, Zs fora de U+0020, CR) no arquivo de teste e nesta story: 0 ocorrências nos dois.

### Não conferido do `@dev`

- A suíte da base `1617445` (2808) não foi rodada por mim: o número é do orquestrador; a cabeça deu 2808.
- As frases T1 a T7 e as sondas de `errorUseProblems` (`tools/cases.json`), o plantio (`tsc`, `eslint`, varredura real) e a cópia `pre088` não foram refeitos: o patch é byte a byte o medido pelo `@po` (SHA-256 conferido); ficam com o `@qa`.
- CI e o Node 22.18.0 do CI; CodeRabbit (só no WSL do dono); `check:predeploy`, navegador e E2E.
- As linhas B-161, B-189 e B-196 do plano: não editadas (fora do papel do `@dev`; ficam com o orquestrador no PR).

### Decisões autônomas do `@dev`

[AUTO-DECISION] Um script próprio para todos os mutantes, em vez dos cinco scripts de origem? → sim (razão: o pedido manda "script seu"; as trocas foram copiadas literalmente e o resultado bate com a tabela do `@po` em todos os 76 ids, o que confere a cópia).
[AUTO-DECISION] Dois commits (teste e story)? → sim (razão: o padrão do repositório separa `test(...)` de `docs(story)`).

## QA Results

### Review Date: 2026-12-15

### Reviewed By: Quinn (`@qa`)

**Veredito: CONCERNS** (não bloqueante, iteração 1, sem retorno ao `@dev`). Regra de parada aplicada: nenhum dos quatro motivos de FAIL acionado. Medido em cópias `git archive` de `1617445` (base), `448b9b0` (cabeça) e `39552e2`, em `/tmp/claude-0/s/944647417887/scratchpad/qa-b161.7UItea/` (criada por `mktemp -d`), com ferramentas próprias (`probe.py`, `mkcases.py`, `mut.py`).

- **Texto exato:** arquivo `e187d99a…`, 1990 linhas; numstat `25 6`; o bloco do patch da story tem o mesmo SHA-256 (`eb61a99f…`) que `git diff 1617445 6fca88d`; 42 testes, nomes e ordem iguais, 0 `.skip(`/`.todo(`/`.only(`; só o teste e a story mudam; 0 invisível.
- **Gate da raiz:** `lint` 0, `typecheck` 0, `npm test` 2808/2808, "Piso de cobertura: OK." (base `1617445` rodada pelo `@qa`: 2808, base + 0), `check:migrations` PASS (46).
- **Mutantes:** os 27 da story e os 44 ids das stories anteriores dão o resultado da tabela, na base e na cabeça. 11 próprios no código antigo: nenhum que morre na base vive na cabeça. 15 próprios na regra nova: 7 mortos; vivos H1 (sem `^`), H2 (fim com `.`), H7 (âncora com `.` ou `-`), H15 (barra final), mais H3, H4 e H5, que ampliam para formas que carregam o pacote, e H21, equivalente a H1 (TEST-RF124-01). Q4 vivo na base e na cabeça (TEST-RF124-02).
- **Falso positivo:** 27 formas válidas ou vizinhas próprias (pastas de nome parecido, escopos, nomes parecidos, texto fora do carregador): nenhuma passou a reprovar. Acusações novas: todas carregam o pacote, exceto formas implausíveis da classe dos custos já declarados (OBS-RF124-01). Falsos negativos fora da B-196 (OBS-RF124-02).
- **Frases T1 a T7:** verdadeiras por execução. Plantio: TS2364 nas 8 formas sem comentário; `// @ts-expect-error` com motivo: `tsc` 0 e `eslint` 0; sem motivo, `// @ts-ignore` e `// @ts-nocheck`: `tsc` 0 e `ban-ts-comment`; `nm1`/`nm2` TS2307, `nm3` 0/0, `nm4` `no-require-imports`. Resíduo B-196: 0 problemas, com TS2307 no `tsc` (pacote ausente).
- **Linhas do plano:** B-161, B-189 e B-196 copiadas byte a byte no gate; B-197 nova (achados low).
- **Não conferido:** CI e Node 22.18.0; o pacote instalado; `tsc`/`eslint` fora das formas plantadas; qual amostra sozinha mata cada mutante; `<T>` em `.tsx`; CodeRabbit.

[AUTO-DECISION] Status fica InReview, anotado com o veredito (razão: o pedido autoriza o `@qa` a editar só QA Results e Change Log; o Done é do orquestrador depois do merge, como na `REL-FIX-120`).

### Gate Status

Gate: CONCERNS → docs/qa/gates/REL-FIX-124-guardrail-dos-componentes-texto-cru-do-escape-no-carregador-pacote-por-caminho-de-node-modules-e-custo-do-string-raw-fechar-ou-declarar-so-teste.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-124`, item B-161 do plano, sobre `bfd0709`: medidas da linha refeitas em `bfd0709` e `ffd5eec` (nenhum mutante morreu, nenhum número da linha mudou; achados novos: R2 e R5 vivos, `typecheck` não barra o condicional por `node_modules`); decisões D1 a D6 para o `@po` com custo medido por opção (de `+2 −2` a `+22 −5`; suíte 2786, base + 0; 15 mutantes de stories anteriores seguem mortos); B-189 medida para juntar (D4); linha B-161 proposta e linhas condicionais B-195 e B-196 | River (`@sm`) |
| 2026-12-15 | 0.2 | Validação do `@po`: GO 9/10, Ready. D1 quatro amostras, D2 reprovar com âncora, D3 declarar com `a42`, D4 juntar a B-189, D6 B-196 com o resíduo declarado no L11 e amostra limpa `l11`; patch exato (`25 6`, arquivo `e187d99a…`, 1990 linhas, 42 testes), 27 mutantes desta story e 44 das anteriores medidos na base e na cabeça, gate local verde (2786/2786, base + 0), regra de parada e textos do plano (B-161, B-189, B-196) | Pax (`@po`) |
| 2026-12-15 | 0.3 | Implementação sobre `1617445`: patch fixado aplicado sem ajuste (patch `eb61a99f…`, numstat `25 6`, arquivo `e187d99a…`, 1990 linhas, 42 testes); 75 mutantes na base e na cabeça com 0 divergências da tabela do `@po` e nenhum que morre na base vivo na cabeça; gate local verde (2808/2808, base + 0, "Piso de cobertura: OK.", `check:migrations` PASS); 0 invisíveis; Status InReview | Dex (`@dev`) |
| 2026-12-15 | 0.4 | QA Gate CONCERNS (não bloqueante): regra de parada sem FAIL; gate da raiz verde (2808/2808, base `1617445` + 0); mutantes da story e das anteriores iguais à tabela; 26 mutantes próprios, nenhum que morre na base vive na cabeça; 4 achados low (TEST-RF124-01, TEST-RF124-02, OBS-RF124-01, OBS-RF124-02) para a linha nova B-197; Status segue InReview (Done pelo orquestrador) | Quinn (`@qa`) |
| 2026-12-15 | 1.0 | Status: InReview → Done. PR #197 mesclado (`1a47fc4`); CI do PR run `49664846108` (cabeça `057494c`), tentativa 1: 11 jobs success e 1 skipped, 2808 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49666668196` (`1a47fc4`), tentativa 1, 11 jobs success e 1 skipped, 2808 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8583417097` success. Total do CI do PR = base do `main` (2808) + 0. A mesma story fechou a B-189. Sobras nas linhas B-196 e B-197 do plano | Orquestrador |
