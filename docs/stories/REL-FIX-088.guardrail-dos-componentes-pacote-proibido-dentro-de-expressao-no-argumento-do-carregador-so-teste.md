# REL-FIX-088 — Guardrail dos componentes: o pacote `react-error-boundary` dentro de uma expressão no argumento de `import()` e `require()` (só teste)

**Status:** Done (2026-12-14; PR #159, merge `e3b035d`; CI do PR run `49284963790` e CI do `main` run `49287199301` verdes, sem repetição de teste; antes: InReview, implementada pelo `@dev`, ver "Dev Agent Record"; antes: Ready, GO 9/10 do `@po`, ver "Validação do `@po`" e "Decisões do `@po`", que prevalecem sobre o Desenho)
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-128** de `docs/plano-conclusao-2026-12.md:178` (o que o `@po` achou no ataque da validação da `REL-FIX-083`, B-119; a regra é anterior: `REL-FIX-070` (1)). Story de origem: `docs/stories/REL-FIX-083.guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.md` (Done, mesclada, `1097db7`), com as "Decisões do `@po`" (a D3 e o `[AUTO-DECISION]` que mandou esta forma para a B-128) e a "Decisão do `@po` pós-gate"; gate `docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml` (`closure_proposals.linha_b_128`, "sem mudança").
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-083` (B-119, Done, no `main`). Árvore do levantamento: `origin/main` em `39552e2`, worktree `wt-b128`, branch `local/b128`. A **B-130** (mesmo arquivo, mesma família) vem **depois**: a fronteira está em "Fronteira com a B-130".
**Numeração:** `REL-FIX-088` indicada pelo orquestrador; `REL-FIX-086` e `REL-FIX-087` não existem nesta árvore (`docs/stories/` termina em `REL-FIX-085`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Muda um único arquivo de teste: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Nenhum arquivo de `web/src/` entra no diff.
**Como foi conferido:** leitura mais **execução**, tudo em cópia fora da árvore (`git archive HEAD` do repositório inteiro, `web/node_modules` por link, Node v22.23.5, TypeScript 5.9.3). Nela: (a) a base (`npm test`, pasta `guardrails`, `lint`, `typecheck`); (b) uma **sonda** (script que importa o verificador recortado do arquivo de teste e imprime `errorUseProblems` por fonte) com 110 + 21 fontes de hoje; (c) **plantio como arquivo real**: 108 arquivos em `src/components/zz/` (formas da sonda e irmãs) e, depois, 87 arquivos com as 29 formas do `AC1` desta story nos três chamadores, cada lote com `tsc --noEmit` do projeto, `eslint` da pasta e a varredura real do guardrail (`REL-FIX-027 AC8/AC10`); (d) o tipo que o `typescript` dá ao argumento de cada forma (script com `ts.createProgram`, só na cópia); (e) um **protótipo descartável** da regra e dos quatro testes, rodado com o arquivo inteiro, a pasta `guardrails` e `lint`, `typecheck` e `npm test` da raiz; (f) 20 mutantes do protótipo, um por vez. Nada foi aplicado na árvore. Evidências (scripts, saídas e o diff do protótipo, `proto.diff`) em `/tmp/claude-0/s/033409223554/scratchpad/sm-b128/`.

## Problema

### Em linguagem simples (para o dono)

O site tem uma regra de proteção: **a mensagem técnica de um erro nunca pode aparecer na tela do usuário nem no log**. Um teste lê o código das telas e reclama se alguém fizer isso. Parte dessa proteção é **proibir uma biblioteca inteira de tela de erro** (`react-error-boundary`), porque usá-la abre outro caminho para o erro chegar à tela e exigiria uma regra própria. O teste já barra quem escreve o nome da biblioteca de forma direta, por exemplo `import('react-error-boundary')`.

O furo é este: se o nome da biblioteca aparece **dentro de uma pequena conta** no lugar onde o código diz "carregue este módulo" (`import(true ? 'react-error-boundary' : './x')`, `import('./x' || 'react-error-boundary')`, `import(['react-error-boundary'][0])` e variantes), o teste **não reconhece** e deixa passar. É como proibir uma palavra numa frase e não ver a mesma palavra escondida dentro de uma conta feita na própria frase. A biblioteca estaria carregada, o nome inteiro estaria escrito no arquivo, e nem o `typecheck` nem o `lint` reclamariam em boa parte dos casos (medido abaixo: 48 de 87 arquivos plantados passam nos três). **Hoje nenhum arquivo do site faz isso** (0 ocorrência); o furo é de uma mudança futura, sem querer ou de propósito.

### No código (conferido em `39552e2`)

Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (1758 linhas, **34** testes de topo):

| Peça | Linhas | O furo |
|---|---|---|
| `loaderCall` | `:116-121` | reconhece o chamador carregador: `import(`, `require(` e `x.require(` / `x['require'](` |
| `unwrap` | `:106-114` | tira parênteses, `as`, `satisfies`, `<T>` e `!` em volta de uma expressão |
| `loaded` | `:361` | `ts.isCallExpression(node) && node.arguments[0] && loaderCall(unwrap(node.expression)) ? unwrap(node.arguments[0]) : null`: o 1º argumento **só desembrulhado** |
| `moduleSpec` e o `if` | `:362-371` | só vale se `loaded` é `ts.isStringLiteralLike` (`:366`); qualquer outra expressão dá `null` e a chamada **passa**. O motivo: `react-error-boundary por import de subcaminho, reexport, import() ou require` (`:370`) |
| Comentário de limites L10 (2) | `:17` | declara, entre os que "ficam fora", "o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x'), B-128)" |
| `isForbiddenBoundaryModule`, `FORBIDDEN_BOUNDARY_MODULE` | `:172`, `:176` | o pacote exato ou `react-error-boundary/…` |

Testes existentes que **não podem mudar** e que limitam o desenho: `REL-FIX-070 AC5` (`:1573-1595`; `:1577-1578` exige **um só** problema, `…:3: react-error-boundary por import de subcaminho, reexport, import() ou require`, para `import('react-error-boundary' as string)`); `REL-FIX-041 AC4` (`:1378-1401`; `:1399` exige que `{ lib: 'react-error-boundary' }` passe); R-L9 e R-L10 (`:1483-1486`); R-L17 (`:1649-1654`); `REL-FIX-083 AC4` (`:1747-1758`; exige o termo `B-128` no trecho do L10 até o fim do comentário, `:1754-1755`).

## Estado de hoje, medido (base `39552e2`)

- **Contagens:** `erros-nos-componentes.test.ts` **34** `test(` (`grep -c '^test('`); arquivo mais `guardrails-sem-import` **37/37**; pasta `web/tests/unit/guardrails/*.test.ts` **924/924**; `npm test` da raiz **2455/2455**, "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` **0** e **0** (cópia de `HEAD`).
- **Código real:** a varredura `REL-FIX-027 AC8/AC10` lê **119** arquivos `.ts/.tsx` de `src/components`, `src/hooks` e `src/app` (sem `api`): 0 problema. **Zero ocorrência da forma:** `react-error-boundary` aparece em **0** linhas de `web/src` (`grep -rn`) e não está em `web/package.json` nem nos `package-lock.json`; as chamadas carregadoras em `src/components` são 2 (ambas com literal), em `src/hooks` e `src/app` 0, em `src` inteiro (sem `api`) 11, **0 com argumento que não seja literal de texto** (o único `require(` de `src` é `src/lib/lab/export-xlsx.ts:121`, fora do alcance, L7).
- **Alcance:** `import(` com argumento calculado só existe em `web/tests/` (9 chamadas, fora do alcance do guardrail), nunca em `src`.

### Reprodução: as formas que a linha B-128 cita (execução em cópia de `39552e2`)

Cada linha é um arquivo real plantado em `src/components/zz/` (`export const m = <chamada>`), com o `tsc --noEmit` do projeto e o `eslint` da pasta:

| # | Forma (como na linha B-128) | Guardrail hoje | `tsc` | `eslint` |
|---|---|---|---|---|
| L1 | `import(true ? 'react-error-boundary' : './x')` | **passa** (0 problema) | 0 | 0 |
| L2 | `require(true ? 'react-error-boundary' : './x')` | **passa** | 0 | **erro** `@typescript-eslint/no-require-imports` |
| L3 | `import('react-error-boundary' \|\| './x')` | **passa** | **TS2872** | 0 |
| L3b | `import('./x' \|\| 'react-error-boundary')` | **passa** | **TS2872** | 0 |
| L4 | `require(('./x', 'react-error-boundary'))` | **passa** | **TS2695** | erro (`require`) |
| L5 | `import(['react-error-boundary'][0])` | **passa** | 0 | 0 |

**0 de 6 acusadas hoje.** Controles de hoje (acusados, motivo da `REL-FIX-041 AC4`, um só): `import('react-error-boundary')`, `import(('react-error-boundary'))`, `import('react-error-boundary' as string)`, `… satisfies string`, `…!`, `` import(`react-error-boundary`) `` e os mesmos com `require(` e `module.require(` (18 arquivos), mais `import(import('react-error-boundary'))` e as duas variantes (3 arquivos, acusados pela chamada de dentro): 21 arquivos. Controle de outro pacote (`true ? 'react-error-boundary-x' : './x'`, 3 chamadores): limpo.

### Reprodução: as formas irmãs (29 argumentos, 3 chamadores = 87 arquivos reais; mais a sonda com 5 chamadores = 145 fontes)

"Hoje" é a mesma em todas as linhas: **0 de 5 chamadores acusam** (`import`, `require`, `module.require`, `(require)`, `x.require`), na sonda de `errorUseProblems`; e **0 de 87 arquivos reais** acusados pela varredura `REL-FIX-027 AC8/AC10` (verde com os 87 plantados; com o protótipo, vermelha com **87 de 87**). `PKG` abaixo é o texto `'react-error-boundary'` (com aspas simples). O `tsc` é o mesmo nos três chamadores; "tipo" é o que o `typescript` dá ao argumento em `import(…)`.

| # | 1º argumento (letra a letra) | `tsc` | tipo que o TS dá ao argumento |
|---|---|---|---|
| a1 | `true ? 'react-error-boundary' : './x'` | 0 | `"react-error-boundary" \| "./x"` |
| a2 | `false ? './x' : 'react-error-boundary'` | 0 | `"react-error-boundary" \| "./x"` |
| a3 | `cond ? 'react-error-boundary' : './x'` | 0 | `"react-error-boundary" \| "./x"` |
| a4 | `('./x', 'react-error-boundary')` | TS2695 | `"react-error-boundary"` |
| a5 | `('react-error-boundary', './ok')` (pacote lido e descartado) | TS2695 | `"./ok"` |
| a6 | `(f(), 'react-error-boundary')` | 0 | `"react-error-boundary"` |
| a7 | `(cond ? 'react-error-boundary' : './x')!` | 0 | `"react-error-boundary" \| "./x"` |
| a8 | `(cond ? 'react-error-boundary' : './x') as string` | 0 | `string` |
| a9 | `(cond ? 'react-error-boundary' : './x') satisfies string` | 0 | `"react-error-boundary" \| "./x"` |
| a10 | `<string>(cond ? 'react-error-boundary' : './x')` | 0 | `string` |
| a11 | ``cond ? `react-error-boundary` : './x'`` | 0 | `"react-error-boundary" \| "./x"` |
| a12 | `'react-error-boundary' + ''` | 0 | `string` |
| a13 | `'' + 'react-error-boundary'` | 0 | `string` |
| a14 | `'react-error-boundary' \|\| './x'` | TS2872 | `"react-error-boundary"` |
| a15 | `'./x' \|\| 'react-error-boundary'` | TS2872 | `"./x"` |
| a16 | `v \|\| 'react-error-boundary'` | 0 | `string` |
| a17 | `'react-error-boundary' ?? './x'` | TS2869 | `"react-error-boundary"` |
| a18 | `v ?? 'react-error-boundary'` | 0 | `string` |
| a19 | `(() => 'react-error-boundary')()` | 0 | `string` |
| a20 | `(function () { return 'react-error-boundary' })()` | 0 | `string` |
| a21 | `['react-error-boundary'][0]` | 0 | `string` |
| a22 | `({ a: 'react-error-boundary' }).a` | 0 | `string` |
| a23 | `` `${'react-error-boundary'}` `` (template com substituição) | 0 | `"react-error-boundary"` |
| a24 | `String('react-error-boundary')` | 0 | `string` |
| a25 | `['react-error-boundary'].join('')` | 0 | `string` |
| a26 | `'react-error-boundary'.trim()` | 0 | `string` |
| a27 | `cond ? 'react-error-boundary/dist/x' : './x'` | 0 | `"./x" \| "react-error-boundary/dist/x"` |
| a28 | `v as 'react-error-boundary'` (o pacote só na anotação de tipo) | 0 | `"react-error-boundary"` |
| a29 | ``String.raw`react-error-boundary` `` (template marcado) | 0 | `string` |
| a30 | `` `react-error-boundary${''}` `` (cabeça de template com substituição; `@po`) | 0 | não medido |
| a31 | `` `${''}react-error-boundary` `` (cauda; `@po`) | 0 | não medido |
| a32 | `` `${''}react-error-boundary${''}` `` (meio; `@po`) | 0 | não medido |
| a33 | `` `react-error-boundary${'-x'}` `` (cabeça igual ao pacote que monta outro nome; custo aceito; `@po`) | 0 | não medido |

Linhas a30 a a33 acrescentadas pelo `@po` (D3): "hoje" medido na sonda (0 de 20 nos 5 chamadores, base `39552e2`; 0 de 20 também com o protótipo do `@sm`) e como arquivo real com `import`, `require` e `module.require` (12 arquivos: `tsc` 0 nos 12; `eslint` só barra os 4 `require(`; varredura real de hoje 0, com o desenho do `@po` 12 de 12). O tipo não foi medido.

Resumo medido do `@sm` (87 arquivos reais, 29 argumentos × `import`, `require`, `module.require`): `tsc` barra **15** (os 5 argumentos a4, a5, a14, a15, a17 × 3 chamadores, todos com literal à esquerda de `,`, `||` ou `??`); `eslint` barra **29** (todos os `require(`; **nenhum** `import(` nem `module.require(`: o projeto proíbe `require(` por regra, não o pacote); **passam nos três (guardrail, `tsc` e `eslint`): 48** (24 com `import(`, 24 com `module.require(`). Com `import(`: **24 de 29** passam em tudo. Formas fora da tabela, plantadas: `import((f(), PKG))` e `module.require((f(), PKG))` (E01, E02), `import(v as PKG)` (E03) e `module.require(true ? PKG : './x')` (E08) passam nos três; `(require)(c ? PKG : './x')` (E07) só o `eslint` barra.

**O que o `typescript` resolve** (sobre `import(…)`, `ts.createProgram` e o `TypeChecker`): em **13 de 29** o tipo do argumento ainda carrega o texto do pacote (a1 a a4, a6, a7, a9, a11, a14, a17, a23, a27, a28) e em **14** vira `string` (a8, a10, a12, a13, a16, a18 a22, a24 a26, a29); a5 e a15 resolvem para `"./ok"` e `"./x"` (o pacote é lido e descartado). Um desenho por tipo não fecha a classe (as duas pontas de `as string`, concatenação, função invocada, índice, objeto e `String(…)` apagam o texto) e exigiria `ts.createProgram` com resolução de módulos num guardrail que lê só texto.

### Formas irmãs fora do argumento (medidas, não fazem parte da B-128)

| # | Forma | Guardrail hoje | `tsc` | `eslint` | Destino |
|---|---|---|---|---|---|
| E04 | `const load = (p: string) => import(p)` e `load('react-error-boundary')` | passa | 0 | 0 | limite declarado (L11) |
| E05 | `const p = 'react-error-boundary'` e `import(p)` | passa | 0 | 0 | já no L8 |
| E06 | `import('./x', { with: { t: 'react-error-boundary' } })` (o pacote no 2º argumento, que não é especificador) | passa | 0 (TS2307 só do `./x` da amostra) | 0 | limite declarado (L11) |
| T1 | `export type T = import('react-error-boundary').ErrorBoundary` (tipo de importação, sem chamada) | passa | TS2307 (pacote não instalado) | 0 | limite declarado (L11); linha nova proposta |
| T2 | `export type T = typeof import('react-error-boundary')` | passa | TS2307 | 0 | idem |

Nota medida: `import('react-error-boundary')` com o literal sozinho (controle) já dá **TS2307** no `typecheck` porque o pacote **não está instalado** (`web/node_modules/react-error-boundary` não existe); as formas com expressão (a1 e demais) **não** dão, porque o argumento não é um literal único. Isso é uma defesa de fundo que some no dia em que alguém instalar o pacote.

## Valor

O guardrail é a única barreira automática contra o motivo de um erro aparecer na tela do veterinário ou do tutor (invariante 7). A regra (1) da `REL-FIX-070` fecha a porta do pacote proibido para a forma direta e para as formas embrulhadas por parênteses, `as`, `satisfies`, `<T>` e `!`; o furo da B-128 é a mesma porta aberta ao lado. Fechar custa uma condição no verificador e quatro testes, com falso positivo **0** no código real (medido: 427 arquivos de `src` e `tests`), e o comentário de limites deixa de afirmar o contrário.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado**; a **regra mais simples** que feche a classe sem reprovar nenhum arquivo real de hoje e sem abrir burla nova; **por acréscimo** (nenhum teste de hoje é editado; a única linha existente que muda é o L10, `:17`, só texto); **um problema por chamada** (o `REL-FIX-070 AC5` exige um só para o literal sozinho); amostras como **texto** (o arquivo não pode ter `require(` nem `createRequire(` como código: `guardrails-sem-import.test.ts:38`).

### D1: a regra

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Reprovar a chamada carregadora cujo 1º argumento contém o texto do pacote (ou de subcaminho) em qualquer ponto, inclusive em anotação de tipo; só quando o argumento desembrulhado não é um literal de texto (esse segue com a regra de hoje) (recomendada)** | acompanha o conserto candidato da linha; uma condição de uma linha; não toca `loaded`, `unwrap`, `loaderCall` nem `isForbiddenBoundaryModule`; um problema por chamada; `REL-FIX-070 AC5` e `REL-FIX-041 AC4` seguem; não cobra nada de código legítimo (só reage ao texto do pacote) | custos: reprova também o pacote lido e descartado (a5) e dá dois problemas quando uma chamada carregadora está dentro de outra (`import(import('react-error-boundary'))`); não vê o pacote montado nem em variável (L8), repassado a ajudante (E04), no 2º argumento (E06) nem em tipo de importação (T1, T2) | protótipo: **145 de 145** fontes acusadas (hoje 0 de 145), 87 de 87 arquivos reais plantados acusados; os 6 controles diretos seguem com 1 problema; os 37 testes de hoje verdes (arquivo mais `guardrails-sem-import`); varredura real **0 problema** (119 arquivos); regra nova: 0 achado em `src` (248 arquivos `.ts/.tsx`, com `api`) e em `tests` (179) |
| B. Exigir que o 1º argumento de `import()` e `require()` seja literal de texto (falhar fechado em especificador calculado) | fecha toda a classe, inclusive o pacote em variável (L8) e a `a`-família inteira | reprova código legítimo futuro e **não relacionado ao pacote** (`` import(`./x/${n}`) ``, `import(cond ? './a' : './b')`, `import(x)`); **contradiz o L8** (que declara "variável não literal" fora) e o `AC3` desta story; não fecha o ajudante (E04) | protótipo: os 37 testes de hoje verdes e 0 achado no real (`src`: 11 chamadas, 0 não literal; só `tests/`, fora do alcance, tem 9); os controles c1 a c3 do `AC2` passariam a reprovar (por leitura) |
| C. Só declarar no L10/L11 | zero código | as 145 fontes seguem passando; 48 de 87 plantadas passam nos três; contra "falhar fechado" | 0 de 145 |
| D. Pelo tipo (`TypeChecker` do argumento) | vê o valor | só 13 de 29 formas mantêm o texto no tipo (tabela acima); exige programa e resolução de módulos num guardrail só de texto | executado: 13 de 29 |
| E. Reprovar o texto do pacote em qualquer ponto do arquivo | uma regra | **contradiz** `REL-FIX-041 AC4` (`:1399`: `{ lib: 'react-error-boundary' }` tem de passar) e os controles c6 e c7: exigiria editar teste existente | por leitura (não executado) |

**Recomendação: A.** B é a única que fecha mais, mas troca o problema por um custo permanente em código que nunca falou do pacote e muda o que o L8 diz; fica como alternativa para o `@po` (decisão 1).

**Detalhes de A (cada um medido no protótipo):**
- A leitura é do **1º argumento sem desembrulhar** (`node.arguments[0]`, e não `loaded`): é o que enxerga `v as 'react-error-boundary'` (a28, E03), porque o `unwrap` joga fora a anotação de tipo. O custo: `import(v as 'react-error-boundary')` reprova mesmo sem o texto em valor. Mutante `M5` (ler só `loaded`) e `M15` (pular o literal de tipo) mortos pelo a28.
- A condição `!ts.isStringLiteralLike(loaded)` mantém a regra de hoje para o literal sozinho (com ou sem embrulho): sem ela, `import('react-error-boundary' as string)` daria **dois** problemas e o `REL-FIX-070 AC5` cairia (`M4`: 3 de 41 testes caem).
- A linha do problema é a da **chamada** (`lineOf(node)`), como a regra de hoje: chamada em várias linhas dá a linha do `import`/`require` (`M10`).
- Ler todos os argumentos (`M12`) não é necessário: o 2º argumento de `import()` é objeto de opções, não especificador (E06).
- O motivo é **próprio** (`LOADER_ARGUMENT_PROBLEM`, com `conserto:`), no mesmo formato `arquivo:linha: motivo; conserto: …` do `bad` (o teste lê o trecho antes do primeiro `;`, como `rf83Head`). Com o motivo da `REL-FIX-041 AC4` não dá para provar que a regra nova é a que disparou (`M14`).

**Protótipo (referência, não é a implementação; completo em `proto.diff`). O predicado mudou pela D3 do `@po` (`ts.isStringLiteral(part) || ts.isTemplateLiteralToken(part)`); ver "Textos exatos e regra de parada do gate":**

```ts
/** REL-FIX-088 (B-128): o pacote proibido como texto em qualquer ponto do 1º argumento de import() ou require() (condicional, vírgula, ||, ??, função invocada na hora). */
const LOADER_ARGUMENT_PROBLEM = 'react-error-boundary dentro de uma expressão no argumento de import() ou require'
const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)'
// … no laço do AC21 (c), depois do `if (moduleSpec !== null …)` (:369-371):
// REL-FIX-088 (B-128): o pacote dentro de uma expressão no 1º argumento (o literal sozinho já é acusado acima); um problema por chamada.
if (ts.isCallExpression(node) && loaded && !ts.isStringLiteralLike(loaded) && [node.arguments[0], ...descendants(node.arguments[0])].some((part) => ts.isStringLiteralLike(part) && isForbiddenBoundaryModule(part.text))) problems.push(`${file}:${lineOf(node)}: ${LOADER_ARGUMENT_PROBLEM}; ${LOADER_ARGUMENT_HINT}`)
```

### Limite que fica declarado (L11)

Atualizado pela D4 do `@po`: entram também o nome em expressão regular ou em texto JSX e o texto do pacote fora do 1º argumento (enum, objeto); texto em "Textos exatos e regra de parada do gate".

O 2º argumento, o ajudante do projeto (E04), o pacote em tipo de importação sem chamada (T1, T2) e o pacote montado ou em variável (L8): ver "Texto exato dos comentários". Nenhum tem ocorrência no código de hoje; E04, T1 e T2 não são "dentro de uma expressão no argumento" e são anteriores a esta story.

### Fronteira com a B-130

A **B-130** (`docs/plano-conclusao-2026-12.md:180`; vem depois) mexe no **`LOADER_PROBLEM`** (carregador por apelido, `:169-170` e o bloco `:452-483`: desestruturação, `assignmentTarget`, posição de nome, `RF83_LEGIT`, `AC2` da 083) e no **L10 (2)** (custos e a palavra "espalhamento"). A B-128 mexe na regra (1) da `070` (`loaded` e `moduleSpec`, `:361-371`), em duas constantes novas (perto de `:170`), nos testes novos e no L10 **só no fragmento do pacote em expressão**.

| | B-128 (esta) | B-130 (depois) |
|---|---|---|
| Código | uma condição ao lado de `moduleSpec` (`:369-371`) e duas constantes | bloco `:452-483` e `RF83_LEGIT` |
| Testes | `REL-FIX-088 AC1` a `AC4` (fim do arquivo) | amostras no `REL-FIX-083 AC2` |
| Comentário | L10 (2): o fragmento "o pacote dentro de uma expressão…" e a conjunção antes de "carregador obtido…"; L11 novo | L10 (2): custos, "espalhamento" |
| **Sobreposição** | só a **linha física do L10 (`:17`)**, que é uma linha só: o rebase da B-130 dá conflito textual nela | idem |

Regras de convivência: (1) a B-130 não reintroduz a frase "o pacote dentro de uma expressão … B-128" no L10; (2) quem rebasear resolve mantendo as duas edições (a B-128 troca o fragmento final do item (2); a B-130 troca os custos no meio); (3) `REL-FIX-083 AC4` segue exigindo `B-128` no trecho do L10 em diante, e o L11 cumpre isso. A decisão 5 propõe mantê-las em stories separadas, B-128 primeiro.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (e na story). Amostras sintéticas, sem PII, como **texto**. Constantes: `RF41_MODULE = 'src/components/x/reexporta.ts'` (`:1279`), `RF70_NEXT_TS = 'src/app/x/error.ts'` (`:1462`), `RF70_MODULE_PROBLEM` (`:1464`), `assertAccused` (`:1283`), `assertClean` (`:1290`), `rf83Head` (`:1661`), `rf70Legit` (`:1497`), `rf83Legit` (`:1659`).

1. **AC1 (acusadas).** O teste `REL-FIX-088 AC1` acusa com `LOADER_ARGUMENT_PROBLEM` (`assertAccused`, o motivo novo em cada chamada) cada um dos **33 argumentos da tabela** (a1 a a33, texto letra a letra acima, com `PKG` = `'react-error-boundary'`; a30 a a33 pela D3 do `@po`) em **cada um dos 5 chamadores** `import`, `require`, `module.require`, `(require)` e `x.require`: `export const m = <chamador>(<argumento>)\n` em `RF41_MODULE` (**165 fontes**; hoje **0 de 165**, medido pelo `@po`; o protótipo do `@sm` acusa 145 e deixa as 20 de a30 a a33). Mais: (a) **arquivo e linha da chamada, um problema só**: `export const a = 1\n\nexport const m = import(\n  cond\n    ? 'react-error-boundary'\n    : 'react-error-boundary',\n)\n` dá exatamente `[ 'src/components/x/reexporta.ts:3: react-error-boundary dentro de uma expressão no argumento de import() ou require' ]` (por `rf83Head`); (b) `export const m = import(import('react-error-boundary'))\n` dá **2** problemas (um por chamada, custo aceito); (c) `export const m = import(cond ? 'react-error-boundary' : './x')\n` acusada também em `src/app/x/error.ts` (`RF70_NEXT_TS`) e em `src/components/x/reexporta.tsx`.
2. **AC2 (controles limpos e o literal sozinho).** O teste `REL-FIX-088 AC2` passa em `assertClean`: **c1** `export const m = import(cond ? './a' : './b')\n`; **c2** ``export const m = import(`./x/${n}`)\n``; **c3** `export const m = import(x)\n`; **c4** `export const m = import(cond ? 'react-error-boundary-x' : './x')\n`; **c5** `export const m = require(v || 'react-error-boundary-x')\n`; **c6** `export const o = { lib: 'react-error-boundary', p: cond ? 'react-error-boundary' : './x' }\n`; **c7** `export const o = { ['react-error-boundary']: 1 }\n`; **c8** `export const m = pick(cond ? 'react-error-boundary' : './x')\n` (chamada que não carrega módulo; D7 do `@po`, mata o `M13b`); mais `rf70Legit('R-L9', 'R-L10')` e `rf83Legit('R-L17')` (hoje e depois: 0 problema). O literal sozinho segue com **um só** problema e o motivo da `REL-FIX-070`: `export const a = 1\n\nexport const m = import('react-error-boundary' as string)\n` dá `['src/components/x/reexporta.ts:3: ' + RF70_MODULE_PROBLEM]` e `export const m = require('react-error-boundary')\n` dá `['src/components/x/reexporta.ts:1: ' + RF70_MODULE_PROBLEM]`.
3. **AC3 (limites declarados seguem passando).** O teste `REL-FIX-088 AC3` passa em `assertClean`: **l1** `const p = 'react-error-boundary'\nexport const m = import(p)\n`; **l2** `export const m = import('react-' + 'error-boundary')\n`; **l3** ``export const m = import(`react-error-${'boundary'}`)\n``; **l4** `const load = (p: string) => import(p)\nexport const m = load('react-error-boundary')\n`; **l5** `export type T = import('react-error-boundary').ErrorBoundary\nexport type U = typeof import('react-error-boundary')\n`; **l6** `export const m = import(x, { with: { t: 'react-error-boundary' } })\n`; **l7** `export const m = import(/react-error-boundary/.source)\n`; **l8** em `src/components/x/reexporta.tsx`: `export const m = import(String((<>react-error-boundary</>).props.children))\n`; **l9** `enum E { P = 'react-error-boundary' }\nexport const m = import(E.P)\n`; **l10** `const o = { p: 'react-error-boundary' }\nexport const m = import(o.p)\n` (l7 a l10 pela D4 e D7 do `@po`; hoje e depois: 0 problema, medido). Cada limite que o L11 diz que passa tem uma amostra aqui: se um deles passar a reprovar, o teste cai e o L11 muda junto (é para a frase não ficar falsa).
4. **AC4 (comentário de limites).** O teste `REL-FIX-088 AC4` lê o próprio arquivo e exige: o L10 não contém mais `import(true ? pacote : './x'), B-128)`; o L10 contém `não fica mais fora`, `LOADER_ARGUMENT_PROBLEM` e `L11`; existe `// L11. ` com os termos `REL-FIX-088`, `B-128`, `L9`, `LOADER_ARGUMENT_PROBLEM`, `loaded`, `loaderCall`, `REL-FIX-041 AC4`, `REL-FIX-070 AC5`, `ajudante`, `tipo de importação`, `2º argumento`, `L8`, `import(import(pacote))`, `pedaço de template`, `expressão regular`, `texto JSX`, `fora do 1º argumento` e `B-139` (cada termo aparece **uma vez** no L11, para o mutante que o tira morrer). O texto é o da seção "Textos exatos e regra de parada do gate" (o `@po`), que substitui "Texto exato dos comentários".
5. **AC5 (mensagem de falha com arquivo, linha e o que fazer).** O problema novo é `<arquivo>:<linha da chamada>: react-error-boundary dentro de uma expressão no argumento de import() ou require; conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)`: arquivo, linha, motivo e o que fazer. O trecho antes do primeiro `;` é `arquivo:linha: motivo` (o AC1 (a) o confere). Sem `FIX_HINT` (`:41`), que fala de função da lista de erros e engana aqui (precedente: `NEXT_COMPUTED_KEY_PROBLEM` e `LOADER_PROBLEM` não o usam).
6. **AC6 (totais só crescendo).** `grep -c '^test('` de **34** para **38**; arquivo mais `guardrails-sem-import` de **37** para **41**; pasta `guardrails` de **924** para **928**; `npm test` de **2455** para **2459** ("2455 + 4"). Se o `main` andar antes, medir de novo a base: "base mais 4".
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main -- web/tests/unit/guardrails/erros-nos-componentes.test.ts` mostra só linhas `+`, **exceto uma**: o L10 (`:17`), trocado só no texto dos dois fragmentos descritos; nenhum `skip`, `todo` ou `only`; os 34 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; `loaded`, `moduleSpec`, `unwrap`, `loaderCall`, `isForbiddenBoundaryModule`, `FORBIDDEN_BOUNDARY_MODULE` e `RF70_MODULE_PROBLEM` sem edição; os testes da `REL-FIX-027`, `041`, `070` e `083` passam **sem edição**. (Medido no protótipo do `@sm`: `+103 -1`; no do `@po`: `+112 -1`.)
8. **AC8 (regra da casa).** `guardrails-sem-import.test.ts` verde sem edição (o arquivo não tem `require(` nem `createRequire(` como código: as amostras são texto); o arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; cabeçalho de guardrail (`:1-5`) intacto.
9. **AC9 (falso positivo zero, sem exceção).** A regra devolve `[]` sobre o código real: `REL-FIX-027 AC8/AC10` verde (119 arquivos, 0 problema), sem lista de exceção, mínimo ou âncora nova ou mexida.
10. **AC10 (cada forma cai pela regra certa, medido).** Cada mutante da tabela (a do `@po`, em "Mutantes que `@dev` e `@qa` devem matar"), aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro, deixa vermelho o teste `REL-FIX-088` do seu AC (e os existentes onde a tabela diz), com a mensagem da regra (`não acusado por "react-error-boundary dentro de uma expressão…"`, o legítimo pelo rótulo, ou `L11 sem "…"`), e **não** com "trecho não encontrado". O `@dev` registra `falhou/total` e o teste que caiu.
11. **AC11 (vermelho antes do verde).** Com o verificador de hoje, as duas constantes e os quatro testes: caem `AC1` e `AC4`; `AC2` e `AC3` ficam verdes **por desenho** (descrevem o que já passa e deve seguir passando; o vermelho deles são os mutantes `M4`, `M12` e `M13`). Medido no protótipo final do `@sm` e reconferido no do `@po` (sem a regra e sem o L10/L11): 39 de 41 passam, 2 caem (`AC1` e `AC4`). O `@dev` registra.
12. **AC12 (nada fora do arquivo de teste).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem em outro teste.
13. **AC13 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere de categoria Unicode `Cf`, `Zs` fora de U+0020 nem CR (varredura por script Python; o `REL-FIX-027 AC24 (b)` já vigia o arquivo de teste). Caractere especial em amostra entra por escape.
14. **AC14 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Texto exato dos comentários

**Substituída** pela seção "Textos exatos e regra de parada do gate" (decisões do `@po`: L11, constantes e comentários mudaram); mantida como registro do `@sm`. O `@dev` segue a do `@po`.

Toda frase abaixo foi conferida no protótipo (cada trecho tem teste ou execução, na coluna da direita). Se a estrutura do código do `@dev` for diferente, a frase muda junto, e o `AC4` e o `AC3` seguram os termos e os limites.

**C1. L10 (`:17`), a única linha existente que muda.** Duas trocas de texto, o resto da linha fica:

| De | Para |
|---|---|
| `o pacote em variável (L8), carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4) e o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x'), B-128); (3) typeof error` | `o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error` |

Por que muda: a frase de hoje diz que `import(true ? pacote : './x')` **fica fora, declarado**; depois desta story é falsa (a1 reprova). O `REL-FIX-083 AC4` exige `B-128` do L10 em diante: o L10 e o L11 têm.

**C2. L11 novo (uma linha, logo depois do L10, antes de `import assert`):**

```text
// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: o texto de react-error-boundary (ou de subcaminho dele) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template com substituição ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')) e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote)), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo) e o pacote montado em tempo de execução ou em variável (L8).
```

| Trecho do L11 | Conferido por |
|---|---|
| "em qualquer ponto do 1º argumento de import(), require() ou x.require()" | `AC1`: 29 argumentos × 5 chamadores (`x.require` e `(require)` incluídos); `M2`, `M3` |
| as formas listadas (condicional, vírgula, `\|\|`, `??`, array, objeto, chamada de função, função invocada na hora, template com substituição, anotação de tipo) | `AC1` a1 a a29 (condicional a1 a a3; vírgula a4 a a6; `\|\|` a14 a a16; `??` a17 e a18; array a21 e a25; objeto a22; chamada de função a24; função invocada a19 e a20; template com substituição a23; tipo a28); `M5`, `M6`, `M15` |
| "um problema desta regra por chamada" | `AC1` (a) (pacote duas vezes, uma chamada, 1 problema); `M11` |
| "só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (… o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só)" | `AC2` (literal sozinho com um problema e o motivo `RF70_MODULE_PROBLEM`), `REL-FIX-070 AC5`; `M4` (3 de 41) |
| "onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall" | leitura (a regra fica ao lado de `loaded`/`moduleSpec`, `:361-371`); o `AC4` confere os termos `loaded` e `loaderCall` |
| "custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok'))" | `AC1` a5 |
| "dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote)))" | `AC1` (b): exatamente 2 |
| "ficam fora, declarados: o 2º argumento (import(x, { with: … }))" | `AC3` l6; `M12` |
| "o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote))" | `AC3` l4; `M13` |
| "o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo)" | `AC3` l5 |
| "o pacote montado em tempo de execução ou em variável (L8)" | `AC3` l1, l2, l3 |

**C3. L9 (1) (`:16`): não editar.** "ampliar a lista de embrulhos de unwrap (…) e o nome require em loaderCall" continua verdadeiro para o **chamador**; o L11 diz que o argumento agora é lido em qualquer ponto. Os termos do `REL-FIX-070 AC5` seguem no L9. **L8 (`:15`) e L6 (`:13`): não editar**: "montados em tempo de execução (concatenação, variável não literal) ficam fora" segue verdadeiro (`AC3` l1 a l3).

**C4. Constantes (acima de `FORBIDDEN_BOUNDARY_MODULE`, `:171`):**

```ts
/** REL-FIX-088 (B-128): o pacote proibido como texto em qualquer ponto do 1º argumento de import() ou require() (condicional, vírgula, ||, ??, função invocada na hora). */
const LOADER_ARGUMENT_PROBLEM = 'react-error-boundary dentro de uma expressão no argumento de import() ou require'
const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)'
```

**C5. Comentário da regra (no laço do `AC21 (c)`, logo antes do `if`):** `// REL-FIX-088 (B-128): o pacote dentro de uma expressão no 1º argumento (o literal sozinho já é acusado acima); um problema por chamada.`

**C6. Seção dos testes (cabeçalho e constantes):**
- `// REL-FIX-088 (B-128): o pacote proibido dentro de uma expressão no argumento de import(), require() e x.require()`
- `/** Chamadores carregadores (o texto antes do parêntese): loaderCall, depois dos embrulhos de unwrap. */` (sobre `RF88_CALLEES`)
- `/** Cada forma é o 1º argumento; todas passavam no guardrail antes da REL-FIX-088 (a coluna "hoje" da story). */` (sobre `RF88_ARGS`; medido: 0 de 145 hoje)

**C7. Comentários dentro do `AC1`:**
- `// Arquivo e linha da chamada (não do literal), e um só problema por chamada mesmo com o pacote duas vezes.` (`M10`, `M11`)
- `// Uma chamada carregadora dentro de outra: um problema por chamada (custo aceito, L11).` (b)
- `// A regra não depende do caminho nem da extensão: vale em fronteira do Next e em .tsx.` (c)

Comentário que **não** se escreve: "sem tirar o da fronteira" (o teste só confere o motivo novo; a frase seria falsa por não ser conferida) e qualquer "fecha toda forma de carregar o pacote" (o L11 lista o que fica fora).

## Mutantes que `@dev` e `@qa` devem matar

Tabela do `@po` (substitui a do `@sm`). Cada mutante aplicado **sozinho** ao arquivo **depois** dos acréscimos (desenho do `@po`), com contagem do trecho trocado conferida por script (x1 em todos, salvo o M27, x3, o mesmo `; B-139)` nos três limites). Resultado medido pelo `@po` em cópia de `52b8298` (arquivo mais `guardrails-sem-import` = 41 testes; script em `/tmp/claude-0/s/033409223554/scratchpad/po-b128/mutants.py`, saída em `mutants.txt`). "morto (1/41)" = cai 1 teste, pela mensagem da regra, nunca por "trecho não encontrado".

| # | Mutação | `@po` | Mata |
|---|---|---|---|
| M1 | sem a regra (`if (false && …)`) | morto (1/41) | AC1 |
| M2 | só `import(` (`node.expression.kind === ImportKeyword`) | morto (1/41) | AC1 (`require`, `module.require`, `(require)`, `x.require`) |
| M3 | só `import(` e `require` identificador | morto (1/41) | AC1 (`module.require`, `x.require`) |
| M4 | sem `!ts.isStringLiteralLike(loaded)` | **morto (3/41)** | `REL-FIX-070 AC5`, `AC1` ((b) passa de 2 para 3) e `AC2` (literal sozinho com dois) |
| M5 | lê só `loaded` (`[loaded, ...descendants(loaded)]`) | morto (1/41) | AC1 (a28) |
| M6 | sem descer (só `[node.arguments[0]]`) | morto (1/41) | AC1 |
| M7 | sem a raiz (só os descendentes) | **vivo (0/41), equivalente**: se `loaded` não é literal, `arguments[0]` também não é | sem ação |
| M8 | só o pacote exato (sem subcaminho) | morto (1/41) | AC1 (a27) |
| M9 | só `ts.isStringLiteral` (sem `ts.isTemplateLiteralToken`) | morto (1/41) | AC1 (a11, a29 a a33) |
| M10 | linha do literal no lugar da linha da chamada | morto (1/41) | AC1 (a), linha 3 e não 5 |
| M11 | um problema por literal | morto (1/41) | AC1 (a), pacote duas vezes |
| M12 | lê todos os argumentos | morto (1/41) | AC3 (l6) |
| M13 | qualquer chamada, pulando só o `loaded` literal (o do `@sm`) | morto (2/41) | AC2 (c8) e AC3 (l4) |
| M13b | qualquer chamada, pulando argumento literal (`@po`) | morto (1/41) | AC2 (c8); sem o c8 ficava **vivo** (medido) |
| M14 | motivo da `REL-FIX-070` no lugar do `LOADER_ARGUMENT_PROBLEM` | morto (1/41) | AC1 |
| M15 | pula o literal em posição de tipo (`!ts.isLiteralTypeNode(part.parent)`) | morto (1/41) | AC1 (a28) |
| M16 | sem o `// L11. ` | morto (1/41) | AC4 |
| M17 | L10 volta a pôr o pacote em expressão entre os que ficam fora | morto (1/41) | AC4 |
| M18 | L11 sem `ajudante` | morto (1/41) | AC4 |
| M19 | L11 sem `tipo de importação` | morto (1/41) | AC4 |
| M20 | L11 sem `2º argumento` | morto (1/41) | AC4 |
| M21 | `ts.isStringLiteralLike` no lugar do predicado (sem cabeça, meio e cauda: o protótipo do `@sm`) | morto (1/41) | AC1 (a30 a a33) |
| M22 | só cabeça de template (`ts.isStringLiteralLike(part) \|\| ts.isTemplateHead(part)`) | morto (1/41) | AC1 (a31, a32) |
| M23 | lê também expressão regular (corpo entre as barras) | morto (1/41) | AC3 (l7): o limite declarado não pode virar reprovação sem o L11 mudar |
| M24 | L11 sem `pedaço de template` | morto (1/41) | AC4 |
| M25 | L11 sem `expressão regular` e `texto JSX` | morto (1/41) | AC4 |
| M26 | L11 sem `fora do 1º argumento` | morto (1/41) | AC4 |
| M27 | L11 sem `B-139` | morto (1/41) | AC4 |
| **Legítimos (não podem reprovar)** | c1 a c8, R-L9, R-L10, R-L17, `{ lib: 'react-error-boundary' }` (`041 AC4`), fonte real (427 arquivos `.ts/.tsx` de `src` e `tests`: 0 achado da regra nova) | 0 acusado | AC2, AC9 |
| **Custos declarados (reprovam por desenho)** | a5; a28 e `import(v as 'react-error-boundary')`; a33; `import(import(PKG))` com 2 problemas; `require(...[PKG])` com 2 (o `LOADER_PROBLEM` e o novo) | acusados (medido); 0 no código real | AC1, AC4 (L11) |
| **Limites (seguem passando, declarados)** | l1 a l10 (E04, E05, E06, T1, T2, L8, expressão regular, texto JSX, enum e objeto fora do argumento) | passam | AC3, AC4 (L11) |

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-083` (story e gate: D3, `[AUTO-DECISION]` da B-128, L10), a `REL-FIX-070` (AC1 e AC5) e `erros-nos-componentes.test.ts` (`:106-130`, `:169-176`, `:355-371`, `:1279-1292`, `:1378-1401`, `:1459-1520`, `:1573-1595`, `:1626-1661`, `:1747-1758`). (`@dev`: lidos `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira e os trechos do arquivo de teste; as stories e o gate da `REL-FIX-083` e da `REL-FIX-070` **não** foram relidos, só o que esta story cita deles.)
- [x] Base: contagens do arquivo (34), do arquivo mais `guardrails-sem-import` (37), da pasta (924) e do `npm test` (2455) na cabeça do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link. (`@dev`: medidos 34, 37/37 e 924/924 no worktree em `8398476`; o `npm test` da base **não** foi rodado pelo `@dev`, o 2455 é do `@sm` e do `@po`; `origin/main` andou para `1ec3377` só em `docs/`, nada em `web/`.)
- [x] **Vermelho (AC1, AC4):** as duas constantes, `RF88_PKG`, `RF88_CALLEES`, `RF88_ARGS`, `rf88` e os quatro testes, **sem** a regra e **sem** o L10/L11; ver `AC1` e `AC4` caírem (e `AC2`, `AC3` verdes por desenho).
- [x] **Verde:** acrescentar a regra ao lado de `moduleSpec`; ver 41/41; varredura real (`REL-FIX-027 AC8/AC10`) 0 problema.
- [x] **Comentários:** a troca do L10, o L11 e os comentários T3 a T5, exatamente como na seção "Textos exatos e regra de parada do gate" (do `@po`); `AC4` verde.
- [x] Conferir AC7 (`git diff -U0`: só `+`, salvo o L10), AC6 (contagens), AC8, AC9, AC12, AC13.
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.") e a pasta `guardrails`.
- [x] Mutantes (AC10): cada um sozinho em cópia; registrar `falhou/total` e o teste que caiu; apagar a cópia.
- [x] Frase a frase do L10 (T1) e do L11 (T2): cada trecho conferido por execução na cabeça (a tabela do T2 é o roteiro).
- [x] Marcar as caixas, preencher a File List real, o Dev Agent Record e o Change Log.

## Riscos

1. **Conflito de linha com a B-130.** O L10 é uma linha só; a B-130 edita o item (2) da mesma linha. O rebase de quem vier depois dá conflito textual; a resolução é manter as duas edições (ver "Fronteira com a B-130").
2. **Frase falsa no comentário de limites.** É o que mais custou rodadas de gate em stories anteriores (o L10 (2) da `083`, duas vezes). Mitigação: o texto exato está acima, cada trecho do L11 tem teste ou execução, o `AC3` fixa cada "fica fora" como passando e o `AC4` fixa os termos. Quem mudar o desenho muda a frase e o teste juntos.
3. **Falso positivo em refatoração legítima.** A regra só reage ao **texto do pacote** no argumento: não cobra nada de `import(x)`, `` import(`./x/${n}`) `` nem de outro pacote. Custos: pacote lido e descartado (a5), em anotação de tipo (a28) e em chave computada de objeto dentro do argumento reprovam. 0 no código real.
4. **Dois problemas para um literal.** `import(import(PKG))` (um por chamada) e `require(...[PKG])` (espalhamento da `083` mais a regra nova) dão dois; é ruído, não burla; custo declarado no L11 (o espalhamento fica de fora do L11 por ser regra da `083`, mas está em "Custos" da story).
5. **Teste que passa pela razão errada.** `assertAccused` só confere que algum problema contém o motivo; o `@dev` põe `LOADER_ARGUMENT_PROBLEM` em cada chamada (M14).
6. **O arquivo não pode conter `require(` nem `createRequire(` como código** (`guardrails-sem-import.test.ts:38`): as amostras são texto; o protótipo roda 41/41 com a pasta inteira.
7. **Defesa de fundo que some.** Hoje o `typecheck` barra `import('react-error-boundary')` literal (TS2307) só porque o pacote não está instalado. Instalar o pacote tira essa rede; o guardrail é a barreira que fica. Não é desta story.
8. **Totais mudam se o `main` andar.** Base 2455 e pasta 924 são de `39552e2`: "base mais 4".
9. **Caractere invisível** em edição futura (AC13).

## Fora de escopo

- Qualquer mudança em `web/src`, em `.github/` e em `supabase/`.
- **A B-130** inteira: o `LOADER_PROBLEM`, as amostras do `AC2` da `083`, a desestruturação por atribuição, o espalhamento de objeto, os custos do L10 (2) e `RF83_LEGIT`.
- Editar qualquer um dos 34 testes de hoje, `loaded`, `moduleSpec`, `unwrap`, `loaderCall`, `staticName`, `typeOnly`, `isForbiddenBoundaryModule` ou `RF70_LEGIT`/`RF83_LEGIT`; a única linha existente que muda é o L10 (`:17`), só texto.
- Os irmãos E04 (ajudante do projeto) e T1, T2 (tipo de importação): ficam declarados no L11; fechá-los é desenho novo (E04 vira "pacote em argumento de qualquer chamada", a alternativa C da D2 da `083`, que derrubava o `REL-FIX-070 AC5`; T1 e T2 são `ImportTypeNode`, não chamada). Linha nova proposta em "Texto proposto para o plano".
- O pacote montado em tempo de execução (L8), a ofuscação (L4), `.require` como valor em outro receptor e o carregador obtido sem nomear `require` nem `createRequire` (L10).
- `react-error-boundary` e qualquer outra biblioteca de fronteira (L6): adotá-la exige story com regra própria.
- Teste de comportamento no navegador, Turbopack e E2E; editar o plano, os gates, os workflows ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).

## Não conferido (registro do `@sm`)

- **Nenhuma forma, regra ou mutante foi aplicado na árvore**; tudo na cópia. O **protótipo não é a implementação** (uma condição de uma linha e quatro testes; a forma final do código e dos nomes é do `@dev`). Totais do protótipo: arquivo 38, arquivo mais `guardrails-sem-import` 41, pasta 928, `npm test` 2459/2459 com "Piso de cobertura: OK.", `lint` 0, `typecheck` 0.
- **Os 20 mutantes são do meu protótipo**; o `@dev` refaz sobre a implementação real e o `@qa` ataca com os dele. O M7 é equivalente por leitura (a raiz do argumento nunca é literal quando `loaded` não é); não foi medido com `tsc`.
- **Plantio como arquivo real:** os 87 arquivos (29 argumentos × `import`, `require`, `module.require`) e os 108 do primeiro lote (formas da sonda, controles e limites) passaram por `tsc` e `eslint`; `(require)` e `x.require` com expressão só passaram pela sonda do guardrail (a exceção é a E07, `(require)(c ? PKG : './x')`, plantada: `eslint` barra, `tsc` 0). O `eslint` da pasta foi o do projeto; nenhuma execução do `npm run lint` com os arquivos plantados.
- **`import(` com 2º argumento de opções** (`with`): só a amostra l6/E06; a semântica de atributos de importação no Node e no bundler (SWC, Turbopack) não foi conferida.
- **O que o bundler do Next faz** com `import(cond ? PKG : './x')` em tempo de build (se tenta resolver os dois ramos): não conferido (`next build`, Turbopack, navegador, E2E não rodados).
- **A medição "do `@po`"** da linha B-128 (cópia de `d838e17`) **não foi reproduzida com aquele protótipo**: o hash `d838e17` não existe nesta árvore (`git cat-file`: nome inválido); medi tudo em `39552e2`.
- **CI, Node 22.18.0, outros sistemas, CodeRabbit** (CLI só no WSL do dono): não executados. **Máquina carregada** (outros agentes): tempos não valem como medida; só os resultados.
- A **estimativa de 0,1 d** é palpite (a da linha), não medida.
- **`.tsx`:** o `AC1` (c) tem uma amostra em `.tsx`; as outras são `.ts`. `<string>(…)` (a10) não é válido em `.tsx` (só entra nas amostras `.ts`).

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário; o guardrail protege exatamente este invariante (motivo do erro fora da tela e do log). Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC14).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | por acréscimo (protótipo do `@po`: `+112 -1`): `LOADER_ARGUMENT_PROBLEM` e `LOADER_ARGUMENT_HINT` (acima de `FORBIDDEN_BOUNDARY_MODULE`); a condição ao lado de `moduleSpec`; `RF88_PKG`, `RF88_CALLEES`, `RF88_ARGS`, `rf88` e os testes `REL-FIX-088 AC1` a `AC4` (fim do arquivo); o L10 (`:17`, só texto, a única linha `-`) e o L11 novo |
| `docs/stories/REL-FIX-088.guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | Regra: A (o pacote em qualquer ponto do 1º argumento), B (exigir especificador literal) ou C (só declarar)? | **A.** B fecha mais (inclusive variável, L8) mas reprova código legítimo futuro sem relação com o pacote e contradiz o L8; C deixa 145 de 145. A é a do conserto candidato da linha, 0 falso positivo medido |
| 2 | Motivo próprio (`LOADER_ARGUMENT_PROBLEM` com `conserto:`) ou reusar o da `REL-FIX-041 AC4`? | **Próprio.** A linha pede "motivo próprio"; só com ele o `AC1` prova que a regra nova disparou (M14) e a mensagem diz o que fazer |
| 3 | Ler também a anotação de tipo (`v as 'react-error-boundary'`, E03, `tsc` 0 e `eslint` 0), por `node.arguments[0]` e não por `loaded`? | **Sim.** Mais simples (nenhum filtro de nó de tipo) e fecha a E03; custo: reprova o pacote só em tipo no argumento (0 no real). Declarado no L11 (a lista inclui "anotação de tipo") |
| 4 | Os irmãos que ficam fora (E04 ajudante, T1 e T2 tipo de importação): declarar no L11 (proposta) ou fechar nesta story? | **Declarar e abrir linha nova.** Não são "dentro de uma expressão no argumento"; E04 reabre a alternativa C da `083` (derruba `REL-FIX-070 AC5` se não pular a chamada já acusada) e T1/T2 são outro nó. Texto da linha em "Texto proposto para o plano" |
| 5 | A B-130 vai na mesma story (a linha da B-130 diz "pode ir na mesma story da B-128") ou separada, B-128 primeiro? | **Separada, B-128 primeiro.** Origem e conserto diferentes; a B-130 tem 4 itens e três decisões de desenho; só o L10 (`:17`) sobrepõe, e é conflito textual simples |
| 6 | `import(import(PKG))` e `require(...[PKG])` dão dois problemas: aceitar ou deduplicar (não descer em chamada carregadora aninhada)? | **Aceitar.** Ruído, não burla; deduplicar é mais uma condição e mais um mutante. Declarado no L11 (só o aninhado) |
| 7 | Fixar os limites como testes que passam (`AC3`)? | **Sim.** É o que impede a frase "fica fora" de ficar falsa em silêncio (a falha mais cara das stories anteriores); custo: um teste, e quem fechar um limite atualiza o L11 junto |
| 8 | Editar o L10 (`:17`) no lugar (a única linha existente que muda) e acrescentar o L11? | **Sim.** A frase de hoje fica falsa com a story; deixá-la é o defeito que a `083` corrigiu no L9 (4) |
| 9 | Estimativa: manter **0,1 d**? | **Manter** (palpite, não medido): uma condição, quatro testes, mutantes com receita; o protótipo roda verde |
| 10 | Ajustar a linha B-128 do plano no fechamento (divergências abaixo)? | **Sim.** Quem fecha é o orquestrador |

## Divergências entre a linha B-128 do plano e o código desta árvore

1. A linha diz "(medido pelo `@po` em cópia de `d838e17`, base `9b42d0d`)". `d838e17` **não existe** nesta árvore (`git cat-file`: nome inválido); `9b42d0d` existe. Reproduzi em `39552e2` (base atual).
2. "`import(true ? … : './x')` passa também no `typecheck` e no `lint`": **confirmado** (L1: guardrail 0, `tsc` 0, `eslint` 0).
3. "em `require(true ? … : './x')` só o `lint` barra": **confirmado, mas não é específico**: o `eslint` do projeto dá `@typescript-eslint/no-require-imports` em **todo** `require(` plantado em `src/components` (29 de 29 formas `require`, e o controle direto também). E a linha não cita `module.require(true ? … : './x')`, que passa no guardrail, no `tsc` e no `eslint` (E08; 24 das 29 formas passam nos três com `module.require`).
4. "com OU lógico e `'./x'` só o `typecheck` barra (TS2872)": **confirmado só com literal à esquerda** (a14 `'react-error-boundary' || './x'` e a15 `'./x' || 'react-error-boundary'`: TS2872; `??` com literal à esquerda: TS2869, a17). Com variável à esquerda (a16 `v || PKG`, a18 `v ?? PKG`) passa no `tsc` e no `eslint` (`import` e `module.require`).
5. "`require(('./x', …))` e `import([…][0])` passam no guardrail (só sonda)": **confirmado como arquivo real**: o guardrail não acusa. Acréscimo: `require(('./x', PKG))` e `import(('./x', PKG))` o `tsc` **barra** (TS2695, vírgula com lado esquerdo sem efeito); com efeito na frente (`(f(), PKG)`, a6/E01/E02) passa no `tsc` e no `eslint`; `import([PKG][0])` (a21) passa nos três.
6. "Conserto candidato: reprovar a chamada carregadora cujo argumento contém o literal do pacote (ou subcaminho) em qualquer ponto, sem repetir o problema que `loaded` já dá (o `REL-FIX-070 AC5` exige um só)": **é a alternativa A**; confirmado que `AC5` exige um só (`:1577-1578`) e que sem a condição `!isStringLiteralLike(loaded)` o `AC5` cai (M4).
7. "Anterior à B-119: a regra (1) da `REL-FIX-070` lê só o literal desembrulhado (`loaded`)": **confirmado** (`:361-371`).
8. "Nenhum caso existe hoje": **confirmado** (0 ocorrência de `react-error-boundary` em `web/src`, `web/package.json` e nos `package-lock.json`; 119 arquivos da varredura real com 0 problema).
9. A linha não diz que `import('react-error-boundary')` sozinho já dá **TS2307** no `typecheck` (pacote não instalado) e as formas com expressão não; defesa de fundo que some se o pacote for instalado.
10. A linha não cita as formas irmãs medidas aqui: o pacote só na anotação de tipo (`import(v as 'react-error-boundary')`, E03, passa nos três), o ajudante do projeto (E04) e o tipo de importação (T1, T2).

## Texto proposto para o plano (proposta do `@sm`, substituída)

Substituída pela seção "Texto proposto para o plano" do `@po`, mais abaixo (linha B-139, com expressão regular e texto JSX).

**Linha nova (fora desta story, baixa prioridade; o número é do orquestrador):**

```text
| B-NN | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-088` (B-128), só teste: o pacote `react-error-boundary` com o literal inteiro no fonte, fora do argumento de uma chamada carregadora, passa no guardrail (medido em cópia de `39552e2`, com o protótipo da B-128): (1) repassado a um ajudante do projeto (`const load = (p: string) => import(p)` e `load('react-error-boundary')`), com `typecheck` e `lint` verdes; (2) em tipo de importação sem chamada (`export type T = import('react-error-boundary').ErrorBoundary` e `typeof import('react-error-boundary')`, o `typecheck` só barra com TS2307 enquanto o pacote não está instalado). Os dois ficam declarados no L11 da `REL-FIX-088`. Conserto candidato: (1) ler o pacote em argumento de qualquer chamada, pulando a que `loaded` já acusa (a alternativa C da D2 da `REL-FIX-083`, que derrubava o `REL-FIX-070 AC5` sem o pulo), ou manter declarado; (2) reprovar `ImportTypeNode` com o pacote, ou manter declarado. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-128 | 0,1 d (palpite, não medido) | os dois reprovam com motivo próprio ou ficam declarados no comentário de limites; `REL-FIX-070 AC5` e `REL-FIX-088` sem afrouxar; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes |
```

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, `arquivo:linha` conferido em `39552e2`) | OK |
| Relação com o plano e dependência (B-119 concluída, no `main`; fronteira com a B-130 escrita) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (linha B-128 do plano, `REL-FIX-083` D3 e `[AUTO-DECISION]`, `REL-FIX-070 AC5`, `REL-FIX-041 AC4`, L10) | OK |
| Autocontida: 29 formas com `tsc`, `eslint` e tipo por forma, 5 formas da linha, 108 arquivos plantados, protótipo contra o real, 20 mutantes, totais do protótipo | OK |
| Casos de borda: literal sozinho (um problema só), pacote duas vezes, chamada em várias linhas, chamada dentro de chamada, `.ts`, `.tsx` e fronteira do Next, `module.require` e `x.require`, tipo `as 'react-error-boundary'`, 2º argumento | OK |
| Teste: vermelho pelo verificador de hoje (AC11), verde no fonte real, legítimos e limites verdes, mutantes mortos **pela regra certa**, falso positivo 0 | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| Comentários de limites: texto exato, cada trecho com teste ou execução (C1 a C7) | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | dez decisões do `@po`; estimativa não medida; os totais 34, 37, 924 e 2455 mudam se outra story entrar antes |

`[AUTO-DECISION]` Regra por acréscimo, sem editar `loaded`, `unwrap`, `loaderCall` nem `isForbiddenBoundaryModule` → motivo: o `REL-FIX-070 AC5` exige um só problema para o literal sozinho; a condição `!isStringLiteralLike(loaded)` mantém a regra de hoje intacta.
`[AUTO-DECISION]` Ler `node.arguments[0]` sem desembrulhar → motivo: o `unwrap` joga fora a anotação de tipo, e `import(v as 'react-error-boundary')` passa nos três hoje (E03).
`[AUTO-DECISION]` Motivo próprio com `conserto:` e sem `FIX_HINT` → motivo: a linha pede "motivo próprio"; o `FIX_HINT` fala de função da lista de erros e engana para o pacote; precedente `NEXT_COMPUTED_KEY_PROBLEM` e `LOADER_PROBLEM`.
`[AUTO-DECISION]` Declarar E04, T1 e T2 como limites e propor linha nova → motivo: não são "dentro de uma expressão no argumento"; E04 reabre a alternativa C da `083`.
`[AUTO-DECISION]` `AC3` fixa os limites como testes que passam → motivo: frase "fica fora" que vira falsa em silêncio foi o que mais custou rodadas de gate.
`[AUTO-DECISION]` Não deduplicar `import(import(PKG))` → motivo: ruído, não burla; mais uma condição e mais um mutante.

## Validação do `@po`

**Veredito: GO 9/10.** Pax (`@po`), 2026-12-14, tarefa `validate-next-story` em modo autônomo, sobre `52b8298` (story Draft em cima de `39552e2`).

**Como foi conferido.** Cópias `git archive HEAD` do repositório inteiro fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/po-b128/`: `copy-base`, `copy-proto` com o `proto.diff` do `@sm`, `copy-po` com o desenho do `@po`, `copy-plant` para plantio), `web/node_modules` por link, Node v22.23.5. Sonda (`probe.mts`, verificador recortado do arquivo de teste) sobre 213 fontes; plantio de 121 arquivos reais em `src/components/zz/` com `tsc --noEmit -p .`, `eslint` da pasta e a varredura real (`REL-FIX-027 AC8/AC10`); 28 mutantes um por vez; `npm test`, `lint` e `typecheck` da raiz. Nada aplicado na árvore além desta story. Diff do protótipo do `@po`: `po.diff`.

**Afirmações centrais do `@sm`, conferidas por execução:**

| Afirmação | Resultado do `@po` |
|---|---|
| As 6 formas da linha passam hoje (L1 a L5, L3b), com `tsc` e `eslint` da tabela | **Confirmado**: sonda 0 de 6; plantadas: L1 0/0, L2 `eslint` (`no-require-imports`), L3 e L3b TS2872, L4 TS2695 e `eslint`, L5 0/0 |
| 0 de 145 hoje; protótipo 145 de 145 | **Confirmado** na sonda (base 0/145, protótipo do `@sm` 145/145) |
| 87 arquivos: `tsc` barra 15, `eslint` 29, passam nos três 48 (24 `import`, 24 `module.require`) | **Confirmado** (mesmos números; varredura real de hoje verde com os 87, protótipo do `@sm` acusa 87 de 87) |
| Protótipo não acusa nada real | **Confirmado**: 0 achado da regra nova em 427 arquivos `.ts/.tsx` de `src` e `tests`; `REL-FIX-027 AC8/AC10` verde |
| `npm test` 2455 → 2459, pasta 924 → 928, arquivo 34 → 38, `lint` e `typecheck` 0 | **Confirmado** com o protótipo do `@po`: base 2455/2455; `copy-po` 2459/2459, "Piso de cobertura: OK."; pasta `guardrails` 924 → 928; arquivo mais `guardrails-sem-import` 41/41; `npm run lint` 0; `npm run typecheck` 0 |
| Vermelho antes do verde (AC11): caem só `AC1` e `AC4` | **Confirmado** no desenho do `@po` (39/41) |
| 20 mutantes mortos, M7 equivalente | **Confirmado com ressalva**: o M13 do `@sm` morre; uma variante mais forte (M13b: qualquer chamada, pulando argumento literal) ficava **viva** sem uma amostra legítima de chamada que não carrega módulo; corrigido com o c8 (D7) |

**Ataque ao desenho recomendado (A).**

(a) **Burla real da mesma classe, deixada pelo protótipo do `@sm`:** o nome inteiro como **cabeça, meio ou cauda de template com substituição** (`` import(`react-error-boundary${''}`) ``, `` `${''}react-error-boundary` ``, `` `${''}react-error-boundary${''}` ``, `` `react-error-boundary/${'dist'}` ``, `` String.raw`react-error-boundary${''}` ``, também dentro de condicional e com escape `\x6f`). O predicado `ts.isStringLiteralLike` só vê `StringLiteral` e template **sem** substituição. Plantadas: `tsc` 0 e `eslint` 0 em todas (`import` e `module.require`); varredura real com o protótipo do `@sm`: passam (0 de 8). Pior: o L11 proposto dizia "template com substituição" entre as formas que reprovam, o que ficaria **falso**. Fechada pela D3 (predicado `ts.isStringLiteral(part) || ts.isTemplateLiteralToken(part)`): 20 de 20 na sonda (a30 a a33 × 5), 8 de 8 plantadas acusadas.

(b) **Mesma família, declaradas como limite (D4):** nome em **expressão regular** convertida (`import(/react-error-boundary/.source)`) e em **texto JSX** (`import(String((<>react-error-boundary</>).props.children))`, `.tsx`): `tsc` 0, `eslint` 0, passam. Motivo do limite: não são literal de texto; o texto do módulo só existe depois de uma conversão em execução (`.source`, `.props.children`), como no L8; fechar pede uma condição por tipo de nó (o M23 mostra que cabe) e uma decisão sobre texto JSX com espaços; 0 ocorrência hoje; vai para a **B-139** com amostra no `AC3` (l7, l8). Texto do pacote **fora do argumento** (`enum E { P = pacote }` e `import(E.P)`; `const o = { p: pacote }` e `import(o.p)`): `tsc` 0, `eslint` 0, passam; é o L8 (variável), agora dito com todas as letras no L11 e fixado no `AC3` (l9, l10).

(c) **Seguem acusadas sem ajuste** (sonda): escape `\x6f` em literal, `require?.(…)`, `module?.require(…)`, `module['require'](…)` (mais o `LOADER_PROBLEM` da 083), `await` no argumento, `satisfies` com o tipo do pacote, valor padrão de parâmetro em função invocada, chave de objeto de texto ou computada dentro do argumento, espalhamento `import(...[c ? pacote : x])` (2 problemas, custo da story). **Não são burla:** `import('./x' as 'react-error-boundary')` (o valor é `'./x'`), `import.meta.resolve(…)` (não carrega), `new Function(…)` (L4).

(d) **Falso positivo plausível:** nenhum achado no código real (427 arquivos). Legítimos conferidos limpos: `import(cond ? './a' : './b')`, `` import(`./locales/${lang}.json`) ``, `import(pick('./x', 'react-error-boundary não instalado'))` (texto diferente do pacote), `import('./x').catch(() => pacote)` (fora do argumento), `'react-error-boundary-x'`, `'./react-error-boundary'`, `` `./react-error-boundary/${n}` ``, opções `{ with: { type: 'json' } }`. Custos reais (todos declarados): pacote lido e descartado (a5), pacote só no tipo (a28, `v as pacote`: **não é burla**, o valor é `v`; é custo, não fechamento da E03), cabeça de template igual ao pacote que monta outro nome (a33).

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | forma, arquivo e "só teste" no título |
| 2 | Descrição completa | 1 | linguagem simples para o dono e `arquivo:linha` conferidos |
| 3 | ACs testáveis | 1 | cada fonte letra a letra, motivo esperado, linha e contagem |
| 4 | Escopo (dentro e fora) | 1 | um arquivo de teste; fronteira com a B-130 escrita |
| 5 | Dependências | 1 | B-119 Done no `main`; base `39552e2` medida |
| 6 | Estimativa | 1 | 0,1 d, palpite declarado |
| 7 | Valor | 1 | invariante 7; falso positivo 0 medido |
| 8 | Riscos | 1 | frase falsa, conflito do L10, dois problemas, defesa de fundo TS2307 |
| 9 | Critério de pronto | 1 | AC6, AC7, AC11, AC14 |
| 10 | Alinhamento com a origem | **0** | o desenho deixava a burla do template com substituição (mesma classe que a linha pede fechar) e o L11 proposto afirmava cobri-la; o M13b ficava vivo; corrigido pelas D3 e D7 |

**Total: 9/10, GO.** Nada bloqueia o `@dev`.

## Decisões do `@po` (prevalecem sobre o Desenho)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **A** (o pacote em qualquer ponto do 1º argumento da chamada carregadora), não B, C, D nem E | A fecha a classe com uma condição e 0 falso positivo real; B reprova código sem relação com o pacote e contradiz o L8; C deixa 165 de 165; D só vê 13 de 29 tipos; E derruba o `REL-FIX-041 AC4` |
| D2 | **Motivo próprio** `LOADER_ARGUMENT_PROBLEM` com `LOADER_ARGUMENT_HINT`, sem `FIX_HINT` | a linha pede motivo próprio; só ele prova que a regra nova disparou (M14); `FIX_HINT` fala da lista de erros e engana |
| D3 | **Ler texto e pedaços de template**: o predicado é `(ts.isStringLiteral(part) \|\| ts.isTemplateLiteralToken(part)) && isForbiddenBoundaryModule(part.text)`, sobre `[node.arguments[0], ...descendants(node.arguments[0])]` (sem desembrulhar; a anotação de tipo segue lida); `AC1` ganha a30 a a33 | burla real da classe achada no ataque (cabeça, meio e cauda de template; `tsc` 0, `eslint` 0) e o L11 afirmava "template com substituição"; uma troca de predicado, 0 falso positivo real; ler o tipo é o mais simples (sem filtro) e custa só o pacote no tipo do argumento (custo declarado, não fechamento) |
| D4 | **Declarar no L11 e abrir a B-139** para o ajudante (E04), o tipo de importação (T1, T2), a expressão regular e o texto JSX; o 2º argumento e o texto fora do argumento (variável, enum, objeto; L8) ficam declarados sem linha | não são literal de texto no 1º argumento; cada um pede desenho próprio; 0 ocorrência hoje; o 2º argumento de `import()` não é especificador e o L8 já é limite antigo |
| D5 | **B-130 separada, B-128 primeiro** | origem e conserto diferentes; a B-130 tem quatro itens e decisões próprias; só a linha física do L10 (`:17`) sobrepõe, conflito textual simples (regras de convivência em "Fronteira com a B-130") |
| D6 | **Aceitar** os dois problemas de `import(import(PKG))` e de `require(...[PKG])` | ruído, não burla; deduplicar é mais uma condição e mais um mutante; o aninhado está no L11 |
| D7 | **Sim, fixar os limites no `AC3`** (l1 a l10, com l7 a l10 novos) e o legítimo **c8** no `AC2` | cada "fica fora" do L11 tem amostra que passa (M23 mostra que o limite morde); o c8 mata o M13b, vivo sem ele |
| D8 | **Sim**: editar o L10 (`:17`) no lugar, só texto, e acrescentar o L11 | a frase de hoje fica falsa com a story; é a única linha `-` do diff |
| D9 | **Manter 0,1 d** (palpite, não medido) | uma condição, quatro testes; o protótipo do `@po` roda verde; a D3 troca só o predicado e soma 8 linhas de amostra |
| D10 | **Sim**: o orquestrador ajusta a linha B-128 no fechamento, a B-130 e cria a B-139 (texto abaixo) | as divergências 1 a 10 do `@sm` foram conferidas (1 a 8 por execução; 9 e 10 por leitura e sonda) |

`[AUTO-DECISION]` Template com substituição → fechar nesta story (motivo: mesma classe, burla real com `tsc` e `eslint` verdes, e o L11 proposto ficaria falso; troca de predicado de uma linha).
`[AUTO-DECISION]` Expressão regular e texto JSX → limite declarado e B-139 (motivo: o texto só vira especificador por conversão em execução, como o L8; 0 caso hoje; manter a story mínima).
`[AUTO-DECISION]` M13b vivo → amostra c8 no `AC2` (motivo: um dado de teste, sem mudar a regra).

## Textos exatos e regra de parada do gate

Toda frase abaixo foi conferida no protótipo do `@po` (`copy-po`, 41/41; `po.diff`). O `@dev` escreve **letra a letra**; se a estrutura do código mudar, a frase muda junto e o `@po` é consultado antes do gate.

**T1. L10 (`:17`), a única linha existente que muda.** Uma troca, o resto da linha fica:

| De | Para |
|---|---|
| `o pacote em variável (L8), carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4) e o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x'), B-128); (3) typeof error` | `o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error` |

Sustentação: "não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM" ← `AC1` a1 (e as 165); M17 (o L10 antigo) morto pelo `AC4`.

**T2. L11 novo** (uma linha, logo depois do L10, antes de `import assert`):

```text
// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')) e o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-139), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-139), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-139), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
```

| Trecho do L11 | Sustentado por |
|---|---|
| "como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição)" | `AC1` a1 a a29 (texto), a30 (cabeça), a31 (cauda), a32 (meio); M9, M21, M22; M24 (termo) |
| "em qualquer ponto do 1º argumento de import(), require() ou x.require()" | `AC1` × 5 chamadores (`x.require`, `module.require` e `(require)` incluídos); M2, M3, M6 |
| "seja em condicional, vírgula, \|\|, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary')" | a1 a a3; a4 a a6; a14 a a16; a17, a18; a21, a25; a22; a24; a19, a20; a23, a29 a a32; a28 (M5, M15) |
| "um problema desta regra por chamada" | `AC1` (a); M11 |
| "só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só)" | `AC2` (literal sozinho, um problema, `RF70_MODULE_PROBLEM`); `REL-FIX-070 AC5`; M4 (3/41) |
| "onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall" | leitura do diff (a regra fica logo depois do `if` de `moduleSpec`); `AC4` (termos) |
| "custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok'))" | a5 |
| "e o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`)" | a33 |
| "e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote)))" | `AC1` (b): exatamente 2 |
| "o 2º argumento (import(x, { with: … }))" | `AC3` l6; M12; M20 |
| "o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-139)" | `AC3` l4; M13; M18 |
| "o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-139)" | `AC3` l5; M19 |
| "o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-139)" | `AC3` l7, l8; M23; M25 |
| "o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes)" | `AC3` l1, l9, l10; M26 |
| "e o pacote montado em tempo de execução (L8)" | `AC3` l2, l3 |

**T3. Constantes** (acima de `FORBIDDEN_BOUNDARY_MODULE`, `:171`):

```ts
/** REL-FIX-088 (B-128): motivo do pacote proibido como literal de texto ou pedaço de template dentro de uma expressão no 1º argumento de import(), require() ou x.require() (o literal sozinho segue com o motivo da REL-FIX-041 AC4; L11). */
const LOADER_ARGUMENT_PROBLEM = 'react-error-boundary dentro de uma expressão no argumento de import() ou require'
const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)'
```

Sustentação: `AC1` (motivo e linha por `rf83Head`), `AC2` (literal sozinho com o motivo da 070), `AC5`; M14.

**T4. Regra e comentário** (no laço do `AC21 (c)`, logo depois do `if` de `moduleSpec`):

```ts
    // REL-FIX-088 (B-128): o pacote como literal de texto ou pedaço de template dentro de uma expressão no 1º argumento (o literal sozinho já é acusado acima); um problema por chamada.
    if (ts.isCallExpression(node) && loaded && !ts.isStringLiteralLike(loaded) && [node.arguments[0], ...descendants(node.arguments[0])].some((part) => (ts.isStringLiteral(part) || ts.isTemplateLiteralToken(part)) && isForbiddenBoundaryModule(part.text))) problems.push(`${file}:${lineOf(node)}: ${LOADER_ARGUMENT_PROBLEM}; ${LOADER_ARGUMENT_HINT}`)
```

A forma do código é do `@dev`; o comentário é este. Sustentação: `AC1`, `AC2` (literal sozinho com um só), M4, M11.

**T5. Seção dos testes:** os comentários C6 e C7 do `@sm` ficam **iguais** (cabeçalho `// REL-FIX-088 (B-128): o pacote proibido dentro de uma expressão no argumento de import(), require() e x.require()`; `/** Chamadores carregadores (o texto antes do parêntese): loaderCall, depois dos embrulhos de unwrap. */`; `/** Cada forma é o 1º argumento; todas passavam no guardrail antes da REL-FIX-088 (a coluna "hoje" da story). */` (medido: 0 de 165); `// Arquivo e linha da chamada (não do literal), e um só problema por chamada mesmo com o pacote duas vezes.`; `// Uma chamada carregadora dentro de outra: um problema por chamada (custo aceito, L11).`; `// A regra não depende do caminho nem da extensão: vale em fronteira do Next e em .tsx.`). Rótulos das amostras novas: `a30 cabeça de template com substituição`, `a31 cauda de template com substituição`, `a32 meio de template com substituição`, `a33 cabeça de template que monta outro nome (custo aceito, L11)`, `c8 o pacote em expressão no argumento de chamada que não carrega módulo`, `l7 o nome em expressão regular (B-139)`, `l8 o nome em texto JSX (B-139)`, `l9 o pacote em enum declarado antes`, `l10 o pacote em objeto declarado antes`. Não escrever "fecha toda forma de carregar o pacote" nem "sem tirar o da fronteira".

**T6. Células que vão para o `main` (story):** "Valor" passa a terminar assim: "Fechar custa uma condição no verificador e quatro testes, com falso positivo **0** no código real (medido: 427 arquivos de `src` e `tests`), e o comentário de limites deixa de afirmar o contrário." (sustentado pela varredura do `@po` e pelo `AC9`). A coluna "o que cobre" do fechamento da B-128 no plano: "o pacote como literal de texto ou pedaço de template em qualquer ponto do 1º argumento de `import()`, `require()` e `x.require()` reprova com `LOADER_ARGUMENT_PROBLEM` (33 formas × 5 chamadores, 165 fontes, 0 antes); ajudante, tipo de importação, expressão regular e texto JSX declarados no L11 (B-139)" (sustentado por `AC1`, `AC3`, `AC4`).

### Regra de parada do gate

Num gate **CONCERNS** (ou FAIL) do `@qa`, **pede nova iteração do `@dev`** (só estes):
1. **Frase falsa que vai para o `main`:** qualquer trecho de T1 a T6 (ou outro comentário novo) que uma execução desminta (forma que o texto diz reprovar e passa, ou que diz ficar fora e reprova).
2. **Regressão contra o `main`:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; achado no código real (`AC9`); diff fora do arquivo de teste e da story (`AC12`).
3. **Teste removido, pulado ou afrouxado:** qualquer `-` no diff além do L10, `skip`/`todo`/`only`, asserção existente editada, amostra do `AC1` a `AC3` tirada.
4. **Burla da classe que a story fecha:** o nome `react-error-boundary` (ou subcaminho) inteiro como literal de texto ou pedaço de template em qualquer ponto do 1º argumento de uma chamada que `loaderCall` reconhece, e a chamada não acusada por nenhuma regra.
5. Mutante **da tabela** vivo e não equivalente (falta de amostra que a story prometeu).

**Não pede iteração** (vai para linha nova do plano, ou para a B-139, ou fica no gate como observação):
- cobertura que falta **sem** frase falsa (forma nova fora da classe acima, ainda não declarada: o L11 ganha o trecho na linha nova);
- mutante vivo **fora** da tabela e fora da classe, ou equivalente;
- irmãos declarados como limite no L11 (2º argumento, ajudante, tipo de importação, expressão regular, texto JSX, texto fora do 1º argumento, L8, L4) e custos declarados (a5, a28, a33, dois problemas);
- frase larga mas verdadeira; números de tempo; CI e CodeRabbit não executados localmente.

**Máximo: 2 iterações do `@dev`** depois do primeiro gate. Se o terceiro gate ainda pedir iteração por um item da lista acima, **escalar ao orquestrador** com o achado (sem terceira iteração automática).

## Pendências registradas

- **B-139** (nova, baixa prioridade): ajudante do projeto, tipo de importação, expressão regular e texto JSX (declarados no L11 desta story, com amostra no `AC3`). Texto pronto abaixo.
- Limites sem linha: o 2º argumento de `import()` (não é especificador) e o texto fora do 1º argumento (variável, enum, objeto, montagem: o L8, anterior).
- O tipo (`TypeChecker`) de a30 a a33: não medido, sem efeito na decisão (o desenho não usa tipo).

## Texto proposto para o plano

**B-128, frases corrigidas** (no fechamento, o orquestrador troca na linha):
1. "(medido pelo `@po` em cópia de `d838e17`, base `9b42d0d`, com o protótipo da B-119)" → "(medido pelo `@po` da B-119 com o protótipo da B-119, base `9b42d0d`; o hash `d838e17` não existe na árvore; reconferido pela `REL-FIX-088` em cópias de `39552e2` e `52b8298`)".
2. "em `require(true ? … : './x')` só o `lint` barra" → "em `require(true ? … : './x')` só o `lint` barra, porque proíbe todo `require(` (`@typescript-eslint/no-require-imports`), não o pacote; `module.require(true ? … : './x')` passa nos três".
3. "com OU lógico e `'./x'` só o `typecheck` barra (TS2872)" → "com OU lógico entre dois literais só o `typecheck` barra (TS2872; com `??` e literal à esquerda, TS2869); com variável à esquerda passa nos três com `import(`".
4. "`require(('./x', …))` e `import([…][0])` passam no guardrail (só sonda)" → "`require(('./x', …))` e `import([…][0])` passam no guardrail (plantados; o `typecheck` barra a vírgula com literal à esquerda, TS2695, e não `(f(), …)`); o nome como cabeça, meio ou cauda de template com substituição também passa (`typecheck` e `lint` verdes, achado do `@po` da B-128)".

**B-130, ajuste:** trocar "Pode ir na mesma story da B-128." por "Vem depois da B-128 (`REL-FIX-088`), em story separada: as duas editam a mesma linha física do L10 (`:17`); quem rebasear mantém as duas edições, e a B-130 não devolve ao L10 o pacote em expressão entre os que ficam fora."

**Linha nova B-139** (6 colunas, 7 barras):

```text
| B-139 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-088` (B-128), só teste: o nome `react-error-boundary` inteiro no fonte, mas fora de literal de texto ou de pedaço de template no 1º argumento de uma chamada carregadora, passa no guardrail (medido em cópias de `39552e2` e `52b8298` com o protótipo da B-128; (1) medido pelo `@sm`, (3) e (4) plantados pelo `@po` em `src/components/zz/`, com `typecheck` e `lint` verdes): (1) repassado a um ajudante do projeto (`const load = (p: string) => import(p)` e `load('react-error-boundary')`); (2) em tipo de importação sem chamada (`export type T = import('react-error-boundary').ErrorBoundary` e `typeof import('react-error-boundary')`; o `typecheck` só barra com TS2307 enquanto o pacote não está instalado); (3) em expressão regular convertida (`import(/react-error-boundary/.source)`); (4) em texto JSX (`import(String((<>react-error-boundary</>).props.children))`, em `.tsx`). Os quatro ficam declarados no L11 da `REL-FIX-088`, com amostra no `REL-FIX-088 AC3` (l4, l5, l7, l8). Conserto candidato: (1) ler o pacote em argumento de qualquer chamada, pulando a que `loaded` já acusa (a alternativa C da D2 da `REL-FIX-083`), ou manter declarado; (2) reprovar `ImportTypeNode` com o pacote, ou manter declarado; (3) e (4) ler o corpo da expressão regular entre as barras e o texto JSX (o mutante M23 da `REL-FIX-088` mostra que (3) cabe numa condição), ou manter declarado. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-128 | 0,1 d (palpite, não medido) | cada forma reprova com motivo próprio, e a amostra sai do `REL-FIX-088 AC3` junto com o trecho do L11 que a declara fora, ou segue declarada; `REL-FIX-070 AC5` e os testes da `REL-FIX-088` sem afrouxar; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes |
```

## Não conferido (registro do `@po`)

- O tipo que o `typescript` dá a a30 a a33; `(require)` e `x.require` com a30 a a33 só na sonda (não plantados).
- O ajudante (E04), T1 e T2 não foram plantados por mim (números do `@sm`).
- `next build`, Turbopack, SWC, navegador, E2E, CI (Node 22.18.0) e CodeRabbit: não executados. Máquina compartilhada com outros agentes: tempos não valem como medida.
- A semântica do texto JSX com quebra de linha e espaços (para a B-139): não conferida.

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-14, modo YOLO, TDD. Worktree `wt-b128`, branch `local/b128`, a partir de `8398476` (base do código `39552e2`). Node v22.23.5. `web/node_modules` por link temporário, removido antes de cada commit.

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | `+112 -1` (commit `95c5cee`): `LOADER_ARGUMENT_PROBLEM` e `LOADER_ARGUMENT_HINT` (T3, acima de `FORBIDDEN_BOUNDARY_MODULE`); a regra e o comentário do T4, logo depois do `if` de `moduleSpec`; `RF88_PKG`, `RF88_CALLEES`, `RF88_ARGS`, `rf88` e os testes `REL-FIX-088 AC1` a `AC4` no fim do arquivo (T5); o L10 trocado (T1, a única linha `-`) e o L11 novo (T2) |
| `docs/stories/REL-FIX-088.guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.md` | Status, caixas das Tarefas, este Dev Agent Record e o Change Log |

Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/`, plano nem STATUS. `git diff --stat 39552e2` (a base de `origin/main` desta branch): só os dois arquivos acima.

### Textos exatos

O L10 (T1) e o L11 (T2) foram copiados da própria story por script (a célula "Para" do T1 e o bloco `text` do T2) e conferidos por script: T3, T4 e todos os comentários e rótulos do T5 aparecem **letra a letra** no arquivo. **Sem desvio.** O arquivo final é **byte a byte igual** ao do protótipo do `@po` (`diff` contra `po-b128/copy-po/…/erros-nos-componentes.test.ts`: sem diferença); os testes foram montados a partir das linhas `+` do `po.diff`, conferidas contra o texto dos `AC1` a `AC4`.

### Vermelho antes do verde (AC11)

Arquivo mais `guardrails-sem-import`, com `node --experimental-strip-types --test`:

| Passo | Resultado | Caem |
|---|---|---|
| Base (`8398476`) | 37/37; arquivo com 34 `test(`; pasta `guardrails` 924/924 | — |
| Vermelho: constantes (T3) e os quatro testes, sem a regra e sem L10/L11 | **39/41**, 2 falhas (arquivo com 38 `test(`) | `REL-FIX-088 AC1` (`a1 condicional com true em import(…): não acusado por "react-error-boundary dentro de uma expressão no argumento de import() ou require"`) e `REL-FIX-088 AC4` (`L11 fora do comentário de limites`) |
| Com a regra (T4), sem L10/L11 | 40/41 | `REL-FIX-088 AC4` |
| Com L10 (T1) e L11 (T2) | **41/41** | — |

`AC2` e `AC3` verdes desde o vermelho, por desenho.

### Sonda (cópia `git archive` de `95c5cee`)

- As 165 fontes do `AC1` (33 argumentos × 5 chamadores): com a regra, **165 de 165** acusadas pelo `LOADER_ARGUMENT_PROBLEM`; com a regra desligada (`if (false && …)`, o resto do arquivo igual), **0 de 165** e 0 acusadas por outra regra.
- Código real: `errorUseProblems` sobre todo `.ts/.tsx` de `web/src` e `web/tests` (427 arquivos mais o próprio arquivo temporário da sonda, 428 lidos): **0** achado da regra nova. Alcance da varredura `REL-FIX-027 AC8/AC10`: 119 arquivos `.ts/.tsx`, teste verde (AC9).

### Gate de saída (AC6, AC14), da raiz do worktree, com o arquivo final

| Comando | Resultado |
|---|---|
| `npm run lint` | saída 0, nenhuma mensagem |
| `npm run typecheck` | saída 0, nenhuma mensagem |
| `npm test` | **2459** testes, 2459 pass, 0 fail, 0 skipped, 0 todo, 0 cancelled; "**Piso de cobertura: OK.**" |
| `npm run check:migrations` | `Migration integrity PASS: 45 active file(s)` |
| Pasta `web/tests/unit/guardrails/*.test.ts` | **928/928** |
| Arquivo mais `guardrails-sem-import` | **41/41**; `grep -c '^test('` **38** |

AC7: `git diff -U0` do arquivo de teste contra `8398476` tem uma única linha `-` (o L10); nenhum `skip`, `todo` ou `only` acrescentado; os 34 testes de hoje sem edição (passam sem mudança). AC8: imports do arquivo seguem `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; cabeçalho `:1-5` intacto; `guardrails-sem-import` verde.

### Mutantes (AC10)

Script do `@po` (`po-b128/mutants.py`) apontado para a cópia `git archive` de `95c5cee` (`dev-b128/mutants.py`), cada mutante sozinho, arquivo mais `guardrails-sem-import` (41 testes). Nenhum "trecho não encontrado"; contagem do trecho x1 em todos, x3 no M27.

| # | Resultado | Teste que caiu (mensagem) |
|---|---|---|
| M1 | morto 1/41 | `AC1` (`a1 … em import(…): não acusado`) |
| M2 | morto 1/41 | `AC1` (`a1 … em require(…): não acusado`) |
| M3 | morto 1/41 | `AC1` (`a1 … em module.require(…): não acusado`) |
| M4 | morto **3/41** | `REL-FIX-070 AC5`, `AC1` (`import(import(pacote))`) e `AC2` (`o literal sozinho: um problema…`) |
| M5 | morto 1/41 | `AC1` (`a28 … em import(…): não acusado`) |
| M6 | morto 1/41 | `AC1` (`a1 …: não acusado`) |
| M7 | **vivo 0/41** | equivalente (registrado pelo `@sm` e pelo `@po`) |
| M8 | morto 1/41 | `AC1` (`a27 …: não acusado`) |
| M9 | morto 1/41 | `AC1` (`a11 …: não acusado`) |
| M10 | morto 1/41 | `AC1` (`linha da chamada e um problema só`) |
| M11 | morto 1/41 | `AC1` (`linha da chamada e um problema só`) |
| M12 | morto 1/41 | `AC3` (rótulo `l6 …`) |
| M13 | morto 2/41 | `AC2` (rótulo `c8 …`) e `AC3` (rótulo `l4 …`) |
| M13b | morto 1/41 | `AC2` (rótulo `c8 …`) |
| M14 | morto 1/41 | `AC1` (`a1 …: não acusado`) |
| M15 | morto 1/41 | `AC1` (`a28 …: não acusado`) |
| M16 | morto 1/41 | `AC4` (`L11 fora do comentário de limites`) |
| M17 | morto 1/41 | `AC4` (`L10 (2) ainda põe o pacote em expressão entre os que ficam fora`) |
| M18 | morto 1/41 | `AC4` (`L11 sem "ajudante"`) |
| M19 | morto 1/41 | `AC4` (`L11 sem "tipo de importação"`) |
| M20 | morto 1/41 | `AC4` (`L11 sem "2º argumento"`) |
| M21 | morto 1/41 | `AC1` (`a30 …: não acusado`) |
| M22 | morto 1/41 | `AC1` (`a31 …: não acusado`) |
| M23 | morto 1/41 | `AC3` (rótulo `l7 …`) |
| M24 | morto 1/41 | `AC4` (`L11 sem "pedaço de template"`) |
| M25 | morto 1/41 | `AC4` (`L11 sem "expressão regular"`) |
| M26 | morto 1/41 | `AC4` (`L11 sem "fora do 1º argumento"`) |
| M27 | morto 1/41 | `AC4` (`L11 sem "B-139"`) |

27 de 28 mortos pela mensagem da regra; M7 vivo e equivalente. Frase a frase do T1 e do T2: cada linha da tabela "Sustentado por" tem o seu mutante morto acima ou a amostra verde do `AC1` a `AC3`; o trecho "onde ampliar" é por leitura do diff (a regra fica logo depois do `if` de `moduleSpec`).

### AC13 (invisíveis)

Varredura por Python nos dois arquivos tocados (categorias `Cf`, `Zs` fora de U+0020, `Zl`, `Zp`, e CR): **0** no arquivo de teste e **0** na story (varredura da story refeita com o Change Log já escrito).

### Não conferido pelo `@dev`

- O `npm test` da base (2455) não foi rodado pelo `@dev` (números do `@sm` e do `@po`); a soma "base mais 4" vem do total final 2459.
- As stories e o gate da `REL-FIX-083` e da `REL-FIX-070` não foram relidos (só os trechos citados aqui).
- Plantio como arquivo real (`tsc`, `eslint` por forma): não refeito (números do `@sm` e do `@po`).
- CI, Node 22.18.0, `next build`, navegador, E2E e CodeRabbit (CLI só no WSL do dono): não executados.

`[AUTO-DECISION]` Montar os testes a partir das linhas `+` do `po.diff` em vez de redigitar → motivo: os textos são exatos e o protótipo do `@po` é a referência validada; cada amostra e comentário foi conferido contra os `AC1` a `AC4` e o T5, e o L10/L11 foram tirados da story por script.

## QA Results

**Veredito: CONCERNS, não bloqueante, sem iteração do `@dev`.** Quinn (`@qa`), 2026-12-14, gate em `docs/qa/gates/REL-FIX-088-guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.yml`. Cabeça `26cb366` sobre a base `39552e2` (`origin/main` andou para `1ec3377` só em `docs/`).

**Como foi conferido.** Leitura do diff e **execução**, tudo em cópias `git archive` fora da árvore (`web/node_modules` por link, Node v22.23.5): gate local na cópia da cabeça e `npm test` na cópia da base; sonda (trecho no fim de uma cópia do arquivo de teste que chama `errorUseProblems` sobre fontes dadas) na cabeça e na base; plantio como arquivo real em `src/components/zz/` (`tsc --noEmit -p .`, `eslint` da pasta e varredura real `REL-FIX-027 AC8/AC10`); mutantes um por vez (arquivo mais `guardrails-sem-import`, 41 testes). A árvore só ganha o gate e esta seção.

| Ponto | Resultado do `@qa` |
|---|---|
| Gate local (AC14) | `lint` 0; `typecheck` 0; `npm test` **2459/2459**, 0 fail, 0 skipped, 0 todo, "Piso de cobertura: OK."; base `39552e2` medida: **2455/2455** (+4); `check:migrations` PASS (45) |
| Escopo e nada afrouxou (AC7, AC12) | só o arquivo de teste (+112 -1) e a story; a única linha `-` é o L10, e a troca "De" → "Para" do T1 aplicada ao L10 da base dá o da cabeça (script); `test(` 34 → 38, os 34 nomes iguais e na mesma ordem; 0 `skip`, `todo`, `only` |
| Textos (T1 a T5) | L10, L11, constantes, regra com comentário, seis comentários e nove rótulos iguais letra a letra aos da story (script) |
| Frase a frase | cada afirmação do L10, do L11, da mensagem e dos comentários dos testes tentada desmentir por execução: **nenhuma frase falsa**. "todas passavam no guardrail antes": 0 de 165 na base; 165 de 165 com exatamente um `LOADER_ARGUMENT_PROBLEM` na cabeça |
| Vermelho antes do verde (AC11) | sem a regra, com o L10 da base e sem o L11: 39/41, caem `AC1` ("a1 … não acusado por …") e `AC4` ("L11 fora do comentário de limites") |
| Mutantes da tabela (AC10) | 21 refeitos (M1 a M15, M13b, M17, M21, M22, M23, M27): 20 mortos pela mensagem da regra (M4 3/41, M13 2/41, os outros 1/41), M7 vivo e equivalente |
| Mutantes próprios (15) | 9 mortos (seta concisa, meio, cauda e cabeça de template, template sem substituição, chamador entre parênteses, prefixo, `.tsx`, `src/app`); vivos fora da tabela: texto cru do template, só um argumento e chamada opcional (TEST-RF88-01, a regra acusa as testemunhas hoje), receptor por colchetes (sem burla: o `LOADER_PROBLEM` acusa) e dois de comentário do L11 (TEST-RF88-03) |
| Ataque à classe | 23 formas × 11 chamadores (253) e 3 avulsas, todas acusadas pela regra nova (0 na base); 3 plantadas com `tsc` 0 e `eslint` 0, acusadas pela varredura real; **0 burla** |
| Falso positivo (AC9) | 0 achado da regra nova em 427 arquivos de `src` (248) e `tests` (179); varredura real verde |
| B-139 (limites) | as quatro formas plantadas: ajudante, expressão regular e texto JSX com `tsc` 0 e `eslint` 0, tipo de importação com TS2307; nenhuma acusada. O texto da linha descreve o que passa hoje; a abertura foi corrigida no gate ("em quatro formas") |
| Invisíveis e PII (AC13) | 0 nos dois arquivos e no gate; sem PII |

**Achados (todos low, regra de parada aplicada; nenhum pede iteração):**
- **TEST-RF88-01** (testes): três mutantes vivos fora da tabela por falta de amostra no `AC1` (`` import(`react-error-boundar\u{79}${''}`) ``, `import(cond ? pacote : './x', {})`, `require?.(…)`/`module.require?.(…)`); a regra está certa hoje. Mutante vivo fora da tabela → **plano** (B-139, item 5).
- **TEST-RF88-02** (documentação): o texto do pacote como pedaço de um caminho local (`` import(`./${'react-error-boundary'}-docs`) ``, `import('./x/' + 'react-error-boundary')`) reprova e não está entre os custos listados no L11; a frase do L11 segue verdadeira. Frase larga mas verdadeira → **plano** (B-139, item 6).
- **TEST-RF88-03** (documentação): o `AC4` desta story diz que cada termo aparece uma vez no L11; `LOADER_ARGUMENT_PROBLEM` aparece 2 vezes e `B-139` 3, e tirar uma ocorrência deixa o `AC4` verde. Não é T1 a T6 nem comentário novo → **plano** (B-139, item 7).

**Linhas para o plano:** `closure_proposals.linha_b_128` (conclusão) e `closure_proposals.linha_b_139` (texto do `@po` com a abertura corrigida e os itens 5 a 7) no gate, 6 colunas e 7 barras cada, uma linha física. O ajuste da B-130 é o da seção "Texto proposto para o plano", sem mudança.

**Condições:** COND-RF88-01 (CI do PR verde, base mais 4, "Piso de cobertura: OK.") e COND-RF88-02 (rebasear sobre o `main` e refazer o gate local).

**Não conferido pelo `@qa`:** CI e Node 22.18.0; os mutantes de comentário M16, M18, M19, M20, M24, M25 e M26; o plantio das 33 formas do `AC1` (feito pelo `@sm` e pelo `@po`); `next build`, Turbopack, navegador e E2E; CodeRabbit (CLI só no WSL do dono).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Rascunho (Draft) do item B-128 a partir da linha do plano e da `REL-FIX-083`: reprodução por execução em cópia de `39552e2` (6 formas da linha, 29 formas irmãs em 87 arquivos reais e 145 fontes de sonda, 21 de controle e limite), alternativas A a E, protótipo da regra recomendada e dos quatro testes (`npm test` 2459/2459, pasta 928, arquivo 38), texto exato dos comentários (L10 editado, L11 novo), 20 mutantes e dez decisões do `@po`. |
| 2026-12-14 | `@po` (Pax) | Validated GO (9/10) — Status: Draft → Ready. Afirmações centrais conferidas por execução (6 formas, 87 plantadas, 0/145 → 145/145, 2455 → 2459). Ataque: burla real do template com substituição (cabeça, meio, cauda; `tsc` e `eslint` verdes) fechada pela D3 (predicado com `ts.isTemplateLiteralToken`, a30 a a33); expressão regular e texto JSX declarados (B-139); enum e objeto fora do argumento declarados (L8); c8 mata o M13b. Decisões D1 a D10; ACs 1 a 4, 7, 10 e 11, tabela de fontes, mutantes (28, M7 equivalente) e tarefas ajustados; textos exatos (T1 a T6) e regra de parada do gate (máximo 2 iterações); linha nova B-139 e ajustes da B-128 e da B-130 propostos. Protótipo do `@po`: `npm test` 2459/2459, pasta 928, arquivo 41/41, `lint` 0, `typecheck` 0. |
| 2026-12-14 | `@dev` (Dex) | Implementada em TDD (commit `95c5cee`): vermelho 39/41 (caem `AC1` e `AC4`), verde 41/41; arquivo `+112 -1`, igual ao protótipo do `@po`, textos T1 a T5 letra a letra, sem desvio. Gate: `lint` 0, `typecheck` 0, `npm test` 2459/2459 com "Piso de cobertura: OK.", pasta `guardrails` 928/928, `check:migrations` PASS. Sonda 0/165 → 165/165; 0 achado no código real. Mutantes: 27 de 28 mortos, M7 vivo e equivalente. Invisíveis: 0 nos dois arquivos. Status: Ready → InReview. |
| 2026-12-14 | `@qa` (Quinn) | QA gate **CONCERNS**, não bloqueante, sem iteração (`docs/qa/gates/REL-FIX-088-guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.yml`): gate local na cabeça `26cb366` (`lint` 0, `typecheck` 0, `npm test` 2459/2459 com "Piso de cobertura: OK.", base 2455, `check:migrations` PASS); vermelho 39/41 refeito; 21 mutantes da tabela (20 mortos, M7 equivalente) e 15 próprios; 0 burla em 421 fontes da classe; 0 falso positivo real; nenhuma frase falsa; achados low TEST-RF88-01 a 03 para a B-139; linhas B-128 e B-139 prontas em `closure_proposals`. Status sem mudança (InReview). |
| 2026-12-14 | Orquestrador | Status: InReview → Done. PR #159 mesclado (`e3b035d`); CI do PR run `49284963790` (11 jobs success e 1 skipped, 2459 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de teste); CI do `main` run `49287199301` verde; deployment de Production `8535118852` success. Linha B-139 criada no plano e B-130 ajustada. |
