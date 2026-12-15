# REL-FIX-124 — Guardrail dos componentes depois da `REL-FIX-101`: mutantes do texto cru (escape) na regra do pacote proibido no carregador, pacote por caminho de `node_modules` e custo do `String.raw`; fechar com amostra ou declarar (só teste)

**Status:** Draft (2026-12-15)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-161** de `docs/plano-conclusao-2026-12.md:211` (linha que começa com `| B-161 |`), aberta pelo gate do `@qa` da `REL-FIX-101` (B-139), achados low `TEST-RF101-01`, `TEST-RF101-02` e `OBS-RF101-01` (`docs/qa/gates/REL-FIX-101-guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.yml`, seção `issues`; story `docs/stories/REL-FIX-101.guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.md`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido; os candidatos medidos vão de `+2 −2` a `+22 −5` linhas no arquivo de teste, ver "Protótipos medidos").
**Dependência:** B-139 (`REL-FIX-101`, Done, no `main`).
**Árvore do levantamento:** worktree `wt-b161`, branch `local/b161`, base `bfd0709` (merge do PR #195). Último commit do arquivo de teste: `ea1226f` (a `REL-FIX-120`, B-148); SHA-256 do arquivo na base `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4`.
**Numeração:** `REL-FIX-124` indicada pelo orquestrador; linhas novas do plano só a partir da **B-195** (a B-190 a B-194 estão reservadas a outra story), e só nas condições escritas em "Textos para o plano".
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Escolha do `@po`:** **ainda não feita.** O `@sm` mediu cada saída e não escolheu; as decisões D1 a D6 estão em "Decisões abertas para o `@po`".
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

Todos testáveis por comando; os que dependem de decisão dizem de qual.

- **AC1 (nenhum teste afrouxado; nenhum mutante que morre na base vive na cabeça).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(` novo; nenhuma asserção existente editada (só crescem listas: `RF88_ARGS`, `L11_TERMS`, os casos de `REL-FIX-041 AC4`, as limpas de `REL-FIX-088 AC3`, as acusadas de `REL-FIX-089 AC1`; e comentários); `L11_TERMS` com os 20 trechos antigos e seus mínimos intactos. Os 15 mutantes de `tools/mut-reg.json` (11 da `REL-FIX-101` e `MA1` a `MA4` da `REL-FIX-120`) 1/45 cada na cabeça.
- **AC2 (arquivos reais).** `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde; a regra de `errorUseProblems` só muda se D2 = (a) (e então só `isForbiddenBoundaryModule`).
- **AC3 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base do `main` + 0** (2786 sobre `bfd0709`); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra a base: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC4 (higiene).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (Cf, Zs fora de U+0020, CR); os escapes `\u{79}` e `y` escritos como texto ASCII no fonte (como `a34`).
- **AC5 (D1; ponto (1)).** As amostras da opção escolhida entram no `RF88_ARGS` (`a38` e `a39`, ou `a38` a `a41`), cada uma com 1 problema `LOADER_ARGUMENT_PROBLEM` nos 7 chamadores e 0 problemas no verificador de `39552e2`; os mutantes da coluna "Mutantes" da opção (R3, R4, R6 e R8; ou R2 a R6 e R8) morrem (1/45 cada, `REL-FIX-088 AC1`) e estão vivos na base (0/45); R1 e R7 seguem 1/45; o comentário do `RF88_ARGS` aponta as amostras novas.
- **AC6 (D2; ponto (2)).** (a) a regra reprova os casos acusados do `REL-FIX-041 AC4` (a forma por `import()`, por `import` estático, por subcaminho e no condicional), as sondas da coluna "Regra D2 (a)" dão o resultado da tabela, N1, N2, N4, N5 e N6 morrem (1/45), `node_modules/react-error-boundary-x` e outro pacote seguem limpos, e a frase do L11 e o termo de `L11_TERMS` entram; ou (b) as duas amostras limpas entram no `REL-FIX-088 AC3`, o L11 declara o `import()` e o `import` estático desse caminho, o termo entra e N0, N0b e o termo morrem (1/45).
- **AC7 (D3; ponto (3)).** (a) o custo do `String.raw` fica no L11 e `a42` entra acusada; o termo morre (1/45) e o mutante do texto cru de template marcado também; (b) só o L11 e o termo; (c) nada.
- **AC8 (D4; só se juntar).** `m5` a `m8` no `REL-FIX-089 AC1` com 1 problema `LOADER_PROBLEM` cada; `E1` a `E4` vivos na base (0/45) e mortos na cabeça (1/45); o comentário de `m1` a `m4` diz o que foi medido (`typecheck` e `lint` juntos); a linha B-189 do plano é fechada no mesmo PR.
- **AC9 (D5; só se D2 = (a)).** A variante escolhida: sem âncora com a amostra acusada `old_node_modules` e a frase de custo no L11 (N7 morre, 1/45), ou com âncora com a amostra limpa (N3 morre, 1/45).
- **AC10 (frases verdadeiras por execução).** Cada frase nova que vai para o L11 ou para um comentário está na tabela "Frases candidatas" com a sonda que a confirma, e o `@qa` as reproduz.
- **AC11 (texto exato).** Depois da decisão do `@po`, o texto exato e o SHA-256 do arquivo final ficam fixados na story (como na `REL-FIX-120`); vale o `numstat` do `@dev` depois de rebase.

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

## Textos para o plano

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

- [ ] `@po` valida a story e decide D1 a D6 (saída por ponto, juntar ou não a B-189, âncora), fixa o texto exato, os mutantes e a regra de parada (como na `REL-FIX-120`).
- [ ] `@dev` aplica o texto fixado (as amostras primeiro: mede os mutantes vivos na base e mortos com elas), roda `lint`, `typecheck`, `test` e `check:migrations` da raiz, varre invisíveis e atualiza a File List.
- [ ] `@qa` reproduz as frases F1 a F5 por execução e os mutantes da lista fechada.
- [ ] Orquestrador refaz o `numstat` depois do rebase, se B-155, B-156, B-181 ou B-189 entrarem primeiro, e põe as linhas novas do plano no mesmo PR (se D6 as pedir).

## Riscos

- **Colisão textual no L11 e em `L11_TERMS`** com B-155 e B-156 (e na vizinhança `:17`/`:18` com B-181 e B-182): conflito de merge, não de comportamento; rebase. Se D2 = (b) ou D3 trouxerem frase ao L11, a ordem de merge importa.
- **Contagem por trecho frágil:** o `REL-FIX-088 AC4` prova o L11 por trechos; uma edição legítima futura que reescreva um trecho contado obriga a mexer no teste (preço de provar o comentário, como nas stories anteriores).
- **Regra D2 (a):** é regra nova num guardrail; o candidato `P2a` reprova só o caminho até o pacote (medido) e nenhum arquivo real muda de resultado (varredura real verde), mas a regra sem âncora acusa pasta de nome terminado em `node_modules` (D5).
- **R2 e R5 vivos** se D1 = (a): mutantes de baixa prioridade, com linha própria (B-195).

## Fora de escopo

- As linhas **B-155**, **B-156**, **B-181** e **B-182** (o mesmo arquivo, outros pontos); a **B-189** só se D4 = juntar.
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

Prevista (o `@dev` confirma depois de `git diff --name-only`):

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (conforme D1 a D5: amostras no `RF88_ARGS`, casos no `REL-FIX-041 AC4`, amostras no `REL-FIX-088 AC3` e no `REL-FIX-089 AC1`, trechos no L11, termos em `L11_TERMS`, e, se D2 = (a), `isForbiddenBoundaryModule`; nenhum teste novo)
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

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-124`, item B-161 do plano, sobre `bfd0709`: medidas da linha refeitas em `bfd0709` e `ffd5eec` (nenhum mutante morreu, nenhum número da linha mudou; achados novos: R2 e R5 vivos, `typecheck` não barra o condicional por `node_modules`); decisões D1 a D6 para o `@po` com custo medido por opção (de `+2 −2` a `+22 −5`; suíte 2786, base + 0; 15 mutantes de stories anteriores seguem mortos); B-189 medida para juntar (D4); linha B-161 proposta e linhas condicionais B-195 e B-196 | River (`@sm`) |
